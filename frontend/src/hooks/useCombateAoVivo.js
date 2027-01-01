import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { api } from '../lib/api.js'

export function dadosDeRecursos(ficha) {
  const status = ficha.calculado?.status || {}
  return {
    vida_maxima: (status.vida ?? 0) + (ficha.bonus_vida_maxima ?? 0),
    vida_atual: ficha.vida_atual ?? ((status.vida ?? 0) + (ficha.bonus_vida_maxima ?? 0)),
    vida_temporaria: ficha.vida_temporaria ?? 0,
    sanidade_maxima: status.sanidade ?? 0,
    sanidade_atual: ficha.sanidade_atual ?? status.sanidade ?? 0,
    arche_maximo: status.arche ?? 0,
    arche_atual: ficha.arche_atual ?? status.arche ?? 0,
    defesa: status.defesa ?? 0,
    bonus_defesa: ficha.bonus_defesa ?? 0,
    deslocamento_m: status.deslocamento_m ?? 0,
    bonus_deslocamento: ficha.bonus_deslocamento ?? 0,
  }
}

export function useCombateAoVivo(uid) {
  const [campanhas, setCampanhas] = useState([])
  const [encontros, setEncontros] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroCampanhas, setErroCampanhas] = useState(null)
  const [erroEncontros, setErroEncontros] = useState(null)
  const [revisao, setRevisao] = useState(0)
  const reconectar = () => setRevisao((n) => n + 1)

  useEffect(() => {
    if (!uid) return
    setCarregando(true)
    setErroCampanhas(null)
    setCampanhas([])
    setEncontros([])
    const partes = [new Map(), new Map()]
    const prontas = [false, false]
    const atualizar = () => {
      setCampanhas([...new Map(partes.flatMap((parte) => [...parte])).values()])
      if (prontas.every(Boolean)) setCarregando(false)
    }
    const cancelar = [
      where('mestre_id', '==', uid),
      where('jogadores_uids', 'array-contains', uid),
    ].map((filtro, i) => onSnapshot(query(collection(db, 'campanhas'), filtro), (snap) => {
      partes[i] = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]))
      prontas[i] = true
      atualizar()
    }, () => {
      prontas[i] = true
      setErroCampanhas('Não foi possível acompanhar todas as campanhas.')
      atualizar()
    }))
    return () => cancelar.forEach((fn) => fn())
  }, [uid, revisao])

  // A consulta original do mestre usava mestre_id. Ela também encontra
  // encontros antigos que não têm campanha_id preenchido.
  const ids = JSON.stringify(campanhas.filter((c) => c.mestre_id !== uid).map((c) => c.id).sort())
  const consultarMestre = campanhas.some((c) => c.mestre_id === uid) || campanhas.length === 0
  useEffect(() => {
    if (!uid || carregando) return
    const campanhaIds = JSON.parse(ids)
    const partes = new Map()
    const falhas = new Map()
    const mensagemFalhas = () => falhas.size
      ? `Não foi possível acompanhar parte dos encontros (${[...new Set(falhas.values())].join(', ')}).`
      : null
    setErroEncontros(null)
    setEncontros([])
    const observar = (chave, filtro) => onSnapshot(
      query(collection(db, 'encontros'), filtro),
      (snap) => {
        falhas.delete(chave)
        setErroEncontros(mensagemFalhas())
        partes.set(chave, snap.docs.map((d) => ({ id: d.id, ordem: [], ...d.data() })))
        setEncontros([...new Map([...partes.values()].flat().map((e) => [e.id, e])).values()])
      },
      (err) => {
        falhas.set(chave, err?.code || 'falha de conexão')
        setErroEncontros(mensagemFalhas())
      },
    )
    const cancelar = [
      ...(consultarMestre ? [observar('mestre', where('mestre_id', '==', uid))] : []),
      ...campanhaIds.map((id) => observar(id, where('campanha_id', '==', id))),
    ]
    return () => cancelar.forEach((fn) => fn())
  }, [uid, ids, consultarMestre, carregando, revisao])

  return { campanhas, encontros, setEncontros, carregando, erro: erroCampanhas || erroEncontros, reconectar }
}

// A API existente fornece ao mestre os dados das fichas da campanha.
// A projeção mantém os demais participantes atualizados na visão compartilhada.
export function usePublicarRecursosDoMestre(encontro, uid) {
  const id = encontro?.id
  const campanhaId = encontro?.campanha_id
  const mestreId = encontro?.mestre_id
  useEffect(() => {
    if (!id || !campanhaId || !uid || uid !== mestreId) return
    let ativo = true
    let ocupado = false
    async function atualizar() {
      if (ocupado) return
      ocupado = true
      try {
        const { dados } = await api.buscarPersonagensDaCampanhaComoMestre(campanhaId, uid)
        if (!ativo || !dados?.sucesso) return
        const fichas = new Map(dados.itens.map((p) => [p.id, p]))
        const ref = doc(db, 'encontros', id)
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref)
          if (!snap.exists() || !ativo) return
          let mudou = false
          const participantes = (snap.data().participantes || []).map((p) => {
            const ficha = p.tipo === 'personagem' && fichas.get(p.ref_id)
            if (!ficha) return p
            const recursos = dadosDeRecursos(ficha)
            if (Object.entries(recursos).every(([campo, valor]) => p[campo] === valor)) return p
            mudou = true
            return { ...p, ...recursos }
          })
          if (mudou) tx.update(ref, { participantes, atualizado_em: serverTimestamp() })
        })
      } catch (err) {
        console.error('Não foi possível atualizar os recursos do encontro.', err)
      } finally {
        ocupado = false
      }
    }
    atualizar()
    const timer = setInterval(atualizar, 5000)
    return () => { ativo = false; clearInterval(timer) }
  }, [id, campanhaId, mestreId, uid])
}
