import { auth } from './firebase.js'

const BASE = '/api'

// Todas as operações são atendidas por api/index.py. Manter o nome da
// operação na query evita depender da propagação de parâmetros em rewrites
// da Vercel (que antes fazia algumas chamadas chegarem sem campanha_id/uid).
function urlApi(caminho, query = '') {
  const [endpoint, queryNoCaminho = ''] = caminho.split('?', 2)
  const parametros = new URLSearchParams(queryNoCaminho)
  if (query) {
    new URLSearchParams(query).forEach((valor, chave) => parametros.append(chave, valor))
  }
  parametros.set('endpoint', endpoint)
  return `${BASE}?${parametros.toString()}`
}

async function homebrewFetch({ method = 'GET', query = '', body = undefined } = {}) {
  const token = await auth.currentUser?.getIdToken()
  if (!token) return { ok: false, status: 401, dados: { sucesso: false, erros: ['Faça login para usar o homebrew.'] } }
  const res = await fetch(urlApi('biblioteca', `acao=homebrew${query ? `&${query}` : ''}`), {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const dados = await res.json().catch(() => ({ sucesso: false, erros: ['O servidor não conseguiu concluir a solicitação. Tente novamente.'] }))
  if (Array.isArray(dados.erros)) {
    dados.erros = dados.erros.map((mensagem) =>
      ['internal', 'internal error', 'internal server error'].includes(String(mensagem).trim().toLowerCase())
        ? 'Não foi possível concluir a solicitação agora. Tente novamente.'
        : mensagem
    )
  }
  return { ok: res.ok, status: res.status, dados }
}

async function post(caminho, corpo) {
  const res = await fetch(urlApi(caminho), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  const dados = await res.json()
  return { ok: res.ok, status: res.status, dados }
}

async function postAutenticado(caminho, corpo) {
  const token = await auth.currentUser?.getIdToken()
  if (!token) return { ok: false, status: 401, dados: { sucesso: false, erros: ['Faça login para continuar.'] } }
  const res = await fetch(urlApi(caminho), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  })
  const dados = await res.json().catch(() => ({ sucesso: false, erros: ['O servidor não conseguiu concluir a solicitação. Tente novamente.'] }))
  return { ok: res.ok, status: res.status, dados }
}

async function get(caminho) {
  const res = await fetch(urlApi(caminho))
  const dados = await res.json()
  return { ok: res.ok, status: res.status, dados }
}

export const api = {
  rolarPericia: ({ campanhaId, personagemId, periciaId, chaveIdempotencia }) =>
    postAutenticado('rolagens_campanha', {
      acao: 'rolar',
      campanha_id: campanhaId,
      personagem_id: personagemId,
      pericia_id: periciaId,
      chave_idempotencia: chaveIdempotencia,
    }),
  rolarLivre: ({ campanhaId, personagemId, lados, quantidade, modificador, chaveIdempotencia }) =>
    postAutenticado('rolagens_campanha', {
      acao: 'rolar_livre',
      campanha_id: campanhaId,
      personagem_id: personagemId,
      lados,
      quantidade,
      modificador,
      chave_idempotencia: chaveIdempotencia,
    }),
  rolarPoder: ({ campanhaId, personagemId, poderId, componenteId, chaveIdempotencia }) =>
    postAutenticado('rolagens_campanha', {
      acao: 'rolar_poder',
      campanha_id: campanhaId,
      personagem_id: personagemId,
      poder_id: poderId,
      componente_id: componenteId,
      chave_idempotencia: chaveIdempotencia,
    }),
  excluirRolagem: ({ campanhaId, rolagemId }) =>
    postAutenticado('rolagens_campanha', {
      acao: 'excluir',
      campanha_id: campanhaId,
      rolagem_id: rolagemId,
    }),
  limparRolagens: (campanhaId) =>
    postAutenticado('rolagens_campanha', {
      acao: 'limpar',
      campanha_id: campanhaId,
    }),
  listarHomebrew: () => homebrewFetch(),
  salvarHomebrew: (habilidade, id = null) => homebrewFetch({ method: 'POST', body: { acao: 'salvar', habilidade, id } }),
  dadosHomebrewCampanha: (campanhaId) => homebrewFetch({ query: `campanha_id=${encodeURIComponent(campanhaId)}` }),
  solicitarHomebrew: (campanhaId, skillId, ownerUid = null) => homebrewFetch({ method: 'POST', body: { acao: 'solicitar', campanha_id: campanhaId, skill_id: skillId, owner_uid: ownerUid } }),
  excluirHomebrew: (skillId) => homebrewFetch({ method: 'POST', body: { acao: 'excluir', skill_id: skillId } }),
  responderHomebrew: (campanhaId, pedidoId, aprovar) => homebrewFetch({ method: 'POST', body: { acao: 'responder', campanha_id: campanhaId, pedido_id: pedidoId, aprovar } }),
  // GET /api/biblioteca?colecao=racas  (ver api/biblioteca.py)
  buscarBiblioteca: (colecao) => get(`biblioteca?colecao=${colecao}`),

  // POST /api/validar_e_calcular_ficha  (ver api/validar_e_calcular_ficha.py)
  // Quando sucesso, o backend ja salva automaticamente no Firestore --
  // passar donoUid vincula o documento ao usuario logado; passar
  // personagemId atualiza um personagem existente em vez de criar um novo;
  // passar campanhaId (so' usado na CRIACAO) vincula o personagem recem
  // criado aquela campanha desde o inicio (campanhas_ids).
  calcularFicha: (escolhas, { grauAscensao = 0, donoUid = null, personagemId = null, campanhaId = null } = {}) =>
    post('validar_e_calcular_ficha', {
      escolhas,
      grau_ascensao: grauAscensao,
      dono_uid: donoUid,
      personagem_id: personagemId,
      campanha_id: campanhaId,
    }),

  // GET /api/campanha_participantes?campanha_id=...&uid=...
  // (ver api/campanha_participantes.py) -- roster LEVE da mesa (nome,
  // retrato, raça/classe, dono), sem calculado/escolhas completos. Pra
  // qualquer MEMBRO da campanha (mestre ou jogador comum) ver quem está
  // participando, sem abrir a ficha inteira de ninguém além da própria.
  buscarParticipantesCampanha: (campanhaId, uid) =>
    get(`campanha_participantes?campanha_id=${campanhaId}&uid=${uid}`),

  // GET /api/mestre_campanha_personagens?campanha_id=...&mestre_uid=...
  // (ver api/mestre_campanha_personagens.py) -- lista todos os personagens
  // da mesa pro Painel do Mestre, checagem de mestre feita no servidor.
  buscarPersonagensDaCampanhaComoMestre: (campanhaId, mestreUid) =>
    get(`mestre_campanha_personagens?campanha_id=${campanhaId}&mestre_uid=${mestreUid}`),

  // POST /api/responder_ascensao  (ver api/responder_ascensao.py)
  // aprovar=true so' libera a fase de escolha de recompensas
  // (ascensao_em_progresso.status vira "aguardando_recompensas"); quem
  // efetiva o grau de fato e' aplicarRecompensasAscensao, chamado pelo
  // DONO do personagem depois. aprovar=false so marca como recusado.
  responderAscensao: ({ mestreUid, campanhaId, personagemId, aprovar }) =>
    post('responder_ascensao', {
      mestre_uid: mestreUid,
      campanha_id: campanhaId,
      personagem_id: personagemId,
      aprovar,
    }),

  // POST /api/aplicar_recompensas_ascensao  (ver api/aplicar_recompensas_ascensao.py)
  // So' funciona quando ascensao_em_progresso.status === "aguardando_recompensas".
  // escolhasRecompensa: { habilidades: [{origem, id}] }
  aplicarRecompensasAscensao: ({ personagemId, donoUid, escolhasRecompensa }) =>
    post('aplicar_recompensas_ascensao', {
      personagem_id: personagemId,
      dono_uid: donoUid,
      escolhas_recompensa: escolhasRecompensa,
    }),

  // POST /api/solicitar_redistribuicao_atributos  (ver api/solicitar_redistribuicao_atributos.py)
  // atributosPropostos: {for, des, con, int, sab, car} -- mesma regra de
  // soma/limites da criação. So' cria o pedido como pendente; quem
  // aplica de fato é o Mestre, via responderRedistribuicaoAtributos.
  solicitarRedistribuicaoAtributos: ({ personagemId, donoUid, atributosPropostos, motivo }) =>
    post('solicitar_redistribuicao_atributos', {
      personagem_id: personagemId,
      dono_uid: donoUid,
      atributos_propostos: atributosPropostos,
      motivo,
    }),

  // POST /api/responder_redistribuicao_atributos  (ver api/responder_redistribuicao_atributos.py)
  // aprovar=true já aplica a nova distribuição e recalcula a ficha inteira
  // nessa mesma chamada (diferente da Ascensão, não tem uma etapa extra
  // de "escolher recompensas" depois). aprovar=false so' marca recusado.
  responderRedistribuicaoAtributos: ({ mestreUid, campanhaId, personagemId, aprovar }) =>
    post('responder_redistribuicao_atributos', {
      mestre_uid: mestreUid,
      campanha_id: campanhaId,
      personagem_id: personagemId,
      aprovar,
    }),

  // POST /api/excluir_conta  (ver api/excluir_conta.py)
  // Cascata completa: campanhas mestradas + jogadores expulsos delas,
  // saída de campanhas onde só é jogador, personagens próprios, perfil,
  // e a conta do Firebase Auth. Chamar só DEPOIS de reautenticar
  // (useAuth().reautenticarComSenha/reautenticarComGoogle).
  excluirConta: (uid) => post('excluir_conta', { uid }),

  // POST /api/excluir_campanha  (ver api/excluir_campanha.py)
  // So o mestre_id de fato dessa campanha consegue -- checado no servidor.
  excluirCampanha: ({ mestreUid, campanhaId }) =>
    post('excluir_campanha', { mestre_uid: mestreUid, campanha_id: campanhaId }),

  // POST /api/mestre_remover_da_campanha -- remove somente o vínculo com
  // esta mesa. Ao remover uma pessoa, todos os personagens dela também são
  // desvinculados; nenhuma ficha é apagada.
  removerDaCampanhaComoMestre: ({ campanhaId, jogadorUid = null, personagemId = null }) =>
    postAutenticado('mestre_remover_da_campanha', {
      campanha_id: campanhaId,
      acao: jogadorUid ? 'jogador' : 'personagem',
      ...(jogadorUid ? { jogador_uid: jogadorUid } : { personagem_id: personagemId }),
    }),

  // POST /api/mestre_ajustar_recurso_personagem  (ver api/mestre_ajustar_recurso_personagem.py)
  // Única exceção à regra de "só o dono edita vida/sanidade/arché" --
  // usada pelo rastreador de Combate (Combate.jsx) pra participantes do
  // tipo 'personagem'. Só funciona se esse personagem estiver numa
  // campanha onde mestreUid é de fato o mestre_id (checado no servidor).
  ajustarRecursoPersonagemComoMestre: (personagemId, mestreUid, campo, novoValor) =>
    post('mestre_ajustar_recurso_personagem', {
      personagem_id: personagemId,
      mestre_uid: mestreUid,
      campo,
      novo_valor: novoValor,
    }),

  // GET /api/amigo_personagens  (ver api/amigo_personagens.py)
  // Lista os personagens visíveis de um amigo -- checagem de amizade
  // aceita feita no servidor, porque a listagem (diferente de abrir UM
  // personagem já visível) não dá pra provar direto pelas Firestore Rules.
  buscarPersonagensVisiveisDeAmigo: (amigoUid, uid) =>
    get(`amigo_personagens?amigo_uid=${amigoUid}&uid=${uid}`),
}
