import { supabase } from '@/lib/supabase';
import type { FollowUp } from '@/types';

export async function fetchUpcomingFollowUps(limit = 5): Promise<FollowUp[]> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('follow_ups')
    .select('*')
    .eq('status', 'pending')
    .gte('due_date', now)
    .order('due_date', { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data as FollowUp[]) ?? [];
}

export async function fetchFollowUpsByCustomer(customerId: string): Promise<FollowUp[]> {
  const { data, error } = await supabase
    .from('follow_ups')
    .select('*')
    .eq('customer_id', customerId)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return (data as FollowUp[]) ?? [];
}

export async function createFollowUp(input: {
  customer_id: string;
  title: string;
  description?: string;
  due_date: string;
}): Promise<FollowUp> {
  const { data, error } = await supabase
    .from('follow_ups')
    .insert({ ...input, status: 'pending' })
    .select()
    .single();
  if (error) throw error;
  return data as FollowUp;
}

export async function updateFollowUpStatus(id: string, status: 'pending' | 'completed' | 'cancelled'): Promise<void> {
  const { error } = await supabase.from('follow_ups').update({ status }).eq('id', id);
  if (error) throw error;
}
