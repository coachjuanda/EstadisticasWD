import { defineConfig } from 'vitest/config';

// Zona horaria fija del club: varias funciones (semáforo de evaluaciones,
// encabezados de día) dependen de la fecha local, y sin esto los tests
// darían distinto en un servidor de CI en UTC que en el Mac de desarrollo.
process.env.TZ = 'America/Bogota';

export default defineConfig({
  // Resuelve los imports '@/...' con los paths de tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    // Por ahora solo lógica pura (lib/ y validaciones): no hace falta jsdom.
    environment: 'node',
    include: ['**/*.test.ts'],
    exclude: ['node_modules', '.next'],
  },
});
