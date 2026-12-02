// ========================================
// Supabase Client (Browser-Safe)
// Only the public URL and public key go here.
// NEVER put your secret key (sb_secret_...) in this file.
// ========================================

const SUPABASE_URL = 'https://taghffstxiwfcoypqeny.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_xyErxo_jJBQGDTU6LQDajg_2Ozkl23Y';

// Create Supabase client immediately with fallback
// This will be available as window.supabase after initialization
let supabase = {

  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: (callback) => callback('SIGNED_OUT', null),
    signInWithOAuth: async () => ({ error: { message: 'Supabase not initialized' } }),
    signOut: async () => {}
  },

  from: (table) => ({
    select: () => ({ data: null, error: { message: 'Table not configured' } }),
    update: () => ({ data: null, error: { message: 'Table not configured' } }),
    insert: () => ({ data: null, error: { message: 'Table not configured' } })
  })
};

// Try to improve the client if Supabase CDN script is also loaded
try {
  // Check if the CDN client is already available
  if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
    // CDN client exists, use it to enhance our fallback
    const cdClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
    // Merge functionalities if needed
    if (cdClient.auth && !supabase.auth.getSession) {
      supabase.auth.getSession = cdClient.auth.getSession;
    }
    if (cdClient.from && !supabase.from) {
      supabase.from = cdClient.from;
    }
  }
} catch (e) {
  console.warn('Could not initialize full Supabase client:', e);
}

// Export for use by other scripts
window.supabase = supabase;

// Provide initialization function for other scripts
window.initSupabase = () => {
  return window.supabase;
};