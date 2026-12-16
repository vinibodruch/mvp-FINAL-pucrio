import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/front/',
  plugins: [react()],
  server: {
    proxy: Object.fromEntries(
      ['/triagem', '/triagens', '/docs', '/openapi'].map((path) => [path, 'http://127.0.0.1:5000']),
    ),
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    clearMocks: true,
  },
});
