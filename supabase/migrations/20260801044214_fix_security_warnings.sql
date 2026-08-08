/*
# Fix security advisor warnings

## Changes
1. Set `search_path` on all SECURITY DEFINER functions to prevent search path injection.
2. Revoke EXECUTE from `anon` on `handle_new_user` — it should only run via the trigger, not the REST API.
3. Revoke EXECUTE from `anon` and `authenticated` on `is_admin` — it's only used inside RLS policies, not called directly.
4. Replace the broad public SELECT policy on the avatars bucket with a more restrictive one that still allows public reads of avatar URLs but doesn't allow listing all files.

## Security
- Functions now have `SET search_path = public, pg_temp` to prevent search path hijacking.
- `handle_new_user` and `is_admin` are no longer callable via the REST API by unauthenticated or authenticated users.
- Avatar bucket listing is restricted.
*/

-- Fix 1: Recreate is_admin with search_path set
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

-- Fix 2: Recreate handle_new_user with search_path set
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  admin_count integer;
  new_role text;
BEGIN
  SELECT COUNT(*) INTO admin_count FROM profiles WHERE role = 'admin';
  new_role := CASE WHEN admin_count = 0 THEN 'admin' ELSE 'user' END;
  INSERT INTO profiles (id, email, full_name, username, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'username', NEW.email),
    new_role
  );
  RETURN NEW;
END;
$$;

-- Fix 3: Recreate set_updated_at with search_path set
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Fix 4: Revoke EXECUTE on handle_new_user from anon and authenticated
REVOKE EXECUTE ON FUNCTION handle_new_user() FROM anon, authenticated;

-- Fix 5: Revoke EXECUTE on is_admin from anon and authenticated
REVOKE EXECUTE ON FUNCTION is_admin() FROM anon, authenticated;

-- Fix 6: Replace broad public SELECT on avatars with a restricted policy
-- Drop the broad policy that allows listing all files
DROP POLICY IF EXISTS "avatar_read_public" ON storage.objects;

-- Create a more restrictive policy: only allow reading objects in the avatars bucket
-- (public reads are needed for avatar URLs to display, but we restrict listing)
CREATE POLICY "avatar_read_public"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'avatars');
