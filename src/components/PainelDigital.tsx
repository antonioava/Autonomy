import { useEffect, useState, type ReactNode } from 'react'
import type { Autonomia } from '../lib/calculo'

/* Painel digital no estilo dos painéis de LCD das motos: números de 7 segmentos com os "8" apagados
   aparecendo ao fundo, barra de combustível em blocos, luzes-espia e uma animação de ignição. */

const SEG: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '',
}

const t = 10
function hor(cx: number, cy: number, l: number) {
  return `${cx - l / 2},${cy} ${cx - l / 2 + t / 2},${cy - t / 2} ${cx + l / 2 - t / 2},${cy - t / 2} ${cx + l / 2},${cy} ${cx + l / 2 - t / 2},${cy + t / 2} ${cx - l / 2 + t / 2},${cy + t / 2}`
}
function ver(cx: number, cy: number, l: number) {
  return `${cx},${cy - l / 2} ${cx + t / 2},${cy - l / 2 + t / 2} ${cx + t / 2},${cy + l / 2 - t / 2} ${cx},${cy + l / 2} ${cx - t / 2},${cy + l / 2 - t / 2} ${cx - t / 2},${cy - l / 2 + t / 2}`
}
const POLIGONOS: Record<string, string> = {
  a: hor(30, 5, 42),
  g: hor(30, 50, 42),
  d: hor(30, 95, 42),
  f: ver(5, 27.5, 41),
  b: ver(55, 27.5, 41),
  e: ver(5, 72.5, 41),
  c: ver(55, 72.5, 41),
}

/** Número em display de 7 segmentos. `casas` fixa quantos dígitos aparecem (os vazios ficam apagados). */
export function Segmentos({ valor, casas, decimais = 0, tudoAceso = false, className = '' }: { valor: number | null; casas: number; decimais?: number; tudoAceso?: boolean; className?: string }) {
  const total = casas + decimais
  let texto: string
  if (tudoAceso) texto = '8'.repeat(total)
  else if (valor == null || !Number.isFinite(valor)) texto = '-'.repeat(total)
  else {
    const max = 10 ** casas - 1 / 10 ** decimais
    const v = Math.min(Math.max(0, valor), max)
    texto = (decimais ? v.toFixed(decimais).replace('.', '') : String(Math.round(v))).padStart(total, ' ')
  }
  const largura = 72
  return (
    <svg className={`seg ${className}`} viewBox={`-6 -2 ${total * largura + 4} 104`} aria-hidden="true">
      {texto.split('').map((ch, i) => (
        <g key={i} transform={`translate(${i * largura} 0) skewX(-7)`}>
          {Object.entries(POLIGONOS).map(([s, pts]) => (
            <polygon key={s} points={pts} className={SEG[ch]?.includes(s) ? 'seg--on' : 'seg--off'} />
          ))}
          {decimais > 0 && i === casas - 1 && <rect x={64} y={89} width={8} height={8} className={tudoAceso || valor != null ? 'seg--on' : 'seg--off'} />}
        </g>
      ))}
    </svg>
  )
}

type Modo = 'odo' | 'trip' | 'consumo' | 'reserva'
const modos: Modo[] = ['odo', 'trip', 'consumo', 'reserva']
const rotulos: Record<Modo, string> = { odo: 'ODO', trip: 'TRIP', consumo: 'KM/L', reserva: 'ATÉ RES' }

type Props = {
  autonomia: Autonomia
  /** Km total (null se não informado) */
  odometro: number | null
  kmTrip: number
  consumo: number
  /** Consumo medido pelos abastecimentos, quando existe */
  consumoReal: number | null
  manutencao: 'ok' | 'perto' | 'vencido'
  tripVelho: boolean
  nome?: string
}

const CHAVE_IGNICAO = 'autonomy:ignicao'

function saudacao(h: number) {
  return h < 5 ? 'BOA MADRUGADA' : h < 12 ? 'BOM DIA' : h < 18 ? 'BOA TARDE' : 'BOA NOITE'
}

