import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Validasi konfigurasi — peringatan jelas jika env var belum diset
if (!supabaseUrl || !supabaseKey) {
  console.warn(
    '[KlebKos] Supabase belum terkonfigurasi:',
    !supabaseUrl ? 'VITE_SUPABASE_URL kosong.' : '',
    !supabaseKey ? 'VITE_SUPABASE_ANON_KEY kosong.' : '',
    'Fitur direct-Supabase akan dinonaktifkan.'
  );
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;

/**
 * Unggah berkas bukti pembayaran transfer ke Supabase Storage (Bucket: payment-proofs)
 * @param {File} file
 * @param {string} roomId
 * @returns {Promise<string>} URL publik berkas struk
 */
export async function uploadPaymentProof(file, roomId = 'room') {
  if (!file) throw new Error('File bukti transfer wajib disertakan.');
  if (!file.type.startsWith('image/')) throw new Error('File harus berupa gambar (JPG/PNG/WebP).');
  if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran file maksimal 5 MB.');

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Konfigurasi storage Supabase belum tersedia.');
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `receipts/${roomId}_${Date.now()}_${cleanName}`;

  const { error } = await supabase.storage
    .from('payment-proofs')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true
    });

  if (error) {
    console.error('Gagal upload ke Supabase Storage:', error);
    throw error;
  }

  const { data: publicUrlData } = supabase.storage
    .from('payment-proofs')
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

export default supabase;
