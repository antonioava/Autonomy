import type { Autonomia } from '../lib/calculo'

const RAIO = 88
const COMPRIMENTO = Math.PI * RAIO

/** Meio círculo que mostra o nível do tanque, com a faixa da reserva destacada */
export function Medidor({ autonomia }: { autonomia: Autonomia }) {
  const { percentual, percentualReserva, kmRestantes, situacao } = autonomia
  const arco = `M ${100 - RAIO} 100 A ${RAIO} ${RAIO} 0 0 1 ${100 + RAIO} 100`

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
