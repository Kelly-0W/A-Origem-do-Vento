import { useCallback, useState } from 'react'
import { Dices } from 'lucide-react'
import { api } from '../lib/api.js'
import { extrairOpcoesRolagemPoder } from '../lib/formulasPoder.js'
import { resolverFormulaDados } from '../lib/dadosCombate.js'
import RolagemDado from './RolagemDado.jsx'

function novaChaveIdempotencia() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function LinhaDano({ rotulo, dano }) {
  if (!dano) return null
  return (
    <p className="text-xs text-mist">
      {rotulo}: <span className="text-white">{dano.dados}</span> ({dano.tipo}
      {dano.atributo_bonus ? `, +${dano.atributo_bonus}` : ''})
    </p>
  )
}

export default function PoderDetalhe({
  p,
  contextoRolagem = null,
  catalogoPericias = {},
  interativo = false,
}) {
  const [processando, setProcessando] = useState(false)
  const [erroRolagem, setErroRolagem] = useState(null)
  const [rolagem, setRolagem] = useState(null)
  const [rolagemAnimando, setRolagemAnimando] = useState(false)
  const opcoesRolagem = extrairOpcoesRolagemPoder(p, catalogoPericias)
  const concluirAnimacaoRolagem = useCallback(() => setRolagemAnimando(false), [])

  async function rolar(opcao) {
    if (processando || !contextoRolagem?.campanhaId || !contextoRolagem?.personagemId) return
    setProcessando(true)
    setErroRolagem(null)
    setRolagem(null)
    setRolagemAnimando(false)
    const chaveIdempotencia = novaChaveIdempotencia()
    try {
      let resposta
      if (contextoRolagem.livre) {
        const dadosFormula = resolverFormulaDados(opcao.formula, contextoRolagem.calculado, catalogoPericias)
        if (!dadosFormula) throw new Error('Fórmula indisponível para rolagem.')
        resposta = await api.rolarLivre({
          campanhaId: contextoRolagem.campanhaId, personagemId: contextoRolagem.personagemId,
          ...dadosFormula, chaveIdempotencia,
        })
        if (resposta.dados?.rolagem) resposta.dados.rolagem.tipo_efeito = opcao.tipo
      } else {
        resposta = await api.rolarPoder({
          campanhaId: contextoRolagem.campanhaId,
          personagemId: contextoRolagem.personagemId,
          poderId: contextoRolagem.poderId,
          componenteId: opcao.id,
          chaveIdempotencia,
        })
      }
      const { ok, dados } = resposta
      if (!ok || !dados?.sucesso) {
        setErroRolagem(dados?.erros?.[0] || 'Não foi possível rolar esta fórmula.')
        return
      }
      setRolagemAnimando(true)
      setRolagem(dados.rolagem)
    } catch (err) {
      setErroRolagem(err.message || 'Falha de conexão. Tente rolar novamente.')
    } finally {
      setProcessando(false)
    }
  }

  const resultadoPoder = rolagem && (
    <div className="mt-3 flex items-center gap-3 rounded border border-gold/30 bg-void/30 p-3">
      <RolagemDado
        compacto
        formula={rolagem.formula}
        resultado={rolagem}
        processando={processando}
        onAnimacaoConcluida={concluirAnimacaoRolagem}
      />
      <div className="min-w-0 text-xs">
        {rolagemAnimando ? (
          <div className="text-mist">Rolando...</div>
        ) : (
          <>
            <div className="text-gold font-semibold">{rolagem.tipo_efeito === 'cura' ? 'Cura' : 'Dano'}: {rolagem.resultado}</div>
            <div className="text-mist mt-1">
              {rolagem.valores_dados.length > 1
                ? rolagem.valores_dados.map((valor, indice) => `Dado ${indice + 1}: ${valor}`).join(' · ')
                : `Dado: ${rolagem.valores_dados[0]}`}
              {' '}({rolagem.natural})
              {rolagem.modificador !== 0 && ` · Modificador ${rolagem.modificador > 0 ? '+' : ''}${rolagem.modificador}`}
            </div>
            <div className="text-mist/80 mt-1">{rolagem.formula}</div>
          </>
        )}
      </div>
    </div>
  )

  return (
    <div className="stat-tile">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-display text-sm text-white">{p.nome}</span>
        {p.custo_arche != null && <span className="text-[10px] uppercase tracking-widest text-gold">{p.custo_arche} Arché</span>}
      </div>
      <p className="text-xs text-mist leading-relaxed mb-2">{p.descricao}</p>
      <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-widest text-mist mb-2">
        {p.execucao && <span className="border border-panel-border rounded px-1.5 py-0.5">Execução: {p.execucao}</span>}
        {p.alcance && <span className="border border-panel-border rounded px-1.5 py-0.5">Alcance: {p.alcance}</span>}
        {p.alvo && <span className="border border-panel-border rounded px-1.5 py-0.5 capitalize">Alvo: {p.alvo}</span>}
        {p.duracao && <span className="border border-panel-border rounded px-1.5 py-0.5">Duração: {p.duracao}</span>}
        {p.pericia && <span className="border border-panel-border rounded px-1.5 py-0.5 capitalize">Perícia: {p.pericia}</span>}
      </div>

      <div className="flex flex-col gap-1">
        <LinhaDano rotulo="Dano" dano={p.dano} />
        <LinhaDano rotulo="Dano secundário" dano={p.dano_secundario} />
        {p.efeito && (
          <p className="text-xs text-mist">
            Efeito: <span className="text-white">{p.efeito}</span>
          </p>
        )}
      </div>

      {Array.isArray(p.variacoes) && p.variacoes.length > 0 && (
        <div className="mt-2 border-t border-panel-border pt-2">
          <span className="text-[10px] uppercase tracking-widest text-mist">Variações por submanipulação</span>
          <ul className="list-disc list-inside text-xs text-mist mt-1 space-y-1">
            {p.variacoes.map((v, i) => (
              <li key={i}>
                <span className="text-white capitalize">{v.submanipulacao}:</span> {v.efeito}
              </li>
            ))}
          </ul>
        </div>
      )}

      {interativo && opcoesRolagem.length > 0 && (
        <div className="mt-3 border-t border-panel-border pt-3">
          <div className="flex flex-wrap gap-2">
            {opcoesRolagem.map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                onClick={() => rolar(opcao)}
                disabled={processando || rolagemAnimando || !contextoRolagem?.campanhaId}
                title={!contextoRolagem?.campanhaId ? 'Vincule este personagem a uma campanha para registrar a rolagem.' : opcao.formula}
                className="inline-flex items-center gap-1.5 rounded border border-gold/40 px-2.5 py-1.5 text-xs text-gold hover:border-gold hover:bg-gold/10 disabled:opacity-40"
              >
                <Dices size={14} />
                {processando ? 'Rolando...' : opcao.rotulo}
              </button>
            ))}
          </div>
          {!contextoRolagem?.campanhaId && (
            <p className="mt-2 text-[11px] text-mist">Vincule este personagem a uma campanha para registrar as rolagens no histórico.</p>
          )}
          {erroRolagem && <p className="mt-2 text-xs text-blood-bright" role="alert">{erroRolagem}</p>}
          {resultadoPoder}
        </div>
      )}
    </div>
  )
}
