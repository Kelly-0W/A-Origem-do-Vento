const ATRIBUTOS = [
  ['for', 'Força'],
  ['des', 'Destreza'],
  ['con', 'Constituição'],
  ['int', 'Inteligência'],
  ['sab', 'Sabedoria'],
  ['car', 'Carisma'],
]

function texto(valor) {
  if (valor === null || valor === undefined || valor === '') return 'Não informado'
  if (typeof valor === 'object') return JSON.stringify(valor, null, 2)
  return String(valor)
}

function tituloLista(lista) {
  return (lista || []).length ? lista.map((item) => `- ${item}`).join('\n') : '- Nenhum'
}

function detalhesObjeto(dados, indent = 0) {
  if (!dados || typeof dados !== 'object') return texto(dados)
  const prefixo = ' '.repeat(indent)
  return Object.entries(dados)
    .map(([chave, valor]) => {
      if (Array.isArray(valor)) {
        return `${prefixo}- **${chave}:** ${valor.length ? valor.join(', ') : 'nenhum'}`
      }
      if (valor && typeof valor === 'object') {
        return `${prefixo}- **${chave}:**\n${detalhesObjeto(valor, indent + 2)}`
      }
      return `${prefixo}- **${chave}:** ${texto(valor)}`
    })
    .join('\n')
}

function habilidadeDescricao(habilidade) {
  if (!habilidade) return ''
  return habilidade.descricao || habilidade.texto || habilidade.efeito || ''
}

function habilidadesSelecionadas(escolhas, racas, classes) {
  const raca = racas?.[escolhas.raca_id]
  const classe = classes?.[escolhas.classe_id]
  const ids = escolhas.habilidades_escolhidas || {}
  const habilidadesRaca = [
    ...(raca?.habilidades_globais || []).filter((h) => h.inata || (ids.raca_globais || []).includes(h.id)),
    ...(raca?.habilidades_especificas || []).filter((h) => (ids.raca_linhagem || []).includes(h.id)),
  ]
  const habilidadesClasse = (classe?.habilidades || [])
    .filter((h) => (ids.classe || []).includes(h.id))

  return {
    raca: habilidadesRaca.map((h) => ({ nome: h.nome, descricao: habilidadeDescricao(h) })),
    classe: habilidadesClasse.map((h) => ({ nome: h.nome, descricao: habilidadeDescricao(h) })),
  }
}

function poderesSelecionados(escolhas, elemento) {
  const oficiais = (escolhas.poderes_escolhidos || []).map((id) => {
    const poder = elemento?.poderes?.[id]
    return poder ? { nome: poder.nome, descricao: poder.descricao || poder.texto || '' } : { nome: id, descricao: '' }
  })
  const homebrew = (escolhas.poderes_homebrew_escolhidos || []).map((poder) => ({
    nome: poder.nome,
    descricao: poder.descricao || poder.texto || '',
  }))
  return [...oficiais, ...homebrew]
}

function formatarPoderes(poderes) {
  if (!poderes.length) return '- Nenhum'
  return poderes.map((poder) =>
    `- **${poder.nome}**${poder.descricao ? `\n  ${poder.descricao}` : ''}`
  ).join('\n')
}

function nomeItem(entrada, catalogoItens) {
  if (entrada.nome) return entrada.nome
  return catalogoItens?.[entrada.item_id]?.nome || entrada.item_id || 'Item sem nome'
}

function formatarInventario(personagem, catalogo) {
  const inventario = personagem.inventario || []
  if (!inventario.length) return '- Inventário vazio'

  return inventario.map((entrada) => {
    const item = entrada.item_id ? catalogo.itens?.[entrada.item_id] : null
    const nome = nomeItem(entrada, catalogo.itens)
    const descricao = entrada.descricao || item?.descricao || 'Sem descrição'
    const dados = [
      `  - Quantidade: ${entrada.quantidade ?? 1}`,
      `  - Categoria: ${item?.categoria || entrada.categoria || 'Não informada'}`,
      `  - Peso base: ${item?.peso_base_kg ?? entrada.peso_base_kg ?? 'Não informado'} kg`,
      entrada.minerio ? `  - Minério: ${entrada.minerio}` : null,
      entrada.durabilidade_atual != null ? `  - Durabilidade: ${entrada.durabilidade_atual}` : null,
      entrada.quebrado != null ? `  - Quebrado: ${entrada.quebrado ? 'Sim' : 'Não'}` : null,
    ].filter(Boolean)

    const funcionalidades = []
    if (item?.arma) funcionalidades.push(['Arma', detalhesObjeto(item.arma, 4)])
    if (item?.defesa) funcionalidades.push(['Defesa', detalhesObjeto(item.defesa, 4)])
    if (item?.conteudo) funcionalidades.push(['Conteúdo', detalhesObjeto(item.conteudo, 4)])
    if (item?.habilidades) funcionalidades.push(['Habilidades', detalhesObjeto(item.habilidades, 4)])
    if (entrada.pontos_forja) funcionalidades.push(['Pontos de forja', detalhesObjeto(entrada.pontos_forja, 4)])
    if (entrada.habilidades_desbloqueadas) funcionalidades.push(['Habilidades desbloqueadas', detalhesObjeto(entrada.habilidades_desbloqueadas, 4)])

    const extras = funcionalidades.length
      ? `\n${funcionalidades.map(([rotulo, valor]) => `  - **${rotulo}:**\n${valor}`).join('\n')}`
      : ''
    return `- **${nome}**\n  - Descrição/funções: ${descricao}${dados.length ? `\n${dados.join('\n')}` : ''}${extras}`
  }).join('\n')
}

