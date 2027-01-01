import { useCallback, useState } from 'react'
import { Dices } from 'lucide-react'
import { api } from '../lib/api.js'
import RolagemDado from './RolagemDado.jsx'

export function obterDanoDesarmado(calculado) {
  const ataque = calculado?.status?.ataque_desarmado
  if (!ataque) return null
  const dano = String(ataque.dano ?? '').trim().toLowerCase()
  const bonus = calculado.atributos_finais?.[ataque.atributo] ?? 0
  if (!Number.isInteger(bonus)) return null
  if (/^\d+$/.test(dano)) return { fixo: Number(dano) + bonus, bonus, tipo: ataque.tipo_dano }
  const partes = /^(\d+)d(\d+)$/.exec(dano)
  if (!partes) return null
  const quantidade = Number(partes[1])
  const lados = Number(partes[2])
  if (quantidade < 1 || quantidade > 20 || ![4, 6, 8, 10, 12, 20, 100].includes(lados)) return null
  return { quantidade, lados, bonus, tipo: ataque.tipo_dano, formula: dano }
}

export default function AtaqueRapidoCombate({ calculado, personagemId, campanhaId }) {
  const ataque = obterDanoDesarmado(calculado)
  const [resultado, setResultado] = useState(null)
  const [animando, setAnimando] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState(null)
  const concluir = useCallback(() => setAnimando(false), [])
  if (!ataque) return null

  async function rolar() {
    if (processando || animando) return
    setProcessando(true)
    setErro(null)
    try {
      const chaveIdempotencia = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
      const { ok, dados } = await api.rolarLivre({
        campanhaId, personagemId, lados: ataque.lados, quantidade: ataque.quantidade,
        modificador: ataque.bonus, chaveIdempotencia,
      })
      if (!ok || !dados?.sucesso) throw new Error(dados?.erros?.[0] || 'Não foi possível rolar o dano.')
      setResultado(dados.rolagem)
      setAnimando(true)
    } catch (err) {
      setErro(err.message || 'Falha de conexão.')
    } finally {
      setProcessando(false)
    }
  }

  return <div className="rounded border border-panel-border p-3">
    <div className="font-display">Ataque desarmado</div>
    <p className="text-xs text-mist mb-2">
      {ataque.fixo != null ? `Dano fixo: ${ataque.fixo}` : `${ataque.formula} ${ataque.bonus >= 0 ? '+' : ''}${ataque.bonus}`}
      {ataque.tipo ? ` · ${ataque.tipo}` : ''}
    </p>
    {ataque.fixo == null && <button className="btn-secondary text-xs" disabled={!campanhaId || processando || animando} onClick={rolar}>
      <Dices size={15} /> {processando ? 'Rolando...' : 'Rolar dano'}
    </button>}
    {resultado && <div className="mt-3 flex items-center gap-3">
      <RolagemDado compacto formula={ataque.formula} resultado={resultado} processando={processando} onAnimacaoConcluida={concluir} />
      <span className="text-gold text-sm">{animando ? 'Rolando...' : `Dano: ${resultado.resultado}`}</span>
    </div>}
    {erro && <p role="alert" className="text-blood-bright text-xs mt-2">{erro}</p>}
  </div>
}
