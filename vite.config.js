import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' keeps every asset path relative, so the build runs from any folder or host.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // The photo check runs in a module worker (src/lib/check).
  worker: { format: 'es' },
  build: {
    rollupOptions: {
      output: {
        // Libraries in their own files: they rarely change, so returning visitors keep them cached.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion-')) return 'motion';
          if (id.includes('/src/lib/i18n')) return 'i18n';
        },
      },
    },
  },
});
