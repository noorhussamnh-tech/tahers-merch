-- ===========================================================================
-- 0010 — The shop sells tickets to the book launch, not caps.
--
-- Taher's novel «الحرب العالمية الثانية» launches on 26 December with a comedy
-- night, «الحرب العالمية الثالثة», with Alaa Yassin. One ticket type at
-- 600.00 EGP. The caps are switched off rather than deleted: past orders point
-- at their rows, and a deleted product would break those records.
--
-- What changes:
--   1. A product row for the ticket, INACTIVE and with ZERO seats. Seats are
--      set from /admin once the venue capacity is confirmed; the row cannot
--      sell until both the seat count and `active` are set. Nothing is
--      invented here.
--   2. Both caps are made inactive.
--   3. tc_quote_order and tc_place_order accept an order with NO governorate.
--      A ticket has nothing to deliver: no governorate means no delivery fee
--      and no cash-on-delivery. An order that does name a governorate is
--      treated exactly as before, so nothing about the old path changes.
--
-- Bodies are copied from 0009 (place) and 0004 (quote). The only edits are
-- the destination block and `shipping_fee` replacing `zone.fee_piastres`.
-- The signatures are identical, so these REPLACE the live functions rather
-- than adding overloads next to them.
-- ===========================================================================


-- ------------------------------------------------------------------ catalogue

insert into tc_products (slug, name_ar, description_ar, price_piastres, stock_quantity, active, display_order)
values (
  'launch-ticket',
  'تذكرة «الحرب العالمية الثالثة»',
  'تذكرة دخول ليلة كوميدية مع علاء يس وطاهر المعتز بالله، احتفالًا بإطلاق رواية «الحرب العالمية الثانية». ٢٦ ديسمبر.',
  60000,
  0,
  false,
  0
)
on conflict (slug) do update
   set name_ar        = excluded.name_ar,
       description_ar = excluded.description_ar,
       price_piastres = excluded.price_piastres;
-- On a re-run, stock and `active` are left as the admin set them.

insert into tc_product_images (product_id, view, base_path, alt_ar, width, height, display_order)
select p.id, 'main', '/images/products/launch-ticket/main',
       'ملصق الحفل على هيئة صفحة جريدة قديمة: «الحرب العالمية الثالثة»، صورتا طاهر المعتز بالله وعلاء يس، ليلة كوميدية وحفل إطلاق رواية «الحرب العالمية الثانية»، ٢٦ ديسمبر.',
       1024, 1536, 1
  from tc_products p
 where p.slug = 'launch-ticket'
on conflict (product_id, view) do nothing;

update tc_products set active = false where slug in ('taiwan', 'al-adou');


-- ---------------------------------------------------------------- the quote

create or replace function tc_quote_order(
  p_items         jsonb,
  p_governorate   text,
  p_discount_code text default null
) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  zone      tc_shipping_zones%rowtype;
  no_travel boolean := p_governorate is null or btrim(p_governorate) = '';
  lines     jsonb := '[]'::jsonb;
  subtotal  integer := 0;
  discount  integer := 0;
  item      record;
  product   tc_products%rowtype;
begin
  if not no_travel then
    select * into zone from tc_shipping_zones where governorate = p_governorate;
  end if;

  for item in select * from tc_fold_items(p_items) loop
    select * into product from tc_products where tc_products.slug = item.slug and active;
    if not found then
      raise exception 'product_unavailable:%', item.slug using errcode = 'P0001';
    end if;

    subtotal := subtotal + product.price_piastres * item.quantity;
    lines := lines || jsonb_build_object(
      'slug',       product.slug,
      'name',       product.name_ar,
      'quantity',   item.quantity,
      'unitPrice',  product.price_piastres,
      'lineTotal',  product.price_piastres * item.quantity,
      'available',  product.stock_quantity - product.reserved_quantity
    );
  end loop;

  discount := tc_resolve_discount(p_discount_code, subtotal);

  if no_travel then
    -- A ticket: nothing to deliver, so nothing to charge for delivery.
    return jsonb_build_object(
      'lines', lines, 'subtotal', subtotal, 'discount', discount,
      'shippingFee', 0, 'total', subtotal - discount,
      'codAvailable', false, 'minDays', null, 'maxDays', null,
      'discountApplied', discount > 0
    );
  end if;

  return jsonb_build_object(
    'lines',       lines,
    'subtotal',    subtotal,
    'discount',    discount,
    'shippingFee', case when zone.governorate is null then null else zone.fee_piastres end,
    'total',       case when zone.governorate is null then null
                        else subtotal - discount + zone.fee_piastres end,
    'codAvailable', coalesce(zone.cod_available, false),
    'minDays',      zone.min_days,
    'maxDays',      zone.max_days,
    'discountApplied', discount > 0
  );
