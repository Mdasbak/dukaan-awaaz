-- ============================================================================
-- Dukaan Awaaz — DEVELOPMENT-ONLY Demo Repayment Cleanup Script (REVISED)
-- ============================================================================
-- PURPOSE:
--   Safely inspects and removes ONLY the synthetic demo customer
--   ("[DEMO] Test Customer"), its single synthetic "[DEMO_TEST_ONLY]"
--   credit_sale transaction, and repayments belonging to that exact locked
--   demo customer (including customer-level repayments inserted by
--   record_customer_repayment with NULL transaction_id).
--
-- OPERATOR WORKFLOW (RUN IN TWO SEPARATE STEPS IN SUPABASE SQL EDITOR):
--   STEP 1 — Highlight and execute ONLY "SECTION 1: READ-ONLY PREVIEW" below.
--            Inspect every returned row carefully before deleting anything.
--            Verify that:
--              a) The top 'preflight_summary' row starts with 'OK: ready for SECTION 2 cleanup'.
--              b) Exactly 1 demo customer ("0000000000", "[DEMO_TEST_ONLY]...")
--                 and 1 marked credit_sale transaction appear.
--              c) Every listed repayment has an 'OK: ...' safety_check
--                 (NULL transaction_id from record_customer_repayment or an
--                  exact match to the marked demo transaction are both valid;
--                  only repayments pointing to an unrelated transaction abort).
--   STEP 2 — Only after inspecting SECTION 1 results, replace
--            REPLACE_WITH_QA_SHOPKEEPER_UUID in SECTION 2, then highlight and
--            execute "SECTION 2: LOCKED TRANSACTIONAL CLEANUP & VERIFICATION".
--
-- ADVISORY LOCK DERIVATION (IDENTICAL TO dev-demo-repayment-seed.sql):
--   Derived deterministically from the validated QA shopkeeper UUID:
--     v_lock_hash := md5('dukaan_awaaz:qa_demo:' || v_user_id::text);
--     v_lock_key1 := ('x' || substr(v_lock_hash, 1, 8))::bit(32)::integer;
--     v_lock_key2 := ('x' || substr(v_lock_hash, 9, 8))::bit(32)::integer;
--     PERFORM pg_advisory_xact_lock(v_lock_key1, v_lock_key2);
--   Acquired in SECTION 2 immediately after UUID syntax validation and BEFORE
--   checking for or modifying any demo records. Released on COMMIT/ROLLBACK.
--
-- IMPORTANT SAFETY NOTES:
--   - Intended for manual execution by the database owner (`postgres`) in
--     Supabase SQL Editor.
--   - Zero changes to RLS policies, grants, triggers, functions, or RPCs.
--   - Never deletes unmarked records, other customers, or other users' data.
-- ============================================================================


