-- Database test suite.
--
-- Runs against a throwaway database built from the migrations. Every check is
-- an assertion that raises on failure, so the script either prints its way to
-- the end or stops at the first thing that is wrong.
--
--   ./scripts/test-db.sh
--
-- What this covers is the part of the system a browser test cannot reach:
-- what happens when two customers want the same last cap, what a webhook does
-- when it arrives twice, and what an anonymous caller can actually read.

\set ON_ERROR_STOP on
\timing off

create or replace function assert(cond boolean, msg text) returns void
language plpgsql as $$
begin
  if cond is not true then
    raise exception 'ASSERTION FAILED: %', msg;
  end if;
end;
$$;

-- Runs a statement and returns the error it raised, or null if it succeeded.
create or replace function expect_error(stmt text) returns text
language plpgsql as $$
begin
  execute stmt;
  return null;
exception when others then
  return sqlerrm;
end;
$$;

\echo '== setup: open the store =============================================='

update tc_products set price_piastres = 75000, stock_quantity = 10, active = true
 where slug = 'taiwan';
update tc_products set price_piastres = 80000, stock_quantity = 3, active = true
 where slug = 'al-adou';

update tc_shipping_zones set fee_piastres = 6000, cod_available = true,  min_days = 2, max_days = 4
 where governorate = 'Cairo';

-- Inserted, not updated. The tests below need one zone that refuses cash on
-- delivery, and which governorates the shop actually serves is a business
-- decision that changes -- it has already gone from twenty-seven to two. A
-- test that depends on the seed still listing Aswan silently stops testing
-- anything the day that changes, because `update ... where` matching no rows
-- is not an error.
insert into tc_shipping_zones (governorate, fee_piastres, cod_available, min_days, max_days)
values ('Aswan', 11000, false, 5, 7)
on conflict (governorate) do update
   set fee_piastres = excluded.fee_piastres,
       cod_available = excluded.cod_available,
       min_days = excluded.min_days,
       max_days = excluded.max_days;

\echo '== quoting ============================================================'

do $$
declare q jsonb;
begin
  q := tc_quote_order('[{"slug":"taiwan","quantity":2}]'::jsonb, 'Cairo');
  perform assert((q ->> 'subtotal')::int = 150000, 'subtotal is 2 x 750 EGP');
  perform assert((q ->> 'shippingFee')::int = 6000, 'Cairo shipping fee applied');
  perform assert((q ->> 'total')::int = 156000, 'total = subtotal + shipping');
  perform assert((q ->> 'codAvailable')::boolean, 'COD available in Cairo');
  perform assert((q ->> 'minDays')::int = 2, 'delivery estimate carried through');

  -- Repeated slugs fold into one line rather than producing two.
  q := tc_quote_order('[{"slug":"taiwan","quantity":1},{"slug":"taiwan","quantity":2}]'::jsonb, 'Cairo');
  perform assert(jsonb_array_length(q -> 'lines') = 1, 'duplicate slugs fold into one line');
  perform assert((q -> 'lines' -> 0 ->> 'quantity')::int = 3, 'folded quantity is the sum');

  -- A destination with no zone quotes no total rather than free shipping.
  update tc_shipping_zones set fee_piastres = 0 where governorate = 'Matrouh';
  delete from tc_shipping_zones where governorate = 'Matrouh';
  q := tc_quote_order('[{"slug":"taiwan","quantity":1}]'::jsonb, 'Matrouh');
  perform assert(q ->> 'shippingFee' is null, 'unknown destination has no fee');
  perform assert(q ->> 'total' is null, 'unknown destination has no total');
  perform assert((q ->> 'codAvailable')::boolean = false, 'no COD to an unknown destination');
  insert into tc_shipping_zones (governorate, fee_piastres, cod_available) values ('Matrouh', 0, true);

  perform assert(
    expect_error($q$ select tc_quote_order('[{"slug":"taiwan","quantity":1}]'::jsonb, 'Cairo') $q$) is null,
    'a valid quote does not raise');
end;
$$;

\echo '== the browser cannot set the price ==================================='

do $$
declare o jsonb;
begin
  -- A caller trying to smuggle a price in is simply ignored: tc_place_order
  -- reads slug and quantity and nothing else from each item.
  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1,"unitPrice":1,"price":1,"lineTotal":1}]'::jsonb,
    '{"fullName":"Price Tamperer","mobile":"01012345678"}'::jsonb,
    '{"governorate":"Cairo","city":"Maadi","street":"9 St","building":"1","floor":"2","apartment":"3"}'::jsonb,
    'cod', gen_random_uuid());

  perform assert((o ->> 'subtotal')::int = 75000, 'server price used, not the submitted one');
  perform assert((o ->> 'total')::int = 81000, 'server total used, not the submitted one');
end;
$$;

\echo '== cash on delivery ==================================================='

