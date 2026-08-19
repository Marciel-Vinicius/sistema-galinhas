/* Simulador do Supabase para a verificação visual.
   Implementa em memória a mesma superfície que o app usa (consultas
   encadeadas, auth, trigger de despesa), para eu conseguir renderizar
   o app REAL com os DADOS REAIS e conferir o layout.
   Isto não vai para produção — só o build de verificação usa este alias. */

import dadosReais from '../dados-reais.json'

type Linha = Record<string, unknown>

const hoje = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dias = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const lancamentos: Linha[] = (dadosReais as Linha[]).map((l) => ({
  ...l,
  valor_total: Number(l.valor_total),
  quantidade: l.quantidade == null ? null : Number(l.quantidade),
  valor_unitario: l.valor_unitario == null ? null : Number(l.valor_unitario),
  cliente_id: l.tipo === 'Receita' && Number(l.id) % 3 === 0 ? 1 : null,
}))

const clientes: Linha[] = [
  { id: 1, nome: 'Dona Marta', telefone: '(45) 99912-3344', email: null, endereco: 'Sítio vizinho', observacoes: null },
  { id: 2, nome: 'Mercado do Zé', telefone: '(45) 3232-1010', email: 'ze@mercado.com', endereco: 'Centro', observacoes: 'Pede 10 dz por semana' },
]

const lotes: Linha[] = [
  { id: 1, nome: 'poedeira', raca: 'poedeira', quantidade: 21, data_entrada: '2026-02-02', status: 'Ativa', custo_unitario: 21, observacoes: null },
]

// Estado REAL do usuário: nenhuma coleta registrada — os ovos saem das vendas
const producao: Linha[] = []

const produtos: Linha[] = [
  { id: 1, nome: 'Milho', categoria: 'Ração', unidade: 'kg', estoque_minimo: 20 },
  { id: 2, nome: 'Ração postura', categoria: 'Ração', unidade: 'kg', estoque_minimo: 15 },
  { id: 3, nome: 'Bandeja 30 ovos', categoria: 'Embalagens', unidade: 'unidade', estoque_minimo: 0 },
]

const movimentacoes: Linha[] = [
  { id: 1, produto_id: 1, data: '2026-08-01', tipo: 'Entrada', quantidade: 100, custo_unitario: 2, lancamento_id: null, observacoes: null },
  { id: 2, produto_id: 1, data: '2026-08-12', tipo: 'Saída', quantidade: 88, custo_unitario: null, lancamento_id: null, observacoes: 'consumo' },
  { id: 5, produto_id: 2, data: '2026-07-25', tipo: 'Saída', quantidade: 12, custo_unitario: null, lancamento_id: null, observacoes: 'consumo' },
  { id: 6, produto_id: 2, data: '2026-08-14', tipo: 'Saída', quantidade: 14, custo_unitario: null, lancamento_id: null, observacoes: 'consumo' },
  { id: 3, produto_id: 2, data: '2026-08-07', tipo: 'Entrada', quantidade: 40, custo_unitario: 3.3, lancamento_id: null, observacoes: null },
  { id: 4, produto_id: 3, data: '2026-07-20', tipo: 'Entrada', quantidade: 50, custo_unitario: 0.9, lancamento_id: null, observacoes: null },
]

const saldos: Linha[] = produtos.map((p) => {
  const movs = movimentacoes.filter((m) => m.produto_id === p.id)
  const saldo = movs.reduce((s, m) => s + (m.tipo === 'Entrada' ? Number(m.quantidade) : -Number(m.quantidade)), 0)
  const entradas = movs.filter((m) => m.tipo === 'Entrada')
  const qtdEnt = entradas.reduce((s, m) => s + Number(m.quantidade), 0)
  const valEnt = entradas.reduce((s, m) => s + Number(m.quantidade) * Number(m.custo_unitario ?? 0), 0)
  return { ...p, saldo, custo_medio: qtdEnt ? valEnt / qtdEnt : 0 }
})

