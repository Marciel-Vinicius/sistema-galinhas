import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import { alertasSaude, type AlertaSaude } from '../lib/calculos'
import {
  classes,
  dataBR,
  dataNoFuturo,
  dataValida,
  dinheiro,
  hojeISO,
  paraCampoMoeda,
  paraNumero,
} from '../lib/formato'
import { TIPOS_SAUDE, type Saude as TSaude } from '../lib/tipos'
import { BotaoIcone, ItemLista, Lista } from '../componentes/Cartoes'
import {
  Abas,
  AreaTexto,
  Aviso,
  BotaoFlutuante,
  Cabecalho,
  CampoNumero,
  Modal,
  Selecao,
  Selo,
  Texto,
  useConfirmar,
  useToast,
  Vazio,
} from '../componentes/UI'
import { IconeCheck, IconeLapis, IconeLixeira, IconeMais } from '../componentes/Icones'

export default function Saude() {
  const { saude, lotes, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()

  const [aba, setAba] = useState<'agenda' | 'historico'>('agenda')
  const [editando, setEditando] = useState<TSaude | null>(null)
  const [aberto, setAberto] = useState(false)

  const hoje = hojeISO()
  const alertas = useMemo(() => alertasSaude(saude, hoje), [saude, hoje])
  const pendentes = alertas.filter((a) => a.situacao !== 'concluida')
  const atrasadas = alertas.filter((a) => a.situacao === 'atrasada')

  async function concluir(a: AlertaSaude) {
    try {
      await gravar.concluirSaude(a.registro.id, !a.registro.concluida)
      await recarregar()
      toast.sucesso(a.registro.concluida ? 'Reaberta.' : 'Marcada como aplicada.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  async function excluir(r: TSaude) {
    const ok = await confirmar('Excluir registro', `${r.produto || r.tipo} de ${dataBR(r.data)}.`, {
      rotuloOk: 'Excluir',
      perigo: true,
    })
    if (!ok) return
    try {
      await gravar.excluirSaude(r.id)
      await recarregar()
      toast.sucesso('Registro excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  const seloSituacao = (a: AlertaSaude) => {
    if (a.situacao === 'atrasada')
      return <Selo tom="critico">Atrasada {Math.abs(a.dias)} {Math.abs(a.dias) === 1 ? 'dia' : 'dias'}</Selo>
    if (a.situacao === 'hoje') return <Selo tom="atencao">É hoje</Selo>
    if (a.situacao === 'concluida') return <Selo tom="ok">Aplicada</Selo>
    return <Selo tom="neutro">Em {a.dias} {a.dias === 1 ? 'dia' : 'dias'}</Selo>
  }

  return (
    <>
      <Cabecalho
        titulo="Saúde"
        subtitulo="Vacinas, vermífugos e tratamentos"
        acao={
          <button
            className="btn btn-primario hidden md:inline-flex"
            onClick={() => {
              setEditando(null)
              setAberto(true)
            }}
          >
            <IconeMais tamanho={17} /> Registrar
          </button>
        }
      />

      {/* §5.3: as VENCIDAS aparecem — no sistema antigo elas eram filtradas fora */}
      {atrasadas.length > 0 && (
        <div className="mb-3">
          <Aviso tom="erro">
            <p className="font-semibold">
              {atrasadas.length} {atrasadas.length === 1 ? 'aplicação atrasada' : 'aplicações atrasadas'}
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              {atrasadas
                .map((a) => `${a.registro.produto ?? a.registro.tipo} (${Math.abs(a.dias)} d)`)
                .join(' · ')}
            </p>
          </Aviso>
        </div>
      )}

      <div className="mb-3">
        <Abas
          valor={aba}
          aoMudar={setAba}
          abas={[
            { id: 'agenda', texto: 'Agenda', contagem: pendentes.length },
            { id: 'historico', texto: 'Histórico' },
          ]}
        />
      </div>

      {aba === 'agenda' ? (
        pendentes.length === 0 ? (
          <Vazio
            titulo="Nada agendado"
            descricao="Ao registrar uma vacina ou vermífugo, informe a data da próxima aplicação para ela aparecer aqui."
          />
        ) : (
          <Lista>
            {pendentes.map((a) => (
              <ItemLista key={a.registro.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">
                      {a.registro.produto || a.registro.tipo || 'Tratamento'}
                    </p>
                    <p className="text-xs text-mudo mt-0.5">
                      {a.registro.tipo} · prevista para {dataBR(a.registro.proxima_aplicacao)}
                    </p>
                    <div className="mt-1.5">{seloSituacao(a)}</div>
                  </div>
                  <button
                    onClick={() => void concluir(a)}
                    className="btn btn-ok h-9 min-h-9 px-3 text-xs shrink-0"
                  >
                    <IconeCheck tamanho={15} /> Apliquei
                  </button>
                </div>
              </ItemLista>
            ))}
          </Lista>
        )
      ) : saude.length === 0 ? (
        <Vazio
          titulo="Nenhum registro"
          descricao="Anote vacinas, vermífugos e tratamentos para manter o histórico do plantel."
          acao={
            <button
              className="btn btn-primario"
              onClick={() => {
                setEditando(null)
                setAberto(true)
              }}
            >
              <IconeMais tamanho={17} /> Registrar
            </button>
          }
        />
      ) : (
        <Lista>
          {saude.map((r) => (
            <ItemLista
              key={r.id}
              aoClicar={() => {
                setEditando(r)
                setAberto(true)
              }}
              rotulo={`Editar ${r.produto || r.tipo}`}
              acoes={
                <BotaoIcone rotulo="Excluir" tom="perigo" aoClicar={() => void excluir(r)}>
                  <IconeLixeira tamanho={16} />
                </BotaoIcone>
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">{r.produto || r.tipo}</p>
                  <p className="text-xs text-mudo mt-0.5">
                    {dataBR(r.data)} · {r.tipo}
                    {r.quantidade_aves ? ` · ${r.quantidade_aves} aves` : ''}
                    {lotes.find((l) => l.id === r.lote_id)
                      ? ` · ${lotes.find((l) => l.id === r.lote_id)!.nome}`
                      : ''}
                  </p>
                  {r.proxima_aplicacao && (
                    <p className="text-xs text-mudo mt-0.5">
                      próxima: {dataBR(r.proxima_aplicacao)}
                      {r.concluida && ' (aplicada)'}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  {r.custo != null && (
                    <p className="font-semibold text-ink tabular">{dinheiro(Number(r.custo))}</p>
                  )}
                  <div className="flex justify-end gap-1 mt-1 text-mudo">
                    <IconeLapis tamanho={14} />
                  </div>
                </div>
              </div>
            </ItemLista>
          ))}
        </Lista>
      )}

      <BotaoFlutuante
        aoClicar={() => {
          setEditando(null)
          setAberto(true)
        }}
        rotulo="Registrar tratamento"
      >
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {aberto && (
        <FormSaude
          inicial={editando}
          aoFechar={() => setAberto(false)}
          aoSalvar={async () => {
            await recarregar()
            setAberto(false)
            toast.sucesso(editando ? 'Registro atualizado.' : 'Registro salvo.')
          }}
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

function FormSaude({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: TSaude | null
  aoFechar: () => void
  aoSalvar: () => Promise<void>
}) {
  const { lotes } = useDados()
  const [data, setData] = useState(inicial?.data ?? hojeISO())
  const [tipo, setTipo] = useState(inicial?.tipo ?? 'Vacina')
  const [produto, setProduto] = useState(inicial?.produto ?? '')
  const [loteId, setLoteId] = useState(inicial?.lote_id ? String(inicial.lote_id) : '')
  const [aves, setAves] = useState(inicial?.quantidade_aves != null ? String(inicial.quantidade_aves) : '')
  // paraCampoMoeda, não String(): String(50.5) = "50.5" e ao salvar virava 505
  const [custo, setCusto] = useState(paraCampoMoeda(inicial?.custo))
  const [prox, setProx] = useState(inicial?.proxima_aplicacao ?? '')
  const [obs, setObs] = useState(inicial?.observacoes ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (salvando) return
    const e: Record<string, string> = {}
    if (!dataValida(data)) e.data = 'Informe uma data válida.'
    else if (dataNoFuturo(data)) e.data = 'A data não pode ser no futuro.'
    const c = paraNumero(custo)
    if (custo.trim() && (c == null || c < 0)) e.custo = 'Custo inválido.'
    if (prox && !dataValida(prox)) e.prox = 'Data da próxima aplicação inválida.'
    if (prox && dataValida(prox) && prox < data) e.prox = 'A próxima aplicação não pode ser antes da atual.'
    setErros(e)
    if (Object.keys(e).length) return

    setSalvando(true)
    try {
      await gravar.saude(
        {
          data,
          tipo,
          produto: produto.trim() || null,
          lote_id: loteId ? Number(loteId) : null,
          quantidade_aves: paraNumero(aves),
          custo: paraNumero(custo),
          proxima_aplicacao: prox || null,
          observacoes: obs.trim() || null,
        },
        inicial?.id,
      )
      await aoSalvar()
    } catch (err) {
      setErroGeral(mensagemErro(err))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar registro' : 'Registrar tratamento'}
      rodape={
        <>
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
        {erroGeral && <Aviso tom="erro">{erroGeral}</Aviso>}
        <div className="grid grid-cols-2 gap-3">
          <Texto
            rotulo="Data"
            type="date"
            max={hojeISO()}
            value={data}
            onChange={(e) => setData(e.target.value)}
            erro={erros.data}
            obrigatorio
          />
          <Selecao rotulo="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} opcoes={TIPOS_SAUDE} />
        </div>
        <Texto
          rotulo="Produto"
          value={produto}
          onChange={(e) => setProduto(e.target.value)}
          placeholder="Ex.: Newcastle, Vermivet"
        />
        {lotes.length > 0 && (
          <Selecao
            rotulo="Lote"
            value={loteId}
            onChange={(e) => setLoteId(e.target.value)}
            opcoes={lotes.map((l) => ({ valor: String(l.id), texto: l.nome }))}
            vazio="Todos / não especificar"
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Texto
            rotulo="Aves tratadas"
            inputMode="numeric"
            value={aves}
            onChange={(e) => setAves(e.target.value.replace(/[^\d]/g, ''))}
          />
          <CampoNumero
            rotulo="Custo total"
            valor={custo}
            aoMudar={setCusto}
            moeda
            prefixo="R$"
            placeholder="50,00"
            erro={erros.custo}
          />
        </div>
        <Texto
          rotulo="Próxima aplicação"
          type="date"
          value={prox}
          onChange={(e) => setProx(e.target.value)}
          erro={erros.prox}
          dica="Deixe vazio se não houver repetição. Se preencher, entra na Agenda."
        />
        <AreaTexto rotulo="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />

        <div
          className={classes(
            'rounded-xl border border-borda bg-superficie2/50 px-3.5 py-2.5 text-xs text-mudo',
          )}
        >
          Para o custo entrar no DRE, registre também em <strong className="text-ink2">Lançamentos</strong>{' '}
          na categoria “Saúde/Vacinas/Vermífugo”.
        </div>
      </div>
    </Modal>
  )
}