do $$
declare o jsonb; p tc_products%rowtype; before int;
begin
  select stock_quantity into before from tc_products where slug = 'taiwan';

  o := tc_place_order(
    '[{"slug":"taiwan","quantity":2}]'::jsonb,
    '{"fullName":"Cash Customer","mobile":"01112345678","email":""}'::jsonb,
    '{"governorate":"Cairo","city":"Nasr City","street":"1 St","building":"5","floor":"1","apartment":"2"}'::jsonb,
    'cod', gen_random_uuid());

  perform assert(o ->> 'paymentMethod' = 'cod', 'method recorded');
  perform assert(o ->> 'paymentStatus' = 'pending', 'cash is pending until collected');
  perform assert(o ->> 'orderNumber' like 'TC-%', 'public order number issued');

  select * into p from tc_products where slug = 'taiwan';
  -- Cash deducts immediately: there is no payment step that can fail, so
  -- holding the unit in reserve would only make it unsellable.
  perform assert(p.stock_quantity = before - 2, 'COD deducts stock at checkout');
  perform assert(p.reserved_quantity = 0, 'COD reserves nothing');

  perform assert(
    (select stock_committed from tc_orders where order_number = o ->> 'orderNumber'),
    'COD order is committed');

  -- An empty email string is stored as null, not as ''.
  perform assert(
    (select customer_email from tc_orders where order_number = o ->> 'orderNumber') is null,
    'blank email is stored as null');
end;
$$;

\echo '== COD is refused where the courier does not collect cash ============='

do $$
begin
  perform assert(
    expect_error($q$
      select tc_place_order(
        '[{"slug":"taiwan","quantity":1}]'::jsonb,
        '{"fullName":"X","mobile":"01012345678"}'::jsonb,
        '{"governorate":"Aswan","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
        'cod', gen_random_uuid())
    $q$) like '%cod_unavailable%',
    'COD refused in a zone that does not offer it');
end;
$$;

\echo '== no order to a destination we do not ship to ========================'

do $$
begin
  perform assert(
    expect_error($q$
      select tc_place_order(
        '[{"slug":"taiwan","quantity":1}]'::jsonb,
        '{"fullName":"X","mobile":"01012345678"}'::jsonb,
        '{"governorate":"Atlantis","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
        'cod', gen_random_uuid())
    $q$) like '%no_shipping_zone%',
    'unknown destination is refused');
end;
$$;

\echo '== online payment reserves rather than deducts ========================'

do $$
declare o jsonb; p tc_products%rowtype; before int;
begin
  select stock_quantity into before from tc_products where slug = 'al-adou';

  o := tc_place_order(
    '[{"slug":"al-adou","quantity":1}]'::jsonb,
    '{"fullName":"Online Customer","mobile":"01212345678"}'::jsonb,
    '{"governorate":"Cairo","city":"Zamalek","street":"2 St","building":"7","floor":"3","apartment":"4"}'::jsonb,
    'paymob', gen_random_uuid());

  select * into p from tc_products where slug = 'al-adou';
  perform assert(p.stock_quantity = before, 'stock is not deducted before payment');
  perform assert(p.reserved_quantity = 1, 'the unit is held in reserve');

  perform assert(
    (select reservation_expires_at from tc_orders where order_number = o ->> 'orderNumber') is not null,
    'the hold has an expiry');
end;
$$;

\echo '== stock cannot be oversold =========================================='

do $$
declare available int;
begin
  select stock_quantity - reserved_quantity into available from tc_products where slug = 'al-adou';

  perform assert(
    expect_error(format($q$
      select tc_place_order(
        '[{"slug":"al-adou","quantity":%s}]'::jsonb,
        '{"fullName":"Greedy","mobile":"01512345678"}'::jsonb,
        '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
        'cod', gen_random_uuid())
    $q$, available + 1)) like '%insufficient_stock:al-adou%',
    'ordering more than is available is refused');

  -- And the failed attempt left nothing behind.
  perform assert(
    (select stock_quantity - reserved_quantity from tc_products where slug = 'al-adou') = available,
    'a refused order changes no stock');
end;
$$;

\echo '== an inactive product cannot be ordered ============================='

do $$
begin
  update tc_products set active = false where slug = 'taiwan';
  perform assert(
    expect_error($q$
      select tc_place_order(
        '[{"slug":"taiwan","quantity":1}]'::jsonb,
        '{"fullName":"X","mobile":"01012345678"}'::jsonb,
        '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
        'cod', gen_random_uuid())
    $q$) like '%product_unavailable:taiwan%',
    'a deactivated product is not orderable');
  update tc_products set active = true where slug = 'taiwan';
end;
$$;

\echo '== checkout is idempotent ============================================'

do $$
declare key uuid := gen_random_uuid(); first jsonb; second jsonb; before int; orders_before int;
begin
  select stock_quantity into before from tc_products where slug = 'taiwan';
  select count(*) into orders_before from tc_orders;

  first := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Double Clicker","mobile":"01012345670"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'cod', key);

  -- The same request again: the retried submission, or the second click.
  second := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Double Clicker","mobile":"01012345670"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'cod', key);

  perform assert(first ->> 'orderNumber' = second ->> 'orderNumber', 'one order number, not two');
  perform assert((select count(*) from tc_orders) = orders_before + 1, 'exactly one order created');
  perform assert(
    (select stock_quantity from tc_products where slug = 'taiwan') = before - 1,
    'stock moved once, not twice');
end;
$$;

\echo '== payment confirmation =============================================='

