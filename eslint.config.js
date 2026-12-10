// eslint.config.js - Configuración de ESLint (flat config) para U-Cursedn't.
// Los scripts de la extensión son IIFE clásicos (no módulos) que comparten espacios de nombres
// globales; aquí se declaran como globales de solo lectura.
import js from '@eslint/js';
import globals from 'globals';
import nounsanitized from 'eslint-plugin-no-unsanitized';

const projectGlobals = {
    UcursedntUtils: 'readonly',
    UcursedntCatalog: 'readonly',
    UcursedntPages: 'readonly',
    UcursedntOnboarding: 'readonly',
    FuzzySearchUtils: 'readonly'
};

export default [
    {
        ignores: [
            'dist/**',
            'archive/**',
            'node_modules/**',
            'scripts/logs/**',
            'src/js/browser-polyfill.min.js',
            'src/js/ical.js',
            // Archivos muertos que se eliminan en el paso siguiente del plan de la auditoría
            'src/js/urlUtils.js',
            'src/js/storageUtils.js'
        ]
    },
    js.configs.recommended,
    {
        files: ['src/js/**/*.js'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'script',
            globals: {
                ...globals.browser,
                ...globals.webextensions,
                ...projectGlobals
            }
        },
        plugins: { 'no-unsanitized': nounsanitized },
        rules: {
            'no-unsanitized/method': 'error',
            'no-unsanitized/property': 'error',
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
            'no-empty': ['warn', { allowEmptyCatch: true }],
            // Estilo: avisos, no errores (no se reformatea código que no se toca)
            'no-useless-escape': 'warn',
            'no-useless-assignment': 'warn'
        }
    },
    {
        // Service worker de Chrome / event page de Firefox
        files: ['src/js/background.js'],
        languageOptions: {
            globals: { ...globals.serviceworker, importScripts: 'readonly' }
        }
    },
    {
        files: ['tests/**/*.js', 'eslint.config.js', 'vitest.config.js'],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: 'module',
            globals: { ...globals.node, ...globals.browser }
        }
    }
];
