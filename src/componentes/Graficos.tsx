import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReactNode } from 'react'
import { dataBR, dinheiro, eixoValor, numero } from '../lib/formato'
import { MESES_CURTO } from '../lib/tipos'

/* Paleta validada com scripts/validate_palette.js contra a superfície #161b22:
     receita #3987e5  x  despesa #e66767 -> CVD ΔE 19.2 · normal ΔE 29.0 · PASSA
   O par verde/vermelho REPROVOU (CVD ΔE 4.1) e por isso não codifica séries. */
export const COR = {
  receita: '#3987e5',
  despesa: '#e66767',
  grade: '#232a33',
  eixo: '#8b949e',
  ink: '#f0f6fc',
  ink2: '#a9b6c4',
  superficie: '#161b22',
  borda: '#2a3138',
} as const

const EIXO = { fill: COR.eixo, fontSize: 11 }

export function Painel({
  titulo,
  acao,
  children,
  altura = 220,
  legenda,
}: {
  titulo: string
  acao?: ReactNode
  children: ReactNode
  altura?: number
  legenda?: ReactNode
}) {
  return (
    <section className="cartao p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h3 className="text-sm font-semibold text-ink">{titulo}</h3>
        {acao}
      </div>
      {legenda && <div className="mb-2">{legenda}</div>}
      <div style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          {children as React.ReactElement}
        </ResponsiveContainer>
      </div>
    </section>
  )
}

/** Legenda própria: identidade nunca depende só da cor (vem com texto). */
export function Legenda({ itens }: { itens: { cor: string; texto: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {itens.map((i) => (
        <li key={i.texto} className="flex items-center gap-1.5 text-xs text-ink2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.cor }} aria-hidden="true" />
          {i.texto}
        </li>
      ))}
    </ul>
  )
}

/** Legenda padrão de receita x despesa, na mesma ordem das barras. */
export const LEGENDA_FINANCEIRA = [
  { cor: COR.receita, texto: 'Receita' },
  { cor: COR.despesa, texto: 'Despesa' },
]

function Caixa({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-borda bg-[#0f141b] px-3 py-2 text-xs shadow-xl">
      {children}
    </div>
  )
}

/* ─── Receita x Despesa por mês ─────────────────────────────────────────── */

export function GraficoMensal({
  dados,
}: {
  dados: { mes: number; receita: number; despesa: number }[]
}) {
  const d = dados.map((x) => ({ ...x, rotulo: MESES_CURTO[x.mes - 1] }))
  return (
    <BarChart data={d} margin={{ top: 6, right: 4, left: -14, bottom: 0 }} barGap={2}>
      <CartesianGrid stroke={COR.grade} vertical={false} />
      <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: COR.borda }} interval={0} />
      <YAxis tick={EIXO} tickLine={false} axisLine={false} tickFormatter={(v) => eixoValor(Number(v))} width={46} />
      <Tooltip
        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
        content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-1">{label}</p>
              {payload.map((p) => (
                <p key={String(p.dataKey)} className="flex items-center gap-2 text-ink2">
                  <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
                  {p.dataKey === 'receita' ? 'Receita' : 'Despesa'}
                  <span className="ml-auto tabular text-ink">{dinheiro(Number(p.value))}</span>
                </p>
              ))}
            </Caixa>
          ) : null
        }
      />
      <Bar dataKey="receita" fill={COR.receita} radius={[4, 4, 0, 0]} maxBarSize={22} />
      <Bar dataKey="despesa" fill={COR.despesa} radius={[4, 4, 0, 0]} maxBarSize={22} />
    </BarChart>
  )
}

/* ─── Resultado por mês (positivo x negativo) ───────────────────────────── */

export function GraficoResultado({ dados }: { dados: { mes: number; resultado: number }[] }) {
  const d = dados.map((x) => ({ ...x, rotulo: MESES_CURTO[x.mes - 1] }))
  return (
    <BarChart data={d} margin={{ top: 6, right: 4, left: -14, bottom: 0 }}>
      <CartesianGrid stroke={COR.grade} vertical={false} />
      <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: COR.borda }} interval={0} />
      <YAxis tick={EIXO} tickLine={false} axisLine={false} tickFormatter={(v) => eixoValor(Number(v))} width={46} />
      <ReferenceLine y={0} stroke={COR.borda} />
      <Tooltip
        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
        content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-0.5">{label}</p>
              <p className="tabular text-ink2">
                Resultado{' '}
                <span className="text-ink">{dinheiro(Number(payload[0].value))}</span>
              </p>
            </Caixa>
          ) : null
        }
      />
      <Bar dataKey="resultado" radius={[4, 4, 0, 0]} maxBarSize={26}>
        {d.map((x) => (
          <Cell key={x.mes} fill={x.resultado >= 0 ? COR.receita : COR.despesa} />
        ))}
      </Bar>
    </BarChart>
  )
}

/* ─── Produção de ovos ─────────────────────────────────────────────────── */

