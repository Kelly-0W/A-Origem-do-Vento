import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase.js'

export function limitesRecurso(personagem, campo) {
  const status = personagem.calculado?.status || {}
  if (campo === 'vida_atual') return { min: 0, max: (status.vida ?? 0) + (personagem.bonus_vida_maxima ?? 0) }
  if (campo === 'sanidade_atual') return { min: 0, max: status.sanidade ?? 0 }
  if (campo === 'arche_atual') return { min: 0, max: status.arche ?? 0 }
  throw new Error('Recurso desconhecido.')
}

export async function alterarRecursoPersonagem(id, campo, delta) {
  if (!Number.isFinite(delta)) throw new Error('Quantidade inválida.')
  return runTransaction(db, async (transacao) => {
    const ref = doc(db, 'personagens', id)
    const snap = await transacao.get(ref)
    if (!snap.exists()) throw new Error('Personagem não encontrado.')
    const personagem = snap.data()
    const { min, max } = limitesRecurso(personagem, campo)
    const atual = personagem[campo] ?? max
    const novo = Math.max(min, Math.min(max, Math.round((atual + delta) * 10) / 10))
    if (novo !== atual) transacao.update(ref, { [campo]: novo, atualizado_em: serverTimestamp() })
    return novo
  })
}

export async function gastarArche(id, custo) {
  if (!Number.isFinite(custo) || custo < 0) throw new Error('Custo inválido.')
  return runTransaction(db, async (transacao) => {
    const ref = doc(db, 'personagens', id)
    const snap = await transacao.get(ref)
    if (!snap.exists()) throw new Error('Personagem não encontrado.')
    const ficha = snap.data()
    const atual = ficha.arche_atual ?? ficha.calculado?.status?.arche ?? 0
    if (atual < custo) throw new Error('Arché insuficiente.')
    if (custo) transacao.update(ref, { arche_atual: atual - custo, atualizado_em: serverTimestamp() })
    return atual - custo
  })
}
