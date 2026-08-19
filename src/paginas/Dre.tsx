import { useMemo, useState } from 'react'
import { useDados } from '../lib/dados'
import { anosComDados, montarDRE, type LinhaDRE, type Regime } from '../lib/calculos'
import { classes, dinheiro } from '../lib/formato'
import { mensagemErro } from '../lib/supabase'
import { MESES_CURTO, MESES_LONGO } from '../lib/tipos'
import { Aviso, Cabecalho, Selecao, useToast } from '../componentes/UI'
import { IconeBaixar } from '../componentes/Icones'
import { exportarDRE } from '../lib/exportar'

export default function Dre() {
  const { lancamentos } = useDados()
  const toast = useToast()

  const anos = useMemo(() => anosComDados(lancamentos), [lancamentos])
  const [ano, setAno] = useState(anos[0] ?? new Date().getFullYear())
  const [regime, setRegime] = useState<Regime>('competencia')
  const [mesFoco, setMesFoco] = useState<number>(() => new Date().getMonth() + 1) // celular
  const [baixando, setBaixando] = useState(false)

  const dre = useMemo(() => montarDRE(lancamentos, ano, regime), [lancamentos, ano, regime])

  const mesesComMovimento = useMemo(() => {
    const s = new Set<number>()
    for (const l of dre.linhas)
      l.meses.forEach((v, i) => {
        if (v !== 0) s.add(i + 1)
      })
    return s
  }, [dre])

  async function baixar() {
    setBaixando(true)
    try {
      await exportarDRE(dre, ano, regime)
      toast.sucesso('Planilha do DRE baixada.')
    } catch (e) {
      toast.erro(mensagemErro(e))
    } finally {
      setBaixando(false)
    }
  }

  return (
    <>
      <Cabecalho
        titulo="DRE Mensal"
        subtitulo="Demonstrativo de resultado"
        acao={
          <button
            className="btn btn-neutro"
            onClick={() => void baixar()}
            disabled={baixando}
            aria-label="Baixar o DRE em Excel"
          >
            <IconeBaixar tamanho={16} />
            <span className="hidden sm:inline">{baixando ? 'Gerando…' : 'Excel'}</span>
          </button>
        }
      />

      {/* ─── Controles ─────────────────────────────────────────────── */}
      <div className="cartao p-3 mb-3 grid gap-3 sm:grid-cols-2">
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
                ['competencia', 'Competência', 'data da venda'],
                ['caixa', 'Caixa', 'data do dinheiro'],
              ] as [Regime, string, string][]
            ).map(([id, txt, sub]) => (
              <button
                key={id}
                onClick={() => setRegime(id)}
                aria-pressed={regime === id}
                className={classes(
                  'rounded-lg border px-2 py-2 text-left transition-colors',
                  regime === id
                    ? 'border-receita bg-receita/15'
                    : 'border-borda bg-superficie2',
                )}
              >
                <span
                  className={classes(
                    'block text-sm font-semibold',
                    regime === id ? 'text-receita-ink' : 'text-ink2',
                  )}
                >
                  {txt}
                </span>
                <span className="block text-[0.6875rem] text-mudo leading-tight">{sub}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {regime === 'caixa' && (
        <p className="text-xs text-mudo mb-3 px-1">
          No regime de caixa, uma venda só aparece no mês em que o dinheiro entrou. Vendas ainda
          não recebidas ficam de fora.
        </p>
      )}

      {/* Categoria que não pertence a nenhum grupo do plano de contas ia para
          lugar nenhum: o lançamento sumia do DRE e o resultado do mês ficava
          errado, em silêncio. Agora cai numa linha "fora do plano" e aparece
          este aviso. */}
      {dre.categoriasExtras.length > 0 && (
        <div className="mb-3">
          <Aviso tom="atencao">
            <p className="font-semibold">Categoria fora do plano de contas</p>
            <p className="mt-0.5 text-xs opacity-90">
              {dre.categoriasExtras.map((c) => `“${c}”`).join(', ')}{' '}
              {dre.categoriasExtras.length === 1 ? 'não pertence' : 'não pertencem'} a nenhum grupo.
              Os valores entram nas linhas “fora do plano” para o resultado do mês continuar certo.
              Edite esses lançamentos e escolha uma categoria da lista.
            </p>
          </Aviso>
        </div>
      )}

      {/* ─── Resumo do ano ─────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { r: 'Receita', v: dre.receitaBruta, t: 'receita' as const },
          {
            r: 'Custos + despesas',
            v: dre.custoVariavel.map((c, i) => c + dre.despesaFixa[i] + dre.investimento[i]),
            t: 'despesa' as const,
          },
          { r: 'Resultado', v: dre.resultado, t: 'auto' as const },
        ].map(({ r, v, t }) => {
          const total = v.reduce((a, b) => a + b, 0)
          const cor =
            t === 'receita'
              ? 'text-receita'
              : t === 'despesa'
                ? 'text-despesa'
                : total >= 0
                  ? 'text-receita'
                  : 'text-despesa'
          return (
            <div key={r} className="cartao p-3 min-w-0">
              <p className="text-xs text-mudo truncate">{r}</p>
              {/* nowrap + tamanho responsivo: "-R$ 1.649,80" não quebra em duas linhas */}
              <p
                className={classes(
                  'mt-0.5 font-bold tabular whitespace-nowrap text-[0.9375rem] sm:text-lg',
                  cor,
                )}
              >
                {dinheiro(total)}
              </p>
            </div>
          )
        })}
      </div>

      {/* ═══ CELULAR: um mês por vez ═══════════════════════════════ */}
      <div className="lg:hidden">
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
          {MESES_CURTO.map((m, i) => {
            const n = i + 1
            const temDados = mesesComMovimento.has(n)
            return (
              <button
                key={m}
                onClick={() => setMesFoco(n)}
                className={classes(
                  'shrink-0 rounded-lg border px-3 min-h-9 text-xs font-medium capitalize transition-colors',
                  mesFoco === n
                    ? 'border-receita bg-receita/15 text-receita-ink'
                    : temDados
                      ? 'border-borda bg-superficie2 text-ink2'
                      : 'border-borda bg-superficie2 text-mudo opacity-50',
                )}
              >
                {m}
              </button>
            )
          })}
        </div>

        <div className="cartao overflow-hidden">
          <div className="px-4 py-3 border-b border-borda">
            <h2 className="font-semibold text-ink">
              {MESES_LONGO[mesFoco - 1]} de {ano}
            </h2>
          </div>
          <ul className="divide-y divide-borda">
            {dre.linhas.map((l, i) => (
              <LinhaMobile key={`${l.conta}-${i}`} linha={l} mes={mesFoco - 1} />
            ))}
          </ul>
        </div>
      </div>

      {/* ═══ DESKTOP: 12 meses + total ═════════════════════════════ */}
      <div className="hidden lg:block cartao overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: 1180 }}>
            <thead>
              <tr className="border-b border-borda bg-superficie2">
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-superficie2 px-3 py-2.5 text-left text-xs font-semibold text-ink2"
                  style={{ minWidth: 220 }}
                >
                  Conta
                </th>
                {MESES_CURTO.map((m) => (
                  <th
                    key={m}
                    scope="col"
                    className="px-2 py-2.5 text-right text-xs font-semibold text-ink2 capitalize"
                    style={{ minWidth: 74 }}
                  >
                    {m}
                  </th>
                ))}
                <th
                  scope="col"
                  className="sticky right-0 z-10 bg-superficie2 px-3 py-2.5 text-right text-xs font-semibold text-ink border-l border-borda"
                  style={{ minWidth: 104 }}
                >
                  Ano
                </th>
              </tr>
            </thead>
            <tbody>
              {dre.linhas.map((l, i) => (
                <LinhaDesktop key={`${l.conta}-${i}`} linha={l} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {toast.elemento}
    </>
  )
}

const ESTILO: Record<LinhaDRE['nivel'], string> = {
  grupo: 'bg-superficie2 text-ink font-semibold text-xs uppercase tracking-wide',
  item: 'text-ink2',
  subtotal: 'bg-superficie2/60 text-ink font-semibold',
  resultado: 'bg-superficie2/60 text-ink font-semibold',
  final: 'bg-elevado font-bold text-base',
}

function valorCor(l: LinhaDRE, v: number) {
  if (l.nivel === 'final' || l.nivel === 'resultado') {
    // §5.12: a cor é decidida pelo valor DAQUELE mês, não pelo total do ano
    return v > 0 ? 'text-receita' : v < 0 ? 'text-despesa' : 'text-mudo'
  }
  return ''
}

function LinhaDesktop({ linha }: { linha: LinhaDRE }) {
  const grupo = linha.nivel === 'grupo'
  return (
    <tr className={classes('border-b border-borda/60', ESTILO[linha.nivel])}>
      <th
        scope="row"
        className={classes(
          'sticky left-0 z-10 px-3 py-2 text-left font-inherit whitespace-nowrap',
          linha.nivel === 'item' && 'pl-6 font-normal',
          linha.nivel === 'grupo'
            ? 'bg-superficie2'
            : linha.nivel === 'final'
              ? 'bg-elevado'
              : linha.nivel === 'item'
                ? 'bg-superficie'
                : 'bg-[#1a212a]',
        )}
      >
        {linha.conta}
      </th>
      {linha.meses.map((v, i) => (
        <td
          key={i}
          className={classes('px-2 py-2 text-right tabular whitespace-nowrap', valorCor(linha, v))}
        >
          {grupo ? '' : v === 0 ? <span className="text-mudo">—</span> : dinheiro(v)}
        </td>
      ))}
      <td
        className={classes(
          'sticky right-0 z-10 px-3 py-2 text-right tabular font-semibold whitespace-nowrap border-l border-borda',
          linha.nivel === 'grupo'
            ? 'bg-superficie2'
            : linha.nivel === 'final'
              ? 'bg-elevado'
              : linha.nivel === 'item'
                ? 'bg-superficie'
                : 'bg-[#1a212a]',
          valorCor(linha, linha.total),
        )}
      >
        {grupo ? '' : linha.total === 0 ? <span className="text-mudo">—</span> : dinheiro(linha.total)}
      </td>
    </tr>
  )
}

function LinhaMobile({ linha, mes }: { linha: LinhaDRE; mes: number }) {
  const v = linha.meses[mes]
  if (linha.nivel === 'grupo') {
    return (
      <li className="bg-superficie2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink">
        {linha.conta}
      </li>
    )
  }
  return (
    <li
      className={classes(
        'flex items-baseline justify-between gap-3 px-4 py-2.5',
        linha.nivel === 'subtotal' && 'bg-superficie2/60 font-semibold',
        linha.nivel === 'resultado' && 'bg-superficie2/60 font-semibold',
        linha.nivel === 'final' && 'bg-elevado font-bold text-base',
      )}
    >
      <span className={classes('min-w-0 truncate', linha.nivel === 'item' ? 'text-ink2 pl-2' : 'text-ink')}>
        {linha.conta}
      </span>
      <span className={classes('tabular shrink-0', valorCor(linha, v))}>
        {v === 0 ? <span className="text-mudo">—</span> : dinheiro(v)}
      </span>
    </li>
  )
}
