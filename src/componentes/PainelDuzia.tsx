import { Link } from 'react-router-dom'
import type { AnaliseDuzia } from '../lib/calculos'
import { classes, dataBR, dinheiro, numero } from '../lib/formato'
import { IconeAlerta, IconeCheck, IconeSeta } from './Icones'

/**
 * O número que decide o negócio: quanto custa e por quanto sai uma dúzia.
 * As dúzias vêm dos próprios lançamentos de venda (que já saem em dúzia),
 * então isso funciona sem depender do registro diário de postura.
 */
export function PainelDuzia({
  a,
  titulo,
  periodo,
  compacto = false,
}: {
  a: AnaliseDuzia
  titulo?: string
  periodo?: string
  compacto?: boolean
}) {
  const semDados = a.custoPorDuzia == null || a.precoMedio == null

  return (
    <section className="cartao p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">{titulo ?? 'Dúzia de ovos'}</h3>
          <p className="text-xs text-mudo mt-0.5">
            {periodo ?? `${dataBR(a.de)} a ${dataBR(a.ate)}`}
          </p>
        </div>
        {!compacto && (
          <Link
            to="/relatorios"
            className="flex shrink-0 items-center gap-1 -my-2 min-h-9 py-2 pl-3 text-xs font-medium text-receita hover:underline"
          >
            Detalhes <IconeSeta tamanho={13} />
          </Link>
        )}
      </div>

      {semDados ? (
        <p className="text-sm text-mudo">
          Sem venda de ovos no período. O custo por dúzia aparece assim que houver uma venda
          lançada em dúzia.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Numero rotulo="Custo" valor={dinheiro(a.custoPorDuzia!)} tom="despesa" />
            <Numero rotulo="Preço médio" valor={dinheiro(a.precoMedio!)} tom="receita" />
            <Numero
              rotulo="Margem"
              valor={dinheiro(a.margem!)}
              tom={a.margem! >= 0 ? 'receita' : 'despesa'}
              detalhe={a.margemPct != null ? `${numero(a.margemPct, 0)}%` : undefined}
            />
          </div>

          <div
            className={classes(
              'mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm',
              a.margem! >= 0
                ? 'border-ok/40 bg-ok/10 text-ok'
                : 'border-critico/45 bg-critico/10 text-critico-ink',
            )}
          >
            <span className="mt-0.5 shrink-0">
              {a.margem! >= 0 ? <IconeCheck tamanho={16} /> : <IconeAlerta tamanho={16} />}
            </span>
            <p className="min-w-0">
              {a.margem! >= 0 ? (
                <>
                  Cada dúzia vendida deixa <strong>{dinheiro(a.margem!)}</strong>. Nas{' '}
                  {numero(a.duziasVendidas, 1)} dúzias do período, isso dá{' '}
                  <strong>{dinheiro(a.margem! * a.duziasVendidas)}</strong>.
                </>
              ) : (
                <>
                  Cada dúzia sai <strong>{dinheiro(Math.abs(a.margem!))} abaixo do custo</strong>.
                  Para empatar, o preço teria que ser{' '}
                  <strong>{dinheiro(a.custoPorDuzia!)}</strong>.
                </>
              )}
            </p>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <Linha rotulo="Dz vendidas" valor={numero(a.duziasVendidas, 1)} />
            <Linha rotulo="Receita ovos" valor={dinheiro(a.receitaOvos)} />
            <Linha rotulo="Custo total" valor={dinheiro(a.custo)} />
            {a.duziasProduzidas != null && (
              <Linha rotulo="Dz produzidas" valor={numero(a.duziasProduzidas, 1)} />
            )}
          </dl>

          {a.duziasProduzidas != null && a.duziasProduzidas > a.duziasVendidas && (
            <p className="mt-2 text-xs text-mudo">
              {numero(a.duziasProduzidas - a.duziasVendidas, 1)} dúzias produzidas não foram
              vendidas — consumo próprio, quebra ou estoque.
            </p>
          )}

          {a.vendasSemConversao > 0 && (
            <p className="mt-2 text-xs text-atencao">
              {a.vendasSemConversao}{' '}
              {a.vendasSemConversao === 1 ? 'venda ficou de fora' : 'vendas ficaram de fora'} do
              cálculo por estar em unidade que não converte em dúzia.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function Numero({
  rotulo,
  valor,
  tom,
  detalhe,
}: {
  rotulo: string
  valor: string
  tom: 'receita' | 'despesa'
  detalhe?: string
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-mudo truncate">{rotulo}</p>
      <p
        className={classes(
          'mt-0.5 font-bold tabular whitespace-nowrap text-[0.9375rem] sm:text-lg',
          tom === 'receita' ? 'text-receita' : 'text-despesa',
        )}
      >
        {valor}
      </p>
      {detalhe && <p className="text-xs text-mudo">{detalhe}</p>}
    </div>
  )
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-mudo truncate">{rotulo}</dt>
      <dd className="text-ink2 tabular shrink-0">{valor}</dd>
    </div>
  )
}
