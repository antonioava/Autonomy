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
    versao: num(d.versao),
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

export async function criarVeiculo(uid: string, dados: DadosVeiculo, litrosAgora: number) {
  const ref = await addDoc(veiculosRef(uid), {
    ...dados,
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
  const historico = await getDocs(abastecimentosRef(uid, vid))
  for (let i = 0; i < historico.docs.length; i += 400) {
    const lote = writeBatch(db!)
    historico.docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref))
    await lote.commit()
  }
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
      kmTrip: 0,
      versao: (atual.versao ?? 0) + 1,
      tripEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    })
  })
  return litrosDepois
}
