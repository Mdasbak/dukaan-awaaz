-- ============================================================================
-- Dukaan Awaaz Phase 4
-- Emergency Rollback & Original Table Permission Restoration
-- DO NOT RUN NOW. Keep for emergency rollback only.
--
-- Backup History:
--   * Original pre-migration ACL captured across customers, transactions, repayments:
--     {postgres=arwdDxtm/postgres,anon=Dxtm/postgres,authenticated=Dxtm/postgres,service_role=Dxtm/postgres}
--     where Dxtm = TRUNCATE, REFERENCES, TRIGGER, MAINTAIN.
--   * Original backup restored only table privileges (Dxtm) to anon, authenticated,
--     and service_role after revoking Phase 4 privileges.
--   * Revised for Phase 4 hardening alignment to also drop the Phase 4 restrictive
--     repayments INSERT policy and record_customer_repayment RPC if they exist,
--     while preserving exact restoration of the captured pre-migration ACLs.
-- ============================================================================

BEGIN;

-- 1. Remove restrictive RLS policy and RPC introduced by the Phase 4 migration
--    (Note: if an earlier version of record_customer_repayment or this policy
--    existed prior to Phase 4, restore its captured definition instead of dropping.)
DROP POLICY IF EXISTS "Repayments require atomic RPC insert" ON public.repayments;

DROP FUNCTION IF EXISTS public.record_customer_repayment(
  uuid,
  numeric,
  text,
  timestamptz
);

-- 2. Remove all table and column permissions introduced by the Phase 4 migration
--    (Also clears column-level UPDATE (name, phone, notes) on public.customers;
--     owner `postgres` ACL remains untouched.)
REVOKE ALL ON TABLE public.customers
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.transactions
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.repayments
FROM PUBLIC, anon, authenticated, service_role;

REVOKE UPDATE (name, phone, notes)
ON TABLE public.customers
FROM PUBLIC, anon, authenticated, service_role;

-- 3. Restore original permissions captured before migration
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE
ON TABLE public.customers
TO anon, authenticated, service_role;

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE
ON TABLE public.transactions
TO anon, authenticated, service_role;

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE
ON TABLE public.repayments
TO anon, authenticated, service_role;

COMMIT;
