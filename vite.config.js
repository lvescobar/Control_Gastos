import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: la app funciona en GitHub Pages (/Control_Gastos/) y en local.
  base: './',
  test: {
    environment: 'jsdom',
  },
});
