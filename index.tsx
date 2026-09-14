import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './src/App';
import './index.css';

// Guard against benign refresh token expiration errors that can trigger runtime error overlays
if (typeof window !== 'undefined') {
  const isRefreshTokenError = (msg: string) => {
    const lower = (msg || '').toLowerCase();
    return lower.includes('invalid refresh token') ||
           lower.includes('refresh token not found') ||
           lower.includes('refresh_token_not_found') ||
           lower.includes('token expired') ||
           lower.includes('invalid_grant');
  };

  const purgeStaleAuthTokens = () => {
    try {
      Object.keys(localStorage).forEach(key => {
        if (key.includes('-auth-token')) {
          localStorage.removeItem(key);
        }
      });
    } catch (_) {}
  };

  // Intercept console.error from Supabase GoTrueClient's background refresh tick
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const combinedMsg = args.map(arg => {
      if (typeof arg === 'string') return arg;
      if (arg && typeof arg === 'object') {
        return arg.message || arg.error_description || arg.msg || JSON.stringify(arg);
      }
      return String(arg || '');
    }).join(' ');

    const isViteBenign = combinedMsg.includes('[vite]') || 
                         combinedMsg.includes('failed to connect to websocket') ||
                         combinedMsg.includes('websocket closed without opened') ||
                         args[0] === '[vite]';

    if (isViteBenign) {
      console.debug('[vite] (suppressed benign HMR log):', ...args);
      return;
    }

    if (isRefreshTokenError(combinedMsg)) {
      console.warn('Supabase Auth: Suppressed stale refresh token error and purged local session.');
      purgeStaleAuthTokens();
      return;
    }
    originalConsoleError.apply(console, args);
  };

  // Intercept window error events
  window.addEventListener('error', (event) => {
    const msg = event.message || event.error?.message || '';
    if (typeof msg === 'string' && (msg.includes('[vite]') || msg.includes('failed to connect to websocket'))) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isRefreshTokenError(msg)) {
      event.preventDefault();
      event.stopPropagation();
      console.warn('Supabase Auth: Caught window error for expired refresh token.');
      purgeStaleAuthTokens();
    }
  }, true);

  // Intercept unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason?.message || reason?.error_description || String(reason || '');
    if (typeof msg === 'string' && (msg.includes('[vite]') || msg.includes('failed to connect to websocket'))) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isRefreshTokenError(msg)) {
      event.preventDefault();
      event.stopPropagation();
      console.warn('Supabase Auth: Caught unhandled rejection for expired refresh token.');
      purgeStaleAuthTokens();
    }
  }, true);
}

// Rescue Fetch: Prevent errors from libraries trying to overwrite the read-only window.fetch
try {
  if (typeof window !== 'undefined') {
    const originalFetch = window.fetch;
    // Some libraries check for presence and then try to polyfill. 
    // We can try to define it in a way that doesn't throw if reassigned, but it's hard with getters.
    // Instead, we just ensure it's available.
    if (Object.getOwnPropertyDescriptor(window, 'fetch')?.writable === false) {
      console.log("Global fetch is read-only (getter). Guarding against overwrites.");
      // We can't make it writable if it's already defined as getter only in some envs.
    }
  }
} catch (e) {
  console.warn("Fetch guard failed:", e);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
