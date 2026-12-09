import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutGrid, Users, BookOpen, Swords, Library, FlaskConical, Settings, Compass, LogOut, X, Sparkles,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'

const ITENS = [
  { to: '/', label: 'Painel', icon: LayoutGrid, fim: true },
  { to: '/personagens', label: 'Personagens', icon: Users },
  { to: '/campanhas', label: 'Campanhas', icon: BookOpen },
  { to: '/combate', label: 'Combate', icon: Swords },
  { to: '/biblioteca', label: 'Biblioteca', icon: Library },
  { to: '/homebrew', label: 'Homebrew', icon: FlaskConical },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
]

// Em telas md+ funciona como sempre (coluna fixa, sempre visível). Abaixo
// de md vira um menu off-canvas: fica fora da tela (`-translate-x-full`)
// até `aberto` ficar true, quando desliza pra dentro -- controlado pelo
// botão de hambúrguer da TopBar, via AppLayout.
export default function Sidebar({ aberto, onFechar }) {
  const { usuario, sair } = useAuth()
  const navigate = useNavigate()
  const nome = usuario?.displayName || (usuario?.isAnonymous ? 'Visitante' : 'Aventureiro')

  async function aoSair() {
    await sair()
    navigate('/login')
  }

  return (
    <>
      {/* Fundo escurecido atrás do menu, só em mobile e só quando aberto */}
      {aberto && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={onFechar} />
      )}

      <aside className={`app-sidebar ${aberto ? 'aberto' : ''}`}>
        <div>
          <div className="app-brand">
            <div className="app-brand-selo">
              <Compass size={39} strokeWidth={1.25} />
              <span aria-hidden="true">✦</span>
            </div>
            <div className="app-brand-nome">
              <span>A Origem</span>
              <strong>do Vento</strong>
              <small>Crônicas de Midgard</small>
            </div>
            <button onClick={onFechar} className="app-sidebar-fechar" aria-label="Fechar menu">
              <X size={20} />
            </button>
          </div>

          <div className="app-nav-legenda">Jornada</div>
          <nav className="app-nav" aria-label="Navegação principal">
            {ITENS.map(({ to, label, icon: Icon, fim }) => (
              <NavLink
                key={to}
                to={to}
                end={fim}
                onClick={onFechar}
                className={({ isActive }) => `app-nav-link ${isActive ? 'ativo' : ''}`}
              >
                <Icon size={17} strokeWidth={1.7} />
                <span>{label}</span>
              </NavLink>
            ))}
            <a
              href="/teste-v2"
              target="_blank"
              rel="noreferrer"
              className="app-nav-link app-nav-teste"
              title="Abre a versão de teste em uma nova aba"
            >
              <Sparkles size={17} strokeWidth={1.7} /> <span>Versão de teste</span>
            </a>
          </nav>
        </div>

        <div className="app-profile">
          <div className="app-profile-identidade">
            <div className="app-avatar">
              {nome[0]?.toUpperCase()}
            </div>
            <div className="app-profile-texto">
              <strong>{nome}</strong>
              <span>{usuario?.isAnonymous ? 'Visitante' : 'Jogador'}</span>
            </div>
          </div>
          <button onClick={aoSair} className="app-sair">
            <LogOut size={15} /> <span>Sair</span>
          </button>
        </div>
      </aside>
    </>
  )
}
