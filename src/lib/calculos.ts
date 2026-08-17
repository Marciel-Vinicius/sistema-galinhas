import {
  CUSTOS_VARIAVEIS,
  DESPESAS_FIXAS,
  INVESTIMENTOS,
  RECEITAS,
  type Lancamento,
  type Producao,
  type Saude,
} from './tipos'
import { diffDias, hojeISO, somaDias } from './formato'

export type Regime = 'competencia' | 'caixa'

/**
 * Data que o lançamento ocupa no DRE.
 *  - competência: a data do fato (quando vendeu / quando comprou)
 *  - caixa:       a data do dinheiro (quando recebeu / quando pagou)
 * Como a despesa é sempre paga na data (trigger do banco preenche
 * data_recebimento = data), a mesma regra serve para os dois tipos.
 */
export function dataRegime(l: Lancamento, regime: Regime): string | null {
  return regime === 'competencia' ? l.data : l.data_recebimento
}

/** Lançamentos que entram no regime escolhido dentro de um ano. */
export function doAno(lancs: Lancamento[], ano: number, regime: Regime): Lancamento[] {
  return lancs.filter((l) => {
    const d = dataRegime(l, regime)
    return !!d && Number(d.slice(0, 4)) === ano
  })
}

export interface LinhaDRE {
  conta: string
  meses: number[] // 12 posições
  total: number
  nivel: 'grupo' | 'item' | 'subtotal' | 'resultado' | 'final'
}

export interface DRE {
  linhas: LinhaDRE[]
  receitaBruta: number[]
  custoVariavel: number[]
  margem: number[]
  despesaFixa: number[]
  investimento: number[]
  resultadoOperacional: number[]
  resultado: number[]
}

const zeros = () => Array<number>(12).fill(0)
const soma = (a: number[]) => a.reduce((x, y) => x + y, 0)

export function montarDRE(lancs: Lancamento[], ano: number, regime: Regime): DRE {
  const porCategoria = new Map<string, number[]>()
  const add = (cat: string, mesIdx: number, v: number) => {
    if (!porCategoria.has(cat)) porCategoria.set(cat, zeros())
    porCategoria.get(cat)![mesIdx] += v
  }

  for (const l of doAno(lancs, ano, regime)) {
    const d = dataRegime(l, regime)!
    add(l.categoria, Number(d.slice(5, 7)) - 1, Number(l.valor_total))
  }

  const linhaDe = (cat: string) => porCategoria.get(cat) ?? zeros()
  const somaCats = (cats: readonly string[]) => {
    const acc = zeros()
    for (const c of cats) {
      const v = linhaDe(c)
      for (let m = 0; m < 12; m++) acc[m] += v[m]
    }
    return acc
  }

  const receitaBruta = somaCats(RECEITAS)
  const custoVariavel = somaCats(CUSTOS_VARIAVEIS)
  const despesaFixa = somaCats(DESPESAS_FIXAS)
  const investimento = somaCats(INVESTIMENTOS)

  const margem = receitaBruta.map((v, m) => v - custoVariavel[m])
  const resultadoOperacional = margem.map((v, m) => v - despesaFixa[m])
  const resultado = resultadoOperacional.map((v, m) => v - investimento[m])

  const L = (conta: string, meses: number[], nivel: LinhaDRE['nivel']): LinhaDRE => ({
    conta,
    meses,
    total: soma(meses),
    nivel,
  })

  const linhas: LinhaDRE[] = [
    L('RECEITAS', zeros(), 'grupo'),
    ...RECEITAS.map((c) => L(c, linhaDe(c), 'item')),
    L('Receita Bruta', receitaBruta, 'subtotal'),

    L('CUSTOS VARIÁVEIS', zeros(), 'grupo'),
    ...CUSTOS_VARIAVEIS.map((c) => L(c, linhaDe(c), 'item')),
    L('Total de Custos Variáveis', custoVariavel, 'subtotal'),
    L('Margem Bruta', margem, 'resultado'),

    L('DESPESAS FIXAS', zeros(), 'grupo'),
    ...DESPESAS_FIXAS.map((c) => L(c, linhaDe(c), 'item')),
    L('Total de Despesas Fixas', despesaFixa, 'subtotal'),
    L('Resultado Operacional', resultadoOperacional, 'resultado'),

    L('INVESTIMENTOS', zeros(), 'grupo'),
    ...INVESTIMENTOS.map((c) => L(c, linhaDe(c), 'item')),

    L('RESULTADO DO MÊS', resultado, 'final'),
  ]

  return {
    linhas,
    receitaBruta,
    custoVariavel,
    margem,
    despesaFixa,
    investimento,
    resultadoOperacional,
    resultado,
  }
}

