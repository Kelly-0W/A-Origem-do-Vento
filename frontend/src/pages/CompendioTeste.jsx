import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, BookOpen, Compass, Search, Sparkles, Wind, X } from 'lucide-react'
import { api } from '../lib/api.js'
import './CompendioTeste.css'

const COLECOES = {
  itens: {
    titulo: 'Itens de jornada',
    subtitulo: 'Ferramentas, armas e relíquias à espera de uma história.',
    pasta: 'itens',
    descricao: (item) => item.descricao || (item.arma?.dano?.dados ? `Dano ${item.arma.dano.dados} · ${item.peso_base_kg ?? '—'} kg` : 'Sem descrição cadastrada.'),
  },
  bestiario: {
    titulo: 'Bestiário do véu',
    subtitulo: 'Criaturas que deixam marcas por onde o vento passa.',
    pasta: 'bestiario',
    descricao: (item) => item.comportamento_e_alvo_prioritario || item.ponto_fraco || 'Uma presença ainda sem relato.',
  },
}

const EXTENSOES_IMAGEM = ['webp', 'png', 'jpg', 'jpeg']

function MolduraVazia({ nome, tipo }) {
  return (
    <div className="v2-sem-imagem" aria-label={`Imagem de ${nome} ainda não adicionada`}>
      <Wind size={30} strokeWidth={1.2} />
      <span>arte pendente</span>
      <small>{tipo === 'itens' ? 'item' : 'criatura'}</small>
    </div>
  )
}

function Cartao({ id, item, tipo, aoAbrir }) {
  const [temImagem, setTemImagem] = useState(true)
  const [indiceExtensao, setIndiceExtensao] = useState(0)
  const definicao = COLECOES[tipo]

  function aoFalharCarregamento() {
    if (indiceExtensao < EXTENSOES_IMAGEM.length - 1) {
      setIndiceExtensao((indice) => indice + 1)
    } else {
      setTemImagem(false)
    }
  }

  return (
    <article className="v2-cartao">
      <div className="v2-ilustracao">
        {temImagem ? (
          <img
            src={`/assets/compendio/${definicao.pasta}/${id}.${EXTENSOES_IMAGEM[indiceExtensao]}`}
            alt={`Ilustração de ${item.nome}`}
            onError={aoFalharCarregamento}
          />
        ) : <MolduraVazia nome={item.nome} tipo={tipo} />}
        <span className="v2-tipo">{item.categoria || (tipo === 'itens' ? 'equipamento' : 'criatura')}</span>
      </div>
      <div className="v2-cartao-corpo">
        <h3>{item.nome}</h3>
        <p>{definicao.descricao(item)}</p>
        <button type="button" className="v2-detalhe" onClick={() => aoAbrir({ id, item, tipo })}>
          Ler registro <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  )
}

