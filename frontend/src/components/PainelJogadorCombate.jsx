import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import { db } from '../lib/firebase.js'
import { api } from '../lib/api.js'
import { alterarRecursoPersonagem, gastarArche } from '../lib/recursosCombate.js'
import { dadosDeRecursos } from '../hooks/useCombateAoVivo.js'
import ModalBase from './ModalBase.jsx'
import PoderDetalhe from './PoderDetalhe.jsx'
import AtaqueRapidoCombate from './AtaqueRapidoCombate.jsx'
import RolagemPericiaCombate from './RolagemPericiaCombate.jsx'

export default function PainelJogadorCombate({ encontro, uid, participanteId = null, somenteAcoes = false }) {
  const proprios = (encontro.participantes || []).filter((p) =>
    p.tipo === 'personagem' && p.dono_uid === uid && (!participanteId || p.id === participanteId))
  const [escolhido, setEscolhido] = useState(null)
  const participante = proprios.find((p) => p.id === escolhido) || proprios[0]
  const personagemId = participante?.ref_id
  const [ficha, setFicha] = useState(null)
  const [elementos, setElementos] = useState({})
  const [pericias, setPericias] = useState({})
  const [catalogoHabilidades, setCatalogoHabilidades] = useState({})
  const [poder, setPoder] = useState(null)
  const [usoConfirmado, setUsoConfirmado] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [mensagem, setMensagem] = useState(null)

  useEffect(() => {
    if (!personagemId) { setFicha(null); return }
    setFicha(null)
    return onSnapshot(doc(db, 'personagens', personagemId), (snap) => {
      setFicha(snap.exists() ? { id: snap.id, ...snap.data() } : null)
    }, () => setMensagem('Não foi possível acompanhar sua ficha.'))
  }, [personagemId])

  useEffect(() => {
    let ativo = true
    Promise.all(['elementos', 'pericias', 'racas', 'classes', 'origens'].map((c) => api.buscarBiblioteca(c)))
      .then(([e, p, r, c, o]) => {
        if (!ativo) return
        setElementos(e.dados?.itens || {})
        setPericias(p.dados?.itens || {})
        setCatalogoHabilidades({ racas: r.dados?.itens || {}, classes: c.dados?.itens || {}, origens: o.dados?.itens || {} })
      }).catch(() => { if (ativo) setMensagem('Não foi possível carregar as habilidades.') })
    return () => { ativo = false }
  }, [])

  async function agir(acao) {
    if (processando) return
    setProcessando(true)
    setMensagem(null)
    try { await acao() } catch (err) { setMensagem(err.message || 'Não foi possível concluir a ação.') }
    finally { setProcessando(false) }
  }

  function abrirAcao(acao) {
    setPoder(acao)
    setUsoConfirmado(false)
    setMensagem(null)
  }

  const recursos = ficha ? dadosDeRecursos(ficha) : null
  const escolhas = ficha?.escolhas || {}
  const elementoId = escolhas.elemento_id === 'caca'
    ? elementos.caca?.espirituais?.[escolhas.espiritual_escolhido]?.elemento_id
    : escolhas.elemento_id
  const poderes = [
    ...(escolhas.poderes_escolhidos || []).map((id) => ({ id, dados: elementos[elementoId]?.poderes?.[id] })),
    ...(escolhas.poderes_homebrew_escolhidos || []).map((dados) => ({ id: dados.id, dados })),
  ].filter((p) => p.dados)
  const raca = catalogoHabilidades.racas?.[escolhas.raca_id]
  const classe = catalogoHabilidades.classes?.[escolhas.classe_id]
  const origem = catalogoHabilidades.origens?.[escolhas.origem_id]
  const escolhidas = escolhas.habilidades_escolhidas || {}
  const habilidades = [
    ...(raca?.habilidades_globais || []),
    ...(raca?.habilidades_especificas || []).filter((h) => (escolhidas.raca_linhagem || []).includes(h.id)),
    ...(classe?.habilidades || []).filter((h) => (escolhidas.classe || []).includes(h.id)),
    ...(origem?.habilidade_passiva ? [origem.habilidade_passiva] : []),
  ]
  const turnoId = encontro.ordem?.[encontro.turno_index]
  function vidaExibida(p) {
    return p.id === participante?.id && recursos
      ? [recursos.vida_atual, recursos.vida_maxima]
      : [p.vida_atual, p.vida_maxima]
  }

  return <div className="space-y-5">
    <section className="card-fantasy p-5">
      <h2 className="text-xl">{somenteAcoes ? 'Ações do personagem' : encontro.nome}</h2>
      <p className="text-sm text-mist">Rodada {encontro.rodada_atual ?? 1}</p>
      {!somenteAcoes && (!encontro.status || encontro.status === 'preparando') && (
        <p role="status" className="text-sm text-gold mt-2">Encontro em preparação. Aguardando o início pelo mestre.</p>
      )}
      {participante && <div className="mt-4 border-t border-panel-border pt-4">
        {proprios.length > 1 && <select className="campo-input mb-3" value={participante.id} onChange={(e) => {
          setEscolhido(e.target.value); setPoder(null); setMensagem(null)
        }}>
          {proprios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>}
        <div className="flex justify-between items-center gap-3">
          <h3>{participante.nome}</h3>
          <Link className="text-gold text-sm" to={`/personagens/${personagemId}`}>Abrir ficha</Link>
        </div>
        {turnoId === participante.id && <p className="text-gold text-sm">Seu turno</p>}
        {!recursos ? <p className="text-mist text-sm">Carregando ficha...</p> : <>
          {[
            ['Vida', 'vida_atual', recursos.vida_atual, recursos.vida_maxima],
            ['Sanidade', 'sanidade_atual', recursos.sanidade_atual, recursos.sanidade_maxima],
            ['Arché', 'arche_atual', recursos.arche_atual, recursos.arche_maximo],
          ].map(([nome, campo, atual, max]) => <div key={campo} className="flex items-center justify-between gap-3 py-2">
            <span>{nome} <span className="text-mist">{atual}/{max}</span></span>
            <span className="flex gap-2">
              {[-1, 1].map((delta) => <button key={delta} className="btn-secondary" disabled={processando || (delta < 0 ? atual <= 0 : atual >= max)}
                onClick={() => agir(() => alterarRecursoPersonagem(personagemId, campo, delta))}>{delta < 0 ? '−' : '+'}</button>)}
            </span>
          </div>)}
          <h3 className="mt-4 mb-2">Ações e poderes</h3>
          <div className="mb-3">
            <AtaqueRapidoCombate key={personagemId} calculado={ficha.calculado} personagemId={personagemId} campanhaId={encontro.campanha_id} />
          </div>
          <div className="flex flex-wrap gap-2">
            {poderes.map((p) => <button key={p.id} className="btn-secondary" onClick={() => abrirAcao(p)}>{p.dados.nome}</button>)}
            {habilidades.map((h, i) => <button key={`habilidade-${h.id || i}`} className="btn-secondary"
              onClick={() => abrirAcao({ dados: h, habilidade: true })}>{h.nome}</button>)}
            {!poderes.length && !habilidades.length && <p className="text-mist text-sm">Nenhuma habilidade disponível.</p>}
          </div>
        </>}
      </div>}
      {mensagem && <p role="status" className="text-sm text-gold mt-3">{mensagem}</p>}
    </section>
    {!somenteAcoes && <section className="card-fantasy p-5">
      <h3 className="mb-3">Ordem de iniciativa</h3>
      {(encontro.ordem || []).map((id, i) => {
        const p = encontro.participantes.find((item) => item.id === id)
        return p && <div key={id} className={`flex justify-between gap-2 border rounded p-3 mb-2 ${id === turnoId ? 'border-gold' : 'border-panel-border'}`}>
          <span>{i + 1}º · {p.nome}</span><span className="text-mist text-sm">Vida {vidaExibida(p).join('/')}</span>
        </div>
      })}
      <h3 className="mt-4 mb-2">Participantes</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(encontro.participantes || []).map((p) => <div key={p.id} className="border border-panel-border rounded p-3">
          <div className="font-display">{p.nome}</div>
          <div className="text-sm text-mist">Vida {vidaExibida(p).join('/')}</div>
          {(p.efeitos || []).length > 0 && <div className="text-xs text-gold mt-1">
            {p.efeitos.map((e) => e.nome).join(' · ')}
          </div>}
        </div>)}
      </div>
      <h3 className="mt-4 mb-2">Registro do combate</h3>
      {[...(encontro.log || [])].reverse().map((linha, i) => <p key={i} className="text-sm text-mist">{linha}</p>)}
    </section>}
    {poder && personagemId && <ModalBase titulo="Ação rápida" onFechar={() => setPoder(null)}>
      {poder.habilidade ? <div>
        <h3>{poder.dados.nome}</h3>
        <p className="text-sm text-mist">{poder.dados.descricao}</p>
        <button className="btn-secondary mt-3" onClick={() => setPoder(null)}>Fechar</button>
      </div> : <>
      <PoderDetalhe p={poder.dados} catalogoPericias={pericias} interativo={usoConfirmado}
        contextoRolagem={{ campanhaId: encontro.campanha_id, personagemId, poderId: poder.id,
          livre: String(poder.id).startsWith('homebrew:'), calculado: ficha?.calculado }} />
      {!usoConfirmado && <button className="btn-primary mt-3 w-full" disabled={processando || !ficha}
        onClick={() => agir(async () => {
          await gastarArche(personagemId, Number(poder.dados.custo_arche ?? 0))
          setUsoConfirmado(true)
          setMensagem(null)
        })}>Usar poder · {poder.dados.custo_arche ?? 0} Arché</button>}
      {usoConfirmado && <p className="text-xs text-gold mt-3">Uso confirmado. Role os dados disponíveis acima.</p>}
      {usoConfirmado && poder.dados.pericia && <RolagemPericiaCombate nome={poder.dados.pericia}
        catalogo={pericias} calculado={ficha?.calculado} campanhaId={encontro.campanha_id} personagemId={personagemId} />}
      {mensagem && <p role="status" className="text-sm text-gold">{mensagem}</p>}
      </>}
    </ModalBase>}
  </div>
}