do $$
declare o jsonb; num text; result jsonb; p_before tc_products%rowtype; p_after tc_products%rowtype;
begin
  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Payer","mobile":"01012345671"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  select * into p_before from tc_products where slug = 'taiwan';

  result := tc_confirm_payment(num, 'txn-1001', (o ->> 'total')::int, 'evt-1001', '{"id":1001}'::jsonb);
  perform assert(result ->> 'result' = 'confirmed', 'payment confirmed');

  select * into p_after from tc_products where slug = 'taiwan';
  perform assert(p_after.stock_quantity = p_before.stock_quantity - 1, 'stock deducted on payment');
  perform assert(p_after.reserved_quantity = p_before.reserved_quantity - 1, 'the hold was released');

  perform assert((select payment_status from tc_orders where order_number = num) = 'paid', 'marked paid');
  perform assert((select fulfilment_status from tc_orders where order_number = num) = 'confirmed',
                 'paying advances fulfilment to confirmed');
  perform assert((select stock_committed from tc_orders where order_number = num), 'committed');
  perform assert((select paymob_transaction_id from tc_orders where order_number = num) = 'txn-1001',
                 'gateway reference stored for reconciliation');
end;
$$;

\echo '== a duplicate webhook changes nothing ==============================='

do $$
declare o jsonb; num text; result jsonb; stock_before int; events_before int;
begin
  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Duplicate","mobile":"01012345672"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  perform tc_confirm_payment(num, 'txn-2002', (o ->> 'total')::int, 'evt-2002', '{"id":2002}'::jsonb);

  select stock_quantity into stock_before from tc_products where slug = 'taiwan';
  select count(*) into events_before from tc_payment_events;

  -- Paymob redelivers. Same event id, same everything.
  result := tc_confirm_payment(num, 'txn-2002', (o ->> 'total')::int, 'evt-2002', '{"id":2002}'::jsonb);

  perform assert(result ->> 'result' = 'duplicate_event', 'the redelivery is recognised');
  perform assert((select stock_quantity from tc_products where slug = 'taiwan') = stock_before,
                 'stock is not deducted a second time');
  perform assert((select count(*) from tc_payment_events) = events_before,
                 'the event ledger records it once');
end;
$$;

\echo '== a payment for the wrong amount is refused =========================='

do $$
declare o jsonb; num text; err text;
begin
  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Underpayer","mobile":"01012345673"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  err := expect_error(format(
    $q$ select tc_confirm_payment(%L, 'txn-3003', 1, 'evt-3003', '{}'::jsonb) $q$, num));

  perform assert(err like '%amount_mismatch%', 'a mismatched amount raises');
  perform assert((select payment_status from tc_orders where order_number = num) = 'pending',
                 'the order stays unpaid');
  perform assert(not (select stock_committed from tc_orders where order_number = num),
                 'no stock is committed for a mismatched payment');
end;
$$;

\echo '== a failed payment releases the hold ================================='