function formatarBackground(background) {
  const dados = background || {}
  const pessoais = dados.informacoes_pessoais || {}
  const campos = [
    ['Idade', pessoais.idade],
    ['Data de nascimento', pessoais.data_nascimento],
    ['Altura', pessoais.altura],
    ['Peso', pessoais.peso_corporal],
    ['Naturalidade', pessoais.naturalidade],
  ]
  const textos = [
    ['História', dados.historia],
    ['Personalidade', dados.personalidade],
    ['Defeitos e Qualidades', dados.defeitos_qualidades],
    ['Relações Sociais', dados.relacoes_sociais],
    ['Talento', dados.talento],
  ]
  return [
    '### Informações Pessoais',
    campos.map(([rotulo, valor]) => `- **${rotulo}:** ${texto(valor)}`).join('\n'),
    ...textos.map(([rotulo, valor]) => `\n### ${rotulo}\n\n${texto(valor)}`),
  ].join('\n')
}

export function gerarFichaMarkdown(personagem, catalogo = {}) {
  const escolhas = personagem.escolhas || {}
  const calculado = personagem.calculado || {}
  const raca = catalogo.racas?.[escolhas.raca_id]
  const classe = catalogo.classes?.[escolhas.classe_id]
  const origem = catalogo.origens?.[escolhas.origem_id]
  const elementoBase = catalogo.elementos?.[escolhas.elemento_id]
  const espiritual = escolhas.espiritual_escolhido
    ? elementoBase?.espirituais?.[escolhas.espiritual_escolhido]
    : null
  const elementoId = escolhas.elemento_id === 'caca' ? espiritual?.elemento_id : escolhas.elemento_id
  const elemento = catalogo.elementos?.[elementoId]
  const linhagem = (raca?.linhagens || []).find((item) => item.id === escolhas.linhagem_id)
  const sistemaUnico = linhagem?.sistema_racial_inato || raca?.sistema_racial_inato
  const habilidades = habilidadesSelecionadas(escolhas, catalogo.racas, catalogo.classes)
  const poderes = poderesSelecionados(escolhas, elemento)
  const atributos = calculado.atributos_finais || escolhas.atributos || {}
  const pericias = Object.entries(calculado.pericias || {})
    .sort(([idA], [idB]) => (catalogo.pericias?.[idA]?.nome || idA).localeCompare(catalogo.pericias?.[idB]?.nome || idB, 'pt-BR'))
    .map(([id, dados]) => `- **${catalogo.pericias?.[id]?.nome || id}:** ${dados.bonus_total >= 0 ? '+' : ''}${dados.bonus_total}`)

  const linhas = [
    `# Ficha de ${escolhas.nome_personagem || 'Personagem'}`,
    '',
    '## Identificação',
    `- **Nome:** ${escolhas.nome_personagem || 'Não informado'}`,
    `- **Grau:** ${personagem.grau_ascensao ?? calculado.grau_ascensao ?? 0}`,
    `- **Raça:** ${raca?.nome || 'Não informada'}${linhagem ? ` (${linhagem.nome})` : ''}`,
    `- **Classe:** ${classe?.nome || 'Não informada'}`,
    `- **Origem:** ${origem?.nome || 'Não informada'}${escolhas.origem_pericia_escolhida ? ` (perícia: ${catalogo.pericias?.[escolhas.origem_pericia_escolhida]?.nome || escolhas.origem_pericia_escolhida})` : ''}`,
    `- **Manipulação:** ${elemento?.nome || 'Não informada'}${espiritual ? ` (Espiritual: ${espiritual.nome})` : ''}`,
    '',
    '## Raça, Classe e Origem',
    `### Raça: ${raca?.nome || 'Não informada'}`,
    raca?.descricao ? raca.descricao : 'Sem descrição.',
    `### Classe: ${classe?.nome || 'Não informada'}`,
    classe?.descricao ? classe.descricao : 'Sem descrição.',
    `### Origem: ${origem?.nome || 'Não informada'}`,
    origem?.descricao ? origem.descricao : 'Sem descrição.',
    '',
    '## Atributos',
    ATRIBUTOS.map(([id, nome]) => `- **${nome}:** ${texto(atributos[id])}`).join('\n'),
    '',
    '## Perícias',
    pericias.length ? pericias.join('\n') : '- Nenhuma perícia calculada',
    '',
    '## Poderes',
    formatarPoderes(poderes),
    '',
    '## Habilidades de Raça',
    tituloLista(habilidades.raca.map((h) => h.descricao ? `**${h.nome}:** ${h.descricao}` : h.nome)),
    '',
    '## Habilidades de Classe',
    tituloLista(habilidades.classe.map((h) => h.descricao ? `**${h.nome}:** ${h.descricao}` : h.nome)),
    '',
    '## Sistema Único',
    sistemaUnico ? `- **${sistemaUnico.nome || 'Sistema único'}:** ${sistemaUnico.descricao || 'Sem descrição.'}` : '- Nenhum',
    '',
    '## Habilidade de Origem',
    origem?.habilidade_passiva ? `- **${origem.habilidade_passiva.nome}:** ${origem.habilidade_passiva.descricao || 'Sem descrição.'}` : '- Nenhuma',
    '',
    '## Inventário',
    formatarInventario(personagem, catalogo),
    '',
    '## Background',
    formatarBackground(personagem.background),
  ]

  return linhas.join('\n')
}

export function baixarFichaMarkdown(personagem, catalogo) {
  const conteudo = `\uFEFF${gerarFichaMarkdown(personagem, catalogo)}`
  const arquivo = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(arquivo)
  const link = document.createElement('a')
  const nomeSeguro = (personagem.escolhas?.nome_personagem || 'personagem')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'personagem'
  link.href = url
  link.download = `ficha-${nomeSeguro}.md`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
