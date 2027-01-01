import { useEffect, useState } from 'react'
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { api } from '../lib/api.js'
import { db } from '../lib/firebase.js'
import { bonusTreinamento } from '../lib/combate.js'
import { extrairOpcoesRolagemPoder } from '../lib/formulasPoder.js'
import { resolverFormulaDados } from '../lib/dadosCombate.js'
import ModalBase from './ModalBase.jsx'

function rolarDados({ quantidade, lados, modificador }) {
  const valores = Array.from({ length: quantidade }, () => Math.floor(Math.random() * lados) + 1)
  return { valores, total: valores.reduce((soma, valor) => soma + valor, modificador) }
}

export default function PainelAcoesCriatura({ encontroId, participante }) {
  const [catalogos, setCatalogos] = useState(null)
  const [acao, setAcao] = useState(null)
  const [usada, setUsada] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [erro, setErro] = useState(null)
  const [processando, setProcessando] = useState(false)

  useEffect(() => {
    let ativo = true
    Promise.all(['bestiario', 'pericias', 'constantes_ascensao'].map((c) => api.buscarBiblioteca(c)))
      .then(([b, p, c]) => {
        if (ativo) setCatalogos({ bestiario: b.dados?.itens || {}, pericias: p.dados?.itens || {},
          marcos: c.dados?.itens?.bonus_treinamento_pericia?.marcos || {} })
      }).catch(() => { if (ativo) setErro('Não foi possível carregar as ações.') })
    return () => { ativo = false }
  }, [])

  const monstro = participante.tipo === 'monstro' ? catalogos?.bestiario?.[participante.ref_id] : null
  const grau = participante.grau || 0
  const disponivel = (a) => a.inata || a.grau_ascensao == null || a.grau_ascensao <= grau
  const acoes = monstro ? [
    ...(monstro.ataques_basicos || []).map((a) => ({ ...a, grupo: 'Ataque' })),
    ...(monstro.habilidades?.lista || []).filter(disponivel).map((a) => ({ ...a, grupo: 'Habilidade' })),
    ...(monstro.manipulacao_elemental?.lista || []).filter(disponivel).map((a) => ({ ...a, grupo: 'Poder' })),
  ] : (participante.acoes_personalizadas || []).map((a) => ({ ...a, grupo: 'Ação' }))
  const atributos = monstro?.atributos || {}
  const pericias = Object.fromEntries(Object.entries(catalogos?.pericias || {}).map(([id, p]) => {
    const treinada = (monstro?.pericias_treinadas || []).includes(id)
    return [id, { treinada, bonus_total: (atributos[p.atributo] || 0) + (treinada ? bonusTreinamento(grau, catalogos?.marcos) : 0) }]
  }))
  const calculado = { atributos_finais: atributos, pericias }
  const opcoes = acao ? extrairOpcoesRolagemPoder({
    ...acao, dano: acao.dano ? { ...acao.dano, atributo_bonus: acao.dano.atributo, tipo: acao.dano.tipo || 'dano' } : null,
  }, catalogos?.pericias || {}) : []
  const periciaId = acao?.pericia
  const bonusPericia = acao?.bonus_pericia ?? pericias[periciaId]?.bonus_total

  async function registrar(texto, custo = 0) {
    const ref = doc(db, 'encontros', encontroId)
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref)
      if (!snap.exists()) throw new Error('Encontro não encontrado.')
      const encontro = snap.data()
      const alvo = encontro.participantes.find((p) => p.id === participante.id)
      if (!alvo) throw new Error('Participante não encontrado.')
      if ((alvo.arche_atual || 0) < custo) throw new Error('Arché insuficiente.')
      const participantes = custo ? encontro.participantes.map((p) => p.id === alvo.id
        ? { ...p, arche_atual: p.arche_atual - custo } : p) : encontro.participantes
      tx.update(ref, { participantes, log: [...(encontro.log || []), texto].slice(-100), atualizado_em: serverTimestamp() })
    })
  }

  async function executar(fn) {
    if (processando) return
    setProcessando(true); setErro(null)
    try { await fn() } catch (err) { setErro(err.message || 'Não foi possível concluir a ação.') }
    finally { setProcessando(false) }
  }

  function abrir(item) {
    setAcao(item); setUsada(false); setResultado(null); setErro(null)
  }

  function rolar(formula, rotulo) {
    const dados = resolverFormulaDados(formula, calculado, catalogos?.pericias)
    if (!dados) { setErro('Fórmula indisponível para rolagem.'); return }
    const rolagem = rolarDados(dados)
    executar(async () => {
      await registrar(`${participante.nome} — ${acao.nome}: ${rotulo} = ${rolagem.total} (${formula}).`)
      setResultado(`${rotulo}: ${rolagem.total} · Dados: ${rolagem.valores.join(', ')}`)
    })
  }

  function rolarPericia() {
    const rolagem = rolarDados({ quantidade: 1, lados: 20, modificador: bonusPericia })
    executar(async () => {
      await registrar(`${participante.nome} — ${acao.nome}: teste ${rolagem.total}.`)
      setResultado(`Teste: ${rolagem.total} · D20: ${rolagem.valores[0]}`)
    })
  }

  return <section className="card-fantasy p-4 mt-5 border-gold/40">
    <div className="text-xs uppercase tracking-widest text-gold">Ações rápidas do mestre</div>
    <h3 className="text-xl mt-1">{participante.nome}</h3>
    <p className="text-xs text-mist mb-3">Participante do turno atual</p>
    {participante.tipo === 'monstro' && !catalogos && !erro && <p className="text-sm text-mist">Carregando ações...</p>}
    <div className="flex flex-wrap gap-2">
      {acoes.map((a, i) => <button key={a.id || i} className="btn-secondary text-xs" onClick={() => abrir(a)}>{a.grupo} · {a.nome}</button>)}
    </div>
    {catalogos && !acoes.length && <p className="text-sm text-mist">Nenhuma ação cadastrada.</p>}
    {erro && !acao && <p role="alert" className="text-xs text-blood-bright">{erro}</p>}
    {acao && <ModalBase titulo={acao.nome} onFechar={() => setAcao(null)}>
      <p className="text-sm text-mist">{acao.descricao || acao.efeito}</p>
      {acao.condicao && <p className="text-xs text-mist mt-2">Condição · {acao.condicao}</p>}
      {!usada && <button className="btn-primary mt-3 w-full" disabled={processando} onClick={() => executar(async () => {
        const custo = Math.max(0, Number(acao.custo_arche) || 0)
        await registrar(`${participante.nome} usou ${acao.nome}${custo ? ` (−${custo} Arché)` : ''}.`, custo)
        setUsada(true)
      })}>Usar ação{acao.custo_arche ? ` · ${acao.custo_arche} Arché` : ''}</button>}
      {usada && <>
        {bonusPericia != null && <button className="btn-secondary mt-3" disabled={processando} onClick={rolarPericia}>Rolar D20 · {catalogos?.pericias?.[periciaId]?.nome || 'Teste'}</button>}
        {opcoes.map((o, i) => <button key={i} className="btn-secondary mt-3" disabled={processando} onClick={() => rolar(o.formula, o.rotulo)}>{o.rotulo}</button>)}
      </>}
      {resultado && <p role="status" className="text-gold text-sm mt-3">{resultado}</p>}
      {erro && <p role="alert" className="text-blood-bright text-sm mt-3">{erro}</p>}
    </ModalBase>}
  </section>
}
