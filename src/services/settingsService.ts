import { supabase } from '@/lib/supabase';
import type { UserSettings } from '@/types';

export async function fetchSettings(): Promise<UserSettings | null> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data as UserSettings | null;
}

export async function upsertSettings(
  settings: Partial<Omit<UserSettings, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<UserSettings> {
  const existing = await fetchSettings();
  if (existing) {
    const { data, error } = await supabase
      .from('user_settings')
      .update(settings)
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw error;
    return data as UserSettings;
  }
  const { data, error } = await supabase
    .from('user_settings')
    .insert(settings)
    .select()
    .single();
  if (error) throw error;
  return data as UserSettings;
}
