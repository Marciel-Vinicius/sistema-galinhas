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

/** Converte texto digitado em número aceitando vírgula. String vazia -> null. */
export function paraNumero(s: string | number | null | undefined): number | null {
  if (s === null || s === undefined) return null
  if (typeof s === 'number') return Number.isFinite(s) ? s : null
  const t = s.trim()
  if (t === '') return null
  const n = Number(t.replace(/\s/g, '').replace(/\./g, '#').replace(',', '.').replace(/#/g, ''))
  return Number.isFinite(n) ? n : null
}

/** Valida AAAA-MM-DD e confere que a data existe de verdade (rejeita 31/02). */
export function dataValida(iso: string | null | undefined): boolean {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const [a, m, d] = iso.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1) return false
  return d <= new Date(a, m, 0).getDate()
}

export function classes(...v: (string | false | null | undefined)[]): string {
  return v.filter(Boolean).join(' ')
}
