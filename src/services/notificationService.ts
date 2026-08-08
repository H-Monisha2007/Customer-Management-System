import { supabase } from '@/lib/supabase';
import type { Notification } from '@/types';

export interface NotificationQuery {
  filter?: 'all' | 'unread' | 'read';
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface NotificationResult {
  data: Notification[];
  total: number;
  unreadCount: number;
  readCount: number;
}

/**
 * Fetch notifications for current user with filtering, search, and pagination.
 * Computes exact total, unread, and read counts directly from database.
 */
export async function fetchNotificationsQuery(query: NotificationQuery = {}): Promise<NotificationResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { data: [], total: 0, unreadCount: 0, readCount: 0 };
  }

  // 1. Fetch counts across all, unread, read for user
  const [allRes, unreadRes, readRes] = await Promise.all([
    supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('read', false),
    supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('read', true),
  ]);

  if (allRes.error) throw allRes.error;

  const total = allRes.count ?? 0;
  const unreadCount = unreadRes.count ?? 0;
  const readCount = readRes.count ?? 0;

  // 2. Query paginated list
  let dbQuery = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (query.filter === 'unread') {
    dbQuery = dbQuery.eq('read', false);
  } else if (query.filter === 'read') {
    dbQuery = dbQuery.eq('read', true);
  }

  if (query.search && query.search.trim()) {
    const term = `%${query.search.trim()}%`;
    dbQuery = dbQuery.or(`title.ilike.${term},message.ilike.${term}`);
  }

  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error } = await dbQuery.range(from, to);
  if (error) throw error;

  return {
    data: (data as Notification[]) ?? [],
    total,
    unreadCount,
    readCount,
  };
}

/**
 * Fetch top recent notifications for header dropdown (limit 10).
 */
export async function fetchNotifications(): Promise<Notification[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data as Notification[]) ?? [];
}

/**
 * Get exact unread count for current user.
 */
export async function getUnreadNotificationCount(): Promise<number> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 0;

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('read', false);

  if (error) throw error;
  return count ?? 0;
}

/**
 * Mark a single notification as read for current user.
 */
export async function markNotificationRead(id: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id)
    .eq('user_id', user.id);
  if (error) throw error;
}

/**
 * Mark all unread notifications as read for current user.
 */
export async function markAllNotificationsRead(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', user.id)
    .eq('read', false);
  if (error) throw error;
}

/**
 * Delete a notification belonging to current user.
 */
export async function deleteNotification(id: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);
  if (error) throw error;
}

/**
 * Create notification for a recipient or current user.
 * Prevents accidental null user_id insertion.
 */
export async function createNotification(input: {
  title: string;
  message?: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  userId?: string;
}): Promise<void> {
  let targetUserId = input.userId;
  if (!targetUserId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    targetUserId = user.id;
  }

  const { error } = await supabase.from('notifications').insert({
    title: input.title,
    message: input.message ?? null,
    type: input.type ?? 'info',
    user_id: targetUserId,
  });
  if (error) throw error;
}

/**
 * Send notification to all active System Admin users (for events like new user registration, support tickets).
 */
export async function notifyAdmins(input: {
  title: string;
  message?: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}): Promise<void> {
  const { data: adminProfiles, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('role', 'admin');

  if (error || !adminProfiles || adminProfiles.length === 0) return;

  const rows = adminProfiles.map((p) => ({
    title: input.title,
    message: input.message ?? null,
    type: input.type ?? 'info',
    user_id: p.id,
  }));

  await supabase.from('notifications').insert(rows);
}
