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
  paraCampo,
  paraNumero,
  quantidade as fmtQtd,
} from '../lib/formato'
import { coberturaEstoque } from '../lib/calculos'
import {
  CATEGORIAS_ESTOQUE,
  UNIDADES,
  type EstoqueProduto,
  type TipoMov,
} from '../lib/tipos'
import { BotaoIcone, CartaoMetrica, ItemLista, Lista } from '../componentes/Cartoes'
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
import { IconeLapis, IconeLixeira, IconeMais } from '../componentes/Icones'

export default function Estoque() {
  const { saldos, produtos, movimentacoes, recarregar } = useDados()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()

  const [aba, setAba] = useState<'saldo' | 'mov'>('saldo')
  const [formMov, setFormMov] = useState(false)
  const [formProduto, setFormProduto] = useState<EstoqueProduto | null | false>(false)

  /* §5.11 da análise: a unidade agora pertence ao produto, então o mesmo item
     não se parte mais em duas linhas (uma em "kg", outra em "saco").
     E o valor mostrado é o do estoque ATUAL (saldo × custo médio), não o
     total histórico comprado como na versão antiga. */
  const valorTotal = useMemo(
    () => saldos.reduce((s, p) => s + Math.max(0, Number(p.saldo)) * Number(p.custo_medio), 0),
    [saldos],
  )
  const negativos = saldos.filter((p) => Number(p.saldo) < 0)
  const baixos = saldos.filter(
    (p) => Number(p.estoque_minimo) > 0 && Number(p.saldo) >= 0 && Number(p.saldo) <= Number(p.estoque_minimo),
  )

  /* Quantos dias ainda dá, pelo consumo real dos últimos 60 dias. É mais
     útil que o "estoque mínimo", que exige adivinhar o número certo e só
     avisa quando já chegou no fundo. */
  const cobertura = useMemo(
    () => coberturaEstoque(saldos, movimentacoes, 60),
    [saldos, movimentacoes],
  )
  const acabando = cobertura.filter((c) => c.diasRestantes != null && c.diasRestantes <= 14)

  const nomeProduto = (id: number) => produtos.find((p) => p.id === id)?.nome ?? '—'
  const unidadeProduto = (id: number) => produtos.find((p) => p.id === id)?.unidade ?? ''

  async function excluirMov(id: number, rotulo: string) {
    const ok = await confirmar('Excluir movimentação', rotulo, { rotuloOk: 'Excluir', perigo: true })
    if (!ok) return
    try {
      await gravar.excluirMovimentacao(id)
      await recarregar()
      toast.sucesso('Movimentação excluída.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  async function excluirProduto(p: EstoqueProduto) {
    const n = movimentacoes.filter((m) => m.produto_id === p.id).length
    const ok = await confirmar(
      'Excluir produto',
      n > 0
        ? `“${p.nome}” tem ${n} ${n === 1 ? 'movimentação' : 'movimentações'} que serão apagadas junto.`
        : `Excluir “${p.nome}”?`,
      { rotuloOk: 'Excluir', perigo: true },
    )
    if (!ok) return
    try {
      await gravar.excluirProduto(p.id)
      await recarregar()
      toast.sucesso('Produto excluído.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Estoque"
        subtitulo={`${produtos.length} ${produtos.length === 1 ? 'produto' : 'produtos'}`}
        acao={
          <>
            <button className="btn btn-neutro hidden md:inline-flex" onClick={() => setFormProduto(null)}>
              Novo produto
            </button>
            <button
              className="btn btn-primario hidden md:inline-flex"
              onClick={() => setFormMov(true)}
              disabled={produtos.length === 0}
            >
              <IconeMais tamanho={17} /> Movimentar
            </button>
          </>
        }
      />

      {negativos.length > 0 && (
        <div className="mb-3">
          <Aviso tom="erro">
            <p className="font-semibold">Saldo negativo</p>
            <p className="mt-0.5 text-xs opacity-90">
              {negativos.map((p) => `${p.nome} (${fmtQtd(Number(p.saldo))} ${p.unidade})`).join(' · ')} —
              saiu mais do que entrou. Confira as movimentações.
            </p>
          </Aviso>
        </div>
      )}
      {baixos.length > 0 && (
        <div className="mb-3">
          <Aviso tom="atencao">
            Estoque baixo: {baixos.map((p) => `${p.nome} (${fmtQtd(Number(p.saldo))} ${p.unidade})`).join(' · ')}
          </Aviso>
        </div>
      )}
      {acabando.length > 0 && (
        <div className="mb-3">
          <Aviso tom="atencao">
            <p className="font-semibold">Vai acabar em breve</p>
            <ul className="mt-1 space-y-0.5 text-xs opacity-90">
              {acabando.map((c) => (
                <li key={c.produto.id}>
                  <strong>{c.produto.nome}</strong>: {fmtQtd(Number(c.produto.saldo))}{' '}
                  {c.produto.unidade} — dá para {c.diasRestantes}{' '}
                  {c.diasRestantes === 1 ? 'dia' : 'dias'}, acaba em {dataBR(c.dataFim)}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs opacity-75">
              Conta feita pelo consumo médio das saídas dos últimos 60 dias.
            </p>
          </Aviso>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <CartaoMetrica rotulo="Produtos" valor={String(produtos.length)} />
        <CartaoMetrica
          rotulo="Valor em estoque"
          valor={dinheiro(valorTotal)}
          detalhe="saldo × custo médio"
        />
      </div>

      <div className="mb-3">
        <Abas
          valor={aba}
          aoMudar={setAba}
          abas={[
            { id: 'saldo', texto: 'Saldo atual' },
            { id: 'mov', texto: 'Movimentações', contagem: movimentacoes.length },
          ]}
        />
      </div>

      {aba === 'saldo' ? (
        saldos.length === 0 ? (
          <Vazio
            titulo="Nenhum produto cadastrado"
            descricao="Cadastre ração, embalagens e insumos para acompanhar o que tem em estoque."
            acao={
              <button className="btn btn-primario" onClick={() => setFormProduto(null)}>
                <IconeMais tamanho={17} /> Novo produto
              </button>
            }
          />
        ) : (
          <Lista>
            {saldos.map((p) => {
              const saldo = Number(p.saldo)
              return (
                <ItemLista key={p.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{p.nome}</p>
                      <p className="text-xs text-mudo mt-0.5">
                        {p.categoria || 'sem categoria'} · custo médio{' '}
                        {dinheiro(Number(p.custo_medio))}/{p.unidade}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={classes(
                          'font-bold tabular',
                          saldo < 0 ? 'text-despesa' : 'text-ink',
                        )}
                      >
                        {fmtQtd(saldo)} {p.unidade}
                      </p>
                      <p className="text-xs text-mudo">
                        {dinheiro(Math.max(0, saldo) * Number(p.custo_medio))}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {saldo < 0 && <Selo tom="critico">Negativo</Selo>}
                    {(() => {
                      const c = cobertura.find((x) => x.produto.id === p.id)
                      return c?.diasRestantes != null ? (
                        <Selo tom={c.urgente ? 'atencao' : 'neutro'}>
                          {c.diasRestantes} {c.diasRestantes === 1 ? 'dia' : 'dias'}
                        </Selo>
                      ) : null
                    })()}
                    <button
                      onClick={() => setFormProduto(produtos.find((x) => x.id === p.id) ?? null)}
                      className="text-xs text-mudo hover:text-ink flex items-center gap-1 min-h-11 pr-2"
                    >
                      <IconeLapis tamanho={13} /> editar produto
                    </button>
                    <button
                      onClick={() => void excluirProduto(p)}
                      className="text-xs text-mudo hover:text-critico-ink flex items-center gap-1 ml-auto min-h-11 pl-2"
                    >
                      <IconeLixeira tamanho={13} /> excluir
                    </button>
                  </div>
                </ItemLista>
              )
            })}
          </Lista>
        )
      ) : movimentacoes.length === 0 ? (
        <Vazio titulo="Nenhuma movimentação" descricao="Registre entradas e saídas dos seus insumos." />
      ) : (
        <Lista>
          {movimentacoes.map((m) => (
            <ItemLista key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">{nomeProduto(m.produto_id)}</p>
                  <p className="text-xs text-mudo mt-0.5">
                    {dataBR(m.data)}
                    {m.observacoes ? ` · ${m.observacoes}` : ''}
                  </p>
                  <div className="mt-1.5">
                    {m.tipo === 'Entrada' ? (
                      <Selo tom="receita">Entrada</Selo>
                    ) : (
                      <Selo tom="neutro">Saída</Selo>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={classes(
                      'font-bold tabular',
                      m.tipo === 'Entrada' ? 'text-receita' : 'text-ink2',
                    )}
                  >
                    {m.tipo === 'Entrada' ? '+' : '−'} {fmtQtd(Number(m.quantidade))}{' '}
                    {unidadeProduto(m.produto_id)}
                  </p>
                  {m.custo_unitario != null && (
                    <p className="text-xs text-mudo">{dinheiro(Number(m.custo_unitario))}/un</p>
                  )}
                  <div className="mt-1 flex justify-end">
                    <BotaoIcone
                      rotulo="Excluir movimentação"
                      tom="perigo"
                      aoClicar={() =>
                        void excluirMov(
                          m.id,
                          `${m.tipo} de ${fmtQtd(Number(m.quantidade))} ${unidadeProduto(m.produto_id)} de ${nomeProduto(m.produto_id)} em ${dataBR(m.data)}.`,
                        )
                      }
                    >
                      <IconeLixeira tamanho={15} />
                    </BotaoIcone>
                  </div>
                </div>
              </div>
            </ItemLista>
          ))}
        </Lista>
      )}

      <BotaoFlutuante
        aoClicar={() => (produtos.length === 0 ? setFormProduto(null) : setFormMov(true))}
        rotulo={produtos.length === 0 ? 'Novo produto' : 'Nova movimentação'}
      >
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {formProduto !== false && (
        <FormProduto
          inicial={formProduto}
          aoFechar={() => setFormProduto(false)}
          aoSalvar={async () => {
            await recarregar()
            setFormProduto(false)
            toast.sucesso('Produto salvo.')
          }}
        />
      )}

      {formMov && (
        <FormMovimentacao
          aoFechar={() => setFormMov(false)}
          aoSalvar={async () => {
            await recarregar()
            setFormMov(false)
            toast.sucesso('Movimentação registrada.')
          }}
        />
      )}

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}

function FormProduto({
  inicial,
  aoFechar,
  aoSalvar,
}: {
  inicial: EstoqueProduto | null
  aoFechar: () => void
  aoSalvar: () => Promise<void>
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [categoria, setCategoria] = useState(inicial?.categoria ?? 'Ração')
  const [unidade, setUnidade] = useState(inicial?.unidade ?? 'kg')
  // paraCampo, não String(): String(2.5) = "2.5" e ao salvar virava 25
  const [minimo, setMinimo] = useState(paraCampo(inicial?.estoque_minimo))
  const [erro, setErro] = useState<string | null>(null)
  const [erroNome, setErroNome] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const { movimentacoes } = useDados()
  const nMovs = inicial ? movimentacoes.filter((m) => m.produto_id === inicial.id).length : 0
  const trocouUnidade = !!inicial && unidade !== inicial.unidade

  async function salvar() {
    if (salvando) return
    setErro(null)
    if (!nome.trim()) return setErroNome('Informe o nome do produto.')
    setErroNome(null)
    setSalvando(true)
    try {
      await gravar.produto(
        {
          nome: nome.trim(),
          categoria,
          unidade,
          estoque_minimo: paraNumero(minimo) ?? 0,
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
      titulo={inicial ? 'Editar produto' : 'Novo produto'}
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
        <Texto
          rotulo="Nome do produto"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: Milho, Ração postura"
          erro={erroNome}
          obrigatorio
        />
        <div className="grid grid-cols-2 gap-3">
          <Selecao
            rotulo="Categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            opcoes={CATEGORIAS_ESTOQUE}
          />
          <Selecao
            rotulo="Unidade"
            value={unidade}
            onChange={(e) => setUnidade(e.target.value)}
            opcoes={UNIDADES}
            dica="Fixa para o produto."
          />
        </div>
        <CampoNumero
          rotulo="Estoque mínimo"
          valor={minimo}
          aoMudar={setMinimo}
          sufixo={unidade}
          placeholder="0"
          dica="Avisa quando o saldo chegar nesse nível. Deixe vazio para não avisar."
        />
        {trocouUnidade && nMovs > 0 && (
          <Aviso tom="atencao">
            Trocar a unidade não converte nada: as {nMovs}{' '}
            {nMovs === 1 ? 'movimentação já registrada passa' : 'movimentações já registradas passam'}{' '}
            a ser lidas em <strong>{unidade}</strong> em vez de{' '}
            <strong>{inicial?.unidade}</strong>, e o custo médio muda junto.
          </Aviso>
        )}
        <div className="rounded-xl border border-borda bg-superficie2/50 px-3.5 py-2.5 text-xs text-mudo">
          A unidade é única por produto. Se você compra em saco e usa em kg, cadastre em kg e
          converta na entrada — assim o saldo nunca se divide em duas linhas.
        </div>
      </div>
    </Modal>
  )
}

function FormMovimentacao({
  aoFechar,
  aoSalvar,
}: {
  aoFechar: () => void
  aoSalvar: () => Promise<void>
}) {
  const { produtos, saldos } = useDados()
  const [produtoId, setProdutoId] = useState(String(produtos[0]?.id ?? ''))
  const [tipo, setTipo] = useState<TipoMov>('Entrada')
  const [data, setData] = useState(hojeISO())
  const [qtd, setQtd] = useState('')
  const [custo, setCusto] = useState('')
  const [obs, setObs] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const produto = produtos.find((p) => String(p.id) === produtoId)
  const saldoAtual = Number(saldos.find((s) => String(s.id) === produtoId)?.saldo ?? 0)
  const q = paraNumero(qtd) ?? 0
  const saldoDepois = tipo === 'Entrada' ? saldoAtual + q : saldoAtual - q

  async function salvar() {
    if (salvando) return
    const e: Record<string, string> = {}
    if (!produtoId) e.produto = 'Escolha o produto.'
    if (!dataValida(data)) e.data = 'Data inválida.'
    else if (dataNoFuturo(data)) e.data = 'A data não pode ser no futuro.'
    const n = paraNumero(qtd)
    if (n == null || n <= 0) e.qtd = 'Informe uma quantidade maior que zero.'
    const c = paraNumero(custo)
    if (tipo === 'Entrada') {
      // Entrada sem custo entrava como R$ 0,00 no numerador do custo médio,
      // mas a quantidade contava no denominador — e o custo médio do produto
      // ficava permanentemente pela metade.
      if (!custo.trim()) e.custo = 'Informe quanto custou a unidade.'
      else if (c == null || c < 0) e.custo = 'Custo inválido.'
    }
    setErros(e)
    if (Object.keys(e).length) return

    setSalvando(true)
    try {
      await gravar.movimentacao({
        produto_id: Number(produtoId),
        data,
        tipo,
        quantidade: n!,
        custo_unitario: tipo === 'Entrada' ? paraNumero(custo) : null,
        observacoes: obs.trim() || null,
      })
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
      titulo="Nova movimentação"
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

        <Selecao
          rotulo="Produto"
          value={produtoId}
          onChange={(e) => setProdutoId(e.target.value)}
          opcoes={produtos.map((p) => ({ valor: String(p.id), texto: `${p.nome} (${p.unidade})` }))}
          erro={erros.produto}
          obrigatorio
        />

        <div>
          <span className="rotulo">Movimento</span>
          <div className="grid grid-cols-2 gap-2">
            {(['Entrada', 'Saída'] as TipoMov[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                aria-pressed={tipo === t}
                className={classes(
                  'rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition-colors',
                  tipo === t
                    ? t === 'Entrada'
                      ? 'border-receita bg-receita/15 text-receita-ink'
                      : 'border-borda-forte bg-elevado text-ink'
                    : 'border-borda bg-superficie2 text-mudo',
                )}
              >
                {t === 'Entrada' ? 'Entrada (comprei)' : 'Saída (usei)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Texto
            rotulo="Data"
            type="date"
            max={hojeISO()}
            value={data}
            onChange={(e) => setData(e.target.value)}
            erro={erros.data}
          />
          <CampoNumero
            rotulo={`Quantidade${produto ? ` (${produto.unidade})` : ''}`}
            valor={qtd}
            aoMudar={setQtd}
            sufixo={produto?.unidade}
            erro={erros.qtd}
            obrigatorio
          />
        </div>

        {tipo === 'Entrada' && (
          <CampoNumero
            rotulo="Custo unitário"
            valor={custo}
            aoMudar={setCusto}
            moeda
            prefixo="R$"
            placeholder="2,50"
            erro={erros.custo}
            obrigatorio
            dica="Entra na conta do custo médio do estoque."
          />
        )}

        {produto && q > 0 && (
          <div
            className={classes(
              'rounded-xl border px-3.5 py-2.5 text-sm',
              saldoDepois < 0
                ? 'border-critico/50 bg-critico/10 text-critico-ink'
                : 'border-borda bg-superficie2/50 text-mudo',
            )}
          >
            Saldo: {fmtQtd(saldoAtual)} → <strong>{fmtQtd(saldoDepois)}</strong> {produto.unidade}
            {saldoDepois < 0 && ' — vai ficar negativo.'}
          </div>
        )}

        <AreaTexto rotulo="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />

        <div className="rounded-xl border border-borda bg-superficie2/50 px-3.5 py-2.5 text-xs text-mudo">
          Estoque controla a quantidade física. Para o dinheiro entrar no DRE, registre a compra
          também em <strong className="text-ink2">Lançamentos</strong>.
        </div>
      </div>
    </Modal>
  )
}
