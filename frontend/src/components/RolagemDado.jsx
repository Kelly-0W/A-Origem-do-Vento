import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'

export default function RolagemDado({
  resultado,
  processando = false,
  compacto = false,
  formula = 'D20',
  animar = true,
  onAnimacaoConcluida,
}) {
  const [numero, setNumero] = useState(() => animar ? null : resultado?.natural ?? null)
  const intervaloRef = useRef(null)
  const aoConcluirRef = useRef(onAnimacaoConcluida)

  useEffect(() => {
    aoConcluirRef.current = onAnimacaoConcluida
  }, [onAnimacaoConcluida])

  useEffect(() => {
    if (processando) return
    if (!resultado) return
    if (!animar) return

    const reduzMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduzMovimento) {
      setNumero(resultado.natural)
      aoConcluirRef.current?.()
      return
    }

    let tempo = 0
    let encerrada = false
    let seguranca
    const minimo = resultado.minimo_visual || 1
    const maximo = resultado.maximo_visual || 20
    const sortearVisual = () => formula === 'D20'
      ? Math.floor(Math.random() * 20) + 1
      : Math.floor(Math.random() * (maximo - minimo + 1)) + minimo
    const finalizar = () => {
      if (encerrada) return
      encerrada = true
      window.clearInterval(intervaloRef.current)
      window.clearTimeout(seguranca)
      setNumero(resultado.natural)
      aoConcluirRef.current?.()
    }

    setNumero(sortearVisual())
    intervaloRef.current = window.setInterval(() => {
      tempo += 1
      if (tempo >= 18) finalizar()
      else setNumero(sortearVisual())
    }, 100)

    seguranca = window.setTimeout(finalizar, 2000)

    return () => {
      encerrada = true
      window.clearTimeout(seguranca)
      window.clearInterval(intervaloRef.current)
    }
  }, [resultado, processando, formula, animar])

  const tamanho = compacto ? 'h-14 w-14' : 'h-28 w-28'
  const numeroExibido = animar ? numero : resultado?.natural ?? null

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
          : (resultado ? numeroExibido ?? '—' : '—')}
      </span>
    </div>
  )
}
