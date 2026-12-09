import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, BookOpen, Compass, Crosshair, Flame, LibraryBig, ScrollText, Sparkles, UsersRound, Wind } from 'lucide-react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'

const LIMITE_PREVIA = 3

export default function Dashboard() {
  const { usuario, carregando: carregandoAuth } = useAuth()
  const nome = usuario?.displayName || 'Aventureiro'
  const [personagens, setPersonagens] = useState([])
  const [racas, setRacas] = useState({})
  const [classes, setClasses] = useState({})
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (carregandoAuth || !usuario) return

    async function carregar() {
      setCarregando(true)
      try {
        const [racasResp, classesResp] = await Promise.all([
          api.buscarBiblioteca('racas'),
          api.buscarBiblioteca('classes'),
        ])
        setRacas(racasResp.dados?.itens ?? {})
        setClasses(classesResp.dados?.itens ?? {})

        const q = query(collection(db, 'personagens'), where('dono_uid', '==', usuario.uid))
        const snap = await getDocs(q)
        const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        lista.sort((a, b) => (b.atualizado_em?.seconds ?? 0) - (a.atualizado_em?.seconds ?? 0))
        setPersonagens(lista.slice(0, LIMITE_PREVIA))
      } catch (err) {
        console.error(err)
      } finally {
        setCarregando(false)
      }
    }
    carregar()
  }, [usuario, carregandoAuth])

  return (
    <div className="portal">
      <section className="portal-hero">
        <div className="portal-heroi-texto">
          <p className="portal-rubrica"><Sparkles size={14} /> Livro de jornadas</p>
          <h1>O vento já sabe<br />o caminho, <em>{nome}.</em></h1>
          <p>Retome uma história, reúna a mesa ou escreva a primeira página de uma nova lenda.</p>
          <div className="portal-acoes">
            <Link to="/personagens/novo" className="portal-cta"><UsersRound size={17} /> Criar personagem</Link>
            <Link to="/campanhas" className="portal-link">Abrir campanhas <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </section>

      <div className="portal-divisor"><span>Seu círculo de jogo</span></div>
      <section className="portal-corpo">
        <div className="portal-personagens">
          <div className="portal-cabecalho-secao"><div><p className="portal-rubrica"><ScrollText size={14} /> Personagens</p><h2>Quem caminha com você</h2></div><Link to="/personagens">Ver todos <ArrowUpRight size={15} /></Link></div>
          {carregando ? <p className="portal-status">Abrindo suas fichas…</p> : personagens.length === 0 ? (
            <Link to="/personagens/novo" className="portal-vazio"><Wind size={26} /><span>Seu grupo ainda não tem um rosto. <b>Forje o primeiro personagem.</b></span><ArrowUpRight size={18} /></Link>
          ) : (
            <div className="portal-fichas">{personagens.map((p, indice) => <FichaPortal key={p.id} personagem={p} indice={indice} racas={racas} classes={classes} />)}</div>
          )}
        </div>
        <aside className="portal-atalhos">
          <p className="portal-rubrica"><Compass size={14} /> Próximo passo</p>
          <Link to="/combate"><Crosshair size={21} /><span><b>Abrir combate</b><small>Ordem, condições e turnos</small></span><ArrowUpRight size={15} /></Link>
          <Link to="/biblioteca"><LibraryBig size={21} /><span><b>Consultar compêndio</b><small>Itens, poderes e criaturas</small></span><ArrowUpRight size={15} /></Link>
          <Link to="/homebrew"><BookOpen size={21} /><span><b>Criar para a mesa</b><small>Poderes e habilidades próprias</small></span><ArrowUpRight size={15} /></Link>
          <div className="portal-nota"><Flame size={17} /><p><b>A mesa começa aqui.</b> Todas as mudanças em fichas e campanhas são salvas no seu espaço de jogo.</p></div>
        </aside>
      </section>
    </div>
  )
}

function FichaPortal({ personagem, indice, racas, classes }) {
  const nomePersonagem = personagem.escolhas?.nome_personagem || 'Personagem sem nome'
  const raca = racas[personagem.escolhas?.raca_id]?.nome || personagem.escolhas?.raca_id || 'Origem desconhecida'
  const classe = classes[personagem.escolhas?.classe_id]?.nome || personagem.escolhas?.classe_id || 'Sem vocação'
  const vida = personagem.calculado?.status?.vida
  return <Link to={`/personagens/${personagem.id}`} className="portal-ficha">
    <span className="portal-indice">0{indice + 1}</span>
    <div className="portal-retrato">{personagem.imagem_base64 ? <img src={personagem.imagem_base64} alt={nomePersonagem} /> : <Wind size={26} />}</div>
    <div className="portal-ficha-corpo"><h3>{nomePersonagem}</h3><p>{raca} <i>·</i> {classe}</p></div>
    <div className="portal-vida">{vida != null ? <><b>{vida}</b><span>vida</span></> : <ArrowUpRight size={18} />}</div>
  </Link>
}
