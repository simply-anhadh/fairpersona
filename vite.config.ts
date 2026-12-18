import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const serverGrading = env.VITE_GRADING_MODE === 'server';

  return {
    plugins: [react()],
    resolve: {
      // In server grading mode, swap the local grader for a stub so the
      // question bank and answer key are not shipped to browsers.
      alias: serverGrading
        ? [{
            find: /^\.\.\/utils\/testGenerator$/,
            replacement: fileURLToPath(new URL('./src/utils/testGenerator.server-stub.ts', import.meta.url)),
          }]
        : [],
    },
    server: {
      port: 3000,
      host: true
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
