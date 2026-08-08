import { supabase } from '@/lib/supabase';
import type { ActivityLog, ActivityLogWithUser } from '@/types';

export type AuditModule = 'auth' | 'customer' | 'user' | 'admin' | 'reports' | 'support';

interface LogActivityEntry {
  action: string;
  entity_type?: string;
  entity_id?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  module?: AuditModule;
  previous_value?: string;
  new_value?: string;
}

function getUserAgent(): string {
  if (typeof navigator === 'undefined') return 'unknown';
  return navigator.userAgent ?? 'unknown';
}

export async function logActivity(entry: LogActivityEntry): Promise<void> {
  const { error } = await supabase.from('activity_logs').insert({
    action: entry.action,
    entity_type: entry.entity_type ?? null,
    entity_id: entry.entity_id ?? null,
    description: entry.description ?? null,
    metadata: entry.metadata ?? null,
    module: entry.module ?? null,
    previous_value: entry.previous_value ?? null,
    new_value: entry.new_value ?? null,
    user_agent: getUserAgent(),
  });
  if (error) console.error('Failed to log activity:', error.message);
}

export async function fetchRecentActivity(limit = 10): Promise<ActivityLogWithUser[]> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, user:profiles!user_id(id, full_name, email, avatar_url, role)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!error && data) return data as ActivityLogWithUser[];

    const { data: data2, error: error2 } = await supabase
      .from('activity_logs')
      .select('*, user:profiles!activity_logs_user_id_fkey(id, full_name, email, avatar_url, role)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!error2 && data2) return data2 as ActivityLogWithUser[];

    const { data: data3 } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    return (data3 as ActivityLogWithUser[]) ?? [];
  } catch (err) {
    console.warn('fetchRecentActivity warning:', err);
    return [];
  }
}

export async function fetchAllActivity(limit = 100): Promise<ActivityLogWithUser[]> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, user:profiles!user_id(id, full_name, email, avatar_url, role)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!error && data) return data as ActivityLogWithUser[];

    const { data: data2, error: error2 } = await supabase
      .from('activity_logs')
      .select('*, user:profiles!activity_logs_user_id_fkey(id, full_name, email, avatar_url, role)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!error2 && data2) return data2 as ActivityLogWithUser[];

    const { data: data3 } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    return (data3 as ActivityLogWithUser[]) ?? [];
  } catch (err) {
    console.warn('fetchAllActivity warning:', err);
    return [];
  }
}

export async function fetchActivityByUser(userId: string, limit = 20): Promise<ActivityLog[]> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as ActivityLog[]) ?? [];
  } catch (err) {
    console.warn('fetchActivityByUser warning:', err);
    return [];
  }
}

export interface AuditLogQuery {
  search?: string;
  module?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogResult {
  data: ActivityLogWithUser[];
  total: number;
}

export async function fetchAuditLogs(query: AuditLogQuery): Promise<AuditLogResult> {
  try {
    let countQ = supabase.from('activity_logs').select('*', { count: 'exact', head: true });
    let dataQ = supabase
      .from('activity_logs')
      .select('*, user:profiles!user_id(id, full_name, email, avatar_url, role)');

    if (query.search) {
      const s = query.search.trim();
      dataQ = dataQ.or(`description.ilike.%${s}%,action.ilike.%${s}%`);
      countQ = countQ.or(`description.ilike.%${s}%,action.ilike.%${s}%`);
    }
    if (query.module && query.module !== 'all') {
      dataQ = dataQ.eq('module', query.module);
      countQ = countQ.eq('module', query.module);
    }
    if (query.action && query.action !== 'all') {
      dataQ = dataQ.eq('action', query.action);
      countQ = countQ.eq('action', query.action);
    }
    if (query.dateFrom) {
      dataQ = dataQ.gte('created_at', query.dateFrom);
      countQ = countQ.gte('created_at', query.dateFrom);
    }
    if (query.dateTo) {
      dataQ = dataQ.lte('created_at', query.dateTo);
      countQ = countQ.lte('created_at', query.dateTo);
    }

    dataQ = dataQ.order('created_at', { ascending: false });

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 15;
    dataQ = dataQ.range((page - 1) * pageSize, page * pageSize - 1);

    const [countRes, dataRes] = await Promise.all([countQ, dataQ]);

    if (dataRes.error) {
      // Fallback without strict foreign key name if relationship query failed
      let fallbackDataQ = supabase.from('activity_logs').select('*');
      if (query.search) {
        const s = query.search.trim();
        fallbackDataQ = fallbackDataQ.or(`description.ilike.%${s}%,action.ilike.%${s}%`);
      }
      if (query.module && query.module !== 'all') fallbackDataQ = fallbackDataQ.eq('module', query.module);
      if (query.action && query.action !== 'all') fallbackDataQ = fallbackDataQ.eq('action', query.action);
      if (query.dateFrom) fallbackDataQ = fallbackDataQ.gte('created_at', query.dateFrom);
      if (query.dateTo) fallbackDataQ = fallbackDataQ.lte('created_at', query.dateTo);
      fallbackDataQ = fallbackDataQ.order('created_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);

      const fallbackRes = await fallbackDataQ;
      return {
        data: (fallbackRes.data as ActivityLogWithUser[]) ?? [],
        total: countRes.count ?? 0,
      };
    }

    return {
      data: (dataRes.data as ActivityLogWithUser[]) ?? [],
      total: countRes.count ?? 0,
    };
  } catch (err) {
    console.warn('fetchAuditLogs warning:', err);
    return { data: [], total: 0 };
  }
}

export async function fetchAuditLogById(id: string): Promise<ActivityLogWithUser | null> {
  try {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, user:profiles!user_id(id, full_name, email, avatar_url, role)')
      .eq('id', id)
      .maybeSingle();
    if (!error && data) return data as ActivityLogWithUser;

    const { data: data2 } = await supabase
      .from('activity_logs')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return data2 as ActivityLogWithUser | null;
  } catch {
    return null;
  }
}
