import {
  CUSTOS_VARIAVEIS,
  DESPESAS_FIXAS,
  INVESTIMENTOS,
  RECEITAS,
  type Cliente,
  type EstoqueMov,
  type EstoqueProduto,
  type EstoqueSaldo,
  type Lancamento,
  type Producao,
  type Saude,
} from './tipos'
import { arredondar, diffDias, hojeISO, somaDias } from './formato'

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
  /** Categorias que apareceram nos lançamentos e não pertencem a nenhum grupo. */
  categoriasExtras: string[]
}

const zeros = () => Array<number>(12).fill(0)
const soma = (a: number[]) => arredondar(a.reduce((x, y) => x + y, 0))
/** Toda linha do DRE passa por aqui: sem isso 0,10+0,20−0,30 vira 2,8e-17. */
const cent = (a: number[]) => a.map((v) => arredondar(v))

export const RECEITA_OUTRAS = 'Outras receitas (fora do plano)'
export const DESPESA_OUTRAS = 'Outras saídas (fora do plano)'

export function montarDRE(lancs: Lancamento[], ano: number, regime: Regime): DRE {
  const porCategoria = new Map<string, number[]>()
  const add = (cat: string, mesIdx: number, v: number) => {
    if (!porCategoria.has(cat)) porCategoria.set(cat, zeros())
    porCategoria.get(cat)![mesIdx] += v
  }

  const conhecidas = new Set<string>([
    ...RECEITAS,
    ...CUSTOS_VARIAVEIS,
    ...DESPESAS_FIXAS,
    ...INVESTIMENTOS,
  ])
  const extras = new Set<string>()

  for (const l of doAno(lancs, ano, regime)) {
    const d = dataRegime(l, regime)!
    const mes = Number(d.slice(5, 7)) - 1
    // Categoria fora do plano de contas ia para lugar nenhum: o lançamento
    // sumia do DRE e o resultado do mês ficava errado sem avisar. Agora cai
    // numa linha "fora do plano", que aparece na tela.
    if (conhecidas.has(l.categoria)) {
      add(l.categoria, mes, Number(l.valor_total))
    } else {
      extras.add(l.categoria)
      add(l.tipo === 'Receita' ? RECEITA_OUTRAS : DESPESA_OUTRAS, mes, Number(l.valor_total))
    }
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

  const temExtraReceita = porCategoria.has(RECEITA_OUTRAS)
  const temExtraDespesa = porCategoria.has(DESPESA_OUTRAS)
  const listaReceitas: string[] = [...RECEITAS, ...(temExtraReceita ? [RECEITA_OUTRAS] : [])]
  const listaFixas: string[] = [...DESPESAS_FIXAS, ...(temExtraDespesa ? [DESPESA_OUTRAS] : [])]

  const receitaBruta = cent(somaCats(listaReceitas))
  const custoVariavel = cent(somaCats(CUSTOS_VARIAVEIS))
  const despesaFixa = cent(somaCats(listaFixas))
  const investimento = cent(somaCats(INVESTIMENTOS))

  const margem = cent(receitaBruta.map((v, m) => v - custoVariavel[m]))
  const resultadoOperacional = cent(margem.map((v, m) => v - despesaFixa[m]))
  const resultado = cent(resultadoOperacional.map((v, m) => v - investimento[m]))

  const L = (conta: string, meses: number[], nivel: LinhaDRE['nivel']): LinhaDRE => {
    const m = cent(meses)
    return { conta, meses: m, total: soma(m), nivel }
  }

  const linhas: LinhaDRE[] = [
    L('RECEITAS', zeros(), 'grupo'),
    ...listaReceitas.map((c) => L(c, linhaDe(c), 'item')),
    L('Receita Bruta', receitaBruta, 'subtotal'),

    L('CUSTOS VARIÁVEIS', zeros(), 'grupo'),
    ...CUSTOS_VARIAVEIS.map((c) => L(c, linhaDe(c), 'item')),
    L('Total de Custos Variáveis', custoVariavel, 'subtotal'),
    L('Margem Bruta', margem, 'resultado'),

    L('DESPESAS FIXAS', zeros(), 'grupo'),
    ...listaFixas.map((c) => L(c, linhaDe(c), 'item')),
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
    categoriasExtras: [...extras].sort(),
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

/**
 * Ovos estimados a partir das vendas: as vendas saem em dúzia, então
 * dúzias × 12 dá o número de ovos que passaram pela mão.
 * É o número VENDIDO, não o colhido — se sobrar ovo em casa ou quebrar,
 * fica abaixo da postura real.
 */
export function ovosEstimadosPorDia(lancs: Lancamento[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of lancs) {
    const dz = duziasDaVenda(l)
    if (dz == null || dz <= 0) continue
    m.set(l.data, (m.get(l.data) ?? 0) + Math.round(dz * 12))
  }
  return m
}

export type OrigemOvos = 'registro' | 'estimativa' | 'misto' | 'vazio'

export interface FonteOvos {
  /** Ovos por dia, já combinados. */
  porDia: Map<string, number>
  origem: OrigemOvos
  temRegistro: boolean
  temEstimativa: boolean
}

/**
 * Fonte única de ovos para painéis e gráficos.
 * O registro de coleta de um dia SEMPRE vence a estimativa daquele dia —
 * assim, quando houver contagem de verdade, ela é usada; enquanto não
 * houver, o número vem das vendas.
 */
export function fonteOvos(producao: Producao[], lancs: Lancamento[]): FonteOvos {
  const reais = ovosPorDia(producao)
  const estimados = ovosEstimadosPorDia(lancs)

  const porDia = new Map(estimados)
  for (const [d, q] of reais) porDia.set(d, q) // registro real substitui

  const temRegistro = reais.size > 0
  const temEstimativa = [...estimados.keys()].some((d) => !reais.has(d))

  return {
    porDia,
    temRegistro,
    temEstimativa,
    origem:
      temRegistro && temEstimativa
        ? 'misto'
        : temRegistro
          ? 'registro'
          : temEstimativa
            ? 'estimativa'
            : 'vazio',
  }
}

export function serieProducao(porDia: Map<string, number>, dias: number, fim = hojeISO()) {
  const inicio = somaDias(fim, -(dias - 1))
  return Array.from({ length: dias }, (_, i) => {
    const d = somaDias(inicio, i)
    return { data: d, ovos: porDia.get(d) ?? 0 }
  })
}

export interface ResumoProducao {
  hoje: number
  mes: number
  total: number
  /** Média sobre TODO o histórico. Serve de contexto, não de indicador atual. */
  mediaDia: number
  /** Média dos últimos `janelaDias` dias — é esta que reflete o plantel de hoje. */
  mediaRecente: number
  janelaDias: number
  diasComRegistro: number
  primeiroRegistro: string | null
  /** Registros com data depois de hoje: quase sempre ano digitado errado. */
  registrosFuturos: number
  /**
   * Existe histórico, mas nada na janela recente. Sem isto a tela mostrava
   * "postura 0%" para quem apenas parou de registrar por um mês — um número
   * assustador e falso.
   */
  semRegistroRecente: boolean
}

/**
 * A média usa o período REAL com registro, não uma divisão fixa por 30.
 *
 * Duas correções em relação à versão anterior:
 *  1. Um registro com data futura (2027 digitado no lugar de 2026) esticava a
 *     janela para meses à frente e derrubava a média para quase zero. Agora
 *     datas futuras ficam fora da conta e são sinalizadas.
 *  2. A média do histórico inteiro era usada como se fosse a postura atual.
 *     Um plantel que cresceu ficava com a taxa de postura travada no passado.
 *     Agora existe `mediaRecente`, na mesma janela do gráfico.
 */
export function resumoProducao(
  porDia: Map<string, number>,
  hoje = hojeISO(),
  janelaDias = 30,
): ResumoProducao {
  const mapa = porDia
  const datas = [...mapa.keys()].sort()
  const passadas = datas.filter((d) => d <= hoje)
  let total = 0
  for (const d of passadas) total += mapa.get(d) ?? 0

  const mesAtual = hoje.slice(0, 7)
  let mes = 0
  for (const d of passadas) if (d.slice(0, 7) === mesAtual) mes += mapa.get(d) ?? 0

  const primeiro = passadas[0] ?? null
  const janelaTotal = primeiro ? Math.max(1, diffDias(primeiro, hoje) + 1) : 0

  // janela recente: nunca começa antes do primeiro registro
  const inicioRecente = somaDias(hoje, -(janelaDias - 1))
  const deRecente = primeiro && primeiro > inicioRecente ? primeiro : inicioRecente
  let totalRecente = 0
  for (const d of passadas) if (d >= deRecente) totalRecente += mapa.get(d) ?? 0
  const diasRecentes = primeiro ? Math.max(1, diffDias(deRecente, hoje) + 1) : 0

  return {
    hoje: mapa.get(hoje) ?? 0,
    mes,
    total,
    mediaDia: janelaTotal ? total / janelaTotal : 0,
    mediaRecente: diasRecentes ? totalRecente / diasRecentes : 0,
    janelaDias: diasRecentes,
    diasComRegistro: passadas.length,
    primeiroRegistro: primeiro,
    registrosFuturos: datas.length - passadas.length,
    semRegistroRecente: total > 0 && totalRecente === 0,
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
  return {
    receita: arredondar(receita),
    despesa: arredondar(despesa),
    saldo: arredondar(receita - despesa),
    quantidade: lancs.length,
  }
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
    receita: arredondar(r),
    despesa: arredondar(desp[i]),
    resultado: arredondar(r - desp[i]),
  }))
}

export function porCategoria(lancs: Lancamento[]) {
  const m = new Map<string, { categoria: string; tipo: string; total: number }>()
  for (const l of lancs) {
    const at = m.get(l.categoria) ?? { categoria: l.categoria, tipo: l.tipo, total: 0 }
    at.total += Number(l.valor_total)
    m.set(l.categoria, at)
  }
  return [...m.values()]
    .map((c) => ({ ...c, total: arredondar(c.total) }))
    .sort((a, b) => b.total - a.total)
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
  /** Quanto essas vendas somam em dinheiro — ficam fora do preço médio. */
  receitaSemConversao: number
  /** Produção registrada no período, quando houver — mostra perdas/consumo. */
  duziasProduzidas: number | null
  custoPorDuziaProduzida: number | null
  /**
   * Falso quando o volume é baixo demais para o rateio fazer sentido: um mês
   * com 1 dúzia vendida e R$ 400 de conta de luz devolveria "R$ 400 por
   * dúzia", um número que não serve para decidir preço nenhum.
   */
  confiavel: boolean
}

/** Abaixo disso o custo por dúzia é ruído do rateio, não informação. */
export const MINIMO_DUZIAS_CONFIAVEL = 5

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
  let receitaSemConversao = 0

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
      receitaSemConversao += Number(l.valor_total)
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
    custo: arredondar(custo),
    duziasVendidas,
    receitaOvos: arredondar(receitaOvos),
    custoPorDuzia,
    precoMedio,
    margem,
    margemPct: margem != null && precoMedio ? (margem / precoMedio) * 100 : null,
    vendasSemConversao,
    receitaSemConversao: arredondar(receitaSemConversao),
    duziasProduzidas,
    custoPorDuziaProduzida:
      duziasProduzidas && duziasProduzidas > 0 ? custo / duziasProduzidas : null,
    confiavel: duziasVendidas >= MINIMO_DUZIAS_CONFIAVEL,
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
      // Mês de volume baixo não entra na linha de custo: um mês com 1 dúzia
      // vendida e a conta de luz inteira devolvia "R$ 400 por dúzia" e
      // achatava o gráfico dos outros onze meses.
      custoPorDuzia: a.confiavel ? a.custoPorDuzia : null,
      precoMedio: a.precoMedio,
      margem: a.confiavel ? a.margem : null,
      confiavel: a.confiavel,
    }
  })
}

