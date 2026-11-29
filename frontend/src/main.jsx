import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Tier 1 Case A Demo Maps quota & auth failure guard (registered before React mounts)
function reportMapsQuotaFailure(reason) {
  window.__gmpQuotaExceeded = true;
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason } }));
}

window.gm_authFailure = () => reportMapsQuotaFailure('Maps authentication or demo quota failure');

const origConsoleError = console.error.bind(console);
console.error = (...args) => {
  const msg = args.map((a) => (typeof a === 'string' ? a : a?.message || '')).join(' ');
  if (/OverQuotaMapError|QuotaExceededError|ApiNotActivatedMapError/i.test(msg)) {
    reportMapsQuotaFailure(msg);
  }
  origConsoleError(...args);
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </MotionConfig>
  </StrictMode>
);
