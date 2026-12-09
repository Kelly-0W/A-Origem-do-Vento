const ATRIBUTOS = [
  ['for', 'Força'],
  ['des', 'Destreza'],
  ['con', 'Constituição'],
  ['int', 'Inteligência'],
  ['sab', 'Sabedoria'],
  ['car', 'Carisma'],
]

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function escaparRegExp(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function criarAliases(pericias) {
  const aliases = new Set()
  for (const [id, nome] of ATRIBUTOS) {
    aliases.add(normalizar(id))
    aliases.add(normalizar(nome))
  }
  for (const [id, dados] of Object.entries(pericias || {})) {
    aliases.add(normalizar(id))
    aliases.add(normalizar(dados.nome || id))
  }
  return [...aliases].sort((a, b) => b.length - a.length)
}

function formulaEstruturadaValida(formula, aliases) {
  const alternativas = aliases.map(escaparRegExp).join('|')
  const padrao = new RegExp(
    `^\\+?(\\d+)d(\\d+)(?:\\s*([+-])\\s*(\\d+|${alternativas}))?$`,
    'i'
  )
  const correspondencia = normalizar(formula).trim().match(padrao)
  if (!correspondencia) return false

  const quantidade = Number(correspondencia[1])
  const lados = Number(correspondencia[2])
  return quantidade >= 1 && quantidade <= 20 && lados >= 2 && lados <= 100
}

function classificarFormula(texto, inicio, fim) {
  const separadoresAnteriores = [...texto.slice(0, inicio).matchAll(/[;.!?\n]/g)]
  const inicioJanela = separadoresAnteriores.length
    ? separadoresAnteriores[separadoresAnteriores.length - 1].index + 1
    : 0
  const separadorSeguinte = /[;.!?\n]/.exec(texto.slice(fim))
  const fimJanela = separadorSeguinte ? fim + separadorSeguinte.index : texto.length
  const janela = texto.slice(inicioJanela, fimJanela)
  if (/\b(?:sem (?:dizer|indicar|especificar|informar)|nao (?:diz|indica|especifica|informa|define))\b/.test(janela)) {
    return null
  }
  const posicaoFormula = inicio - inicioJanela
  const marcadores = []

  for (const [tipo, regex] of [
    ['cura', /cura|curad[oa]s?|recupera(?:r|m)?|restaura(?:r|m)?/g],
    ['dano', /dano|causa(?:r|ndo)?|sofre(?:r)?|ataque/g],
  ]) {
    for (const marcador of janela.matchAll(regex)) {
      const inicioMarcador = marcador.index
      const fimMarcador = inicioMarcador + marcador[0].length
      const distancia = Math.max(inicioMarcador - posicaoFormula, posicaoFormula - fimMarcador, 0)
      marcadores.push({ tipo, distancia })
    }
  }

  marcadores.sort((a, b) => a.distancia - b.distancia)
  if (!marcadores.length) return null
  if (marcadores[1]?.distancia === marcadores[0].distancia && marcadores[1].tipo !== marcadores[0].tipo) return null
  return marcadores[0].tipo
}

function rotuloEstruturado(tipo, formula, bonus, aliases) {
  const ehCura = String(tipo || '').toLowerCase().includes('cura')
  const nomeBonus = bonus ? aliases.find((alias) => alias.id === bonus || normalizar(alias.nome) === normalizar(bonus))?.nome || bonus : null
  const formulaComBonus = `${formula || ''}${nomeBonus ? ` + ${nomeBonus}` : ''}`
  return {
    tipo: ehCura ? 'cura' : 'dano',
    rotulo: ehCura ? 'Rolar cura' : 'Rolar dano',
    formula: formulaComBonus,
  }
}

export function extrairOpcoesRolagemPoder(poder, pericias) {
  if (!poder) return []

  const aliases = criarAliases(pericias)
  const aliasesBonus = new Set(aliases)
  const nomesAliases = aliases.map((alias) => escaparRegExp(alias)).join('|')
  const padraoFormula = new RegExp(
    `(^|[^a-z0-9])(?<formula>\\+?\\d+d\\d+(?:\\s*[+-]\\s*(?:\\d+|${nomesAliases}))?)(?=$|[^a-z0-9])`,
    'gi'
  )
  const opcoes = []

  for (const campo of ['dano', 'dano_secundario']) {
    const especificacao = poder[campo]
    if (!especificacao || typeof especificacao !== 'object') continue
    const formula = especificacao.dados
    const bonus = especificacao.atributo_bonus
    if (!formulaEstruturadaValida(formula, aliases)) continue
    if (bonus && !aliasesBonus.has(normalizar(bonus))) continue
    const resultado = rotuloEstruturado(
      especificacao.tipo,
      formula,
      bonus,
      [
        ...ATRIBUTOS.map(([id, nome]) => ({ id, nome })),
        ...Object.entries(pericias || {}).map(([id, dados]) => ({ id, nome: dados.nome || id })),
      ]
    )
    opcoes.push({
      id: campo,
      ...resultado,
      rotulo: campo === 'dano_secundario' && resultado.tipo === 'dano' ? 'Rolar dano secundário' : resultado.rotulo,
    })
  }

  for (const campo of ['descricao', 'efeito']) {
    const texto = normalizar(poder[campo])
    for (const [indice, correspondencia] of [...texto.matchAll(padraoFormula)].entries()) {
      const inicio = correspondencia.index + correspondencia[1].length
      const formula = correspondencia.groups.formula
      const tipo = classificarFormula(texto, inicio, inicio + formula.length)
      if (!tipo) continue
      opcoes.push({
        id: `${campo}_${indice}`,
        tipo,
        rotulo: tipo === 'cura' ? 'Rolar cura' : 'Rolar dano',
        formula,
      })
    }
  }

  return opcoes
}
