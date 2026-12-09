import { Menu, ShieldQuestion } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import NotificacaoSino from '../NotificacaoSino.jsx'
import ListaAmigos from '../ListaAmigos.jsx'

export default function TopBar({ onAbrirMenu }) {
  const { pathname } = useLocation()
  const paginas = [
    ['/personagens/novo', 'Criar personagem'],
    ['/personagens/', 'Ficha de personagem'],
    ['/personagens', 'Personagens'],
    ['/campanhas/', 'Detalhes da campanha'],
    ['/campanhas', 'Campanhas'],
    ['/combate', 'Combate'],
    ['/biblioteca', 'Biblioteca'],
    ['/homebrew', 'Homebrew'],
    ['/configuracoes', 'Configurações'],
  ]
  const titulo = pathname === '/'
    ? 'Painel'
    : paginas.find(([rota]) => pathname.startsWith(rota))?.[1] || 'A Origem do Vento'

  return (
      <header className="app-topbar">
        <button
          onClick={onAbrirMenu}
          className="app-menu-abrir"
          aria-label="Abrir menu"
        >
          <Menu size={18} />
        </button>
        <div className="app-topbar-titulo">
          <span>O seu mundo</span>
          <strong>{titulo}</strong>
        </div>
        <div className="app-topbar-acoes">
          <a
            href="mailto:aorigemdovento@gmail.com"
            className="app-topbar-suporte"
            aria-label="Suporte"
          >
            <ShieldQuestion size={18} />
          </a>
          <NotificacaoSino />
          <ListaAmigos />
        </div>
      </header>
  )
}
