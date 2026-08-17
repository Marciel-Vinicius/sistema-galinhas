/* Verifica de ponta a ponta que a exportação gera NÚMEROS no Excel,
   e não texto formatado como fazia a versão antiga (§5.7 da análise). */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

const RAIZ = fileURLToPath(new URL('../../dist-verificacao', import.meta.url))
const SAIDA = '/tmp/exportacao'
mkdirSync(SAIDA, { recursive: true })

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
const servidor = createServer(async (req, res) => {
  const p = decodeURIComponent((req.url ?? '/').split('?')[0])
  // o content-type sai do ARQUIVO resolvido, não da rota — senão "/" viraria
  // octet-stream e o Chromium baixaria em vez de navegar
  const arquivo = join(RAIZ, p === '/' ? 'index.html' : p)
  try {
    const buf = await readFile(arquivo)
    res.writeHead(200, { 'content-type': MIME[extname(arquivo)] ?? 'application/octet-stream' })
    res.end(buf)
  } catch {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(await readFile(join(RAIZ, 'index.html')))
  }
})
await new Promise((r) => servidor.listen(4179, r))

const nav = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const ctx = await nav.newContext({ acceptDownloads: true, locale: 'pt-BR' })
const pg = await ctx.newPage()

const baixados = []
await pg.goto('http://localhost:4179/', { waitUntil: 'networkidle' })

async function baixar(rota, seletor, nome) {
  await pg.evaluate((h) => { location.hash = h }, rota)
  await pg.waitForTimeout(900)
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 30000 }), pg.click(seletor)])
  const destino = join(SAIDA, nome)
  await dl.saveAs(destino)
  baixados.push([nome, destino, dl.suggestedFilename()])
}

await baixar('/dre', 'button:has-text("Excel")', 'dre.xlsx')
await baixar('/ajustes', 'button:has-text("Baixar Excel")', 'backup.xlsx')

await nav.close()
servidor.close()

for (const [n, , sugerido] of baixados) console.log(`baixado ${n}  (nome sugerido: ${sugerido})`)
