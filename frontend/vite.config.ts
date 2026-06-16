import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
      // Node core module polyfills for browser (used by simple-peer)
      events: 'events',
      util: 'util/',
      stream: 'stream-browserify',
      buffer: 'buffer',
      process: 'process/browser',
    },
  },
  server: {
    host: '0.0.0.0',
  },
  define: {
    // simple-peer / readable-stream uses `global` which doesn't exist in browsers
    global: 'globalThis',
    // readable-stream checks process.env
    'process.env': {},
  },
  optimizeDeps: {
    // Pre-bundle simple-peer and its Node.js-style dependencies
    include: [
      'simple-peer',
      'buffer',
      'process',
      'stream-browserify',
      'events',
      'util',
    ],
  },
});
