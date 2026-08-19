import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import {
  classes,
  dataBR,
  dataNoFuturo,
  dataValida,
  dinheiro,
  hojeISO,
  numero,
  paraCampoMoeda,
  paraNumero,
} from '../lib/formato'
import type { Lote, StatusLote } from '../lib/tipos'
import { CartaoMetrica, ItemLista, Lista, Tabela } from '../componentes/Cartoes'
import {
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
import { IconeLapis, IconeLixeira, IconeMais } from '../componentes/Icones'

const STATUS: StatusLote[] = ['Ativa', 'Vendida', 'Morta']

export default function Plantel() {
  const { lotes, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()
  const [editando, setEditando] = useState<Lote | null>(null)
  const [aberto, setAberto] = useState(false)

  const resumo = useMemo(() => {
    const r = { Ativa: 0, Vendida: 0, Morta: 0 } as Record<StatusLote, number>
    let investido = 0
    for (const l of lotes) {
      r[l.status] += l.quantidade
      if (l.status === 'Ativa' && l.custo_unitario) investido += l.quantidade * Number(l.custo_unitario)
    }
    return { ...r, total: r.Ativa + r.Vendida + r.Morta, investido }
  }, [lotes])

  async function excluir(l: Lote) {
    const ok = await confirmar('Excluir lote', `“${l.nome}” com ${l.quantidade} aves.`, {
      rotuloOk: 'Excluir',
      perigo: true,
    })
    if (!ok) return
    try {
      await gravar.excluirLote(l.id)
      await recarregar()
      toast.sucesso('Lote excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  const selo = (s: StatusLote) =>
    s === 'Ativa' ? <Selo tom="ok">Ativa</Selo> : s === 'Vendida' ? <Selo tom="receita">Vendida</Selo> : <Selo tom="critico">Morta</Selo>

  return (
    <>
      <Cabecalho
        titulo="Plantel"
        subtitulo={`${lotes.length} ${lotes.length === 1 ? 'lote' : 'lotes'} cadastrados`}
        acao={
          <button
            className="btn btn-primario hidden md:inline-flex"
            onClick={() => {
              setEditando(null)
              setAberto(true)
            }}
          >
            <IconeMais tamanho={17} /> Novo lote
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        <CartaoMetrica rotulo="Aves ativas" valor={numero(resumo.Ativa)} tom="receita" />
        <CartaoMetrica rotulo="Vendidas" valor={numero(resumo.Vendida)} />
        <CartaoMetrica rotulo="Mortas" valor={numero(resumo.Morta)} tom={resumo.Morta > 0 ? 'despesa' : 'neutro'} />
        <CartaoMetrica
          rotulo="Investido no plantel ativo"
          valor={dinheiro(resumo.investido)}
          detalhe="quantidade × custo por ave"
        />
      </div>

      {lotes.length === 0 ? (
        <Vazio
          titulo="Nenhum lote cadastrado"
          descricao="Cadastre suas aves para acompanhar quantidade, custo e taxa de postura."
          acao={
            <button
              className="btn btn-primario"
              onClick={() => {
                setEditando(null)
                setAberto(true)
              }}
            >
              <IconeMais tamanho={17} /> Novo lote
            </button>
          }
        />
      ) : (
        <>
          <div className="md:hidden">
            <Lista>
              {lotes.map((l) => (
                <ItemLista
                  key={l.id}
                  aoClicar={() => {
                    setEditando(l)
                    setAberto(true)
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{l.nome}</p>
                      <p className="text-xs text-mudo mt-0.5 truncate">
                        {l.raca || 'sem raça'} · entrada {dataBR(l.data_entrada)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-ink tabular">{numero(l.quantidade)} aves</p>
                      {l.custo_unitario && (
                        <p className="text-xs text-mudo">
                          {dinheiro(Number(l.custo_unitario))} / ave
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2">{selo(l.status)}</div>
                </ItemLista>
              ))}
            </Lista>
          </div>

          <div className="hidden md:block">
            <Tabela
              larguraMinima={800}
              colunas={[
                { chave: 'n', texto: 'Lote' },
                { chave: 'r', texto: 'Raça' },
                { chave: 'q', texto: 'Aves', alinhar: 'dir', largura: 90 },
                { chave: 'd', texto: 'Entrada', largura: 110 },
                { chave: 's', texto: 'Situação', alinhar: 'centro', largura: 110 },
                { chave: 'c', texto: 'Custo / ave', alinhar: 'dir', largura: 120 },
                { chave: 'a', texto: '', alinhar: 'dir', largura: 90 },
              ]}
            >
              {lotes.map((l) => (
                <tr key={l.id} className="hover:bg-superficie2/60">
                  <td className="px-3 py-2 font-medium text-ink">{l.nome}</td>
                  <td className="px-3 py-2 text-ink2">{l.raca || '—'}</td>
                  <td className="px-3 py-2 text-right tabular text-ink">{numero(l.quantidade)}</td>
                  <td className="px-3 py-2 tabular text-ink2">{dataBR(l.data_entrada)}</td>
                  <td className="px-3 py-2 text-center">{selo(l.status)}</td>
                  <td className="px-3 py-2 text-right tabular text-ink2">
                    {l.custo_unitario ? dinheiro(Number(l.custo_unitario)) : '—'}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditando(l)
                          setAberto(true)
                        }}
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
            </Tabela>
          </div>
        </>
      )}

      <BotaoFlutuante
        aoClicar={() => {
          setEditando(null)
          setAberto(true)
        }}
        rotulo="Novo lote"
      >
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {aberto && (
        <FormLote
          inicial={editando}
          aoFechar={() => setAberto(false)}
          aoSalvar={async () => {
            await recarregar()
            setAberto(false)
            toast.sucesso(editando ? 'Lote atualizado.' : 'Lote cadastrado.')
          }}
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

function FormLote({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: Lote | null
  aoFechar: () => void
  aoSalvar: () => Promise<void>
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [raca, setRaca] = useState(inicial?.raca ?? '')
  const [qtd, setQtd] = useState(String(inicial?.quantidade ?? ''))
  // §5.4: campo de data nativo — é impossível gravar "02/02/2026" como texto
  const [entrada, setEntrada] = useState(inicial?.data_entrada ?? hojeISO())
  const [status, setStatus] = useState<StatusLote>(inicial?.status ?? 'Ativa')
  // paraCampoMoeda, não String(): String(21.5) = "21.5" e ao salvar virava 215
  const [custo, setCusto] = useState(paraCampoMoeda(inicial?.custo_unitario))
  const [obs, setObs] = useState(inicial?.observacoes ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (salvando) return
    const e: Record<string, string> = {}
    if (!nome.trim()) e.nome = 'Dê um nome ao lote.'
    const q = paraNumero(qtd)
    if (q == null || q < 0 || !Number.isInteger(q)) e.qtd = 'Informe a quantidade de aves.'
    if (!dataValida(entrada)) e.entrada = 'Informe uma data válida.'
    else if (dataNoFuturo(entrada)) e.entrada = 'A data não pode ser no futuro.'
    const c = paraNumero(custo)
    if (custo.trim() && (c == null || c < 0)) e.custo = 'Custo inválido.'
    setErros(e)
    if (Object.keys(e).length) return // continua aberto

    setSalvando(true)
    try {
      await gravar.lote(
        {
          nome: nome.trim(),
          raca: raca.trim() || null,
          quantidade: q!,
          data_entrada: entrada,
          status,
          custo_unitario: c,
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

  const total = (paraNumero(qtd) ?? 0) * (paraNumero(custo) ?? 0)

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar lote' : 'Novo lote'}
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
        <Texto
          rotulo="Nome do lote"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: Poedeiras 2026"
          erro={erros.nome}
          obrigatorio
        />
        <div className="grid grid-cols-2 gap-3">
          <Texto rotulo="Raça" value={raca} onChange={(e) => setRaca(e.target.value)} placeholder="Ex.: Caipira" />
          <Texto
            rotulo="Quantidade de aves"
            inputMode="numeric"
            value={qtd}
            onChange={(e) => setQtd(e.target.value.replace(/[^\d]/g, ''))}
            erro={erros.qtd}
            obrigatorio
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Texto
            rotulo="Data de entrada"
            type="date"
            max={hojeISO()}
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            erro={erros.entrada}
            obrigatorio
          />
          <Selecao
            rotulo="Situação"
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusLote)}
            opcoes={STATUS}
          />
        </div>
        <CampoNumero
          rotulo="Custo por ave"
          valor={custo}
          aoMudar={setCusto}
          moeda
          prefixo="R$"
          placeholder="21,00"
          erro={erros.custo}
          dica={total > 0 ? `Investimento no lote: ${dinheiro(total)}` : undefined}
        />
        <AreaTexto rotulo="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />

        <div
          className={classes(
            'rounded-xl border px-3.5 py-2.5 text-xs',
            'border-borda bg-superficie2/50 text-mudo',
          )}
        >
          Registre a compra das aves também em <strong className="text-ink2">Lançamentos</strong>,
          na categoria “Compra de aves” — é assim que ela entra no DRE como investimento.
        </div>
      </div>
    </Modal>
  )
}
