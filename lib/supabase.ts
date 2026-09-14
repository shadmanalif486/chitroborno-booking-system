import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';

const getSafeStorage = () => {
  if (typeof window === 'undefined') return undefined;

  let baseStorage: Storage;
  try {
    const testKey = '__storage_test__';
    window.localStorage.setItem(testKey, testKey);
    window.localStorage.removeItem(testKey);
    baseStorage = window.localStorage;
  } catch (e) {
    console.warn('LocalStorage unavailable, using in-memory fallback');
    const store: Record<string, string> = {};
    baseStorage = {
      getItem: (key: string) => store[key] || null,
      setItem: (key: string, value: string) => { store[key] = value; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); },
      key: (index: number) => Object.keys(store)[index] || null,
      length: 0
    } as any;
  }

  return {
    getItem: (key: string) => {
      try {
        const val = baseStorage.getItem(key);
        if (val && key.includes('-auth-token')) {
          try {
            const parsed = JSON.parse(val);
            if (!parsed || (!parsed.access_token && !parsed.refresh_token)) {
              baseStorage.removeItem(key);
              return null;
            }
          } catch (_) {
            baseStorage.removeItem(key);
            return null;
          }
        }
        return val;
      } catch (_) {
        return null;
      }
    },
    setItem: (key: string, value: string) => {
      try {
        baseStorage.setItem(key, value);
      } catch (_) {}
    },
    removeItem: (key: string) => {
      try {
        baseStorage.removeItem(key);
      } catch (_) {}
    }
  };
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: getSafeStorage() as any
  },
  global: {
    fetch: async (url, options) => {
      const response = await fetch(url, options);
      // If token refresh fails with invalid grant / refresh token not found, clean up stale local token
      if (typeof url === 'string' && url.includes('/auth/v1/token') && response.status === 400) {
        try {
          const clone = response.clone();
          const text = await clone.text();
          if (text.includes('Refresh Token Not Found') || text.includes('Invalid Refresh Token') || text.includes('invalid_grant')) {
            console.warn('Supabase Auth: Stale refresh token rejected by server, cleaning storage.');
            if (typeof window !== 'undefined') {
              Object.keys(localStorage).forEach(k => {
                if (k.includes('-auth-token')) localStorage.removeItem(k);
              });
            }
          }
        } catch (_) {}
      }
      return response;
    }
  }
});
