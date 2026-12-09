import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function RotaProtegida({ children }) {
  const { usuario, carregando } = useAuth()
  const location = useLocation()

  if (carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center text-mist font-display">
        Carregando...
      </div>
    )
  }

  if (!usuario) {
    return <Navigate to="/login" replace state={{ voltarPara: location.pathname + location.search }} />
  }

  return children
}
