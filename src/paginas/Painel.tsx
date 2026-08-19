import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { gravar, useDados } from '../lib/dados'
import { mensagemErro } from '../lib/supabase'
import {
  CATEGORIA_OVOS,
  aReceber,
  analiseDuzia,
  coberturaEstoque,
  fonteOvos,
  janelaCusto,
  pendenciasSaude,
  racaoPorDuzia,
  resumoMensal,
  resumoProducao,
  serieProducao,
  taxaPostura,
  totaisMes,
  vendasFrequentes,
  type VendaFrequente,
} from '../lib/calculos'
import {
  arredondar,
  dataBR,
  dinheiro,
  dinheiroCurto,
  duzias,
  hojeISO,
  numero,
  variacaoPct,
} from '../lib/formato'
import { MESES_LONGO } from '../lib/tipos'
import { CartaoMetrica } from '../componentes/Cartoes'
import { PainelDuzia } from '../componentes/PainelDuzia'
import {
  COR,
  GraficoMensal,
  GraficoProducao,
  LEGENDA_FINANCEIRA,
  Legenda,
  Painel as PainelGrafico,
} from '../componentes/Graficos'
import { Aviso, BotaoFlutuante, Cabecalho, Selo, useToast } from '../componentes/UI'
import {
  IconeCarrinho,
  IconeGalinha,
  IconeMais,
  IconeOvo,
  IconeRelogio,
  IconeSeta,
} from '../componentes/Icones'

