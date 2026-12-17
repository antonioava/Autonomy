import type { Veiculo } from './calculo'

export type TipoVeiculo = 'moto' | 'carro'

/** Partes do veículo que aparecem no holograma */
export type Peca = 'motor' | 'pneus' | 'corrente' | 'freios' | 'bateria' | 'suspensao'

export type Intervalo = { km: number | null; dias: number | null }

export type ItemManutencao = {
  id: string
  nome: string
  /** Texto do botão de ação rápida, quando faz sentido (ex.: "Calibrei") */
  feito?: string
  peca: Peca
  padrao: Intervalo
}

export type Servico = {
  id: string
  /** id de um ItemManutencao ou 'outro' */
  item: string
  /** Descrição livre (usada quando item é 'outro') */
  descricao: string
  data: number
  km: number | null
  valor: number | null
  oficina: string
  obs: string
}

export type Documentos = { ipva: number | null; licenciamento: number | null; seguro: number | null }

export const nomesPecas: Record<Peca, string> = {
  motor: 'Motor',
  pneus: 'Pneus',
  corrente: 'Transmissão',
  freios: 'Freios',
  bateria: 'Elétrica',
  suspensao: 'Suspensão',
}

const MES = 30

export const itensMoto: ItemManutencao[] = [
  { id: 'oleo', nome: 'Troca de óleo', peca: 'motor', padrao: { km: 1500, dias: 6 * MES } },
  { id: 'filtroAr', nome: 'Filtro de ar', peca: 'motor', padrao: { km: 6000, dias: 12 * MES } },
  { id: 'vela', nome: 'Vela', peca: 'motor', padrao: { km: 10000, dias: null } },
  { id: 'revisao', nome: 'Revisão geral', peca: 'motor', padrao: { km: 6000, dias: 12 * MES } },
  { id: 'lubrificacao', nome: 'Lubrificar corrente', feito: 'Lubrifiquei', peca: 'corrente', padrao: { km: 500, dias: 15 } },
  { id: 'relacao', nome: 'Kit relação', peca: 'corrente', padrao: { km: 20000, dias: null } },
  { id: 'calibragem', nome: 'Calibrar pneus', feito: 'Calibrei', peca: 'pneus', padrao: { km: null, dias: 15 } },
  { id: 'pneus', nome: 'Troca de pneus', peca: 'pneus', padrao: { km: 15000, dias: null } },
  { id: 'pastilhas', nome: 'Pastilhas de freio', peca: 'freios', padrao: { km: 8000, dias: null } },
  { id: 'fluido', nome: 'Fluido de freio', peca: 'freios', padrao: { km: null, dias: 24 * MES } },
  { id: 'bateria', nome: 'Bateria', peca: 'bateria', padrao: { km: null, dias: 24 * MES } },
  { id: 'bengala', nome: 'Óleo da bengala', peca: 'suspensao', padrao: { km: 20000, dias: 24 * MES } },
]

export const itensCarro: ItemManutencao[] = [
  { id: 'oleo', nome: 'Troca de óleo', peca: 'motor', padrao: { km: 10000, dias: 12 * MES } },
  { id: 'filtroAr', nome: 'Filtro de ar', peca: 'motor', padrao: { km: 10000, dias: 12 * MES } },
  { id: 'vela', nome: 'Velas', peca: 'motor', padrao: { km: 30000, dias: null } },
  { id: 'revisao', nome: 'Revisão geral', peca: 'motor', padrao: { km: 10000, dias: 12 * MES } },
  { id: 'correia', nome: 'Correia dentada', peca: 'corrente', padrao: { km: 60000, dias: 48 * MES } },
  { id: 'calibragem', nome: 'Calibrar pneus', feito: 'Calibrei', peca: 'pneus', padrao: { km: null, dias: 15 } },
  { id: 'alinhamento', nome: 'Alinhamento e balanceamento', peca: 'pneus', padrao: { km: 10000, dias: null } },
  { id: 'pneus', nome: 'Troca de pneus', peca: 'pneus', padrao: { km: 40000, dias: null } },
  { id: 'pastilhas', nome: 'Pastilhas de freio', peca: 'freios', padrao: { km: 30000, dias: null } },
  { id: 'fluido', nome: 'Fluido de freio', peca: 'freios', padrao: { km: null, dias: 24 * MES } },
  { id: 'bateria', nome: 'Bateria', peca: 'bateria', padrao: { km: null, dias: 24 * MES } },
  { id: 'amortecedores', nome: 'Amortecedores', peca: 'suspensao', padrao: { km: 50000, dias: null } },
]