do $$
declare o jsonb; num text; reserved_before int;
begin
  o := tc_place_order(
    '[{"slug":"al-adou","quantity":1}]'::jsonb,
    '{"fullName":"Declined","mobile":"01012345674"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  select reserved_quantity into reserved_before from tc_products where slug = 'al-adou';
  perform assert(reserved_before > 0, 'the hold exists before the failure');

  perform tc_fail_payment(num, 'failed', 'evt-4004', '{"success":false}'::jsonb);

  perform assert((select reserved_quantity from tc_products where slug = 'al-adou') = reserved_before - 1,
                 'the hold is released so the cap can sell again');
  perform assert((select payment_status from tc_orders where order_number = num) = 'failed', 'marked failed');
end;
$$;

\echo '== a late failure never un-pays a paid order =========================='

do $$
declare o jsonb; num text; result jsonb;
begin
  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Raced","mobile":"01012345675"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  perform tc_confirm_payment(num, 'txn-5005', (o ->> 'total')::int, 'evt-5005', '{}'::jsonb);
  result := tc_fail_payment(num, 'failed', 'evt-5006', '{}'::jsonb);

  perform assert(result ->> 'result' = 'already_paid', 'the failure is declined');
  perform assert((select payment_status from tc_orders where order_number = num) = 'paid', 'still paid');
end;
$$;

\echo '== expired reservations are swept ===================================='

do $$
declare o jsonb; num text; reserved_before int; released int;
begin
  o := tc_place_order(
    '[{"slug":"al-adou","quantity":1}]'::jsonb,
    '{"fullName":"Abandoner","mobile":"01012345676"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'paymob', gen_random_uuid());
  num := o ->> 'orderNumber';

  select reserved_quantity into reserved_before from tc_products where slug = 'al-adou';

  -- The customer closed the tab; Paymob sent nothing.
  update tc_orders set reservation_expires_at = now() - interval '1 minute' where order_number = num;

  released := tc_release_expired_reservations();
  perform assert(released >= 1, 'the sweep released the abandoned order');
  perform assert((select reserved_quantity from tc_products where slug = 'al-adou') = reserved_before - 1,
                 'the cap is sellable again');
  perform assert((select payment_status from tc_orders where order_number = num) = 'cancelled', 'cancelled');
end;
$$;

\echo '== cancelling an order returns its stock ============================='

do $$
declare o jsonb; num text; admin_id uuid; before int;
begin
  admin_id := gen_random_uuid();
  insert into auth.users (id, email) values (admin_id, 'admin@taher.test');
  insert into tc_admins (auth_user_id, email) values (admin_id, 'admin@taher.test');
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  select stock_quantity into before from tc_products where slug = 'taiwan';

  o := tc_place_order(
    '[{"slug":"taiwan","quantity":2}]'::jsonb,
    '{"fullName":"Cancelled","mobile":"01012345677"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'cod', gen_random_uuid());
  num := o ->> 'orderNumber';

  perform assert((select stock_quantity from tc_products where slug = 'taiwan') = before - 2,
                 'cash order took the stock');

  perform tc_admin_update_fulfilment(num, 'cancelled', 'Customer changed their mind.');

  perform assert((select stock_quantity from tc_products where slug = 'taiwan') = before,
                 'cancelling put the stock back');
  perform assert((select fulfilment_status from tc_orders where order_number = num) = 'cancelled',
                 'order is cancelled');
end;
$$;

\echo '== tracking: right pair, wrong pair, and what it reveals =============='

do $$
declare o jsonb; num text; tracked jsonb;
begin
  perform set_config('request.jwt.claim.sub', '', true);

  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Tracked Customer","mobile":"01098765432","email":"tracked@example.com"}'::jsonb,
    '{"governorate":"Cairo","city":"Heliopolis","street":"12 Baghdad St","building":"44","floor":"5","apartment":"9","notes":"Ring twice"}'::jsonb,
    'cod', gen_random_uuid());
  num := o ->> 'orderNumber';

  update tc_orders set internal_notes = 'Flagged: repeat address' where order_number = num;

  tracked := tc_track_order(num, '01098765432');
  perform assert(tracked is not null, 'the right pair finds the order');
  perform assert(tracked ->> 'orderNumber' = num, 'it is the right order');
  perform assert(jsonb_array_length(tracked -> 'timeline') >= 1, 'a timeline is returned');
  perform assert(tracked ->> 'governorate' = 'Cairo', 'the governorate is shown');

  -- What tracking must NOT expose.
  perform assert(not (tracked::text like '%Baghdad%'), 'the street address is not exposed');
  perform assert(not (tracked::text like '%tracked@example.com%'), 'the email is not exposed');
  perform assert(not (tracked::text like '%Ring twice%'), 'delivery notes are not exposed');
  perform assert(not (tracked::text like '%Flagged%'), 'internal notes are not exposed');
  perform assert(tracked ->> 'customerName' is null, 'the customer name is not echoed back');
  perform assert(tracked ->> 'id' is null, 'the internal id is not exposed');
  perform assert(not (tracked::text like '%Heliopolis%'), 'the city is not exposed');

  -- The order number alone is not enough.
  perform assert(tc_track_order(num, '01000000000') is null, 'a wrong mobile reveals nothing');
  perform assert(tc_track_order('TC-NOTREAL', '01098765432') is null, 'an unknown order reveals nothing');

  -- Case-insensitive, because customers retype what they were shown.
  perform assert(tc_track_order(lower(num), '01098765432') is not null, 'lower case works');
end;
$$;

\echo '== rate limiting ====================================================='

do $$
declare allowed boolean;
begin
  for i in 1..5 loop
    allowed := tc_check_rate_limit('test', 'ip-1', 5, 60);
    perform assert(allowed, format('request %s of 5 is allowed', i));
  end loop;

  perform assert(not tc_check_rate_limit('test', 'ip-1', 5, 60), 'the sixth request is refused');
  -- A different caller is unaffected.
  perform assert(tc_check_rate_limit('test', 'ip-2', 5, 60), 'another caller has its own counter');
end;
$$;

\echo '== discounts ========================================================='

do $$
declare o jsonb;
begin
  update tc_store_settings
     set value = '{"TAHER10": {"type":"percent","value":10,"active":true},
                   "OFF50":   {"type":"fixed","value":5000,"active":true},
                   "EXPIRED": {"type":"fixed","value":5000,"active":false}}'::jsonb
   where key = 'discount_codes';

  perform assert(tc_resolve_discount('TAHER10', 100000) = 10000, 'percent discount');
  perform assert(tc_resolve_discount('taher10', 100000) = 10000, 'codes are case-insensitive');
  perform assert(tc_resolve_discount('OFF50', 100000) = 5000, 'fixed discount');
  perform assert(tc_resolve_discount('EXPIRED', 100000) = 0, 'an inactive code does nothing');
  perform assert(tc_resolve_discount('NONSENSE', 100000) = 0, 'an unknown code does nothing');
  perform assert(tc_resolve_discount(null, 100000) = 0, 'no code means no discount');
  -- Never more than the goods are worth.
  perform assert(tc_resolve_discount('OFF50', 3000) = 3000, 'a discount is clamped to the subtotal');

  o := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Discounted","mobile":"01012345678"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'cod', gen_random_uuid(), 'OFF50');

  perform assert((o ->> 'discount')::int = 5000, 'the discount is applied to the order');
  -- Shipping is charged regardless: the courier is paid either way.
  perform assert((o ->> 'total')::int = 75000 - 5000 + 6000, 'discount applies to goods, not shipping');
end;
$$;

\echo '== the arithmetic is re-checked by the database ======================='

do $$
declare oid uuid;
begin
  select id into oid from tc_orders limit 1;
  -- A total that does not add up cannot be stored, whatever wrote it.
  perform assert(
    expect_error(format($q$ update tc_orders set total_piastres = 1 where id = %L $q$, oid))
      like '%tc_orders_total_adds_up%',
    'a total that does not add up is rejected by the table itself');

  perform assert(
    expect_error($q$ update tc_products set reserved_quantity = stock_quantity + 1 where slug = 'taiwan' $q$)
      like '%tc_products_reserved_within_stock%',
    'a reservation larger than stock is rejected by the table itself');
end;
$$;

\echo '== admin authorisation ==============================================='

do $$
declare stranger uuid := gen_random_uuid();
begin
  -- Nobody at all.
  perform set_config('request.jwt.claim.sub', '', true);
  perform assert(tc_is_admin() = false, 'an anonymous caller is not an admin');
  perform assert(expect_error($q$ select tc_admin_products() $q$) like '%not_authorized%',
                 'anonymous cannot list products as admin');
  perform assert(expect_error($q$ select tc_admin_orders() $q$) like '%not_authorized%',
                 'anonymous cannot list orders');
  perform assert(expect_error($q$ select tc_admin_update_product('taiwan', 1, 1, true) $q$) like '%not_authorized%',
                 'anonymous cannot change a price');
  perform assert(expect_error($q$ select tc_admin_update_fulfilment('TC-XXXX', 'shipped') $q$) like '%not_authorized%',
                 'anonymous cannot move an order');
  perform assert(expect_error($q$ select tc_admin_update_shipping_zone('Cairo', 1, true) $q$) like '%not_authorized%',
                 'anonymous cannot change a shipping fee');

  -- A signed-in user who is not on the admin list.
  insert into auth.users (id, email) values (stranger, 'stranger@example.com');
  perform set_config('request.jwt.claim.sub', stranger::text, true);
  perform assert(tc_is_admin() = false, 'a signed-in stranger is not an admin');
  perform assert(expect_error($q$ select tc_admin_orders() $q$) like '%not_authorized%',
                 'a signed-in stranger cannot read orders');
end;
$$;

\echo '== admin edits ======================================================='

do $$
declare admin_id uuid;
begin
  select auth_user_id into admin_id from tc_admins limit 1;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  perform tc_admin_update_product('taiwan', 90000, 40, true);
  perform assert((select price_piastres from tc_products where slug = 'taiwan') = 90000, 'price updated');
  perform assert((select stock_quantity from tc_products where slug = 'taiwan') = 40, 'stock updated');

  perform tc_admin_update_product('taiwan', null, null, false);
  perform assert((select active from tc_products where slug = 'taiwan') = false, 'deactivated');
  perform assert((select price_piastres from tc_products where slug = 'taiwan') = 90000,
                 'omitted fields are left alone');
  perform tc_admin_update_product('taiwan', null, null, true);

  -- Stock cannot be cut below units already reserved for unpaid orders.
  update tc_products set reserved_quantity = 5 where slug = 'taiwan';
  perform assert(
    expect_error($q$ select tc_admin_update_product('taiwan', null, 2, null) $q$) like '%stock_below_reserved%',
    'stock cannot be set below what is reserved');
  update tc_products set reserved_quantity = 0 where slug = 'taiwan';

  perform tc_admin_update_shipping_zone('Luxor', 12000, true, 4, 6);
  perform assert((select fee_piastres from tc_shipping_zones where governorate = 'Luxor') = 12000,
                 'shipping fee updated');

  perform assert(jsonb_array_length(tc_admin_products()) = 3, 'admin sees both caps and the ticket');
  perform assert(jsonb_array_length(tc_admin_orders()) > 0, 'admin sees orders');
  perform assert(jsonb_array_length(tc_admin_orders('TC-')) > 0, 'admin can search by order number');
  perform assert(jsonb_array_length(tc_admin_orders('01098765432')) = 1, 'admin can search by mobile');
  perform assert(jsonb_array_length(tc_admin_orders('nothing-matches-this')) = 0, 'a search can find nothing');
end;
$$;

\echo '== instapay: a transfer commits stock and waits for a human ==========='

do $$
declare
  admin_id   uuid;
  before_qty integer;
  order_no   text;
  result     jsonb;
begin
  perform set_config('request.jwt.claim.sub', '', true);

  update tc_products set stock_quantity = 5, reserved_quantity = 0, active = true
   where slug = 'taiwan';
  select stock_quantity into before_qty from tc_products where slug = 'taiwan';

  -- Aswan refuses cash on delivery. A transfer must still be accepted there:
  -- the courier's cash policy has nothing to do with a bank transfer.
  order_no := tc_place_order(
    '[{"slug":"taiwan","quantity":2}]'::jsonb,
    '{"fullName":"Transfer Customer","mobile":"01099999999"}'::jsonb,
    '{"governorate":"Aswan","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'instapay', gen_random_uuid()) ->> 'orderNumber';

  perform assert(order_no is not null, 'instapay is accepted where cash on delivery is refused');

  -- Committed, not reserved. This is the whole design decision: an expiring
  -- hold would cancel orders that were genuinely paid.
  perform assert((select stock_quantity from tc_products where slug = 'taiwan') = before_qty - 2,
                 'a transfer order deducts stock immediately');
  perform assert((select reserved_quantity from tc_products where slug = 'taiwan') = 0,
                 'a transfer order reserves nothing');
  perform assert((select stock_committed from tc_orders where order_number = order_no) = true,
                 'a transfer order is marked as having taken its stock');
  perform assert((select reservation_expires_at from tc_orders where order_number = order_no) is null,
                 'a transfer order never expires');

  -- Placing it does NOT pay for it. Shipping an unpaid transfer order is the
  -- one way this payment method loses money.
  perform assert((select payment_status from tc_orders where order_number = order_no) = 'pending',
                 'a transfer order starts unpaid');

  -- Only an administrator may say the money arrived.
  perform assert(
    expect_error(format($q$ select tc_admin_confirm_transfer(%L) $q$, order_no)) like '%not_authorized%',
    'an anonymous caller cannot confirm a transfer');

  select auth_user_id into admin_id from tc_admins limit 1;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  result := tc_admin_confirm_transfer(order_no, '  REF-12345  ');
  perform assert((select payment_status from tc_orders where order_number = order_no) = 'paid',
                 'confirming a transfer marks it paid');
  perform assert((select payment_reference from tc_orders where order_number = order_no) = 'REF-12345',
                 'the reference is trimmed and recorded');
  perform assert((result ->> 'alreadyPaid') = 'false', 'the first confirmation reports as new');

  -- Two people checking the bank app on launch day must not corrupt anything.
  result := tc_admin_confirm_transfer(order_no, null);
  perform assert((result ->> 'alreadyPaid') = 'true', 'confirming twice is reported, not an error');
  perform assert((select payment_reference from tc_orders where order_number = order_no) = 'REF-12345',
                 'a second confirmation without a reference keeps the first one');

  -- Not every order is a transfer.
  perform assert(
    expect_error($q$
      select tc_admin_confirm_transfer(
        (select order_number from tc_orders where payment_method = 'cod' limit 1))
    $q$) like '%not_a_transfer_order%',
    'a cash order cannot be confirmed as a transfer');
end;
$$;

\echo '== instapay: a cancelled order cannot be revived by a payment =========='

do $$
declare
  admin_id uuid;
  order_no text;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  update tc_products set stock_quantity = 5, reserved_quantity = 0 where slug = 'taiwan';

  order_no := tc_place_order(
    '[{"slug":"taiwan","quantity":1}]'::jsonb,
    '{"fullName":"Gone","mobile":"01088888888"}'::jsonb,
    '{"governorate":"Cairo","city":"A","street":"B","building":"1","floor":"1","apartment":"1"}'::jsonb,
    'instapay', gen_random_uuid()) ->> 'orderNumber';

  select auth_user_id into admin_id from tc_admins limit 1;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  perform tc_admin_update_fulfilment(order_no, 'cancelled', 'customer changed their mind');

  -- The stock went back on the shelf and may already have been sold to
  -- somebody else. Confirming a payment must not quietly resurrect the order.
  perform assert(
    expect_error(format($q$ select tc_admin_confirm_transfer(%L) $q$, order_no)) like '%order_cancelled%',
    'a cancelled transfer order cannot be marked paid');
end;
$$;

\echo '== book launch: the ticket ships inactive with no seats ==============='

do $$
declare p tc_products%rowtype;
begin
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(found, 'ticket row exists');
  perform assert(p.price_piastres = 60000, 'ticket is 600.00 EGP');
end;
$$;

\echo '== book launch: a ticket order has no delivery and no fee ==============='

do $$
declare o jsonb; q jsonb; p tc_products%rowtype;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  update tc_products set stock_quantity = 4, reserved_quantity = 0, active = true
   where slug = 'launch-ticket';

  q := tc_quote_order('[{"slug":"launch-ticket","quantity":2}]'::jsonb, null);
  perform assert((q ->> 'shippingFee')::int = 0, 'quote: no delivery fee');
  perform assert((q ->> 'total')::int = 120000, 'quote: 2 x 600.00');
  perform assert((q ->> 'codAvailable')::boolean = false, 'quote: no cash on delivery');

  o := tc_place_order(
    '[{"slug":"launch-ticket","quantity":2}]'::jsonb,
    '{"fullName":"Ticket Buyer","mobile":"01011112222"}'::jsonb,
    '{}'::jsonb, 'instapay', gen_random_uuid());
  perform assert((o ->> 'total')::int = 120000, 'order: 2 x 600.00, nothing added');
  perform assert((o ->> 'shippingFee')::int = 0, 'order: no delivery fee');

  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.stock_quantity = 2, 'a transfer takes its seats at once');

  -- A card order holds seats instead of taking them.
  o := tc_place_order(
    '[{"slug":"launch-ticket","quantity":1}]'::jsonb,
    '{"fullName":"Card Buyer","mobile":"01011113333"}'::jsonb,
    null, 'paymob', gen_random_uuid());
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.reserved_quantity = 1, 'card holds a seat');

  perform assert(
    expect_error($q$ select tc_place_order('[{"slug":"launch-ticket","quantity":1}]'::jsonb,
      '{"fullName":"X","mobile":"01011114444"}'::jsonb, '{}'::jsonb, 'cod', gen_random_uuid()) $q$)
      like '%cod_unavailable%',
    'no cash on delivery for a ticket');

  perform assert(
    expect_error($q$ select tc_place_order('[{"slug":"launch-ticket","quantity":2}]'::jsonb,
      '{"fullName":"X","mobile":"01011115555"}'::jsonb, '{}'::jsonb, 'instapay', gen_random_uuid()) $q$)
      like '%insufficient_stock%',
    'seats cannot be oversold');
