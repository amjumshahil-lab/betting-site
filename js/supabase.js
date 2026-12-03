// ========================================
// Supabase Client (Browser-Safe)
// Only the public URL and public key go here.
// NEVER put your secret key (sb_secret_...) in this file.
// ========================================

// Supabase configuration - these are public values
const SUPABASE_URL = 'https://taghffstxiwfcoypqeny.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_xyErxo_jJBQGDTU6LQDajg_2Ozkl23Y';

// Create Supabase client using the CDN version
// This must be loaded AFTER the supabase.js script in HTML
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js"></script>
window.supabase = null;

// Initialize Supabase client when the CDN script loads
function initSupabaseClient() {
  // Check if the Supabase CDN client is available
  if (typeof supabase !== 'undefined' && supabase.createClient) {
    // Real Supabase client is available
    try {
      const client = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
      window.supabase = client;
      console.log('Supabase client initialized successfully');
      return client;
    } catch (e) {
      console.warn('Error creating Supabase client:', e);
    }
  }
  
  // Fallback to minimal client if CDN not loaded
  console.warn('Using fallback Supabase client - OAuth will not work');
  
  // Provide a minimal auth object
  window.supabase = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: (callback) => callback('SIGNED_OUT', null),
      signInWithOAuth: async () => {
        throw new Error('Supabase CDN script not loaded. Add <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js"></script> to your HTML');
      },
      signOut: async () => {}
    },
    from: (table) => ({
      select: () => ({ data: null, error: { message: 'Table not configured' } }),
      update: () => ({ data: null, error: { message: 'Table not configured' } }),
      insert: () => ({ data: null, error: { message: 'Table not configured' } })
    })
  };
}

// Initialize the client immediately
initSupabaseClient();

// Export for use by other scripts
window.initSupabase = () => {
  return window.supabase;
};