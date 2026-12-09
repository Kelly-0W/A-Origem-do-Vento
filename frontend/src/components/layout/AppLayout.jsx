import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import TopBar from './TopBar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import VincularContaModal from '../VincularContaModal.jsx'

export default function AppLayout() {
  const { usuario } = useAuth()
  const [modalAberto, setModalAberto] = useState(false)
  const [menuAberto, setMenuAberto] = useState(false)

  return (
    <div className="app-shell">
      <Sidebar aberto={menuAberto} onFechar={() => setMenuAberto(false)} />
      <div className="app-canvas">
        <TopBar onAbrirMenu={() => setMenuAberto(true)} />

        {usuario?.isAnonymous && (
          <div className="app-aviso mx-4 sm:mx-8 mt-4 px-4 py-3 rounded-md border border-gold/40 flex items-center justify-between gap-4 flex-wrap">
            <span className="text-xs text-mist">
              Você está testando como visitante. Seus personagens ficam só neste navegador até você salvar a conta.
            </span>
            <button onClick={() => setModalAberto(true)} className="btn-secondary text-xs shrink-0">
              Salvar minha conta
            </button>
          </div>
        )}

        <main className="app-main animate-fade-up">
          <Outlet />
        </main>
      </div>

      {modalAberto && <VincularContaModal onFechar={() => setModalAberto(false)} />}
    </div>
  )
}
