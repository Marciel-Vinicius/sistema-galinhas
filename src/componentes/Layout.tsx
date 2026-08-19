import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { classes } from '../lib/formato'
import { useDados } from '../lib/dados'
import { aReceber, pendenciasSaude } from '../lib/calculos'
import {
  IconeAjustes,
  IconeCaixa,
  IconeDinheiro,
  IconeGalinha,
  IconeGrafico,
  IconeMenu,
  IconeOvo,
  IconePainel,
  IconePessoas,
  IconeRelatorio,
  IconeRelogio,
  IconeRemedio,
  IconeX,
} from './Icones'

type Item = {
  para: string
  texto: string
  curto: string
  Icone: (p: { tamanho?: number; className?: string }) => React.ReactElement
  distintivo?: 'receber' | 'saude'
}

const PRINCIPAIS: Item[] = [
  { para: '/', texto: 'Painel', curto: 'Painel', Icone: IconePainel },
  { para: '/lancamentos', texto: 'Lançamentos', curto: 'Lançar', Icone: IconeDinheiro },
  { para: '/a-receber', texto: 'A Receber', curto: 'Receber', Icone: IconeRelogio, distintivo: 'receber' },
  { para: '/producao', texto: 'Produção de Ovos', curto: 'Ovos', Icone: IconeOvo },
]

const SECUNDARIOS: Item[] = [
  { para: '/dre', texto: 'DRE Mensal', curto: 'DRE', Icone: IconeGrafico },
  { para: '/plantel', texto: 'Plantel', curto: 'Plantel', Icone: IconeGalinha },
  { para: '/estoque', texto: 'Estoque', curto: 'Estoque', Icone: IconeCaixa },
  { para: '/clientes', texto: 'Clientes', curto: 'Clientes', Icone: IconePessoas },
  { para: '/saude', texto: 'Saúde', curto: 'Saúde', Icone: IconeRemedio, distintivo: 'saude' },
  { para: '/relatorios', texto: 'Relatórios', curto: 'Relatórios', Icone: IconeRelatorio },
  { para: '/ajustes', texto: 'Ajustes', curto: 'Ajustes', Icone: IconeAjustes },
]

function useDistintivos() {
  const { lancamentos, saude } = useDados()
  return useMemo(
    () => ({
      receber: aReceber(lancamentos).length,
      saude: pendenciasSaude(saude).length,
    }),
    [lancamentos, saude],
  )
}

function Distintivo({ n }: { n: number }) {
  if (!n) return null
  return (
    <span className="ml-auto min-w-5 rounded-full bg-atencao px-1.5 py-0.5 text-center text-[0.6875rem] font-bold text-[#241a02] tabular">
      {n > 99 ? '99+' : n}
    </span>
  )
}