/** Categorias usadas que não existem em nenhum grupo do DRE ficariam invisíveis. */
export function categoriasForaDoDRE(lancs: Lancamento[]): string[] {
  const conhecidas = new Set<string>([
    ...RECEITAS,
    ...CUSTOS_VARIAVEIS,
    ...DESPESAS_FIXAS,
    ...INVESTIMENTOS,
  ])
  return [...new Set(lancs.map((l) => l.categoria).filter((c) => !conhecidas.has(c)))].sort()
}

/* ─── Produção de ovos ──────────────────────────────────────────────────── */

/**
 * §5.1 da análise: o sistema antigo montava um dicionário data->quantidade,
 * o que SOBRESCREVIA registros do mesmo dia e fazia o gráfico divergir do
 * cartão. Aqui a agregação sempre SOMA.
 */
export function ovosPorDia(producao: Producao[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const p of producao) m.set(p.data, (m.get(p.data) ?? 0) + p.quantidade)
  return m
}

export function serieProducao(producao: Producao[], dias: number, fim = hojeISO()) {
  const mapa = ovosPorDia(producao)
  const inicio = somaDias(fim, -(dias - 1))
  return Array.from({ length: dias }, (_, i) => {
    const d = somaDias(inicio, i)
    return { data: d, ovos: mapa.get(d) ?? 0 }
  })
}

export interface ResumoProducao {
  hoje: number
  mes: number
  total: number
  mediaDia: number
  diasComRegistro: number
  primeiroRegistro: string | null
}

/**
 * A média usa o período REAL com registro, não uma divisão fixa por 30 como
 * na versão antiga (que subestimava muito no começo do uso).
 */
export function resumoProducao(producao: Producao[], hoje = hojeISO()): ResumoProducao {
  const mapa = ovosPorDia(producao)
  const datas = [...mapa.keys()].sort()
  const total = [...mapa.values()].reduce((a, b) => a + b, 0)
  const mesAtual = hoje.slice(0, 7)
  let mes = 0
  for (const [d, q] of mapa) if (d.slice(0, 7) === mesAtual) mes += q

  const primeiro = datas[0] ?? null
  const ultimo = datas[datas.length - 1] ?? null
  const fim = ultimo && ultimo > hoje ? ultimo : hoje
  const janela = primeiro ? Math.max(1, diffDias(primeiro, fim) + 1) : 0

  return {
    hoje: mapa.get(hoje) ?? 0,
    mes,
    total,
    mediaDia: janela ? total / janela : 0,
    diasComRegistro: mapa.size,
    primeiroRegistro: primeiro,
  }
}

/** Postura %: ovos por ave por dia. O indicador zootécnico básico. */
export function taxaPostura(mediaOvosDia: number, avesAtivas: number): number | null {
  if (!avesAtivas) return null
  return (mediaOvosDia / avesAtivas) * 100
}

/* ─── Saúde ─────────────────────────────────────────────────────────────── */

export type SituacaoSaude = 'atrasada' | 'hoje' | 'proxima' | 'concluida'

export interface AlertaSaude {
  registro: Saude
  situacao: SituacaoSaude
  dias: number // negativo = atrasada
}

/**
 * §5.3 da análise: o sistema antigo filtrava proxima_aplicacao >= hoje e depois
 * procurava <= hoje dentro do resultado — só a data de hoje passava, e as
 * aplicações VENCIDAS nunca apareciam. Aqui as vencidas vêm primeiro.
 */
export function alertasSaude(registros: Saude[], hoje = hojeISO()): AlertaSaude[] {
  return registros
    .filter((r) => !!r.proxima_aplicacao)
    .map((r) => {
      const dias = diffDias(hoje, r.proxima_aplicacao!)
      const situacao: SituacaoSaude = r.concluida
        ? 'concluida'
        : dias < 0
          ? 'atrasada'
          : dias === 0
            ? 'hoje'
            : 'proxima'
      return { registro: r, situacao, dias }
    })
    // Pendentes primeiro (mais atrasada no topo); concluídas vão para o fim,
    // senão uma aplicação já feita e muito antiga lideraria os alertas.
    .sort((a, b) => {
      const ap = a.situacao === 'concluida' ? 1 : 0
      const bp = b.situacao === 'concluida' ? 1 : 0
      return ap !== bp ? ap - bp : a.dias - b.dias
    })
}

