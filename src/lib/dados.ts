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
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { db } from '../firebase'
import { aplicarAbastecimento, type Abastecimento, type Veiculo } from './calculo'

const veiculosRef = (uid: string) => collection(db!, 'usuarios', uid, 'veiculos')
const abastecimentosRef = (uid: string, vid: string) =>
  collection(db!, 'usuarios', uid, 'veiculos', vid, 'abastecimentos')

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

export type DadosVeiculo = Pick<Veiculo, 'nome' | 'tanque' | 'reserva' | 'consumo'>

export async function criarVeiculo(uid: string, dados: DadosVeiculo, litrosAgora: number) {
  const ref = await addDoc(veiculosRef(uid), {
    ...dados,
    litrosBase: Math.min(dados.tanque, Math.max(0, litrosAgora)),
    kmTrip: 0,
    tripEm: serverTimestamp(),
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function editarVeiculo(uid: string, vid: string, dados: DadosVeiculo) {
  await updateDoc(doc(veiculosRef(uid), vid), { ...dados, atualizadoEm: serverTimestamp() })
}

export async function excluirVeiculo(uid: string, vid: string) {
  await deleteDoc(doc(veiculosRef(uid), vid))
}

export async function atualizarKm(uid: string, vid: string, kmTrip: number) {
  await updateDoc(doc(veiculosRef(uid), vid), {
    kmTrip: Math.max(0, kmTrip),
    tripEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
}

/** `kmTrip` é o que o trip marcava na hora de abastecer, antes de zerar */
export async function registrarAbastecimento(
  uid: string,
  veiculo: Veiculo,
  { kmTrip, ...dados }: { kmTrip: number; litros: number; valor: number | null; preco: number | null; tanqueCheio: boolean },
) {
  const v = { ...veiculo, kmTrip }
  const { litrosAntes, litrosDepois } = aplicarAbastecimento(v, dados.litros, dados.tanqueCheio)
  const lote = writeBatch(db!)
  lote.set(doc(abastecimentosRef(uid, v.id)), {
    ...dados,
    data: serverTimestamp(),
    kmRodados: v.kmTrip,
    litrosAntes,
    litrosDepois,
  })
  lote.update(doc(veiculosRef(uid), v.id), {
    litrosBase: litrosDepois,
    kmTrip: 0,
    tripEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  await lote.commit()
  return litrosDepois
}