/* ─── Apoio às vendas do dia a dia ─────────────────────────────────────────
   Tudo aqui sai dos lançamentos que já existem — nenhuma tabela nova. */

export interface PrecoCliente {
  cliente_id: number
  precoPorDuzia: number
  duzias: number
  data: string
  valorTotal: number
  unidade: string | null
  quantidade: number | null
}

/**
 * Último preço por dúzia praticado com cada cliente. Serve para o formulário
 * já abrir com o preço certo — o erro clássico é cobrar do vizinho o preço
 * do mês passado.
 */
export function precoPorCliente(lancs: Lancamento[]): Map<number, PrecoCliente> {
  const m = new Map<number, PrecoCliente>()
  for (const l of lancs) {
    if (l.cliente_id == null) continue
    const dz = duziasDaVenda(l)
    if (dz == null || dz <= 0) continue
    const atual = m.get(l.cliente_id)
    if (atual && atual.data >= l.data) continue
    m.set(l.cliente_id, {
      cliente_id: l.cliente_id,
      precoPorDuzia: Number(l.valor_total) / dz,
      duzias: dz,
      data: l.data,
      valorTotal: Number(l.valor_total),
      unidade: l.unidade,
      quantidade: l.quantidade == null ? null : Number(l.quantidade),
    })
  }
  return m
}