export function GraficoProducao({
  dados,
  passo = 5,
}: {
  dados: { data: string; ovos: number }[]
  passo?: number
}) {
  const ticks = dados.filter((_, i) => i % passo === 0).map((d) => d.data)
  return (
    <AreaChart data={dados} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
      <defs>
        <linearGradient id="grad-ovos" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={COR.receita} stopOpacity={0.35} />
          <stop offset="100%" stopColor={COR.receita} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke={COR.grade} vertical={false} />
      <XAxis
        dataKey="data"
        ticks={ticks}
        tickFormatter={(v: string) => v.slice(8, 10) + '/' + v.slice(5, 7)}
        tick={EIXO}
        tickLine={false}
        axisLine={{ stroke: COR.borda }}
      />
      <YAxis tick={EIXO} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
      <Tooltip
        cursor={{ stroke: COR.eixo, strokeDasharray: '3 3' }}
        content={({ active, payload }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-0.5">
                {dataBR(payload[0].payload.data as string)}
              </p>
              <p className="tabular text-ink2">
                <span className="text-ink">{numero(Number(payload[0].value))}</span> ovos
              </p>
            </Caixa>
          ) : null
        }
      />
      <Area
        type="monotone"
        dataKey="ovos"
        stroke={COR.receita}
        strokeWidth={2}
        fill="url(#grad-ovos)"
        dot={false}
        activeDot={{ r: 4, strokeWidth: 2, stroke: COR.superficie }}
      />
    </AreaChart>
  )
}

export function GraficoProducaoMensal({ dados }: { dados: { mes: number; ovos: number }[] }) {
  const d = dados.map((x) => ({ ...x, rotulo: MESES_CURTO[x.mes - 1] }))
  return (
    <BarChart data={d} margin={{ top: 6, right: 4, left: -10, bottom: 0 }}>
      <CartesianGrid stroke={COR.grade} vertical={false} />
      <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: COR.borda }} interval={0} />
      <YAxis tick={EIXO} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
      <Tooltip
        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
        content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-0.5">{label}</p>
              <p className="tabular text-ink2">
                <span className="text-ink">{numero(Number(payload[0].value))}</span> ovos
              </p>
            </Caixa>
          ) : null
        }
      />
      <Bar dataKey="ovos" fill={COR.receita} radius={[4, 4, 0, 0]} maxBarSize={30} />
    </BarChart>
  )
}

/* ─── Custo x preço por dúzia, mês a mês ───────────────────────────────── */

export const LEGENDA_DUZIA = [
  { cor: COR.receita, texto: 'Preço médio de venda' },
  { cor: COR.despesa, texto: 'Custo de produção' },
]

export function GraficoCustoPreco({
  dados,
}: {
  dados: { mes: number; custoPorDuzia: number | null; precoMedio: number | null }[]
}) {
  /* Só meses com venda: sem dúzia vendida não existe custo por dúzia.
     O valor ausente vira `null`, NÃO zero — com zero a barra desenhava
     "R$ 0,00 por dúzia" para um mês em que o custo simplesmente não é
     calculável, o que é uma informação falsa. */
  const d = dados
    .filter((x) => x.custoPorDuzia != null || x.precoMedio != null)
    .map((x) => ({
      rotulo: MESES_CURTO[x.mes - 1],
      custoPorDuzia: x.custoPorDuzia,
      precoMedio: x.precoMedio,
    }))

  return (
    <BarChart data={d} margin={{ top: 6, right: 4, left: -10, bottom: 0 }} barGap={2}>
      <CartesianGrid stroke={COR.grade} vertical={false} />
      <XAxis
        dataKey="rotulo"
        tick={EIXO}
        tickLine={false}
        axisLine={{ stroke: COR.borda }}
        interval={0}
        className="capitalize"
      />
      <YAxis
        tick={EIXO}
        tickLine={false}
        axisLine={false}
        width={46}
        tickFormatter={(v) => eixoValor(Number(v))}
      />
      <Tooltip
        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
        content={({ active, payload, label }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-1 capitalize">{label}</p>
              {payload.map((p) => (
                <p key={String(p.dataKey)} className="flex items-center gap-2 text-ink2">
                  <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
                  {p.dataKey === 'precoMedio' ? 'Preço' : 'Custo'}
                  <span className="ml-auto tabular text-ink">
                    {p.value == null ? 'sem cálculo' : `${dinheiro(Number(p.value))}/dz`}
                  </span>
                </p>
              ))}
            </Caixa>
          ) : null
        }
      />
      <Bar dataKey="precoMedio" fill={COR.receita} radius={[4, 4, 0, 0]} maxBarSize={34} />
      <Bar dataKey="custoPorDuzia" fill={COR.despesa} radius={[4, 4, 0, 0]} maxBarSize={34} />
    </BarChart>
  )
}

/* ─── Barras horizontais por categoria ─────────────────────────────────── */

export function GraficoCategorias({
  dados,
  cor,
}: {
  dados: { categoria: string; total: number }[]
  cor: string
}) {
  return (
    <BarChart
      data={dados}
      layout="vertical"
      margin={{ top: 4, right: 66, left: 4, bottom: 0 }}
      barCategoryGap={6}
    >
      <CartesianGrid stroke={COR.grade} horizontal={false} />
      <XAxis type="number" tick={EIXO} tickLine={false} axisLine={false} tickFormatter={(v) => eixoValor(Number(v))} />
      <YAxis
        type="category"
        dataKey="categoria"
        tick={{ fill: COR.ink2, fontSize: 10 }}
        tickLine={false}
        axisLine={false}
        width={148}
      />
      <Tooltip
        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
        content={({ active, payload }) =>
          active && payload?.length ? (
            <Caixa>
              <p className="font-semibold text-ink mb-0.5">{payload[0].payload.categoria}</p>
              <p className="tabular text-ink">{dinheiro(Number(payload[0].value))}</p>
            </Caixa>
          ) : null
        }
      />
      <Bar dataKey="total" fill={cor} radius={[0, 4, 4, 0]} maxBarSize={22}>
        {dados.map((d) => (
          <Cell key={d.categoria} />
        ))}
      </Bar>
    </BarChart>
  )
}
