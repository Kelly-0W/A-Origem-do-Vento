import { describe, expect, it } from 'vitest'
import { resolverFormulaDados } from './dadosCombate.js'

describe('fórmulas de dados do combate', () => {
  it('resolve dados e bônus de atributo', () => {
    expect(resolverFormulaDados('2d6 + Força', { atributos_finais: { for: 3 } }))
      .toEqual({ quantidade: 2, lados: 6, modificador: 3 })
  })
  it('resolve bônus de perícia e valores negativos', () => {
    expect(resolverFormulaDados('1d8 - Guerra', { pericias: { guerra: { bonus_total: 4 } } }, { guerra: { nome: 'Guerra' } }))
      .toEqual({ quantidade: 1, lados: 8, modificador: -4 })
  })
  it('recusa fórmulas desconhecidas', () => {
    expect(resolverFormulaDados('2d6 + desconhecido')).toBeNull()
    expect(resolverFormulaDados('30d6')).toBeNull()
  })
})