export function pendenciasSaude(registros: Saude[], hoje = hojeISO()): AlertaSaude[] {
  return alertasSaude(registros, hoje).filter(
    (a) => a.situacao === 'atrasada' || a.situacao === 'hoje',
  )
}

/* ─── Financeiro ────────────────────────────────────────────────────────── */

export interface TotaisPeriodo {
  receita: number
  despesa: number
  saldo: number
  quantidade: number
}

export function totais(lancs: Lancamento[]): TotaisPeriodo {
  let receita = 0
  let despesa = 0
  for (const l of lancs) {
    if (l.tipo === 'Receita') receita += Number(l.valor_total)
    else despesa += Number(l.valor_total)
  }
  return { receita, despesa, saldo: receita - despesa, quantidade: lancs.length }
}

/** Receitas ainda não recebidas. Despesa nunca entra aqui. */
export function aReceber(lancs: Lancamento[]): Lancamento[] {
  return lancs.filter((l) => l.tipo === 'Receita' && !l.recebido)
}

export function totaisMes(lancs: Lancamento[], ano: number, mes1a12: number, regime: Regime) {
  const alvo = `${ano}-${String(mes1a12).padStart(2, '0')}`
  return totais(
    lancs.filter((l) => {
      const d = dataRegime(l, regime)
      return !!d && d.slice(0, 7) === alvo
    }),
  )
}

export function resumoMensal(lancs: Lancamento[], ano: number, regime: Regime) {
  const rec = zeros()
  const desp = zeros()
  for (const l of doAno(lancs, ano, regime)) {
    const d = dataRegime(l, regime)!
    const i = Number(d.slice(5, 7)) - 1
    if (l.tipo === 'Receita') rec[i] += Number(l.valor_total)
    else desp[i] += Number(l.valor_total)
  }
  return rec.map((r, i) => ({
    mes: i + 1,
    receita: r,
    despesa: desp[i],
    resultado: r - desp[i],
  }))
}

export function porCategoria(lancs: Lancamento[]) {
  const m = new Map<string, { categoria: string; tipo: string; total: number }>()
  for (const l of lancs) {
    const at = m.get(l.categoria) ?? { categoria: l.categoria, tipo: l.tipo, total: 0 }
    at.total += Number(l.valor_total)
    m.set(l.categoria, at)
  }
  return [...m.values()].sort((a, b) => b.total - a.total)
}

/** Anos que têm algum lançamento — alimenta o seletor de ano. */
export function anosComDados(lancs: Lancamento[], producao: Producao[] = []): number[] {
  const s = new Set<number>()
  for (const l of lancs) {
    s.add(Number(l.data.slice(0, 4)))
    if (l.data_recebimento) s.add(Number(l.data_recebimento.slice(0, 4)))
  }
  for (const p of producao) s.add(Number(p.data.slice(0, 4)))
  s.add(new Date().getFullYear())
  return [...s].sort((a, b) => b - a)
}

/* ─── Dúzia de ovos: custo, preço e margem ─────────────────────────────────
   As vendas já são lançadas em dúzia, então as dúzias vendidas saem direto
   dos lançamentos — não é preciso registrar a postura diária para saber se
   o preço de venda cobre o custo. */

export const CATEGORIA_OVOS = 'Venda de ovos'

/** Categorias que representam custo de produção (investimento fica de fora). */
export const CATEGORIAS_CUSTEIO: readonly string[] = [...CUSTOS_VARIAVEIS, ...DESPESAS_FIXAS]

/**
 * Dúzias de um lançamento de venda de ovos.
 * Retorna null quando a unidade não é conversível (kg, caixa…), para esse
 * lançamento não entrar silenciosamente no cálculo como zero.
 */
export function duziasDaVenda(l: Lancamento): number | null {
  if (l.tipo !== 'Receita' || l.categoria !== CATEGORIA_OVOS) return null
  const q = Number(l.quantidade ?? 0)
  if (!q || q < 0) return null
  switch (l.unidade) {
    case 'dúzia':
      return q
    case 'ovo':
    case 'unidade':
      return q / 12
    default:
      return null
  }
}

