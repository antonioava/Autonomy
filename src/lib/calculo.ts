export type Veiculo = {
  id: string
  nome: string
  /** Capacidade do tanque, em litros */
  tanque: number
  /** Litros que sobram quando acende a luz da reserva */
  reserva: number
  /** Consumo médio em km/l */
  consumo: number
  /** Litros no tanque quando o hodômetro parcial (trip) foi zerado */
  litrosBase: number
  /** Km marcados no trip desde o último abastecimento */
  kmTrip: number
  atualizadoEm?: number
  /** Quando o km do trip foi informado pela última vez (ms) */
  tripEm?: number
  /** Aumenta a cada gravação; usado para detectar edição em outro aparelho */
  versao?: number
  tipo?: 'moto' | 'carro'
  /** Modelo do catálogo usado no holograma (id de lib/catalogo) */
  modelo?: string
  /** Km do hodômetro total quando o trip foi zerado pela última vez (null = não informado) */
  odometro?: number | null
  /** Intervalos de manutenção personalizados, por item */
  intervalos?: Record<string, { km: number | null; dias: number | null }>
  /** Vencimento dos documentos (ms) */
  documentos?: { ipva: number | null; licenciamento: number | null; seguro: number | null }
}

const DIA = 24 * 60 * 60 * 1000

/** Dias desde a última vez que o km do trip foi informado (null se não se sabe) */
export function diasSemTrip(v: Pick<Veiculo, 'tripEm' | 'atualizadoEm'>, agora = Date.now()): number | null {
  const quando = v.tripEm || v.atualizadoEm
  if (!quando) return null
  return Math.max(0, Math.floor((agora - quando) / DIA))
}

export type Abastecimento = {
  id: string
  data: number
  litros: number
  valor: number | null
  preco: number | null
  tanqueCheio: boolean
  /** Km rodados desde o abastecimento anterior (trip antes de zerar) */
  kmRodados: number
  litrosAntes: number
  litrosDepois: number
}

export type Situacao = 'ok' | 'atencao' | 'reserva' | 'vazio'

export type Autonomia = {
  litrosRestantes: number
  kmRestantes: number
  /** Km até acender a reserva (0 se já entrou) */
  kmAteReserva: number
  /** Km que ainda dá para rodar só com a reserva */
  kmNaReserva: number
  percentual: number
  percentualReserva: number
  situacao: Situacao
}

const arred = (n: number, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas

export function litrosRestantes(v: Pick<Veiculo, 'litrosBase' | 'kmTrip' | 'consumo'>): number {
  if (v.consumo <= 0) return v.litrosBase
  return Math.max(0, v.litrosBase - v.kmTrip / v.consumo)
}

export function calcularAutonomia(v: Veiculo): Autonomia {
  const litros = litrosRestantes(v)
  const kmRestantes = litros * v.consumo
  const kmAteReserva = Math.max(0, (litros - v.reserva) * v.consumo)
  const kmNaReserva = Math.min(litros, v.reserva) * v.consumo
  const percentual = v.tanque > 0 ? Math.min(100, (litros / v.tanque) * 100) : 0
  const percentualReserva = v.tanque > 0 ? Math.min(100, (v.reserva / v.tanque) * 100) : 0

  let situacao: Situacao = 'ok'
  if (litros <= 0.05) situacao = 'vazio'
  else if (litros <= v.reserva) situacao = 'reserva'
  else if (litros <= v.reserva * 2) situacao = 'atencao'

  return {
    litrosRestantes: arred(litros),
    kmRestantes: Math.round(kmRestantes),
    kmAteReserva: Math.round(kmAteReserva),
    kmNaReserva: Math.round(kmNaReserva),
    percentual,
    percentualReserva,
    situacao,
  }
}

/** Litros abastecidos a partir do valor pago e do preço por litro */
export function litrosPorValor(valor: number, preco: number): number {
  if (preco <= 0) return 0
  return arred(valor / preco, 2)
}

/** Calcula como fica o tanque depois de um abastecimento */
export function aplicarAbastecimento(
  v: Veiculo,
  litros: number,
  tanqueCheio: boolean,
): { litrosAntes: number; litrosDepois: number } {
  const litrosAntes = arred(litrosRestantes(v), 2)
  const litrosDepois = tanqueCheio ? v.tanque : Math.min(v.tanque, arred(litrosAntes + litros, 2))
  return { litrosAntes, litrosDepois }
}

/**
 * Consumo real medido entre dois abastecimentos de tanque cheio:
 * km rodados divididos pelos litros que couberam no tanque.
 */
export function consumoReal(historico: Abastecimento[]): number | null {
  const ordenado = [...historico].sort((a, b) => a.data - b.data)
  const medicoes: number[] = []
  for (let i = 1; i < ordenado.length; i++) {
    const atual = ordenado[i]
    if (atual.tanqueCheio && ordenado[i - 1].tanqueCheio && atual.litros > 0 && atual.kmRodados > 0) {
      medicoes.push(atual.kmRodados / atual.litros)
    }
  }
  if (!medicoes.length) return null
  return arred(medicoes.reduce((s, n) => s + n, 0) / medicoes.length)
}
