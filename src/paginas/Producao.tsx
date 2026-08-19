import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import { fonteOvos, ovosPorDia, resumoProducao, serieProducao, taxaPostura } from '../lib/calculos'
import { classes, dataBR, dataNoFuturo, dataValida, duzias, hojeISO, numero } from '../lib/formato'
import type { Producao as TProducao } from '../lib/tipos'
import { BotaoIcone, CartaoMetrica, ItemLista, Lista, Tabela } from '../componentes/Cartoes'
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
  const { producao, lotes, lancamentos, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()

  const hoje = hojeISO()
  const [dataRapida, setDataRapida] = useState(hoje)
  const [qtdRapida, setQtdRapida] = useState('')
  const [salvandoRapido, setSalvandoRapido] = useState(false)
  const [erroRapido, setErroRapido] = useState<string | null>(null)
  const [editando, setEditando] = useState<TProducao | null>(null)
  const [dias, setDias] = useState<30 | 90>(30)

  /* Enquanto não houver coleta registrada, os números vêm das vendas
     (dúzias × 12). Cada dia com registro real substitui a estimativa. */
  const ovos = useMemo(() => fonteOvos(producao, lancamentos), [producao, lancamentos])
  const estimado = ovos.origem === 'estimativa'
  // "misto" = parte dos dias tem coleta e parte é estimativa. Antes isso caía
  // no mesmo caminho de "tudo real" e a tela dizia "Ovos hoje: 60" para um
  // número que era dúzias vendidas × 12.
  const parcial = ovos.origem === 'misto'
  const resumo = useMemo(() => resumoProducao(ovos.porDia, hoje, dias), [ovos, hoje, dias])
  const serie = useMemo(() => serieProducao(ovos.porDia, dias, hoje), [ovos, dias, hoje])
  // o registro rápido soma sobre a COLETA do dia, nunca sobre a estimativa
  const porDia = useMemo(() => ovosPorDia(producao), [producao])

  const avesAtivas = useMemo(
    () => lotes.filter((l) => l.status === 'Ativa').reduce((s, l) => s + l.quantidade, 0),
    [lotes],
  )
  // a postura usa a média RECENTE: com a média do histórico inteiro, um
  // plantel que cresceu ficava com a taxa travada no passado
  const postura = resumo.semRegistroRecente ? null : taxaPostura(resumo.mediaRecente, avesAtivas)

  const jaTemNoDia = porDia.get(dataRapida) ?? 0

  async function salvarRapido() {
    // trava de reentrada: o botão ficava desabilitado durante o salvamento,
    // mas o Enter no campo não passava por ele — dois Enter rápidos disparavam
    // duas somas em cima da mesma leitura.
    if (salvandoRapido) return
    setErroRapido(null)
    const n = Number(qtdRapida)
    if (!dataValida(dataRapida)) return setErroRapido('Data inválida.')
    if (dataNoFuturo(dataRapida, hoje)) return setErroRapido('A data não pode ser no futuro.')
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

  async function excluir(p: TProducao): Promise<boolean> {
    const ok = await confirmar(
      'Excluir registro',
      `${p.quantidade} ovos em ${dataBR(p.data)}.`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return false
    try {
      await gravar.excluirProducao(p.id)
      await recarregar()
      toast.sucesso('Registro excluído.')
      return true
    } catch (e) {
      toast.erro(mensagemErro(e))
      return false
    }
  }

  return (
    <>
      <Cabecalho titulo="Produção de Ovos" />

      {estimado && ovos.temEstimativa && (
        <div className="mb-4">
          <Aviso tom="info">
            Os números abaixo são <strong>estimados pelas suas vendas</strong> (dúzias × 12), porque
            ainda não há coleta registrada. Isso conta o ovo <strong>vendido</strong> — o que você
            consome em casa ou o que quebra fica de fora. Registre a coleta abaixo para ter o número
            real e enxergar a diferença.
          </Aviso>
        </div>
      )}

      {resumo.registrosFuturos > 0 && (
        <div className="mb-4">
          <Aviso tom="atencao">
            Existem <strong>{resumo.registrosFuturos}</strong>{' '}
            {resumo.registrosFuturos === 1 ? 'registro' : 'registros'} de coleta com data no futuro —
            quase sempre é o ano digitado errado. Eles ficam fora da média e da taxa de postura até
            serem corrigidos no histórico abaixo.
          </Aviso>
        </div>
      )}

      {/* ─── Registro rápido ────────────────────────────────────────── */}
      <section className="cartao p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-receita/15 text-receita-ink">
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
          rotulo={estimado ? 'Vendidos hoje' : 'Hoje'}
          valor={numero(resumo.hoje)}
          detalhe={resumo.hoje >= 12 ? duzias(resumo.hoje) : undefined}
        />
        <CartaoMetrica
          rotulo="Este mês"
          valor={numero(resumo.mes)}
          detalhe={
            estimado
              ? 'estimado pelas vendas'
              : parcial
                ? 'coleta + estimativa'
                : resumo.mes >= 12
                  ? duzias(resumo.mes)
                  : undefined
          }
        />
        <CartaoMetrica
          rotulo="Média por dia"
          valor={resumo.semRegistroRecente ? '—' : numero(resumo.mediaRecente, 1)}
          detalhe={
            resumo.semRegistroRecente
              ? `nada registrado nos últimos ${dias} dias`
              : `últimos ${resumo.janelaDias} dias`
          }
        />
        <CartaoMetrica
          rotulo="Taxa de postura"
          valor={postura != null ? `${numero(postura, 1)}%` : '—'}
          detalhe={
            !avesAtivas
              ? 'cadastre o plantel'
              : resumo.semRegistroRecente
                ? `${avesAtivas} aves · sem registro recente`
                : `${avesAtivas} aves${estimado || parcial ? ' · estimada' : ''}`
          }
          tom={postura != null && postura >= 70 ? 'receita' : 'neutro'}
        />
      </div>

      {/* ─── Gráfico ───────────────────────────────────────────────── */}
      <div className="mb-4">
        <PainelGrafico
          titulo={`${estimado ? "Ovos vendidos" : "Produção"} — últimos ${dias} dias`}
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
                      ? 'border-receita bg-receita/15 text-receita-ink'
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
          titulo="Nenhuma coleta registrada"
          descricao="Os gráficos acima estão usando a estimativa pelas vendas. Registre a coleta no campo acima para ter o número real — leva dois toques."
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
                    <div className="flex justify-end gap-0.5">
                      <BotaoIcone rotulo="Editar" aoClicar={() => setEditando(p)}>
                        <IconeLapis tamanho={15} />
                      </BotaoIcone>
                      <BotaoIcone rotulo="Excluir" tom="perigo" aoClicar={() => void excluir(p)}>
                        <IconeLixeira tamanho={15} />
                      </BotaoIcone>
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
            // pergunta antes de fechar — cancelar não pode descartar a edição
            const ok = await excluir(editando)
            if (ok) setEditando(null)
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
  const [qtd, setQtd] = useState(String(registro.quantidade))  // inteiro: String é seguro aqui
  const [obs, setObs] = useState(registro.observacoes ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (salvando) return
    setErro(null)
    // campo vazio virava Number('') = 0 e apagava a coleta do dia sem avisar
    if (!qtd.trim()) return setErro('Informe a quantidade de ovos.')
    const n = Number(qtd)
    if (!dataValida(data)) return setErro('Data inválida.')
    if (dataNoFuturo(data)) return setErro('A data não pode ser no futuro.')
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
        <Texto
          rotulo="Dia"
          type="date"
          max={hojeISO()}
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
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
