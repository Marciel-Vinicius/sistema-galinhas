/* Conferência do bug do valor, no app de verdade.
   Abre "Novo lançamento", digita 1 dúzia × 8 e confere que o total fica
   R$ 8,00 — e não R$ 800,00, como acontecia antes. */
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
  const arquivo = join(RAIZ, caminho === '/' ? 'index.html' : caminho)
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
await new Promise((r) => servidor.listen(4179, r))

const navegador = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--no-sandbox', '--font-render-hinting=none'],
})
const ctx = await navegador.newContext({ viewport: { width: 500, height: 900 }, deviceScaleFactor: 2 })
const p = await ctx.newPage()

const erros = []
p.on('pageerror', (e) => erros.push(String(e)))

await p.goto('http://localhost:4179/#/lancamentos', { waitUntil: 'networkidle' })
await p.waitForTimeout(700)

// abre o formulário
await p.getByRole('button', { name: 'Novo lançamento' }).first().click()
await p.waitForTimeout(400)

async function preencher(rotulo, valor) {
  const campo = p.getByLabel(rotulo, { exact: false }).first()
  await campo.click()
  await campo.fill(valor)
}

await p.getByRole('button', { name: 'Entrou (Receita)' }).click()
await p.getByLabel('Categoria').selectOption('Venda de ovos')
await preencher('Quantidade', '1')
await preencher('Valor unit.', '8')
await p.waitForTimeout(400)

const campoTotal = p.getByLabel('Valor total', { exact: false }).first()
const totalCampo = await campoTotal.inputValue()

await p.screenshot({ path: join(SAIDA, 'conferencia-valor.png'), fullPage: false })
const textoPagina = await p.locator('body').innerText()

const falhas = []
if (totalCampo !== '8,00') falhas.push(`o campo Valor total ficou "${totalCampo}", esperado "8,00"`)
if (/800,00/.test(textoPagina)) falhas.push('a tela ainda mostra 800,00 em algum lugar')

/* ── Um total escrito à mão não pode ser sobrescrito ──────────────────────
   Regressão real: só ENTRAR e SAIR do campo Quantidade reativava o cálculo
   automático e o total digitado à mão era trocado ao salvar. */
await campoTotal.click()
await campoTotal.fill('75,00')
await p.getByLabel('Quantidade', { exact: false }).first().click()
await p.getByLabel('Descrição', { exact: false }).first().click() // sai do campo
await p.waitForTimeout(300)
const depoisDoFoco = await campoTotal.inputValue()
if (depoisDoFoco !== '75,00') {
  falhas.push(`o total escrito à mão virou "${depoisDoFoco}" só por passar pela quantidade`)
}

/* ── Digitar centavos com PONTO também tem de funcionar ──────────────────
   O teclado numérico de celular fora do pt-BR emite ponto. */
await campoTotal.click()
await campoTotal.fill('12.34')
await p.getByLabel('Descrição', { exact: false }).first().click()
await p.waitForTimeout(300)
const comPonto = await campoTotal.inputValue()
if (comPonto !== '12,34') falhas.push(`"12.34" virou "${comPonto}", esperado "12,34"`)

/* ── Apagar a quantidade não pode deixar total velho parado ──────────── */
await campoTotal.fill('')
const campoQtd = p.getByLabel('Quantidade', { exact: false }).first()
await campoQtd.fill('3')
await p.waitForTimeout(250)
const auto3 = await campoTotal.inputValue()
if (auto3 !== '24,00') falhas.push(`3 × 8 deu "${auto3}", esperado "24,00"`)
await campoQtd.fill('')
await p.waitForTimeout(250)
const depoisDeApagar = await campoTotal.inputValue()
if (depoisDeApagar !== '') {
  falhas.push(`apagar a quantidade deixou "${depoisDeApagar}" parado no total`)
}

if (erros.length) falhas.push(`erro de JavaScript: ${erros.join(' | ')}`)

await navegador.close()
servidor.close()

if (falhas.length) {
  console.error('\nREPROVADO:')
  for (const f of falhas) console.error('  - ' + f)
  process.exit(1)
}
console.log('\n  ok  1 dúzia × R$ 8,00 = R$ 8,00 no total (era R$ 800,00)')
console.log('  ok  total escrito à mão sobrevive a passar pelos outros campos')
console.log('  ok  "12.34" digitado com ponto vira R$ 12,34')
console.log('  ok  apagar a quantidade limpa o total calculado')
console.log('  ok  nenhum "800,00" na tela e nenhum erro de JavaScript')
console.log(`\nPrint salvo em ${join(SAIDA, 'conferencia-valor.png')}\n`)
