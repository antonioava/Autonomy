import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  getDocs,
  runTransaction,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Transaction,
  updateDoc,
  setDoc,
} from 'firebase/firestore'
import { db } from '../firebase'
import { aplicarAbastecimento, type Abastecimento, type Veiculo } from './calculo'
import type { Documentos, Intervalo, Servico } from './manutencao'
import type { FotoSalva } from './foto'

const veiculosRef = (uid: string) => collection(db!, 'usuarios', uid, 'veiculos')
const abastecimentosRef = (uid: string, vid: string) =>
  collection(db!, 'usuarios', uid, 'veiculos', vid, 'abastecimentos')
const servicosRef = (uid: string, vid: string) => collection(db!, 'usuarios', uid, 'veiculos', vid, 'servicos')
const fotoRef = (uid: string, vid: string) => doc(db!, 'usuarios', uid, 'veiculos', vid, 'extras', 'foto')
const numOuNulo = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

const num = (v: unknown, padrao = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao)
const ms = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis(): number }).toMillis() : num(v))

function paraVeiculo(id: string, d: DocumentData): Veiculo {
  return {
    id,
    nome: String(d.nome ?? 'Veículo'),
    tanque: num(d.tanque),
    reserva: num(d.reserva),
    consumo: num(d.consumo),
    litrosBase: num(d.litrosBase),
    kmTrip: num(d.kmTrip),
    atualizadoEm: ms(d.atualizadoEm),
    tripEm: ms(d.tripEm),
    versao: num(d.versao),
    tipo: d.tipo === 'moto' || d.tipo === 'carro' ? d.tipo : undefined,
    odometro: numOuNulo(d.odometro),
    intervalos: lerIntervalos(d.intervalos),
    documentos: {
      ipva: numOuNulo(d.documentos?.ipva),
      licenciamento: numOuNulo(d.documentos?.licenciamento),
      seguro: numOuNulo(d.documentos?.seguro),
    },
  }
}

function lerIntervalos(d: unknown): Record<string, Intervalo> | undefined {
  if (!d || typeof d !== 'object') return undefined
  const r: Record<string, Intervalo> = {}
  for (const [k, v] of Object.entries(d as Record<string, { km?: unknown; dias?: unknown }>)) {
    r[k] = { km: numOuNulo(v?.km), dias: numOuNulo(v?.dias) }
  }
  return r
}

function paraServico(id: string, d: DocumentData): Servico {
  return {
    id,
    item: String(d.item ?? 'outro'),
    descricao: String(d.descricao ?? ''),
    data: ms(d.data) || Date.now(),
    km: numOuNulo(d.km),
    valor: numOuNulo(d.valor),
    oficina: String(d.oficina ?? ''),
    obs: String(d.obs ?? ''),
  }
}

function paraAbastecimento(id: string, d: DocumentData): Abastecimento {
  return {
    id,
    data: ms(d.data) || Date.now(),
    litros: num(d.litros),
    valor: typeof d.valor === 'number' ? d.valor : null,
    preco: typeof d.preco === 'number' ? d.preco : null,
    tanqueCheio: Boolean(d.tanqueCheio),
    kmRodados: num(d.kmRodados),
    litrosAntes: num(d.litrosAntes),
    litrosDepois: num(d.litrosDepois),
  }
}

export function useVeiculos(uid: string) {
  const [veiculos, setVeiculos] = useState<Veiculo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    return onSnapshot(
      query(veiculosRef(uid), orderBy('criadoEm', 'asc')),
      (snap) => {
        setVeiculos(snap.docs.map((d) => paraVeiculo(d.id, d.data())))
        setCarregando(false)
      },
      () => {
        setErro('Não foi possível carregar seus veículos.')
        setCarregando(false)
      },
    )
  }, [uid])

  return { veiculos, carregando, erro }
}

