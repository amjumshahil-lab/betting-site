// ========================================
// Supabase Client (Browser-Safe)
// Only the public URL and public key go here.
// NEVER put your secret key (sb_secret_...) in this file.
// ========================================

// Supabase configuration - these are public values
const SUPABASE_URL = 'https://taghffstxiwfcoypqeny.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_xyErxo_jJBQGDTU6LQDajg_2Ozkl23Y';

// Check if the real Supabase CDN client is available
// If yes, use it. If no, use a fallback that's compatible with the existing code.
window.supabase = null;

// Try to initialize with the real Supabase CDN client
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js"></script>
try {
  // Check if supabase-js is already loaded globally
  if (typeof supabase !== 'undefined' && supabase.createClient) {
    // Real Supabase client is available - use it!
    window.supabase = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
    console.log('Real Supabase client initialized via CDN');
  } else {
    // No real client loaded yet - create a fallback compatible with the existing code
    console.warn('Supabase CDN script not loaded yet, using fallback client');
    createFallbackClient();
  }
} catch (e) {
  console.warn('Error initializing Supabase client:', e);
  createFallbackClient();
}

// Create a fallback client that's compatible with the existing script.js code
function createFallbackClient() {
  window.supabase = {
    auth: {
      // This mimics the original mock behavior but with better error handling
      getSession: async () => ({
        data: { session: null },
        error: null
      }),
      onAuthStateChange: (callback) => {
        // Call immediately with current state, then return unsubscribe function
        callback('SIGNED_OUT', null);
        return () => {}; // unsubscribe function
      },
      signInWithOAuth: async (options) => {
        // Check if we have proper Supabase setup
        if (options && options.provider === 'google') {
          // Try to show a meaningful message
          return {
            error: {
              message: 'Click "OK" in the alert to sign in with Google. Make sure the Supabase Google OAuth provider is configured in your Supabase dashboard.'
            }
          };
        }
        return { error: { message: 'Unsupported provider' } };
      },
      signOut: async () => {
        // Sign out handling
        window.supabase.auth.getSession();
      }
    },
    from: (table) => ({
      // Mimic the original mock structure
      select: () => ({ data: null, error: { message: 'Table not configured. Run admin setup.' } }),
      update: () => ({ data: null, error: { message: 'Table not configured. Run admin setup.' } }),
      insert: () => ({ data: null, error: { message: 'Table not configured. Run admin setup.' } })
    })
  };
}