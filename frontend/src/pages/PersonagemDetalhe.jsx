import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { doc, getDoc, onSnapshot, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { redimensionarImagem } from '../lib/imagem.js'
import { baixarFichaMarkdown } from '../lib/exportarFichaMarkdown.js'
import ResumoEscolhas from '../components/ResumoEscolhas.jsx'
import FichaVisual from '../components/FichaVisual.jsx'
import PainelAscensao from '../components/PainelAscensao.jsx'
import PainelRedistribuicaoAtributos from '../components/PainelRedistribuicaoAtributos.jsx'
import PainelPoderesTreino from '../components/PainelPoderesTreino.jsx'
import PainelInventario from '../components/PainelInventario.jsx'
import VinculoDiscord from "../components/VinculoDiscord.jsx";

// As abas principais da ficha. "Poderes" reúne tudo que já existia antes
// desta reestruturação (resumo de escolhas, status/perícias/atributos
// calculados, ascensão e treino de poderes); "Inventário" é só o painel
// novo de peso/durabilidade; "Background" é texto livre de interpretação,
// sem nenhuma regra mecânica por trás.
const ABAS = [
  { id: 'poderes', rotulo: 'Poderes' },
  { id: 'inventario', rotulo: 'Inventário' },
  { id: 'background', rotulo: 'Background' },
  { id: 'exportar', rotulo: 'Exportar ficha' },
]

// Sub-abas escritas dentro de Background -- cada uma vira uma chave própria
// no campo `background` (mapa) do documento do personagem no Firestore.
// "Informações Pessoais" é a única que não é um texto livre -- é um
// formuláriozinho com campos curtos e discretos (idade, altura...), então
// fica de fora de CAMPOS_BACKGROUND e ganha tratamento próprio na hora de
// renderizar (ver abaixo).
const CAMPOS_INFO_PESSOAL = [
  { chave: 'idade', rotulo: 'Idade', placeholder: 'Ex.: 27 anos, ou "cerca de 200 anos"' },
  { chave: 'data_nascimento', rotulo: 'Data de Nascimento', placeholder: 'Ex.: 15 do mês das Cinzas, 340 D.F.' },
  { chave: 'altura', rotulo: 'Altura', placeholder: 'Ex.: 1,75m' },
  { chave: 'peso_corporal', rotulo: 'Peso', placeholder: 'Ex.: 68kg' },
  { chave: 'naturalidade', rotulo: 'Naturalidade', placeholder: 'Onde nasceu, de onde veio' },
]

const CAMPOS_BACKGROUND = [
  { chave: 'historia', rotulo: 'História', placeholder: 'De onde esse personagem veio, o que o trouxe até aqui...' },
  { chave: 'personalidade', rotulo: 'Personalidade', placeholder: 'Como ele age, fala, reage sob pressão...' },
  { chave: 'defeitos_qualidades', rotulo: 'Defeitos e Qualidades', placeholder: 'O que o define pra melhor e pra pior...' },
  { chave: 'relacoes_sociais', rotulo: 'Relações Sociais', placeholder: 'Família, aliados, rivais, dívidas de gratidão...' },
  { chave: 'talento', rotulo: 'Talento', placeholder: 'Aquilo que esse personagem faz melhor que ninguém...' },
]

// Ordem dos botões de sub-aba dentro de Background (Informações Pessoais
// primeiro, por ser a mais "identidade básica" das seis).
const SUBABAS_BACKGROUND = [
  { chave: 'informacoes_pessoais', rotulo: 'Informações Pessoais' },
  ...CAMPOS_BACKGROUND.map((c) => ({ chave: c.chave, rotulo: c.rotulo })),
]

const BACKGROUND_VAZIO = {
  informacoes_pessoais: Object.fromEntries(CAMPOS_INFO_PESSOAL.map((c) => [c.chave, ''])),
  ...Object.fromEntries(CAMPOS_BACKGROUND.map((c) => [c.chave, ''])),
}

function BotaoAba({ ativo, onClick, children, className = '' }) {
  return (
    <button type="button" onClick={onClick} className={`tab-item ${ativo ? 'active' : ''} ${className}`}>
      {children}
    </button>
  )
}

// Hoisted pro topo do módulo (não dentro de PersonagemDetalhe) -- um
// componente declarado dentro do corpo de outro é recriado a cada
// render, perdendo identidade/estado local à toa. Recebe tudo que
// precisa via props em vez de fechar sobre o escopo do componente pai.
function BotaoSalvarCosmetico({ className = '', salvando, nomePersonagem, onSalvar, salvo, erroSalvar }) {
  return (
    <div className={className}>
      <button
        className="btn-primary disabled:opacity-50"
        onClick={onSalvar}
        disabled={salvando || nomePersonagem.trim().length === 0}
      >
        {salvando ? 'Salvando...' : 'Salvar Alterações'}
      </button>
      {salvo && <span className="text-forest text-xs ml-3">Salvo.</span>}
      {erroSalvar && <p className="text-blood-bright text-xs mt-2">{erroSalvar}</p>}
    </div>
  )
}

export default function PersonagemDetalhe() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const navigate = useNavigate()

  const [excluindo, setExcluindo] = useState(false)
  const [erroExcluir, setErroExcluir] = useState(null)

  const [carregando, setCarregando] = useState(true)
  const [erroCarregamento, setErroCarregamento] = useState(null)
  const [personagem, setPersonagem] = useState(null)
  const [campanhasNomes, setCampanhasNomes] = useState({})
  const [poderesHomebrewCampanha, setPoderesHomebrewCampanha] = useState([])
  const [catalogo, setCatalogo] = useState({ racas: {}, classes: {}, origens: {}, elementos: {}, pericias: {}, sagracanticos: {}, itens: {}, materiais: {}, reliquias: {} })

  const [abaAtiva, setAbaAtiva] = useState('poderes')
  const [abaBackgroundAtiva, setAbaBackgroundAtiva] = useState('informacoes_pessoais')

  const [nomePersonagem, setNomePersonagem] = useState('')
  const [imagemBase64, setImagemBase64] = useState(null)
  const [background, setBackground] = useState(BACKGROUND_VAZIO)
  const [processandoImagem, setProcessandoImagem] = useState(false)
  const [erroImagem, setErroImagem] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erroSalvar, setErroSalvar] = useState(null)

  useEffect(() => {
    async function carregar() {
      setCarregando(true)
      setErroCarregamento(null)
      try {
        const colecoes = ['racas', 'classes', 'origens', 'elementos', 'pericias', 'sagracanticos', 'itens', 'materiais', 'reliquias']
        const respostas = await Promise.all(colecoes.map((c) => api.buscarBiblioteca(c)))
        const novoCatalogo = {}
        colecoes.forEach((c, i) => { novoCatalogo[c] = respostas[i].dados?.itens ?? {} })
        setCatalogo(novoCatalogo)

        const referencia = doc(db, 'personagens', id)
        const snap = await getDoc(referencia)
        if (!snap.exists()) {
          setErroCarregamento('Personagem não encontrado.')
          return
        }
        const dados = { id: snap.id, ...snap.data() }
        const escolhasFicha = dados.escolhas || {}
        const elementoId = escolhasFicha.elemento_id === 'caca'
          ? novoCatalogo.elementos?.caca?.espirituais?.[escolhasFicha.espiritual_escolhido]?.elemento_id
          : escolhasFicha.elemento_id
        const campanhasIds = dados.campanhas_ids || []
        const respostasCampanhas = await Promise.allSettled(
          campanhasIds.map((campanhaId) => getDoc(doc(db, 'campanhas', campanhaId)))
        )
        const nomesCampanhas = {}
        respostasCampanhas.forEach((resposta, indice) => {
          if (resposta.status === 'fulfilled' && resposta.value.exists()) {
            nomesCampanhas[campanhasIds[indice]] = resposta.value.data().nome || null
          } else if (resposta.status === 'rejected') {
            console.error('Não foi possível carregar o nome de uma campanha.', resposta.reason)
          }
        })
        setCampanhasNomes(nomesCampanhas)
        const respostasHomebrew = await Promise.all(campanhasIds.map(async (campanhaId) => {
          try {
            const resposta = await api.dadosHomebrewCampanha(campanhaId)
            return resposta.ok && resposta.dados?.sucesso
              ? (resposta.dados.aprovados || []).filter((h) => h.tipo === 'poder_elemental' && h.elemento === elementoId)
                .map((h) => ({
                  id: `homebrew:${campanhaId}:${h.id}`,
                  nome: h.nome,
                  descricao: h.descricao,
                  efeito: h.efeito,
                  execucao: h.execucao,
                  alcance: h.alcance,
                  pericia: h.pericia,
                  alvo: h.alvo,
                  duracao: h.duracao,
                  custo_arche: h.custo_arche,
                  dano: h.dano,
                  dano_secundario: h.dano_secundario,
                  grau_minimo: h.grau_minimo,
                  variacoes: h.variacoes,
                  elemento: elementoId,
                }))
              : []
          } catch { return [] }
        }))
        setPoderesHomebrewCampanha([...new Map(respostasHomebrew.flat().map((p) => [p.id, p])).values()])
        setPersonagem(dados)
        setNomePersonagem(dados.escolhas?.nome_personagem || '')
        setImagemBase64(dados.imagem_base64 || null)
        setBackground({
          ...BACKGROUND_VAZIO,
          ...(dados.background || {}),
          informacoes_pessoais: {
            ...BACKGROUND_VAZIO.informacoes_pessoais,
            ...(dados.background?.informacoes_pessoais || {}),
          },
        })
      } catch (err) {
        console.error(err)
        setErroCarregamento('Não foi possível carregar este personagem — ele pode não existir ou não pertencer à sua conta.')
      } finally {
        setCarregando(false)
      }
    }
    if (usuario) carregar()
  }, [id, usuario])

  useEffect(() => {
    if (!usuario?.uid || personagem?.dono_uid !== usuario.uid) return
    return onSnapshot(doc(db, 'personagens', id), (snap) => {
      if (snap.exists()) setPersonagem({ id: snap.id, ...snap.data() })
    }, (err) => console.error('Não foi possível acompanhar a ficha.', err))
  }, [id, usuario?.uid, personagem?.dono_uid])

  async function selecionarImagem(evento) {
    const arquivo = evento.target.files?.[0]
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      setErroImagem('Escolha um arquivo de imagem.')
      return
    }
    setErroImagem(null)
    setProcessandoImagem(true)
    try {
      const dataUrl = await redimensionarImagem(arquivo)
      setImagemBase64(dataUrl)
    } catch (err) {
      console.error(err)
      setErroImagem('Não foi possível processar essa imagem.')
    } finally {
      setProcessandoImagem(false)
    }
  }

  async function salvarCosmetico() {
    setSalvando(true)
    setSalvo(false)
    setErroSalvar(null)
    try {
      await updateDoc(doc(db, 'personagens', id), {
        'escolhas.nome_personagem': nomePersonagem.trim(),
        imagem_base64: imagemBase64,
        background,
        atualizado_em: serverTimestamp(),
      })
      setPersonagem((prev) => ({
        ...prev,
        escolhas: { ...prev.escolhas, nome_personagem: nomePersonagem.trim() },
        imagem_base64: imagemBase64,
        background,
      }))
      setSalvo(true)
    } catch (err) {
      console.error(err)
      setErroSalvar('Não foi possível salvar as alterações agora.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluirPersonagem() {
    const confirmado = window.confirm(
      `Excluir "${personagem.escolhas?.nome_personagem || 'este personagem'}" pra sempre? Essa ação não pode ser desfeita.`
    )
    if (!confirmado) return
    setExcluindo(true)
    setErroExcluir(null)
    try {
      await deleteDoc(doc(db, 'personagens', id))
      navigate('/personagens')
    } catch (err) {
      console.error(err)
      setErroExcluir('Não foi possível excluir este personagem agora.')
      setExcluindo(false)
    }
  }

  if (carregando) {
    return <div className="pt-10 text-mist">Carregando personagem...</div>
  }

  if (erroCarregamento) {
    return (
      <div className="pt-2">
        <Link to="/personagens" className="flex items-center gap-1 text-mist text-sm mb-6 hover:text-white w-fit">
          <ChevronLeft size={16} /> Voltar
        </Link>
        <div className="card-fantasy p-10 text-center text-blood-bright text-sm">{erroCarregamento}</div>
      </div>
    )
  }

  const escolhas = personagem.escolhas || {}
  const ehDono = personagem.dono_uid === usuario.uid
  const raca = catalogo.racas[escolhas.raca_id] || null
  const linhagem = (raca?.linhagens || []).find((l) => l.id === escolhas.linhagem_id) || null
  const classe = catalogo.classes[escolhas.classe_id] || null
  const origem = catalogo.origens[escolhas.origem_id] || null
  const elemento = catalogo.elementos[escolhas.elemento_id] || null
  const isCaca = escolhas.elemento_id === 'caca'
  // Cada Espiritual de Caça está vinculado a um elemento diferente -- os
  // poderes da Caça (e o painel de treinamento) usam ESSE elemento, não
  // "caca" em si (que não tem lista de poderes própria).
  const espiritualEscolhido = elemento?.espirituais?.[escolhas.espiritual_escolhido] || null
  const elementoPoderes = isCaca ? (catalogo.elementos[espiritualEscolhido?.elemento_id] || null) : elemento
  const nomeElementoPoderes = isCaca ? (elementoPoderes?.nome ?? espiritualEscolhido?.elemento_id) : elemento?.nome

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between mb-6">
        <Link
          to="/personagens"
          className="flex items-center gap-1 text-mist text-sm hover:text-white w-fit"
        >
          <ChevronLeft size={16} /> Voltar
        </Link>
        <button
          onClick={excluirPersonagem}
          disabled={excluindo}
          className={`text-xs text-mist hover:text-blood-bright transition-colors disabled:opacity-50 ${ehDono ? "" : "invisible"}`}
        >
          {excluindo ? "Excluindo..." : "Excluir personagem"}
        </button>
      </div>
      {erroExcluir && (
        <p className="text-blood-bright text-xs mb-4">{erroExcluir}</p>
      )}

      <div className="flex flex-col sm:flex-row gap-6 mb-8">
        <div className="shrink-0">
          <div className="w-32 h-32 rounded-lg border border-panel-border bg-void overflow-hidden flex items-center justify-center">
            {imagemBase64 ? (
              <img
                src={imagemBase64}
                alt={nomePersonagem || "Retrato do personagem"}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-mist text-xs text-center px-2">
                Sem retrato
              </span>
            )}
          </div>
          {ehDono && (
            <>
              <label className="btn-secondary text-xs mt-3 inline-block cursor-pointer">
                {processandoImagem ? "Processando..." : "Trocar retrato"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={selecionarImagem}
                  disabled={processandoImagem}
                />
              </label>
              {erroImagem && (
                <p className="text-blood-bright text-xs mt-2">{erroImagem}</p>
              )}
            </>
          )}
        </div>

        {ehDono ? (
          <div className="flex-1">
            <label className="flex flex-col gap-1.5 mb-4 max-w-sm">
              <span className="text-[11px] uppercase tracking-widest text-mist">
                Nome do personagem
              </span>
              <input
                value={nomePersonagem}
                onChange={(e) => setNomePersonagem(e.target.value)}
                placeholder="Como esse herói é conhecido"
                className="campo-input"
              />
            </label>
            <BotaoSalvarCosmetico
              salvando={salvando}
              nomePersonagem={nomePersonagem}
              onSalvar={salvarCosmetico}
              salvo={salvo}
              erroSalvar={erroSalvar}
            />
          </div>
        ) : (
          <div className="flex-1">
            <h1 className="text-2xl font-display">
              {nomePersonagem || "Personagem sem nome"}
            </h1>
          </div>
        )}
      </div>

      {/* Navegação das abas principais */}
      <div className="flex items-center gap-1 border-b border-panel-border mb-8 overflow-x-auto">
        {ABAS.map((aba) => (
          <BotaoAba
            key={aba.id}
            ativo={abaAtiva === aba.id}
            onClick={() => setAbaAtiva(aba.id)}
          >
            {aba.rotulo}
          </BotaoAba>
        ))}
      </div>

      {abaAtiva === "poderes" && (
        <div>
          <ResumoEscolhas
            catalogo={catalogo}
            escolhas={escolhas}
            raca={raca}
            linhagem={linhagem}
            classe={classe}
            origem={origem}
            elemento={elemento}
            isCaca={isCaca}
          />

          {personagem.calculado && (
            <FichaVisual
              resultado={personagem.calculado}
              catalogo={catalogo}
              raca={raca}
              linhagem={linhagem}
              classe={classe}
              origem={origem}
              elemento={elemento}
              poderesHomebrew={escolhas.poderes_homebrew_escolhidos || []}
              escolhas={escolhas}
              isCaca={isCaca}
              interativo={ehDono}
              personagemId={id}
              donoUid={personagem.dono_uid}
              campanhasIds={personagem.campanhas_ids || []}
              campanhasNomes={campanhasNomes}
              onAtualizado={(novoCalculado, novasEscolhas) =>
                setPersonagem((prev) => ({
                  ...prev,
                  calculado: novoCalculado,
                  escolhas: novasEscolhas,
                }))
              }
              vidaAtual={personagem.vida_atual}
              sanidadeAtual={personagem.sanidade_atual}
              archeAtual={personagem.arche_atual}
              bonusDefesa={personagem.bonus_defesa}
              bonusDeslocamento={personagem.bonus_deslocamento}
              bonusVidaMaxima={personagem.bonus_vida_maxima}
              vidaTemporaria={personagem.vida_temporaria}
              onAtualizarRecurso={(campo, valor) =>
                setPersonagem((prev) => ({ ...prev, [campo]: valor }))
              }
            />
          )}

          {ehDono && (
            <PainelAscensao
              personagemId={id}
              donoUid={usuario.uid}
              grauAscensao={personagem.grau_ascensao ?? 0}
              ascensaoEmProgresso={personagem.ascensao_em_progresso}
              raca={raca}
              linhagem={linhagem}
              classe={classe}
              origem={origem}
              escolhas={escolhas}
              estaEmCampanha={(personagem.campanhas_ids || []).length > 0}
              onAtualizado={(novaAscensao) =>
                setPersonagem((prev) => ({
                  ...prev,
                  ascensao_em_progresso: novaAscensao,
                }))
              }
              onAscensaoEfetivada={({
                grau_ascensao,
                calculado,
                escolhas: novasEscolhas,
              }) =>
                setPersonagem((prev) => ({
                  ...prev,
                  grau_ascensao,
                  calculado,
                  escolhas: novasEscolhas,
                  ascensao_em_progresso: {
                    grau_alvo: null,
                    catalisador: false,
                    provacao: false,
                    ritual: false,
                    descricao_manifestacao: "",
                    status: "nenhuma",
                    respondido_por_uid:
                      prev.ascensao_em_progresso?.respondido_por_uid ?? null,
                    respondido_em:
                      prev.ascensao_em_progresso?.respondido_em ?? null,
                  },
                }))
              }
            />
          )}

          {ehDono && (
            <PainelRedistribuicaoAtributos
              personagemId={id}
              donoUid={usuario.uid}
              atributosAtuais={escolhas.atributos}
              pedido={personagem.redistribuicao_atributos_em_progresso}
              onAtualizado={(novoPedido) =>
                setPersonagem((prev) => ({
                  ...prev,
                  redistribuicao_atributos_em_progresso: novoPedido,
                }))
              }
            />
          )}

          {ehDono && elementoPoderes && (
            <PainelPoderesTreino
              personagemId={id}
              poderesEscolhidos={escolhas.poderes_escolhidos || []}
              elementoPoderes={elementoPoderes}
              poderesHomebrewDisponiveis={poderesHomebrewCampanha}
              poderesHomebrewEscolhidos={escolhas.poderes_homebrew_escolhidos || []}
              nomeElemento={nomeElementoPoderes}
              isCaca={isCaca}
              onAtualizado={(novosPoderes, novosHomebrew = escolhas.poderes_homebrew_escolhidos || []) =>
                setPersonagem((prev) => ({
                  ...prev,
                  escolhas: {
                    ...prev.escolhas,
                    poderes_escolhidos: novosPoderes,
                    poderes_homebrew_escolhidos: novosHomebrew,
                  },
                }))
              }
            />
          )}
        </div>
      )}

      {abaAtiva === "inventario" && (
        <div>
          {personagem.calculado ? (
            <PainelInventario
              personagemId={id}
              interativo={ehDono}
              inventario={personagem.inventario}
              catalogoItens={catalogo.itens}
              materiais={catalogo.materiais}
              catalogoReliquias={catalogo.reliquias}
              porteBiologico={personagem.calculado.porte_biologico}
              forcaFinal={personagem.calculado.atributos_finais?.for}
              deslocamentoBaseM={personagem.calculado.status?.deslocamento_m}
              origemId={escolhas.origem_id}
              origem={origem}
              onAtualizado={(novoInventario) =>
                setPersonagem((prev) => ({
                  ...prev,
                  inventario: novoInventario,
                }))
              }
            />
          ) : (
            <p className="text-mist text-sm">
              A ficha ainda não foi calculada -- o inventário depende da Força e
              do Deslocamento do personagem.
            </p>
          )}
        </div>
      )}

      {abaAtiva === "background" && (
        <div className="card-fantasy p-6">
          <div className="flex items-center gap-1 border-b border-panel-border mb-5 overflow-x-auto">
            {SUBABAS_BACKGROUND.map((sub) => (
              <BotaoAba
                key={sub.chave}
                ativo={abaBackgroundAtiva === sub.chave}
                onClick={() => setAbaBackgroundAtiva(sub.chave)}
                className="text-xs px-3 py-1.5"
              >
                {sub.rotulo}
              </BotaoAba>
            ))}
          </div>

          {abaBackgroundAtiva === "informacoes_pessoais" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CAMPOS_INFO_PESSOAL.map((campo) => (
                <label key={campo.chave} className="flex flex-col gap-1.5">
                  <span className="text-[11px] uppercase tracking-widest text-mist">
                    {campo.rotulo}
                  </span>
                  {ehDono ? (
                    <input
                      value={
                        background.informacoes_pessoais?.[campo.chave] ?? ""
                      }
                      onChange={(e) =>
                        setBackground((prev) => ({
                          ...prev,
                          informacoes_pessoais: {
                            ...prev.informacoes_pessoais,
                            [campo.chave]: e.target.value,
                          },
                        }))
                      }
                      placeholder={campo.placeholder}
                      className="campo-input"
                    />
                  ) : (
                    <p className="text-sm text-white">
                      {background.informacoes_pessoais?.[
                        campo.chave
                      ]?.trim() ? (
                        background.informacoes_pessoais[campo.chave]
                      ) : (
                        <span className="text-mist">Não informado.</span>
                      )}
                    </p>
                  )}
                </label>
              ))}
            </div>
          ) : (
            CAMPOS_BACKGROUND.filter((c) => c.chave === abaBackgroundAtiva).map(
              (campo) => (
                <div key={campo.chave}>
                  {ehDono ? (
                    <textarea
                      value={background[campo.chave] ?? ""}
                      onChange={(e) =>
                        setBackground((prev) => ({
                          ...prev,
                          [campo.chave]: e.target.value,
                        }))
                      }
                      placeholder={campo.placeholder}
                      rows={12}
                      className="campo-input w-full resize-y"
                    />
                  ) : (
                    <p className="text-sm text-white whitespace-pre-wrap min-h-[8rem]">
                      {background[campo.chave]?.trim() ? (
                        background[campo.chave]
                      ) : (
                        <span className="text-mist">Nada escrito ainda.</span>
                      )}
                    </p>
                  )}
                </div>
              ),
            )
          )}

          {ehDono && (
            <>
              <BotaoSalvarCosmetico
                className="mt-4"
                salvando={salvando}
                nomePersonagem={nomePersonagem}
                onSalvar={salvarCosmetico}
                salvo={salvo}
                erroSalvar={erroSalvar}
              />

              <VinculoDiscord
                personagemId={id}
                codigoInicial={personagem.codigo_vinculo_discord}
                expiraInicial={personagem.codigo_vinculo_discord_expira}
                discordNome={personagem.discord_vinculado_nome}
              />
            </>
          )}
        </div>
      )}

      {abaAtiva === "exportar" && (
        <section className="card-fantasy p-6 max-w-2xl">
          <h2 className="text-xl mb-2">Exportar ficha</h2>
          <p className="text-sm text-mist mb-5">
            Baixe a ficha completa em Markdown (.md), incluindo background, identificação, atributos,
            perícias, raça, classe, origem, poderes, habilidades e inventário com as funções dos itens.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => baixarFichaMarkdown(personagem, catalogo)}
          >
            Baixar ficha Markdown
          </button>
        </section>
      )}
    </div>
  );
}
