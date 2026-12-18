import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 开发期把各服务直连（生产由 services/web 反代，见 README）
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/local-license': 'http://127.0.0.1:17373',
      '/local-export': 'http://127.0.0.1:17372',
      '/components': 'http://127.0.0.1:18613',
      '/local-voice': 'http://127.0.0.1:18613',
      '/pool': 'http://127.0.0.1:18610',
      '/publisher': 'http://127.0.0.1:18612',
    },
  },
  build: { outDir: 'dist', sourcemap: true },
});
