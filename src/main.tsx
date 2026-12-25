import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

/**
 * v1.0.5 startup recovery: a render crash must never leave a blank app
 * that Android reports as "has a bug, clear cache". Show a calm fallback
 * with reload, and a last-resort reset of app state only (imported music
 * in IndexedDB is preserved).
 */
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    try {
      console.error('Minute startup/render error', error);
    } catch { /* ignore */ }
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 16, padding: 28, background: '#F4F1E8', color: '#1A1A18', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>Minute hit a snag.</div>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#5A5852', maxWidth: 340 }}>
          Your tasks and imported music are still on this phone. Reload first.
          Only reset if reloading keeps failing.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ minHeight: 48, padding: '0 22px', background: '#1A1A18', color: '#F4F1E8', border: 'none', fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', cursor: 'pointer' }}
        >
          Reload Minute
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              const raw = window.localStorage.getItem('focus_timer_state_v1');
              if (raw) window.localStorage.setItem('focus_timer_state_v1_corrupt_backup', raw.slice(0, 200000));
              window.localStorage.removeItem('focus_timer_state_v1');
            } catch { /* ignore */ }
            window.location.reload();
          }}
          style={{ minHeight: 44, padding: '0 18px', background: 'transparent', color: '#1A1A18', border: '1px solid #1A1A18', fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', cursor: 'pointer' }}
        >
          Reset app state
        </button>
      </div>
    );
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
