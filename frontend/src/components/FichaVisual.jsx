import { useCallback, useEffect, useState } from 'react'
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { alterarRecursoPersonagem } from '../lib/recursosCombate.js'
import { db } from '../lib/firebase.js'
import { ATRIBUTOS, NOMES_ATRIBUTOS, ABREV_ATRIBUTOS } from '../lib/constantes.js'
import { nomePericia, formatarRotulo } from '../lib/formato.js'
import { api } from '../lib/api.js'
import ModalBase from './ModalBase.jsx'
import PoderDetalhe from './PoderDetalhe.jsx'
import JornadaSagracantico from './JornadaSagracantico.jsx'
import { Dices } from 'lucide-react'
import RolagemDado from './RolagemDado.jsx'

const NOMES_STATUS = { vida: 'Vida', sanidade: 'Sanidade', arche: 'Arché', defesa: 'Defesa' }

function BotaoRecurso({ onClick, disabled, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="w-5 h-5 rounded-full border border-panel-border text-mist hover:border-gold/50 hover:text-gold leading-none flex items-center justify-center transition-colors disabled:opacity-30 shrink-0"
    >
      {children}
    </button>
  )
}

// Ficha visual pós-cálculo -- troca o JSON cru de `resultado` por blocos no
// mesmo design system já usado no passo de Atributos (`stat-tile`). Usada
// tanto logo após calcular no Wizard quanto na tela de detalhe do
// personagem (a partir do `calculado` já salvo no Firestore), e também no
// Painel do Mestre (lá, sempre como leitura -- ver prop `interativo`).
// Mostra, nessa ordem: Jornada do Sagracântico (se o personagem for
// Sagracântico de algum deus -- ver seed/dados/sagracanticos.json; são
// habilidades INATAS, ganhas automaticamente por Grau de Ascensão, sem
// passar pelo card de "Escolher Recompensas"), Sistema Racial Único (se a
// raça tiver um -- kaimar, ocularde, fada, astara, draconato), Habilidades
// (de Raça e de Classe, com nome+descrição completos, não só o nome
// escolhido no Wizard), Habilidade da Origem, e por fim Poderes/Espiritual
// -- cada poder clicável, abrindo o mesmo card de detalhe mecânico usado
// na Biblioteca.
//
// `interativo`/`personagemId`/`donoUid`/`onAtualizado` só fazem sentido na
// tela do PRÓPRIO personagem: quando `interativo` é true, cada perícia vira
// clicável pra marcar/desmarcar treinamento manualmente (cobre casos como
// uma habilidade de raça que "dá treinamento" mas que o motor não aplica
// sozinho), uma perícia já treinada ganha um botão extra "+2" pra marcar
// que foi RETREINADA (bônus fixo, não escala com o grau), e cada perícia
// tem um seletor de atributo-base pra cobrir habilidades que TROCAM qual
// atributo uma perícia usa (ex.: uma habilidade de Orc que muda Guerra de
// Inteligência pra Força -- o catálogo não tem como saber disso sozinho).
// Cada mudança chama de novo o mesmo endpoint de cálculo (mandando
// `pericias_manuais` dentro de `escolhas`), que já salva a ficha
// atualizada sozinho -- por isso não precisa de nenhum updateDoc extra ali.
//
// `vidaAtual`/`sanidadeAtual`/`archeAtual`/`bonusDefesa`/`bonusDeslocamento`
// + `onAtualizarRecurso` são ESTADO DE JOGO (quanto de vida/sanidade/arché
// resta *agora*, e bônus manuais acumulados de defesa/deslocamento) --
// completamente separados de `calculado` de propósito: `calculado` é
// substituído por INTEIRO toda vez que a ficha é recalculada (perícia
// alterada, Ascensão aprovada etc.), então guardar isso lá dentro faria
// esse estado sumir a cada recálculo. Por serem campos-irmãos soltos no
// documento do personagem, sobrevivem a qualquer recálculo, e são escritos
// direto aqui (updateDoc simples, sem passar pelo motor) porque não são
// uma regra de cálculo -- são só "quanto sobrou agora".
export default function FichaVisual({
  resultado,
  catalogo,
  raca,
  linhagem,
  classe,
  origem,
  elemento,
  poderesHomebrew = [],
  escolhas,
  isCaca,
  interativo = false,
  personagemId = null,
  donoUid = null,
  onAtualizado = null,
  vidaAtual = null,
  sanidadeAtual = null,
  archeAtual = null,
  bonusDefesa = null,
  bonusDeslocamento = null,
  bonusVidaMaxima = null,
  vidaTemporaria = null,
  onAtualizarRecurso = null,
  campanhasIds = [],
  campanhasNomes = {},
}) {
  const [poderAberto, setPoderAberto] = useState(null)
  const [poderAbertoId, setPoderAbertoId] = useState(null)
  const [periciaProcessando, setPericiaProcessando] = useState(null)
  const [erroPericia, setErroPericia] = useState(null)
  const [recursoProcessando, setRecursoProcessando] = useState(null)
  const [erroRecurso, setErroRecurso] = useState(null)
  const [dadosLadosLivres, setDadosLadosLivres] = useState('20')
  const [quantidadeDadosLivres, setQuantidadeDadosLivres] = useState('1')
  const [modificadorLivre, setModificadorLivre] = useState('0')
  const [campanhaRolagemSelecionada, setCampanhaRolagemSelecionada] = useState(campanhasIds[0] || null)
  const campanhaRolagemId = campanhasIds.includes(campanhaRolagemSelecionada)
    ? campanhaRolagemSelecionada
    : campanhasIds[0] || null
  const [rolagemProcessando, setRolagemProcessando] = useState(false)
  const [rolagemVisual, setRolagemVisual] = useState(null)
  const [rolagemAnimando, setRolagemAnimando] = useState(false)
  const [erroRolagem, setErroRolagem] = useState(null)
  const concluirAnimacaoRolagem = useCallback(() => setRolagemAnimando(false), [])

  const { status, atributos_finais, pericias, grau_ascensao } = resultado
  const ataqueDesarmado = status?.ataque_desarmado
  const bonusAtaqueDesarmado = ataqueDesarmado ? (atributos_finais?.[ataqueDesarmado.atributo] ?? 0) : 0

  // Personagens criados antes dessa funcionalidade não têm esses campos
  // ainda -- assume "totalmente descansado" (atual = máximo) e "sem bônus
  // manual" (0) até a pessoa mexer pela primeira vez.
  const bonusVidaMaximaEfetivo = bonusVidaMaxima ?? 0
  const vidaMaximaTotal = status.vida + bonusVidaMaximaEfetivo
  const vidaAtualEfetiva = vidaAtual ?? vidaMaximaTotal
  const vidaTemporariaEfetiva = vidaTemporaria ?? 0
  const sanidadeAtualEfetiva = sanidadeAtual ?? status.sanidade
  const archeAtualEfetiva = archeAtual ?? status.arche
  const bonusDefesaEfetivo = bonusDefesa ?? 0
  const bonusDeslocamentoEfetivo = bonusDeslocamento ?? 0
  const defesaTotal = status.defesa + bonusDefesaEfetivo
  const deslocamentoTotal = Math.round((status.deslocamento_m + bonusDeslocamentoEfetivo) * 10) / 10

  const periciasOrdenadas = Object.entries(pericias || {}).sort(([idA], [idB]) =>
    nomePericia(catalogo, idA).localeCompare(nomePericia(catalogo, idB), 'pt-BR')
  )

  const poderesResolvidos = [
    ...(escolhas.poderes_escolhidos || []).map((id) => ({ id, poder: elemento?.poderes?.[id] })).filter((item) => item.poder),
    ...poderesHomebrew.map((poder) => ({ id: poder.id, poder })),
  ]
  const espiritual = escolhas.espiritual_escolhido ? elemento?.espirituais?.[escolhas.espiritual_escolhido] : null

  // A maioria das raças com sistema único guarda ele no nível da RAÇA
  // (Kaimar, Ocularde, Fada, Astara, Draconato -- vale igual pra qualquer
  // linhagem escolhida). O Demônio é a exceção: cada uma das 7 linhagens
  // (Areiano, Asmodiano, Lokiano...) tem o PRÓPRIO Selo, então precisa
  // checar a linhagem primeiro antes de cair pro nível de raça.
  const sistemaUnico = linhagem?.sistema_racial_inato || raca?.sistema_racial_inato || null

  const habEscolhidas = escolhas.habilidades_escolhidas || {}
  const habilidadesRaca = [
    // Habilidades "inatas" (ex.: Asas de Amion da Fada) valem pra raça
    // inteira, sempre -- não ficam em habilidades_escolhidas, então
    // aparecem aqui mesmo sem estar na lista de escolhidas.
    ...(raca?.habilidades_globais || []).filter(
      (h) => h.inata || (habEscolhidas.raca_globais || []).includes(h.id)
    ),
    ...(raca?.habilidades_especificas || []).filter((h) => (habEscolhidas.raca_linhagem || []).includes(h.id)),
  ]
  const habilidadesClasse = (classe?.habilidades || []).filter((h) => (habEscolhidas.classe || []).includes(h.id))
  const habilidadeOrigem = origem?.habilidade_passiva || null
  const deusSagracantico = catalogo.sagracanticos?.deuses?.[escolhas.sagracantico_deus_id] || null

  async function ajustarPericia(periciaId, ajuste) {
    if (!interativo || periciaProcessando) return
    setPericiaProcessando(periciaId)
    setErroPericia(null)
    try {
      const novasEscolhas = {
        ...escolhas,
        pericias_manuais: { ...(escolhas.pericias_manuais || {}), [periciaId]: ajuste },
      }
      const { ok, dados } = await api.calcularFicha(novasEscolhas, {
        grauAscensao: grau_ascensao,
        donoUid,
        personagemId,
      })
      if (!ok || !dados?.sucesso) {
        setErroPericia(dados?.erros?.[0] || 'Não foi possível atualizar essa perícia agora.')
        return
      }
      onAtualizado?.(dados.calculado, novasEscolhas)
    } catch (err) {
      console.error(err)
      setErroPericia('Não foi possível atualizar essa perícia agora.')
    } finally {
      setPericiaProcessando(null)
    }
  }

  async function rolarPericia(periciaId) {
    if (rolagemProcessando || rolagemAnimando || !campanhaRolagemId || !personagemId) return
    setRolagemProcessando(true)
    setErroRolagem(null)
    setRolagemVisual(null)
    setRolagemAnimando(false)
    const chaveIdempotencia = globalThis.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`
    try {
      const { ok, dados } = await api.rolarPericia({
        campanhaId: campanhaRolagemId,
        personagemId,
        periciaId,
        chaveIdempotencia,
      })
      if (!ok || !dados?.sucesso) {
        setErroRolagem(dados?.erros?.[0] || 'Não foi possível realizar a rolagem.')
        return
      }
      setRolagemAnimando(true)
      setRolagemVisual(dados.rolagem)
    } catch {
      setErroRolagem('Falha de conexão. Tente rolar novamente.')
    } finally {
      setRolagemProcessando(false)
    }
  }

  async function rolarLivre(evento) {
    evento.preventDefault()
    if (rolagemProcessando || rolagemAnimando || !campanhaRolagemId || !personagemId) return

    const lados = Number(dadosLadosLivres)
    const quantidade = Number(quantidadeDadosLivres)
    const modificador = Number(modificadorLivre)
    if (
      !Number.isInteger(lados) ||
      !Number.isInteger(quantidade) ||
      !Number.isInteger(modificador) ||
      quantidade < 1 ||
      quantidade > 20 ||
      modificador < -1000 ||
      modificador > 1000
    ) {
      setErroRolagem('Confira a quantidade de dados e o modificador informado.')
      return
    }

    setRolagemProcessando(true)
    setErroRolagem(null)
    setRolagemVisual(null)
    setRolagemAnimando(false)
    const chaveIdempotencia = globalThis.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`
    try {
      const { ok, dados } = await api.rolarLivre({
        campanhaId: campanhaRolagemId,
        personagemId,
        lados,
        quantidade,
        modificador,
        chaveIdempotencia,
      })
      if (!ok || !dados?.sucesso) {
        setErroRolagem(dados?.erros?.[0] || 'Não foi possível realizar a rolagem.')
        return
      }
      setRolagemAnimando(true)
      setRolagemVisual(dados.rolagem)
    } catch {
      setErroRolagem('Falha de conexão. Tente rolar novamente.')
    } finally {
      setRolagemProcessando(false)
    }
  }

  function abrirPoder(poder, poderId = null) {
    setPoderAberto(poder)
    setPoderAbertoId(poderId)
  }

  function fecharPoder() {
    setPoderAberto(null)
    setPoderAbertoId(null)
  }

  function aoClicarPericia(periciaId, p) {
    // Alterna treinada; ao desmarcar, zera junto os retreinos (não existe
    // "retreinado, mas não treinado"). Preserva o override de atributo,
    // se houver -- destreinar não deveria resetar isso silenciosamente.
    ajustarPericia(periciaId, {
      treinada: !p.treinada,
      retreinos: p.treinada ? 0 : p.retreinos,
      atributo: p.atributo !== p.atributo_padrao ? p.atributo : null,
    })
  }

  function aoMudarRetreino(e, periciaId, p, delta) {
    e.stopPropagation() // não deixa o clique "vazar" pro toggle de treinada por trás
    if (!p.treinada) return
    ajustarPericia(periciaId, { treinada: true, retreinos: Math.max(0, p.retreinos + delta), atributo: p.atributo !== p.atributo_padrao ? p.atributo : null })
  }

  function aoMudarAtributo(e, periciaId, p, novoAtributo) {
    e.stopPropagation() // não deixa o clique "vazar" pro toggle de treinada por trás
    // novoAtributo === '' significa "voltar pro padrão do catálogo" (manda
    // null pro backend, que ignora override ausente/inválido).
    ajustarPericia(periciaId, { treinada: p.treinada, retreinos: p.retreinos, atributo: novoAtributo || null })
  }

  // `campo` é o nome do campo no documento (ex.: "vida_atual",
  // "bonus_defesa"). `min`/`max` são opcionais -- vida/sanidade/arché têm
  // teto no próprio máximo calculado (não dá pra "curar" acima do
  // máximo); os bônus de defesa/deslocamento não têm teto, só piso em 0.
  async function ajustarRecurso(campo, valorAtual, delta, { min = null, max = null } = {}) {
    if (!interativo || !personagemId || recursoProcessando) return
    let novo = Math.round((valorAtual + delta) * 10) / 10
    if (min != null) novo = Math.max(min, novo)
    if (max != null) novo = Math.min(max, novo)
    if (novo === valorAtual) return // já está no limite, não gasta uma escrita à toa

    setRecursoProcessando(campo)
    setErroRecurso(null)
    try {
      let valorSalvo = novo
      if (['vida_atual', 'sanidade_atual', 'arche_atual'].includes(campo)) {
        valorSalvo = await alterarRecursoPersonagem(personagemId, campo, delta)
      } else {
        await updateDoc(doc(db, 'personagens', personagemId), {
          [campo]: novo,
          atualizado_em: serverTimestamp(),
        })
      }
      onAtualizarRecurso?.(campo, valorSalvo)
    } catch (err) {
      console.error(err)
      setErroRecurso('Não foi possível atualizar esse valor agora.')
    } finally {
      setRecursoProcessando(null)
    }
  }

  // Vida Temporária não é cumulativa (ver regra padrão de Pontos de Vida
  // Temporários -- ex.: a habilidade de Orc "Vigor em Batalha" concede
  // 5 + Grau de Ascensão a cada abate, SEM empilhar com o que já tinha, e
  // dura só até o fim da cena) -- por isso é sempre um valor DEFINIDO
  // direto pelo jogador, nunca um +1/-1 incremental. Reaproveita
  // ajustarRecurso() calculando o delta necessário pra chegar no valor
  // digitado, em vez de duplicar a lógica de escrita/erro.
  function definirVidaTemporaria(novoValor) {
    const alvo = Math.max(0, Math.round(Number(novoValor) || 0))
    ajustarRecurso('vida_temporaria', vidaTemporariaEfetiva, alvo - vidaTemporariaEfetiva)
  }

  const [rascunhoVidaTemp, setRascunhoVidaTemp] = useState(String(vidaTemporariaEfetiva))
  useEffect(() => {
    setRascunhoVidaTemp(String(vidaTemporariaEfetiva))
  }, [vidaTemporariaEfetiva])

  // Recalcula a ficha reenviando as MESMAS escolhas de novo pro motor --
  // não muda nada do que o jogador escolheu, só força o backend a rodar
  // de novo com a versão ATUAL do catálogo (racas.json, itens.json etc.).
  // Existe porque `calculado` é uma FOTO congelada no momento em que foi
  // calculado da última vez -- se o catálogo ganha um campo novo depois
  // (ex.: porte_biologico) num personagem já existente, essa foto antiga
  // não tem esse campo até alguém disparar um recálculo de novo.
  const [recalculando, setRecalculando] = useState(false)
  const [erroRecalculo, setErroRecalculo] = useState(null)

  async function recalcularFicha() {
    if (!interativo || !personagemId || recalculando) return
    setRecalculando(true)
    setErroRecalculo(null)
    try {
      const { ok, dados } = await api.calcularFicha(escolhas, {
        grauAscensao: grau_ascensao,
        donoUid,
        personagemId,
      })
      if (!ok || !dados?.sucesso) {
        setErroRecalculo(dados?.erros?.[0] || 'Não foi possível recalcular a ficha agora.')
        return
      }
      onAtualizado?.(dados.calculado, escolhas)
    } catch (err) {
      console.error(err)
      setErroRecalculo('Não foi possível recalcular a ficha agora.')
    } finally {
      setRecalculando(false)
    }
  }

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div className="text-forest font-display">Ficha calculada — Grau de Ascensão {grau_ascensao}</div>
        {interativo && (
          <div className="flex items-center gap-3">
            <button
              className="btn-secondary text-xs disabled:opacity-50"
              onClick={recalcularFicha}
              disabled={recalculando}
              title="Refaz o cálculo da ficha com a versão mais recente do catálogo (raças, itens, perícias...), sem mudar nenhuma escolha."
            >
              {recalculando ? 'Recalculando...' : 'Recalcular ficha'}
            </button>
            {erroRecalculo && <span className="text-blood-bright text-[11px]">{erroRecalculo}</span>}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-2">
        <div className="stat-tile">
          <span className="text-xs uppercase tracking-widest text-mist">Vida</span>
          <div className="flex items-center gap-2 mt-1">
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('vida_atual', vidaAtualEfetiva, -1, { min: 0, max: vidaMaximaTotal })}
                disabled={recursoProcessando === 'vida_atual' || vidaAtualEfetiva <= 0}
                title="Reduzir Vida atual"
              >
                −
              </BotaoRecurso>
            )}
            <div className="font-display text-lg">
              {vidaAtualEfetiva}<span className="text-mist text-sm"> / {vidaMaximaTotal}</span>
              {bonusVidaMaximaEfetivo > 0 && <span className="text-gold text-sm"> (+{bonusVidaMaximaEfetivo})</span>}
            </div>
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('vida_atual', vidaAtualEfetiva, 1, { min: 0, max: vidaMaximaTotal })}
                disabled={recursoProcessando === 'vida_atual' || vidaAtualEfetiva >= vidaMaximaTotal}
                title="Aumentar Vida atual"
              >
                +
              </BotaoRecurso>
            )}
          </div>
          {interativo && (
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] text-mist">Máx. permanente:</span>
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_vida_maxima', bonusVidaMaximaEfetivo, -1, { min: 0 })}
                disabled={recursoProcessando === 'bonus_vida_maxima' || bonusVidaMaximaEfetivo <= 0}
                title="Remover 1 ponto de Vida Máxima permanente"
              >
                −
              </BotaoRecurso>
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_vida_maxima', bonusVidaMaximaEfetivo, 1)}
                disabled={recursoProcessando === 'bonus_vida_maxima'}
                title="Adicionar 1 ponto de Vida Máxima permanente (ex.: uma habilidade que aumenta a Vida Máxima)"
              >
                +
              </BotaoRecurso>
            </div>
          )}
        </div>

        <div className="stat-tile">
          <span className="text-xs uppercase tracking-widest text-mist">Vida Temporária</span>
          <div className="flex items-center gap-2 mt-1">
            {interativo ? (
              <input
                type="number"
                min={0}
                value={rascunhoVidaTemp}
                onChange={(e) => setRascunhoVidaTemp(e.target.value)}
                onBlur={() => definirVidaTemporaria(rascunhoVidaTemp)}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                disabled={recursoProcessando === 'vida_temporaria'}
                title="Pontos de Vida Temporários não acumulam entre si -- digitar um novo valor SUBSTITUI o atual."
                className="w-16 bg-void border border-panel-border rounded px-2 py-1 text-sm font-display outline-none focus:border-gold/50"
              />
            ) : (
              <div className="font-display text-lg">{vidaTemporariaEfetiva}</div>
            )}
          </div>
          {interativo && vidaTemporariaEfetiva > 0 && (
            <button
              type="button"
              onClick={() => definirVidaTemporaria(0)}
              className="text-[10px] text-mist hover:text-blood-bright mt-2"
            >
              Zerar (fim de cena)
            </button>
          )}
        </div>

        {[
          { chave: 'sanidade', atual: sanidadeAtualEfetiva, max: status.sanidade, campo: 'sanidade_atual' },
          { chave: 'arche', atual: archeAtualEfetiva, max: status.arche, campo: 'arche_atual' },
        ].map(({ chave, atual, max, campo }) => (
          <div key={chave} className="stat-tile">
            <span className="text-xs uppercase tracking-widest text-mist">{NOMES_STATUS[chave]}</span>
            <div className="flex items-center gap-2 mt-1">
              {interativo && (
                <BotaoRecurso
                  onClick={() => ajustarRecurso(campo, atual, -1, { min: 0, max })}
                  disabled={recursoProcessando === campo || atual <= 0}
                  title={`Reduzir ${NOMES_STATUS[chave]} atual`}
                >
                  −
                </BotaoRecurso>
              )}
              <div className="font-display text-lg">
                {atual}<span className="text-mist text-sm"> / {max}</span>
              </div>
              {interativo && (
                <BotaoRecurso
                  onClick={() => ajustarRecurso(campo, atual, 1, { min: 0, max })}
                  disabled={recursoProcessando === campo || atual >= max}
                  title={`Aumentar ${NOMES_STATUS[chave]} atual`}
                >
                  +
                </BotaoRecurso>
              )}
            </div>
          </div>
        ))}

        <div className="stat-tile">
          <span className="text-xs uppercase tracking-widest text-mist">Defesa</span>
          <div className="flex items-center gap-2 mt-1">
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_defesa', bonusDefesaEfetivo, -1, { min: 0 })}
                disabled={recursoProcessando === 'bonus_defesa' || bonusDefesaEfetivo <= 0}
                title="Remover 1 ponto de Defesa bônus"
              >
                −
              </BotaoRecurso>
            )}
            <div className="font-display text-lg">
              {defesaTotal}
              {bonusDefesaEfetivo > 0 && <span className="text-gold text-sm"> (+{bonusDefesaEfetivo})</span>}
            </div>
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_defesa', bonusDefesaEfetivo, 1)}
                disabled={recursoProcessando === 'bonus_defesa'}
                title="Adicionar 1 ponto de Defesa bônus"
              >
                +
              </BotaoRecurso>
            )}
          </div>
        </div>

        <div className="stat-tile">
          <span className="text-xs uppercase tracking-widest text-mist">Deslocamento</span>
          <div className="flex items-center gap-2 mt-1">
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_deslocamento', bonusDeslocamentoEfetivo, -1.5, { min: 0 })}
                disabled={recursoProcessando === 'bonus_deslocamento' || bonusDeslocamentoEfetivo <= 0}
                title="Remover 1,5m de Deslocamento bônus"
              >
                −
              </BotaoRecurso>
            )}
            <div className="font-display text-lg">
              {deslocamentoTotal}m
              {bonusDeslocamentoEfetivo > 0 && <span className="text-gold text-sm"> (+{bonusDeslocamentoEfetivo}m)</span>}
            </div>
            {interativo && (
              <BotaoRecurso
                onClick={() => ajustarRecurso('bonus_deslocamento', bonusDeslocamentoEfetivo, 1.5)}
                disabled={recursoProcessando === 'bonus_deslocamento'}
                title="Adicionar 1,5m de Deslocamento bônus"
              >
                +
              </BotaoRecurso>
            )}
          </div>
        </div>
      </div>
      {interativo && (
        <p className="text-[11px] text-mist mb-4">
          Vida/Sanidade/Arché: acompanham o jogo, sem passar do máximo. Vida Máx. permanente: some ao
          máximo de Vida pra sempre (ex.: uma habilidade que aumenta a Vida Máxima). Vida Temporária: não
          acumula (um valor novo substitui o anterior), dura até o fim da cena -- zere manualmente
          quando ela passar. Defesa/Deslocamento: bônus manual acumulado (Deslocamento sobe de 1,5 em 1,5m).
        </p>
      )}
      {erroRecurso && <p className="text-blood-bright text-xs mb-4">{erroRecurso}</p>}

      {ataqueDesarmado && (
        <p className="text-sm text-mist mb-6">
          Ataque desarmado: <span className="text-white">{ataqueDesarmado.dano}{bonusAtaqueDesarmado >= 0 ? '+' : ''}{bonusAtaqueDesarmado} ({ataqueDesarmado.tipo_dano})</span>
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        {ATRIBUTOS.map((a) => (
          <div key={a} className="stat-tile">
            <span className="text-xs uppercase tracking-widest text-mist">{NOMES_ATRIBUTOS[a]}</span>
            <div className="font-display text-lg mt-1">{atributos_finais[a] >= 0 ? '+' : ''}{atributos_finais[a]}</div>
          </div>
        ))}
      </div>

      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs uppercase tracking-widest text-mist">Perícias</div>
          {interativo && campanhasIds.length > 0 && (
            <label className="flex items-center gap-2 text-[10px] text-mist">
              Campanha
              <select
                value={campanhaRolagemId || ''}
                onChange={(e) => setCampanhaRolagemSelecionada(e.target.value)}
                className="campo-input text-xs py-1"
              >
                {campanhasIds.map((campanhaId) => (
                  <option key={campanhaId} value={campanhaId} className="bg-void text-white">
                    {campanhasNomes[campanhaId] || 'Campanha sem nome'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {interativo && (
            <div className="text-[11px] text-mist">
              Clique pra treinar/destreinar · <span className="text-gold">+</span> soma um retreino (+2 cada, sem limite) ·
              atributo é trocável (ex.: habilidades que mudam o atributo-base de uma perícia)
            </div>
          )}
        </div>
        {interativo && campanhasIds.length === 0 && (
          <p className="text-[11px] text-mist mb-2">
            Vincule este personagem a uma campanha para habilitar e registrar rolagens.
          </p>
        )}
        {erroPericia && <p className="text-blood-bright text-xs mb-2">{erroPericia}</p>}
        {erroRolagem && <p className="text-blood-bright text-xs mb-2">{erroRolagem}</p>}
        {rolagemVisual && (
          <div className="mb-3 flex items-center gap-3 rounded border border-gold/30 bg-void/30 px-3 py-2">
            <RolagemDado
              compacto
              resultado={rolagemVisual}
              processando={rolagemProcessando}
              onAnimacaoConcluida={concluirAnimacaoRolagem}
            />
            <div className="text-sm">
              {rolagemAnimando ? (
                <span className="text-mist">Rolando...</span>
              ) : (
                <>
                  <span className="text-mist">Rolagem final:</span>{' '}
                  <span className="text-gold font-display font-bold text-xl">{rolagemVisual.resultado}</span>
                  <span className="text-mist text-xs ml-2">
                    {rolagemVisual.tipo_registro === 'livre'
                      ? `${rolagemVisual.formula} ${rolagemVisual.natural}${rolagemVisual.modificador > 0 ? ` + ${rolagemVisual.modificador}` : rolagemVisual.modificador < 0 ? ` - ${Math.abs(rolagemVisual.modificador)}` : ''}`
                      : `D20 ${rolagemVisual.natural} + ${rolagemVisual.modificador}`}
                  </span>
                  {rolagemVisual.valores_dados?.length > 1 && (
                    <div className="text-mist text-xs mt-1">
                      {rolagemVisual.valores_dados.map((valor, indice) => `Dado ${indice + 1}: ${valor}`).join(' · ')}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {periciasOrdenadas.map(([id, p]) => {
            const processando = periciaProcessando === id
            const atributoAlterado = p.atributo !== p.atributo_padrao
            const conteudo = (
              <>
                <span className="flex items-center gap-1.5">
                  {nomePericia(catalogo, id)}
                  {interativo ? (
                    <select
                      value={p.atributo}
                      onChange={(e) => aoMudarAtributo(e, id, p, e.target.value === p.atributo_padrao ? '' : e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      disabled={processando}
                      title="Trocar o atributo-base desta perícia"
                      className={`text-[9px] rounded border bg-transparent leading-none py-0.5 px-1 cursor-pointer
                        ${atributoAlterado ? 'border-gold/50 text-gold' : 'border-panel-border/70 text-mist'}`}
                    >
                      {ATRIBUTOS.map((a) => (
                        <option key={a} value={a} className="bg-void text-white">
                          {ABREV_ATRIBUTOS[a]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    atributoAlterado && (
                      <span
                        title={`Atributo-base trocado de ${NOMES_ATRIBUTOS[p.atributo_padrao]} pra ${NOMES_ATRIBUTOS[p.atributo]}`}
                        className="text-[9px] px-1 rounded border border-gold/50 text-gold leading-none py-0.5"
                      >
                        {ABREV_ATRIBUTOS[p.atributo]}
                      </span>
                    )
                  )}
                  {p.retreinos > 0 && (
                    <span className="text-[9px] px-1 rounded-full border border-gold/50 text-gold leading-none py-0.5">
                      +{p.retreinos * 2}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1.5">
                  {interativo && p.treinada && (
                    <span className="flex items-center gap-0.5">
                      {p.retreinos > 0 && (
                        <button
                          type="button"
                          onClick={(e) => aoMudarRetreino(e, id, p, -1)}
                          disabled={processando}
                          title="Remover um retreino (-2)"
                          className="text-[10px] w-4 h-4 rounded-full border border-panel-border text-mist hover:border-blood-bright/50 hover:text-blood-bright leading-none flex items-center justify-center transition-colors"
                        >
                          −
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => aoMudarRetreino(e, id, p, 1)}
                        disabled={processando}
                        title="Adicionar um retreino (+2, sem limite)"
                        className="text-[10px] w-4 h-4 rounded-full border border-panel-border text-mist hover:border-gold/50 hover:text-gold leading-none flex items-center justify-center transition-colors"
                      >
                        +
                      </button>
                    </span>
                  )}
                  {interativo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        rolarPericia(id)
                      }}
                      disabled={rolagemProcessando || rolagemAnimando || p.bloqueada || campanhasIds.length === 0}
                      title={
                        campanhasIds.length === 0
                          ? 'Vincule este personagem a uma campanha para rolar.'
                          : p.bloqueada
                            ? 'Perícia bloqueada por exigir treinamento'
                            : `Rolar D20 em ${nomePericia(catalogo, id)}`
                      }
                      aria-label={`Rolar D20 em ${nomePericia(catalogo, id)}`}
                      className="w-6 h-6 rounded-full border border-gold/40 text-gold hover:bg-gold/10 hover:border-gold disabled:opacity-30 flex items-center justify-center transition-colors"
                    >
                      {rolagemProcessando ? <span className="animate-pulse text-[9px]">···</span> : <Dices size={14} />}
                    </button>
                  )}
                  <span>{p.bonus_total >= 0 ? '+' : ''}{p.bonus_total}</span>
                </span>
              </>
            )
            const classeBase = `text-xs px-3 py-2 rounded border flex items-center justify-between transition-colors
              ${p.treinada ? 'border-gold/50 text-gold' : 'border-panel-border text-mist'}
              ${interativo ? 'hover:border-white/40 cursor-pointer' : ''}
              ${processando ? 'opacity-50' : ''}`

            return interativo ? (
              <div
                key={id}
                role="button"
                tabIndex={0}
                onClick={() => aoClicarPericia(id, p)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') aoClicarPericia(id, p)
                }}
                aria-disabled={processando}
                className={classeBase}
              >
                {conteudo}
              </div>
            ) : (
              <div key={id} className={classeBase}>
                {conteudo}
              </div>
            )
          })}
        </div>
        {interativo && (
          <form
            onSubmit={rolarLivre}
            className="mt-5 rounded border border-panel-border bg-void/20 p-4"
          >
            <h3 className="text-sm font-display text-white mb-3">Rolagem livre</h3>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-widest text-mist">
                Tipo de dado
                <select
                  value={dadosLadosLivres}
                  onChange={(evento) => setDadosLadosLivres(evento.target.value)}
                  disabled={rolagemProcessando || rolagemAnimando}
                  className="campo-input text-sm py-1.5"
                >
                  {[4, 6, 8, 10, 12, 20, 100].map((lados) => (
                    <option key={lados} value={lados} className="bg-void text-white">D{lados}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-widest text-mist">
                Quantidade
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  required
                  value={quantidadeDadosLivres}
                  onChange={(evento) => setQuantidadeDadosLivres(evento.target.value)}
                  disabled={rolagemProcessando || rolagemAnimando}
                  className="campo-input w-24 text-sm py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1 text-[10px] uppercase tracking-widest text-mist">
                Bônus / penalidade
                <input
                  type="number"
                  min="-1000"
                  max="1000"
                  step="1"
                  required
                  value={modificadorLivre}
                  onChange={(evento) => setModificadorLivre(evento.target.value)}
                  disabled={rolagemProcessando || rolagemAnimando}
                  className="campo-input w-32 text-sm py-1.5"
                />
              </label>
              <button
                type="submit"
                disabled={rolagemProcessando || rolagemAnimando || !campanhaRolagemId}
                className="inline-flex items-center gap-2 rounded border border-gold/40 px-3 py-2 text-sm text-gold hover:border-gold hover:bg-gold/10 disabled:opacity-40"
              >
                <Dices size={16} />
                {rolagemProcessando || rolagemAnimando ? 'Rolando...' : 'Rolar'}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-mist">
              Selecione de 1 a 20 dados e um modificador entre -1000 e +1000.
              {!campanhaRolagemId && ' Vincule o personagem a uma campanha para registrar a rolagem.'}
            </p>
          </form>
        )}
      </div>

      {deusSagracantico && <JornadaSagracantico deus={deusSagracantico} grauAscensao={grau_ascensao} />}

      {sistemaUnico && (
        <div className="mb-8">
          <div className="text-xs uppercase tracking-widest text-mist mb-3">Sistema Racial Único</div>
          <div className="card-fantasy p-4">
            <div className="font-display font-semibold mb-2">{sistemaUnico.nome}</div>
            <p className="text-xs text-mist mb-3 leading-relaxed">{sistemaUnico.descricao}</p>
            {sistemaUnico.parametros && Object.keys(sistemaUnico.parametros).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(sistemaUnico.parametros).map(([chave, valor]) => (
                  <span key={chave} className="inline-block text-[11px] px-2 py-1 rounded border border-gold/40 text-gold">
                    {formatarRotulo(chave)}: {String(valor)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {(habilidadesRaca.length > 0 || habilidadesClasse.length > 0) && (
        <div className="mb-8">
          <div className="text-xs uppercase tracking-widest text-mist mb-3">Habilidades</div>
          <div className="flex flex-col gap-5">
            {habilidadesRaca.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-widest text-mist mb-2">De Raça</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {habilidadesRaca.map((h) => (
                    <div key={h.id} className="card-fantasy p-4">
                      <div className="font-display font-semibold mb-1">{h.nome}</div>
                      <p className="text-xs text-mist mb-2">{h.descricao}</p>
                      {h.tipo && (
                        <span className="inline-block text-[11px] px-2 py-1 rounded border border-gold/40 text-gold capitalize">
                          {h.tipo}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {habilidadesClasse.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-widest text-mist mb-2">De Classe</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {habilidadesClasse.map((h) => (
                    <div key={h.id} className="card-fantasy p-4">
                      <div className="font-display font-semibold mb-1">{h.nome}</div>
                      <p className="text-xs text-mist mb-2">{h.descricao}</p>
                      {h.tipo && (
                        <span className="inline-block text-[11px] px-2 py-1 rounded border border-gold/40 text-gold capitalize">
                          {h.tipo}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {habilidadeOrigem && (
        <div className="mb-8">
          <div className="text-xs uppercase tracking-widest text-mist mb-3">Habilidade da Origem</div>
          <div className="card-fantasy p-4">
            <div className="font-display font-semibold mb-1">{habilidadeOrigem.nome}</div>
            <p className="text-xs text-mist">{habilidadeOrigem.descricao}</p>
          </div>
        </div>
      )}

      {isCaca ? (
        espiritual && (
          <div>
            <div className="text-xs uppercase tracking-widest text-mist mb-3">Espiritual</div>
            <div className="card-fantasy p-4">
              <div className="font-display font-semibold mb-1">{espiritual.nome}</div>
              <p className="text-xs text-mist mb-2">{(espiritual.bonus_transformacao || []).join(' · ')}</p>
              {espiritual.poder_tribal && (
                <button
                  onClick={() => abrirPoder(espiritual.poder_tribal)}
                  className="text-xs text-gold text-left hover:underline"
                >
                  {espiritual.poder_tribal.nome}: <span className="text-mist">{espiritual.poder_tribal.descricao}</span>
                </button>
              )}
            </div>
          </div>
        )
      ) : (
        poderesResolvidos.length > 0 && (
          <div>
            <div className="text-xs uppercase tracking-widest text-mist mb-3">Poderes</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {poderesResolvidos.map(({ id, poder }) => (
                <button
                  key={id}
                  onClick={() => abrirPoder(poder, id)}
                  className="text-left card-fantasy p-4 hover:border-white/20 transition-colors"
                >
                  {id.startsWith('homebrew:') && (
                    <div className="text-[10px] uppercase tracking-widest text-gold mb-1">Homebrew aprovado</div>
                  )}
                  <div className="font-display font-semibold mb-1">{poder.nome}</div>
                  <p className="text-xs text-mist mb-2">{poder.descricao}</p>
                  <span className="inline-block text-[11px] px-2 py-1 rounded border border-gold/40 text-gold">
                    Custo: {poder.custo_arche} Arché
                  </span>
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {poderAberto && (
        <ModalBase onFechar={fecharPoder}>
          <PoderDetalhe
            key={poderAbertoId || 'poder-sem-id'}
            p={poderAberto}
            catalogoPericias={catalogo.pericias}
            interativo={interativo}
            contextoRolagem={
              poderAbertoId && !poderAbertoId.startsWith('homebrew:')
                ? { campanhaId: campanhaRolagemId, personagemId, poderId: poderAbertoId }
                : null
            }
          />
        </ModalBase>
      )}
    </div>
  )
}
