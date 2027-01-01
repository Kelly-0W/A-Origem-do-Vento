function normalizar(valor) {
  return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
}

export function resolverFormulaDados(formula, calculado = {}, catalogoPericias = {}) {
  const partes = /^(\d+)d(\d+)(?:\s*([+-])\s*(\d+|[\p{L}_]+))?$/u.exec(normalizar(formula))
  if (!partes) return null
  const quantidade = Number(partes[1])
  const lados = Number(partes[2])
  if (quantidade < 1 || quantidade > 20 || ![4, 6, 8, 10, 12, 20, 100].includes(lados)) return null
  let bonus = 0
  if (partes[4]) {
    if (/^\d+$/.test(partes[4])) bonus = Number(partes[4])
    else {
      const atributos = { forca: 'for', destreza: 'des', constituicao: 'con', inteligencia: 'int', sabedoria: 'sab', carisma: 'car' }
      const atributo = atributos[partes[4]] || partes[4]
      const pericia = Object.entries(catalogoPericias).find(([id, dados]) =>
        normalizar(id) === partes[4] || normalizar(dados.nome) === partes[4])
      bonus = calculado.atributos_finais?.[atributo] ?? (pericia ? calculado.pericias?.[pericia[0]]?.bonus_total : null)
      if (bonus == null) return null
    }
    if (partes[3] === '-') bonus = -bonus
  }
  if (!Number.isInteger(bonus) || Math.abs(bonus) > 1000) return null
  return { quantidade, lados, modificador: bonus }
}
