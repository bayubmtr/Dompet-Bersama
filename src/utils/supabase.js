import { createClient } from '@supabase/supabase-js';

// Ganti dengan URL dan Key dari project Supabase Anda nantinya
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Helper untuk cek koneksi
export const checkCloudConnection = async () => {
  try {
    const { error } = await supabase.from('groups').select('count', { count: 'exact', head: true });
    return !error;
  } catch {
    return false;
  }
};
