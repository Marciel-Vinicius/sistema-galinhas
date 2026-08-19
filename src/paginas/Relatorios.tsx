import { useMemo, useState } from 'react'
import { useDados } from '../lib/dados'
import {
  analiseDuzia,
  anosComDados,
  doAno,
  fonteOvos,
  janelaCusto,
  porCategoria,
  resumoMensal,
  serieDuziaMensal,
  type Regime,
} from '../lib/calculos'
import { classes, dataBR, dinheiro, duzias, numero } from '../lib/formato'
import { MESES_CURTO } from '../lib/tipos'
import { PainelDuzia } from '../componentes/PainelDuzia'
import { CartaoMetrica } from '../componentes/Cartoes'
import {
  COR,
  GraficoCategorias,
  GraficoCustoPreco,
  GraficoMensal,
  GraficoProducaoMensal,
  GraficoResultado,
  LEGENDA_DUZIA,
  LEGENDA_FINANCEIRA,
  Legenda,
  Painel as PainelGrafico,
} from '../componentes/Graficos'
import { Cabecalho, Selecao, Vazio } from '../componentes/UI'

export default function Relatorios() {
  const { lancamentos, producao } = useDados()

  // §5.12: a versão antiga fixava o ano corrente e não tinha seletor.
  const anos = useMemo(() => anosComDados(lancamentos, producao), [lancamentos, producao])
  const [ano, setAno] = useState(anos[0] ?? new Date().getFullYear())
  const [regime, setRegime] = useState<Regime>('competencia')

  const doAnoSel = useMemo(() => doAno(lancamentos, ano, regime), [lancamentos, ano, regime])
  const mensal = useMemo(() => resumoMensal(lancamentos, ano, regime), [lancamentos, ano, regime])

  const receitas = useMemo(
    () => porCategoria(doAnoSel.filter((l) => l.tipo === 'Receita')).slice(0, 10),
    [doAnoSel],
  )
  const despesas = useMemo(
    () => porCategoria(doAnoSel.filter((l) => l.tipo === 'Despesa')).slice(0, 10),
    [doAnoSel],
  )

  // ovos: coleta registrada quando existe, senão estimativa pelas vendas
  const ovos = useMemo(() => fonteOvos(producao, lancamentos), [producao, lancamentos])
  // "misto" também é estimativa em parte dos dias — antes caía no ramo de
  // "tudo contado" e o cartão dizia "Ovos produzidos" para um número que
  // vinha das vendas.
  const ovosEstimados = ovos.origem === 'estimativa' || ovos.origem === 'misto'
  const ovosParcial = ovos.origem === 'misto'

  const ovosMes = useMemo(() => {
    const m = new Map<number, number>()
    for (const [d, q] of ovos.porDia) {
      if (Number(d.slice(0, 4)) !== ano) continue
      const mm = Number(d.slice(5, 7))
      m.set(mm, (m.get(mm) ?? 0) + q)
    }
    return Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, ovos: m.get(i + 1) ?? 0 }))
  }, [ovos, ano])

  const totalOvos = ovosMes.reduce((s, x) => s + x.ovos, 0)

  // Dúzias vêm das próprias vendas — não dependem do registro de postura.
  const janela = useMemo(() => janelaCusto(lancamentos, 90), [lancamentos])
  const duziaJanela = useMemo(
    () => analiseDuzia(lancamentos, producao, janela.de, janela.ate),
    [lancamentos, producao, janela],
  )
  const duziaAno = useMemo(
    () => analiseDuzia(lancamentos, producao, `${ano}-01-01`, `${ano}-12-31`),
    [lancamentos, producao, ano],
  )
  const serieDuzia = useMemo(
    () => serieDuziaMensal(lancamentos, producao, ano),
    [lancamentos, producao, ano],
  )
  const mesesComDuzia = serieDuzia.filter((m) => m.custoPorDuzia != null)

  const receitaTotal = mensal.reduce((s, m) => s + m.receita, 0)
  const despesaTotal = mensal.reduce((s, m) => s + m.despesa, 0)
  const resultado = receitaTotal - despesaTotal


  if (lancamentos.length === 0 && producao.length === 0) {
    return (
      <>
        <Cabecalho titulo="Relatórios" />
        <Vazio titulo="Ainda não há dados" descricao="Registre lançamentos e produção para ver os gráficos." />
      </>
    )
  }

  return (
    <>
      <Cabecalho titulo="Relatórios" subtitulo={`Análise de ${ano}`} />

      <div className="cartao p-3 mb-4 grid gap-3 sm:grid-cols-2">
        <Selecao
          rotulo="Ano"
          value={String(ano)}
          onChange={(e) => setAno(Number(e.target.value))}
          opcoes={anos.map((a) => ({ valor: String(a), texto: String(a) }))}
        />
        <div>
          <span className="rotulo">Regime</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['competencia', 'Competência'],
                ['caixa', 'Caixa'],
              ] as [Regime, string][]
            ).map(([id, txt]) => (
              <button
                key={id}
                onClick={() => setRegime(id)}
                aria-pressed={regime === id}
                className={classes(
                  'rounded-lg border px-2 py-2.5 text-sm font-semibold transition-colors',
                  regime === id
                    ? 'border-receita bg-receita/15 text-receita-ink'
                    : 'border-borda bg-superficie2 text-ink2',
                )}
              >
                {txt}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
        <CartaoMetrica rotulo="Receita do ano" valor={dinheiro(receitaTotal)} tom="receita" />
        <CartaoMetrica rotulo="Despesa do ano" valor={dinheiro(despesaTotal)} tom="despesa" />
        <CartaoMetrica
          rotulo="Resultado"
          valor={dinheiro(resultado)}
          tom={resultado >= 0 ? 'receita' : 'despesa'}
        />
        <CartaoMetrica
          rotulo={ovosEstimados ? 'Ovos vendidos' : 'Ovos produzidos'}
          valor={numero(totalOvos)}
          detalhe={
            totalOvos === 0
              ? 'sem registro'
              : ovosParcial
                ? 'coleta + estimativa'
                : ovosEstimados
                  ? 'estimado pelas vendas'
                  : duzias(totalOvos)
          }
        />
      </div>

      {/* ─── Dúzia de ovos: o número que diz se o negócio fecha ────────
          Este bloco sempre usa a DATA DA VENDA. O seletor de regime acima
          muda os cartões e os gráficos, mas não muda o custo por dúzia — sem
          este aviso, a tela mostrava dois valores de receita diferentes e
          nada explicava por quê. */}
      <div className="space-y-3 mb-4">
        {regime === 'caixa' && duziaJanela.duziasVendidas > 0 && (
          <p className="px-1 text-xs text-mudo">
            Os números de dúzia abaixo usam sempre a <strong>data da venda</strong>, mesmo com o
            regime de caixa selecionado — custo e produção acontecem quando a venda acontece, não
            quando o dinheiro entra.
          </p>
        )}
        <PainelDuzia
          a={duziaJanela}
          titulo="Dúzia de ovos — situação atual"
          periodo={
            janela.desdeAPrimeiraVenda
              ? `Desde a 1ª venda, em ${dataBR(janela.de)}`
              : `Últimos 90 dias · desde ${dataBR(janela.de)}`
          }
          compacto
        />

        {duziaAno.duziasVendidas > 0 && (
          <div className="cartao p-4">
            <h3 className="text-sm font-semibold text-ink">Ano de {ano} inteiro</h3>
            <p className="text-xs text-mudo mt-0.5 mb-3">
              Inclui os meses anteriores à postura, quando havia custo e nenhuma dúzia para
              vender — por isso o valor fica bem acima do custo do dia a dia.
            </p>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-xs text-mudo">Dúzias vendidas</dt>
                <dd className="font-bold text-ink tabular">{numero(duziaAno.duziasVendidas, 1)}</dd>
              </div>
              <div>
                <dt className="text-xs text-mudo">Custo total</dt>
                <dd className="font-bold text-despesa tabular whitespace-nowrap">
                  {dinheiro(duziaAno.custo)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mudo">Custo por dúzia</dt>
                <dd className="font-bold text-despesa tabular whitespace-nowrap">
                  {duziaAno.custoPorDuzia != null ? dinheiro(duziaAno.custoPorDuzia) : '—'}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {mesesComDuzia.length > 1 && (
          <PainelGrafico
            titulo="Custo e preço por dúzia, mês a mês"
            altura={240}
            legenda={<Legenda itens={LEGENDA_DUZIA} />}
          >
            <GraficoCustoPreco dados={serieDuzia} />
          </PainelGrafico>
        )}

        {serieDuzia.some((m) => m.duzias > 0 && !m.confiavel) && (
          <p className="px-1 text-xs text-mudo">
            Meses com pouquíssima venda ficam sem custo por dúzia: todo o custo fixo do mês
            cairia sobre uma ou duas dúzias e o gráfico ficaria ilegível para os outros meses.
          </p>
        )}

        {/* No celular a tabela de 5 colunas obrigava a rolar de lado dentro
            do cartão; todas as outras telas já tinham a versão em lista. */}
        {mesesComDuzia.length > 0 && (
          <div className="md:hidden space-y-2">
            {mesesComDuzia.map((m) => (
              <div key={m.mes} className="cartao p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-semibold text-ink capitalize">{MESES_CURTO[m.mes - 1]}</p>
                  <p className="text-xs text-mudo">{numero(m.duzias, 1)} dz</p>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div className="min-w-0">
                    <dt className="text-mudo">Custo/dz</dt>
                    <dd className="font-semibold text-despesa tabular whitespace-nowrap">
                      {dinheiro(m.custoPorDuzia)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-mudo">Preço/dz</dt>
                    <dd className="font-semibold text-receita tabular whitespace-nowrap">
                      {dinheiro(m.precoMedio)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-mudo">Margem</dt>
                    <dd
                      className={classes(
                        'font-semibold tabular whitespace-nowrap',
                        m.margem == null
                          ? 'text-mudo'
                          : m.margem >= 0
                            ? 'text-receita'
                            : 'text-despesa',
                      )}
                    >
                      {dinheiro(m.margem)}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}

        {mesesComDuzia.length > 0 && (
          <div className="cartao overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm" style={{ minWidth: 460 }}>
                <thead>
                  <tr className="border-b border-borda bg-superficie2">
                    {['Mês', 'Dúzias', 'Custo/dz', 'Preço/dz', 'Margem'].map((c, i) => (
                      <th
                        key={c}
                        scope="col"
                        className={classes(
                          'px-3 py-2.5 text-xs font-semibold text-ink2 whitespace-nowrap',
                          i === 0 ? 'text-left' : 'text-right',
                        )}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {mesesComDuzia.map((m) => (
                    <tr key={m.mes}>
                      <td className="px-3 py-2 capitalize text-ink2">{MESES_CURTO[m.mes - 1]}</td>
                      <td className="px-3 py-2 text-right tabular text-ink2">
                        {numero(m.duzias, 1)}
                      </td>
                      <td className="px-3 py-2 text-right tabular text-despesa whitespace-nowrap">
                        {dinheiro(m.custoPorDuzia)}
                      </td>
                      <td className="px-3 py-2 text-right tabular text-receita whitespace-nowrap">
                        {dinheiro(m.precoMedio)}
                      </td>
                      <td
                        className={classes(
                          'px-3 py-2 text-right tabular font-semibold whitespace-nowrap',
                          m.margem == null
                            ? 'text-mudo'
                            : m.margem >= 0
                              ? 'text-receita'
                              : 'text-despesa',
                        )}
                      >
                        {dinheiro(m.margem)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <PainelGrafico
          titulo={`Receitas e despesas por mês — ${ano}`}
          altura={250}
          legenda={<Legenda itens={LEGENDA_FINANCEIRA} />}
        >
          <GraficoMensal dados={mensal} />
        </PainelGrafico>

        <PainelGrafico titulo={`Resultado por mês — ${ano}`} altura={230}>
          <GraficoResultado dados={mensal} />
        </PainelGrafico>

        {totalOvos > 0 && (
          <PainelGrafico titulo={`${ovosEstimados ? "Ovos vendidos" : "Produção de ovos"} por mês — ${ano}`} altura={230}>
            <GraficoProducaoMensal dados={ovosMes} />
          </PainelGrafico>
        )}

        {despesas.length > 0 && (
          <PainelGrafico
            titulo={`Para onde foi o dinheiro — ${ano}`}
            altura={Math.max(180, despesas.length * 38 + 40)}
          >
            <GraficoCategorias dados={despesas} cor={COR.despesa} />
          </PainelGrafico>
        )}

        {receitas.length > 0 && (
          <PainelGrafico
            titulo={`De onde veio o dinheiro — ${ano}`}
            altura={Math.max(150, receitas.length * 38 + 40)}
          >
            <GraficoCategorias dados={receitas} cor={COR.receita} />
          </PainelGrafico>
        )}
      </div>
    </>
  )
}
