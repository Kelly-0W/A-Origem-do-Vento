import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, FlaskConical, LayoutGrid, Menu, Settings, ShieldQuestion, Sparkles, Swords, Users, Wind, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import NotificacaoSino from '../NotificacaoSino.jsx'
import ListaAmigos from '../ListaAmigos.jsx'
import './TesteV2Layout.css'

const LINKS = [
  { fim: true, para: '/teste-v2', rotulo: 'Painel', icone: LayoutGrid, descricao: 'Sua mesa' },
  { para: '/teste-v2/personagens', rotulo: 'Personagens', icone: Users, descricao: 'Fichas e evolução' },
  { para: '/teste-v2/campanhas', rotulo: 'Campanhas', icone: BookOpen, descricao: 'Mesas em curso' },
  { para: '/teste-v2/combate', rotulo: 'Combate', icone: Swords, descricao: 'Ordem e condições' },
  { para: '/teste-v2/biblioteca', rotulo: 'Compêndio', icone: Wind, descricao: 'Itens e bestiário' },
  { para: '/teste-v2/homebrew', rotulo: 'Criações', icone: FlaskConical, descricao: 'Conteúdo da mesa' },
  { para: '/teste-v2/configuracoes', rotulo: 'Configurações', icone: Settings, descricao: 'Conta e amigos' },
]

function tituloDaRota(pathname) {
  const encontrado = [...LINKS].sort((a, b) => b.para.length - a.para.length).find((link) => pathname.startsWith(link.para))
  return encontrado || LINKS[0]
}

export default function TesteV2Layout() {
  const { usuario, sair } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const rota = tituloDaRota(location.pathname)
  const nome = usuario?.displayName || (usuario?.isAnonymous ? 'Visitante' : 'Aventureiro')

  function manterNaVersaoTeste(evento) {
    const link = evento.target.closest('a[href]')
    if (!link || link.target || link.dataset.semTeste) return
    const destino = link.getAttribute('href')
    if (!destino || !destino.startsWith('/') || destino.startsWith('/teste-v2')) return
    evento.preventDefault()
    navigate(`/teste-v2${destino}`)
    setMenuAberto(false)
  }

  async function encerrarSessao() {
    await sair()
    navigate('/login')
  }

  return (
    <div className="teste-v2-shell" onClickCapture={manterNaVersaoTeste}>
      {menuAberto && <button className="teste-v2-sombra" aria-label="Fechar menu" onClick={() => setMenuAberto(false)} />}
      <aside className={`teste-v2-menu ${menuAberto ? 'aberto' : ''}`}>
        <div>
          <div className="teste-v2-identidade">
            <span className="teste-v2-simbolo"><Wind size={22} /></span>
            <span><strong>A Origem</strong><i>do Vento</i></span>
            <button className="teste-v2-fechar" onClick={() => setMenuAberto(false)} aria-label="Fechar menu"><X size={19} /></button>
          </div>
          <p className="teste-v2-versao"><Sparkles size={12} /> versão de ensaio</p>
          <nav aria-label="Navegação principal">
            {LINKS.map(({ para, rotulo, icone: Icon, descricao, fim }) => (
              <NavLink key={para} to={para} end={fim} onClick={() => setMenuAberto(false)} className="teste-v2-link">
                <Icon size={18} /><span><b>{rotulo}</b><small>{descricao}</small></span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="teste-v2-perfil">
          <div className="teste-v2-avatar">{nome[0]?.toUpperCase()}</div>
          <div><b>{nome}</b><small>{usuario?.isAnonymous ? 'Sessão de visitante' : 'Conta conectada'}</small></div>
          <button onClick={encerrarSessao}>Sair</button>
        </div>
      </aside>
      <section className="teste-v2-area">
        <header className="teste-v2-topo">
          <button className="teste-v2-abrir" onClick={() => setMenuAberto(true)} aria-label="Abrir menu"><Menu size={19} /></button>
          <div className="teste-v2-contexto"><span>{rota.rotulo}</span><p>{rota.descricao}</p></div>
          <div className="teste-v2-acoes">
            <a href="mailto:aorigemdovento@gmail.com" data-sem-teste aria-label="Pedir suporte"><ShieldQuestion size={18} /></a>
            <NotificacaoSino /><ListaAmigos />
          </div>
        </header>
        <main className="teste-v2-conteudo"><Outlet /></main>
      </section>
    </div>
  )
}