-- ============================================================================
-- SECTION 1: READ-ONLY PREVIEW (INDEPENDENTLY EXECUTABLE — NO WRITES)
-- Highlight ONLY this SELECT statement and click Run.
-- Replace REPLACE_WITH_QA_SHOPKEEPER_UUID below before running.
-- Never returns a silent empty result: always emits a 'preflight_summary' row.
-- ============================================================================
WITH qa_input AS (
  SELECT NULLIF(BTRIM('REPLACE_WITH_QA_SHOPKEEPER_UUID'), '') AS raw_user_id
),
validated_input AS (
  SELECT
    q.raw_user_id,
    CASE
      WHEN q.raw_user_id IS NULL OR q.raw_user_id = 'REPLACE_WITH_QA_SHOPKEEPER_UUID'
        THEN 'PLACEHOLDER_OR_EMPTY'
      WHEN q.raw_user_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN 'INVALID_FORMAT'
      WHEN lower(q.raw_user_id) = '00000000-0000-0000-0000-000000000000'
        THEN 'NIL_UUID'
      ELSE 'VALID_UUID'
    END AS uuid_status,
    CASE
      WHEN q.raw_user_id IS NOT NULL
       AND q.raw_user_id <> 'REPLACE_WITH_QA_SHOPKEEPER_UUID'
       AND q.raw_user_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       AND lower(q.raw_user_id) <> '00000000-0000-0000-0000-000000000000'
      THEN q.raw_user_id::uuid
      ELSE NULL::uuid
    END AS user_id
  FROM qa_input q
),
auth_check AS (
  SELECT
    v.raw_user_id,
    v.uuid_status,
    v.user_id,
    (
      v.user_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v.user_id)
    ) AS auth_user_exists
  FROM validated_input v
),
candidate_customers AS (
  SELECT
    c.id,
    c.user_id,
    c.name,
    c.phone,
    c.notes,
    c.created_at,
    (
      c.name = '[DEMO] Test Customer'
      AND c.phone = '0000000000'
      AND COALESCE(c.notes, '') LIKE '[DEMO_TEST_ONLY]%'
    ) AS exact_marker_match
  FROM public.customers c
  JOIN auth_check a
    ON a.auth_user_exists
   AND c.user_id = a.user_id
  WHERE c.name = '[DEMO] Test Customer'
     OR COALESCE(c.notes, '') LIKE '%[DEMO_TEST_ONLY]%'
),
candidate_transactions AS (
  SELECT
    t.id,
    t.user_id,
    t.customer_id,
    t.transaction_type,
    t.amount,
    t.description,
    t.occurred_at,
    (
      t.transaction_type = 'credit_sale'
      AND COALESCE(t.description, '') LIKE '[DEMO_TEST_ONLY]%'
    ) AS is_marked_credit_sale
  FROM public.transactions t
  JOIN candidate_customers c
    ON c.id = t.customer_id
   AND c.user_id = t.user_id
),
candidate_repayments AS (
  SELECT
    r.id,
    r.user_id,
    r.customer_id,
    r.transaction_id,
    r.amount,
    r.payment_method,
    r.paid_at
  FROM public.repayments r
  JOIN candidate_customers c
    ON c.id = r.customer_id
   AND c.user_id = r.user_id
),
counts AS (
  SELECT
    (SELECT COUNT(*) FROM candidate_customers) AS customer_count,
    (SELECT COUNT(*) FROM candidate_customers WHERE exact_marker_match) AS exact_customer_count,
    (SELECT COUNT(*) FROM candidate_transactions WHERE is_marked_credit_sale) AS marked_tx_count,
    (SELECT COUNT(*) FROM candidate_transactions WHERE NOT is_marked_credit_sale) AS unmarked_tx_count,
    (SELECT COUNT(*) FROM candidate_repayments) AS repayment_count,
    (SELECT COUNT(*) FROM candidate_repayments WHERE transaction_id IS NULL) AS null_tx_repayment_count,
    (
      SELECT COUNT(*)
      FROM candidate_repayments r
      WHERE r.transaction_id IS NOT NULL
        AND (
          (SELECT COUNT(*) FROM candidate_transactions WHERE is_marked_credit_sale) <> 1
          OR r.transaction_id IS DISTINCT FROM (
            SELECT t.id
            FROM candidate_transactions t
            WHERE t.is_marked_credit_sale
            ORDER BY t.occurred_at, t.id
            LIMIT 1
          )
        )
    ) AS mismatched_tx_repayment_count,
    (
      SELECT t.id
      FROM candidate_transactions t
      WHERE t.is_marked_credit_sale
      ORDER BY t.occurred_at, t.id
      LIMIT 1
    ) AS single_marked_tx_id
)
SELECT
  'preflight_summary' AS target_record_type,
  NULL::uuid AS record_id,
  a.user_id,
  NULL::uuid AS customer_id,
  ct.single_marked_tx_id AS transaction_id,
  NULL::numeric AS amount,
  'customers=' || ct.customer_count
    || ', marked_credit_sales=' || ct.marked_tx_count
    || ', unmarked_txs=' || ct.unmarked_tx_count
    || ', repayments=' || ct.repayment_count
    || ' (null_tx=' || ct.null_tx_repayment_count || ')' AS detail,
  CASE
    WHEN a.uuid_status = 'PLACEHOLDER_OR_EMPTY'
      THEN 'BLOCKER: QA shopkeeper UUID is required (replace REPLACE_WITH_QA_SHOPKEEPER_UUID)'
    WHEN a.uuid_status = 'INVALID_FORMAT'
      THEN 'BLOCKER: invalid UUID format (' || COALESCE(a.raw_user_id, '<null>') || ')'
    WHEN a.uuid_status = 'NIL_UUID'
      THEN 'BLOCKER: nil UUID (00000000-0000-0000-0000-000000000000) is not allowed'
    WHEN NOT a.auth_user_exists
      THEN 'BLOCKER: target UUID does not exist in auth.users'
    WHEN ct.customer_count = 0
      THEN 'BLOCKER: missing demo customer (no [DEMO] Test Customer / [DEMO_TEST_ONLY] record found)'
    WHEN ct.customer_count > 1
      THEN 'BLOCKER: duplicate demo customers found (' || ct.customer_count || ' rows — cleanup will abort)'
    WHEN ct.exact_customer_count <> 1
      THEN 'BLOCKER: demo customer marker mismatch (name/phone/notes — cleanup will abort)'
    WHEN ct.unmarked_tx_count > 0
      THEN 'BLOCKER: found ' || ct.unmarked_tx_count || ' unmarked or non-credit_sale transaction(s) — cleanup will abort'
    WHEN ct.marked_tx_count = 0
      THEN 'BLOCKER: missing marked [DEMO_TEST_ONLY] credit_sale transaction — cleanup will abort'
    WHEN ct.marked_tx_count > 1
      THEN 'BLOCKER: duplicate marked [DEMO_TEST_ONLY] credit_sale transactions found (' || ct.marked_tx_count || ' rows — cleanup will abort)'
    WHEN ct.mismatched_tx_repayment_count > 0
      THEN 'BLOCKER: found ' || ct.mismatched_tx_repayment_count || ' repayment(s) referencing an unrelated transaction_id — cleanup will abort'
    ELSE 'OK: ready for SECTION 2 cleanup (1 demo customer, 1 marked credit_sale, ' || ct.repayment_count || ' customer repayment(s))'
  END AS safety_check,
  NULL::timestamptz AS record_timestamp
