import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

const api = 'http://localhost:3210';

export default defineConfig({
  plugins: [react()],
  build: {outDir: 'dist/web', emptyOutDir: true},
  server: {
    port: 5173,
    proxy: {'/api': api, '/media': api, '/sons': api, '/site': api},
  },
});