export interface VendaFrequente {
  chave: string
  cliente_id: number | null
  quantidade: number
  unidade: string
  valorUnitario: number
  valorTotal: number
  formaPagamento: string | null
  recebido: boolean
  descricao: string | null
  vezes: number
  ultima: string
}

/**
 * As vendas que mais se repetem nos últimos `dias` dias. Alimenta os atalhos
 * de um toque no painel: a mesma dúzia, para o mesmo cliente, pelo mesmo
 * preço, é o que mais acontece numa criação pequena.
 */
export function vendasFrequentes(
  lancs: Lancamento[],
  dias = 60,
  hoje = hojeISO(),
  limite = 3,
): VendaFrequente[] {
  const de = somaDias(hoje, -dias)
  const m = new Map<string, VendaFrequente>()
  for (const l of lancs) {
    if (l.tipo !== 'Receita' || l.categoria !== CATEGORIA_OVOS) continue
    if (l.data < de || l.data > hoje) continue
    const q = l.quantidade == null ? null : Number(l.quantidade)
    if (!q || q <= 0 || !l.unidade) continue
    const total = Number(l.valor_total)
    const unit = total / q
    const chave = `${l.cliente_id ?? 0}|${q}|${l.unidade}|${unit.toFixed(4)}`
    const atual = m.get(chave)
    if (atual) {
      atual.vezes++
      if (l.data > atual.ultima) {
        atual.ultima = l.data
        // o comportamento da venda mais recente é o que o atalho repete
        atual.recebido = l.recebido
        atual.formaPagamento = l.forma_pagamento
        atual.descricao = l.descricao
      }
    } else {
      m.set(chave, {
        chave,
        cliente_id: l.cliente_id,
        quantidade: q,
        unidade: l.unidade,
        valorUnitario: unit,
        valorTotal: total,
        formaPagamento: l.forma_pagamento,
        recebido: l.recebido,
        descricao: l.descricao,
        vezes: 1,
        ultima: l.data,
      })
    }
  }
  return [...m.values()]
    .sort((a, b) => (b.vezes !== a.vezes ? b.vezes - a.vezes : b.ultima.localeCompare(a.ultima)))
    .slice(0, limite)
}