FROM auth_check a
CROSS JOIN counts ct

UNION ALL

SELECT
  'customer' AS target_record_type,
  c.id AS record_id,
  c.user_id,
  c.id AS customer_id,
  NULL::uuid AS transaction_id,
  NULL::numeric AS amount,
  c.name || ' | ' || COALESCE(c.phone, '<null>') || ' | ' || COALESCE(c.notes, '<null>') AS detail,
  CASE
    WHEN ct.customer_count > 1 THEN 'BLOCKER: duplicate demo customer (cleanup will abort)'
    WHEN NOT c.exact_marker_match THEN 'BLOCKER: exact marker mismatch on name/phone/notes (cleanup will abort)'
    ELSE 'OK: unique demo customer'
  END AS safety_check,
  c.created_at AS record_timestamp
FROM candidate_customers c
CROSS JOIN counts ct

UNION ALL

SELECT
  'transaction' AS target_record_type,
  t.id AS record_id,
  t.user_id,
  t.customer_id,
  t.id AS transaction_id,
  t.amount,
  COALESCE(t.transaction_type::text, '<null>') || ' | ' || COALESCE(t.description, '<null>') AS detail,
  CASE
    WHEN NOT t.is_marked_credit_sale THEN 'BLOCKER: unmarked or non-credit_sale transaction (cleanup will abort)'
    WHEN ct.marked_tx_count > 1 THEN 'BLOCKER: duplicate marked credit_sale transaction (cleanup will abort)'
    ELSE 'OK: unique marked credit_sale'
  END AS safety_check,
  t.occurred_at AS record_timestamp
FROM candidate_transactions t
CROSS JOIN counts ct

UNION ALL

