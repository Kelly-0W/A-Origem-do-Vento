import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'

export default function RolagemDado({ resultado, processando = false, compacto = false, formula = 'D20' }) {
  const [numero, setNumero] = useState(resultado?.natural ?? null)
  const intervaloRef = useRef(null)

  useEffect(() => {
    if (processando) return
    if (!resultado) return

    const reduzMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduzMovimento) {
      setNumero(resultado.natural)
      return
    }

    let valorAtual = resultado.natural
    let tempo = 0
    const passos = formula === 'D20' ? [18, 4, 12, 7, 20, 3, 15, 9] : null
    const minimo = resultado.minimo_visual || 1
    const maximo = resultado.maximo_visual || 20
    setNumero(passos ? passos[0] : Math.floor(Math.random() * (maximo - minimo + 1)) + minimo)
    intervaloRef.current = window.setInterval(() => {
      tempo += 1
      if (!passos || tempo < passos.length) {
        valorAtual = passos ? passos[tempo] : Math.floor(Math.random() * (maximo - minimo + 1)) + minimo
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
  }, [resultado, processando, formula])

  const tamanho = compacto ? 'h-14 w-14' : 'h-28 w-28'

  return (
    <div className={`relative ${tamanho} shrink-0`} aria-live="polite">
      {formula === 'D20' ? (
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
      ) : (
        <div className="absolute inset-2 rounded-xl border-2 border-gold/70 bg-void/80" aria-hidden="true" />
      )}
      <span className={`absolute inset-0 flex items-center justify-center font-display font-bold text-white ${compacto ? 'text-lg' : 'text-3xl'}`}>
        {processando
          ? <Dices className="animate-pulse" size={compacto ? 20 : 34} />
          : (resultado ? numero ?? '—' : '—')}
      </span>
    </div>
  )
}