export function PainelDigital({ autonomia: a, odometro, kmTrip, consumo, consumoReal, manutencao, tripVelho, nome }: Props) {
  const [agora, setAgora] = useState(() => new Date())
  const [modo, setModo] = useState<Modo>(odometro != null ? 'odo' : 'trip')
  // Animação de ignição: tudo aceso, barra enche e desce até o nível real. Uma vez por sessão.
  const [fase, setFase] = useState<'teste' | 'varredura' | 'pronto'>(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'pronto'
      return sessionStorage.getItem(CHAVE_IGNICAO) ? 'pronto' : 'teste'
    } catch {
      return 'pronto'
    }
  })

  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), 15_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (fase === 'pronto') return
    try {
      sessionStorage.setItem(CHAVE_IGNICAO, '1')
    } catch {
      /* sem armazenamento */
    }
    const t1 = setTimeout(() => setFase('varredura'), 1300)
    const t2 = setTimeout(() => setFase('pronto'), 2400)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const teste = fase === 'teste'
  const BLOCOS = 8
  const acesos = teste || fase === 'varredura' ? BLOCOS : Math.ceil((a.percentual / 100) * BLOCOS - 0.01)
  const blocosReserva = Math.max(1, Math.round((a.percentualReserva / 100) * BLOCOS))
  const naReserva = a.situacao === 'reserva' || a.situacao === 'vazio'
  const eco = consumoReal != null && consumoReal >= consumo
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  const primeiroNome = (nome ?? '').trim().split(/\s+/)[0]?.toUpperCase() ?? ''

  const valorModo: Record<Modo, { v: number | null; casas: number; dec: number; un: string }> = {
    odo: { v: odometro, casas: 6, dec: 0, un: 'km' },
    trip: { v: kmTrip, casas: 4, dec: 1, un: 'km' },
    consumo: { v: consumoReal ?? consumo, casas: 2, dec: 1, un: consumoReal != null ? 'real' : 'cad.' },
    reserva: { v: a.kmAteReserva, casas: 4, dec: 0, un: 'km' },
  }
  const m = valorModo[modo]

  return (
    <div className={`lcd lcd--${a.situacao} ${teste ? 'lcd--teste' : ''} ${fase === 'varredura' ? 'lcd--varredura' : ''}`}>
      <div className="lcd__vidro">
        <div className="lcd__topo">
          <span className="lcd__hora">
            {teste ? '88:88' : hora}
          </span>
          <span className="lcd__luzes" aria-label="Luzes do painel">
            <Luz acesa={teste || naReserva} cor="ambar" titulo="Reserva" piscando={naReserva && !teste}>
              <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3" />
            </Luz>
            <Luz acesa={teste || manutencao !== 'ok'} cor={manutencao === 'vencido' ? 'vermelha' : 'ambar'} titulo="Manutenção">
              <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z" />
            </Luz>
            <Luz acesa={teste || tripVelho} cor="ambar" titulo="Trip desatualizado">
              <path d="M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
            </Luz>
            <Luz acesa={teste || eco} cor="verde" titulo="Econômico: consumo real acima do cadastrado">
              <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7" />
            </Luz>
          </span>
        </div>

        <div className="lcd__meio">
          <div className="lcd__combustivel" aria-label={`Combustível ${Math.round(a.percentual)}%`}>
            <span className="lcd__f">F</span>
            <div className="lcd__blocos">
              {Array.from({ length: BLOCOS }, (_, i) => {
                const n = BLOCOS - i
                return <span key={i} className={`${n <= acesos ? 'on' : ''} ${n <= blocosReserva ? 'res' : ''}`} style={{ transitionDelay: `${(fase === 'pronto' ? i : BLOCOS - i) * 45}ms` }} />
              })}
            </div>
            <span className="lcd__f">E</span>
            <svg viewBox="0 0 24 24" className="lcd__bomba" aria-hidden="true">
              <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3" />
            </svg>
          </div>

          <div className="lcd__principal">
            <span className="lcd__rotulo">{teste ? `${saudacao(agora.getHours())}${primeiroNome ? `, ${primeiroNome}` : ''}` : naReserva ? 'NA RESERVA' : 'AUTONOMIA'}</span>
            <Segmentos valor={a.kmRestantes} casas={4} tudoAceso={teste} className="seg--grande" />
            <span className="lcd__unidade">km</span>
          </div>
        </div>

        <button type="button" className="lcd__rodape" onClick={() => setModo((x) => modos[(modos.indexOf(x) + 1) % modos.length])} title="Trocar a informação (como o botão MODE)">
          <span className="lcd__modo">{rotulos[modo]}</span>
          <Segmentos valor={m.v} casas={m.casas} decimais={m.dec} tudoAceso={teste} className="seg--pequeno" />
          <span className="lcd__unidade">{m.un}</span>
          <span className="lcd__mode">MODE ▸</span>
        </button>
      </div>
    </div>
  )
}

function Luz({ acesa, cor, titulo, piscando, children }: { acesa: boolean; cor: 'ambar' | 'vermelha' | 'verde'; titulo: string; piscando?: boolean; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={`luz luz--${cor} ${acesa ? 'luz--acesa' : ''} ${piscando ? 'luz--pisca' : ''}`} role="img" aria-label={`${titulo}${acesa ? ' (acesa)' : ''}`}>
      <title>{titulo}</title>
      {children}
    </svg>
  )
}