SELECT
  'repayment' AS target_record_type,
  r.id AS record_id,
  r.user_id,
  r.customer_id,
  r.transaction_id,
  r.amount,
  COALESCE(r.payment_method, 'unknown') AS detail,
  CASE
    WHEN ct.marked_tx_count = 0 THEN 'BLOCKER: missing marked demo transaction (cleanup will abort)'
    WHEN ct.marked_tx_count > 1 THEN 'BLOCKER: duplicate marked demo transactions (cleanup will abort)'
    WHEN r.transaction_id IS NULL THEN 'OK: customer-level repayment (NULL transaction_id)'
    WHEN r.transaction_id = ct.single_marked_tx_id THEN 'OK: matches exact demo transaction'
    ELSE 'BLOCKER: references unrelated transaction (cleanup will abort)'
  END AS safety_check,
  r.paid_at AS record_timestamp
FROM candidate_repayments r
CROSS JOIN counts ct

ORDER BY
  CASE target_record_type
    WHEN 'preflight_summary' THEN 0
    WHEN 'customer' THEN 1
    WHEN 'transaction' THEN 2
    ELSE 3
  END,
  record_timestamp,
  record_id;


-- ============================================================================
-- SECTION 2: LOCKED TRANSACTIONAL CLEANUP & POST-DELETE VERIFICATION
-- ONLY run after inspecting SECTION 1 preview output above.
-- Replace REPLACE_WITH_QA_SHOPKEEPER_UUID below before running.
-- ============================================================================
BEGIN;

SELECT set_config(
  'dukaan_awaaz.qa_user_id',
  'REPLACE_WITH_QA_SHOPKEEPER_UUID',
  true
);

DO $$
DECLARE
  v_raw_user_id text := NULLIF(BTRIM(current_setting('dukaan_awaaz.qa_user_id', true)), '');
  v_user_id uuid;
  v_lock_hash text;
  v_lock_key1 integer;
  v_lock_key2 integer;
  v_auth_user_exists boolean := false;

  v_customer_row record;
  v_customer_count integer := 0;
  v_demo_customer_id uuid;
  v_demo_name text;
  v_demo_phone text;
  v_demo_notes text;

  v_tx_row record;
  v_unmarked_tx_count integer := 0;
  v_marked_tx_count integer := 0;
  v_demo_tx_id uuid;

  v_rep_row record;
  v_other_tx_repayment_count integer := 0;
  v_target_repayment_ids uuid[] := ARRAY[]::uuid[];
  v_expected_repayment_count integer := 0;

  v_deleted_repayments integer := 0;
  v_deleted_transactions integer := 0;
  v_deleted_customers integer := 0;

  v_leftover_customer_by_id boolean := false;
  v_leftover_tx_by_id boolean := false;
  v_leftover_repayments_by_id integer := 0;
  v_remaining_marked_customers integer := 0;
  v_remaining_marked_transactions integer := 0;
  v_remaining_customer_repayments integer := 0;
