/* Formatação e datas.
   Nada aqui usa new Date(string) com data pura, porque o JS interpreta
   "2026-08-17" como UTC e no fuso do Brasil isso volta um dia. Todas as datas
   do sistema são strings AAAA-MM-DD e são manipuladas como texto. */

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
})

export function dinheiro(v: number | null | undefined, vazio = '—'): string {
  if (v === null || v === undefined || Number.isNaN(v)) return vazio
  return brl.format(v)
}

/** Versão compacta para textos: R$ 1,2 mil */
export function dinheiroCurto(v: number): string {
  const a = Math.abs(v)
  const s = v < 0 ? '-' : ''
  if (a >= 1000) return `${s}R$ ${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return `${s}R$ ${a.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

/**
 * Rótulo de eixo: sem "R$" e sem "mil", que quebravam em duas linhas na
 * largura estreita do eixo no celular. A unidade fica no título do gráfico.
 */
export function eixoValor(v: number): string {
  const a = Math.abs(v)
  const s = v < 0 ? '-' : ''
  if (a >= 1_000_000) return `${s}${(a / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}M`
  if (a >= 1000) return `${s}${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a < 10_000 ? 1 : 0 })}k`
  return `${s}${a.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

/** 5.5 -> "5,5"  ·  6.0 -> "6" */
export function quantidade(v: number | null | undefined, vazio = ''): string {
  if (v === null || v === undefined || Number.isNaN(v)) return vazio
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
}

export function numero(v: number | null | undefined, casas = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

/** AAAA-MM-DD -> DD/MM/AAAA */
export function dataBR(iso: string | null | undefined, vazio = '—'): string {
  if (!iso) return vazio
  const [a, m, d] = iso.slice(0, 10).split('-')
  if (!a || !m || !d) return iso
  return `${d}/${m}/${a}`
}

/** AAAA-MM-DD -> "17/08" */
export function dataCurta(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}`
}

export function hojeISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

export function somaDias(iso: string, dias: number): string {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  const dt = new Date(a, m - 1, d + dias)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate(),
  ).padStart(2, '0')}`
}

export function diffDias(de: string, ate: string): number {
  const p = (s: string) => {
    const [a, m, d] = s.slice(0, 10).split('-').map(Number)
    return Date.UTC(a, m - 1, d)
  }
  return Math.round((p(ate) - p(de)) / 86400000)
}

export const ano = (iso: string) => Number(iso.slice(0, 4))
export const mes = (iso: string) => Number(iso.slice(5, 7)) // 1..12
export const anoMes = (iso: string) => iso.slice(0, 7) // "2026-08"

export function primeiroDiaMes(ano: number, mes1a12: number): string {
  return `${ano}-${String(mes1a12).padStart(2, '0')}-01`
}

export function ultimoDiaMes(ano: number, mes1a12: number): string {
  const d = new Date(ano, mes1a12, 0).getDate()
  return `${ano}-${String(mes1a12).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * Dúzias com o resto preservado.
 * O sistema antigo fazia qtd // 12 e jogava o resto fora (25 ovos viravam "2").
 */
export function duzias(ovos: number): string {
  const dz = Math.floor(ovos / 12)
  const resto = ovos % 12
  if (dz === 0) return `${resto} ${resto === 1 ? 'ovo' : 'ovos'}`
  if (resto === 0) return `${dz} dz`
  return `${dz} dz + ${resto}`
}

/**
 * Converte texto digitado em número.
 *
 * A versão antiga apagava TODO ponto antes de trocar a vírgula por ponto, o
 * que fazia "8.00" virar 800 — e como o próprio formulário preenchia o total
 * com `(qtd × valor).toFixed(2)`, uma venda de R$ 8,00 era gravada como
 * R$ 800,00. Pior: todo formulário de edição jogava o número do banco no
 * campo com `String(8.5)` = "8.5", que virava 85 ao salvar de novo — o erro
 * se multiplicava a cada edição.
 *
 * Regras agora:
 *   "8,50"      -> 8.5      vírgula é sempre decimal
 *   "8.50"      -> 8.5      ponto com 1 ou 2 casas é decimal
 *   "1.234"     -> 1234     ponto em grupos de 3 é separador de milhar
 *   "1.234,56"  -> 1234.56  os dois juntos: o último manda
 *   "1,234.56"  -> 1234.56  formato inglês também é entendido
 *   "R$ 8,50"   -> 8.5      símbolo e espaços são ignorados
 *   ""          -> null     vazio não é zero
 */
export function paraNumero(s: string | number | null | undefined): number | null {
  if (s === null || s === undefined) return null
  if (typeof s === 'number') return Number.isFinite(s) ? s : null

  let t = s
    .replace(/[\s  ]/g, '')
    .replace(/r\$/gi, '')
    .replace(/%/g, '')
  if (t === '') return null

  let sinal = 1
  if (t.startsWith('-')) {
    sinal = -1
    t = t.slice(1)
  } else if (t.startsWith('+')) {
    t = t.slice(1)
  }
  if (t === '' || !/^[\d.,]+$/.test(t)) return null

  const temVirgula = t.includes(',')
  const temPonto = t.includes('.')

  if (temVirgula && temPonto) {
    // o separador decimal é o último que aparece; o outro é milhar
    t =
      t.lastIndexOf(',') > t.lastIndexOf('.')
        ? t.replace(/\./g, '').replace(/,/g, '.')
        : t.replace(/,/g, '')
  } else if (temVirgula || temPonto) {
    const sep = temVirgula ? ',' : '.'
    const partes = t.split(sep)
    // Agrupamento de milhar: "1.234", "12.345.678", "1,234,567".
    const milhar =
      partes.length > 1 &&
      partes[0].length >= 1 &&
      partes[0].length <= 3 &&
      partes.slice(1).every((x) => x.length === 3)

    if (partes.length > 2) {
      // três ou mais partes só fazem sentido como milhar; "8,5,3" é erro
      if (!milhar) return null
      t = partes.join('')
    } else if (temVirgula) {
      t = partes.join('.') // vírgula sozinha é sempre decimal: "8,50"
    } else {
      // ponto sozinho: milhar apenas no padrão "1.234"; "8.00" é decimal
      t = milhar ? partes.join('') : t
    }
  }

  const n = Number(t)
  return Number.isFinite(n) ? sinal * n : null
}

/**
 * Número do banco -> texto de um campo de digitação, no formato brasileiro.
 * É o par de `paraNumero`: o que sai daqui volta igual quando o campo é lido.
 * NUNCA use `String(n)` para preencher campo — produz "8.5".
 */
export function paraCampo(v: number | null | undefined, casas = 3): string {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return ''
  return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas, useGrouping: false })
}

