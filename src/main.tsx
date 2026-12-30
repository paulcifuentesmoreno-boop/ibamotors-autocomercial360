import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { DEMO } from './lib/supabase'
const Router = DEMO ? MemoryRouter : BrowserRouter
import './index.css'
import App from './App'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './components/ui'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider>
    </Router>
  </StrictMode>,
)
