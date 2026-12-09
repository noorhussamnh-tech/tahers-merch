-- ===========================================================================
-- 0013 · Booking codes on Supabase
--
-- tc_generate_order_number uses gen_random_bytes from pgcrypto. On Supabase,
-- pgcrypto lives in the `extensions` schema, and the checkout functions run
-- with search_path = public, pg_temp, so every booking failed with
-- "function gen_random_bytes(integer) does not exist".
--
-- Pinning the function's own search_path fixes it wherever pgcrypto is
-- installed (extensions on Supabase, public on a plain Postgres). A schema
-- in the list that does not exist is simply skipped. Safe to run twice.
-- ===========================================================================

alter function tc_generate_order_number() set search_path = public, extensions, pg_temp;