BEGIN
  -- --------------------------------------------------------------------------
  -- 2a. Explicit UUID validation (identical to dev-demo-repayment-seed.sql)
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
  -- 2b. Acquire transaction-scoped advisory lock BEFORE checking/modifying rows.
  --     Derivation matches dev-demo-repayment-seed.sql identically:
  --       md5('dukaan_awaaz:qa_demo:' || v_user_id::text) -> two 32-bit int keys.
  -- --------------------------------------------------------------------------
  v_lock_hash := md5('dukaan_awaaz:qa_demo:' || v_user_id::text);
  v_lock_key1 := ('x' || substr(v_lock_hash, 1, 8))::bit(32)::integer;
  v_lock_key2 := ('x' || substr(v_lock_hash, 9, 8))::bit(32)::integer;

  PERFORM pg_advisory_xact_lock(v_lock_key1, v_lock_key2);

  -- Verify target user exists in auth.users
  SELECT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = v_user_id
  )
  INTO v_auth_user_exists;

  IF NOT v_auth_user_exists THEN
    RAISE EXCEPTION 'Target UUID % does not exist in auth.users. Aborting cleanup.', v_user_id;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2c. Preflight + FOR UPDATE row locks on target demo customer
  -- --------------------------------------------------------------------------
  FOR v_customer_row IN
    SELECT c.id, c.name, c.phone, c.notes
    FROM public.customers c
    WHERE c.user_id = v_user_id
      AND (
        c.name = '[DEMO] Test Customer'
        OR COALESCE(c.notes, '') LIKE '%[DEMO_TEST_ONLY]%'
      )
    ORDER BY c.created_at, c.id
    FOR UPDATE
  LOOP
    v_customer_count := v_customer_count + 1;
    v_demo_customer_id := v_customer_row.id;
    v_demo_name := v_customer_row.name;
    v_demo_phone := v_customer_row.phone;
    v_demo_notes := v_customer_row.notes;
  END LOOP;

  IF v_customer_count = 0 THEN
    RAISE EXCEPTION 'No demo customer matching [DEMO] Test Customer / [DEMO_TEST_ONLY] found for user %. Aborting.', v_user_id;
  END IF;

  IF v_customer_count > 1 THEN
    RAISE EXCEPTION 'Ambiguous match: % demo customer candidates found for user %. Aborting cleanup.', v_customer_count, v_user_id;
  END IF;

  IF v_demo_customer_id IS NULL
     OR v_demo_name IS DISTINCT FROM '[DEMO] Test Customer'
     OR v_demo_phone IS DISTINCT FROM '0000000000'
     OR COALESCE(v_demo_notes, '') NOT LIKE '[DEMO_TEST_ONLY]%' THEN
    RAISE EXCEPTION 'Customer % failed exact demo marker verification (name/phone/notes mismatch). Aborting without deleting.', v_demo_customer_id;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2d. Preflight + FOR UPDATE row locks on target transactions
  --     Require exactly 1 marked credit_sale transaction and 0 unmarked ones.
  -- --------------------------------------------------------------------------
  FOR v_tx_row IN
    SELECT t.id, t.transaction_type, t.description
    FROM public.transactions t
    WHERE t.user_id = v_user_id
      AND t.customer_id = v_demo_customer_id
    ORDER BY t.occurred_at, t.id
    FOR UPDATE
  LOOP
    IF v_tx_row.transaction_type IS DISTINCT FROM 'credit_sale'
       OR COALESCE(v_tx_row.description, '') NOT LIKE '[DEMO_TEST_ONLY]%' THEN
      v_unmarked_tx_count := v_unmarked_tx_count + 1;
    ELSE
      v_marked_tx_count := v_marked_tx_count + 1;
      v_demo_tx_id := v_tx_row.id;
    END IF;
  END LOOP;

  IF v_unmarked_tx_count > 0 THEN
    RAISE EXCEPTION 'Safety abort: found % unmarked or non-credit_sale transaction(s) on demo customer %. Nothing deleted.', v_unmarked_tx_count, v_demo_customer_id;
  END IF;

  IF v_marked_tx_count <> 1 OR v_demo_tx_id IS NULL THEN
    RAISE EXCEPTION 'Safety abort: expected exactly 1 [DEMO_TEST_ONLY] credit_sale transaction on customer %, found %.', v_demo_customer_id, v_marked_tx_count;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2e. Preflight + FOR UPDATE row locks on target repayments
  --     Allows customer-level repayments with NULL transaction_id (created by
  --     record_customer_repayment RPC) as well as repayments referencing
  --     v_demo_tx_id. Aborts only if any repayment references another tx.
  -- --------------------------------------------------------------------------
  FOR v_rep_row IN
    SELECT r.id, r.transaction_id
    FROM public.repayments r
    WHERE r.user_id = v_user_id
      AND r.customer_id = v_demo_customer_id
    ORDER BY r.paid_at, r.id
    FOR UPDATE
  LOOP
    IF v_rep_row.transaction_id IS NOT NULL
       AND v_rep_row.transaction_id IS DISTINCT FROM v_demo_tx_id THEN
      v_other_tx_repayment_count := v_other_tx_repayment_count + 1;
    ELSE
      v_target_repayment_ids := array_append(v_target_repayment_ids, v_rep_row.id);
    END IF;
  END LOOP;

  IF v_other_tx_repayment_count > 0 THEN
    RAISE EXCEPTION 'Safety abort: found % repayment(s) referencing a different transaction_id (expected NULL or %) on demo customer %. Nothing deleted.', v_other_tx_repayment_count, v_demo_tx_id, v_demo_customer_id;
  END IF;

  v_expected_repayment_count := COALESCE(array_length(v_target_repayment_ids, 1), 0);

  RAISE NOTICE 'Preflight passed & rows locked: user=%, customer=%, tx=%, repayments=%.',
    v_user_id, v_demo_customer_id, v_demo_tx_id, v_expected_repayment_count;

  -- --------------------------------------------------------------------------
  -- 2f. Foreign-key-safe deletion restricted to exact locked demo customer & user
  -- --------------------------------------------------------------------------
  IF v_expected_repayment_count > 0 THEN
    DELETE FROM public.repayments r
    WHERE r.id = ANY(v_target_repayment_ids)
      AND r.user_id = v_user_id
      AND r.customer_id = v_demo_customer_id
      AND (
        r.transaction_id IS NULL
        OR r.transaction_id = v_demo_tx_id
      );
    GET DIAGNOSTICS v_deleted_repayments = ROW_COUNT;

    IF v_deleted_repayments <> v_expected_repayment_count THEN
      RAISE EXCEPTION 'Expected to delete % repayment(s), deleted %. Rolling back.', v_expected_repayment_count, v_deleted_repayments;
    END IF;
  END IF;

  DELETE FROM public.transactions t
  WHERE t.id = v_demo_tx_id
    AND t.user_id = v_user_id
    AND t.customer_id = v_demo_customer_id
    AND t.transaction_type = 'credit_sale'
    AND t.description LIKE '[DEMO_TEST_ONLY]%';
  GET DIAGNOSTICS v_deleted_transactions = ROW_COUNT;

  IF v_deleted_transactions <> 1 THEN
    RAISE EXCEPTION 'Expected to delete exactly 1 demo transaction (%), deleted %. Rolling back.', v_demo_tx_id, v_deleted_transactions;
  END IF;

  DELETE FROM public.customers c
  WHERE c.id = v_demo_customer_id
    AND c.user_id = v_user_id
    AND c.name = '[DEMO] Test Customer'
    AND c.phone = '0000000000'
    AND c.notes LIKE '[DEMO_TEST_ONLY]%';
  GET DIAGNOSTICS v_deleted_customers = ROW_COUNT;

  IF v_deleted_customers <> 1 THEN
    RAISE EXCEPTION 'Expected to delete exactly 1 demo customer (%), deleted %. Rolling back.', v_demo_customer_id, v_deleted_customers;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2g. Post-delete verification on exact target IDs + all demo markers
  -- --------------------------------------------------------------------------
  SELECT EXISTS (
    SELECT 1 FROM public.customers c WHERE c.id = v_demo_customer_id
  )
  INTO v_leftover_customer_by_id;

  SELECT EXISTS (
    SELECT 1 FROM public.transactions t WHERE t.id = v_demo_tx_id
  )
  INTO v_leftover_tx_by_id;

  IF v_expected_repayment_count > 0 THEN
    SELECT COUNT(*)
    INTO v_leftover_repayments_by_id
    FROM public.repayments r
    WHERE r.id = ANY(v_target_repayment_ids);
  END IF;

  SELECT COUNT(*)
  INTO v_remaining_marked_customers
  FROM public.customers c
  WHERE c.user_id = v_user_id
    AND (
      c.name = '[DEMO] Test Customer'
      OR COALESCE(c.notes, '') LIKE '%[DEMO_TEST_ONLY]%'
    );

  SELECT COUNT(*)
  INTO v_remaining_marked_transactions
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND (
      t.customer_id = v_demo_customer_id
      OR COALESCE(t.description, '') LIKE '%[DEMO_TEST_ONLY]%'
    );

  SELECT COUNT(*)
  INTO v_remaining_customer_repayments
  FROM public.repayments r
  WHERE r.user_id = v_user_id
    AND (
      r.customer_id = v_demo_customer_id
      OR r.transaction_id = v_demo_tx_id
    );

  IF v_leftover_customer_by_id
     OR v_leftover_tx_by_id
     OR v_leftover_repayments_by_id > 0
     OR v_remaining_marked_customers > 0
     OR v_remaining_marked_transactions > 0
     OR v_remaining_customer_repayments > 0 THEN
    RAISE EXCEPTION 'Post-delete verification failed (leftover customer=%, tx=%, repayments=%, marked customers=%, marked txs=%, customer repayments=%). Rolling back.',
      v_leftover_customer_by_id,
      v_leftover_tx_by_id,
      v_leftover_repayments_by_id,
      v_remaining_marked_customers,
      v_remaining_marked_transactions,
      v_remaining_customer_repayments;
  END IF;

  -- Pass validated target IDs to the post-delete summary SELECT before COMMIT
  PERFORM set_config('dukaan_awaaz.deleted_customer_id', v_demo_customer_id::text, true);
  PERFORM set_config('dukaan_awaaz.deleted_tx_id', v_demo_tx_id::text, true);
  PERFORM set_config(
    'dukaan_awaaz.deleted_repayment_ids',
    array_to_string(v_target_repayment_ids, ','),
    true
  );

  RAISE NOTICE 'Cleanup verified: deleted % repayment(s), % transaction (%), % customer (%).',
    v_deleted_repayments, v_deleted_transactions, v_demo_tx_id, v_deleted_customers, v_demo_customer_id;
