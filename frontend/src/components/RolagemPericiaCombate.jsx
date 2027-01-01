import { useCallback, useState } from 'react'
import { Dices } from 'lucide-react'
import { api } from '../lib/api.js'
import RolagemDado from './RolagemDado.jsx'

function normalizar(valor) {
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
}

export default function RolagemPericiaCombate({ nome, catalogo, calculado, campanhaId, personagemId }) {
  const id = Object.entries(catalogo || {}).find(([chave, dados]) =>
    normalizar(chave) === normalizar(nome) || normalizar(dados.nome) === normalizar(nome))?.[0]
  const pericia = id && calculado?.pericias?.[id]
  const [resultado, setResultado] = useState(null)
  const [animando, setAnimando] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState(null)
  const concluir = useCallback(() => setAnimando(false), [])
  if (!pericia || !campanhaId || !personagemId) return null

  async function rolar() {
    setProcessando(true)
    setErro(null)
    try {
      const chaveIdempotencia = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
      const { ok, dados } = await api.rolarPericia({ campanhaId, personagemId, periciaId: id, chaveIdempotencia })
      if (!ok || !dados?.sucesso) throw new Error(dados?.erros?.[0] || 'Não foi possível rolar a perícia.')
      setResultado(dados.rolagem)
      setAnimando(true)
    } catch (err) {
      setErro(err.message || 'Falha de conexão.')
    } finally {
      setProcessando(false)
    }
  }

  return <div className="mt-3 rounded border border-panel-border p-3">
    <button className="btn-secondary text-xs" disabled={processando || animando || pericia.bloqueada} onClick={rolar}>
      <Dices size={15} /> Rolar D20 · {catalogo[id].nome || id}
    </button>
    {pericia.bloqueada && <p className="text-xs text-mist">Perícia bloqueada por treinamento.</p>}
    {resultado && <div className="mt-3 flex items-center gap-3">
      <RolagemDado compacto resultado={resultado} processando={processando} onAnimacaoConcluida={concluir} />
      <span className="text-sm text-gold">{animando ? 'Rolando...' : `Resultado: ${resultado.resultado}`}</span>
    </div>}
    {erro && <p role="alert" className="text-xs text-blood-bright">{erro}</p>}
  </div>
}
