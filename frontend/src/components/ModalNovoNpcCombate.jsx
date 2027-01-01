import { useState } from 'react'
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { gerarIdParticipante } from '../lib/combate.js'
import ModalBase from './ModalBase.jsx'

const ACAO_VAZIA = { nome: '', descricao: '', dados: '', custo: '0' }

export default function ModalNovoNpcCombate({ encontroId, onFechar }) {
  const [nome, setNome] = useState('')
  const [vida, setVida] = useState('10')
  const [arche, setArche] = useState('0')
  const [defesa, setDefesa] = useState('10')
  const [iniciativa, setIniciativa] = useState('0')
  const [acoes, setAcoes] = useState([{ ...ACAO_VAZIA }])
  const [erro, setErro] = useState(null)
  const [salvando, setSalvando] = useState(false)

  function alterarAcao(i, campo, valor) {
    setAcoes((lista) => lista.map((a, indice) => indice === i ? { ...a, [campo]: valor } : a))
  }

  async function salvar() {
    if (!nome.trim() || salvando) return
    const numeros = [vida, arche, defesa, iniciativa].map(Number)
    if (numeros.some((n) => !Number.isFinite(n)) || numeros[0] < 1 || numeros[1] < 0 ||
      acoes.some((a) => !Number.isFinite(Number(a.custo)) || Number(a.custo) < 0 ||
        (a.dados && !/^\d+d\d+(?:\s*[+-]\s*\d+)?$/i.test(a.dados.trim())))) {
      setErro('Confira os valores e as fórmulas de dados. Use, por exemplo, 2d6 + 3.')
      return
    }
    const [vidaMaxima, arch, def, bonus] = numeros
    const npc = {
      id: gerarIdParticipante(), tipo: 'npc', ref_id: null, dono_uid: null, dono_nome: null,
      nome: nome.trim(), grau: 0, imagem_base64: null, vida_maxima: vidaMaxima, vida_atual: vidaMaxima,
      sanidade_maxima: 0, sanidade_atual: 0, arche_maximo: arch, arche_atual: arch,
      defesa: def, bonus_defesa: 0, deslocamento_m: 0, bonus_deslocamento: 0,
      iniciativa_bonus: bonus, velocidade_treinada: false, iniciativa_extra: null, iniciativa_final: null, efeitos: [],
      acoes_personalizadas: acoes.filter((a) => a.nome.trim()).map((a) => ({
        nome: a.nome.trim(), descricao: a.descricao.trim(), custo_arche: Number(a.custo),
        ...(a.dados.trim() ? { dano: { dados: a.dados.trim(), tipo: 'dano' } } : {}),
      })),
    }
    setSalvando(true); setErro(null)
    try {
      const ref = doc(db, 'encontros', encontroId)
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref)
        if (!snap.exists()) throw new Error('Encontro não encontrado.')
        tx.update(ref, { participantes: [...(snap.data().participantes || []), npc], atualizado_em: serverTimestamp() })
      })
      onFechar()
    } catch (err) { setErro(err.message || 'Não foi possível adicionar o NPC.') }
    finally { setSalvando(false) }
  }

  return <ModalBase titulo="Adicionar NPC" onFechar={onFechar}>
    <label className="block text-xs text-mist mb-3">Nome
      <input className="campo-input w-full mt-1" value={nome} onChange={(e) => setNome(e.target.value)} />
    </label>
    <div className="grid grid-cols-2 gap-2">
      {[['Vida', vida, setVida], ['Arché', arche, setArche], ['Defesa', defesa, setDefesa], ['Iniciativa', iniciativa, setIniciativa]].map(([rotulo, valor, mudar]) =>
        <label key={rotulo} className="text-xs text-mist">{rotulo}
          <input type="number" className="campo-input w-full mt-1" value={valor} onChange={(e) => mudar(e.target.value)} />
        </label>)}
    </div>
    <h3 className="mt-4 mb-2">Ações rápidas</h3>
    {acoes.map((a, i) => <div key={i} className="border border-panel-border rounded p-3 mb-2 space-y-2">
      {[['nome', 'Nome da ação'], ['descricao', 'Descrição'], ['dados', 'Dano, ex. 2d6 + 3'], ['custo', 'Custo de Arché']].map(([campo, rotulo]) =>
        <label key={campo} className="block text-xs text-mist">{rotulo}
          <input className="campo-input w-full mt-1" value={a[campo]} onChange={(e) => alterarAcao(i, campo, e.target.value)} />
        </label>)}
    </div>)}
    <button className="btn-secondary text-xs" onClick={() => setAcoes((lista) => [...lista, { ...ACAO_VAZIA }])}>+ Ação</button>
    {erro && <p role="alert" className="text-blood-bright text-xs mt-2">{erro}</p>}
    <button className="btn-primary w-full mt-4" disabled={!nome.trim() || salvando} onClick={salvar}>Adicionar NPC</button>
  </ModalBase>
}
