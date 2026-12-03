import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `host: true` permet d'ouvrir l'application depuis un téléphone sur le même Wi-Fi.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true
  }
});