export function useAbastecimentos(uid: string, vid: string | undefined) {
  const [estado, setEstado] = useState<{ vid?: string; lista: Abastecimento[] }>({ lista: [] })
  useEffect(() => {
    if (!vid) return
    return onSnapshot(query(abastecimentosRef(uid, vid), orderBy('data', 'desc'), limit(100)), (snap) =>
      setEstado({ vid, lista: snap.docs.map((d) => paraAbastecimento(d.id, d.data())) }),
    )
  }, [uid, vid])
  return estado.vid === vid ? estado.lista : []
}

export function useServicos(uid: string, vid: string | undefined) {
  const [estado, setEstado] = useState<{ vid?: string; lista: Servico[] }>({ lista: [] })
  useEffect(() => {
    if (!vid) return
    return onSnapshot(query(servicosRef(uid, vid), orderBy('data', 'desc'), limit(300)), (snap) =>
      setEstado({ vid, lista: snap.docs.map((d) => paraServico(d.id, d.data())) }),
    )
  }, [uid, vid])
  return estado.vid === vid ? estado.lista : []
}

export type DadosVeiculo = Pick<Veiculo, 'nome' | 'tanque' | 'reserva' | 'consumo'> & { tipo: 'moto' | 'carro' }

/**
 * O veículo mudou em outro aparelho (ou aba) depois que esta tela carregou.
 * As gravações abaixo usam transação e conferem a `versao` do documento,
 * para um aparelho não sobrescrever o que o outro acabou de salvar.
 */
export class ConflitoError extends Error {
  constructor(mensagem = 'Os dados deste veículo mudaram em outro aparelho. Confira os números atualizados e tente de novo.') {
    super(mensagem)
    this.name = 'ConflitoError'
  }
}

/** Mensagem amigável para mostrar quando uma gravação falha */
export function mensagemDeErro(e: unknown, padrao = 'Não foi possível salvar. Verifique a internet e tente de novo.') {
  return e instanceof ConflitoError ? e.message : padrao
}

async function comVeiculoAtual(
  uid: string,
  v: Pick<Veiculo, 'id' | 'versao'>,
  gravar: (t: Transaction, atual: Veiculo, ref: DocumentReference) => void,
) {
  const ref = doc(veiculosRef(uid), v.id)
  await runTransaction(db!, async (t) => {
    const snap = await t.get(ref)
    if (!snap.exists()) throw new ConflitoError('Este veículo foi excluído em outro aparelho.')
    const atual = paraVeiculo(snap.id, snap.data())
    if (atual.versao !== v.versao) throw new ConflitoError()
    gravar(t, atual, ref)
  })
}

