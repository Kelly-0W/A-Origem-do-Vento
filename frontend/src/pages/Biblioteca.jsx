import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import BibliotecaDetalhe from '../components/BibliotecaDetalhe.jsx'
import ExplicacaoPericias from '../components/ExplicacaoPericias.jsx'
import './Biblioteca.css'

const ABAS = [
  { id: 'racas', label: 'Raças' },
  { id: 'classes', label: 'Classes' },
  { id: 'origens', label: 'Origens' },
  { id: 'elementos', label: 'Poderes' },
  { id: 'itens', label: 'Itens' },
  { id: 'reliquias', label: 'Relíquias' },
  { id: 'pericias', label: 'Perícias' },
  { id: 'bestiario', label: 'Bestiário' },
]

export default function Biblioteca() {
  const [aba, setAba] = useState('racas')
  const [busca, setBusca] = useState('')
  const [itens, setItens] = useState({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [selecionado, setSelecionado] = useState(null) // { id, item }

  useEffect(() => {
    let ativo = true

    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const resposta = await api.buscarBiblioteca(aba)
        if (!resposta.ok) {
          throw new Error(resposta.dados?.erros?.[0] || 'Não foi possível carregar esta coleção.')
        }
        if (ativo) setItens(resposta.dados?.itens ?? {})
      } catch (error) {
        if (ativo) {
          setItens({})
          setErro(error.message || 'Não foi possível carregar esta coleção.')
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    carregar()
    return () => { ativo = false }
  }, [aba])

  const entradas = Object.entries(itens).filter(([, item]) =>
    (item.nome || '').toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="biblioteca-pagina">
      <header className="biblioteca-cabecalho">
        <span className="biblioteca-sobretitulo">✦ &nbsp; Compêndio de Midgard</span>
        <h1>Biblioteca</h1>
        <p>Catálogo de raças, classes, poderes, artefatos e criaturas do mundo.</p>
      </header>

      <nav className="biblioteca-abas" aria-label="Coleções da biblioteca">
        {ABAS.map((a) => (
          <button
            key={a.id}
            onClick={() => {
              setAba(a.id)
              setSelecionado(null)
            }}
            className={`biblioteca-aba ${aba === a.id ? 'ativa' : ''}`}
            aria-pressed={aba === a.id}
          >
            {a.label}
          </button>
        ))}
      </nav>

      {aba === 'pericias' && !carregando && <ExplicacaoPericias pericias={itens} />}

      <label className="biblioteca-busca">
        <span aria-hidden="true">⌕</span>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={`Buscar ${ABAS.find((a) => a.id === aba)?.label.toLowerCase()}...`}
          aria-label="Buscar na coleção"
        />
      </label>

      {carregando ? (
        <p className="biblioteca-estado">Carregando coleção...</p>
      ) : erro ? (
        <p className="biblioteca-estado biblioteca-erro" role="alert">{erro}</p>
      ) : entradas.length === 0 ? (
        <p className="biblioteca-estado">Nada encontrado nesta coleção.</p>
      ) : (
        <div className="biblioteca-grade">
          {entradas.map(([id, item]) => (
            <button
              key={id}
              onClick={() => setSelecionado({ id, item })}
              className={`biblioteca-cartao ${selecionado?.id === id ? 'selecionado' : ''}`}
              aria-pressed={selecionado?.id === id}
            >
              <span className="biblioteca-cartao-topo">
                {item.categoria && <span>{aba === 'reliquias' ? item.categoria.replace('_', '/') : item.categoria}</span>}
                <span aria-hidden="true">↗</span>
              </span>
              <span className="biblioteca-cartao-titulo">{item.nome}</span>
              {aba === 'reliquias' && item.epiteto && <span className="biblioteca-cartao-epiteto">{item.epiteto}</span>}
              <span className="biblioteca-cartao-descricao">
                {item.descricao_curta || item.descricao || item.comportamento_e_alvo_prioritario || item.descricao_forja_zero || ''}
              </span>
              <span className="biblioteca-cartao-link">Ver detalhes <span aria-hidden="true">→</span></span>
            </button>
          ))}
        </div>
      )}

      <BibliotecaDetalhe
        colecao={aba}
        id={selecionado?.id}
        item={selecionado?.item}
        onFechar={() => setSelecionado(null)}
      />
    </div>
  )
}
