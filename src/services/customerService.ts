import { supabase } from '@/lib/supabase';
import type { Customer, CustomerInput, CustomerWithAssignee } from '@/types';

const TABLE = 'customers';

export interface CustomerQuery {
  search?: string;
  status?: string;
  country?: string;
  industry?: string;
  assignedUserId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface CustomerResult {
  data: CustomerWithAssignee[];
  total: number;
}

export async function fetchCustomers(query: CustomerQuery): Promise<CustomerResult> {
  let countQ = supabase.from(TABLE).select('*', { count: 'exact', head: true });
  let dataQ = supabase
    .from(TABLE)
    .select('*, assignee:profiles!user_id(id, full_name, email, avatar_url)');

  if (query.search) {
    const s = query.search.trim();
    dataQ = dataQ.or(
      `name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%,company.ilike.%${s}%,city.ilike.%${s}%`
    );
    countQ = countQ.or(
      `name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%,company.ilike.%${s}%,city.ilike.%${s}%`
    );
  }
  if (query.status && query.status !== 'all') {
    dataQ = dataQ.eq('status', query.status);
    countQ = countQ.eq('status', query.status);
  }
  if (query.country && query.country !== 'all') {
    dataQ = dataQ.eq('country', query.country);
    countQ = countQ.eq('country', query.country);
  }
  if (query.industry && query.industry !== 'all') {
    dataQ = dataQ.eq('industry', query.industry);
    countQ = countQ.eq('industry', query.industry);
  }
  if (query.assignedUserId && query.assignedUserId !== 'all') {
    dataQ = dataQ.eq('user_id', query.assignedUserId);
    countQ = countQ.eq('user_id', query.assignedUserId);
  }
  if (query.dateFrom) {
    dataQ = dataQ.gte('created_at', query.dateFrom);
    countQ = countQ.gte('created_at', query.dateFrom);
  }
  if (query.dateTo) {
    dataQ = dataQ.lte('created_at', query.dateTo);
    countQ = countQ.lte('created_at', query.dateTo);
  }

  const sortCol = query.sortBy ?? 'created_at';
  const sortDir = query.sortDir ?? 'desc';
  dataQ = dataQ.order(sortCol, { ascending: sortDir === 'asc' });

  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 10;
  dataQ = dataQ.range((page - 1) * pageSize, page * pageSize - 1);

  const [countRes, dataRes] = await Promise.all([countQ, dataQ]);
  if (countRes.error) throw countRes.error;

  if (dataRes.error) {
    // Retry with constraint-named FK fallback or basic select
    let fallbackQ = supabase.from(TABLE).select('*, assignee:profiles!customers_user_id_fkey(id, full_name, email, avatar_url)');
    if (query.search) {
      const s = query.search.trim();
      fallbackQ = fallbackQ.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%,company.ilike.%${s}%,city.ilike.%${s}%`);
    }
    if (query.status && query.status !== 'all') fallbackQ = fallbackQ.eq('status', query.status);
    if (query.country && query.country !== 'all') fallbackQ = fallbackQ.eq('country', query.country);
    if (query.industry && query.industry !== 'all') fallbackQ = fallbackQ.eq('industry', query.industry);
    if (query.assignedUserId && query.assignedUserId !== 'all') fallbackQ = fallbackQ.eq('user_id', query.assignedUserId);
    if (query.dateFrom) fallbackQ = fallbackQ.gte('created_at', query.dateFrom);
    if (query.dateTo) fallbackQ = fallbackQ.lte('created_at', query.dateTo);
    fallbackQ = fallbackQ.order(sortCol, { ascending: sortDir === 'asc' }).range((page - 1) * pageSize, page * pageSize - 1);

    const fallbackRes = await fallbackQ;
    if (fallbackRes.error) {
      // Final fallback: plain select without join if relationship missing
      let plainQ = supabase.from(TABLE).select('*');
      if (query.search) {
        const s = query.search.trim();
        plainQ = plainQ.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%,company.ilike.%${s}%,city.ilike.%${s}%`);
      }
      if (query.status && query.status !== 'all') plainQ = plainQ.eq('status', query.status);
      if (query.country && query.country !== 'all') plainQ = plainQ.eq('country', query.country);
      if (query.industry && query.industry !== 'all') plainQ = plainQ.eq('industry', query.industry);
      if (query.assignedUserId && query.assignedUserId !== 'all') plainQ = plainQ.eq('user_id', query.assignedUserId);
      if (query.dateFrom) plainQ = plainQ.gte('created_at', query.dateFrom);
      if (query.dateTo) plainQ = plainQ.lte('created_at', query.dateTo);
      plainQ = plainQ.order(sortCol, { ascending: sortDir === 'asc' }).range((page - 1) * pageSize, page * pageSize - 1);

      const plainRes = await plainQ;
      if (plainRes.error) throw plainRes.error;
      return { data: (plainRes.data as CustomerWithAssignee[]) ?? [], total: countRes.count ?? 0 };
    }
    return { data: (fallbackRes.data as CustomerWithAssignee[]) ?? [], total: countRes.count ?? 0 };
  }

  return {
    data: (dataRes.data as CustomerWithAssignee[]) ?? [],
    total: countRes.count ?? 0,
  };
}

export async function fetchCustomerById(id: string): Promise<Customer | null> {
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Customer | null;
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const { data, error } = await supabase.from(TABLE).insert(input).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function updateCustomer(id: string, input: Partial<CustomerInput>): Promise<Customer> {
  const { data, error } = await supabase.from(TABLE).update(input).eq('id', id).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function deleteCustomer(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

export async function bulkDeleteCustomers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from(TABLE).delete().in('id', ids);
  if (error) throw error;
}

export async function importCustomers(inputs: CustomerInput[]): Promise<Customer[]> {
  if (inputs.length === 0) return [];
  const { data, error } = await supabase.from(TABLE).insert(inputs).select();
  if (error) throw error;
  return (data as Customer[]) ?? [];
}

export async function archiveCustomer(id: string): Promise<Customer> {
  const { data, error } = await supabase.from(TABLE).update({ archived: true, status: 'inactive' }).eq('id', id).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function restoreCustomer(id: string): Promise<Customer> {
  const { data, error } = await supabase.from(TABLE).update({ archived: false, status: 'active' }).eq('id', id).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function fetchDistinctValues(column: string): Promise<string[]> {
  const { data, error } = await supabase.from(TABLE).select(column).not(column, 'is', null);
  if (error) throw error;
  const set = new Set<string>();
  ((data as unknown as Record<string, unknown>[] | null) ?? []).forEach((row) => {
    const v = row[column];
    if (v) set.add(String(v));
  });
  return Array.from(set).sort();
}
