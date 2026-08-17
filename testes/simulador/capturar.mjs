/* Abre o app compilado e tira print de cada tela em largura de celular
   e de desktop, para eu conferir o layout de verdade. */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

const RAIZ = fileURLToPath(new URL('../../dist-verificacao', import.meta.url))
const SAIDA = fileURLToPath(new URL('../../capturas', import.meta.url))
mkdirSync(SAIDA, { recursive: true })

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
}

const servidor = createServer(async (req, res) => {
  const caminho = decodeURIComponent((req.url ?? '/').split('?')[0])
  let arquivo = join(RAIZ, caminho === '/' ? 'index.html' : caminho)
  try {
    const buf = await readFile(arquivo)
    res.writeHead(200, { 'content-type': MIME[extname(arquivo)] ?? 'application/octet-stream' })
    res.end(buf)
  } catch {
    const buf = await readFile(join(RAIZ, 'index.html'))
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(buf)
  }
})
await new Promise((r) => servidor.listen(4178, r))

const TELAS = [
  ['painel', ''],
  ['lancamentos', '#/lancamentos'],
  ['a-receber', '#/a-receber'],
  ['producao', '#/producao'],
  ['dre', '#/dre'],
  ['plantel', '#/plantel'],
  ['estoque', '#/estoque'],
  ['clientes', '#/clientes'],
  ['saude', '#/saude'],
  ['relatorios', '#/relatorios'],
  ['ajustes', '#/ajustes'],
]

const DISPOSITIVOS = [
  ['celular', { width: 390, height: 844 }, 3],   // iPhone 14 / Pixel
  ['celular-pequeno', { width: 360, height: 740 }, 2],
  ['desktop', { width: 1440, height: 960 }, 1],
]

const navegador = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--no-sandbox', '--font-render-hinting=none'],
})
const problemas = []

for (const [nomeDisp, viewport, escala] of DISPOSITIVOS) {
  const ctx = await navegador.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: escala > 1,
    hasTouch: escala > 1,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  })
  const pg = await ctx.newPage()
  pg.on('pageerror', (e) => problemas.push(`[${nomeDisp}] erro JS: ${e.message}`))
  pg.on('console', (m) => {
    if (m.type() === 'error') problemas.push(`[${nomeDisp}] console: ${m.text().slice(0, 200)}`)
  })

  for (const [nome, rota] of TELAS) {
    if (nomeDisp === 'celular-pequeno' && !['painel', 'lancamentos', 'dre'].includes(nome)) continue
    await pg.goto(`http://localhost:4178/${rota}`, { waitUntil: 'networkidle' })
    await pg.waitForTimeout(700)

    // detecta estouro horizontal — o defeito de layout mais comum no celular
    const estouro = await pg.evaluate(() => {
      const d = document.documentElement
      return { scroll: d.scrollWidth, cliente: d.clientWidth }
    })
    if (estouro.scroll > estouro.cliente + 1) {
      problemas.push(
        `[${nomeDisp}] ${nome}: estouro horizontal (${estouro.scroll}px em tela de ${estouro.cliente}px)`,
      )
    }

    // alvos de toque pequenos demais
    if (escala > 1) {
      const pequenos = await pg.evaluate(() => {
        const r = []
        for (const el of document.querySelectorAll('button, a, input, select')) {
          const b = el.getBoundingClientRect()
          if (b.width === 0 || b.height === 0) continue
          if (b.height < 32 || b.width < 24) {
            r.push(`${el.tagName.toLowerCase()}"${(el.textContent || el.ariaLabel || '').trim().slice(0, 24)}" ${Math.round(b.width)}x${Math.round(b.height)}`)
          }
        }
        return r.slice(0, 6)
      })
      for (const p of pequenos) problemas.push(`[${nomeDisp}] ${nome}: alvo pequeno ${p}`)
    }

    await pg.screenshot({
      path: join(SAIDA, `${nomeDisp}-${nome}.png`),
      fullPage: nomeDisp === 'desktop',
    })
  }
  await ctx.close()
}

await navegador.close()
servidor.close()

console.log(`\nCapturas salvas em ${SAIDA}`)
if (problemas.length) {
  console.log(`\n${problemas.length} PROBLEMA(S):`)
  for (const p of [...new Set(problemas)]) console.log('  · ' + p)
  process.exitCode = 1
} else {
  console.log('\nNenhum estouro de layout, alvo pequeno ou erro de JS.')
}
