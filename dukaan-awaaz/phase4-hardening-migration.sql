-- ============================================================================
-- Dukaan Awaaz — Phase 4 Database Hardening Migration (REVISED - FOR REVIEW)
--
-- Target tables: public.customers, public.transactions, public.repayments
-- Preserves:
--   - Existing owner-based PERMISSIVE RLS policies
--   - Existing composite foreign keys to public.customers(id, user_id)
--   - Existing views (customer_balances, daily_business_summary)
--   - Existing postgres owner privileges
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Revoke all table privileges (including TRUNCATE, REFERENCES, TRIGGER,
--    MAINTAIN) from PUBLIC, anon, authenticated, and service_role.
--    Owner (`postgres`) privileges remain unchanged.
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.customers FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.transactions FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.repayments FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Grant minimum Phase 4 application privileges to `authenticated` only
--    (Zero table privileges for PUBLIC, anon, or service_role):
--    - customers: SELECT, INSERT, DELETE + column-level UPDATE (name, phone, notes).
--      Column-level UPDATE prevents mutation of id/user_id/created_at while
--      still satisfying PostgreSQL's requirement for SELECT ... FOR UPDATE
--      (which checks SELECT on referenced columns + UPDATE on >= 1 column).
--    - transactions: SELECT only for Phase 4 (INSERT deferred to Phase 5;
--      blocks direct INSERT, UPDATE, and DELETE).
--    - repayments: SELECT, INSERT (blocks direct UPDATE / DELETE; required by
--      SECURITY INVOKER RPC).
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, DELETE ON TABLE public.customers TO authenticated;
GRANT UPDATE (name, phone, notes) ON TABLE public.customers TO authenticated;

GRANT SELECT ON TABLE public.transactions TO authenticated;

GRANT SELECT, INSERT ON TABLE public.repayments TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Enforce RPC-only insertion on public.repayments via RESTRICTIVE RLS.
--    No DROP POLICY IF EXISTS: fails safely if policy name already exists.
--    Combines with existing PERMISSIVE "Users manage own repayments" via AND.
-- ----------------------------------------------------------------------------
CREATE POLICY "Repayments require atomic RPC insert"
ON public.repayments
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
  NULLIF(current_setting('dukaan_awaaz.repayment_rpc', true), '') = 'active'
);

-- ----------------------------------------------------------------------------
-- 4. Atomic SECURITY INVOKER repayment RPC.
--    No DROP FUNCTION: fails safely with 42P13 if an incompatible return type exists.
--    `search_path = pg_catalog, public` resolves built-ins safely before public.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_customer_repayment(
  p_customer_id uuid,
  p_amount numeric,
  p_payment_method text,
  p_paid_at timestamptz DEFAULT now()
)
RETURNS TABLE (
  id uuid,
  customer_id uuid,
  amount numeric,
  payment_method text,
  paid_at timestamptz,
  remaining_balance numeric
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_total_credit numeric := 0;
  v_total_repaid numeric := 0;
  v_outstanding numeric := 0;
  v_repayment_id uuid;
  v_paid_at timestamptz := COALESCE(p_paid_at, now());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer ID is required';
  END IF;

  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'upi', 'bank', 'other') THEN
    RAISE EXCEPTION 'Invalid or missing payment method';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Repayment amount must be greater than zero';
  END IF;

  IF p_amount > 10000000 THEN
    RAISE EXCEPTION 'Repayment amount cannot exceed 10000000';
  END IF;

  IF p_amount <> ROUND(p_amount, 2) THEN
    RAISE EXCEPTION 'Repayment amount can have at most 2 decimal places';
  END IF;

  -- Lock customer row (FOR UPDATE) owned by auth.uid().
  -- Conflicts with FOR KEY SHARE acquired by concurrent credit_sale inserts
  -- (non-null customer_id via composite FK to customers(id, user_id)).
  PERFORM 1
  FROM public.customers c
  WHERE c.id = p_customer_id
    AND c.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found or access denied';
  END IF;

  SELECT COALESCE(SUM(t.amount), 0)
  INTO v_total_credit
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.customer_id = p_customer_id
    AND t.transaction_type = 'credit_sale';

  SELECT COALESCE(SUM(r.amount), 0)
  INTO v_total_repaid
  FROM public.repayments r
  WHERE r.user_id = v_user_id
    AND r.customer_id = p_customer_id;

  v_outstanding := v_total_credit - v_total_repaid;

  IF v_outstanding < 0 THEN
    RAISE EXCEPTION 'Inconsistent ledger: repayments exceed credit sales';
  END IF;

  IF v_outstanding = 0 THEN
    RAISE EXCEPTION 'Customer has no outstanding udhaar balance';
  END IF;

  IF p_amount > v_outstanding THEN
    RAISE EXCEPTION 'Repayment amount exceeds outstanding balance';
  END IF;

  -- Transaction-local GUC scoped strictly to this INSERT
  PERFORM set_config('dukaan_awaaz.repayment_rpc', 'active', true);

  INSERT INTO public.repayments AS inserted_repayment (
    user_id,
    customer_id,
    amount,
    payment_method,
    paid_at
  )
  VALUES (
    v_user_id,
    p_customer_id,
    p_amount,
    p_payment_method,
    v_paid_at
  )
  RETURNING inserted_repayment.id INTO v_repayment_id;

  PERFORM set_config('dukaan_awaaz.repayment_rpc', '', true);

  RETURN QUERY
  SELECT
    v_repayment_id,
    p_customer_id,
    p_amount,
    p_payment_method,
    v_paid_at,
    (v_outstanding - p_amount) AS remaining_balance;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Strip all pre-existing / default EXECUTE privileges from PUBLIC, anon,
--    authenticated, and service_role before granting EXECUTE solely to authenticated.
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.record_customer_repayment(uuid, numeric, text, timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.record_customer_repayment(uuid, numeric, text, timestamptz)
  TO authenticated;

COMMIT;
