import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'

export default function RolagemDado({ resultado, processando = false, compacto = false }) {
  const [numero, setNumero] = useState(resultado?.natural ?? null)
  const intervaloRef = useRef(null)

  useEffect(() => {
    if (processando) return
    if (!resultado) {
      setNumero(null)
      return
    }

    const reduzMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduzMovimento) {
      setNumero(resultado.natural)
      return
    }

    let valorAtual = resultado.natural
    let tempo = 0
    const passos = [18, 4, 12, 7, 20, 3, 15, 9]
    setNumero(passos[0])
    intervaloRef.current = window.setInterval(() => {
      tempo += 1
      if (tempo < passos.length) {
        valorAtual = passos[tempo]
        setNumero(valorAtual)
      } else {
        window.clearInterval(intervaloRef.current)
        setNumero(resultado.natural)
      }
    }, 230)

    const seguranca = window.setTimeout(() => {
      window.clearInterval(intervaloRef.current)
      setNumero(resultado.natural)
    }, 2050)

    return () => {
      window.clearTimeout(seguranca)
      window.clearInterval(intervaloRef.current)
    }
  }, [resultado, processando])

  const tamanho = compacto ? 'h-14 w-14' : 'h-28 w-28'

  return (
    <div className={`relative ${tamanho} shrink-0`} aria-live="polite">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <polygon
          points="50,4 91,27 91,73 50,96 9,73 9,27"
          fill="rgba(22,15,12,.82)"
          stroke="currentColor"
          strokeWidth="3"
          className="text-gold"
        />
        <path d="M50 4 L50 50 L9 27 M50 50 L91 27 M50 50 L91 73 M50 50 L50 96 M50 50 L9 73" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-mist/80" />
        <circle cx="50" cy="50" r="12" fill="none" stroke="currentColor" strokeWidth="1" className="text-mist/40" />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-display font-bold text-white ${compacto ? 'text-lg' : 'text-3xl'}`}>
        {processando ? <Dices className="animate-pulse" size={compacto ? 20 : 34} /> : (numero ?? '—')}
      </span>
    </div>
  )
}
