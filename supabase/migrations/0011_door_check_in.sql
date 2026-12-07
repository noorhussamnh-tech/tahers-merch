-- ===========================================================================
-- 0011 · Door check-in
--
-- Every paid ticket booking carries a signed QR code. At the door, staff
-- scan it (or search by mobile number) from /door, and admit some or all of
-- the people on the booking. This migration holds what the door needs:
--
--   · how many people on a booking have been let in, and when;
--   · a lookup the door page can search by code, mobile or name;
--   · an admit function that refuses unpaid, cancelled and over-full
--     bookings, inside a row lock so two scanners cannot both admit the
--     last seat on one booking;
--   · the guest list, for a printed fallback.
--
-- All of it is admin-only, re-derived from the caller's JWT like the other
-- tc_admin_* functions. Safe to run more than once.
-- ===========================================================================

alter table tc_orders
  add column if not exists admitted_count   integer not null default 0
    check (admitted_count >= 0),
  add column if not exists first_admitted_at timestamptz,
  add column if not exists last_admitted_at  timestamptz;

comment on column tc_orders.admitted_count is
  'People on this booking already let in at the door. Never more than its seats.';

-- A ticket booking is an order with no delivery address (see 0010).
create or replace function tc_is_ticket_order(p_address jsonb) returns boolean
language sql immutable
as $$
  select coalesce(btrim(p_address ->> 'governorate'), '') = ''
$$;

-- What the door screen shows for one booking.
create or replace function tc_door_card(o tc_orders) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'orderNumber',     o.order_number,
    'customerName',    o.customer_name,
    'customerMobile',  o.customer_mobile,
    'paymentMethod',   o.payment_method,
    'paymentStatus',   o.payment_status,
    'fulfilmentStatus', o.fulfilment_status,
    'isTicket',        tc_is_ticket_order(o.address),
    'seats',           coalesce((select sum(quantity) from tc_order_items where order_id = o.id), 0),
    'admitted',        o.admitted_count,
    'firstAdmittedAt', o.first_admitted_at,
    'lastAdmittedAt',  o.last_admitted_at
  )
$$;
revoke execute on function tc_door_card(tc_orders) from public, anon, authenticated;

-- Search by booking code (exact), mobile (exact) or name (contains).
create or replace function tc_door_lookup(p_query text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  needle text := nullif(btrim(coalesce(p_query, '')), '');
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;
  if needle is null then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(card)
      from (
        select tc_door_card(o) as card
          from tc_orders o
         where tc_is_ticket_order(o.address)
           and (o.order_number = upper(needle)
                or o.customer_mobile = needle
                or (length(needle) >= 3 and o.customer_name ilike '%' || needle || '%'))
         order by o.created_at desc
         limit 10
      ) found
  ), '[]'::jsonb);
end;
$$;

-- Let people in. Returns the updated card.
create or replace function tc_door_admit(p_order_number text, p_count integer)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  o     tc_orders%rowtype;
  seats integer;
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;

  select * into o from tc_orders where order_number = upper(btrim(p_order_number)) for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0001';
  end if;

  if o.fulfilment_status = 'cancelled' then
    raise exception 'booking_cancelled' using errcode = 'P0001';
  end if;
  if o.payment_status <> 'paid' then
    raise exception 'not_paid' using errcode = 'P0001';
  end if;
  if p_count is null or p_count < 1 then
    raise exception 'invalid_count' using errcode = 'P0001';
  end if;

  select coalesce(sum(quantity), 0) into seats from tc_order_items where order_id = o.id;
  if o.admitted_count + p_count > seats then
    raise exception 'over_admit' using errcode = 'P0001';
  end if;

  update tc_orders
     set admitted_count    = admitted_count + p_count,
         first_admitted_at = coalesce(first_admitted_at, now()),
         last_admitted_at  = now()
   where id = o.id
  returning * into o;

  -- Everyone on the booking is in: it reads as "Attended" to the customer.
  if o.admitted_count = seats and o.fulfilment_status <> 'delivered' then
    update tc_orders set fulfilment_status = 'delivered' where id = o.id returning * into o;
    insert into tc_order_status_history (order_id, status, note)
         values (o.id, 'delivered', 'Checked in at the door');
  end if;

  return tc_door_card(o);
end;
$$;

-- Every ticket booking that is not cancelled, for the printed fallback list.
create or replace function tc_door_guest_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;

  return coalesce((
    select jsonb_agg(tc_door_card(o) order by o.customer_name)
      from tc_orders o
     where tc_is_ticket_order(o.address)
       and o.fulfilment_status <> 'cancelled'
  ), '[]'::jsonb);
end;
$$;

revoke execute on function tc_door_lookup(text) from public, anon;
revoke execute on function tc_door_admit(text, integer) from public, anon;
revoke execute on function tc_door_guest_list() from public, anon;
grant execute on function tc_door_lookup(text) to authenticated;
grant execute on function tc_door_admit(text, integer) to authenticated;
grant execute on function tc_door_guest_list() to authenticated;
