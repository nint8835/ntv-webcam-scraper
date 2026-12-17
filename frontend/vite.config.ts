import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [tanstackRouter({ autoCodeSplitting: true }), react()],
  server: {
    proxy: {
      '^/(api|docs|openapi\\.json)(/|$)': 'http://127.0.0.1:8000',
    },
  },
});
