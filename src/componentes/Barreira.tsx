import { Component, type ErrorInfo, type ReactNode } from 'react'

/**
 * Barreira de erro.
 *
 * Sem isto, qualquer exceção durante a renderização desmontava a árvore
 * inteira e o aplicativo virava uma TELA BRANCA, sem mensagem e sem saída —
 * o pior desfecho possível para quem está no meio de um lançamento.
 *
 * Dois casos práticos que caíam aqui:
 *  1. Um deploy novo enquanto o aplicativo está aberto: o pedaço de código da
 *     próxima página não existe mais no servidor e o carregamento falha.
 *  2. Um dado inesperado vindo do banco quebrando o cálculo de uma tela.
 *
 * No caso 1 a recarga resolve sozinha, então ela é oferecida em destaque.
 */

interface Estado {
  erro: Error | null
}

const ERRO_DE_MODULO = /dynamically imported module|Importing a module script failed|Failed to fetch/i

export class Barreira extends Component<{ children: ReactNode }, Estado> {
  state: Estado = { erro: null }

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro }
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    // Deixa rastro no console do navegador para quando for preciso investigar.
    console.error('[galinhas] erro na tela', erro, info.componentStack)

    // Versão nova publicada com o aplicativo aberto: recarrega uma única vez.
    // A trava em sessionStorage evita entrar em ciclo de recarga infinita.
    if (ERRO_DE_MODULO.test(erro.message) && !sessionStorage.getItem('galinhas.recarregou')) {
      sessionStorage.setItem('galinhas.recarregou', '1')
      window.location.reload()
    }
  }

  render() {
    const { erro } = this.state
    if (!erro) return this.props.children

    return (
      <div className="min-h-dvh grid place-items-center p-5">
        <div className="cartao w-full max-w-md p-6 text-center">
          <p className="text-lg font-bold text-ink">Alguma coisa travou nesta tela</p>
          <p className="mt-2 text-sm text-mudo">
            Seus dados estão salvos no servidor — nada foi perdido. Recarregar costuma resolver.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              className="btn btn-primario w-full"
              onClick={() => {
                sessionStorage.removeItem('galinhas.recarregou')
                window.location.reload()
              }}
            >
              Recarregar o aplicativo
            </button>
            <button
              className="btn btn-neutro w-full"
              onClick={() => {
                sessionStorage.removeItem('galinhas.recarregou')
                window.location.hash = '#/'
                this.setState({ erro: null })
              }}
            >
              Voltar ao painel
            </button>
          </div>
          <details className="mt-4 text-left">
            <summary className="cursor-pointer text-xs text-mudo">Detalhe técnico</summary>
            <pre className="mt-2 overflow-auto rounded-lg bg-superficie2 p-2 text-[0.6875rem] text-mudo whitespace-pre-wrap">
              {erro.message}
            </pre>
          </details>
        </div>
      </div>
    )
  }
}

/**
 * `lazy()` que sobrevive a um deploy no meio da sessão: tenta de novo uma vez
 * e, se o arquivo realmente sumiu do servidor, recarrega a página para pegar
 * a versão nova em vez de deixar a tela em branco.
 */
export function importarComRetentativa<T>(carregar: () => Promise<T>): () => Promise<T> {
  return async () => {
    try {
      return await carregar()
    } catch (e) {
      await new Promise((r) => setTimeout(r, 600))
      try {
        return await carregar()
      } catch {
        if (!sessionStorage.getItem('galinhas.recarregou')) {
          sessionStorage.setItem('galinhas.recarregou', '1')
          window.location.reload()
        }
        throw e
      }
    }
  }
}
