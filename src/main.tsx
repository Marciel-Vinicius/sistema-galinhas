import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Barreira } from './componentes/Barreira'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Barreira>
      <App />
    </Barreira>
  </StrictMode>,
)