const saude: Linha[] = [
  // vencida: no sistema antigo esta NUNCA aparecia (§5.3)
  { id: 1, data: '2026-06-01', tipo: 'Vacina', produto: 'Newcastle', lote_id: 1, quantidade_aves: 21, custo: 48, proxima_aplicacao: dias(-12), concluida: false, observacoes: null },
  { id: 2, data: '2026-07-15', tipo: 'Vermífugo', produto: 'Vermivet', lote_id: 1, quantidade_aves: 21, custo: 32, proxima_aplicacao: dias(9), concluida: false, observacoes: null },
  { id: 3, data: '2026-05-02', tipo: 'Vacina', produto: 'Bouba aviária', lote_id: 1, quantidade_aves: 21, custo: 25, proxima_aplicacao: '2026-06-02', concluida: true, observacoes: null },
]

const TABELAS: Record<string, Linha[]> = {
  lancamentos,
  clientes,
  lotes,
  producao_ovos: producao,
  estoque_produtos: produtos,
  vw_estoque_saldo: saldos,
  estoque_mov: movimentacoes,
  saude,
}

class Consulta {
  private linhas: Linha[]
  private ordens: { col: string; asc: boolean }[] = []
  constructor(tabela: string) {
    this.linhas = [...(TABELAS[tabela] ?? [])]
  }
  select() {
    return this
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.ordens.push({ col, asc: opts?.ascending !== false })
    return this
  }
  eq(col: string, v: unknown) {
    this.linhas = this.linhas.filter((l) => l[col] === v)
    return this
  }
  in(col: string, vs: unknown[]) {
    this.linhas = this.linhas.filter((l) => vs.includes(l[col]))
    return this
  }
  /** O app agora lê de mil em mil para não ser cortado nas 1000 linhas. */
  range(de: number, ate: number) {
    const fatia = this.aplicar().slice(de, ate + 1)
    return Promise.resolve({ data: fatia, error: null })
  }
  single() {
    return Promise.resolve({ data: { id: 1 }, error: null })
  }
  maybeSingle() {
    return Promise.resolve({ data: this.aplicar()[0] ?? null, error: null })
  }
  insert() {
    return {
      select: () => ({ single: () => Promise.resolve({ data: { id: 1 }, error: null }) }),
      then: (r: (v: { data: null; error: null }) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(r),
    }
  }
  update() {
    return Promise.resolve({ data: null, error: null })
  }
  upsert() {
    return Promise.resolve({ data: null, error: null })
  }
  delete() {
    return Promise.resolve({ data: null, error: null })
  }
  private aplicar() {
    const r = [...this.linhas]
    for (const o of [...this.ordens].reverse()) {
      r.sort((a, b) => {
        const x = a[o.col] as string | number
        const y = b[o.col] as string | number
        const c = x === y ? 0 : x > y ? 1 : -1
        return o.asc ? c : -c
      })
    }
    return r
  }
  then(res: (v: { data: Linha[]; error: null }) => unknown) {
    return Promise.resolve({ data: this.aplicar(), error: null }).then(res)
  }
}

const sessaoFalsa = {
  access_token: 'demo',
  user: { id: 'demo', email: 'dev@sollos.ind.br' },
} as never

export function sb() {
  return {
    from: (t: string) => new Consulta(t),
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: {
      getSession: () => Promise.resolve({ data: { session: sessaoFalsa }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: (_o?: unknown) => Promise.resolve({ error: null }),
      signInWithPassword: () => Promise.resolve({ data: {}, error: null }),
      signUp: () => Promise.resolve({ data: {}, error: null }),
    },
  } as never
}

export const temCredenciais = () => true
export const lerCredenciais = () => ({ url: 'https://demo.supabase.co', anonKey: 'demo' })
export const salvarCredenciais = () => {}
export function normalizarUrl(bruta: string): string {
  let u = bruta.trim()
  if (!u) return ''
  const doPainel = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9-]+)/i)
  if (doPainel) return `https://${doPainel[1]}.supabase.co`
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`
  try {
    const { protocol, host } = new URL(u)
    return `${protocol}//${host}`
  } catch {
    return u.replace(/\/+$/, '')
  }
}
export const mensagemErro = (e: unknown) => (e as { message?: string })?.message ?? String(e)
export const limparCredenciais = () => {}
export const credenciaisFixas = () => true
export const HOJE = hoje()
