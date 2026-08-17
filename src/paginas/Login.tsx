import { useState, type FormEvent } from 'react'
import { sb, mensagemErro } from '../lib/supabase'
import { Aviso, Texto } from '../componentes/UI'
import { IconeGalinha } from '../componentes/Icones'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setAviso(null)

    if (!email.trim()) return setErro('Informe o e-mail.')
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')

    setEnviando(true)
    try {
      const c = sb()
      if (modo === 'entrar') {
        const { error } = await c.auth.signInWithPassword({ email: email.trim(), password: senha })
        if (error) throw error
      } else {
        const { data, error } = await c.auth.signUp({ email: email.trim(), password: senha })
        if (error) throw error
        if (!data.session) {
          setAviso('Conta criada. Confirme o e-mail que enviamos e depois entre.')
          setModo('entrar')
        }
      }
    } catch (err) {
      setErro(mensagemErro(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-dvh grid place-items-center bg-plano px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-7">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-receita/15 text-receita mb-3">
            <IconeGalinha tamanho={30} />
          </span>
          <h1 className="text-xl font-bold text-ink">Controle de Galinhas</h1>
          <p className="text-sm text-mudo mt-1">
            {modo === 'entrar' ? 'Entre para acessar seus dados' : 'Crie o acesso da sua conta'}
          </p>
        </div>

        <form onSubmit={enviar} className="cartao p-5 space-y-4">
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          {aviso && <Aviso tom="ok">{aviso}</Aviso>}

          <Texto
            rotulo="E-mail"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            required
          />
          <Texto
            rotulo="Senha"
            type="password"
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="••••••••"
            dica={modo === 'criar' ? 'Mínimo de 6 caracteres.' : undefined}
            required
          />

          <button type="submit" className="btn btn-primario w-full" disabled={enviando}>
            {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar acesso'}
          </button>

          <button
            type="button"
            onClick={() => {
              setModo(modo === 'entrar' ? 'criar' : 'entrar')
              setErro(null)
              setAviso(null)
            }}
            className="w-full text-center text-sm text-receita hover:underline py-1"
          >
            {modo === 'entrar' ? 'Criar um acesso novo' : 'Já tenho acesso — entrar'}
          </button>
        </form>

        <p className="text-xs text-mudo text-center mt-5 leading-relaxed">
          Todos os acessos desta conta enxergam os mesmos dados da criação.
        </p>
      </div>
    </div>
  )
}
