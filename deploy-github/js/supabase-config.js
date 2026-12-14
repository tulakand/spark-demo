/* =============================================================================
   Konfigurasi Supabase — Spark Apparel
   Publishable key aman dipakai di browser selama RLS aktif (sudah diatur di
   supabase/schema.sql).
   ============================================================================= */
window.SPARK_CONFIG = {
  supabaseUrl: 'https://txlkdtdsuwmvyxqfzcys.supabase.co',
  supabaseKey: 'sb_publishable_NKXLHap1zi3nIIkiWiWlFQ_QD73kP1e',
  bucket: 'product-images'
};

if (window.supabase && window.supabase.createClient) {
  window.sb = window.supabase.createClient(
    window.SPARK_CONFIG.supabaseUrl,
    window.SPARK_CONFIG.supabaseKey
  );
} else {
  console.warn('Supabase JS belum termuat.');
}
