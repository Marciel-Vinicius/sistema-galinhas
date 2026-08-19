import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { classes } from '../lib/formato'

type Tom = 'neutro' | 'receita' | 'despesa' | 'ok' | 'atencao'

const TOM: Record<Tom, string> = {
  neutro: 'text-ink',
  receita: 'text-receita',
  despesa: 'text-despesa',
  ok: 'text-ok',
  atencao: 'text-atencao',
}

/**
 * Cartão de indicador. O valor é a informação principal, então é ele que
 * recebe o tamanho; o rótulo fica em tinta secundária.
 */
export function CartaoMetrica({
  rotulo,
  valor,
  detalhe,
  tom = 'neutro',
  icone,
  para,
}: {
  rotulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: Tom
  icone?: ReactNode
  para?: string
}) {
  const conteudo = (
    <>
      <div className="flex items-center gap-1.5 text-mudo">
        {icone}
        <span className="text-xs font-medium truncate">{rotulo}</span>
      </div>
      <p className={classes('mt-1.5 text-xl sm:text-2xl font-bold leading-tight tabular', TOM[tom])}>
        {valor}
      </p>
      {detalhe && <p className="mt-0.5 text-xs text-mudo truncate">{detalhe}</p>}
    </>
  )

  const cls = 'cartao p-3.5 min-w-0'

  return para ? (
    <Link to={para} className={classes(cls, 'block transition-colors hover:border-borda-forte')}>
      {conteudo}
    </Link>
  ) : (
    <div className={cls}>{conteudo}</div>
  )
}

/** Linha de dado dentro de um cartão de lista (usado no layout de celular). */
export function LinhaDado({
  rotulo,
  children,
}: {
  rotulo: string
  children: ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-mudo shrink-0">{rotulo}</span>
      <span className="text-ink2 text-right min-w-0 truncate">{children}</span>
    </div>
  )
}

/** Container de lista que vira tabela no desktop. */
export function Lista({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>
}

export function ItemLista({
  aoClicar,
  selecionado,
  selecionavel,
  rotulo,
  acoes,
  children,
}: {
  aoClicar?: () => void
  selecionado?: boolean
  /** Quando o clique alterna uma seleção — anuncia estado ao leitor de tela. */
  selecionavel?: boolean
  rotulo?: string
  /**
   * Botões próprios do item (editar, excluir, repetir). Ficam FORA do botão
   * principal: um <button> dentro de outro é HTML inválido e deixava a área
   * de toque imprevisível.
   */
  acoes?: ReactNode
  children: ReactNode
}) {
  const borda = classes(
    'cartao w-full text-left transition-colors',
    selecionado && 'border-receita bg-receita/5',
    aoClicar && 'hover:border-borda-forte',
  )

  if (acoes) {
    return (
      <div className={classes(borda, 'flex items-stretch')}>
        {aoClicar ? (
          <button
            type="button"
            onClick={aoClicar}
            aria-pressed={selecionavel ? !!selecionado : undefined}
            aria-label={rotulo}
            className="min-w-0 grow p-3.5 text-left"
          >
            {children}
          </button>
        ) : (
          <div className="min-w-0 grow p-3.5">{children}</div>
        )}
        <div className="flex shrink-0 items-center gap-0.5 pr-1.5">{acoes}</div>
      </div>
    )
  }

  return aoClicar ? (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={selecionavel ? !!selecionado : undefined}
      aria-label={rotulo}
      className={classes(borda, 'p-3.5 active:scale-[0.995]')}
    >
      {children}
    </button>
  ) : (
    <div className={classes(borda, 'p-3.5')}>{children}</div>
  )
}

/** Botão de ícone com área de toque de 44px, para usar dentro de `acoes`. */
export function BotaoIcone({
  aoClicar,
  rotulo,
  tom = 'neutro',
  children,
}: {
  aoClicar: () => void
  rotulo: string
  tom?: 'neutro' | 'perigo'
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-label={rotulo}
      title={rotulo}
      className={classes(
        'grid h-11 w-11 shrink-0 place-items-center rounded-lg',
        tom === 'perigo'
          ? 'text-mudo hover:bg-critico/15 hover:text-critico-ink'
          : 'text-mudo hover:bg-elevado hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

/** Tabela com rolagem horizontal preservada e cabeçalho fixo. */
export function Tabela({
  colunas,
  children,
  larguraMinima = 720,
}: {
  colunas: { chave: string; texto: string; alinhar?: 'esq' | 'dir' | 'centro'; largura?: number }[]
  children: ReactNode
  larguraMinima?: number
}) {
  return (
    <div className="cartao overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: larguraMinima }}>
          <thead>
            <tr className="border-b border-borda bg-superficie2">
              {colunas.map((c) => (
                <th
                  key={c.chave}
                  scope="col"
                  style={c.largura ? { width: c.largura } : undefined}
                  className={classes(
                    'px-3 py-2.5 text-xs font-semibold text-ink2 whitespace-nowrap',
                    c.alinhar === 'dir'
                      ? 'text-right'
                      : c.alinhar === 'centro'
                        ? 'text-center'
                        : 'text-left',
                  )}
                >
                  {c.texto}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">{children}</tbody>
        </table>
      </div>
    </div>
  )
}
