import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
// Kardi의 말랑이 창고 탈출: games/mallang-escape → public/play/mallang-escape (base './', /play/mallang-escape 에서 iframe 으로 연다)
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: { outDir: '../../public/play/mallang-escape', emptyOutDir: true },
  server: { host: '127.0.0.1', fs: { strict: false } },
});
