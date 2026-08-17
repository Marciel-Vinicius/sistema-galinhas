import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import { ovosPorDia, resumoProducao, serieProducao, taxaPostura } from '../lib/calculos'
import { classes, dataBR, dataValida, duzias, hojeISO, numero } from '../lib/formato'
import type { Producao as TProducao } from '../lib/tipos'
import { CartaoMetrica, ItemLista, Lista, Tabela } from '../componentes/Cartoes'
import { GraficoProducao, Painel as PainelGrafico } from '../componentes/Graficos'
import {
  AreaTexto,
  Aviso,
  Cabecalho,
  Modal,
  Texto,
  useConfirmar,
  useToast,
  Vazio,
} from '../componentes/UI'
import { IconeLapis, IconeLixeira, IconeOvo } from '../componentes/Icones'

export default function Producao() {
  const { producao, lotes, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()

  const hoje = hojeISO()
  const [dataRapida, setDataRapida] = useState(hoje)
  const [qtdRapida, setQtdRapida] = useState('')
  const [salvandoRapido, setSalvandoRapido] = useState(false)
  const [erroRapido, setErroRapido] = useState<string | null>(null)
  const [editando, setEditando] = useState<TProducao | null>(null)
  const [dias, setDias] = useState<30 | 90>(30)

  const resumo = useMemo(() => resumoProducao(producao, hoje), [producao, hoje])
  const serie = useMemo(() => serieProducao(producao, dias, hoje), [producao, dias, hoje])
  const porDia = useMemo(() => ovosPorDia(producao), [producao])

  const avesAtivas = useMemo(
    () => lotes.filter((l) => l.status === 'Ativa').reduce((s, l) => s + l.quantidade, 0),
    [lotes],
  )
  const postura = taxaPostura(resumo.mediaDia, avesAtivas)

  const jaTemNoDia = porDia.get(dataRapida) ?? 0

  async function salvarRapido() {
    setErroRapido(null)
    const n = Number(qtdRapida.replace(',', '.'))
    if (!dataValida(dataRapida)) return setErroRapido('Data inválida.')
    if (!qtdRapida.trim() || !Number.isFinite(n) || n < 0)
      return setErroRapido('Informe a quantidade de ovos.')
    if (!Number.isInteger(n)) return setErroRapido('Use um número inteiro de ovos.')

    setSalvandoRapido(true)
    try {
      // §5.1: soma no dia em vez de criar um registro duplicado
      await gravar.producao(dataRapida, n, 'somar')
      await recarregar()
      setQtdRapida('')
      toast.sucesso(
        jaTemNoDia > 0
          ? `Somado: ${jaTemNoDia} + ${n} = ${jaTemNoDia + n} ovos em ${dataBR(dataRapida)}.`
          : `${n} ovos registrados em ${dataBR(dataRapida)}.`,
      )
    } catch (e) {
      setErroRapido(mensagemErro(e))
    } finally {
      setSalvandoRapido(false)
    }
  }

  async function excluir(p: TProducao) {
    const ok = await confirmar(
      'Excluir registro',
      `${p.quantidade} ovos em ${dataBR(p.data)}.`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return
    try {
      await gravar.excluirProducao(p.id)
      await recarregar()
      toast.sucesso('Registro excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  return (
    <>
      <Cabecalho titulo="Produção de Ovos" />

      {/* ─── Registro rápido ────────────────────────────────────────── */}
      <section className="cartao p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-receita/15 text-receita">
            <IconeOvo tamanho={17} />
          </span>
          <h2 className="font-semibold text-ink">Registrar coleta</h2>
        </div>

        {erroRapido && (
          <div className="mb-3">
            <Aviso tom="erro">{erroRapido}</Aviso>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Texto
            rotulo="Dia"
            type="date"
            max={hoje}
            value={dataRapida}
            onChange={(e) => setDataRapida(e.target.value)}
          />
          <Texto
            rotulo="Quantos ovos"
            inputMode="numeric"
            value={qtdRapida}
            onChange={(e) => setQtdRapida(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="12"
            onKeyDown={(e) => e.key === 'Enter' && void salvarRapido()}
          />
          <button
            className="btn btn-ok col-span-2 sm:col-span-1 sm:h-11"
            onClick={() => void salvarRapido()}
            disabled={salvandoRapido}
          >
            {salvandoRapido ? 'Salvando…' : 'Registrar'}
          </button>
        </div>

        {jaTemNoDia > 0 && (
          <p className="text-xs text-mudo mt-2.5">
            Já existem <strong className="text-ink2">{jaTemNoDia} ovos</strong> em{' '}
            {dataBR(dataRapida)}. O que você registrar será somado.
          </p>
        )}
      </section>

      {/* ─── Indicadores ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        <CartaoMetrica
          rotulo="Hoje"
          valor={numero(resumo.hoje)}
          detalhe={resumo.hoje >= 12 ? duzias(resumo.hoje) : undefined}
        />
        <CartaoMetrica
          rotulo="Este mês"
          valor={numero(resumo.mes)}
          detalhe={resumo.mes >= 12 ? duzias(resumo.mes) : undefined}
        />
        <CartaoMetrica
          rotulo="Média por dia"
          valor={numero(resumo.mediaDia, 1)}
          detalhe={
            resumo.primeiroRegistro
              ? `desde ${dataBR(resumo.primeiroRegistro)}`
              : 'sem registros'
          }
        />
        <CartaoMetrica
          rotulo="Taxa de postura"
          valor={postura != null ? `${numero(postura, 1)}%` : '—'}
          detalhe={avesAtivas ? `${avesAtivas} aves ativas` : 'cadastre o plantel'}
          tom={postura != null && postura >= 70 ? 'receita' : 'neutro'}
        />
      </div>

      {/* ─── Gráfico ───────────────────────────────────────────────── */}
      <div className="mb-4">
        <PainelGrafico
          titulo={`Produção — últimos ${dias} dias`}
          altura={240}
          acao={
            <div className="flex gap-1">
              {([30, 90] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDias(d)}
                  className={classes(
                    'rounded-lg px-3 min-h-9 text-xs font-medium border',
                    dias === d
                      ? 'border-receita bg-receita/15 text-receita'
                      : 'border-borda text-mudo',
                  )}
                >
                  {d}d
                </button>
              ))}
            </div>
          }
        >
          <GraficoProducao dados={serie} passo={dias === 30 ? 5 : 15} />
        </PainelGrafico>
      </div>

      {/* ─── Histórico ─────────────────────────────────────────────── */}
      <h2 className="font-semibold text-ink mb-2">Histórico</h2>

      {producao.length === 0 ? (
        <Vazio
          titulo="Nenhum registro ainda"
          descricao="Use o campo acima para registrar a coleta do dia. Leva dois toques."
        />
      ) : (
        <>
          <div className="md:hidden">
            <Lista>
              {producao.map((p) => (
                <ItemLista key={p.id} aoClicar={() => setEditando(p)}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{dataBR(p.data)}</p>
                      {p.observacoes && (
                        <p className="text-xs text-mudo mt-0.5 truncate">{p.observacoes}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-ink tabular">{numero(p.quantidade)} ovos</p>
                      <p className="text-xs text-mudo">{duzias(p.quantidade)}</p>
                    </div>
                  </div>
                </ItemLista>
              ))}
            </Lista>
          </div>

          <div className="hidden md:block">
            <Tabela
              larguraMinima={620}
              colunas={[
                { chave: 'data', texto: 'Dia', largura: 120 },
                { chave: 'qtd', texto: 'Ovos', alinhar: 'dir', largura: 100 },
                { chave: 'dz', texto: 'Dúzias', alinhar: 'dir', largura: 120 },
                { chave: 'obs', texto: 'Observações' },
                { chave: 'acoes', texto: '', alinhar: 'dir', largura: 90 },
              ]}
            >
              {producao.map((p) => (
                <tr key={p.id} className="hover:bg-superficie2/60">
                  <td className="px-3 py-2 tabular text-ink2">{dataBR(p.data)}</td>
                  <td className="px-3 py-2 text-right tabular font-semibold text-ink">
                    {numero(p.quantidade)}
                  </td>
                  <td className="px-3 py-2 text-right tabular text-mudo">
                    {duzias(p.quantidade)}
                  </td>
                  <td className="px-3 py-2 text-mudo">{p.observacoes || '—'}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => setEditando(p)}
                        aria-label="Editar"
                        className="grid h-8 w-8 place-items-center rounded-lg text-mudo hover:bg-elevado hover:text-ink"
                      >
                        <IconeLapis tamanho={15} />
                      </button>
                      <button
                        onClick={() => void excluir(p)}
                        aria-label="Excluir"
                        className="grid h-8 w-8 place-items-center rounded-lg text-mudo hover:bg-critico/15 hover:text-critico-ink"
                      >
                        <IconeLixeira tamanho={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Tabela>
          </div>
        </>
      )}

      {editando && (
        <FormProducao
          registro={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={async () => {
            await recarregar()
            setEditando(null)
            toast.sucesso('Registro atualizado.')
          }}
          aoExcluir={async () => {
            const p = editando
            setEditando(null)
            await excluir(p)
          }}
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

function FormProducao({
  registro,
  aoFechar,
  aoSalvar,
  aoExcluir,
}: {
  registro: TProducao
  aoFechar: () => void
  aoSalvar: () => Promise<void>
  aoExcluir: () => Promise<void>
}) {
  const [data, setData] = useState(registro.data)
  const [qtd, setQtd] = useState(String(registro.quantidade))
  const [obs, setObs] = useState(registro.observacoes ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    setErro(null)
    const n = Number(qtd)
    if (!dataValida(data)) return setErro('Data inválida.')
    if (!Number.isInteger(n) || n < 0) return setErro('Informe um número inteiro de ovos.')
    setSalvando(true)
    try {
      await gravar.atualizarProducao(registro.id, {
        data,
        quantidade: n,
        observacoes: obs.trim() || null,
      })
      await aoSalvar()
    } catch (e) {
      setErro(mensagemErro(e)) // continua aberto
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`Coleta de ${dataBR(registro.data)}`}
      rodape={
        <>
          <button className="btn btn-perigo mr-auto" onClick={() => void aoExcluir()}>
            <IconeLixeira tamanho={16} />
            <span className="hidden sm:inline">Excluir</span>
          </button>
          <button className="btn btn-neutro" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </button>
          <button className="btn btn-primario" onClick={() => void salvar()} disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Texto rotulo="Dia" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        <Texto
          rotulo="Quantos ovos"
          inputMode="numeric"
          value={qtd}
          onChange={(e) => setQtd(e.target.value.replace(/[^\d]/g, ''))}
          dica={qtd ? duzias(Number(qtd) || 0) : undefined}
        />
        <AreaTexto rotulo="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />
      </div>
    </Modal>
  )
}
