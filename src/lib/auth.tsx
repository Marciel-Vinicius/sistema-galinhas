import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { sb } from './supabase'

interface Ctx {
  sessao: Session | null
  carregando: boolean
  sair: () => Promise<void>
}

const AuthCtx = createContext<Ctx | null>(null)

export function ProvedorAuth({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const c = sb()
    let vivo = true

    c.auth.getSession().then(({ data }) => {
      if (!vivo) return
      setSessao(data.session)
      setCarregando(false)
    })

    const { data: sub } = c.auth.onAuthStateChange((_e, s) => {
      if (vivo) setSessao(s)
    })

    return () => {
      vivo = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const valor = useMemo<Ctx>(
    () => ({
      sessao,
      carregando,
      sair: async () => {
        await sb().auth.signOut()
      },
    }),
    [sessao, carregando],
  )

  return <AuthCtx.Provider value={valor}>{children}</AuthCtx.Provider>
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('useAuth fora do ProvedorAuth')
  return c
}
