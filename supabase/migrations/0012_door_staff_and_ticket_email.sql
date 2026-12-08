-- ===========================================================================
-- 0012 · Door staff, and the emailed ticket
--
-- Until now the door used the administrator list, so anyone scanning tickets
-- could also change prices, switch sales off and read every booking's
-- details. This adds a second, smaller list: door staff. A door-staff account
-- can open /door, look a booking up and let people in -- nothing else. The
-- admin keeps everything it had, door included.
--
-- Administrators manage the list from /admin (Door staff tab). The person
-- must already have a Supabase Auth account (Authentication > Users > Add
-- user); adding them here only grants the door.
--
-- Also: tc_orders.ticket_emailed_at, so the paid-booking email is sent once
-- even when the payment provider delivers the same callback several times.
--
-- Safe to run more than once.
-- ===========================================================================

create table if not exists tc_door_staff (
  auth_user_id uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  added_at     timestamptz not null default now()
);
alter table tc_door_staff enable row level security;
revoke all on tc_door_staff from anon, authenticated;

comment on table tc_door_staff is
  'Accounts allowed to use /door (scan, look up, admit). Nothing else in the admin.';

-- Admin or door staff.
create or replace function tc_can_work_door() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select tc_is_admin()
      or exists (select 1 from tc_door_staff where auth_user_id = auth.uid())
$$;
revoke execute on function tc_can_work_door() from public, anon;
grant execute on function tc_can_work_door() to authenticated;

-- The three door functions from 0011, now open to door staff as well.
-- Search by booking code (exact), mobile (exact) or name (contains).
create or replace function tc_door_lookup(p_query text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  needle text := nullif(btrim(coalesce(p_query, '')), '');
begin
  if not tc_can_work_door() then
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
  if not tc_can_work_door() then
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
  if not tc_can_work_door() then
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


-- ----------------------------------------------- managing the list (admin)

create or replace function tc_admin_door_staff() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('email', email, 'addedAt', added_at) order by email)
      from tc_door_staff
  ), '[]'::jsonb);
end;
$$;

create or replace function tc_admin_add_door_staff(p_email text) returns jsonb
language plpgsql volatile security definer set search_path = public, auth, pg_temp
as $$
declare
  u auth.users%rowtype;
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;
  select * into u from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if not found then
    raise exception 'no_such_account' using errcode = 'P0001';
  end if;
  insert into tc_door_staff (auth_user_id, email)
       values (u.id, lower(u.email))
  on conflict (auth_user_id) do nothing;
  return tc_admin_door_staff();
end;
$$;

create or replace function tc_admin_remove_door_staff(p_email text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
begin
  if not tc_is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;
  delete from tc_door_staff where email = lower(btrim(coalesce(p_email, '')));
  return tc_admin_door_staff();
end;
$$;

revoke execute on function tc_admin_door_staff() from public, anon;
revoke execute on function tc_admin_add_door_staff(text) from public, anon;
revoke execute on function tc_admin_remove_door_staff(text) from public, anon;
grant execute on function tc_admin_door_staff() to authenticated;
grant execute on function tc_admin_add_door_staff(text) to authenticated;
grant execute on function tc_admin_remove_door_staff(text) to authenticated;

-- ------------------------------------------------------ the emailed ticket

alter table tc_orders
  add column if not exists ticket_emailed_at timestamptz;

comment on column tc_orders.ticket_emailed_at is
  'When the QR ticket was emailed to the buyer. Set by the server (service role) only.';
