import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import { aReceber, totais } from '../lib/calculos'
import { classes, dataBR, dinheiro, hojeISO, dataValida } from '../lib/formato'
import { MESES_LONGO, type Lancamento } from '../lib/tipos'
import { Cabecalho, Modal, Selo, Texto, useToast, Vazio, Aviso } from '../componentes/UI'
import { ItemLista, Lista } from '../componentes/Cartoes'
import { IconeCheck, IconeRelogio } from '../componentes/Icones'

/**
 * Tela desenhada para o fluxo real: as vendas vão se acumulando durante o mês
 * e o dinheiro entra de uma vez no fim. Aqui dá para marcar tudo de um mês
 * como recebido numa única ação.
 * Despesa nunca aparece aqui — ela já nasce paga.
 */
export default function AReceber() {
  const { lancamentos, clientes, recarregar } = useDados()
  const toast = useToast()

  const pendentes = useMemo(() => aReceber(lancamentos), [lancamentos])
  const [selecao, setSelecao] = useState<Set<number>>(new Set())
  const [dlgAberto, setDlgAberto] = useState(false)
  const [dataRec, setDataRec] = useState(hojeISO())
  const [erroData, setErroData] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const grupos = useMemo(() => {
    const m = new Map<string, Lancamento[]>()
    for (const l of pendentes) {
      const k = l.data.slice(0, 7)
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(l)
    }
    return [...m.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([chave, itens]) => ({
        chave,
        titulo: `${MESES_LONGO[Number(chave.slice(5, 7)) - 1]} de ${chave.slice(0, 4)}`,
        itens: itens.sort((a, b) => a.data.localeCompare(b.data)),
        total: itens.reduce((s, l) => s + Number(l.valor_total), 0),
      }))
  }, [pendentes])

  const totalGeral = totais(pendentes).receita
  const selecionados = pendentes.filter((l) => selecao.has(l.id))
  const totalSelecionado = selecionados.reduce((s, l) => s + Number(l.valor_total), 0)

  const alternar = (id: number) =>
    setSelecao((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const alternarGrupo = (itens: Lancamento[]) =>
    setSelecao((s) => {
      const n = new Set(s)
      const todos = itens.every((l) => n.has(l.id))
      for (const l of itens) (todos ? n.delete(l.id) : n.add(l.id))
      return n
    })

  const nomeCliente = (id: number | null) =>
    id ? (clientes.find((c) => c.id === id)?.nome ?? null) : null

  async function confirmarRecebimento() {
    if (!dataValida(dataRec)) {
      setErroData('Informe uma data válida.')
      return
    }
    setSalvando(true)
    try {
      const ids = [...selecao]
      await gravar.receber(ids, dataRec)
      await recarregar()
      const n = ids.length
      setSelecao(new Set())
      setDlgAberto(false)
      // A baixa em lote some com as vendas da tela e desfazer na mão exigia
      // achar cada uma em Lançamentos. O estorno já existia no código e nunca
      // tinha sido ligado a nenhum botão.
      toast.sucesso(
        `${n} ${n === 1 ? 'recebimento registrado' : 'recebimentos registrados'} em ${dataBR(dataRec)}.`,
        {
          rotulo: 'Desfazer',
          aoClicar: async () => {
            try {
              await gravar.estornar(ids)
              await recarregar()
            } catch (err) {
              toast.erro(mensagemErro(err))
            }
          },
        },
      )
    } catch (e) {
      setErroData(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  if (pendentes.length === 0) {
    return (
      <>
        <Cabecalho titulo="A Receber" />
        <Vazio
          titulo="Tudo recebido"
          descricao="Nenhuma venda esperando pagamento. Quando você registrar uma receita sem marcar “já recebi”, ela aparece aqui."
        />
        {toast.elemento}
      </>
    )
  }

  return (
    <>
      <Cabecalho
        titulo="A Receber"
        subtitulo={`${pendentes.length} ${pendentes.length === 1 ? 'venda aguardando' : 'vendas aguardando'} pagamento`}
      />

      <div className="cartao p-4 mb-4 flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-atencao/15 text-atencao-ink">
          <IconeRelogio tamanho={22} />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-mudo">Total a receber</p>
          <p className="text-2xl font-bold text-atencao tabular leading-tight">
            {dinheiro(totalGeral)}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {grupos.map((g) => {
          const todosMarcados = g.itens.every((l) => selecao.has(l.id))
          return (
            <section key={g.chave}>
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <h2 className="font-semibold text-ink truncate">{g.titulo}</h2>
                  <p className="text-xs text-mudo">
                    {g.itens.length} {g.itens.length === 1 ? 'venda' : 'vendas'} ·{' '}
                    {dinheiro(g.total)}
                  </p>
                </div>
                <button
                  onClick={() => alternarGrupo(g.itens)}
                  className="btn btn-neutro px-3 text-xs shrink-0"
                >
                  {todosMarcados ? 'Desmarcar' : 'Marcar mês'}
                </button>
              </div>

              <Lista>
                {g.itens.map((l) => {
                  const marcado = selecao.has(l.id)
                  return (
                    <ItemLista
                      key={l.id}
                      aoClicar={() => alternar(l.id)}
                      selecionado={marcado}
                      selecionavel
                      rotulo={`${l.descricao || l.categoria}, ${dataBR(l.data)}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={classes(
                            'grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition-colors',
                            marcado
                              ? 'border-receita bg-receita text-[#04121f]'
                              : 'border-borda-forte',
                          )}
                          aria-hidden="true"
                        >
                          {marcado && <IconeCheck tamanho={14} />}
                        </span>
                        <div className="min-w-0 grow">
                          <p className="font-medium text-ink truncate">
                            {l.descricao || l.categoria}
                          </p>
                          <p className="text-xs text-mudo mt-0.5 truncate">
                            {dataBR(l.data)}
                            {nomeCliente(l.cliente_id) ? ` · ${nomeCliente(l.cliente_id)}` : ''}
                          </p>
                        </div>
                        <p className="font-bold text-ink tabular shrink-0">
                          {dinheiro(Number(l.valor_total))}
                        </p>
                      </div>
                    </ItemLista>
                  )
                })}
              </Lista>
            </section>
          )
        })}
      </div>

      {/* Barra de ação — aparece quando há seleção */}
      {selecao.size > 0 && (
        <div
          className="fixed inset-x-0 z-40 px-3 md:pl-60"
          style={{ bottom: 'calc(var(--nav-h) + var(--safe-b) + 0.5rem)' }}
        >
          <div className="mx-auto max-w-3xl flex items-center gap-3 rounded-xl border border-receita/50 bg-superficie px-3.5 py-2.5 shadow-2xl">
            <div className="min-w-0 grow">
              <p className="text-xs text-mudo">
                {selecao.size} {selecao.size === 1 ? 'selecionada' : 'selecionadas'}
              </p>
              <p className="font-bold text-ink tabular leading-tight">
                {dinheiro(totalSelecionado)}
              </p>
            </div>
            <button className="btn btn-neutro h-10 min-h-10" onClick={() => setSelecao(new Set())}>
              Limpar
            </button>
            <button
              className="btn btn-ok h-10 min-h-10"
              onClick={() => {
                setErroData(null)
                setDataRec(hojeISO())
                setDlgAberto(true)
              }}
            >
              <IconeCheck tamanho={17} /> Receber
            </button>
          </div>
        </div>
      )}

      <Modal
        aberto={dlgAberto}
        aoFechar={() => setDlgAberto(false)}
        titulo="Registrar recebimento"
        rodape={
          <>
            <button className="btn btn-neutro" onClick={() => setDlgAberto(false)} disabled={salvando}>
              Cancelar
            </button>
            <button className="btn btn-ok" onClick={() => void confirmarRecebimento()} disabled={salvando}>
              {salvando ? 'Salvando…' : 'Confirmar'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {erroData && <Aviso tom="erro">{erroData}</Aviso>}
          <div className="rounded-xl border border-borda bg-superficie2 p-4 text-center">
            <p className="text-sm text-mudo">
              {selecao.size} {selecao.size === 1 ? 'venda' : 'vendas'}
            </p>
            <p className="text-2xl font-bold text-ok tabular mt-0.5">
              {dinheiro(totalSelecionado)}
            </p>
          </div>
          <Texto
            rotulo="Data em que o dinheiro entrou"
            type="date"
            value={dataRec}
            onChange={(e) => {
              setDataRec(e.target.value)
              setErroData(null)
            }}
            dica="É esta data que o DRE usa no regime de caixa."
            obrigatorio
          />
          <div className="max-h-44 overflow-y-auto rounded-xl border border-borda divide-y divide-borda">
            {selecionados.map((l) => (
              <div key={l.id} className="flex justify-between gap-3 px-3 py-2 text-sm">
                <span className="text-ink2 truncate">
                  {dataBR(l.data)} · {l.descricao || l.categoria}
                </span>
                <span className="tabular text-ink shrink-0">{dinheiro(Number(l.valor_total))}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <div className="h-16" />
      {toast.elemento}
    </>
  )
}

export function SeloPendente() {
  return <Selo tom="atencao">A receber</Selo>
}