/* ─── Estoque: quantos dias ainda dá ───────────────────────────────────────
   `estoque_minimo` exige que o dono saiba de cabeça o número certo, e o
   alerta só dispara quando já chegou no fundo. Aqui o consumo médio real
   vira uma DATA para agir. */

export interface CoberturaEstoque {
  produto: EstoqueSaldo
  consumoDia: number
  diasRestantes: number | null
  dataFim: string | null
  urgente: boolean
}

export function coberturaEstoque(
  saldos: EstoqueSaldo[],
  movimentacoes: EstoqueMov[],
  dias = 60,
  hoje = hojeISO(),
): CoberturaEstoque[] {
  const de = somaDias(hoje, -dias)
  const saidaPorProduto = new Map<number, number>()
  for (const mv of movimentacoes) {
    if (mv.tipo !== 'Saída') continue
    if (mv.data < de || mv.data > hoje) continue
    saidaPorProduto.set(mv.produto_id, (saidaPorProduto.get(mv.produto_id) ?? 0) + Number(mv.quantidade))
  }
  return saldos
    .map((p) => {
      const consumoDia = (saidaPorProduto.get(p.id) ?? 0) / dias
      const saldo = Number(p.saldo)
      // saldo zerado (ou negativo) com consumo é o caso MAIS urgente de todos:
      // ficar de fora da lista era justamente perder o alerta que importa.
      const diasRestantes = consumoDia > 0 ? Math.max(0, Math.floor(saldo / consumoDia)) : null
      return {
        produto: p,
        consumoDia,
        diasRestantes,
        dataFim: diasRestantes == null ? null : somaDias(hoje, diasRestantes),
        urgente: diasRestantes != null && diasRestantes <= 7,
      }
    })
    .filter((c) => c.consumoDia > 0)
    .sort((a, b) => (a.diasRestantes ?? 1e9) - (b.diasRestantes ?? 1e9))
}

