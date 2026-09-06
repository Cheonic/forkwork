import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  server: {
    // Expose the dev server on your LAN (not just localhost) so you can
    // open it from your phone/another device, and so the Supabase email
    // confirmation link can redirect back to that same network address.
    host: true,
  },
})
