import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { sb, mensagemErro } from './supabase'
import type {
  Cliente,
  EstoqueMov,
  EstoqueProduto,
  EstoqueSaldo,
  Lancamento,
  Lote,
  Producao,
  Saude,
} from './tipos'

/* Toda a base cabe folgadamente na memória (dezenas a poucos milhares de
   linhas), então carregamos uma vez e recarregamos após cada gravação.
   Isso deixa filtros, gráficos e o DRE instantâneos e sem "piscar". */

interface Base {
  lancamentos: Lancamento[]
  clientes: Cliente[]
  lotes: Lote[]
  producao: Producao[]
  produtos: EstoqueProduto[]
  saldos: EstoqueSaldo[]
  movimentacoes: EstoqueMov[]
  saude: Saude[]
}

const VAZIO: Base = {
  lancamentos: [],
  clientes: [],
  lotes: [],
  producao: [],
  produtos: [],
  saldos: [],
  movimentacoes: [],
  saude: [],
}

interface Ctx extends Base {
  carregando: boolean
  erro: string | null
  recarregar: () => Promise<void>
}

const DadosCtx = createContext<Ctx | null>(null)

export function ProvedorDados({ children }: { children: ReactNode }) {
  const [base, setBase] = useState<Base>(VAZIO)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  const recarregar = useCallback(async () => {
    setErro(null)
    try {
      const c = sb()
      const [lanc, cli, lot, prod, prd, sal, mov, sau] = await Promise.all([
        c.from('lancamentos').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
        c.from('clientes').select('*').order('nome'),
        c.from('lotes').select('*').order('data_entrada', { ascending: false }),
        c.from('producao_ovos').select('*').order('data', { ascending: false }),
        c.from('estoque_produtos').select('*').order('nome'),
        c.from('vw_estoque_saldo').select('*').order('nome'),
        c.from('estoque_mov').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
        c.from('saude').select('*').order('data', { ascending: false }),
      ])
      const falha = [lanc, cli, lot, prod, prd, sal, mov, sau].find((r) => r.error)
      if (falha?.error) throw falha.error
      if (!montado.current) return
      setBase({
        lancamentos: (lanc.data ?? []) as Lancamento[],
        clientes: (cli.data ?? []) as Cliente[],
        lotes: (lot.data ?? []) as Lote[],
        producao: (prod.data ?? []) as Producao[],
        produtos: (prd.data ?? []) as EstoqueProduto[],
        saldos: (sal.data ?? []) as EstoqueSaldo[],
        movimentacoes: (mov.data ?? []) as EstoqueMov[],
        saude: (sau.data ?? []) as Saude[],
      })
    } catch (e) {
      if (montado.current) setErro(mensagemErro(e))
    } finally {
      if (montado.current) setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  const valor = useMemo<Ctx>(
    () => ({ ...base, carregando, erro, recarregar }),
    [base, carregando, erro, recarregar],
  )

  return <DadosCtx.Provider value={valor}>{children}</DadosCtx.Provider>
}

export function useDados(): Ctx {
  const c = useContext(DadosCtx)
  if (!c) throw new Error('useDados fora do ProvedorDados')
  return c
}

/* ─── Operações de gravação ────────────────────────────────────────────────
   Todas lançam erro em caso de falha; quem chama exibe a mensagem e
   MANTÉM o formulário aberto (correção do §5.8 da análise). */

export const gravar = {
  async lancamento(dados: Partial<Lancamento>, id?: number) {
    const c = sb()
    const r = id
      ? await c.from('lancamentos').update(dados).eq('id', id)
      : await c.from('lancamentos').insert(dados)
    if (r.error) throw r.error
  },
  async excluirLancamentos(ids: number[]) {
    const r = await sb().from('lancamentos').delete().in('id', ids)
    if (r.error) throw r.error
  },
  /** Baixa em lote: marca receitas como recebidas numa data. */
  async receber(ids: number[], data: string) {
    const r = await sb()
      .from('lancamentos')
      .update({ recebido: true, data_recebimento: data })
      .in('id', ids)
    if (r.error) throw r.error
  },
  async estornar(ids: number[]) {
    const r = await sb()
      .from('lancamentos')
      .update({ recebido: false, data_recebimento: null })
      .in('id', ids)
    if (r.error) throw r.error
  },

  /** §5.1: soma no dia em vez de criar um segundo registro. */
  async producao(data: string, quantidade: number, modo: 'somar' | 'substituir' = 'somar') {
    const c = sb()
    if (modo === 'substituir') {
      const r = await c.from('producao_ovos').upsert({ data, quantidade }, { onConflict: 'data' })
      if (r.error) throw r.error
      return
    }
    const atual = await c.from('producao_ovos').select('id,quantidade').eq('data', data).maybeSingle()
    if (atual.error) throw atual.error
    if (atual.data) {
      const r = await c
        .from('producao_ovos')
        .update({ quantidade: atual.data.quantidade + quantidade })
        .eq('id', atual.data.id)
      if (r.error) throw r.error
    } else {
      const r = await c.from('producao_ovos').insert({ data, quantidade })
      if (r.error) throw r.error
    }
  },
  async atualizarProducao(id: number, dados: Partial<Producao>) {
    const r = await sb().from('producao_ovos').update(dados).eq('id', id)
    if (r.error) throw r.error
  },
  async excluirProducao(id: number) {
    const r = await sb().from('producao_ovos').delete().eq('id', id)
    if (r.error) throw r.error
  },

  async cliente(dados: Partial<Cliente>, id?: number) {
    const c = sb()
    const r = id
      ? await c.from('clientes').update(dados).eq('id', id)
      : await c.from('clientes').insert(dados)
    if (r.error) throw r.error
  },
  async excluirCliente(id: number) {
    const r = await sb().from('clientes').delete().eq('id', id)
    if (r.error) throw r.error
  },

  async lote(dados: Partial<Lote>, id?: number) {
    const c = sb()
    const r = id ? await c.from('lotes').update(dados).eq('id', id) : await c.from('lotes').insert(dados)
    if (r.error) throw r.error
  },
  async excluirLote(id: number) {
    const r = await sb().from('lotes').delete().eq('id', id)
    if (r.error) throw r.error
  },

  async produto(dados: Partial<EstoqueProduto>, id?: number) {
    const c = sb()
    const r = id
      ? await c.from('estoque_produtos').update(dados).eq('id', id)
      : await c.from('estoque_produtos').insert(dados)
    if (r.error) throw r.error
  },
  async excluirProduto(id: number) {
    const r = await sb().from('estoque_produtos').delete().eq('id', id)
    if (r.error) throw r.error
  },
  async movimentacao(dados: Partial<EstoqueMov>) {
    const r = await sb().from('estoque_mov').insert(dados)
    if (r.error) throw r.error
  },
  async excluirMovimentacao(id: number) {
    const r = await sb().from('estoque_mov').delete().eq('id', id)
    if (r.error) throw r.error
  },

  async saude(dados: Partial<Saude>, id?: number) {
    const c = sb()
    const r = id ? await c.from('saude').update(dados).eq('id', id) : await c.from('saude').insert(dados)
    if (r.error) throw r.error
  },
  async excluirSaude(id: number) {
    const r = await sb().from('saude').delete().eq('id', id)
    if (r.error) throw r.error
  },
  async concluirSaude(id: number, concluida: boolean) {
    const r = await sb().from('saude').update({ concluida }).eq('id', id)
    if (r.error) throw r.error
  },
}
