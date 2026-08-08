import { supabase } from '@/lib/supabase';
import type { CustomerTimelineWithUser } from '@/types';

export async function fetchTimeline(
  customerId: string
): Promise<CustomerTimelineWithUser[]> {
  try {
    const { data, error } = await supabase
      .from('customer_timeline')
      .select('*, user:profiles!user_id(id, full_name, email, avatar_url)')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (!error && data) return data as CustomerTimelineWithUser[];

    const { data: data2, error: error2 } = await supabase
      .from('customer_timeline')
      .select('*, user:profiles!customer_timeline_user_id_fkey(id, full_name, email, avatar_url)')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (!error2 && data2) return data2 as CustomerTimelineWithUser[];

    const { data: data3 } = await supabase
      .from('customer_timeline')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    return (data3 as CustomerTimelineWithUser[]) ?? [];
  } catch (err) {
    console.warn('fetchTimeline warning:', err);
    return [];
  }
}

export async function addTimelineEntry(entry: {
  customer_id: string;
  event_type: string;
  description?: string;
  previous_value?: string;
  new_value?: string;
}): Promise<void> {
  const { error } = await supabase.from('customer_timeline').insert({
    customer_id: entry.customer_id,
    event_type: entry.event_type,
    description: entry.description ?? null,
    previous_value: entry.previous_value ?? null,
    new_value: entry.new_value ?? null,
  });
  if (error) console.error('Failed to add timeline entry:', error.message);
}
