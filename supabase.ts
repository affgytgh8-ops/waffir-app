import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

const validSupabaseUrl = (() => {
  if (!supabaseUrl) return false;
  try {
    const parsed = new URL(supabaseUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
})();

export const supabaseConfigurationError = !supabaseUrl || !supabaseAnonKey
  ? 'إعدادات Supabase غير موجودة. أضف NEXT_PUBLIC_SUPABASE_URL وNEXT_PUBLIC_SUPABASE_ANON_KEY.'
  : !validSupabaseUrl
    ? 'عنوان Supabase غير صالح. تحقق من NEXT_PUBLIC_SUPABASE_URL.'
    : '';

export const supabase = supabaseConfigurationError
  ? null
  : createClient(supabaseUrl!, supabaseAnonKey!);
