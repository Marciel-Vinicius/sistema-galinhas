import { useState, type FormEvent } from 'react'
import { normalizarUrl, salvarCredenciais } from '../lib/supabase'
import { Aviso, Texto } from '../componentes/UI'
import { IconeGalinha } from '../componentes/Icones'

/** Lê o miolo de um JWT sem quebrar quando a chave não é um JWT. */
function atobSeguro(k: string): string {
  try {
    const meio = k.split('.')[1]
    return meio ? atob(meio.replace(/-/g, '+').replace(/_/g, '/')) : ''
  } catch {
    return ''
  }
}

/** Tela mostrada só quando o app ainda não sabe onde fica o banco. */
export default function Configurar() {
  const [url, setUrl] = useState('')
  const [chave, setChave] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  function enviar(e: FormEvent) {
    e.preventDefault()
    // aceita colar direto do painel, inclusive com o sufixo /rest/v1/
    const u = normalizarUrl(url)
    const k = chave.trim()

    if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(u)) {
      return setErro('A URL deve ser parecida com https://abcdefgh.supabase.co')
    }

    /* Trava de segurança: a chave secreta ignora as regras de acesso do banco.
       Colada aqui, ficaria exposta no navegador e daria acesso total aos dados
       para qualquer pessoa. É um engano fácil de cometer, então barramos. */
    if (k.startsWith('sb_secret_') || k.startsWith('service_role')) {
      return setErro(
        'Essa é a chave SECRETA — ela nunca pode sair do painel do Supabase. ' +
          'Use a Publishable key (começa com sb_publishable_).',
      )
    }
    if (/"role"\s*:\s*"service_role"/.test(atobSeguro(k))) {
      return setErro(
        'Essa é a chave service_role, que ignora as regras de segurança. ' +
          'Use a chave anon (ou a Publishable key).',
      )
    }

    // Formatos aceitos: chave nova (sb_publishable_…) ou a antiga anon (JWT eyJ…)
    const formatoOk = k.startsWith('sb_publishable_') || k.startsWith('eyJ')
    if (!formatoOk || k.length < 30) {
      return setErro(
        'A chave deve começar com sb_publishable_ (Publishable key) ou eyJ (chave anon antiga).',
      )
    }

    salvarCredenciais(u, k)
    location.reload()
  }

  return (
    <div className="min-h-dvh grid place-items-center bg-plano px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-7">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-receita/15 text-receita-ink mb-3">
            <IconeGalinha tamanho={30} />
          </span>
          <h1 className="text-xl font-bold text-ink">Primeira configuração</h1>
          <p className="text-sm text-mudo mt-1">Conecte o app ao seu banco de dados.</p>
        </div>

        <form onSubmit={enviar} className="cartao p-5 space-y-4">
          {erro && <Aviso tom="erro">{erro}</Aviso>}

          <Aviso tom="info">
            No painel do Supabase, o botão <strong>Connect</strong> mostra os dois valores juntos.
            A chave também está em <strong>Settings → API Keys</strong>.
          </Aviso>

          <Texto
            rotulo="URL do projeto"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://abcdefgh.supabase.co"
            autoCapitalize="none"
            spellCheck={false}
            dica="É o mesmo código que aparece no endereço do painel do Supabase."
            required
          />
          <Texto
            rotulo="Publishable key"
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder="sb_publishable_..."
            autoCapitalize="none"
            spellCheck={false}
            dica="Nunca use a Secret key: ela ignora as regras de segurança do banco."
            required
          />

          <button type="submit" className="btn btn-primario w-full">
            Conectar
          </button>
        </form>
      </div>
    </div>
  )
}
