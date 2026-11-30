-- ============================================================================
-- Dukaan Awaaz — DEVELOPMENT-ONLY Demo Repayment Seed Script (REVISED)
-- ============================================================================
-- PURPOSE:
--   Creates ONE clearly marked synthetic demo customer and ONE synthetic
--   credit_sale (₹1,000.00) for a developer-specified QA shopkeeper UUID so
--   Phase 4 voice-to-repayment persistence (/voice -> recordRepaymentAction ->
--   public.record_customer_repayment RPC) can be tested safely.
--
-- IMPORTANT SAFETY NOTES:
--   - SYNTHETIC TEST DATA ONLY — NOT REAL MONEY OR REAL SHOP RECORDS.
--   - DEVELOPMENT / QA USE ONLY — DO NOT RUN AGAINST REAL SHOP DATA.
--   - Intended for manual execution by the database owner (`postgres`) in
--     Supabase SQL Editor.
--   - Makes ZERO changes to RLS policies, table/column privileges, functions,
--     RPCs, triggers, or existing real customer/transaction/repayment data.
--
-- BEFORE RUNNING:
--   Replace REPLACE_WITH_QA_SHOPKEEPER_UUID below with the exact UUID of your
--   dedicated QA/test shopkeeper user from auth.users / public.profiles.
-- ============================================================================

BEGIN;

-- Explicit QA shopkeeper UUID required (do NOT leave placeholder or guess ID).
SELECT set_config(
  'dukaan_awaaz.qa_user_id',
  'REPLACE_WITH_QA_SHOPKEEPER_UUID',
  true
);

-- ----------------------------------------------------------------------------
-- 1. Preflight validation, advisory lock, schema inspection & synthetic seed
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_raw_user_id text := NULLIF(BTRIM(current_setting('dukaan_awaaz.qa_user_id', true)), '');
  v_user_id uuid;
  v_lock_hash text;
  v_lock_key1 integer;
  v_lock_key2 integer;

  v_auth_user_exists boolean := false;
  v_profile_exists boolean := false;

  v_missing_cols text;
  v_unexpected_required_cols text;
  v_check_summary text;
  v_tx_type_schema text;
  v_tx_type_udt text;
  v_tx_enum_valid boolean := false;
  v_amount_data_type text;
  v_amount_scale integer;
  v_occurred_at_type text;
  v_customer_fk_exists boolean := false;

  v_existing_demo_count integer := 0;
  v_existing_orphan_tx_count integer := 0;
  v_colliding_name_count integer := 0;

  v_demo_customer_id uuid;
  v_demo_tx_id uuid;
  v_inserted_rows integer := 0;

  v_post_customer_count integer := 0;
  v_post_tx_count integer := 0;
  v_verified_outstanding numeric := 0;