export default function CompendioTeste() {
  const [aba, setAba] = useState('itens')
  const [busca, setBusca] = useState('')
  const [dados, setDados] = useState({ itens: {}, bestiario: {} })
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [selecionado, setSelecionado] = useState(null)

  useEffect(() => {
    let ativo = true
    api.buscarBiblioteca(aba)
      .then(({ dados: resposta }) => ativo && setDados((atual) => ({ ...atual, [aba]: resposta?.itens ?? {} })))
      .catch(() => ativo && setErro(true))
      .finally(() => ativo && setCarregando(false))
    return () => { ativo = false }
  }, [aba])

  function trocarAba(proximaAba) {
    if (proximaAba === aba) return
    setCarregando(true)
    setErro(false)
    setBusca('')
    setAba(proximaAba)
  }

  const resultados = useMemo(() => Object.entries(dados[aba] || {}).filter(([, item]) =>
    item.nome?.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR')),
  ), [dados, aba, busca])

  return (
    <div className="v2-pagina">
      <header className="v2-cabecalho">
        <a className="v2-marca" href="/" title="Voltar para a versão atual">
          <span><Wind size={23} /></span>
          <strong>A origem<br /><i>do vento</i></strong>
        </a>
        <div className="v2-teste"><Sparkles size={14} /> laboratório visual</div>
        <a className="v2-voltar" href="/">Versão atual <ArrowUpRight size={15} /></a>
      </header>

      <main>
        <section className="v2-heroi">
          <div className="v2-heroi-texto">
            <p className="v2-sussurro"><Compass size={15} /> Arquivo de descobertas</p>
            <h1>Onde toda<br />lenda deixa <em>rastro.</em></h1>
            <p className="v2-intro">Uma leitura mais visual para o acervo de A Origem do Vento. Adicione arte aos arquivos e dê corpo às histórias da mesa.</p>
          </div>
          <div className="v2-rosa-dos-ventos" aria-hidden="true"><div>V</div><span>✦</span><div>N</div></div>
        </section>

        <section className="v2-arquivo" aria-labelledby="titulo-arquivo">
          <div className="v2-barra-arquivo">
            <div>
              <p className="v2-sussurro">O compêndio</p>
              <h2 id="titulo-arquivo">{COLECOES[aba].titulo}</h2>
              <p>{COLECOES[aba].subtitulo}</p>
            </div>
            <div className="v2-abas" role="tablist" aria-label="Coleção do compêndio">
              {Object.entries(COLECOES).map(([id, colecao]) => (
                <button key={id} role="tab" aria-selected={aba === id} className={aba === id ? 'ativo' : ''} onClick={() => trocarAba(id)}>
                  {id === 'itens' ? <BookOpen size={15} /> : <Wind size={15} />} {colecao.titulo.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <label className="v2-busca">
            <Search size={17} /><span className="sr-only">Buscar no compêndio</span>
            <input value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder={`Buscar em ${COLECOES[aba].titulo.toLowerCase()}…`} />
          </label>

          {carregando && <p className="v2-status">Abrindo os registros…</p>}
          {erro && <p className="v2-status">Não foi possível carregar o acervo. Verifique se a API está em execução.</p>}
          {!carregando && !erro && resultados.length === 0 && <p className="v2-status">Nenhum registro corresponde à busca.</p>}
          {!carregando && !erro && resultados.length > 0 && (
            <div className="v2-grade">{resultados.map(([id, item]) => <Cartao key={`${aba}-${id}`} id={id} item={item} tipo={aba} aoAbrir={setSelecionado} />)}</div>
          )}
        </section>
      </main>
      <footer className="v2-rodape">A Origem do Vento <span>·</span> versão de teste do compêndio</footer>
      {selecionado && <Detalhe item={selecionado.item} tipo={selecionado.tipo} aoFechar={() => setSelecionado(null)} />}
    </div>
  )
}

function Detalhe({ item, tipo, aoFechar }) {
  const dados = COLECOES[tipo]
  const descricao = dados.descricao(item)
  return (
    <div className="v2-modal-fundo" role="presentation" onMouseDown={aoFechar}>
      <section className="v2-modal" role="dialog" aria-modal="true" aria-labelledby="titulo-registro" onMouseDown={(evento) => evento.stopPropagation()}>
        <button className="v2-modal-fechar" onClick={aoFechar} aria-label="Fechar registro"><X size={18} /></button>
        <p className="v2-sussurro">Registro do compêndio</p>
        <h2 id="titulo-registro">{item.nome}</h2>
        <span className="v2-modal-tipo">{item.categoria || (tipo === 'itens' ? 'equipamento' : 'criatura')}</span>
        <p className="v2-modal-texto">{descricao}</p>
        {tipo === 'itens' && <dl className="v2-ficha-curta">
          <div><dt>Peso</dt><dd>{item.peso_base_kg != null ? `${item.peso_base_kg} kg` : 'Não informado'}</dd></div>
          <div><dt>Dano</dt><dd>{item.arma?.dano?.dados || '—'}</dd></div>
          <div><dt>Tipo</dt><dd>{item.arma?.dano?.tipo_dano || item.categoria || '—'}</dd></div>
        </dl>}
        {tipo === 'bestiario' && <dl className="v2-ficha-curta">
          <div><dt>Categoria</dt><dd>{item.categoria || 'Não informada'}</dd></div>
          <div><dt>Elemento</dt><dd>{item.elemento || 'Não informado'}</dd></div>
          <div><dt>Ponto fraco</dt><dd>{item.ponto_fraco || 'Não registrado'}</dd></div>
        </dl>}
      </section>
    </div>
  )
}