export default function Layout() {
  const local = useLocation()
  const dist = useDistintivos()
  const [menuAberto, setMenuAberto] = useState(false)

  /* Esc fecha a folha "Mais" e o fundo para de rolar enquanto ela está
     aberta — as duas coisas que o Modal do sistema já fazia e esta folha,
     por ser feita à mão, não fazia. */
  useEffect(() => {
    if (!menuAberto) return
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAberto(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = antes
      document.removeEventListener('keydown', onKey)
    }
  }, [menuAberto])

  useEffect(() => {
    setMenuAberto(false)
  }, [local.pathname])

  const emMais = SECUNDARIOS.some((i) => i.para === local.pathname)

  return (
    <div className="min-h-dvh bg-plano">
      {/* ─── Barra lateral (desktop) ─────────────────────────────────── */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-borda bg-superficie">
        <div className="flex items-center gap-2.5 px-4 h-16 border-b border-borda">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-receita/15 text-receita-ink">
            <IconeGalinha tamanho={20} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink leading-tight">Controle de</p>
            <p className="text-sm font-bold text-ink leading-tight">Galinhas</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {PRINCIPAIS.map((i) => (
            <ItemLateral key={i.para} item={i} n={i.distintivo ? dist[i.distintivo] : 0} />
          ))}
          <div className="my-2.5 border-t border-borda" />
          {SECUNDARIOS.map((i) => (
            <ItemLateral key={i.para} item={i} n={i.distintivo ? dist[i.distintivo] : 0} />
          ))}
        </nav>
      </aside>

      {/* ─── Conteúdo ────────────────────────────────────────────────── */}
      {/* Sem barra de título no celular: o nome da tela já aparece no
          cabeçalho da própria página e na navegação inferior. Repetir só
          gastava altura, que é o recurso escasso no telefone. */}
      <main
        className="md:pl-60"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'calc(var(--nav-h) + var(--safe-b) + 1.5rem)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 md:pb-10">
          <Outlet />
        </div>
      </main>

      {/* ─── Navegação inferior (celular) ────────────────────────────── */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-borda bg-superficie"
        style={{ paddingBottom: 'var(--safe-b)' }}
      >
        <div className="grid grid-cols-5" style={{ height: 'var(--nav-h)' }}>
          {PRINCIPAIS.map((i) => (
            <ItemInferior key={i.para} item={i} n={i.distintivo ? dist[i.distintivo] : 0} />
          ))}
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            aria-label="Mais opções"
            className={classes(
              'relative flex flex-col items-center justify-center gap-0.5',
              emMais ? 'text-receita' : 'text-mudo',
            )}
          >
            <IconeMenu tamanho={21} />
            <span className="text-[0.6875rem] font-medium leading-none">Mais</span>
            {dist.saude > 0 && (
              <span className="absolute top-2 right-[22%] h-2 w-2 rounded-full bg-atencao" />
            )}
          </button>
        </div>
      </nav>

      {/* ─── Folha "Mais" (celular) ──────────────────────────────────────
          Tinha aparência de diálogo mas não era um: Esc não fechava, o foco
          continuava passeando pela página atrás e o fundo rolava junto. */}
      {menuAberto && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mais opções"
        >
          <div
            className="absolute inset-0 bg-black/65"
            onClick={() => setMenuAberto(false)}
            aria-hidden="true"
          />
          <div
            className="relative w-full rounded-t-2xl border-t border-borda bg-superficie pt-2.5 pb-4"
            style={{ paddingBottom: 'calc(1rem + var(--safe-b))' }}
          >
            <div className="flex justify-center pb-2">
              <div className="h-1 w-10 rounded-full bg-borda-forte" />
            </div>
            <div className="flex items-center justify-between px-4 pb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mudo">
                Mais opções
              </p>
              <button
                type="button"
                onClick={() => setMenuAberto(false)}
                aria-label="Fechar"
                className="grid h-11 w-11 -mr-2 place-items-center rounded-lg text-mudo"
              >
                <IconeX tamanho={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 px-3">
              {SECUNDARIOS.map((i) => {
                const n = i.distintivo ? dist[i.distintivo] : 0
                return (
                  <NavLink
                    key={i.para}
                    to={i.para}
                    className={({ isActive }) =>
                      classes(
                        'relative flex flex-col items-center gap-2 rounded-xl px-2 py-3.5 text-center',
                        isActive ? 'bg-receita/15 text-receita-ink' : 'bg-superficie2 text-ink2',
                      )
                    }
                  >
                    <i.Icone tamanho={22} />
                    <span className="text-xs font-medium leading-tight">{i.curto}</span>
                    {n > 0 && (
                      <span className="absolute top-1.5 right-1.5 min-w-4 rounded-full bg-atencao px-1 text-[0.625rem] font-bold text-[#241a02] tabular">
                        {n}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ItemLateral({ item, n }: { item: Item; n: number }) {
  return (
    <NavLink
      to={item.para}
      className={({ isActive }) =>
        classes(
          'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
          isActive ? 'bg-receita/15 text-receita-ink' : 'text-ink2 hover:bg-elevado hover:text-ink',
        )
      }
    >
      <item.Icone tamanho={18} />
      <span className="truncate">{item.texto}</span>
      <Distintivo n={n} />
    </NavLink>
  )
}

function ItemInferior({ item, n }: { item: Item; n: number }) {
  return (
    <NavLink
      to={item.para}
      end={item.para === '/'}
      className={({ isActive }) =>
        classes(
          'relative flex flex-col items-center justify-center gap-0.5',
          isActive ? 'text-receita' : 'text-mudo',
        )
      }
    >
      <item.Icone tamanho={21} />
      <span className="text-[0.6875rem] font-medium leading-none">{item.curto}</span>
      {n > 0 && (
        <span className="absolute top-1.5 right-[20%] min-w-4 rounded-full bg-atencao px-1 text-[0.625rem] font-bold text-[#241a02] tabular">
          {n > 9 ? '9+' : n}
        </span>
      )}
    </NavLink>
  )
}