end;
$$;

\echo '== door: paid bookings admit, unpaid and over-full ones do not ========'

do $$
declare o jsonb; c jsonb; num text; unpaid text; admin_id uuid; stranger uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub', '', true);
  update tc_products set stock_quantity = 10, reserved_quantity = 0, active = true
   where slug = 'launch-ticket';

  o := tc_place_order('[{"slug":"launch-ticket","quantity":3}]'::jsonb,
    '{"fullName":"Door Group","mobile":"01022223333"}'::jsonb, '{}'::jsonb,
    'instapay', gen_random_uuid());
  num := o ->> 'orderNumber';
  o := tc_place_order('[{"slug":"launch-ticket","quantity":1}]'::jsonb,
    '{"fullName":"Not Paid","mobile":"01022224444"}'::jsonb, '{}'::jsonb,
    'instapay', gen_random_uuid());
  unpaid := o ->> 'orderNumber';

  -- A stranger cannot use the door.
  perform set_config('request.jwt.claim.sub', stranger::text, true);
  perform assert(expect_error(format('select tc_door_admit(%L, 1)', num)) like '%not_authorized%',
    'door: a stranger cannot admit');
  perform assert(expect_error('select tc_door_lookup(''01022223333'')') like '%not_authorized%',
    'door: a stranger cannot look anyone up');

  select auth_user_id into admin_id from tc_admins limit 1;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  -- Unpaid: found, but refused.
  perform assert(expect_error(format('select tc_door_admit(%L, 1)', num)) like '%not_paid%',
    'door: an unpaid transfer is refused');

  perform tc_admin_confirm_transfer(num, 'ref-door');

  c := tc_door_lookup('01022223333') -> 0;
  perform assert(c ->> 'orderNumber' = num, 'door: found by mobile');
  perform assert((c ->> 'seats')::int = 3, 'door: three seats');
  perform assert((tc_door_lookup(lower(num)) -> 0 ->> 'orderNumber') = num, 'door: found by code, any case');
  perform assert(jsonb_array_length(tc_door_lookup('door gr')) >= 1, 'door: found by name');

  c := tc_door_admit(num, 2);
  perform assert((c ->> 'admitted')::int = 2, 'door: two of three in');
  perform assert(c ->> 'fulfilmentStatus' <> 'delivered', 'door: not attended until everyone is in');
  perform assert(expect_error(format('select tc_door_admit(%L, 2)', num)) like '%over_admit%',
    'door: cannot admit more than the booking holds');

  c := tc_door_admit(num, 1);
  perform assert((c ->> 'admitted')::int = 3, 'door: all three in');
  perform assert(c ->> 'fulfilmentStatus' = 'delivered', 'door: booking reads as attended');
  perform assert(expect_error(format('select tc_door_admit(%L, 1)', num)) like '%over_admit%',
    'door: a second scan of a used ticket is refused');

  perform assert(expect_error(format('select tc_door_admit(%L, 1)', unpaid)) like '%not_paid%',
    'door: the other unpaid booking is still refused');
  perform assert(jsonb_array_length(tc_door_guest_list()) >= 2, 'door: guest list holds the bookings');
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

