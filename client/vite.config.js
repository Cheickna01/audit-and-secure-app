import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Les appels /api sont redirigés vers le serveur Express
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