END;
$$;

-- Post-delete verification result set (verifies exact IDs + demo markers = 0)
WITH verified_ids AS (
  SELECT
    NULLIF(BTRIM(current_setting('dukaan_awaaz.qa_user_id', true)), '')::uuid AS user_id,
    NULLIF(BTRIM(current_setting('dukaan_awaaz.deleted_customer_id', true)), '')::uuid AS deleted_customer_id,
    NULLIF(BTRIM(current_setting('dukaan_awaaz.deleted_tx_id', true)), '')::uuid AS deleted_tx_id,
    COALESCE(
      string_to_array(
        NULLIF(BTRIM(current_setting('dukaan_awaaz.deleted_repayment_ids', true)), ''),
        ','
      )::uuid[],
      ARRAY[]::uuid[]
    ) AS deleted_repayment_ids
)
SELECT
  v.user_id,
  v.deleted_customer_id,
  v.deleted_tx_id,
  v.deleted_repayment_ids,
  (SELECT COUNT(*) FROM public.customers c WHERE c.id = v.deleted_customer_id) AS remaining_target_customer_by_id,
  (SELECT COUNT(*) FROM public.transactions t WHERE t.id = v.deleted_tx_id) AS remaining_target_tx_by_id,
  (SELECT COUNT(*) FROM public.repayments r WHERE r.id = ANY(v.deleted_repayment_ids)) AS remaining_target_repayments_by_id,
  (
    SELECT COUNT(*)
    FROM public.customers c
    WHERE c.user_id = v.user_id
      AND (c.name = '[DEMO] Test Customer' OR COALESCE(c.notes, '') LIKE '%[DEMO_TEST_ONLY]%')
  ) AS remaining_marked_customers,
  (
    SELECT COUNT(*)
    FROM public.transactions t
    WHERE t.user_id = v.user_id
      AND COALESCE(t.description, '') LIKE '%[DEMO_TEST_ONLY]%'
  ) AS remaining_marked_transactions,
  (
    SELECT COUNT(*)
    FROM public.repayments r
    WHERE r.user_id = v.user_id
      AND (
        r.customer_id = v.deleted_customer_id
        OR r.transaction_id = v.deleted_tx_id
      )
  ) AS remaining_target_repayments_by_fk
FROM verified_ids v;

COMMIT;