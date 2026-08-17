import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { temCredenciais } from './lib/supabase'
import { ProvedorAuth, useAuth } from './lib/auth'
import { ProvedorDados, useDados } from './lib/dados'
import Layout from './componentes/Layout'
import Login from './paginas/Login'
import Configurar from './paginas/Configurar'
import { Aviso, Carregando } from './componentes/UI'

const Painel = lazy(() => import('./paginas/Painel'))
const Lancamentos = lazy(() => import('./paginas/Lancamentos'))
const AReceber = lazy(() => import('./paginas/AReceber'))
const Producao = lazy(() => import('./paginas/Producao'))
const Dre = lazy(() => import('./paginas/Dre'))
const Plantel = lazy(() => import('./paginas/Plantel'))
const Estoque = lazy(() => import('./paginas/Estoque'))
const Clientes = lazy(() => import('./paginas/Clientes'))
const Saude = lazy(() => import('./paginas/Saude'))
const Relatorios = lazy(() => import('./paginas/Relatorios'))
const Ajustes = lazy(() => import('./paginas/Ajustes'))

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
      </div>
    )
  }

  return (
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