export const pecasMoto: Peca[] = ['motor', 'pneus', 'corrente', 'freios', 'bateria', 'suspensao']
export const pecasCarro: Peca[] = ['motor', 'pneus', 'corrente', 'freios', 'bateria', 'suspensao']

export function tipoDe(v: Pick<Veiculo, 'tipo' | 'tanque'>): TipoVeiculo {
  if (v.tipo === 'moto' || v.tipo === 'carro') return v.tipo
  // Veículos cadastrados antes do campo existir: tanque pequeno costuma ser moto
  return v.tanque > 0 && v.tanque <= 25 ? 'moto' : 'carro'
}

export function itensDo(v: Pick<Veiculo, 'tipo' | 'tanque'>) {
  return tipoDe(v) === 'moto' ? itensMoto : itensCarro
}

export function intervaloDe(item: ItemManutencao, v: Pick<Veiculo, 'intervalos'>): Intervalo {
  return v.intervalos?.[item.id] ?? item.padrao
}

/** Km total do painel agora (null se o hodômetro ainda não foi informado) */
export function hodometroAtual(v: Pick<Veiculo, 'odometro' | 'kmTrip'>): number | null {
  if (v.odometro == null) return null
  return Math.round(v.odometro + v.kmTrip)
}

export type Estado = 'ok' | 'perto' | 'vencido' | 'sem'

export const coresEstado: Record<Estado, string> = { ok: '#3dff9a', perto: '#ffc233', vencido: '#ff3b5c', sem: '#22e4ff' }

export type SituacaoItem = {
  item: ItemManutencao
  intervalo: Intervalo
  ultimo: Servico | null
  /** Km que faltam (negativo = passou) */
  kmFaltam: number | null
  diasFaltam: number | null
  /** Quanto do intervalo já foi usado (1 = venceu) */
  uso: number
  estado: Estado
}

const DIA = 24 * 60 * 60 * 1000

export function situacaoItem(
  item: ItemManutencao,
  v: Pick<Veiculo, 'intervalos' | 'odometro' | 'kmTrip'>,
  servicos: Servico[],
  agora = Date.now(),
): SituacaoItem {
  const intervalo = intervaloDe(item, v)
  const ultimo = servicos.filter((s) => s.item === item.id).sort((a, b) => b.data - a.data)[0] ?? null
  const km = hodometroAtual(v)
  let kmFaltam: number | null = null
  let diasFaltam: number | null = null
  let uso = 0

  if (ultimo) {
    if (intervalo.km && ultimo.km != null && km != null) {
      const rodado = Math.max(0, km - ultimo.km)
      kmFaltam = Math.round(intervalo.km - rodado)
      uso = Math.max(uso, rodado / intervalo.km)
    }
    if (intervalo.dias) {
      const passados = (agora - ultimo.data) / DIA
      diasFaltam = Math.ceil(intervalo.dias - passados)
      uso = Math.max(uso, passados / intervalo.dias)
    }
  }

  const estado: Estado = !ultimo ? 'sem' : uso >= 1 ? 'vencido' : uso >= 0.8 ? 'perto' : 'ok'
  return { item, intervalo, ultimo, kmFaltam, diasFaltam, uso, estado }
}

export function situacoes(v: Veiculo, servicos: Servico[], agora = Date.now()) {
  return itensDo(v).map((i) => situacaoItem(i, v, servicos, agora))
}

const peso: Record<Estado, number> = { vencido: 3, perto: 2, sem: 1, ok: 0 }

