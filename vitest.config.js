// vitest.config.js - Tests de lógica pura. Cada test crea su propia ventana jsdom y carga
// ahí los scripts de src/ tal como los inyecta el navegador (ver tests/helpers/extension.js).
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        include: ['tests/**/*.test.js']
    }
});
