-- Create support_tickets and ticket_replies tables (Enterprise support tickets)

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL CHECK (category IN ('general', 'technical', 'billing', 'feature_request', 'bug_report')),
  priority text NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  assigned_to uuid,
  attachments jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT support_tickets_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT support_tickets_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL
);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON support_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON support_tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON support_tickets(created_at DESC);

-- Trigger for auto-updating updated_at
DROP TRIGGER IF EXISTS set_support_tickets_updated_at ON support_tickets;
CREATE TRIGGER set_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Support tickets policies: owner-scoped, admins see all
DROP POLICY IF EXISTS "support_tickets_select_own_or_admin" ON support_tickets;
CREATE POLICY "support_tickets_select_own_or_admin"
  ON support_tickets FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "support_tickets_insert_own" ON support_tickets;
CREATE POLICY "support_tickets_insert_own"
  ON support_tickets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "support_tickets_update_own_or_admin" ON support_tickets;
CREATE POLICY "support_tickets_update_own_or_admin"
  ON support_tickets FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR is_admin())
  WITH CHECK (user_id = auth.uid() OR is_admin());

DROP POLICY IF EXISTS "support_tickets_delete_admin_only" ON support_tickets;
CREATE POLICY "support_tickets_delete_admin_only"
  ON support_tickets FOR DELETE TO authenticated
  USING (is_admin());

-- Ticket Replies Table
CREATE TABLE IF NOT EXISTS ticket_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  message text NOT NULL,
  attachments jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT ticket_replies_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);

ALTER TABLE ticket_replies ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ticket_replies_ticket_id ON ticket_replies(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_replies_created_at ON ticket_replies(created_at ASC);

-- Ticket replies policies
DROP POLICY IF EXISTS "ticket_replies_select_own_or_admin" ON ticket_replies;
CREATE POLICY "ticket_replies_select_own_or_admin"
  ON ticket_replies FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() 
    OR is_admin() 
    OR EXISTS (
      SELECT 1 FROM support_tickets 
      WHERE id = ticket_id AND (user_id = auth.uid() OR is_admin() OR assigned_to = auth.uid())
    )
  );

DROP POLICY IF EXISTS "ticket_replies_insert" ON ticket_replies;
CREATE POLICY "ticket_replies_insert"
  ON ticket_replies FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM support_tickets
      WHERE id = ticket_id AND (user_id = auth.uid() OR is_admin() OR assigned_to = auth.uid())
    )
  );

DROP POLICY IF EXISTS "ticket_replies_delete_admin_only" ON ticket_replies;
CREATE POLICY "ticket_replies_delete_admin_only"
  ON ticket_replies FOR DELETE TO authenticated
  USING (is_admin());
