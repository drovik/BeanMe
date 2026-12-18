import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the app works both on a custom domain and under /BeanMe/ on GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
});
