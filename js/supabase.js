// ========================================
// Supabase Client (Browser-Safe)
// Only the public URL and public key go here.
// NEVER put your secret key (sb_secret_...) in this file.
// ========================================

// Supabase configuration - these are public values
const SUPABASE_URL = 'https://taghffstxiwfcoypqeny.supabase.co';
const SUPABASE_PUBLIC_KEY = 'sb_publishable_xyErxo_jJBQGDTU6LQDajg_2Ozkl23Y';

// Initialize real Supabase client
const supabaseLibrary = window.supabase;

if (
  supabaseLibrary &&
  typeof supabaseLibrary.createClient === 'function'
) {
  window.supabase = supabaseLibrary.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLIC_KEY
  );

  console.log('Supabase connected successfully');

} else {
  console.error('Supabase CDN failed to load');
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
      // This fallback provides a better experience with setup instructions
      signInWithOAuth: async (options) => {
        // Return error in same format as original, but with helpful message
        // The existing script.js code will show this in an alert
        return {
          error: {
            message: 'Google OAuth sign-in is not configured.\n\n' +
            'Google Sign-In requires setup in the Supabase Dashboard:\n\n' +
            '1. Go to Supabase Dashboard > Authentication > Providers > Google\n' +
            '2. Enable the Google OAuth provider\n' +
            '3. Add Authorized Redirect URIs (must match your app URL)\n' +
            '   - For development: http://localhost:PORT/auth/callback\n' +
            '   - For production: https://yourdomain.com/auth/callback\n' +
            '4. Add JavaScript origins in the Supabase console\n\n' +
            'The signInWithOAuth function requires proper Google provider\nconfiguration in Supabase to work.\n\n' +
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