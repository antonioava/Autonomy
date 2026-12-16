import type { Autonomia } from '../lib/calculo'

const RAIO = 88
const COMPRIMENTO = Math.PI * RAIO
const MARCAS = 20

/** Ponto no arco: p = 0 é o vazio (esquerda), p = 1 é o cheio (direita) */
function ponto(p: number, r: number) {
  const ang = Math.PI * (1 - p)
  return { x: 100 + r * Math.cos(ang), y: 100 - r * Math.sin(ang) }
}

/** Meio círculo estilo conta-giros: nível do tanque, faixa da reserva e ponteiro */
export function Medidor({ autonomia }: { autonomia: Autonomia }) {
  const { percentual, percentualReserva, kmRestantes, situacao } = autonomia
  const arco = `M ${100 - RAIO} 100 A ${RAIO} ${RAIO} 0 0 1 ${100 + RAIO} 100`
  const giro = (percentual / 100) * 180 - 90

  return (
    <div className={`medidor medidor--${situacao}`}>
      <svg viewBox="0 0 200 112" role="img" aria-label={`Tanque em ${Math.round(percentual)}%`}>
        <path d={arco} className="medidor__trilho" />
        <path
          d={arco}
          className="medidor__nivel"
          strokeDasharray={`${(percentual / 100) * COMPRIMENTO} ${COMPRIMENTO}`}
        />
        <path
          d={arco}
          className="medidor__reserva"
          strokeDasharray={`${(percentualReserva / 100) * COMPRIMENTO} ${COMPRIMENTO}`}
        />
        <g className="medidor__marcas">
          {Array.from({ length: MARCAS + 1 }, (_, i) => {
            const p = i / MARCAS
            const maior = i % 5 === 0
            const de = ponto(p, RAIO - 10)
            const ate = ponto(p, RAIO - (maior ? 20 : 15))
            const classe = [maior ? 'maior' : '', p * 100 <= percentualReserva ? 'reserva' : ''].join(' ').trim()
            return <line key={i} x1={de.x} y1={de.y} x2={ate.x} y2={ate.y} className={classe || undefined} />
          })}
        </g>
        <g className="medidor__ponteiro" style={{ transform: `rotate(${giro}deg)` }}>
          <line x1="100" y1={100 - RAIO + 24} x2="100" y2={100 - RAIO - 8} />
        </g>
      </svg>
      <div className="medidor__centro">
        <span className="medidor__valor">{kmRestantes.toLocaleString('pt-BR')}</span>
        <span className="medidor__unidade">km restantes</span>
      </div>
      <div className="medidor__escala">
        <span>V</span>
        <span>C</span>
      </div>
    </div>
  )
}