/* ─── Ração por dúzia ──────────────────────────────────────────────────────
   A ração é o custo que manda numa criação de poedeiras. O sistema já tem o
   dinheiro (categoria Ração) e a quantidade (saídas de estoque em kg); faltava
   dividir um pelo outro. */

export interface RacaoPorDuzia {
  kg: number
  duzias: number
  kgPorDuzia: number | null
  gramasPorAveDia: number | null
  custoRacao: number
  custoRacaoPorDuzia: number | null
}

export function racaoPorDuzia(
  lancs: Lancamento[],
  produtos: EstoqueProduto[],
  movimentacoes: EstoqueMov[],
  avesAtivas: number,
  de: string,
  ate: string,
): RacaoPorDuzia {
  const idsRacao = new Set(
    produtos.filter((p) => (p.categoria ?? '').toLowerCase() === 'ração').map((p) => p.id),
  )
  let kg = 0
  for (const mv of movimentacoes) {
    if (mv.tipo !== 'Saída' || !idsRacao.has(mv.produto_id)) continue
    if (mv.data < de || mv.data > ate) continue
    kg += Number(mv.quantidade)
  }

  let custoRacao = 0
  let duzias = 0
  for (const l of lancs) {
    if (l.data < de || l.data > ate) continue
    if (l.tipo === 'Despesa' && l.categoria === 'Ração') custoRacao += Number(l.valor_total)
    const dz = duziasDaVenda(l)
    if (dz != null) duzias += dz
  }

  const nDias = Math.max(1, diffDias(de, ate) + 1)
  return {
    kg: arredondar(kg, 3),
    duzias,
    kgPorDuzia: duzias > 0 && kg > 0 ? kg / duzias : null,
    gramasPorAveDia: avesAtivas > 0 && kg > 0 ? (kg * 1000) / (avesAtivas * nDias) : null,
    custoRacao: arredondar(custoRacao),
    custoRacaoPorDuzia: duzias > 0 && custoRacao > 0 ? custoRacao / duzias : null,
  }
}

/** Recibo em texto de uma venda, para mandar no WhatsApp. */
export function reciboVenda(
  l: Lancamento,
  cliente: Cliente | null,
  emAberto?: number,
): string {
  const [a, m, d] = l.data.slice(0, 10).split('-')
  const brl = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })
  const linhas: string[] = []
  linhas.push(cliente ? `Olá, ${cliente.nome}!` : 'Olá!')
  linhas.push('')
  linhas.push(`*${l.categoria}* — ${d}/${m}/${a}`)
  if (l.quantidade != null && l.unidade) {
    const q = Number(l.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
    const unit = l.valor_unitario != null ? ` × ${brl(Number(l.valor_unitario))}` : ''
    linhas.push(`${q} ${l.unidade}${unit}`)
  }
  if (l.descricao) linhas.push(l.descricao)
  linhas.push(`*Total: ${brl(Number(l.valor_total))}*`)
  linhas.push(l.recebido ? '✅ Pago' : '⏳ Em aberto')
  if (emAberto != null && emAberto > 0) {
    linhas.push('')
    linhas.push(`Saldo em aberto: ${brl(emAberto)}`)
  }
  return linhas.join('\n')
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