end;
$$;


-- --------------------------------------------------------------- place order

create or replace function tc_place_order(
  p_items           jsonb,
  p_customer        jsonb,
  p_address         jsonb,
  p_payment_method  text,
  p_idempotency_key uuid,
  p_discount_code   text default null
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  existing_id   uuid;
  zone          tc_shipping_zones%rowtype;
  shipping_fee  integer := 0;
  item          record;
  product       tc_products%rowtype;
  subtotal      integer := 0;
  discount      integer := 0;
  total         integer;
  new_order_id  uuid;
  hold_minutes  integer;
  expires_at    timestamptz;
  line_count    integer := 0;
  commits_stock boolean;
begin
  select id into existing_id from tc_orders where idempotency_key = p_idempotency_key;
  if found then
    return tc_order_summary(existing_id);
  end if;

  if p_payment_method not in ('paymob', 'cod', 'instapay') then
    raise exception 'invalid_payment_method' using errcode = 'P0001';
  end if;

  commits_stock := p_payment_method in ('cod', 'instapay');

  -- Destination. No governorate is a ticket: no fee, and no cash on delivery,
  -- because there is no delivery for the cash to be collected on.
  if coalesce(btrim(p_address ->> 'governorate'), '') = '' then
    if p_payment_method = 'cod' then
      raise exception 'cod_unavailable' using errcode = 'P0001';
    end if;
    shipping_fee := 0;
  else
    select * into zone from tc_shipping_zones
     where governorate = p_address ->> 'governorate';
    if not found then
      raise exception 'no_shipping_zone' using errcode = 'P0001';
    end if;
    if p_payment_method = 'cod' and not zone.cod_available then
      raise exception 'cod_unavailable' using errcode = 'P0001';
    end if;
    shipping_fee := zone.fee_piastres;
  end if;

  select coalesce((value #>> '{}')::integer, 30) into hold_minutes
    from tc_store_settings where key = 'reservation_minutes';
  hold_minutes := coalesce(hold_minutes, 30);

  for item in select * from tc_fold_items(p_items) loop
    select * into product
      from tc_products
     where tc_products.slug = item.slug and active
       for update;

    if not found then
      raise exception 'product_unavailable:%', item.slug using errcode = 'P0001';
    end if;

    if product.stock_quantity - product.reserved_quantity < item.quantity then
      raise exception 'insufficient_stock:%', item.slug using errcode = 'P0001';
    end if;

    subtotal := subtotal + product.price_piastres * item.quantity;
    line_count := line_count + 1;
  end loop;

  if line_count = 0 then
    raise exception 'empty_cart' using errcode = 'P0001';
  end if;

  discount := tc_resolve_discount(p_discount_code, subtotal);
  total := subtotal - discount + shipping_fee;

  if commits_stock then
    expires_at := null;
  else
    expires_at := now() + make_interval(mins => hold_minutes);
  end if;

  insert into tc_orders (
    order_number, customer_name, customer_mobile, customer_email, address,
    payment_method, payment_status, fulfilment_status,
    subtotal_piastres, shipping_piastres, discount_piastres, total_piastres,
    idempotency_key, stock_committed, reservation_expires_at
  ) values (
    tc_generate_order_number(),
    p_customer ->> 'fullName',
    p_customer ->> 'mobile',
    nullif(p_customer ->> 'email', ''),
    coalesce(p_address, '{}'::jsonb),
    p_payment_method,
    'pending',
    'placed',
    subtotal, shipping_fee, discount, total,
    p_idempotency_key,
    commits_stock,
    expires_at
  )
  returning id into new_order_id;

  for item in select * from tc_fold_items(p_items) loop
    select * into product from tc_products where tc_products.slug = item.slug;

    insert into tc_order_items (
      order_id, product_id, slug, name_ar, unit_price_piastres, quantity, line_total_piastres
    ) values (
      new_order_id, product.id, product.slug, product.name_ar,
      product.price_piastres, item.quantity, product.price_piastres * item.quantity
    );

    if commits_stock then
      update tc_products
         set stock_quantity = stock_quantity - item.quantity
       where id = product.id;
    else
      update tc_products
         set reserved_quantity = reserved_quantity + item.quantity
       where id = product.id;
    end if;
  end loop;

  insert into tc_order_status_history (order_id, status, note)
       values (new_order_id, 'placed', 'Order created at checkout.');

  return tc_order_summary(new_order_id);
end;
$$;

comment on function tc_place_order is
  'The only way an order is created. Prices and totals are derived here, never accepted from the caller. No governorate = a ticket: no delivery fee, no COD.';

revoke execute on function tc_place_order(jsonb, jsonb, jsonb, text, uuid, text)
  from public, anon, authenticated;
