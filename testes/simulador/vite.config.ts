import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { dirname, resolve as resolverCaminho } from 'node:path'

const REAL = fileURLToPath(new URL('../../src/lib/supabase.ts', import.meta.url))
const FALSO = fileURLToPath(new URL('./supabase.ts', import.meta.url))

/* Troca src/lib/supabase.ts pelo simulador, resolvendo o caminho ABSOLUTO —
   assim pega tanto `./supabase` (de dentro de lib/) quanto `../lib/supabase`. */
function trocarSupabase(): Plugin {
  return {
    name: 'trocar-supabase',
    enforce: 'pre',
    resolveId(fonte, importador) {
      if (!importador || !fonte.startsWith('.')) return null
      for (const ext of ['', '.ts', '.tsx']) {
        if (resolverCaminho(dirname(importador), fonte + ext) === REAL) return FALSO
      }
      return null
    },
  }
}

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  plugins: [trocarSupabase(), react(), tailwindcss()],
  build: {
    outDir: fileURLToPath(new URL('../../dist-verificacao', import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
})
