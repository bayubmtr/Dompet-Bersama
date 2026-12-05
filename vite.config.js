import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const readAppVersionMeta = () => {
  try {
    const versionJson = JSON.parse(
      readFileSync(new URL('./public/version.json', import.meta.url), 'utf8')
    )
    return {
      version: String(versionJson.version || '1.2.0'),
      build: Number(versionJson.build) || 0,
    }
  } catch {
    try {
      const pkg = JSON.parse(
        readFileSync(new URL('./package.json', import.meta.url), 'utf8')
      )
      return {
        version: String(pkg.version || '1.2.0'),
        build: 0,
      }
    } catch {
      return { version: '1.2.0', build: 0 }
    }
  }
}

const appMeta = readAppVersionMeta()

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appMeta.version),
    'import.meta.env.VITE_APP_BUILD': JSON.stringify(String(appMeta.build)),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'vendor';
            }
            if (id.includes('chart.js') || id.includes('react-chartjs')) {
              return 'charts';
            }
          }
        }
      }
    }
  },
})
