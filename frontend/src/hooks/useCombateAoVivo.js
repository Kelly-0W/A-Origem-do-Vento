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
  const [erro, setErro] = useState(null)

  useEffect(() => {
    if (!uid) return
    setCarregando(true)
    setErro(null)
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
      setErro('Não foi possível acompanhar todas as campanhas.')
      atualizar()
    }))
    return () => cancelar.forEach((fn) => fn())
  }, [uid])

  const ids = JSON.stringify(campanhas.map((c) => c.id).sort())
  useEffect(() => {
    const campanhaIds = JSON.parse(ids)
    if (!campanhaIds.length) {
      setEncontros([])
      return
    }
    const partes = new Map()
    const cancelar = campanhaIds.map((id) => onSnapshot(
      query(collection(db, 'encontros'), where('campanha_id', '==', id)),
      (snap) => {
        partes.set(id, snap.docs.map((d) => ({ id: d.id, ordem: [], ...d.data() })))
        setEncontros([...partes.values()].flat())
      },
      () => setErro('Não foi possível acompanhar os encontros desta campanha.'),
    ))
    return () => cancelar.forEach((fn) => fn())
  }, [ids])

  return { campanhas, encontros, setEncontros, carregando, erro }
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
