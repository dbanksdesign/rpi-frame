import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import typestyles from '@typestyles/vite'
import { varUiColorMode } from '@var-ui/core/vite'
import { defaultThemeClassName } from '@var-ui/core/theme-constants'
import { COLOR_MODE } from './src/theme/colorModeConfig'

const apiTarget = process.env.API_TARGET || 'http://localhost:3000'
// The WebSocket server shares the API's host and port.
const wsTarget = apiTarget.replace(/^http/, 'ws')

export default defineConfig({
  plugins: [
    react(),
    // Runtime styles (with HMR) in dev, one extracted typestyles.css in production.
    typestyles({ extract: { modules: ['src/typestyles-entry.ts'] } }),
    // Paints the stored colour mode before React loads, so a reload doesn't flash.
    varUiColorMode({ ...COLOR_MODE, themeClassName: defaultThemeClassName }),
  ],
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
    rollupOptions: {
      output: {
        // Long-lived vendor chunks shared by the TV and admin routes.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return 'react'
          if (/node_modules\/(@var-ui|react-aria|react-aria-components|react-stately|@react-aria|@react-stately|@react-types|@internationalized|typestyles)\//.test(id)) return 'ui'
          return undefined
        },
      },
    },
  },
})