export default function Painel() {
  const { lancamentos, producao, lotes, saude, clientes, produtos, saldos, movimentacoes, recarregar } =
    useDados()
  const toast = useToast()
  const navegar = useNavigate()
  const [registrando, setRegistrando] = useState<string | null>(null)

  const hoje = hojeISO()
  const anoAtual = Number(hoje.slice(0, 4))
  const mesAtual = Number(hoje.slice(5, 7))

  const mes = useMemo(
    () => totaisMes(lancamentos, anoAtual, mesAtual, 'competencia'),
    [lancamentos, anoAtual, mesAtual],
  )
  const serieMes = useMemo(
    () => resumoMensal(lancamentos, anoAtual, 'competencia'),
    [lancamentos, anoAtual],
  )
  /* Ovos: enquanto não houver contagem de coleta, o número é estimado pelas
     vendas (que já saem em dúzia). Um dia com registro real sempre vence a
     estimativa daquele dia. */
  const ovos = useMemo(() => fonteOvos(producao, lancamentos), [producao, lancamentos])
  const estimado = ovos.origem === 'estimativa'
  // "misto": parte dos dias tem coleta registrada, parte é estimativa pelas
  // vendas. Antes isso era tratado como se fosse tudo contagem real.
  const parcial = ovos.origem === 'misto'
  const prod = useMemo(() => resumoProducao(ovos.porDia, hoje, 30), [ovos, hoje])
  const serie30 = useMemo(() => serieProducao(ovos.porDia, 30, hoje), [ovos, hoje])
  const pendentes = useMemo(() => aReceber(lancamentos), [lancamentos])
  const alertas = useMemo(() => pendenciasSaude(saude, hoje), [saude, hoje])

  const avesAtivas = useMemo(
    () => lotes.filter((l) => l.status === 'Ativa').reduce((s, l) => s + l.quantidade, 0),
    [lotes],
  )
  // média RECENTE (30 dias), a mesma janela do gráfico ao lado. Com a média
  // de todo o histórico, um plantel que cresceu ficava com a postura travada
  // num número do passado.
  const postura = prod.semRegistroRecente ? null : taxaPostura(prod.mediaRecente, avesAtivas)

  const janela = useMemo(() => janelaCusto(lancamentos, 90, hoje), [lancamentos, hoje])
  const duziaAnalise = useMemo(
    () => analiseDuzia(lancamentos, producao, janela.de, janela.ate),
    [lancamentos, producao, janela],
  )

  const totalPendente = arredondar(pendentes.reduce((s, l) => s + Number(l.valor_total), 0))
  const ultimos = lancamentos.slice(0, 6)

  /* ─── Comparação com o mês passado ───────────────────────────────────────
     "Estou melhor que no mês passado?" era impossível de responder sem fazer
     conta na mão em duas telas. */
  const mesPassado = useMemo(() => {
    const a = mesAtual === 1 ? anoAtual - 1 : anoAtual
    const m = mesAtual === 1 ? 12 : mesAtual - 1
    return { ...totaisMes(lancamentos, a, m, 'competencia'), nome: MESES_LONGO[m - 1] }
  }, [lancamentos, anoAtual, mesAtual])

  const variacao = (atual: number, anterior: number) => {
    const v = variacaoPct(atual, anterior)
    if (v == null) return undefined
    const sinal = v > 0 ? '+' : ''
    return `${sinal}${numero(v, 0)}% vs ${mesPassado.nome.toLowerCase()}`
  }

  /* ─── Atalhos de venda ───────────────────────────────────────────────────
     Registrar a venda de sempre custava cerca de doze toques. Aqui vira um. */
  const atalhos = useMemo(() => vendasFrequentes(lancamentos, 60, hoje, 3), [lancamentos, hoje])
  const nomeDe = (id: number | null) =>
    id ? (clientes.find((c) => c.id === id)?.nome ?? null) : null

  async function registrarAtalho(v: VendaFrequente) {
    if (registrando) return
    setRegistrando(v.chave)
    try {
      const id = await gravar.lancamento({
        data: hoje,
        tipo: 'Receita',
        categoria: CATEGORIA_OVOS,
        descricao: v.descricao,
        cliente_id: v.cliente_id,
        quantidade: v.quantidade,
        unidade: v.unidade,
        valor_unitario: arredondar(v.valorUnitario),
        valor_total: arredondar(v.valorTotal),
        forma_pagamento: v.formaPagamento,
        recebido: v.recebido,
        data_recebimento: v.recebido ? hoje : null,
      })
      await recarregar()
      toast.sucesso(
        `Venda de ${dinheiro(v.valorTotal)} registrada hoje.`,
        id
          ? {
              rotulo: 'Desfazer',
              aoClicar: async () => {
                try {
                  await gravar.excluirLancamentos([id])
                  await recarregar()
                } catch (e) {
                  toast.erro(mensagemErro(e))
                }
              },
            }
          : undefined,
      )
    } catch (e) {
      toast.erro(mensagemErro(e))
    } finally {
      setRegistrando(null)
    }
  }

  /* ─── Estoque acabando ──────────────────────────────────────────────── */
  const acabando = useMemo(
    () => coberturaEstoque(saldos, movimentacoes, 60, hoje).filter((c) => c.urgente),
    [saldos, movimentacoes, hoje],
  )

  /* ─── Ração por dúzia ────────────────────────────────────────────────
     É o custo que manda numa criação de poedeiras, e o sistema já tinha os
     dois lados da conta: o dinheiro (categoria Ração) e os quilos (saídas de
     estoque). Faltava dividir um pelo outro. */
  const racao = useMemo(
    () => racaoPorDuzia(lancamentos, produtos, movimentacoes, avesAtivas, janela.de, janela.ate),
    [lancamentos, produtos, movimentacoes, avesAtivas, janela],
  )

  return (
    <>
      <Cabecalho
        titulo="Painel"
        subtitulo={`${MESES_LONGO[mesAtual - 1]} de ${anoAtual} · hoje ${dataBR(hoje)}`}
      />

      {/* ─── Alertas que exigem ação ────────────────────────────────── */}
      <div className="space-y-2 mb-4">
        {alertas.length > 0 && (
          <Link to="/saude" className="block">
            <Aviso tom="atencao">
              <span className="font-semibold">
                {alertas.length}{' '}
                {alertas.length === 1 ? 'aplicação pendente' : 'aplicações pendentes'}
              </span>
              {' — '}
              {alertas
                .slice(0, 2)
                .map((a) => `${a.registro.produto ?? a.registro.tipo ?? 'tratamento'}${a.situacao === 'atrasada' ? ` (${Math.abs(a.dias)} d atrasada)` : ' (hoje)'}`)
                .join(', ')}
              {alertas.length > 2 && ` e mais ${alertas.length - 2}`}
            </Aviso>
          </Link>
        )}
        {acabando.length > 0 && (
          <Link to="/estoque" className="block">
            <Aviso tom="atencao">
              <span className="font-semibold">Comprar em breve</span>
              {' — '}
              {acabando
                .slice(0, 3)
                .map((c) => `${c.produto.nome}: acaba em ${dataBR(c.dataFim)}`)
                .join(' · ')}
            </Aviso>
          </Link>
        )}
        {(estimado || parcial) && ovos.temEstimativa && (
          <Link to="/producao" className="block">
            <Aviso tom="info">
              {parcial ? (
                <>
                  Nos dias <strong>sem coleta registrada</strong> os ovos são estimados pelas
                  vendas (dúzias × 12). Nos dias com registro, vale o número contado.
                </>
              ) : (
                <>
                  Os ovos estão <strong>estimados pelas vendas</strong> (dúzias × 12). Registre a
                  coleta para ter o número real e ver o que sobra ou quebra.
                </>
              )}
            </Aviso>
          </Link>
        )}
      </div>

      {/* ─── Atalhos: a venda de sempre, em um toque ─────────────────── */}
      {atalhos.length > 0 && (
        <section className="cartao p-3.5 mb-4">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-ok/15 text-ok-ink">
              <IconeCarrinho tamanho={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink">Vender de novo</h2>
              <p className="text-xs text-mudo">
                Registra com a data de hoje. Dá para desfazer logo em seguida.
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {atalhos.map((v) => (
              <button
                key={v.chave}
                type="button"
                disabled={registrando !== null}
                onClick={() => void registrarAtalho(v)}
                className="rounded-xl border border-borda bg-superficie2 px-3 py-2.5 text-left min-h-11 hover:border-receita disabled:opacity-50"
              >
                <span className="block text-sm font-semibold text-ink truncate">
                  {nomeDe(v.cliente_id) ?? 'Sem cliente'}
                </span>
                <span className="block text-xs text-mudo truncate">
                  {numero(v.quantidade, 0)} {v.unidade} · {dinheiro(v.valorTotal)}
                </span>
                <span className="block text-xs text-receita-ink mt-0.5">
                  {registrando === v.chave ? 'Registrando…' : `${v.vezes}× nos últimos 60 dias`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ─── Indicadores ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        <CartaoMetrica
          rotulo="Receita do mês"
          valor={dinheiro(mes.receita)}
          tom="receita"
          detalhe={variacao(mes.receita, mesPassado.receita) ?? MESES_LONGO[mesAtual - 1]}
        />
        <CartaoMetrica
          rotulo="Despesa do mês"
          valor={dinheiro(mes.despesa)}
          tom="despesa"
          detalhe={variacao(mes.despesa, mesPassado.despesa) ?? MESES_LONGO[mesAtual - 1]}
        />
        <CartaoMetrica
          rotulo="Resultado do mês"
          valor={dinheiro(mes.saldo)}
          tom={mes.saldo >= 0 ? 'receita' : 'despesa'}
          detalhe={
            mesPassado.saldo !== 0
              ? `${mesPassado.nome.slice(0, 3).toLowerCase()}: ${dinheiroCurto(mesPassado.saldo)}`
              : mes.saldo >= 0
                ? 'lucro'
                : 'prejuízo'
          }
        />
        <CartaoMetrica
          rotulo="A receber"
          valor={dinheiro(totalPendente)}
          tom={totalPendente > 0 ? 'atencao' : 'neutro'}
          detalhe={`${pendentes.length} ${pendentes.length === 1 ? 'venda' : 'vendas'}`}
          icone={<IconeRelogio tamanho={14} />}
          para="/a-receber"
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        {estimado || parcial ? (
          /* Sem registro de coleta em todos os dias, "hoje" seria zero na
             maioria das vezes, porque a venda acontece a cada 2 ou 3 dias.
             A média diz mais. */
          <>
            <CartaoMetrica
              rotulo="Ovos no mês"
              valor={numero(prod.mes)}
              detalhe={parcial ? 'coleta + estimativa' : 'estimado pelas vendas'}
              icone={<IconeOvo tamanho={14} />}
              para="/producao"
            />
            <CartaoMetrica
              rotulo="Média por dia"
              valor={prod.semRegistroRecente ? '—' : numero(prod.mediaRecente, 1)}
              detalhe={
                prod.semRegistroRecente
                  ? 'sem registro nos últimos 30 dias'
                  : `últimos ${prod.janelaDias} dias`
              }
              icone={<IconeOvo tamanho={14} />}
              para="/producao"
            />
          </>
        ) : (
          <>
            <CartaoMetrica
              rotulo="Ovos hoje"
              valor={numero(prod.hoje)}
              // só mostra a conversão quando ela acrescenta algo (abaixo de uma
              // dúzia o texto seria só o mesmo número repetido)
              detalhe={prod.hoje >= 12 ? duzias(prod.hoje) : undefined}
              icone={<IconeOvo tamanho={14} />}
              para="/producao"
            />
            <CartaoMetrica
              rotulo="Ovos no mês"
              valor={numero(prod.mes)}
              detalhe={prod.mes >= 12 ? duzias(prod.mes) : undefined}
              icone={<IconeOvo tamanho={14} />}
              para="/producao"
            />
          </>
        )}
        <CartaoMetrica
          rotulo="Aves ativas"
          valor={numero(avesAtivas)}
          detalhe={
            postura != null
              ? `postura ${numero(postura, 1)}%${estimado || parcial ? ' est.' : ''}`
              : prod.semRegistroRecente
                ? 'sem venda nem coleta há 30 dias'
                : 'sem dados de postura'
          }
          icone={<IconeGalinha tamanho={14} />}
          para="/plantel"
        />
        <CartaoMetrica
          rotulo="Margem por dúzia"
          valor={
            duziaAnalise.confiavel && duziaAnalise.margem != null
              ? dinheiro(duziaAnalise.margem)
              : '—'
          }
          tom={
            !duziaAnalise.confiavel || duziaAnalise.margem == null
              ? 'neutro'
              : duziaAnalise.margem >= 0
                ? 'receita'
                : 'despesa'
          }
          detalhe={
            !duziaAnalise.confiavel
              ? 'poucas vendas no período'
              : duziaAnalise.custoPorDuzia != null
                ? `custo ${dinheiro(duziaAnalise.custoPorDuzia)}`
                : 'sem venda no período'
          }
        />
      </div>

      {/* ─── Dúzia de ovos: custo x preço ──────────────────────────── */}
      <div className="mb-4">
        <PainelDuzia
          a={duziaAnalise}
          racao={racao}
          periodo={
            janela.desdeAPrimeiraVenda
              ? `Desde a 1ª venda, em ${dataBR(janela.de)}`
              : `Últimos 90 dias · desde ${dataBR(janela.de)}`
          }
        />
      </div>

      {/* ─── Gráficos ──────────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-2 gap-3 mb-4">
        <PainelGrafico
          titulo={`Receitas e despesas — ${anoAtual}`}
          altura={230}
          legenda={<Legenda itens={LEGENDA_FINANCEIRA} />}
        >
          <GraficoMensal dados={serieMes} />
        </PainelGrafico>

        <PainelGrafico
          titulo={`${estimado ? 'Ovos vendidos' : parcial ? 'Ovos (coleta + estimativa)' : 'Produção de ovos'} — últimos 30 dias`}
          altura={230}
          legenda={
            prod.mediaRecente > 0 ? (
              <Legenda
                itens={[
                  {
                    cor: COR.receita,
                    texto: `média ${numero(prod.mediaRecente, 1)} ovos/dia${estimado || parcial ? ' (estimado)' : ''}`,
                  },
                ]}
              />
            ) : undefined
          }
        >
          <GraficoProducao dados={serie30} />
        </PainelGrafico>
      </div>

      {/* ─── Últimos lançamentos ───────────────────────────────────── */}
      <section className="cartao overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-borda">
          <h3 className="text-sm font-semibold text-ink">Últimos lançamentos</h3>
          <Link
            to="/lancamentos"
            className="flex items-center gap-1 -my-2 min-h-11 py-2 pl-2 text-xs font-medium text-receita-ink hover:underline"
          >
            Ver todos <IconeSeta tamanho={13} />
          </Link>
        </div>
        {ultimos.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-mudo">Nenhum lançamento ainda.</p>
        ) : (
          <ul className="divide-y divide-borda">
            {ultimos.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 grow">
                  <p className="text-sm text-ink truncate">{l.descricao || l.categoria}</p>
                  <p className="text-xs text-mudo truncate">
                    {dataBR(l.data)} · {l.categoria}
                    {clientes.find((c) => c.id === l.cliente_id)
                      ? ` · ${clientes.find((c) => c.id === l.cliente_id)!.nome}`
                      : ''}
                  </p>
                </div>
                {l.tipo === 'Receita' && !l.recebido && <Selo tom="atencao">A receber</Selo>}
                <p
                  className={`text-sm font-semibold tabular shrink-0 ${
                    l.tipo === 'Receita' ? 'text-receita' : 'text-despesa'
                  }`}
                >
                  {l.tipo === 'Receita' ? '+' : '−'} {dinheiro(Number(l.valor_total))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Nova venda direto do painel: era a tela onde o dia começa e a única
          sem atalho para a ação mais repetida do sistema. */}
      <BotaoFlutuante
        aoClicar={() => navegar('/lancamentos', { state: { novaVenda: true } })}
        rotulo="Nova venda"
      >
        <IconeMais tamanho={26} />
      </BotaoFlutuante>

      {toast.elemento}
    </>
  )
}
