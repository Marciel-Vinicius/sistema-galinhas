import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import {
  CATEGORIAS_DESPESA,
  CATEGORIAS_RECEITA,
  FORMAS_PAGAMENTO,
  UNIDADES,
  type Lancamento,
  type Tipo,
} from '../lib/tipos'
import {
  arredondar,
  classes,
  dataBR,
  dataNoFuturo,
  dataValida,
  dinheiro,
  hojeISO,
  paraCampo,
  paraCampoMoeda,
  paraNumero,
  quantidade as fmtQtd,
  telefoneWhatsApp,
} from '../lib/formato'
import {
  CATEGORIA_OVOS,
  analiseDuzia,
  duziasDaVenda,
  janelaCusto,
  precoPorCliente,
  reciboVenda,
  totais,
} from '../lib/calculos'
import { BotaoIcone, ItemLista, Lista, Tabela } from '../componentes/Cartoes'
import {
  AreaTexto,
  Aviso,
  BotaoFlutuante,
  Cabecalho,
  CampoNumero,
  Interruptor,
  Modal,
  Selecao,
  Selo,
  Texto,
  useConfirmar,
  useToast,
  Vazio,
  type AcaoToast,
} from '../componentes/UI'
import {
  IconeFiltro,
  IconeLapis,
  IconeLixeira,
  IconeMais,
  IconeRepetir,
  IconeX,
} from '../componentes/Icones'

type Periodo = 'mes' | 'mes-anterior' | 'ano' | 'tudo' | 'custom'

/** Estado inicial do formulário quando ele é aberto por um atalho. */
export interface PreLancamento {
  tipo?: Tipo
  categoria?: string
  cliente_id?: number | null
  quantidade?: number | null
  unidade?: string | null
  valor_unitario?: number | null
  valor_total?: number
  forma_pagamento?: string | null
  descricao?: string | null
}

interface Rascunho {
  data: string
  tipo: Tipo
  categoria: string
  descricao: string
  cliente_id: string
  quantidade: string
  unidade: string
  valor_unitario: string
  valor_total: string
  forma_pagamento: string
  observacoes: string
  recebido: boolean
  data_recebimento: string
}

const novoRascunho = (): Rascunho => ({
  data: hojeISO(),
  tipo: 'Despesa',
  categoria: '',
  descricao: '',
  cliente_id: '',
  quantidade: '',
  unidade: 'unidade',
  valor_unitario: '',
  valor_total: '',
  forma_pagamento: 'Dinheiro',
  observacoes: '',
  recebido: false,
  data_recebimento: hojeISO(),
})

