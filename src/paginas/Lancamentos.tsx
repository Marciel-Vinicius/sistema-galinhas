import { useEffect, useMemo, useState } from 'react'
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
  classes,
  dataBR,
  dataValida,
  dinheiro,
  hojeISO,
  paraNumero,
  quantidade as fmtQtd,
} from '../lib/formato'
import { CATEGORIA_OVOS, analiseDuzia, duziasDaVenda, janelaCusto, totais } from '../lib/calculos'
import { ItemLista, Lista, Tabela } from '../componentes/Cartoes'
import {
  AreaTexto,
  Aviso,
  BotaoFlutuante,
  Cabecalho,
  Interruptor,
  Modal,
  Selecao,
  Selo,
  Texto,
  useConfirmar,
  useToast,
  Vazio,
} from '../componentes/UI'
import { IconeFiltro, IconeLapis, IconeLixeira, IconeMais, IconeX } from '../componentes/Icones'

type Periodo = 'mes' | 'mes-anterior' | 'ano' | 'tudo' | 'custom'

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

  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [fTipo, setFTipo] = useState<'' | Tipo>('')
  const [fStatus, setFStatus] = useState<'' | 'pendente' | 'recebido'>('')
  const [busca, setBusca] = useState('')
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)

  const [editando, setEditando] = useState<Lancamento | null>(null)
  const [formAberto, setFormAberto] = useState(false)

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
      if (fStatus === 'recebido' && !l.recebido) return false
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

  function abrirNovo() {
    setEditando(null)
    setFormAberto(true)
  }
  function abrirEdicao(l: Lancamento) {
    setEditando(l)
    setFormAberto(true)
  }

  async function excluir(l: Lancamento) {
    const ok = await confirmar(
      'Excluir lançamento',
      `${l.tipo} de ${dinheiro(Number(l.valor_total))} em ${dataBR(l.data)}. Esta ação não pode ser desfeita.`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return
    try {
      await gravar.excluirLancamentos([l.id])
      await recarregar()
      toast.sucesso('Lançamento excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Lançamentos"
        subtitulo={`${filtrados.length} ${filtrados.length === 1 ? 'registro' : 'registros'} no período`}
        acao={
          <button className="btn btn-primario hidden md:inline-flex" onClick={abrirNovo}>
            <IconeMais tamanho={17} /> Novo
          </button>
        }
      />

      {/* ─── Totais do período ──────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Receita</p>
          <p className="text-base sm:text-lg font-bold text-receita tabular mt-0.5">
            {dinheiro(tt.receita)}
          </p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Despesa</p>
          <p className="text-base sm:text-lg font-bold text-despesa tabular mt-0.5">
            {dinheiro(tt.despesa)}
          </p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-mudo">Saldo</p>
          <p
            className={classes(
              'text-base sm:text-lg font-bold tabular mt-0.5',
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
                    ? 'border-receita bg-receita/15 text-receita'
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
            <button className="btn btn-primario" onClick={abrirNovo}>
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
                <ItemLista key={l.id} aoClicar={() => abrirEdicao(l)}>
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
                { chave: 'acoes', texto: '', alinhar: 'dir', largura: 90 },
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
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => abrirEdicao(l)}
                        aria-label="Editar"
                        className="grid h-8 w-8 place-items-center rounded-lg text-mudo hover:bg-elevado hover:text-ink"
                      >
                        <IconeLapis tamanho={15} />
                      </button>
                      <button
                        onClick={() => void excluir(l)}
                        aria-label="Excluir"
                        className="grid h-8 w-8 place-items-center rounded-lg text-mudo hover:bg-critico/15 hover:text-critico-ink"
                      >
                        <IconeLixeira tamanho={15} />
                      </button>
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

      <BotaoFlutuante aoClicar={abrirNovo} rotulo="Novo lançamento">
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {formAberto && (
        <FormLancamento
          inicial={editando}
          aoFechar={() => setFormAberto(false)}
          aoSalvar={async () => {
            await recarregar()
            setFormAberto(false)
            toast.sucesso(editando ? 'Lançamento atualizado.' : 'Lançamento registrado.')
          }}
          aoExcluir={
            editando
              ? async () => {
                  setFormAberto(false)
                  await excluir(editando)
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
  aoFechar,
  aoSalvar,
  aoExcluir,
}: {
  inicial: Lancamento | null
  aoFechar: () => void
  aoSalvar: () => Promise<void>
  aoExcluir?: () => Promise<void>
}) {
  const { clientes, lancamentos, producao } = useDados()

  // custo por dúzia do período produtivo — serve de referência na hora de vender
  const custoRef = useMemo(() => {
    const j = janelaCusto(lancamentos, 90)
    return analiseDuzia(lancamentos, producao, j.de, j.ate).custoPorDuzia
  }, [lancamentos, producao])
  const [r, setR] = useState<Rascunho>(() =>
    inicial
      ? {
          data: inicial.data,
          tipo: inicial.tipo,
          categoria: inicial.categoria,
          descricao: inicial.descricao ?? '',
          cliente_id: inicial.cliente_id ? String(inicial.cliente_id) : '',
          quantidade: inicial.quantidade != null ? String(inicial.quantidade) : '',
          unidade: inicial.unidade ?? 'unidade',
          valor_unitario: inicial.valor_unitario != null ? String(inicial.valor_unitario) : '',
          valor_total: String(inicial.valor_total),
          forma_pagamento: inicial.forma_pagamento ?? 'Dinheiro',
          observacoes: inicial.observacoes ?? '',
          recebido: inicial.recebido,
          data_recebimento: inicial.data_recebimento ?? hojeISO(),
        }
      : novoRascunho(),
  )
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [totalManual, setTotalManual] = useState(Boolean(inicial?.valor_total))

  const set = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) =>
    setR((old) => ({ ...old, [k]: v }))

  const categorias = r.tipo === 'Receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA
  const vendaDeOvos = r.tipo === 'Receita' && r.categoria === CATEGORIA_OVOS

  // Ao trocar o tipo, limpa categoria que não pertence à nova lista
  useEffect(() => {
    if (r.categoria && !categorias.includes(r.categoria)) set('categoria', '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.tipo])

  /* Venda de ovos é sempre lançada em dúzia — já entra assim.
     É isso que permite calcular custo e margem por dúzia sem depender do
     registro diário de postura. */
  useEffect(() => {
    if (vendaDeOvos && r.unidade !== 'dúzia' && r.unidade !== 'ovo') set('unidade', 'dúzia')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendaDeOvos])

  // Cálculo automático Qtd × Valor unitário -> Total (sem sobrescrever digitação)
  useEffect(() => {
    if (totalManual) return
    const q = paraNumero(r.quantidade)
    const vu = paraNumero(r.valor_unitario)
    if (q != null && vu != null) {
      const t = (q * vu).toFixed(2)
      setR((old) => (old.valor_total === t ? old : { ...old, valor_total: t }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.quantidade, r.valor_unitario, totalManual])

  function validar(): boolean {
    const e: Record<string, string> = {}
    if (!dataValida(r.data)) e.data = 'Informe uma data válida.'
    if (!r.categoria) e.categoria = 'Escolha uma categoria.'

    // §5.6: zero é um valor legítimo — o teste é "existe?", não "é diferente de zero?"
    const total = paraNumero(r.valor_total)
    if (total == null) e.valor_total = 'Informe o valor total, ou quantidade e valor unitário.'
    else if (total < 0) e.valor_total = 'O valor não pode ser negativo.'

    const q = paraNumero(r.quantidade)
    if (r.quantidade.trim() && q == null) e.quantidade = 'Quantidade inválida.'
    else if (q != null && q < 0) e.quantidade = 'A quantidade não pode ser negativa.'

    if (r.tipo === 'Receita' && r.recebido && !dataValida(r.data_recebimento))
      e.data_recebimento = 'Informe a data do recebimento.'

    setErros(e)
    return Object.keys(e).length === 0
  }

  async function salvar() {
    setErroGeral(null)
    if (!validar()) return // formulário continua aberto
    setSalvando(true)
    try {
      const receita = r.tipo === 'Receita'
      await gravar.lancamento(
        {
          data: r.data,
          tipo: r.tipo,
          categoria: r.categoria,
          descricao: r.descricao.trim() || null,
          cliente_id: receita && r.cliente_id ? Number(r.cliente_id) : null,
          quantidade: paraNumero(r.quantidade),
          unidade: r.quantidade.trim() ? r.unidade : null,
          valor_unitario: paraNumero(r.valor_unitario),
          valor_total: paraNumero(r.valor_total)!,
          forma_pagamento: r.forma_pagamento || null,
          observacoes: r.observacoes.trim() || null,
          // Despesa: o banco força recebido=true e data_recebimento=data.
          recebido: receita ? r.recebido : true,
          data_recebimento: receita ? (r.recebido ? r.data_recebimento : null) : r.data,
        },
        inicial?.id,
      )
      await aoSalvar()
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
      aoFechar={aoFechar}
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
            </button>
          )}
          <button type="button" className="btn btn-neutro" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primario" onClick={() => void salvar()} disabled={salvando}>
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
                      ? 'border-receita bg-receita/15 text-receita'
                      : 'border-despesa bg-despesa/15 text-despesa'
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
            onChange={(e) => set('data', e.target.value)}
            erro={erros.data}
            obrigatorio
          />
          <Selecao
            rotulo="Categoria"
            value={r.categoria}
            onChange={(e) => set('categoria', e.target.value)}
            opcoes={categorias}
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
          <Selecao
            rotulo="Cliente"
            value={r.cliente_id}
            onChange={(e) => set('cliente_id', e.target.value)}
            opcoes={clientes.map((c) => ({ valor: String(c.id), texto: c.nome }))}
            vazio="Sem cliente"
            dica="Vincular o cliente faz a venda aparecer no histórico dele."
          />
        )}

        {/* Quantidade × valor unitário */}
        <div className="rounded-xl border border-borda bg-superficie2/50 p-3 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Texto
              rotulo="Quantidade"
              inputMode="decimal"
              value={r.quantidade}
              onChange={(e) => {
                set('quantidade', e.target.value)
                setTotalManual(false)
              }}
              placeholder="2"
              erro={erros.quantidade}
            />
            <Selecao
              rotulo="Unidade"
              value={r.unidade}
              onChange={(e) => set('unidade', e.target.value)}
              opcoes={UNIDADES}
            />
            <Texto
              rotulo="Valor unit."
              inputMode="decimal"
              value={r.valor_unitario}
              onChange={(e) => {
                set('valor_unitario', e.target.value)
                setTotalManual(false)
              }}
              placeholder="8,00"
            />
          </div>

          <div>
            <label className="rotulo" htmlFor="campo-total">
              Valor total <span className="text-critico-ink">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-mudo text-sm">R$</span>
              <input
                id="campo-total"
                inputMode="decimal"
                className="campo pl-9 text-lg font-bold"
                value={r.valor_total}
                onChange={(e) => {
                  set('valor_total', e.target.value)
                  setTotalManual(true)
                }}
                placeholder="0,00"
                aria-invalid={erros.valor_total ? 'true' : undefined}
              />
            </div>
            {erros.valor_total ? (
              <p className="text-xs text-critico-ink mt-1">{erros.valor_total}</p>
            ) : (
              <p className="text-xs text-mudo mt-1">
                {totalManual
                  ? 'Valor informado direto.'
                  : 'Calculado automaticamente por quantidade × valor unitário.'}
                {totalPrevisto != null && ` = ${dinheiro(totalPrevisto)}`}
              </p>
            )}
          </div>

          {/* Venda de ovos: compara o preço desta venda com o custo apurado */}
          {vendaDeOvos && precoDaVenda != null && (
            <div
              className={classes(
                'rounded-xl border px-3 py-2.5 text-sm',
                custoRef == null
                  ? 'border-borda bg-superficie2/60 text-mudo'
                  : precoDaVenda >= custoRef
                    ? 'border-ok/40 bg-ok/10 text-ok'
                    : 'border-atencao/45 bg-atencao/10 text-atencao',
              )}
            >
              <p className="font-semibold">{dinheiro(precoDaVenda)} por dúzia</p>
              {custoRef != null && (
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
