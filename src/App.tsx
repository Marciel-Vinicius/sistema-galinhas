import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { temCredenciais } from './lib/supabase'
import { ProvedorAuth, useAuth } from './lib/auth'
import { ProvedorDados, useDados } from './lib/dados'
import Layout from './componentes/Layout'
import Login from './paginas/Login'
import Configurar from './paginas/Configurar'
import { Aviso, Carregando } from './componentes/UI'
import { Barreira, importarComRetentativa as ret } from './componentes/Barreira'

/* Cada tela é carregada sob demanda. Quando sai uma versão nova enquanto o
   aplicativo está aberto, o arquivo antigo deixa de existir no servidor e o
   carregamento falha — `ret` tenta de novo e, se ainda assim falhar, recarrega
   a página. Antes disso, a tela simplesmente ficava em branco. */
const Painel = lazy(ret(() => import('./paginas/Painel')))
const Lancamentos = lazy(ret(() => import('./paginas/Lancamentos')))
const AReceber = lazy(ret(() => import('./paginas/AReceber')))
const Producao = lazy(ret(() => import('./paginas/Producao')))
const Dre = lazy(ret(() => import('./paginas/Dre')))
const Plantel = lazy(ret(() => import('./paginas/Plantel')))
const Estoque = lazy(ret(() => import('./paginas/Estoque')))
const Clientes = lazy(ret(() => import('./paginas/Clientes')))
const Saude = lazy(ret(() => import('./paginas/Saude')))
const Relatorios = lazy(ret(() => import('./paginas/Relatorios')))
const Ajustes = lazy(ret(() => import('./paginas/Ajustes')))

function Protegido() {
  const { carregando: erroCarregando, erro, recarregar } = useDados()

  if (erroCarregando) return <Carregando texto="Buscando seus dados…" />

  if (erro) {
    return (
      <div className="p-4 max-w-lg mx-auto space-y-3">
        <Aviso tom="erro">
          <p className="font-semibold mb-1">Não consegui carregar os dados</p>
          <p className="text-xs opacity-90">{erro}</p>
        </Aviso>
        <button className="btn btn-neutro w-full" onClick={() => void recarregar()}>
          Tentar de novo
        </button>
        {typeof navigator !== 'undefined' && !navigator.onLine && (
          <p className="text-center text-xs text-mudo">
            Seu aparelho está sem internet. Os dados ficam no servidor, então é preciso conexão
            para abrir e para salvar.
          </p>
        )}
      </div>
    )
  }

  return (
    <Barreira>
      <Suspense fallback={<Carregando />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Painel />} />
            <Route path="lancamentos" element={<Lancamentos />} />
            <Route path="a-receber" element={<AReceber />} />
            <Route path="producao" element={<Producao />} />
            <Route path="dre" element={<Dre />} />
            <Route path="plantel" element={<Plantel />} />
            <Route path="estoque" element={<Estoque />} />
            <Route path="clientes" element={<Clientes />} />
            <Route path="saude" element={<Saude />} />
            <Route path="relatorios" element={<Relatorios />} />
            <Route path="ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </Barreira>
  )
}

function Portao() {
  const { sessao, carregando } = useAuth()
  if (carregando) return <Carregando texto="Entrando…" />
  if (!sessao) return <Login />
  return (
    <ProvedorDados>
      <Protegido />
    </ProvedorDados>
  )
}

export default function App() {
  if (!temCredenciais()) return <Configurar />
  return (
    <HashRouter>
      <ProvedorAuth>
        <Portao />
      </ProvedorAuth>
    </HashRouter>
  )
}
