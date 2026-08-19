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

/** Tamanho da página. O PostgREST corta em 1000 linhas por padrão. */
const PAGINA = 1000
/** Depois disso a rede é dada como perdida. Sem isto o carregamento podia
    ficar girando para sempre num sinal fraco, sem erro e sem saída. */
const TEMPO_LIMITE_MS = 25_000

interface ConsultaPaginavel<T> {
  range: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>
}

/**
 * Lê a tabela inteira, de mil em mil.
 *
 * Um `select('*')` simples devolvia no máximo 1000 linhas e NÃO avisava: o
 * DRE, os gráficos e o próprio backup passariam a mostrar menos do que existe
 * assim que a base crescesse, sem nenhum sinal de que algo estava faltando.
 */
async function buscarTudo<T>(consulta: ConsultaPaginavel<T>): Promise<T[]> {
  const tudo: T[] = []
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await consulta.range(de, de + PAGINA - 1)
    if (error) throw error
    const lote = data ?? []
    tudo.push(...lote)
    if (lote.length < PAGINA) return tudo
    // trava de segurança: 200 mil linhas já é muito além do uso previsto
    if (tudo.length >= PAGINA * 200) return tudo
  }
}

function comLimite<T>(p: Promise<T>, ms = TEMPO_LIMITE_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error('A conexão demorou demais. Verifique a internet e tente de novo.')),
      ms,
    )
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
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

  /* Cada chamada recebe um número. Só a MAIS RECENTE tem direito de escrever
     no estado: sem isso, uma resposta antiga que chegasse atrasada (comum em
     3G) sobrescrevia a nova e um registro recém-excluído reaparecia na tela. */
  const sequencia = useRef(0)

  const recarregar = useCallback(async () => {
    const meu = ++sequencia.current
    setErro(null)
    try {
      const c = sb()
      const [lanc, cli, lot, prod, prd, sal, mov, sau] = await comLimite(
        Promise.all([
          buscarTudo<Lancamento>(
            c.from('lancamentos').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
          ),
          buscarTudo<Cliente>(c.from('clientes').select('*').order('nome')),
          buscarTudo<Lote>(c.from('lotes').select('*').order('data_entrada', { ascending: false })),
          buscarTudo<Producao>(c.from('producao_ovos').select('*').order('data', { ascending: false })),
          buscarTudo<EstoqueProduto>(c.from('estoque_produtos').select('*').order('nome')),
          buscarTudo<EstoqueSaldo>(c.from('vw_estoque_saldo').select('*').order('nome')),
          buscarTudo<EstoqueMov>(
            c.from('estoque_mov').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
          ),
          buscarTudo<Saude>(c.from('saude').select('*').order('data', { ascending: false })),
        ]),
      )
      if (!montado.current || meu !== sequencia.current) return
      setBase({
        lancamentos: lanc,
        clientes: cli,
        lotes: lot,
        producao: prod,
        produtos: prd,
        saldos: sal,
        movimentacoes: mov,
        saude: sau,
      })
    } catch (e) {
      if (montado.current && meu === sequencia.current) setErro(mensagemErro(e))
    } finally {
      if (montado.current && meu === sequencia.current) setCarregando(false)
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
  /** Devolve o id gravado — é ele que permite oferecer "Desfazer". */
  async lancamento(dados: Partial<Lancamento>, id?: number): Promise<number | null> {
    const c = sb()
    if (id) {
      const r = await c.from('lancamentos').update(dados).eq('id', id)
      if (r.error) throw r.error
      return id
    }
    const r = await c.from('lancamentos').insert(dados).select('id').single()
    if (r.error) throw r.error
    return (r.data as { id: number } | null)?.id ?? null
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

  /**
   * §5.1: soma no dia em vez de criar um segundo registro.
   *
   * A soma acontece DENTRO do banco (função `somar_producao`). Feita aqui no
   * navegador — ler, somar em JavaScript e gravar — dois aparelhos registrando
   * o mesmo dia ao mesmo tempo liam o mesmo valor e um sobrescrevia o outro:
   * 12 + 8 terminava em 20 em vez de 40.
   *
   * Se a função ainda não existir no banco (instalação antiga que não rodou o
   * 03_melhorias.sql), cai no caminho antigo para não travar o uso.
   */
  async producao(data: string, quantidade: number, modo: 'somar' | 'substituir' = 'somar') {
    const c = sb()
    if (modo === 'substituir') {
      const r = await c.from('producao_ovos').upsert({ data, quantidade }, { onConflict: 'data' })
      if (r.error) throw r.error
      return
    }

    const rpc = await c.rpc('somar_producao', { p_data: data, p_quantidade: quantidade })
    if (!rpc.error) return

    const msg = String((rpc.error as { message?: string })?.message ?? '')
    const faltaAFuncao = /somar_producao|does not exist|schema cache|404/i.test(msg)
    if (!faltaAFuncao) throw rpc.error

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