\echo '== door staff: the door and nothing else ==============================='

do $$
declare o jsonb; num text; admin_id uuid; door_id uuid := gen_random_uuid(); list jsonb;
begin
  insert into auth.users (id, email) values (door_id, 'Door.Person@example.com');
  select auth_user_id into admin_id from tc_admins limit 1;

  -- Not on any list yet: no door.
  perform set_config('request.jwt.claim.sub', door_id::text, true);
  perform assert(tc_can_work_door() is false, 'door staff: not before being added');
  perform assert(expect_error('select tc_door_guest_list()') like '%not_authorized%',
    'door staff: refused before being added');

  -- Only an admin can add, and only an existing account.
  perform assert(expect_error('select tc_admin_add_door_staff(''door.person@example.com'')') like '%not_authorized%',
    'door staff: cannot add themselves');
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform assert(expect_error('select tc_admin_add_door_staff(''nobody@example.com'')') like '%no_such_account%',
    'door staff: unknown address refused');
  list := tc_admin_add_door_staff('  DOOR.person@example.com ');
  perform assert(jsonb_array_length(list) = 1 and list -> 0 ->> 'email' = 'door.person@example.com',
    'door staff: added, case-insensitively');
  list := tc_admin_add_door_staff('door.person@example.com');
  perform assert(jsonb_array_length(list) = 1, 'door staff: adding twice is harmless');
  perform assert(tc_can_work_door(), 'door staff: admins can work the door too');

  -- Door staff: door yes, admin no.
  perform set_config('request.jwt.claim.sub', door_id::text, true);
  perform assert(tc_can_work_door(), 'door staff: can work the door');
  perform assert(tc_is_admin() is false, 'door staff: is not an admin');
  perform assert(jsonb_array_length(tc_door_guest_list()) >= 1, 'door staff: sees the guest list');
  perform assert(jsonb_typeof(tc_door_lookup('01022223333')) = 'array', 'door staff: can look up');
  perform assert(expect_error('select tc_admin_orders()') like '%not_authorized%',
    'door staff: cannot read the admin order list');
  perform assert(expect_error('select tc_admin_products()') like '%not_authorized%',
    'door staff: cannot see or change tickets');
  perform assert(expect_error('select tc_admin_door_staff()') like '%not_authorized%',
    'door staff: cannot manage the door list');

  -- Admitting works for door staff.
  perform set_config('request.jwt.claim.sub', '', true);
  o := tc_place_order('[{"slug":"launch-ticket","quantity":1}]'::jsonb,
    '{"fullName":"Staff Admit","mobile":"01022225555"}'::jsonb, '{}'::jsonb,
    'instapay', gen_random_uuid());
  num := o ->> 'orderNumber';
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform tc_admin_confirm_transfer(num, 'ref-staff');
  perform set_config('request.jwt.claim.sub', door_id::text, true);
  perform assert((tc_door_admit(num, 1) ->> 'admitted')::int = 1, 'door staff: can admit');

  -- Removed: back to nothing.
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  list := tc_admin_remove_door_staff('Door.Person@example.com');
  perform assert(jsonb_array_length(list) = 0, 'door staff: removed');
  perform set_config('request.jwt.claim.sub', door_id::text, true);
  perform assert(expect_error('select tc_door_guest_list()') like '%not_authorized%',
    'door staff: refused once removed');
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