export interface AnaliseDuzia {
  de: string
  ate: string
  custo: number // custeio do período
  duziasVendidas: number
  receitaOvos: number
  custoPorDuzia: number | null
  precoMedio: number | null
  margem: number | null // preço médio − custo por dúzia
  margemPct: number | null
  /** Vendas de ovos cuja unidade não dá para converter em dúzia. */
  vendasSemConversao: number
  /** Produção registrada no período, quando houver — mostra perdas/consumo. */
  duziasProduzidas: number | null
  custoPorDuziaProduzida: number | null
}

export function analiseDuzia(
  lancs: Lancamento[],
  producao: Producao[],
  de: string,
  ate: string,
): AnaliseDuzia {
  let custo = 0
  let duziasVendidas = 0
  let receitaOvos = 0
  let vendasSemConversao = 0

  for (const l of lancs) {
    if (l.data < de || l.data > ate) continue

    if (l.tipo === 'Despesa') {
      if (CATEGORIAS_CUSTEIO.includes(l.categoria)) custo += Number(l.valor_total)
      continue
    }
    if (l.categoria !== CATEGORIA_OVOS) continue

    const dz = duziasDaVenda(l)
    if (dz == null) {
      vendasSemConversao++
      continue
    }
    duziasVendidas += dz
    receitaOvos += Number(l.valor_total)
  }

  let ovos = 0
  let temProducao = false
  for (const [d, q] of ovosPorDia(producao)) {
    if (d >= de && d <= ate) {
      ovos += q
      temProducao = true
    }
  }
  const duziasProduzidas = temProducao ? ovos / 12 : null

  const custoPorDuzia = duziasVendidas > 0 ? custo / duziasVendidas : null
  const precoMedio = duziasVendidas > 0 ? receitaOvos / duziasVendidas : null
  const margem = custoPorDuzia != null && precoMedio != null ? precoMedio - custoPorDuzia : null

  return {
    de,
    ate,
    custo,
    duziasVendidas,
    receitaOvos,
    custoPorDuzia,
    precoMedio,
    margem,
    margemPct: margem != null && precoMedio ? (margem / precoMedio) * 100 : null,
    vendasSemConversao,
    duziasProduzidas,
    custoPorDuziaProduzida:
      duziasProduzidas && duziasProduzidas > 0 ? custo / duziasProduzidas : null,
  }
}

/** Data da primeira venda de ovos — separa a fase de cria da fase produtiva. */
export function primeiraVendaOvos(lancs: Lancamento[]): string | null {
  let menor: string | null = null
  for (const l of lancs) {
    if (duziasDaVenda(l) == null) continue
    if (!menor || l.data < menor) menor = l.data
  }
  return menor
}

/**
 * Janela padrão do indicador: últimos `dias` dias, mas nunca antes da primeira
 * venda. Enquanto as aves só crescem não há dúzia nenhuma para dividir, e
 * incluir esses meses faria o custo por dúzia estourar sem significado.
 */
export function janelaCusto(
  lancs: Lancamento[],
  dias = 90,
  hoje = hojeISO(),
): { de: string; ate: string; desdeAPrimeiraVenda: boolean } {
  const inicio = somaDias(hoje, -(dias - 1))
  const primeira = primeiraVendaOvos(lancs)
  if (primeira && primeira > inicio) {
    return { de: primeira, ate: hoje, desdeAPrimeiraVenda: true }
  }
  return { de: inicio, ate: hoje, desdeAPrimeiraVenda: false }
}

/** Série mensal de custo x preço, para enxergar a tendência. */
export function serieDuziaMensal(lancs: Lancamento[], producao: Producao[], ano: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1
    const de = `${ano}-${String(m).padStart(2, '0')}-01`
    const ate = `${ano}-${String(m).padStart(2, '0')}-${String(
      new Date(ano, m, 0).getDate(),
    ).padStart(2, '0')}`
    const a = analiseDuzia(lancs, producao, de, ate)
    return {
      mes: m,
      duzias: a.duziasVendidas,
      custo: a.custo,
      custoPorDuzia: a.custoPorDuzia,
      precoMedio: a.precoMedio,
      margem: a.margem,
    }
  })
}

/** Compatibilidade: custo por dúzia PRODUZIDA (exige registro de postura). */
export function custoPorDuzia(
  lancs: Lancamento[],
  producao: Producao[],
  de: string,
  ate: string,
): { custo: number; duzias: number; porDuzia: number | null } {
  const a = analiseDuzia(lancs, producao, de, ate)
  return {
    custo: a.custo,
    duzias: a.duziasProduzidas ?? 0,
    porDuzia: a.custoPorDuziaProduzida,
  }
}
