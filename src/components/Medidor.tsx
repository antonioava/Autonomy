import type { Autonomia } from '../lib/calculo'

const CX = 120
const CY = 120
const R = 96
const INICIO = 135 // graus, sentido horário a partir do eixo x
const VARREDURA = 270

const rad = (g: number) => (g * Math.PI) / 180
const ponto = (g: number, r = R) => [CX + r * Math.cos(rad(g)), CY + r * Math.sin(rad(g))] as const

function arco(de: number, ate: number, r = R) {
  const [x1, y1] = ponto(de, r)
  const [x2, y2] = ponto(ate, r)
  const grande = ate - de > 180 ? 1 : 0
  return `M ${x1} ${y1} A ${r} ${r} 0 ${grande} 1 ${x2} ${y2}`
}

/** Velocímetro estilo painel de corrida: nível do tanque, faixa da reserva e ponteiro */
export function Medidor({ autonomia }: { autonomia: Autonomia }) {
  const { percentual, percentualReserva, kmRestantes, situacao } = autonomia
  const fimNivel = INICIO + (VARREDURA * Math.max(0.5, percentual)) / 100
  const fimReserva = INICIO + (VARREDURA * percentualReserva) / 100
  const ponteiro = INICIO + (VARREDURA * percentual) / 100
  const [px, py] = ponto(ponteiro, R - 22)

  const marcas = Array.from({ length: 41 }, (_, i) => {
    const g = INICIO + (VARREDURA * i) / 40
    const grande = i % 10 === 0
    const [x1, y1] = ponto(g, R - 12)
    const [x2, y2] = ponto(g, R - (grande ? 24 : 17))
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={grande ? 'tique tique--grande' : 'tique'} />
  })

  const rotulos = ['E', '¼', '½', '¾', 'F'].map((t, i) => {
    const [x, y] = ponto(INICIO + (VARREDURA * i) / 4, R - 36)
    return (
      <text key={t} x={x} y={y} className="rotulo-medidor" textAnchor="middle" dominantBaseline="central">
        {t}
      </text>
    )
  })

  return (
    <div className={`medidor medidor--${situacao}`}>
      <svg viewBox="0 0 240 240" role="img" aria-label={`Tanque em ${Math.round(percentual)}%, ${kmRestantes} km restantes`}>
        <defs>
          <linearGradient id="grad-nivel" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--neon-2)" />
            <stop offset="100%" stopColor="var(--neon)" />
          </linearGradient>
          <filter id="brilho" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx={CX} cy={CY} r={R + 14} className="medidor__aro" />
        <path d={arco(INICIO, INICIO + VARREDURA)} className="medidor__trilho" />
        <path d={arco(INICIO, fimReserva)} className="medidor__reserva" />
        <path d={arco(INICIO, fimNivel)} className="medidor__nivel" filter="url(#brilho)" />
        {marcas}
        {rotulos}
        <line x1={CX} y1={CY} x2={px} y2={py} className="medidor__ponteiro" filter="url(#brilho)" />
        <circle cx={CX} cy={CY} r="9" className="medidor__eixo" />
      </svg>
      <div className="medidor__centro">
        <span className="medidor__valor">{kmRestantes.toLocaleString('pt-BR')}</span>
        <span className="medidor__unidade">km restantes</span>
      </div>
    </div>
  )
}
