import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useDados } from '../lib/dados'
import {
  aReceber,
  analiseDuzia,
  janelaCusto,
  pendenciasSaude,
  resumoMensal,
  resumoProducao,
  serieProducao,
  taxaPostura,
  totaisMes,
} from '../lib/calculos'
import { dataBR, dinheiro, duzias, hojeISO, numero } from '../lib/formato'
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
import { Aviso, Cabecalho, Selo } from '../componentes/UI'
import { IconeOvo, IconeGalinha, IconeRelogio, IconeSeta } from '../componentes/Icones'

export default function Painel() {
  const { lancamentos, producao, lotes, saude, clientes } = useDados()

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
  const prod = useMemo(() => resumoProducao(producao, hoje), [producao, hoje])
  const serie30 = useMemo(() => serieProducao(producao, 30, hoje), [producao, hoje])
  const pendentes = useMemo(() => aReceber(lancamentos), [lancamentos])
  const alertas = useMemo(() => pendenciasSaude(saude, hoje), [saude, hoje])

  const avesAtivas = useMemo(
    () => lotes.filter((l) => l.status === 'Ativa').reduce((s, l) => s + l.quantidade, 0),
    [lotes],
  )
  const postura = taxaPostura(prod.mediaDia, avesAtivas)

  const janela = useMemo(() => janelaCusto(lancamentos, 90, hoje), [lancamentos, hoje])
  const duziaAnalise = useMemo(
    () => analiseDuzia(lancamentos, producao, janela.de, janela.ate),
    [lancamentos, producao, janela],
  )

  const totalPendente = pendentes.reduce((s, l) => s + Number(l.valor_total), 0)
  const ultimos = lancamentos.slice(0, 6)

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
        {producao.length === 0 && (
          <Link to="/producao" className="block">
            <Aviso tom="info">
              Você ainda não registrou nenhuma produção de ovos. Sem isso não dá para calcular
              postura nem custo por dúzia.
            </Aviso>
          </Link>
        )}
      </div>

      {/* ─── Indicadores ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        <CartaoMetrica
          rotulo="Receita do mês"
          valor={dinheiro(mes.receita)}
          tom="receita"
          detalhe={`${MESES_LONGO[mesAtual - 1]}`}
        />
        <CartaoMetrica
          rotulo="Despesa do mês"
          valor={dinheiro(mes.despesa)}
          tom="despesa"
          detalhe={`${MESES_LONGO[mesAtual - 1]}`}
        />
        <CartaoMetrica
          rotulo="Resultado do mês"
          valor={dinheiro(mes.saldo)}
          tom={mes.saldo >= 0 ? 'receita' : 'despesa'}
          detalhe={mes.saldo >= 0 ? 'lucro' : 'prejuízo'}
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
        <CartaoMetrica
          rotulo="Aves ativas"
          valor={numero(avesAtivas)}
          detalhe={postura != null ? `postura ${numero(postura, 1)}%` : 'sem produção registrada'}
          icone={<IconeGalinha tamanho={14} />}
          para="/plantel"
        />
        <CartaoMetrica
          rotulo="Margem por dúzia"
          valor={duziaAnalise.margem != null ? dinheiro(duziaAnalise.margem) : '—'}
          tom={
            duziaAnalise.margem == null ? 'neutro' : duziaAnalise.margem >= 0 ? 'receita' : 'despesa'
          }
          detalhe={
            duziaAnalise.custoPorDuzia != null
              ? `custo ${dinheiro(duziaAnalise.custoPorDuzia)}`
              : 'sem venda no período'
          }
        />
      </div>

      {/* ─── Dúzia de ovos: custo x preço ──────────────────────────── */}
      <div className="mb-4">
        <PainelDuzia
          a={duziaAnalise}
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
          titulo="Produção de ovos — últimos 30 dias"
          altura={230}
          legenda={
            prod.mediaDia > 0 ? (
              <Legenda itens={[{ cor: COR.receita, texto: `média ${numero(prod.mediaDia, 1)} ovos/dia` }]} />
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
            className="flex items-center gap-1 -my-2 py-2 pl-2 text-xs font-medium text-receita hover:underline"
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
    </>
  )
}