export async function criarVeiculo(uid: string, dados: DadosVeiculo, litrosAgora: number, odometro: number | null) {
  const ref = await addDoc(veiculosRef(uid), {
    ...dados,
    odometro,
    litrosBase: Math.min(dados.tanque, Math.max(0, litrosAgora)),
    kmTrip: 0,
    versao: 1,
    tripEm: serverTimestamp(),
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function editarVeiculo(uid: string, v: Veiculo, dados: DadosVeiculo) {
  await comVeiculoAtual(uid, v, (t, atual, ref) => {
    t.update(ref, {
      ...dados,
      // Se o tanque diminuiu, o que está nele não pode passar da nova capacidade
      litrosBase: Math.min(dados.tanque, atual.litrosBase),
      versao: (atual.versao ?? 0) + 1,
      atualizadoEm: serverTimestamp(),
    })
  })
}

/** Exclui o veículo e o histórico dele (o Firestore não apaga subcoleções sozinho) */
export async function excluirVeiculo(uid: string, vid: string) {
  for (const ref of [abastecimentosRef(uid, vid), servicosRef(uid, vid)]) {
    const historico = await getDocs(ref)
    for (let i = 0; i < historico.docs.length; i += 400) {
      const lote = writeBatch(db!)
      historico.docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref))
      await lote.commit()
    }
  }
  await deleteDoc(fotoRef(uid, vid))
  await deleteDoc(doc(veiculosRef(uid), vid))
}

export async function atualizarKm(uid: string, v: Veiculo, kmTrip: number) {
  await comVeiculoAtual(uid, v, (t, atual, ref) => {
    t.update(ref, {
      kmTrip: Math.max(0, kmTrip),
      versao: (atual.versao ?? 0) + 1,
      tripEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    })
  })
}

/** `v.kmTrip` deve ser o que o trip marcava na hora de abastecer, antes de zerar */
export async function registrarAbastecimento(
  uid: string,
  v: Veiculo,
  dados: { litros: number; valor: number | null; preco: number | null; tanqueCheio: boolean },
) {
  let litrosDepois = 0
  await comVeiculoAtual(uid, v, (t, atual, ref) => {
    if (v.kmTrip < atual.kmTrip) throw new ConflitoError()
    // Calcula com o que está salvo no servidor, só trocando o km do trip
    const conta = aplicarAbastecimento({ ...atual, kmTrip: v.kmTrip }, dados.litros, dados.tanqueCheio)
    litrosDepois = conta.litrosDepois
    t.set(doc(abastecimentosRef(uid, v.id)), {
      ...dados,
      data: serverTimestamp(),
      kmRodados: v.kmTrip,
      litrosAntes: conta.litrosAntes,
      litrosDepois,
    })
    t.update(ref, {
      litrosBase: litrosDepois,
      // O hodômetro total anda o que o trip marcou antes de zerar
      odometro: atual.odometro != null ? atual.odometro + v.kmTrip : null,
      kmTrip: 0,
      versao: (atual.versao ?? 0) + 1,
      tripEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    })
  })
  return litrosDepois
}

/** Guarda o km total do painel. Como o trip continua contando, guarda o valor da hora em que o trip foi zerado. */
export async function definirHodometro(uid: string, v: Veiculo, kmTotal: number) {
  await comVeiculoAtual(uid, v, (t, atual, ref) => {
    t.update(ref, {
      odometro: Math.max(0, kmTotal - atual.kmTrip),
      versao: (atual.versao ?? 0) + 1,
      atualizadoEm: serverTimestamp(),
    })
  })
}

/** Intervalos e documentos não mexem no cálculo do tanque, então não precisam da checagem de versão */
export async function salvarAjustesManutencao(
  uid: string,
  vid: string,
  ajustes: { intervalos: Record<string, Intervalo>; documentos: Documentos },
) {
  await updateDoc(doc(veiculosRef(uid), vid), { ...ajustes, atualizadoEm: serverTimestamp() })
}

export type DadosServico = Omit<Servico, 'id'>

export async function registrarServico(uid: string, vid: string, dados: DadosServico) {
  await addDoc(servicosRef(uid, vid), { ...dados, criadoEm: serverTimestamp() })
}

export async function excluirServico(uid: string, vid: string, sid: string) {
  await deleteDoc(doc(servicosRef(uid, vid), sid))
}

/** Foto do veículo (fica num documento à parte para não pesar a lista de veículos) */
export function useFoto(uid: string, vid: string | undefined) {
  const [estado, setEstado] = useState<{ vid?: string; foto: FotoSalva | null; carregou: boolean }>({ foto: null, carregou: false })
  useEffect(() => {
    if (!vid) return
    return onSnapshot(
      fotoRef(uid, vid),
      (snap) => {
        const d = snap.data()
        setEstado({
          vid,
          carregou: true,
          foto: d && typeof d.dados === 'string' ? { dados: d.dados, frente: d.frente === 'esq' ? 'esq' : 'dir' } : null,
        })
      },
      () => setEstado({ vid, foto: null, carregou: true }),
    )
  }, [uid, vid])
  return estado.vid === vid ? estado : { foto: null, carregou: false }
}

export async function salvarFoto(uid: string, vid: string, foto: FotoSalva) {
  await setDoc(fotoRef(uid, vid), { ...foto, atualizadoEm: serverTimestamp() })
}

export async function removerFoto(uid: string, vid: string) {
  await deleteDoc(fotoRef(uid, vid))
}
