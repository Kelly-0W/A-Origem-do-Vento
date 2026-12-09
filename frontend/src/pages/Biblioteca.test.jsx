import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api.js'
import Biblioteca from './Biblioteca.jsx'

vi.mock('../lib/api.js', () => ({
  api: { buscarBiblioteca: vi.fn() },
}))

describe('Biblioteca com ilustrações no detalhe', () => {
  beforeEach(() => {
    api.buscarBiblioteca.mockImplementation(async (colecao) => ({
      ok: true,
      dados: {
        itens: {
          racas: { 'raca-humana': { nome: 'Humana', descricao_curta: 'Uma raça.' } },
          elementos: { chama: { nome: 'Chama', descricao: 'Um poder elemental.' } },
          itens: { 'adaga-pequena': { nome: 'Adaga Pequena', descricao: 'Arma leve.' } },
        }[colecao] || {},
      },
    }))
  })

  it('mantém os cartões sem imagens e mostra a arte da raça somente após selecionar', async () => {
    const { container } = render(<Biblioteca />)
    const cartao = await screen.findByRole('button', { name: /Humana/ })

    expect(container.querySelector('.biblioteca-cartao img')).toBeNull()
    fireEvent.click(cartao)

    const detalhe = await screen.findByRole('dialog')
    expect(detalhe.querySelector('img')).toHaveAttribute(
      'src',
      '/assets/compendio/racas/raca-humana.webp'
    )
  })

  it('usa a coleção elementos para localizar as imagens de poderes', async () => {
    render(<Biblioteca />)
    fireEvent.click(screen.getByRole('button', { name: 'Poderes' }))

    const cartao = await screen.findByRole('button', { name: /Chama/ })
    expect(screen.queryByRole('img')).toBeNull()
    fireEvent.click(cartao)

    const detalhe = await screen.findByRole('dialog')
    await waitFor(() => {
      expect(detalhe.querySelector('img')).toHaveAttribute(
        'src',
        '/assets/compendio/elementos/chama.webp'
      )
    })
  })

  it('adapta a proporção da moldura às dimensões originais da imagem', async () => {
    render(<Biblioteca />)
    fireEvent.click(await screen.findByRole('button', { name: /Humana/ }))

    const detalhe = await screen.findByRole('dialog')
    const imagem = detalhe.querySelector('img')
    Object.defineProperty(imagem, 'naturalWidth', { configurable: true, value: 1200 })
    Object.defineProperty(imagem, 'naturalHeight', { configurable: true, value: 600 })
    fireEvent.load(imagem)

    expect(detalhe.querySelector('.biblioteca-detalhe-imagem')).toHaveStyle({
      aspectRatio: '1200 / 600',
    })
  })

  it('tenta PNG e formatos JPEG quando não existe WebP, e só então mostra o estado vazio', async () => {
    render(<Biblioteca />)
    const cartao = await screen.findByRole('button', { name: /Humana/ })
    fireEvent.click(cartao)

    const detalhe = await screen.findByRole('dialog')
    const imagem = detalhe.querySelector('img')
    expect(imagem).toHaveAttribute('src', '/assets/compendio/racas/raca-humana.webp')

    fireEvent.error(imagem)
    await waitFor(() => expect(imagem).toHaveAttribute('src', '/assets/compendio/racas/raca-humana.png'))

    fireEvent.error(imagem)
    await waitFor(() => expect(imagem).toHaveAttribute('src', '/assets/compendio/racas/raca-humana.jpg'))

    fireEvent.error(imagem)
    await waitFor(() => expect(imagem).toHaveAttribute('src', '/assets/compendio/racas/raca-humana.jpeg'))

    fireEvent.error(imagem)
    expect(await screen.findByText('Ilustração não cadastrada')).toBeInTheDocument()
  })

})
