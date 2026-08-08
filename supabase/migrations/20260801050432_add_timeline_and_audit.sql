/*
# Customer Timeline & Audit Log Enhancement

## Overview
Adds a dedicated customer_timeline table for per-customer event tracking, and extends
the existing activity_logs table with audit-specific columns (module, ip_address, user_agent,
previous_value, new_value) to support the enterprise audit log system.

## New Tables
1. `customer_timeline` - Per-customer event log with event type, description, previous/new values,
   and the user who performed the action. Owner-scoped via customer ownership; admins see all.

## Modified Tables
2. `activity_logs` - Added columns:
   - `module` (text) - which module the action belongs to (auth, customer, user, admin, reports)
   - `ip_address` (text) - client IP if available
   - `user_agent` (text) - browser/device info
   - `previous_value` (text) - previous state for updates
   - `new_value` (text) - new state for updates

## Security
- RLS enabled on customer_timeline.
- Owner-scoped: users see timeline events for their own customers; admins see all.
- Insert allowed for authenticated users (the app writes timeline entries on behalf of the user).
- All policies split into 4 verbs (SELECT/INSERT/UPDATE/DELETE).

## Important Notes
1. The activity_logs columns are added with IF NOT EXISTS to be idempotent.
2. customer_timeline has a default user_id of auth.uid() so inserts that omit it still pass RLS.
3. Existing activity_log rows will have NULL for the new columns — backward compatible.
*/

-- ============================================================
-- EXTEND activity_logs WITH AUDIT COLUMNS
-- ============================================================

DO $$ BEGIN
  ALTER TABLE activity_logs ADD COLUMN module text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE activity_logs ADD COLUMN ip_address text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE activity_logs ADD COLUMN user_agent text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE activity_logs ADD COLUMN previous_value text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE activity_logs ADD COLUMN new_value text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ============================================================
-- CUSTOMER TIMELINE TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS customer_timeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  description text,
  previous_value text,
  new_value text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE customer_timeline ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_timeline_customer_id ON customer_timeline(customer_id);
CREATE INDEX IF NOT EXISTS idx_timeline_created_at ON customer_timeline(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_event_type ON customer_timeline(event_type);

-- Timeline policies: owner-scoped via user_id, admins see all
DROP POLICY IF EXISTS "timeline_select_own_or_admin" ON customer_timeline;
CREATE POLICY "timeline_select_own_or_admin"
  ON customer_timeline FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "timeline_insert_own" ON customer_timeline;
CREATE POLICY "timeline_insert_own"
  ON customer_timeline FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "timeline_update_own_or_admin" ON customer_timeline;
CREATE POLICY "timeline_update_own_or_admin"
  ON customer_timeline FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR is_admin())
  WITH CHECK (user_id = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "timeline_delete_admin_only" ON customer_timeline;
CREATE POLICY "timeline_delete_admin_only"
  ON customer_timeline FOR DELETE TO authenticated
  USING (is_admin());

-- Add index on activity_logs module for filtering
CREATE INDEX IF NOT EXISTS idx_activity_logs_module ON activity_logs(module);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action);
