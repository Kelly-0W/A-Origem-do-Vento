import { useEffect, useState } from 'react'
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { Trash2 } from 'lucide-react'
import { db } from '../lib/firebase.js'
import { api } from '../lib/api.js'
import RolagemDado from './RolagemDado.jsx'
import { nomePericia } from '../lib/formato.js'

export default function HistoricoRolagens({ campanhaId, ehMestre, usuario, catalogo }) {
  const [rolagens, setRolagens] = useState([])
  const [limite, setLimite] = useState(50)
  const [erro, setErro] = useState(null)
  const [excluindoId, setExcluindoId] = useState(null)
  const [limpando, setLimpando] = useState(false)

  useEffect(() => {
    if (!campanhaId || !usuario) return undefined
    const q = query(
      collection(db, 'campanhas', campanhaId, 'rolagens'),
      orderBy('created_at', 'desc'),
      limit(limite)
    )
    return onSnapshot(q, (snap) => {
      setErro(null)
      setRolagens(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    }, () => setErro('Não foi possível acompanhar o histórico em tempo real.'))
  }, [campanhaId, usuario, limite])

  async function excluir(rolagem) {
    if (!window.confirm(`Excluir a rolagem de ${rolagem.personagem_nome} em ${rolagem.pericia_nome}?`)) return
    setExcluindoId(rolagem.id)
    setErro(null)
    const { ok, dados } = await api.excluirRolagem({ campanhaId, rolagemId: rolagem.id })
    if (!ok || !dados?.sucesso) setErro(dados?.erros?.[0] || 'Não foi possível excluir a rolagem.')
    setExcluindoId(null)
  }

  async function limpar() {
    if (!window.confirm('Limpar todas as rolagens desta campanha? Esta ação não pode ser desfeita.')) return
    setLimpando(true)
    setErro(null)
    const { ok, dados } = await api.limparRolagens(campanhaId)
    if (!ok || !dados?.sucesso) setErro(dados?.erros?.[0] || 'Não foi possível limpar o histórico.')
    setLimpando(false)
  }

  function formatarData(valor) {
    if (!valor) return 'Agora'
    const data = typeof valor.toDate === 'function' ? valor.toDate() : new Date(valor)
    return Number.isNaN(data.getTime()) ? 'Agora' : data.toLocaleString('pt-BR')
  }

  return (
    <section className="card-fantasy p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4 gap-3">
        <h2 className="text-xl font-display">Histórico de rolagens</h2>
        {ehMestre && rolagens.length > 0 && (
          <button type="button" onClick={limpar} disabled={limpando} className="text-xs text-mist hover:text-blood-bright disabled:opacity-50">
            {limpando ? 'Limpando...' : 'Limpar histórico'}
          </button>
        )}
      </div>
      {erro && <p className="text-blood-bright text-xs mb-3">{erro}</p>}
      {rolagens.length === 0 ? (
        <p className="text-mist text-sm">Nenhuma rolagem registrada nesta campanha.</p>
      ) : (
        <div className="space-y-2">
          {rolagens.map((r) => (
            <article key={r.id} className="flex items-center gap-3 rounded border border-panel-border px-3 py-2 bg-void/20">
              <RolagemDado
                compacto
                resultado={{ natural: r.natural }}
                formula={['poder', 'livre'].includes(r.tipo_registro) ? r.formula : 'D20'}
                animar={false}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm">
                  <span className="text-gold font-semibold">{r.personagem_nome}</span>
                  {r.jogador_nome && <span className="text-mist"> · {r.jogador_nome}</span>}
                </div>
                {r.tipo_registro === 'poder' ? (
                  <div className="text-xs text-mist mt-0.5">
                    {r.tipo_efeito === 'cura' ? 'Cura' : 'Dano'} · {r.formula} · {r.valores_dados.map((valor, indice) => `Dado ${indice + 1}: ${valor}`).join(' · ')} = {r.natural}
                    {r.modificador !== 0 && ` · Modificador ${r.modificador > 0 ? '+' : ''}${r.modificador}`}
                  </div>
                ) : r.tipo_registro === 'livre' ? (
                  <div className="text-xs text-mist mt-0.5">
                    Rolagem livre · {r.formula} · {r.valores_dados.map((valor, indice) => `Dado ${indice + 1}: ${valor}`).join(' · ')} = {r.natural}
                    {r.modificador !== 0 && ` · Modificador ${r.modificador > 0 ? '+' : ''}${r.modificador}`}
                  </div>
                ) : (
                  <div className="text-xs text-mist mt-0.5">
                    {r.pericia_nome || nomePericia(catalogo, r.pericia_id)} · {r.dado} · Natural {r.natural} · Modificador {r.modificador >= 0 ? '+' : ''}{r.modificador}
                  </div>
                )}
                <div className="text-[10px] text-mist/70 mt-1">{formatarData(r.created_at)}</div>
              </div>
              <div className="text-xl sm:text-2xl font-display font-bold text-gold">{r.resultado}</div>
              {ehMestre && (
                <button
                  type="button"
                  onClick={() => excluir(r)}
                  disabled={excluindoId === r.id}
                  title="Excluir rolagem"
                  className="p-1.5 rounded border border-transparent text-mist hover:text-blood-bright hover:border-blood-bright/40 disabled:opacity-50"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </article>
          ))}
          {rolagens.length === limite && (
            <button type="button" onClick={() => setLimite((v) => v + 50)} className="btn-secondary w-full text-xs">
              Carregar mais rolagens
            </button>
          )}
        </div>
      )}
    </section>
  )
}