BEGIN
  -- --------------------------------------------------------------------------
  -- 1a. Validate explicit UUID input (identical across seed and cleanup)
  -- --------------------------------------------------------------------------
  IF v_raw_user_id IS NULL OR v_raw_user_id = 'REPLACE_WITH_QA_SHOPKEEPER_UUID' THEN
    RAISE EXCEPTION 'QA shopkeeper UUID is required. Replace REPLACE_WITH_QA_SHOPKEEPER_UUID before running.';
  END IF;

  IF v_raw_user_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid UUID format supplied for dukaan_awaaz.qa_user_id: %', v_raw_user_id;
  END IF;

  v_user_id := v_raw_user_id::uuid;

  IF v_user_id = '00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'Nil UUID (00000000-0000-0000-0000-000000000000) is not allowed.';
  END IF;

  -- --------------------------------------------------------------------------
  -- 1b. Acquire transaction-scoped advisory lock BEFORE duplicate/table checks
  --     Key derivation matches dev-demo-repayment-cleanup.sql identically.
  -- --------------------------------------------------------------------------
  v_lock_hash := md5('dukaan_awaaz:qa_demo:' || v_user_id::text);
  v_lock_key1 := ('x' || substr(v_lock_hash, 1, 8))::bit(32)::integer;
  v_lock_key2 := ('x' || substr(v_lock_hash, 9, 8))::bit(32)::integer;

  PERFORM pg_advisory_xact_lock(v_lock_key1, v_lock_key2);

  -- --------------------------------------------------------------------------
  -- 1c. Verify target user exists in auth.users and public.profiles
  -- --------------------------------------------------------------------------
  SELECT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = v_user_id
  )
  INTO v_auth_user_exists;

  IF NOT v_auth_user_exists THEN
    RAISE EXCEPTION 'Target UUID % does not exist in auth.users. Aborting.', v_user_id;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = v_user_id
  )
  INTO v_profile_exists;

  IF NOT v_profile_exists THEN
    RAISE EXCEPTION 'Target UUID % has no public.profiles row. Complete onboarding first before seeding.', v_user_id;
  END IF;

  -- --------------------------------------------------------------------------
  -- 1d. Verify expected schema columns (incl. repayments.transaction_id)
  -- --------------------------------------------------------------------------
  SELECT string_agg(req.tbl || '.' || req.col, ', ' ORDER BY req.tbl, req.col)
  INTO v_missing_cols
  FROM (
    VALUES
      ('profiles', 'id'),
      ('customers', 'id'),
      ('customers', 'user_id'),
      ('customers', 'name'),
      ('customers', 'phone'),
      ('customers', 'notes'),
      ('customers', 'created_at'),
      ('transactions', 'id'),
      ('transactions', 'user_id'),
      ('transactions', 'customer_id'),
      ('transactions', 'transaction_type'),
      ('transactions', 'amount'),
      ('transactions', 'description'),
      ('transactions', 'occurred_at'),
      ('transactions', 'created_at'),
      ('repayments', 'id'),
      ('repayments', 'user_id'),
      ('repayments', 'customer_id'),
      ('repayments', 'transaction_id'),
      ('repayments', 'amount'),
      ('repayments', 'payment_method'),
      ('repayments', 'paid_at')
  ) AS req(tbl, col)
  WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = req.tbl
      AND c.column_name = req.col
  );

  IF v_missing_cols IS NOT NULL THEN
    RAISE EXCEPTION 'Schema mismatch: missing expected column(s): %', v_missing_cols;
  END IF;

  -- --------------------------------------------------------------------------
  -- 1e. Inspect NOT NULL columns without defaults, CHECK constraints, and
  --     credit_sale transaction compatibility on customers & transactions
  -- --------------------------------------------------------------------------
  SELECT string_agg(c.table_name || '.' || c.column_name, ', ' ORDER BY c.table_name, c.ordinal_position)
  INTO v_unexpected_required_cols
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND (
      (
        c.table_name = 'customers'
        AND c.column_name NOT IN ('user_id', 'name', 'phone', 'notes')
      )
      OR (
        c.table_name = 'transactions'
        AND c.column_name NOT IN (
          'user_id',
          'customer_id',
          'transaction_type',
          'amount',
          'description',
          'occurred_at'
        )
      )
    )
    AND c.is_nullable = 'NO'
    AND c.column_default IS NULL
    AND c.is_identity = 'NO'
    AND c.is_generated = 'NEVER';

  IF v_unexpected_required_cols IS NOT NULL THEN
    RAISE EXCEPTION 'Schema incompatibility: NOT NULL column(s) without defaults require explicit values: %', v_unexpected_required_cols;
  END IF;

  SELECT COALESCE(
    string_agg(
      rel.relname || '.' || con.conname || ': ' || pg_get_constraintdef(con.oid),
      ' | ' ORDER BY rel.relname, con.conname
    ),
    'none'
  )
  INTO v_check_summary
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE nsp.nspname = 'public'
    AND rel.relname IN ('customers', 'transactions')
    AND con.contype = 'c';

  RAISE NOTICE 'Inspected CHECK constraints on customers/transactions: %', v_check_summary;

  -- Verify credit_sale transaction structure & types
  SELECT c.udt_schema, c.udt_name
  INTO v_tx_type_schema, v_tx_type_udt
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'transactions'
    AND c.column_name = 'transaction_type';

  IF v_tx_type_schema = 'pg_catalog' AND v_tx_type_udt IN ('text', 'varchar', 'bpchar') THEN
    v_tx_enum_valid := true;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE n.nspname = v_tx_type_schema
        AND t.typname = v_tx_type_udt
        AND e.enumlabel = 'credit_sale'
    )
    INTO v_tx_enum_valid;
  END IF;

  IF NOT v_tx_enum_valid THEN
    RAISE EXCEPTION 'Unexpected transaction_type column/enum definition (%.%): credit_sale not supported.', v_tx_type_schema, v_tx_type_udt;
  END IF;

  SELECT c.data_type, c.numeric_scale
  INTO v_amount_data_type, v_amount_scale
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'transactions'
    AND c.column_name = 'amount';

  IF v_amount_data_type NOT IN ('numeric', 'double precision', 'real', 'integer', 'bigint')
     OR (v_amount_data_type = 'numeric' AND v_amount_scale IS NOT NULL AND v_amount_scale < 2) THEN
    RAISE EXCEPTION 'Incompatible transactions.amount column type (%, scale=%).', v_amount_data_type, v_amount_scale;
  END IF;

  SELECT c.data_type
  INTO v_occurred_at_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'transactions'
    AND c.column_name = 'occurred_at';

  IF v_occurred_at_type NOT IN ('timestamp with time zone', 'timestamp without time zone') THEN
    RAISE EXCEPTION 'Incompatible transactions.occurred_at column type (%).', v_occurred_at_type;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'transactions'
      AND con.contype = 'f'
      AND con.confrelid = 'public.customers'::regclass
  )
  INTO v_customer_fk_exists;

  IF NOT v_customer_fk_exists THEN
    RAISE EXCEPTION 'Expected foreign key from public.transactions to public.customers is missing.';
  END IF;

  IF to_regprocedure('public.record_customer_repayment(uuid, numeric, text, timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Required RPC public.record_customer_repayment(uuid, numeric, text, timestamptz) is missing.';
  END IF;

  -- --------------------------------------------------------------------------
  -- 1f. Duplicate / marker / voice-token collision checks (under advisory lock)
  -- --------------------------------------------------------------------------
  SELECT COUNT(*)
  INTO v_existing_demo_count
  FROM public.customers c
  WHERE c.user_id = v_user_id
    AND (
      c.name = '[DEMO] Test Customer'
      OR COALESCE(c.notes, '') LIKE '%[DEMO_TEST_ONLY]%'
    );

  IF v_existing_demo_count > 0 THEN
    RAISE EXCEPTION 'Conflicting demo customer record(s) already exist (% row(s)) for user %. Run dev-demo-repayment-cleanup.sql first.', v_existing_demo_count, v_user_id;
  END IF;

  SELECT COUNT(*)
  INTO v_existing_orphan_tx_count
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND COALESCE(t.description, '') LIKE '%[DEMO_TEST_ONLY]%';

  IF v_existing_orphan_tx_count > 0 THEN
    RAISE EXCEPTION 'Found % orphan [DEMO_TEST_ONLY] transaction(s) for user %. Clean up before seeding.', v_existing_orphan_tx_count, v_user_id;
  END IF;

  SELECT COUNT(*)
  INTO v_colliding_name_count
  FROM public.customers c
  WHERE c.user_id = v_user_id
    AND (
      lower(c.name) ~ '\mdemo\M'
      OR lower(c.name) ~ '\mtest\M'
      OR lower(c.name) ~ '\mcustomer\M'
    );

  IF v_colliding_name_count > 0 THEN
    RAISE EXCEPTION 'Found % existing customer(s) containing "demo", "test", or "customer" for user %. Use a clean QA account to avoid ambiguity.', v_colliding_name_count, v_user_id;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2. Insert exactly one synthetic demo customer
  -- --------------------------------------------------------------------------
  INSERT INTO public.customers (
    user_id,
    name,
    phone,
    notes
  )
  VALUES (
    v_user_id,
    '[DEMO] Test Customer',
    '0000000000',
    '[DEMO_TEST_ONLY] Synthetic Phase 4 voice-repayment test customer. Not real money or a real shop record.'
  )
  RETURNING id INTO v_demo_customer_id;

  GET DIAGNOSTICS v_inserted_rows = ROW_COUNT;
  IF v_inserted_rows <> 1 OR v_demo_customer_id IS NULL THEN
    RAISE EXCEPTION 'Expected 1 inserted demo customer row, got %.', v_inserted_rows;
  END IF;

  -- --------------------------------------------------------------------------
  -- 3. Insert exactly one synthetic credit_sale transaction for ₹1,000.00
  --    occurred_at is backdated 30 days so Today's Sales and the 7-day chart
  --    are not inflated by synthetic test credit.
  -- --------------------------------------------------------------------------
  INSERT INTO public.transactions (
    user_id,
    customer_id,
    transaction_type,
    amount,
    description,
    occurred_at
  )
  VALUES (
    v_user_id,
    v_demo_customer_id,
    'credit_sale',
    1000.00,
    '[DEMO_TEST_ONLY] Synthetic Phase 4 test udhaar balance (INR 1000.00) — not real money',
    now() - interval '30 days'
  )
  RETURNING id INTO v_demo_tx_id;

  GET DIAGNOSTICS v_inserted_rows = ROW_COUNT;
  IF v_inserted_rows <> 1 OR v_demo_tx_id IS NULL THEN
    RAISE EXCEPTION 'Expected 1 inserted demo credit_sale row, got %.', v_inserted_rows;
  END IF;

  -- --------------------------------------------------------------------------
  -- 4. Post-insert verification inside the same transaction
  --    Verify exactly 1 demo customer and 1 marked credit_sale for this QA user.
  -- --------------------------------------------------------------------------
  SELECT COUNT(*)
  INTO v_post_customer_count
  FROM public.customers c
  WHERE c.user_id = v_user_id
    AND c.name = '[DEMO] Test Customer'
    AND c.phone = '0000000000'
    AND COALESCE(c.notes, '') LIKE '[DEMO_TEST_ONLY]%';

  IF v_post_customer_count <> 1 THEN
    RAISE EXCEPTION 'Post-insert verification failed: expected 1 marked demo customer for user %, found %.', v_user_id, v_post_customer_count;
  END IF;

  SELECT COUNT(*)
  INTO v_post_tx_count
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.customer_id = v_demo_customer_id
    AND t.transaction_type = 'credit_sale'
    AND COALESCE(t.description, '') LIKE '[DEMO_TEST_ONLY]%';

  IF v_post_tx_count <> 1 THEN
    RAISE EXCEPTION 'Post-insert verification failed: expected 1 marked credit_sale for user %, found %.', v_user_id, v_post_tx_count;
  END IF;

  SELECT
    COALESCE((
      SELECT SUM(t.amount)
      FROM public.transactions t
      WHERE t.user_id = v_user_id
        AND t.customer_id = v_demo_customer_id
        AND t.transaction_type = 'credit_sale'
    ), 0)
    - COALESCE((
      SELECT SUM(r.amount)
      FROM public.repayments r
      WHERE r.user_id = v_user_id
        AND r.customer_id = v_demo_customer_id
    ), 0)
  INTO v_verified_outstanding;

  IF v_verified_outstanding <> 1000.00 THEN
    RAISE EXCEPTION 'Verification failed: expected synthetic outstanding balance 1000.00, got %.', v_verified_outstanding;
  END IF;

  RAISE NOTICE 'Seeded [DEMO] Test Customer (id=%) with synthetic credit_sale (id=%, amount=1000.00) for QA user %.',
    v_demo_customer_id, v_demo_tx_id, v_user_id;
END;
$$;

-- Verification summary of seeded test records
SELECT
  c.id AS demo_customer_id,
  c.user_id,
  c.name,
  c.phone,
  c.notes,
  t.id AS demo_transaction_id,
  t.transaction_type,
  t.amount AS seeded_credit_amount,
  t.description,
  t.occurred_at
FROM public.customers c
JOIN public.transactions t
  ON t.customer_id = c.id
 AND t.user_id = c.user_id
WHERE c.user_id = NULLIF(BTRIM(current_setting('dukaan_awaaz.qa_user_id', true)), '')::uuid
  AND c.name = '[DEMO] Test Customer'
  AND c.phone = '0000000000'
  AND c.notes LIKE '[DEMO_TEST_ONLY]%'
  AND t.transaction_type = 'credit_sale'
  AND t.description LIKE '[DEMO_TEST_ONLY]%';

COMMIT;