/** Ordena do mais urgente para o mais tranquilo */
export function porUrgencia(a: SituacaoItem, b: SituacaoItem) {
  return peso[b.estado] - peso[a.estado] || b.uso - a.uso
}

export function piorEstado(lista: { estado: Estado }[]): Estado {
  return lista.reduce<Estado>((pior, s) => (peso[s.estado] > peso[pior] ? s.estado : pior), lista.length ? 'ok' : 'sem')
}

export type SituacaoPeca = { peca: Peca; nome: string; itens: SituacaoItem[]; estado: Estado; ultimo: Servico | null }

export function situacaoPorPeca(v: Veiculo, servicos: Servico[], agora = Date.now()): SituacaoPeca[] {
  const lista = situacoes(v, servicos, agora)
  const pecas = tipoDe(v) === 'moto' ? pecasMoto : pecasCarro
  return pecas.map((peca) => {
    const itens = lista.filter((s) => s.item.peca === peca).sort(porUrgencia)
    const comRegistro = itens.filter((s) => s.estado !== 'sem')
    const ultimo = itens.map((s) => s.ultimo).filter((s): s is Servico => !!s).sort((a, b) => b.data - a.data)[0] ?? null
    return {
      peca,
      nome: peca === 'corrente' && tipoDe(v) === 'moto' ? 'Corrente' : nomesPecas[peca],
      itens,
      estado: comRegistro.length ? piorEstado(comRegistro) : 'sem',
      ultimo,
    }
  })
}

/** "faltam 150 km", "passou 3 dias", etc. */
export function textoPrazo(s: SituacaoItem): string {
  if (s.estado === 'sem') return 'Sem registro'
  const partes: string[] = []
  if (s.kmFaltam != null) {
    partes.push(s.kmFaltam >= 0 ? `${s.kmFaltam.toLocaleString('pt-BR')} km` : `passou ${(-s.kmFaltam).toLocaleString('pt-BR')} km`)
  }
  if (s.diasFaltam != null) {
    const d = s.diasFaltam
    const abs = Math.abs(d)
    const t = abs >= 60 ? `${Math.round(abs / 30)} meses` : abs === 1 ? '1 dia' : `${abs} dias`
    partes.push(d >= 0 ? t : `passou ${t}`)
  }
  if (!partes.length) return s.intervalo.km ? 'Informe o hodômetro' : 'Em dia'
  const faltando = partes.every((p) => !p.startsWith('passou'))
  return faltando ? `Faltam ${partes.join(' ou ')}` : partes.filter((p) => p.startsWith('passou')).join(' · ').replace(/^p/, 'P')
}

export function textoIntervalo(i: Intervalo): string {
  const partes: string[] = []
  if (i.km) partes.push(`${i.km.toLocaleString('pt-BR')} km`)
  if (i.dias) partes.push(i.dias >= 60 && i.dias % 30 === 0 ? `${i.dias / 30} meses` : `${i.dias} dias`)
  return partes.length ? `A cada ${partes.join(' ou ')}` : 'Sem lembrete'
}

export function nomeDoServico(s: Servico, itens: ItemManutencao[]) {
  return itens.find((i) => i.id === s.item)?.nome ?? (s.descricao || 'Serviço')
}

export type SituacaoDoc = { id: keyof Documentos; nome: string; vence: number | null; dias: number | null; estado: Estado }

const nomesDocs: Record<keyof Documentos, string> = { ipva: 'IPVA', licenciamento: 'Licenciamento', seguro: 'Seguro' }

export function situacaoDocumentos(docs: Documentos | undefined, agora = Date.now()): SituacaoDoc[] {
  return (Object.keys(nomesDocs) as (keyof Documentos)[]).map((id) => {
    const vence = docs?.[id] ?? null
    const dias = vence == null ? null : Math.ceil((vence - agora) / DIA)
    const estado: Estado = dias == null ? 'sem' : dias < 0 ? 'vencido' : dias <= 30 ? 'perto' : 'ok'
    return { id, nome: nomesDocs[id], vence, dias, estado }
  })
}
