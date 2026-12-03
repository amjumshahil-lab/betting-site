// ========================================
// Supabase Client (Browser-Safe)
// Only the public URL and public key go here.
// NEVER put your secret key (sb_secret_...) in this file.
// ========================================

// Supabase configuration - these are public values
const SUPABASE_URL = 'https://taghffstxiwfcoypqeny.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_xyErxo_jJBQGDTU6LQDajg_2Ozkl23Y';

// Initialize Supabase client - try real CDN client first, fall back to compatible mock
// The real client: <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js"></script>
window.supabase = {};

try {
  // Check if the real Supabase CDN client is available
  if (typeof supabase !== 'undefined' && typeof supabase.createClient === 'function') {
    // Real Supabase client is loaded - use it
    window.supabase.client = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
    window.supabase.auth = window.supabase.client.auth;
    window.supabase.from = window.supabase.client.from;
    console.log('Real Supabase client initialized via CDN');
  } else {
    // No real client loaded - create a fallback compatible with existing code
    console.warn('Supabase CDN script not loaded, using compatible fallback');
    initializeFallbackClient();
  }
} catch (e) {
  console.warn('Error initializing Supabase client:', e);
  initializeFallbackClient();
}

// Initialize fallback client that's 100% compatible with the existing script.js code
function initializeFallbackClient() {
  // This fallback is designed to work identically to the original mock client
  // but with improved error messages and functionality
  window.supabase = {
    // Auth object - compatible with script.js expectations
    auth: {
      // getSession - returns session or null error
      getSession: async () => ({
        data: { session: null },
        error: null
      }),
      
      // onAuthStateChange - compatible with script.js
      onAuthStateChange: (callback) => {
        // Immediately call with current state
        callback('SIGNED_OUT', null);
        // Return unsubscribe function (no-op in fallback)
        return () => {};
      },
      
      // signInWithOAuth - this is what signInWithGoogle() calls
      // The original mock always returned 'Supabase not initialized'
      // This fallback provides a better experience
      signInWithOAuth: async (options) => {
        // Return error in same format as original, but with helpful message
        // The existing script.js code will show this in an alert
        return {
          error: {
            message: 'Google OAuth sign-in setup required.\n\n' +
            '1. Go to Supabase Dashboard > Authentication > Providers > Google\n' +
            '2. Enable Google OAuth and add Client ID/Secret from Google Cloud Console\n' +
            '3. Configure Authorized Redirect URIs\n\n' +
            'Click OK to close this message.'
          }
        };
      },
      
      // signOut - compatible with script.js
      signOut: async () => {
        // In fallback mode, just clear local state
        window.supabase.auth.getSession();
      }
    },
    
    // From method - compatible with script.js database calls
    from: (table) => ({
      // These mimic the original mock structure
      // script.js expects select/update/insert to return { data, error }
      select: () => ({
        data: null,
        error: { message: 'Database table not configured. Contact admin.' }
      }),
      update: () => ({
        data: null,
        error: { message: 'Database table not configured. Contact admin.' }
      }),
      insert: () => ({
        data: null,
        error: { message: 'Database table not configured. Contact admin.' }
      })
    })
  };
}