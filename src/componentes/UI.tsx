import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { classes, dinheiro, paraCampo, paraCampoMoeda, paraNumero, quantidade } from '../lib/formato'
import { IconeAlerta, IconeCheck, IconeX } from './Icones'

/* ─── Cabeçalho de página ──────────────────────────────────────────────── */

export function Cabecalho({
  titulo,
  subtitulo,
  acao,
}: {
  titulo: string
  subtitulo?: ReactNode
  acao?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-ink truncate">{titulo}</h1>
        {subtitulo && <div className="text-sm text-mudo mt-0.5">{subtitulo}</div>}
      </div>
      {acao && <div className="shrink-0 flex gap-2">{acao}</div>}
    </div>
  )
}

/* ─── Estados de tela ──────────────────────────────────────────────────── */

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-mudo" role="status">
      <div className="h-8 w-8 rounded-full border-2 border-borda border-t-receita animate-spin" />
      <span className="text-sm">{texto}</span>
    </div>
  )
}

export function Vazio({
  titulo,
  descricao,
  acao,
}: {
  titulo: string
  descricao?: string
  acao?: ReactNode
}) {
  return (
    <div className="cartao p-8 text-center">
      <p className="font-semibold text-ink">{titulo}</p>
      {descricao && <p className="text-sm text-mudo mt-1.5 max-w-sm mx-auto">{descricao}</p>}
      {acao && <div className="mt-4 flex justify-center">{acao}</div>}
    </div>
  )
}