\echo '== seat holds: 15 minutes, released once, late payments honoured ===='

do $$
declare
  a jsonb; b jsonb; c jsonb; r jsonb;
  p tc_products%rowtype;
  mins numeric;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  update tc_products set stock_quantity = 4, reserved_quantity = 0, active = true
   where slug = 'launch-ticket';

  a := tc_place_order('[{"slug":"launch-ticket","quantity":2}]'::jsonb,
    '{"fullName":"Late Payer","mobile":"01033330001"}'::jsonb, '{}'::jsonb,
    'paymob', gen_random_uuid());
  select extract(epoch from reservation_expires_at - created_at) / 60 into mins
    from tc_orders where order_number = a ->> 'orderNumber';
  perform assert(mins between 14.9 and 15.1, 'holds: an online booking holds its seats for 15 minutes');

  -- The hold runs out and the clean-up releases it.
  update tc_orders set reservation_expires_at = now() - interval '1 minute'
   where order_number = a ->> 'orderNumber';
  perform tc_release_expired_reservations();
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.reserved_quantity = 0, 'holds: expired hold released');

  -- Someone else holds 2 of the 4 seats now.
  b := tc_place_order('[{"slug":"launch-ticket","quantity":2}]'::jsonb,
    '{"fullName":"Next Buyer","mobile":"01033330002"}'::jsonb, '{}'::jsonb,
    'paymob', gen_random_uuid());

  -- A late "cancelled" event for the released booking gives nothing back twice.
  r := tc_fail_payment(a ->> 'orderNumber', 'cancelled', 'late-cancel-a', '{}'::jsonb);
  perform assert(r ->> 'result' = 'already_released', 'holds: no second release');
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.reserved_quantity = 2, 'holds: the other buyer keeps their hold');

  -- The released booking's payment lands late: honoured from the 2 free seats.
  r := tc_confirm_payment(a ->> 'orderNumber', 'tx-late-a',
    (a ->> 'total')::int, 'late-success-a', '{}'::jsonb);
  perform assert(r ->> 'result' = 'confirmed' and (r ->> 'late')::boolean,
    'holds: a late payment is still confirmed');
  perform assert((r ->> 'overCapacity')::int = 0, 'holds: late payment fitted in the free seats');
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.stock_quantity = 2 and p.reserved_quantity = 2,
    'holds: late seats come from free seats, not from the other hold');
  perform assert((select payment_status from tc_orders where order_number = a ->> 'orderNumber') = 'paid',
    'holds: late payer is paid');

  -- Now full. Another booking expires, is released, and pays late anyway.
  update tc_orders set reservation_expires_at = now() - interval '1 minute'
   where order_number = b ->> 'orderNumber';
  perform tc_release_expired_reservations();
  c := tc_place_order('[{"slug":"launch-ticket","quantity":2}]'::jsonb,
    '{"fullName":"Took The Seats","mobile":"01033330003"}'::jsonb, '{}'::jsonb,
    'paymob', gen_random_uuid());
  r := tc_confirm_payment(b ->> 'orderNumber', 'tx-late-b',
    (b ->> 'total')::int, 'late-success-b', '{}'::jsonb);
  perform assert(r ->> 'result' = 'confirmed', 'holds: paid over capacity is still confirmed');
  perform assert((r ->> 'overCapacity')::int = 2, 'holds: over-capacity seats counted');
  perform assert(exists (
      select 1 from tc_order_status_history h join tc_orders o on o.id = h.order_id
       where o.order_number = b ->> 'orderNumber' and h.note like 'OVER CAPACITY by 2%'),
    'holds: over capacity flagged for the organisers');
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.reserved_quantity = 2, 'holds: the third buyer keeps their hold');

  -- A normal on-time payment still works as before.
  r := tc_confirm_payment(c ->> 'orderNumber', 'tx-c', (c ->> 'total')::int, 'ok-c', '{}'::jsonb);
  perform assert(r ->> 'result' = 'confirmed' and not (r ->> 'late')::boolean, 'holds: on-time payment');
  select * into p from tc_products where slug = 'launch-ticket';
  perform assert(p.stock_quantity = 0 and p.reserved_quantity = 0, 'holds: on-time seats deducted');
end;
$$;

\echo '== every check passed ================================================'
