import { useState, type FormEvent } from 'react'
import { salvarCredenciais } from '../lib/supabase'
import { Aviso, Texto } from '../componentes/UI'
import { IconeGalinha } from '../componentes/Icones'

/** Tela mostrada só quando o app ainda não sabe onde fica o banco. */
export default function Configurar() {
  const [url, setUrl] = useState('')
  const [chave, setChave] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  function enviar(e: FormEvent) {
    e.preventDefault()
    const u = url.trim().replace(/\/+$/, '')
    const k = chave.trim()
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(u)) {
      return setErro('A URL deve ser parecida com https://abcdefgh.supabase.co')
    }
    if (k.length < 30) return setErro('A chave anon parece incompleta.')
    salvarCredenciais(u, k)
    location.reload()
  }

  return (
    <div className="min-h-dvh grid place-items-center bg-plano px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-7">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-receita/15 text-receita mb-3">
            <IconeGalinha tamanho={30} />
          </span>
          <h1 className="text-xl font-bold text-ink">Primeira configuração</h1>
          <p className="text-sm text-mudo mt-1">Conecte o app ao seu banco de dados.</p>
        </div>

        <form onSubmit={enviar} className="cartao p-5 space-y-4">
          {erro && <Aviso tom="erro">{erro}</Aviso>}

          <Aviso tom="info">
            No painel do Supabase, abra <strong>Project Settings → API Keys</strong> e copie os dois
            valores abaixo.
          </Aviso>

          <Texto
            rotulo="URL do projeto"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://abcdefgh.supabase.co"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <Texto
            rotulo="Chave anon (public)"
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder="eyJhbGciOi..."
            autoCapitalize="none"
            spellCheck={false}
            dica="Esta chave é pública por natureza — quem protege os dados é o login."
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