/** Como `paraCampo`, mas sempre com os centavos: 8 -> "8,00". */
export function paraCampoMoeda(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return ''
  return Number(v).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  })
}

/** Arredonda para centavos e mata o resíduo de ponto flutuante (2.78e-17 -> 0). */
export function arredondar(v: number, casas = 2): number {
  if (!Number.isFinite(v)) return v
  const f = 10 ** casas
  const r = Math.round(v * f + (v >= 0 ? 1e-9 : -1e-9)) / f
  return Object.is(r, -0) ? 0 : r
}

/** Só os dígitos de um telefone, no formato que o WhatsApp aceita (com o 55). */
export function telefoneWhatsApp(tel: string | null | undefined): string | null {
  if (!tel) return null
  const d = tel.replace(/\D/g, '')
  if (d.length < 10) return null
  if (d.startsWith('55') && d.length >= 12) return d
  return `55${d}`
}

/** Valida AAAA-MM-DD e confere que a data existe de verdade (rejeita 31/02). */
export function dataValida(iso: string | null | undefined): boolean {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const [a, m, d] = iso.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1) return false
  return d <= new Date(a, m, 0).getDate()
}

/** Data posterior a hoje — usada para barrar 2062 digitado no lugar de 2026. */
export function dataNoFuturo(iso: string | null | undefined, hoje = hojeISO()): boolean {
  return !!iso && iso.slice(0, 10) > hoje
}

/** "2026-08" -> "agosto de 2026" */
export function mesAnoExtenso(anoMes: string): string {
  const nomes = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ]
  const a = anoMes.slice(0, 4)
  const m = Number(anoMes.slice(5, 7))
  return `${nomes[m - 1] ?? anoMes} de ${a}`
}

/** Variação percentual entre dois valores, protegida contra divisão por zero. */
export function variacaoPct(atual: number, anterior: number): number | null {
  if (!Number.isFinite(atual) || !Number.isFinite(anterior)) return null
  if (anterior === 0) return null
  return ((atual - anterior) / Math.abs(anterior)) * 100
}

export function classes(...v: (string | false | null | undefined)[]): string {
  return v.filter(Boolean).join(' ')
}
