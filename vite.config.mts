import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';
import typestyles from '@typestyles/vite';
import { varUiColorMode } from '@var-ui/core/vite';
import { defaultThemeClassName } from '@var-ui/core/theme-constants';
import { COLOR_MODE } from './src/theme/colorModeConfig';

const apiTarget = process.env.API_TARGET || 'http://localhost:3000';
// The WebSocket server shares the API's host and port.
const wsTarget = apiTarget.replace(/^http/, 'ws');

export default defineConfig({
  plugins: lazyPlugins(() => [
    react(),
    // Runtime styles (with HMR) in dev, one extracted typestyles.css in production.
    typestyles({ extract: { modules: ['src/typestyles-entry.ts'] } }),
    // Paints the stored colour mode before React loads, so a reload doesn't flash.
    varUiColorMode({ ...COLOR_MODE, themeClassName: defaultThemeClassName }),
  ]),
  server: {
    host: '0.0.0.0', // Listen on all network interfaces
    port: Number(process.env.VITE_PORT) || 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/ws': {
        target: wsTarget,
        ws: true,
        changeOrigin: true,
      },
    },
  },
  // Pre-bundle the UI packages up front so the first page load doesn't trigger a dep re-optimise reload.
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      'react-router-dom',
      'react-aria-components',
      '@var-ui/react',
      '@var-ui/icons',
      '@var-ui/core',
      '@var-ui/core/styles',
      '@var-ui/core/theme-constants',
      'typestyles',
      'qrcode.react',
    ],
  },
  build: {
    outDir: 'dist/client',
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks shared by the TV and admin routes.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/,
            },
            {
              name: 'ui',
              test: /node_modules[\\/](@var-ui|react-aria|react-aria-components|react-stately|@react-aria|@react-stately|@react-types|@internationalized|typestyles)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    include: ['**/*.test.ts'],
    exclude: ['dist/**', '.claude/**', 'node_modules/**'],
  },
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    sortPackageJson: false,
    ignorePatterns: [
      'dist/**',
      'release-out/**',
      '.dev-data/**',
      'pnpm-lock.yaml',
      // Hand-written runbooks; the formatter re-indents every checklist continuation line.
      'pi/**/*.md',
      // Captured `tailscale status --json` output, kept as-is.
      'server/setup/fixtures/**',
    ],
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'react'],
    ignorePatterns: ['dist/**', 'release-out/**', '.claude/**'],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: {
      // Type errors fail `vp check`, like var-ui and homeslate. typeCheck requires typeAware.
      typeAware: true,
      typeCheck: true,
    },
    env: {
      builtin: true,
      browser: true,
      node: true,
    },
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'typescript/no-explicit-any': 'error',
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
      // Type-aware and React Compiler rules that were never enforced here, off as in homeslate.
      // Turn on one at a time and fix as you go.
      'typescript/restrict-template-expressions': 'off',
      'typescript/no-base-to-string': 'off',
      'typescript/no-useless-default-assignment': 'off',
      'react/set-state-in-effect': 'off',
      'react/refs': 'off',
    },
    overrides: [
      {
        // vi.fn() methods on fakes are passed around unbound on purpose.
        files: ['**/*.test.ts'],
        rules: { 'typescript/unbound-method': 'off' },
      },
    ],
  },
  staged: {
    '*.{js,jsx,ts,tsx,mts,json,css,md}': 'vp check --fix',
  },
  run: {
    tasks: {
      // The one command CI and the pre-push hook both run.
      ci: {
        cache: false,
        command: ['vp check', 'pnpm typecheck', 'vp test run', 'pnpm build', 'pnpm test:shell'],
      },
    },
  },
});
