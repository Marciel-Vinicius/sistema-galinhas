import { useMemo, useState } from 'react'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import { dataBR, dinheiro, numero } from '../lib/formato'
import type { Cliente } from '../lib/tipos'
import { ItemLista, Lista } from '../componentes/Cartoes'
import {
  AreaTexto,
  Aviso,
  BotaoFlutuante,
  Cabecalho,
  Modal,
  Selo,
  Texto,
  useConfirmar,
  useToast,
  Vazio,
} from '../componentes/UI'
import { IconeLapis, IconeLixeira, IconeMais, IconeVoltar } from '../componentes/Icones'

export default function Clientes() {
  const { clientes, lancamentos, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()

  const [selecionado, setSelecionado] = useState<Cliente | null>(null)
  const [editando, setEditando] = useState<Cliente | null>(null)
  const [formAberto, setFormAberto] = useState(false)
  const [busca, setBusca] = useState('')

  /* §5.5 da análise: a versão antiga casava por texto — `"venda" in descricao`
     fazia TODA venda aparecer no histórico de TODO cliente. Agora o vínculo é
     a chave estrangeira cliente_id, então cada um vê só o que é dele. */
  const historico = useMemo(() => {
    const m = new Map<number, { itens: typeof lancamentos; total: number; aberto: number }>()
    for (const l of lancamentos) {
      if (l.cliente_id == null) continue
      const at = m.get(l.cliente_id) ?? { itens: [], total: 0, aberto: 0 }
      at.itens.push(l)
      at.total += Number(l.valor_total)
      if (!l.recebido) at.aberto += Number(l.valor_total)
      m.set(l.cliente_id, at)
    }
    return m
  }, [lancamentos])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return clientes
    return clientes.filter((c) =>
      `${c.nome} ${c.telefone ?? ''} ${c.email ?? ''}`.toLowerCase().includes(q),
    )
  }, [clientes, busca])

  async function excluir(c: Cliente) {
    const n = historico.get(c.id)?.itens.length ?? 0
    const ok = await confirmar(
      'Excluir cliente',
      n > 0
        ? `${c.nome} tem ${n} ${n === 1 ? 'venda vinculada' : 'vendas vinculadas'}. As vendas continuam no sistema, mas ficam sem cliente.`
        : `Excluir ${c.nome}?`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return
    try {
      await gravar.excluirCliente(c.id)
      await recarregar()
      setSelecionado(null)
      toast.sucesso('Cliente excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  /* ─── Detalhe (tela cheia no celular) ─────────────────────────────── */
  if (selecionado) {
    const h = historico.get(selecionado.id)
    return (
      <>
        <button
          onClick={() => setSelecionado(null)}
          className="flex items-center gap-1 text-sm text-receita mb-3 hover:underline"
        >
          <IconeVoltar tamanho={16} /> Clientes
        </button>

        <Cabecalho
          titulo={selecionado.nome}
          acao={
            <>
              <button
                className="btn btn-neutro"
                onClick={() => {
                  setEditando(selecionado)
                  setFormAberto(true)
                }}
              >
                <IconeLapis tamanho={16} />
                <span className="hidden sm:inline">Editar</span>
              </button>
              <button className="btn btn-perigo" onClick={() => void excluir(selecionado)}>
                <IconeLixeira tamanho={16} />
              </button>
            </>
          }
        />

        <div className="cartao p-4 mb-3 space-y-2 text-sm">
          {[
            ['Telefone', selecionado.telefone],
            ['E-mail', selecionado.email],
            ['Endereço', selecionado.endereco],
            ['Observações', selecionado.observacoes],
          ].map(([r, v]) => (
            <div key={r} className="flex gap-3">
              <span className="w-24 shrink-0 text-mudo">{r}</span>
              <span className="text-ink2 min-w-0 break-words">{v || '—'}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="cartao p-3">
            <p className="text-xs text-mudo">Compras</p>
            <p className="text-lg font-bold text-ink tabular mt-0.5">{numero(h?.itens.length ?? 0)}</p>
          </div>
          <div className="cartao p-3">
            <p className="text-xs text-mudo">Total</p>
            <p className="text-lg font-bold text-receita tabular mt-0.5">{dinheiro(h?.total ?? 0)}</p>
          </div>
          <div className="cartao p-3">
            <p className="text-xs text-mudo">Em aberto</p>
            <p
              className={`text-lg font-bold tabular mt-0.5 ${
                (h?.aberto ?? 0) > 0 ? 'text-atencao' : 'text-mudo'
              }`}
            >
              {dinheiro(h?.aberto ?? 0)}
            </p>
          </div>
        </div>

        <h2 className="font-semibold text-ink mb-2">Histórico de compras</h2>
        {!h || h.itens.length === 0 ? (
          <Vazio
            titulo="Nenhuma compra registrada"
            descricao="Ao lançar uma receita, escolha este cliente no campo “Cliente” para a venda aparecer aqui."
          />
        ) : (
          <Lista>
            {h.itens.map((l) => (
              <ItemLista key={l.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-ink truncate">{l.descricao || l.categoria}</p>
                    <p className="text-xs text-mudo mt-0.5">{dataBR(l.data)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!l.recebido && <Selo tom="atencao">A receber</Selo>}
                    <p className="font-semibold text-ink tabular">{dinheiro(Number(l.valor_total))}</p>
                  </div>
                </div>
              </ItemLista>
            ))}
          </Lista>
        )}

        {formAberto && (
          <FormCliente
            inicial={editando}
            aoFechar={() => setFormAberto(false)}
            aoSalvar={async () => {
              await recarregar()
              setFormAberto(false)
              setSelecionado(null)
              toast.sucesso('Cliente atualizado.')
            }}
          />
        )}
        {dlgConfirmar}
        {toast.elemento}
      </>
    )
  }

  /* ─── Lista ───────────────────────────────────────────────────────── */
  return (
    <>
      <Cabecalho
        titulo="Clientes"
        subtitulo={`${clientes.length} ${clientes.length === 1 ? 'cliente' : 'clientes'}`}
        acao={
          <button
            className="btn btn-primario hidden md:inline-flex"
            onClick={() => {
              setEditando(null)
              setFormAberto(true)
            }}
          >
            <IconeMais tamanho={17} /> Novo
          </button>
        }
      />

      {clientes.length > 4 && (
        <div className="mb-3">
          <Texto
            rotulo="Buscar"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="nome, telefone…"
          />
        </div>
      )}

      {filtrados.length === 0 ? (
        <Vazio
          titulo={busca ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
          descricao={
            busca
              ? 'Tente outro termo de busca.'
              : 'Cadastre quem compra seus ovos para acompanhar o histórico e o que está em aberto.'
          }
          acao={
            !busca ? (
              <button
                className="btn btn-primario"
                onClick={() => {
                  setEditando(null)
                  setFormAberto(true)
                }}
              >
                <IconeMais tamanho={17} /> Novo cliente
              </button>
            ) : undefined
          }
        />
      ) : (
        <Lista>
          {filtrados.map((c) => {
            const h = historico.get(c.id)
            return (
              <ItemLista key={c.id} aoClicar={() => setSelecionado(c)}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{c.nome}</p>
                    <p className="text-xs text-mudo mt-0.5 truncate">
                      {c.telefone || 'sem telefone'}
                      {h ? ` · ${h.itens.length} ${h.itens.length === 1 ? 'compra' : 'compras'}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-ink tabular">{dinheiro(h?.total ?? 0)}</p>
                    {(h?.aberto ?? 0) > 0 && (
                      <p className="text-xs text-atencao mt-0.5">
                        {dinheiro(h!.aberto)} em aberto
                      </p>
                    )}
                  </div>
                </div>
              </ItemLista>
            )
          })}
        </Lista>
      )}

      <BotaoFlutuante
        aoClicar={() => {
          setEditando(null)
          setFormAberto(true)
        }}
        rotulo="Novo cliente"
      >
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {formAberto && (
        <FormCliente
          inicial={editando}
          aoFechar={() => setFormAberto(false)}
          aoSalvar={async () => {
            await recarregar()
            setFormAberto(false)
            toast.sucesso(editando ? 'Cliente atualizado.' : 'Cliente cadastrado.')
          }}
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

function FormCliente({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: Cliente | null
  aoFechar: () => void
  aoSalvar: () => Promise<void>
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [tel, setTel] = useState(inicial?.telefone ?? '')
  const [email, setEmail] = useState(inicial?.email ?? '')
  const [end, setEnd] = useState(inicial?.endereco ?? '')
  const [obs, setObs] = useState(inicial?.observacoes ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [erroNome, setErroNome] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    setErro(null)
    if (!nome.trim()) {
      setErroNome('Informe o nome.')
      return
    }
    setErroNome(null)
    setSalvando(true)
    try {
      await gravar.cliente(
        {
          nome: nome.trim(),
          telefone: tel.trim() || null,
          email: email.trim() || null,
          endereco: end.trim() || null,
          observacoes: obs.trim() || null,
        },
        inicial?.id,
      )
      await aoSalvar()
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar cliente' : 'Novo cliente'}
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
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Texto rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={erroNome} obrigatorio />
        <Texto
          rotulo="Telefone"
          type="tel"
          inputMode="tel"
          value={tel}
          onChange={(e) => setTel(e.target.value)}
          placeholder="(00) 90000-0000"
        />
        <Texto
          rotulo="E-mail"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Texto rotulo="Endereço" value={end} onChange={(e) => setEnd(e.target.value)} />
        <AreaTexto rotulo="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />
      </div>
    </Modal>
  )
}
