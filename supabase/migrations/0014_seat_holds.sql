-- Seat holds: 15 minutes, released automatically, and late payments honoured.
--
-- 1. An online booking holds its seats for 15 minutes (was 30).
-- 2. tc_release_expired_reservations runs every minute (pg_cron), and the
--    checkout also calls it before every booking, so abandoned checkouts do
--    not keep seats looking sold.
-- 3. A payment that lands AFTER its hold was released is still honoured: the
--    buyer paid, so they get their ticket. Its seats come out of the free
--    seats, never out of another buyer's hold. If the event filled up in the
--    meantime it is confirmed anyway and flagged OVER CAPACITY in the order
--    history for the organisers to decide.
-- 4. A failure/cancel event for a booking whose hold is already gone releases
--    nothing (it used to release the seats a second time, eating into other
--    buyers' holds).
--
-- Safe to run more than once.

update tc_store_settings set value = '15'::jsonb where key = 'reservation_minutes';

create or replace function tc_confirm_payment(
  p_order_number    text,
  p_transaction_id  text,
  p_amount_piastres integer,
  p_event_id        text,
  p_payload         jsonb
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  o        tc_orders%rowtype;
  item     record;
  product  tc_products%rowtype;
  free     integer;
  take     integer;
  late     boolean := false;
  short    integer := 0;
begin
  insert into tc_payment_events (provider, event_id, payload)
       values ('paymob', p_event_id, p_payload)
  on conflict (provider, event_id) do nothing;

  if not found then
    return jsonb_build_object('result', 'duplicate_event', 'orderNumber', p_order_number);
  end if;

  select * into o from tc_orders where order_number = p_order_number for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0001';
  end if;

  update tc_payment_events set order_id = o.id
   where provider = 'paymob' and event_id = p_event_id;

  if o.payment_status = 'paid' then
    return jsonb_build_object('result', 'already_paid', 'orderNumber', o.order_number);
  end if;

  if p_amount_piastres is distinct from o.total_piastres then
    insert into tc_order_status_history (order_id, status, note)
         values (o.id, o.fulfilment_status,
                 format('Payment amount mismatch: gateway reported %s, order total is %s.',
                        p_amount_piastres, o.total_piastres));
    raise exception 'amount_mismatch:%:%', p_amount_piastres, o.total_piastres
      using errcode = 'P0001';
  end if;

  if not o.stock_committed then
    -- The hold is still in place only while the booking is pending.
    late := o.payment_status <> 'pending';
    for item in select * from tc_order_items where order_id = o.id order by slug loop
      select * into product from tc_products where id = item.product_id for update;
      if not late then
        update tc_products
           set stock_quantity    = stock_quantity - item.quantity,
               reserved_quantity = greatest(reserved_quantity - item.quantity, 0)
         where id = item.product_id;
      else
        -- Hold already released: take from the free seats only.
        free := greatest(product.stock_quantity - product.reserved_quantity, 0);
        take := least(item.quantity, free);
        short := short + (item.quantity - take);
        update tc_products
           set stock_quantity = stock_quantity - take
         where id = item.product_id;
      end if;
    end loop;
  end if;

  update tc_orders
     set payment_status         = 'paid',
         paymob_transaction_id  = p_transaction_id,
         stock_committed        = true,
         reservation_expires_at = null,
         fulfilment_status      = case when fulfilment_status = 'placed'
                                       then 'confirmed' else fulfilment_status end
   where id = o.id;

  insert into tc_order_status_history (order_id, status, note)
       values (o.id, 'confirmed',
               case
                 when short > 0 then format(
                   'OVER CAPACITY by %s seat(s): paid after its 15-minute hold had expired and the seats were taken. Honour it or refund it.',
                   short)
                 when late then 'Payment confirmed after the hold had expired; seats taken from the free seats.'
                 else 'Payment confirmed by the payment provider.'
               end);

  return jsonb_build_object(
    'result', 'confirmed',
    'orderNumber', o.order_number,
    'late', late,
    'overCapacity', short);
end;
$$;

create or replace function tc_fail_payment(
  p_order_number text,
  p_status       text,
  p_event_id     text,
  p_payload      jsonb default '{}'::jsonb
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  o    tc_orders%rowtype;
  item record;
begin
  if p_status not in ('failed', 'cancelled') then
    raise exception 'invalid_payment_status' using errcode = 'P0001';
  end if;

  if p_event_id is not null then
    insert into tc_payment_events (provider, event_id, payload)
         values ('paymob', p_event_id, p_payload)
    on conflict (provider, event_id) do nothing;
    if not found then
      return jsonb_build_object('result', 'duplicate_event', 'orderNumber', p_order_number);
    end if;
  end if;

  select * into o from tc_orders where order_number = p_order_number for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0001';
  end if;

  if o.payment_status = 'paid' then
    return jsonb_build_object('result', 'already_paid', 'orderNumber', o.order_number);
  end if;

  -- Already released (expired, failed or cancelled before): nothing to give back.
  if o.payment_status <> 'pending' then
    return jsonb_build_object('result', 'already_released', 'orderNumber', o.order_number);
  end if;

  if not o.stock_committed then
    for item in select * from tc_order_items where order_id = o.id order by slug loop
      update tc_products
         set reserved_quantity = greatest(reserved_quantity - item.quantity, 0)
       where id = item.product_id;
    end loop;
  end if;

  update tc_orders
     set payment_status         = p_status,
         reservation_expires_at = null
   where id = o.id;

  insert into tc_order_status_history (order_id, status, note)
       values (o.id, o.fulfilment_status, format('Payment %s; reservation released.', p_status));

  return jsonb_build_object('result', p_status, 'orderNumber', o.order_number);
end;
$$;

revoke execute on function tc_confirm_payment(text, text, integer, text, jsonb) from public, anon, authenticated;
revoke execute on function tc_fail_payment(text, text, text, jsonb) from public, anon, authenticated;

-- Run the clean-up every minute. pg_cron ships with Supabase; elsewhere (a
-- local test database) this step is skipped with a notice.
do $cron$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'release-expired-reservations',
      '* * * * *',
      'select public.tc_release_expired_reservations()'
    );
  else
    raise notice 'pg_cron is not available here; schedule tc_release_expired_reservations() another way.';
  end if;
end;
$cron$;