export function Aviso({
  tom = 'atencao',
  children,
}: {
  tom?: 'atencao' | 'erro' | 'ok' | 'info'
  children: ReactNode
}) {
  const estilo = {
    atencao: 'border-atencao/45 bg-atencao/10 text-atencao-ink',
    erro: 'border-critico/50 bg-critico/10 text-critico-ink',
    ok: 'border-ok/45 bg-ok/10 text-ok-ink',
    info: 'border-receita/45 bg-receita/10 text-receita-ink',
  }[tom]
  return (
    <div className={classes('flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm', estilo)}>
      <span className="mt-0.5 shrink-0">
        {tom === 'ok' ? <IconeCheck tamanho={17} /> : <IconeAlerta tamanho={17} />}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/* ─── Selo de estado ───────────────────────────────────────────────────── */

export function Selo({
  tom,
  children,
}: {
  tom: 'ok' | 'atencao' | 'critico' | 'neutro' | 'receita'
  children: ReactNode
}) {
  const estilo = {
    ok: 'bg-ok/15 text-ok-ink border-ok/35',
    atencao: 'bg-atencao/15 text-atencao-ink border-atencao/35',
    critico: 'bg-critico/15 text-critico-ink border-critico/40',
    neutro: 'bg-elevado text-ink2 border-borda',
    receita: 'bg-receita/15 text-receita-ink border-receita/35',
  }[tom]
  return (
    <span
      className={classes(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        estilo,
      )}
    >
      {children}
    </span>
  )
}

/* ─── Campos de formulário ─────────────────────────────────────────────── */

interface CampoBase {
  rotulo: string
  erro?: string | null
  dica?: string
  obrigatorio?: boolean
}

/**
 * Mensagem abaixo do campo. Fica sempre ligada ao input por `aria-describedby`
 * — antes o texto do erro era um <p> solto que o leitor de tela nunca lia.
 */
function Mensagem({ id, erro, dica }: { id: string; erro?: string | null; dica?: ReactNode }) {
  if (erro) {
    return (
      <p id={id} role="alert" className="text-xs text-critico-ink mt-1">
        {erro}
      </p>
    )
  }
  if (dica) {
    return (
      <p id={id} className="text-xs text-mudo mt-1">
        {dica}
      </p>
    )
  }
  return null
}

export function Texto({
  rotulo,
  erro,
  dica,
  obrigatorio,
  ...props
}: CampoBase & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const idMsg = `${id}-msg`
  return (
    <div>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
        {obrigatorio && <span className="text-critico-ink"> *</span>}
      </label>
      <input
        id={id}
        className="campo"
        aria-invalid={erro ? 'true' : undefined}
        aria-required={obrigatorio || undefined}
        aria-describedby={erro || dica ? idMsg : undefined}
        {...props}
      />
      <Mensagem id={idMsg} erro={erro} dica={dica} />
    </div>
  )
}

export function AreaTexto({
  rotulo,
  erro,
  dica,
  ...props
}: CampoBase & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const idMsg = `${id}-msg`
  return (
    <div>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <textarea
        id={id}
        rows={2}
        className="campo resize-y"
        aria-invalid={erro ? 'true' : undefined}
        aria-describedby={erro || dica ? idMsg : undefined}
        {...props}
      />
      <Mensagem id={idMsg} erro={erro} dica={dica} />
    </div>
  )
}

/* ─── Campo numérico ───────────────────────────────────────────────────────
   Todo número digitado no sistema passa por aqui. Motivo: era exatamente na
   digitação de valor que o sistema errava — "8.00" virava 800. Agora:

   - só entram dígitos, vírgula, ponto e sinal;
   - o campo mostra na hora como o número foi ENTENDIDO ("= R$ 8,50"), então
     um mal-entendido aparece antes de salvar, não depois;
   - ao sair do campo o texto é reescrito no padrão brasileiro, para o que
     está na tela ser exatamente o que vai para o banco.
   ─────────────────────────────────────────────────────────────────────────── */

export function CampoNumero({
  rotulo,
  erro,
  dica,
  obrigatorio,
  valor,
  aoMudar,
  moeda = false,
  sufixo,
  prefixo,
  destaque = false,
  casas = 3,
  semPrevia = false,
  ...props
}: CampoBase & {
  valor: string
  /**
   * `digitado` é falso quando a mudança veio da normalização ao sair do
   * campo. Sem essa distinção, apenas ENTRAR e SAIR de "Quantidade" fazia o
   * formulário achar que o usuário tinha digitado algo e reativava o cálculo
   * automático, apagando um total escrito à mão.
   */
  aoMudar: (v: string, digitado: boolean) => void
  /** Formata a prévia como dinheiro e normaliza com 2 casas ao sair. */
  moeda?: boolean
  /** Texto depois do número na prévia: "kg", "dz"… */
  sufixo?: string
  /** Símbolo dentro do campo, à esquerda. */
  prefixo?: string
  destaque?: boolean
  casas?: number
  semPrevia?: boolean
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'prefix'>) {
  const id = useId()
  const idMsg = `${id}-msg`
  const n = paraNumero(valor)
  const invalido = valor.trim() !== '' && n === null

  const previa =
    semPrevia || valor.trim() === '' || n === null
      ? null
      : moeda
        ? dinheiro(n)
        : `${quantidade(n)}${sufixo ? ` ${sufixo}` : ''}`

  const mensagem = erro ?? (invalido ? 'Número inválido. Use vírgula: 8,50' : undefined)

  return (
    <div>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
        {obrigatorio && <span className="text-critico-ink"> *</span>}
      </label>
      <div className="relative">
        {prefixo && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-mudo text-sm pointer-events-none">
            {prefixo}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={classes(
            'campo',
            prefixo && 'pl-9',
            destaque && 'text-lg font-bold',
          )}
          value={valor}
          aria-invalid={mensagem ? 'true' : undefined}
          aria-required={obrigatorio || undefined}
          aria-describedby={mensagem || dica || previa ? idMsg : undefined}
          onChange={(e) => {
            // deixa passar só o que pode fazer parte de um número
            const limpo = e.target.value.replace(/[^\d.,-]/g, '')
            aoMudar(limpo, true)
          }}
          onBlur={(e) => {
            const v = paraNumero(e.target.value)
            if (v !== null) {
              const normalizado = moeda ? paraCampoMoeda(v) : paraCampo(v, casas)
              // só avisa quando o texto REALMENTE muda
              if (normalizado !== e.target.value) aoMudar(normalizado, false)
            }
            props.onBlur?.(e)
          }}
          {...props}
        />
      </div>
      {mensagem ? (
        <Mensagem id={idMsg} erro={mensagem} />
      ) : (
        <p id={idMsg} className="text-xs text-mudo mt-1">
          {previa && <span className="text-ink2 font-medium">= {previa}</span>}
          {previa && dica ? ' · ' : ''}
          {dica}
        </p>
      )}
    </div>
  )
}

export function Selecao({
  rotulo,
  erro,
  dica,
  obrigatorio,
  opcoes,
  vazio,
  ...props
}: CampoBase & {
  opcoes: { valor: string; texto: string }[] | string[]
  vazio?: string
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  const idMsg = `${id}-msg`
  const lista = opcoes.map((o) => (typeof o === 'string' ? { valor: o, texto: o } : o))
  return (
    <div>
      <label className="rotulo" htmlFor={id}>
        {rotulo}
        {obrigatorio && <span className="text-critico-ink"> *</span>}
      </label>
      <select
        id={id}
        className="campo"
        aria-invalid={erro ? 'true' : undefined}
        aria-required={obrigatorio || undefined}
        aria-describedby={erro || dica ? idMsg : undefined}
        {...props}
      >
        {vazio !== undefined && <option value="">{vazio}</option>}
        {lista.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      <Mensagem id={idMsg} erro={erro} dica={dica} />
    </div>
  )
}

export function Interruptor({
  rotulo,
  descricao,
  ligado,
  aoMudar,
}: {
  rotulo: string
  descricao?: string
  ligado: boolean
  aoMudar: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={() => aoMudar(!ligado)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-borda bg-superficie2 px-3.5 py-3 text-left"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{rotulo}</span>
        {descricao && <span className="block text-xs text-mudo mt-0.5">{descricao}</span>}
      </span>
      <span
        className={classes(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          ligado ? 'bg-ok' : 'bg-borda-forte',
        )}
      >
        <span
          className={classes(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all',
            ligado ? 'left-[1.375rem]' : 'left-0.5',
          )}
        />
      </span>
    </button>
  )
}

/* ─── Modal: folha deslizante no celular, diálogo no desktop ─────────────
   Pilha de diálogos abertos. Quando um confirma sobre outro (excluir um
   lançamento, por exemplo), os DOIS prendiam o Tab ao mesmo tempo e o foco
   ficava preso no "X" do de cima — quem usa teclado não conseguia chegar no
   botão Excluir. Só o diálogo do topo trata as teclas. */
const pilhaDialogos: symbol[] = []

export function Modal({
  aberto,
  aoFechar,
  titulo,
  children,
  rodape,
  largura = 'md',
}: {
  aberto: boolean
  aoFechar: () => void
  titulo: string
  children: ReactNode
  rodape?: ReactNode
  largura?: 'md' | 'lg'
}) {
  const ref = useRef<HTMLDivElement>(null)
  // guarda o callback em ref: antes ele estava nas dependências do efeito e
  // qualquer re-render da página re-executava o autofoco, jogando o cursor
  // de volta para o primeiro campo no meio da digitação.
  const fechar = useRef(aoFechar)
  fechar.current = aoFechar

  useEffect(() => {
    if (!aberto) return
    const meu = Symbol('dialogo')
    pilhaDialogos.push(meu)
    const noTopo = () => pilhaDialogos[pilhaDialogos.length - 1] === meu

    const antes = document.body.style.overflow
    const focoAnterior = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'

    const focaveis = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null || el === document.activeElement)

    const onKey = (e: KeyboardEvent) => {
      if (!noTopo()) return
      if (e.key === 'Escape') {
        e.preventDefault()
        fechar.current()
        return
      }
      // Tab preso dentro do diálogo: sem isso o foco escapava para a página
      // atrás da cortina e o leitor de tela lia a lista de trás.
      if (e.key !== 'Tab') return
      const lista = focaveis()
      if (lista.length === 0) return
      const primeiro = lista[0]
      const ultimo = lista[lista.length - 1]
      const ativo = document.activeElement as HTMLElement | null
      if (!ref.current?.contains(ativo)) {
        e.preventDefault()
        primeiro.focus()
      } else if (e.shiftKey && ativo === primeiro) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && ativo === ultimo) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', onKey)

    // foca o primeiro campo — no desktop agiliza, no celular evita salto de layout
    const tid = setTimeout(() => {
      if (noTopo() && window.matchMedia('(min-width: 768px)').matches) {
        focaveis()
          .find((el) => el.tagName !== 'BUTTON')
          ?.focus()
      }
    }, 60)

    return () => {
      const i = pilhaDialogos.indexOf(meu)
      if (i >= 0) pilhaDialogos.splice(i, 1)
      document.body.style.overflow = antes
      document.removeEventListener('keydown', onKey)
      clearTimeout(tid)
      // devolve o foco a quem abriu o diálogo
      if (focoAnterior && document.contains(focoAnterior)) focoAnterior.focus()
    }
  }, [aberto])

  if (!aberto) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={aoFechar}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={classes(
          'relative w-full bg-superficie border-borda shadow-2xl flex flex-col',
          'max-h-[92dvh] rounded-t-2xl border-t',
          'sm:rounded-2xl sm:border sm:max-h-[88dvh]',
          largura === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        {/* alça visual da folha no celular */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="h-1 w-10 rounded-full bg-borda-forte" />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-borda shrink-0">
          <h2 className="text-base font-semibold text-ink truncate">{titulo}</h2>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="grid h-11 w-11 -mr-2 shrink-0 place-items-center rounded-lg text-mudo hover:bg-elevado hover:text-ink"
          >
            <IconeX tamanho={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-4 sm:px-5 py-4 grow">{children}</div>

        {rodape && (
          <div
            className="flex gap-2 justify-end px-4 sm:px-5 py-3 border-t border-borda bg-superficie shrink-0"
            style={{ paddingBottom: 'calc(0.75rem + var(--safe-b))' }}
          >
            {rodape}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

/* ─── Confirmação (substitui o window.confirm) ─────────────────────────── */

export function useConfirmar() {
  const [estado, setEstado] = useState<{
    titulo: string
    texto: string
    rotuloOk: string
    perigo: boolean
    resolver: (v: boolean) => void
  } | null>(null)

  const confirmar = (
    titulo: string,
    texto: string,
    opcoes?: { rotuloOk?: string; perigo?: boolean },
  ) =>
    new Promise<boolean>((resolver) =>
      setEstado({
        titulo,
        texto,
        rotuloOk: opcoes?.rotuloOk ?? 'Confirmar',
        perigo: opcoes?.perigo ?? false,
        resolver,
      }),
    )

  const responder = (v: boolean) => {
    estado?.resolver(v)
    setEstado(null)
  }

  const elemento = estado ? (
    <Modal
      aberto
      aoFechar={() => responder(false)}
      titulo={estado.titulo}
      rodape={
        <>
          <button type="button" className="btn btn-neutro" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button
            type="button"
            className={classes('btn', estado.perigo ? 'btn-perigo' : 'btn-primario')}
            onClick={() => responder(true)}
          >
            {estado.rotuloOk}
          </button>
        </>
      }
    >
      <p className="text-sm text-ink2 leading-relaxed">{estado.texto}</p>
    </Modal>
  ) : null

  return { confirmar, elemento }
}

/* ─── Aviso flutuante ──────────────────────────────────────────────────── */

export interface AcaoToast {
  rotulo: string
  aoClicar: () => void | Promise<void>
}

export function Toast({
  mensagem,
  tom = 'ok',
  acao,
  aoFechar,
}: {
  mensagem: string
  tom?: 'ok' | 'erro'
  acao?: AcaoToast
  aoFechar: () => void
}) {
  const fechar = useRef(aoFechar)
  fechar.current = aoFechar

  useEffect(() => {
    // com botão de desfazer o aviso fica mais tempo na tela
    const ms = tom === 'erro' ? 7000 : acao ? 8000 : 3200
    const t = setTimeout(() => fechar.current(), ms)
    return () => clearTimeout(t)
  }, [tom, acao])

  return createPortal(
    <div
      className="fixed inset-x-3 z-[60] sm:left-auto sm:right-4 sm:w-96"
      style={{ bottom: 'calc(var(--nav-h) + var(--safe-b) + 0.75rem)' }}
    >
      <div
        className={classes(
          'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-xl',
          tom === 'ok'
            ? 'border-ok/45 bg-[#0e2417] text-ok-ink'
            : 'border-critico/50 bg-[#2a1416] text-critico-ink',
        )}
      >
        <span className="mt-0.5 shrink-0">
          {tom === 'ok' ? <IconeCheck tamanho={17} /> : <IconeAlerta tamanho={17} />}
        </span>
        <span className="min-w-0 grow leading-snug">{mensagem}</span>
        {acao && (
          <button
            type="button"
            onClick={() => {
              void acao.aoClicar()
              fechar.current()
            }}
            className="shrink-0 rounded-lg border border-current/40 px-2.5 min-h-9 text-xs font-semibold hover:bg-white/10"
          >
            {acao.rotulo}
          </button>
        )}
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar aviso"
          className="grid h-9 w-9 -mr-2 -mt-1 shrink-0 place-items-center rounded-lg opacity-70 hover:opacity-100"
        >
          <IconeX tamanho={15} />
        </button>
      </div>
    </div>,
    document.body,
  )
}

/**
 * Região viva permanente. Um `aria-live` que nasce junto com o texto costuma
 * não ser anunciado — por isso a região existe sempre, vazia, e só o conteúdo
 * muda.
 */
export function RegiaoAvisos({ texto }: { texto: string }) {
  return (
    <div aria-live="polite" role="status" className="sr-only">
      {texto}
    </div>
  )
}

export function useToast() {
  const [t, setT] = useState<{
    id: number
    msg: string
    tom: 'ok' | 'erro'
    acao?: AcaoToast
  } | null>(null)
  const seq = useRef(0)
  return {
    sucesso: (msg: string, acao?: AcaoToast) => setT({ id: ++seq.current, msg, tom: 'ok', acao }),
    erro: (msg: string) => setT({ id: ++seq.current, msg, tom: 'erro' }),
    elemento: (
      <>
        <RegiaoAvisos texto={t?.msg ?? ''} />
        {t && (
          /* a chave muda a cada aviso: sem isso, um segundo aviso do mesmo
             tom reaproveitava o componente e herdava o tempo do anterior,
             sumindo quase na hora */
          <Toast
            key={t.id}
            mensagem={t.msg}
            tom={t.tom}
            acao={t.acao}
            aoFechar={() => setT((a) => (a && a.id === t.id ? null : a))}
          />
        )}
      </>
    ),
  }
}

/* ─── Abas ─────────────────────────────────────────────────────────────── */

export function Abas<T extends string>({
  valor,
  aoMudar,
  abas,
}: {
  valor: T
  aoMudar: (v: T) => void
  abas: { id: T; texto: string; contagem?: number }[]
}) {
  return (
    <div
      role="tablist"
      className="flex gap-1 rounded-xl bg-superficie p-1 border border-borda overflow-x-auto"
    >
      {abas.map((a) => (
        <button
          key={a.id}
          role="tab"
          aria-selected={valor === a.id}
          onClick={() => aoMudar(a.id)}
          className={classes(
            'flex-1 min-w-fit min-h-11 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            valor === a.id ? 'bg-elevado text-ink' : 'text-mudo hover:text-ink2',
          )}
        >
          {a.texto}
          {a.contagem !== undefined && a.contagem > 0 && (
            <span className="ml-1.5 rounded-full bg-receita/20 px-1.5 py-0.5 text-[0.6875rem] text-receita tabular">
              {a.contagem}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/* ─── Botão flutuante (ação principal no celular) ──────────────────────── */

export function BotaoFlutuante({
  aoClicar,
  rotulo,
  children,
}: {
  aoClicar: () => void
  rotulo: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-label={rotulo}
      className="md:hidden fixed right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-receita text-[#04121f] shadow-lg shadow-black/40 active:scale-95 transition-transform"
      style={{ bottom: 'calc(var(--nav-h) + var(--safe-b) + 1rem)' }}
    >
      {children}
    </button>
  )
}
