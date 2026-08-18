import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/* As credenciais podem vir de três lugares, nesta ordem:
     1. public/config.js  -> window.GALINHAS_CONFIG  (editável sem recompilar)
     2. variáveis de build VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
     3. o que foi salvo pela tela de configuração inicial (localStorage)
   A chave "anon" é pública por natureza: quem protege os dados é o RLS +
   o login. Ela pode ficar no arquivo sem problema. */

declare global {
  interface Window {
    GALINHAS_CONFIG?: { url?: string; anonKey?: string }
  }
}

const CHAVE_LOCAL = 'galinhas.supabase'

function limpo(v: unknown): string {
  const s = typeof v === 'string' ? v.trim() : ''
  return s.startsWith('COLE_') || s === '' ? '' : s
}

/**
 * Normaliza a URL do projeto.
 * O painel do Supabase mostra a URL da API já com o sufixo `/rest/v1/`
 * (é o que aparece em Settings → Data API), mas a biblioteca acrescenta esse
 * trecho por conta própria. Cortamos aqui para que colar do jeito que está
 * na tela funcione.
 */
export function normalizarUrl(bruta: string): string {
  let u = bruta.trim()
  if (!u) return ''

  // colou o endereço do painel? extraímos o código do projeto dele
  const doPainel = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9-]+)/i)
  if (doPainel) return `https://${doPainel[1]}.supabase.co`

  if (!/^https?:\/\//i.test(u)) u = `https://${u}`
  try {
    const { protocol, host } = new URL(u)
    return `${protocol}//${host}`
  } catch {
    return u.replace(/\/+$/, '')
  }
}

export function lerCredenciais(): { url: string; anonKey: string } {
  const w = typeof window !== 'undefined' ? window.GALINHAS_CONFIG : undefined
  let url = limpo(w?.url)
  let anonKey = limpo(w?.anonKey)

  if (!url || !anonKey) {
    url = url || limpo(import.meta.env.VITE_SUPABASE_URL)
    anonKey = anonKey || limpo(import.meta.env.VITE_SUPABASE_ANON_KEY)
  }
  if ((!url || !anonKey) && typeof localStorage !== 'undefined') {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || '{}')
      url = url || limpo(salvo.url)
      anonKey = anonKey || limpo(salvo.anonKey)
    } catch {
      /* ignora json inválido */
    }
  }
  return { url: normalizarUrl(url), anonKey }
}

export function salvarCredenciais(url: string, anonKey: string) {
  localStorage.setItem(
    CHAVE_LOCAL,
    JSON.stringify({ url: normalizarUrl(url), anonKey: anonKey.trim() }),
  )
}

export function temCredenciais(): boolean {
  const { url, anonKey } = lerCredenciais()
  return Boolean(url && anonKey)
}

let cliente: SupabaseClient | null = null

export function sb(): SupabaseClient {
  if (cliente) return cliente
  const { url, anonKey } = lerCredenciais()
  if (!url || !anonKey) throw new Error('Supabase não configurado')
  cliente = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'galinhas.auth',
    },
  })
  return cliente
}

/** Traduz os erros mais comuns do Supabase para português claro. */
export function mensagemErro(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  const map: Record<string, string> = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar.',
    'User already registered': 'Esse e-mail já tem cadastro.',
    'Failed to fetch': 'Sem conexão com o servidor. Verifique a internet.',
    'Signups not allowed for this instance': 'O cadastro de novos usuários está desativado.',
  }
  for (const [en, pt] of Object.entries(map)) if (m.includes(en)) return pt
  if (m.includes('duplicate key') && m.includes('producao_ovos_data_key'))
    return 'Já existe registro de ovos nessa data. Edite o registro do dia.'
  if (m.includes('duplicate key') && m.includes('estoque_produtos_nome_key'))
    return 'Já existe um produto com esse nome.'
  if (m.includes('lancamentos_categoria_check')) return 'Escolha uma categoria.'
  if (m.includes('violates row-level security'))
    return 'Sem permissão. Sua sessão pode ter expirado — entre novamente.'
  return m
}
