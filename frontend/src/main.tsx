// Node.js polyfills required by simple-peer in browser environment
import { Buffer } from 'buffer';
globalThis.Buffer = Buffer;

// Provide minimal `process` and timers polyfills used by some Node libs
if (!(globalThis as any).process) {
  (globalThis as any).process = { env: {} };
}

// Ensure nextTick exists
if (typeof (globalThis as any).process.nextTick !== 'function') {
  (globalThis as any).process.nextTick = (cb: Function, ...args: any[]) => Promise.resolve().then(() => cb(...args));
}

// Provide a fallback for setImmediate if missing
if (typeof (globalThis as any).setImmediate !== 'function') {
  (globalThis as any).setImmediate = (fn: Function, ...args: any[]) => setTimeout(() => fn(...args), 0);
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
