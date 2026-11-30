import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'framer-motion'],
  },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three/, priority: 30 },
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/, priority: 25 },
            { name: 'maps', test: /node_modules[\\/](leaflet|react-leaflet|@vis\.gl)/, priority: 20 },
            { name: 'motion', test: /node_modules[\\/]framer-motion/, priority: 15 },
            { name: 'vendor', test: /node_modules[\\/](react|react-dom|scheduler|axios|lucide-react|clsx|tailwind-merge)/, priority: 10 },
          ],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
})