export default function Lancamentos() {
  const { lancamentos, clientes, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()
  const local = useLocation()
  const navegar = useNavigate()

  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [fTipo, setFTipo] = useState<'' | Tipo>('')
  const [fStatus, setFStatus] = useState<'' | 'pendente' | 'recebido'>('')
  const [busca, setBusca] = useState('')
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)

  const [editando, setEditando] = useState<Lancamento | null>(null)
  const [preenchido, setPreenchido] = useState<PreLancamento | null>(null)
  const [formAberto, setFormAberto] = useState(false)

  /* Veio do botão "Nova venda" do painel: abre o formulário já como venda de
     ovos em dúzia, que é o lançamento mais repetido da criação. */
  useEffect(() => {
    const st = local.state as { novaVenda?: boolean } | null
    if (!st?.novaVenda) return
    setEditando(null)
    setPreenchido({ tipo: 'Receita', categoria: CATEGORIA_OVOS, unidade: 'dúzia' })
    setFormAberto(true)
    navegar(local.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local.state])

  const intervalo = useMemo(() => {
    const h = hojeISO()
    const a = Number(h.slice(0, 4))
    const m = Number(h.slice(5, 7))
    const p2 = (n: number) => String(n).padStart(2, '0')
    const fim = (aa: number, mm: number) => `${aa}-${p2(mm)}-${new Date(aa, mm, 0).getDate()}`
    switch (periodo) {
      case 'mes':
        return { de: `${a}-${p2(m)}-01`, ate: fim(a, m) }
      case 'mes-anterior': {
        const am = m === 1 ? a - 1 : a
        const mm = m === 1 ? 12 : m - 1
        return { de: `${am}-${p2(mm)}-01`, ate: fim(am, mm) }
      }
      case 'ano':
        return { de: `${a}-01-01`, ate: `${a}-12-31` }
      case 'custom':
        return { de: de || '0000-01-01', ate: ate || '9999-12-31' }
      default:
        return { de: '0000-01-01', ate: '9999-12-31' }
    }
  }, [periodo, de, ate])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return lancamentos.filter((l) => {
      if (l.data < intervalo.de || l.data > intervalo.ate) return false
      if (fTipo && l.tipo !== fTipo) return false
      if (fStatus === 'pendente' && (l.tipo !== 'Receita' || l.recebido)) return false
      // "Recebido" é sobre dinheiro que ENTROU. A despesa é sempre marcada
      // como paga pelo banco, então sem o teste de tipo ela passava por aqui
      // e o filtro devolvia todas as compras junto com as vendas.
      if (fStatus === 'recebido' && (l.tipo !== 'Receita' || !l.recebido)) return false
      if (q) {
        const alvo = `${l.categoria} ${l.descricao ?? ''} ${l.observacoes ?? ''}`.toLowerCase()
        if (!alvo.includes(q)) return false
      }
      return true
    })
  }, [lancamentos, intervalo, fTipo, fStatus, busca])

  const tt = useMemo(() => totais(filtrados), [filtrados])
  const nomeCliente = (id: number | null) =>
    id ? (clientes.find((c) => c.id === id)?.nome ?? null) : null

  const filtrosAtivos =
    (fTipo ? 1 : 0) + (fStatus ? 1 : 0) + (busca.trim() ? 1 : 0) + (periodo !== 'mes' ? 1 : 0)

  function abrirNovo(pre?: PreLancamento) {
    setEditando(null)
    setPreenchido(pre ?? null)
    setFormAberto(true)
  }
  function abrirEdicao(l: Lancamento) {
    setEditando(l)
    setPreenchido(null)
    setFormAberto(true)
  }

  /** Repete um lançamento na data de hoje: um toque em vez de doze. */
  function repetir(l: Lancamento) {
    abrirNovo({
      tipo: l.tipo,
      categoria: l.categoria,
      cliente_id: l.cliente_id,
      quantidade: l.quantidade == null ? null : Number(l.quantidade),
      unidade: l.unidade,
      valor_unitario: l.valor_unitario == null ? null : Number(l.valor_unitario),
      valor_total: Number(l.valor_total),
      forma_pagamento: l.forma_pagamento,
      descricao: l.descricao,
    })
  }

  async function excluir(l: Lancamento): Promise<boolean> {
    const ok = await confirmar(
      'Excluir lançamento',
      `${l.tipo} de ${dinheiro(Number(l.valor_total))} em ${dataBR(l.data)}. Esta ação não pode ser desfeita.`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return false
    try {
      await gravar.excluirLancamentos([l.id])
      await recarregar()
      toast.sucesso('Lançamento excluído.')
      return true
    } catch (e) {
      toast.erro(mensagemErro(e))
      return false
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Lançamentos"
        subtitulo={`${filtrados.length} ${filtrados.length === 1 ? 'registro' : 'registros'} no período`}
        acao={
          <button className="btn btn-primario hidden md:inline-flex" onClick={() => abrirNovo()}>
            <IconeMais tamanho={17} /> Novo
          </button>
        }
      />

      {/* ─── Totais do período ──────────────────────────────────────────
          O tamanho encolhe no celular e nada quebra linha: em 360 px
          "−R$ 1.234,56" partia depois do "R$". */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Receita</p>
          <p className="text-[0.9375rem] sm:text-lg font-bold text-receita tabular mt-0.5 whitespace-nowrap">
            {dinheiro(tt.receita)}
          </p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Despesa</p>
          <p className="text-[0.9375rem] sm:text-lg font-bold text-despesa tabular mt-0.5 whitespace-nowrap">
            {dinheiro(tt.despesa)}
          </p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Saldo</p>
          <p
            className={classes(
              'text-[0.9375rem] sm:text-lg font-bold tabular mt-0.5 whitespace-nowrap',
              tt.saldo >= 0 ? 'text-receita' : 'text-despesa',
            )}
          >
            {dinheiro(tt.saldo)}
          </p>
        </div>
      </div>

      {/* ─── Filtros ────────────────────────────────────────────────── */}
      <div className="cartao p-3 mb-3 space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['mes', 'Este mês'],
                ['mes-anterior', 'Mês passado'],
                ['ano', 'Este ano'],
                ['tudo', 'Tudo'],
                ['custom', 'Escolher'],
              ] as [Periodo, string][]
            ).map(([id, txt]) => (
              <button
                key={id}
                onClick={() => setPeriodo(id)}
                className={classes(
                  'whitespace-nowrap rounded-lg px-3 min-h-9 text-xs font-medium border transition-colors',
                  periodo === id
                    ? 'border-receita bg-receita/15 text-receita-ink'
                    : 'border-borda bg-superficie2 text-ink2',
                )}
              >
                {txt}
              </button>
            ))}
          </div>
          <button
            onClick={() => setFiltrosAbertos((v) => !v)}
            aria-expanded={filtrosAbertos}
            className={classes(
              'relative grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
              filtrosAtivos > 1 || filtrosAbertos
                ? 'border-receita text-receita'
                : 'border-borda text-mudo',
            )}
            aria-label="Mais filtros"
          >
            <IconeFiltro tamanho={16} />
          </button>
        </div>

        {periodo === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <Texto rotulo="De" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
            <Texto rotulo="Até" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
        )}

        {filtrosAbertos && (
          <div className="grid gap-2 sm:grid-cols-3 pt-1 border-t border-borda">
            <Selecao
              rotulo="Tipo"
              value={fTipo}
              onChange={(e) => setFTipo(e.target.value as '' | Tipo)}
              opcoes={['Receita', 'Despesa']}
              vazio="Todos"
            />
            <Selecao
              rotulo="Recebimento"
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value as '' | 'pendente' | 'recebido')}
              opcoes={[
                { valor: 'pendente', texto: 'A receber' },
                { valor: 'recebido', texto: 'Recebido / pago' },
              ]}
              vazio="Todos"
            />
            <Texto
              rotulo="Buscar"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="categoria, descrição…"
            />
          </div>
        )}
      </div>

      {/* ─── Lista ──────────────────────────────────────────────────── */}
      {filtrados.length === 0 ? (
        <Vazio
          titulo="Nenhum lançamento no período"
          descricao="Ajuste os filtros acima ou registre um novo lançamento."
          acao={
            <button className="btn btn-primario" onClick={() => abrirNovo()}>
              <IconeMais tamanho={17} /> Novo lançamento
            </button>
          }
        />
      ) : (
        <>
          {/* celular */}
          <div className="md:hidden">
            <Lista>
              {filtrados.map((l) => (
                <ItemLista
                  key={l.id}
                  aoClicar={() => abrirEdicao(l)}
                  rotulo={`Editar ${l.descricao || l.categoria}`}
                  acoes={
                    <BotaoIcone rotulo="Repetir hoje" aoClicar={() => repetir(l)}>
                      <IconeRepetir tamanho={17} />
                    </BotaoIcone>
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">
                        {l.descricao || l.categoria}
                      </p>
                      <p className="text-xs text-mudo mt-0.5 truncate">
                        {dataBR(l.data)}
                        {/* só repete a categoria se o título for a descrição */}
                        {l.descricao ? ` · ${l.categoria}` : ''}
                        {nomeCliente(l.cliente_id) ? ` · ${nomeCliente(l.cliente_id)}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={classes(
                          'font-bold tabular',
                          l.tipo === 'Receita' ? 'text-receita' : 'text-despesa',
                        )}
                      >
                        {l.tipo === 'Receita' ? '+' : '−'} {dinheiro(Number(l.valor_total))}
                      </p>
                      {l.quantidade ? (
                        <p className="text-xs text-mudo mt-0.5">
                          {fmtQtd(Number(l.quantidade))} {l.unidade ?? ''}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {l.tipo === 'Receita' ? (
                      l.recebido ? (
                        <Selo tom="ok">Recebido {dataBR(l.data_recebimento, '')}</Selo>
                      ) : (
                        <Selo tom="atencao">A receber</Selo>
                      )
                    ) : (
                      <Selo tom="neutro">Pago</Selo>
                    )}
                    {l.forma_pagamento && (
                      <span className="text-xs text-mudo">{l.forma_pagamento}</span>
                    )}
                  </div>
                </ItemLista>
              ))}
            </Lista>
          </div>

          {/* desktop */}
          <div className="hidden md:block">
            <Tabela
              larguraMinima={860}
              colunas={[
                { chave: 'data', texto: 'Data', largura: 96 },
                { chave: 'cat', texto: 'Categoria' },
                { chave: 'desc', texto: 'Descrição' },
                { chave: 'qtd', texto: 'Qtd', alinhar: 'dir', largura: 90 },
                { chave: 'valor', texto: 'Valor', alinhar: 'dir', largura: 120 },
                { chave: 'sts', texto: 'Situação', alinhar: 'centro', largura: 150 },
                { chave: 'acoes', texto: '', alinhar: 'dir', largura: 130 },
              ]}
            >
              {filtrados.map((l) => (
                <tr key={l.id} className="hover:bg-superficie2/60">
                  <td className="px-3 py-2 tabular text-ink2 whitespace-nowrap">
                    {dataBR(l.data)}
                  </td>
                  <td className="px-3 py-2 text-ink2">{l.categoria}</td>
                  <td className="px-3 py-2 text-ink2">
                    {l.descricao || '—'}
                    {nomeCliente(l.cliente_id) && (
                      <span className="text-mudo"> · {nomeCliente(l.cliente_id)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular text-mudo whitespace-nowrap">
                    {l.quantidade ? `${fmtQtd(Number(l.quantidade))} ${l.unidade ?? ''}` : '—'}
                  </td>
                  <td
                    className={classes(
                      'px-3 py-2 text-right font-semibold tabular whitespace-nowrap',
                      l.tipo === 'Receita' ? 'text-receita' : 'text-despesa',
                    )}
                  >
                    {l.tipo === 'Receita' ? '+' : '−'} {dinheiro(Number(l.valor_total))}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {l.tipo === 'Receita' ? (
                      l.recebido ? (
                        <Selo tom="ok">Recebido {dataBR(l.data_recebimento, '')}</Selo>
                      ) : (
                        <Selo tom="atencao">A receber</Selo>
                      )
                    ) : (
                      <Selo tom="neutro">Pago</Selo>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-0.5">
                      <BotaoIcone rotulo="Repetir hoje" aoClicar={() => repetir(l)}>
                        <IconeRepetir tamanho={15} />
                      </BotaoIcone>
                      <BotaoIcone rotulo="Editar" aoClicar={() => abrirEdicao(l)}>
                        <IconeLapis tamanho={15} />
                      </BotaoIcone>
                      <BotaoIcone rotulo="Excluir" tom="perigo" aoClicar={() => void excluir(l)}>
                        <IconeLixeira tamanho={15} />
                      </BotaoIcone>
                    </div>
                  </td>
                </tr>
              ))}
              <tr className="bg-superficie2 font-semibold">
                <td className="px-3 py-2.5 text-ink" colSpan={4}>
                  Total de {filtrados.length}{' '}
                  {filtrados.length === 1 ? 'lançamento' : 'lançamentos'}
                </td>
                <td
                  className={classes(
                    'px-3 py-2.5 text-right tabular',
                    tt.saldo >= 0 ? 'text-receita' : 'text-despesa',
                  )}
                >
                  {dinheiro(tt.saldo)}
                </td>
                <td colSpan={2} />
              </tr>
            </Tabela>
          </div>
        </>
      )}

      <BotaoFlutuante aoClicar={() => abrirNovo()} rotulo="Novo lançamento">
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {formAberto && (
        <FormLancamento
          inicial={editando}
          pre={preenchido}
          confirmar={confirmar}
          aoFechar={() => setFormAberto(false)}
          aoSalvar={async (salvo) => {
            await recarregar()
            setFormAberto(false)
            toast.sucesso(editando ? 'Lançamento atualizado.' : 'Lançamento registrado.', salvo)
          }}
          aoExcluir={
            editando
              ? async () => {
                  // pergunta ANTES de fechar: cancelar já fechou o formulário
                  // e jogava fora o que estava digitado.
                  const ok = await excluir(editando)
                  if (ok) setFormAberto(false)
                }
              : undefined
          }
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

/* ═══════════════════════════════════════════════════════════════════════
   Formulário
   - Despesa NÃO tem controle de recebimento: é paga na data do lançamento.
   - Receita tem o controle, porque costuma ser recebida depois.
   - Em caso de erro o formulário PERMANECE ABERTO (§5.8 da análise).
   ═══════════════════════════════════════════════════════════════════════ */

function FormLancamento({
  inicial,
  pre,
  confirmar,
  aoFechar,
  aoSalvar,
  aoExcluir,
}: {
  inicial: Lancamento | null
  pre?: PreLancamento | null
  confirmar: (
    titulo: string,
    texto: string,
    opcoes?: { rotuloOk?: string; perigo?: boolean },
  ) => Promise<boolean>
  aoFechar: () => void
  aoSalvar: (acao?: AcaoToast) => Promise<void>
  aoExcluir?: () => Promise<void>
}) {
  const { clientes, lancamentos, producao } = useDados()

  // custo por dúzia do período produtivo — serve de referência na hora de vender
  const custoRef = useMemo(() => {
    const j = janelaCusto(lancamentos, 90)
    const a = analiseDuzia(lancamentos, producao, j.de, j.ate)
    return a.confiavel ? a.custoPorDuzia : null
  }, [lancamentos, producao])

  // último preço praticado com cada cliente
  const precos = useMemo(() => precoPorCliente(lancamentos), [lancamentos])

  const [r, setR] = useState<Rascunho>(() => {
    if (inicial) {
      return {
        data: inicial.data,
        tipo: inicial.tipo,
        categoria: inicial.categoria,
        descricao: inicial.descricao ?? '',
        cliente_id: inicial.cliente_id ? String(inicial.cliente_id) : '',
        // ATENÇÃO: `paraCampo`, nunca `String(n)`. Com String(8.5) o campo
        // recebia "8.5" e, ao salvar de novo, virava 85 — o valor era
        // multiplicado por 10 a cada edição.
        quantidade: paraCampo(inicial.quantidade),
        unidade: inicial.unidade ?? 'unidade',
        valor_unitario: paraCampoMoeda(inicial.valor_unitario),
        valor_total: paraCampoMoeda(inicial.valor_total),
        forma_pagamento: inicial.forma_pagamento ?? 'Dinheiro',
        observacoes: inicial.observacoes ?? '',
        recebido: inicial.recebido,
        data_recebimento: inicial.data_recebimento ?? hojeISO(),
      }
    }
    const base = novoRascunho()
    if (!pre) return base
    return {
      ...base,
      tipo: pre.tipo ?? base.tipo,
      categoria: pre.categoria ?? base.categoria,
      descricao: pre.descricao ?? base.descricao,
      cliente_id: pre.cliente_id ? String(pre.cliente_id) : base.cliente_id,
      quantidade: pre.quantidade != null ? paraCampo(pre.quantidade) : base.quantidade,
      unidade: pre.unidade ?? base.unidade,
      valor_unitario:
        pre.valor_unitario != null ? paraCampoMoeda(pre.valor_unitario) : base.valor_unitario,
      valor_total: pre.valor_total != null ? paraCampoMoeda(pre.valor_total) : base.valor_total,
      forma_pagamento: pre.forma_pagamento ?? base.forma_pagamento,
    }
  })

  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [tocado, setTocado] = useState(false)
  // §5.6: zero é um total legítimo. `Boolean(0)` é falso, então um lançamento
  // de R$ 0,00 aberto para edição era recalculado e sobrescrito sozinho.
  const [totalManual, setTotalManual] = useState(inicial != null || pre?.valor_total != null)
  // a unidade só é ajustada automaticamente enquanto o usuário não escolher
  const [unidadeManual, setUnidadeManual] = useState(
    inicial != null || pre?.unidade != null,
  )

  const set = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => {
    setTocado(true)
    setR((old) => ({ ...old, [k]: v }))
  }

  const categorias = r.tipo === 'Receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA
  const vendaDeOvos = r.tipo === 'Receita' && r.categoria === CATEGORIA_OVOS

  /* Categoria que veio do banco e não está na lista fixa: em vez de apagar o
     campo (o usuário perdia a informação e tinha que adivinhar), a própria
     categoria entra como opção. */
  const opcoesCategoria = useMemo(() => {
    const l = [...categorias]
    if (r.categoria && !l.includes(r.categoria)) l.push(r.categoria)
    return l
  }, [categorias, r.categoria])

  // Ao trocar o tipo, limpa categoria que não pertence à nova lista
  const tipoAnterior = useRef(r.tipo)
  useEffect(() => {
    if (tipoAnterior.current === r.tipo) return
    tipoAnterior.current = r.tipo
    if (r.categoria && !categorias.includes(r.categoria)) {
      setR((old) => ({ ...old, categoria: '' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.tipo])

  /* Venda de ovos é lançada em dúzia — já entra assim. É isso que permite
     calcular custo e margem por dúzia sem depender do registro de postura.
     Mas se o usuário TROCOU a unidade de propósito (vendeu 3 kg), o sistema
     não pode desfazer a escolha por baixo: antes ele fazia isso em silêncio
     e 3 kg viravam 3 dúzias no cálculo. */
  useEffect(() => {
    if (vendaDeOvos && !unidadeManual && r.unidade !== 'dúzia' && r.unidade !== 'ovo') {
      setR((old) => ({ ...old, unidade: 'dúzia' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendaDeOvos, unidadeManual])

  /* Cálculo automático Qtd × Valor unitário -> Total.
     `ultimoAuto` guarda o último texto que o próprio cálculo escreveu. O
     cálculo só mexe no campo enquanto o que está lá foi ele que colocou —
     assim ele nunca apaga nem sobrescreve um total escrito à mão, e ao mesmo
     tempo não deixa um total velho parado quando a quantidade é apagada. */
  const ultimoAuto = useRef<string>('')

  useEffect(() => {
    if (totalManual) return
    const q = paraNumero(r.quantidade)
    const vu = paraNumero(r.valor_unitario)
    // texto no padrão brasileiro: "16,00". Antes era `toFixed(2)` = "16.00",
    // e o leitor de número entendia o ponto como separador de milhar — era
    // exatamente aqui que R$ 8,00 virava R$ 800,00.
    const alvo = q != null && vu != null ? paraCampoMoeda(arredondar(q * vu)) : ''
    setR((old) => {
      if (old.valor_total === alvo) return old
      if (old.valor_total !== '' && old.valor_total !== ultimoAuto.current) return old
      ultimoAuto.current = alvo
      return { ...old, valor_total: alvo }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.quantidade, r.valor_unitario, totalManual])

  /* Quando o total foi escrito à mão e não bate mais com quantidade × valor
     unitário, oferecemos o recálculo em vez de fazer por conta própria. */
  const totalCalculado = (() => {
    const q = paraNumero(r.quantidade)
    const vu = paraNumero(r.valor_unitario)
    if (q == null || vu == null) return null
    return arredondar(q * vu)
  })()
  const totalDivergente =
    totalCalculado != null &&
    r.valor_total.trim() !== '' &&
    paraNumero(r.valor_total) !== totalCalculado

  /* Preço que este cliente pagou da última vez. */
  const precoCliente = r.cliente_id ? precos.get(Number(r.cliente_id)) : undefined

  function usarPrecoDoCliente() {
    if (!precoCliente) return
    setTocado(true)
    ultimoAuto.current = r.valor_total
    setTotalManual(false)
    setR((old) => ({
      ...old,
      valor_unitario: paraCampoMoeda(precoCliente.precoPorDuzia),
      unidade: 'dúzia',
      quantidade: old.quantidade.trim() === '' ? paraCampo(precoCliente.duzias) : old.quantidade,
    }))
  }

  function validar(): boolean {
    const e: Record<string, string> = {}
    if (!dataValida(r.data)) e.data = 'Informe uma data válida.'
    else if (dataNoFuturo(r.data)) e.data = 'A data não pode ser no futuro.'
    if (!r.categoria) e.categoria = 'Escolha uma categoria.'

    // §5.6: zero é um valor legítimo — o teste é "existe?", não "é diferente de zero?"
    const total = paraNumero(r.valor_total)
    if (r.valor_total.trim() === '')
      e.valor_total = 'Informe o valor total, ou quantidade e valor unitário.'
    else if (total == null) e.valor_total = 'Valor inválido. Use vírgula: 8,50'
    else if (total < 0) e.valor_total = 'O valor não pode ser negativo.'

    const q = paraNumero(r.quantidade)
    if (r.quantidade.trim() && q == null) e.quantidade = 'Quantidade inválida.'
    else if (q != null && q < 0) e.quantidade = 'A quantidade não pode ser negativa.'

    // faltava validar: o banco recusava e o erro aparecia em inglês
    const vu = paraNumero(r.valor_unitario)
    if (r.valor_unitario.trim() && vu == null) e.valor_unitario = 'Valor inválido.'
    else if (vu != null && vu < 0) e.valor_unitario = 'O valor não pode ser negativo.'

    if (r.tipo === 'Receita' && r.recebido) {
      if (!dataValida(r.data_recebimento)) e.data_recebimento = 'Informe a data do recebimento.'
      else if (dataNoFuturo(r.data_recebimento))
        e.data_recebimento = 'A data não pode ser no futuro.'
      else if (dataValida(r.data) && r.data_recebimento < r.data)
        e.data_recebimento = 'O recebimento não pode ser antes da venda.'
    }

    setErros(e)
    return Object.keys(e).length === 0
  }

  async function fecharComGuarda() {
    if (!tocado || salvando) {
      aoFechar()
      return
    }
    const ok = await confirmar(
      'Descartar o que você digitou?',
      'O lançamento não foi salvo. Se fechar agora, os dados preenchidos são perdidos.',
      { rotuloOk: 'Descartar', perigo: true },
    )
    if (ok) aoFechar()
  }

  async function salvar() {
    if (salvando) return
    setErroGeral(null)
    if (!validar()) return // formulário continua aberto
    setSalvando(true)
    try {
      const receita = r.tipo === 'Receita'
      const qtd = paraNumero(r.quantidade)
      const total = arredondar(paraNumero(r.valor_total)!)
      const dados = {
        data: r.data,
        tipo: r.tipo,
        categoria: r.categoria,
        descricao: r.descricao.trim() || null,
        cliente_id: receita && r.cliente_id ? Number(r.cliente_id) : null,
        quantidade: qtd,
        unidade: qtd != null ? r.unidade : null,
        valor_unitario: paraNumero(r.valor_unitario),
        valor_total: total,
        forma_pagamento: r.forma_pagamento || null,
        observacoes: r.observacoes.trim() || null,
        // Despesa: o banco força recebido=true e data_recebimento=data.
        recebido: receita ? r.recebido : true,
        data_recebimento: receita ? (r.recebido ? r.data_recebimento : null) : r.data,
      }
      await gravar.lancamento(dados, inicial?.id)

      // Recibo no WhatsApp: só quando é venda e o cliente tem telefone.
      const cli = dados.cliente_id ? (clientes.find((c) => c.id === dados.cliente_id) ?? null) : null
      const fone = telefoneWhatsApp(cli?.telefone)
      const acao: AcaoToast | undefined =
        receita && cli && fone
          ? {
              rotulo: 'WhatsApp',
              aoClicar: () => {
                const texto = reciboVenda({ ...(dados as Lancamento), id: inicial?.id ?? 0 }, cli)
                window.open(
                  `https://wa.me/${fone}?text=${encodeURIComponent(texto)}`,
                  '_blank',
                  'noopener,noreferrer',
                )
              },
            }
          : undefined

      await aoSalvar(acao)
    } catch (e) {
      setErroGeral(mensagemErro(e)) // continua aberto, nada é perdido
    } finally {
      setSalvando(false)
    }
  }

  const totalPrevisto = paraNumero(r.valor_total)

  // preço por dúzia desta venda, para comparar com o custo
  const precoDaVenda = (() => {
    if (!vendaDeOvos || totalPrevisto == null) return null
    const dz = duziasDaVenda({
      tipo: 'Receita',
      categoria: CATEGORIA_OVOS,
      quantidade: paraNumero(r.quantidade),
      unidade: r.unidade,
    } as Lancamento)
    return dz && dz > 0 ? totalPrevisto / dz : null
  })()

  return (
    <Modal
      aberto
      aoFechar={() => void fecharComGuarda()}
      titulo={inicial ? 'Editar lançamento' : 'Novo lançamento'}
      rodape={
        <>
          {aoExcluir && (
            <button
              type="button"
              className="btn btn-perigo mr-auto"
              onClick={() => void aoExcluir()}
              disabled={salvando}
            >
              <IconeLixeira tamanho={16} />
              <span className="hidden sm:inline">Excluir</span>
              <span className="sr-only sm:hidden">Excluir</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-neutro"
            onClick={() => void fecharComGuarda()}
            disabled={salvando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primario"
            onClick={() => void salvar()}
            disabled={salvando}
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {erroGeral && <Aviso tom="erro">{erroGeral}</Aviso>}

        {/* Tipo: decide todo o resto do formulário */}
        <div>
          <span className="rotulo">Tipo</span>
          <div className="grid grid-cols-2 gap-2">
            {(['Receita', 'Despesa'] as Tipo[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set('tipo', t)}
                aria-pressed={r.tipo === t}
                className={classes(
                  'rounded-xl border-2 px-3 py-3 text-sm font-semibold transition-colors',
                  r.tipo === t
                    ? t === 'Receita'
                      ? 'border-receita bg-receita/15 text-receita-ink'
                      : 'border-despesa bg-despesa/15 text-despesa-ink'
                    : 'border-borda bg-superficie2 text-mudo',
                )}
              >
                {t === 'Receita' ? 'Entrou (Receita)' : 'Saiu (Despesa)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Texto
            rotulo={r.tipo === 'Receita' ? 'Data da venda' : 'Data da compra'}
            type="date"
            value={r.data}
            max={hojeISO()}
            onChange={(e) => set('data', e.target.value)}
            erro={erros.data}
            obrigatorio
          />
          <Selecao
            rotulo="Categoria"
            value={r.categoria}
            onChange={(e) => set('categoria', e.target.value)}
            opcoes={opcoesCategoria}
            vazio="Escolha…"
            erro={erros.categoria}
            obrigatorio
          />
        </div>

        <Texto
          rotulo="Descrição"
          value={r.descricao}
          onChange={(e) => set('descricao', e.target.value)}
          placeholder={r.tipo === 'Receita' ? 'Ex.: venda para o vizinho' : 'Ex.: milho 50kg'}
        />

        {r.tipo === 'Receita' && clientes.length > 0 && (
          <div className="space-y-2">
            <Selecao
              rotulo="Cliente"
              value={r.cliente_id}
              onChange={(e) => set('cliente_id', e.target.value)}
              opcoes={clientes.map((c) => ({ valor: String(c.id), texto: c.nome }))}
              vazio="Sem cliente"
              dica="Vincular o cliente faz a venda aparecer no histórico dele."
            />
            {precoCliente && (
              <button
                type="button"
                onClick={usarPrecoDoCliente}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-receita/40 bg-receita/10 px-3.5 py-2.5 text-left min-h-11"
              >
                <span className="min-w-0 text-xs text-ink2">
                  Última venda em {dataBR(precoCliente.data)}:{' '}
                  <strong className="text-receita">
                    {dinheiro(precoCliente.precoPorDuzia)} a dúzia
                  </strong>
                </span>
                <span className="shrink-0 text-xs font-semibold text-receita">Usar</span>
              </button>
            )}
          </div>
        )}

        {/* Quantidade × valor unitário */}
        <div className="rounded-xl border border-borda bg-superficie2/50 p-3 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <CampoNumero
              rotulo="Quantidade"
              valor={r.quantidade}
              aoMudar={(v, digitado) => {
                set('quantidade', v)
                if (digitado) setTotalManual(false)
              }}
              placeholder="2"
              semPrevia
              erro={erros.quantidade}
            />
            <Selecao
              rotulo="Unidade"
              value={r.unidade}
              onChange={(e) => {
                setUnidadeManual(true)
                set('unidade', e.target.value)
              }}
              opcoes={UNIDADES}
            />
            <CampoNumero
              rotulo="Valor unit."
              valor={r.valor_unitario}
              aoMudar={(v, digitado) => {
                set('valor_unitario', v)
                if (digitado) setTotalManual(false)
              }}
              placeholder="8,00"
              moeda
              semPrevia
              erro={erros.valor_unitario}
            />
          </div>

          <CampoNumero
            rotulo="Valor total"
            valor={r.valor_total}
            aoMudar={(v, digitado) => {
              set('valor_total', v)
              if (digitado) setTotalManual(true)
            }}
            placeholder="0,00"
            prefixo="R$"
            moeda
            destaque
            obrigatorio
            erro={erros.valor_total}
            dica={
              totalManual
                ? 'Valor informado direto.'
                : 'Calculado por quantidade × valor unitário.'
            }
          />

          {totalDivergente && (
            <button
              type="button"
              onClick={() => {
                const t = paraCampoMoeda(totalCalculado!)
                ultimoAuto.current = t
                setTotalManual(false)
                set('valor_total', t)
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-borda bg-superficie2 px-3.5 py-2.5 text-left min-h-11"
            >
              <span className="min-w-0 text-xs text-mudo">
                Quantidade × valor unitário dá{' '}
                <strong className="text-ink2">{dinheiro(totalCalculado!)}</strong>
              </span>
              <span className="shrink-0 text-xs font-semibold text-receita-ink">Usar</span>
            </button>
          )}

          {/* Venda de ovos: compara o preço desta venda com o custo apurado */}
          {vendaDeOvos && precoDaVenda != null && (
            <div
              className={classes(
                'rounded-xl border px-3 py-2.5 text-sm',
                custoRef == null
                  ? 'border-borda bg-superficie2/60 text-mudo'
                  : precoDaVenda >= custoRef
                    ? 'border-ok/40 bg-ok/10 text-ok-ink'
                    : 'border-atencao/45 bg-atencao/10 text-atencao-ink',
              )}
            >
              <p className="font-semibold">{dinheiro(precoDaVenda)} por dúzia</p>
              {custoRef != null ? (
                <p className="mt-0.5 text-xs opacity-90">
                  {precoDaVenda >= custoRef ? (
                    <>
                      Acima do seu custo de {dinheiro(custoRef)} — margem de{' '}
                      {dinheiro(precoDaVenda - custoRef)} a dúzia.
                    </>
                  ) : (
                    <>
                      Abaixo do seu custo de {dinheiro(custoRef)} — prejuízo de{' '}
                      {dinheiro(custoRef - precoDaVenda)} a dúzia.
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-0.5 text-xs opacity-90">
                  Ainda não há vendas suficientes no período para calcular o custo da dúzia.
                </p>
              )}
            </div>
          )}
        </div>

        <Selecao
          rotulo="Forma de pagamento"
          value={r.forma_pagamento}
          onChange={(e) => set('forma_pagamento', e.target.value)}
          opcoes={FORMAS_PAGAMENTO}
          vazio="Não informar"
        />

        {/* ─── Recebimento: SÓ para receita ─────────────────────────── */}
        {r.tipo === 'Receita' ? (
          <div className="space-y-3">
            <Interruptor
              rotulo="Já recebi este valor"
              descricao={
                r.recebido
                  ? 'O dinheiro já entrou.'
                  : 'Fica em "A Receber" até você dar baixa — normalmente no fim do mês.'
              }
              ligado={r.recebido}
              aoMudar={(v) => set('recebido', v)}
            />
            {r.recebido && (
              <Texto
                rotulo="Data do recebimento"
                type="date"
                value={r.data_recebimento}
                max={hojeISO()}
                onChange={(e) => set('data_recebimento', e.target.value)}
                erro={erros.data_recebimento}
              />
            )}
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl border border-borda bg-superficie2/50 px-3.5 py-2.5 text-sm text-mudo">
            <IconeX tamanho={16} className="mt-0.5 shrink-0 opacity-60" />
            <p>
              Despesa não tem baixa: entra como <strong className="text-ink2">paga</strong> em{' '}
              {dataBR(r.data)}.
            </p>
          </div>
        )}

        <AreaTexto
          rotulo="Observações"
          value={r.observacoes}
          onChange={(e) => set('observacoes', e.target.value)}
          placeholder="Opcional"
        />
      </div>
    </Modal>
  )
}
