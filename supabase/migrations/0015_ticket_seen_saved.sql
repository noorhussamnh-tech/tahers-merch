-- Did the buyer ever see / save their ticket?
--
-- InstaPay buyers often close the payment page while the transfer is being
-- matched, so they may never come back to the booking page that shows the QR.
-- These columns let the organisers see who has and has not got their ticket,
-- and message the ones who have not. Recorded from the day this runs; earlier
-- bookings show as "not recorded".
--
-- Safe to run more than once.

alter table tc_orders add column if not exists ticket_seen_at    timestamptz;
alter table tc_orders add column if not exists ticket_saved_at   timestamptz;
alter table tc_orders add column if not exists ticket_saved_count integer not null default 0;

-- Called by the site's server only (never by the browser directly).
create or replace function tc_note_ticket(p_order_number text, p_kind text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
begin
  if p_kind = 'seen' then
    update tc_orders set ticket_seen_at = now()
     where order_number = upper(btrim(p_order_number))
       and payment_status = 'paid'
       and ticket_seen_at is null;
  elsif p_kind = 'saved' then
    update tc_orders
       set ticket_saved_at = coalesce(ticket_saved_at, now()),
           ticket_saved_count = ticket_saved_count + 1,
           ticket_seen_at = coalesce(ticket_seen_at, now())
     where order_number = upper(btrim(p_order_number))
       and payment_status = 'paid';
  end if;
end;
$$;
revoke execute on function tc_note_ticket(text, text) from public, anon, authenticated;

-- The door card (used by /door and the guest lists) now says so too.
create or replace function tc_door_card(o tc_orders) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'orderNumber',      o.order_number,
    'customerName',     o.customer_name,
    'customerMobile',   o.customer_mobile,
    'paymentMethod',    o.payment_method,
    'paymentStatus',    o.payment_status,
    'fulfilmentStatus', o.fulfilment_status,
    'isTicket',         tc_is_ticket_order(o.address),
    'seats',            coalesce((select sum(quantity) from tc_order_items where order_id = o.id), 0),
    'admitted',         o.admitted_count,
    'firstAdmittedAt',  o.first_admitted_at,
    'lastAdmittedAt',   o.last_admitted_at,
    'ticketSeenAt',     o.ticket_seen_at,
    'ticketSavedAt',    o.ticket_saved_at,
    'ticketSavedCount', o.ticket_saved_count
  )
$$;
revoke execute on function tc_door_card(tc_orders) from public, anon, authenticated;
