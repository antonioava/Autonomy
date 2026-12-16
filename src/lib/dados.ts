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
  runTransaction,
  serverTimestamp,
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
    ciclo: num(d.ciclo),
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
    ciclo: 0,
    tripEm: serverTimestamp(),
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

/*
  Uso em mais de um aparelho (celular + computador, por exemplo).

  Cada veículo tem um contador `ciclo`, que sobe a cada abastecimento. A tela guarda o ciclo
  que o usuário estava vendo quando começou a digitar. Na hora de salvar, uma transação lê o
  veículo direto do servidor e:
  - recalcula tudo a partir do dado atual (nunca do que estava em memória no aparelho);
  - recusa o km ou o abastecimento se, nesse meio tempo, outro aparelho já registrou um
    abastecimento (o trip foi zerado e o número digitado é de antes);
  - recusa se o veículo foi excluído em outro aparelho.
  A transação é refeita sozinha pelo Firestore se dois aparelhos salvarem no mesmo instante.
*/

/** Erro com mensagem pronta para mostrar ao usuário */
export class Conflito extends Error {}

const MSG_EXCLUIDO = 'Esse veículo foi excluído em outro aparelho.'
const MSG_ABASTECEU =
  'Um abastecimento foi registrado em outro aparelho e o trip foi zerado. Confira o painel e o histórico antes de continuar.'

/** Mensagem para mostrar quando salvar falha */
export function mensagemDeErro(e: unknown, padrao: string): string {
  if (e instanceof Conflito) return e.message
  const codigo = (e as { code?: string } | null)?.code
  if (codigo === 'unavailable' || codigo === 'failed-precondition') {
    return 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
  }
  return padrao
}

export async function editarVeiculo(uid: string, vid: string, dados: DadosVeiculo) {
  const ref = doc(veiculosRef(uid), vid)
  await runTransaction(db!, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Conflito(MSG_EXCLUIDO)
    // Se o tanque diminuiu, não pode sobrar mais combustível do que cabe nele
    const litrosBase = Math.min(dados.tanque, num(snap.data().litrosBase))
    tx.update(ref, { ...dados, litrosBase, atualizadoEm: serverTimestamp() })
  })
}

export async function excluirVeiculo(uid: string, vid: string) {
  await deleteDoc(doc(veiculosRef(uid), vid))
}

/** `ciclo` é o do veículo que o usuário via quando digitou o km */
export async function atualizarKm(uid: string, vid: string, kmTrip: number, ciclo: number) {
  const ref = doc(veiculosRef(uid), vid)
  await runTransaction(db!, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Conflito(MSG_EXCLUIDO)
    if (num(snap.data().ciclo) !== ciclo) throw new Conflito(MSG_ABASTECEU)
    tx.update(ref, { kmTrip: Math.max(0, kmTrip), tripEm: serverTimestamp(), atualizadoEm: serverTimestamp() })
  })
}

/**
 * `kmTrip` é o que o trip marcava na hora de abastecer, antes de zerar.
 * `ciclo` é o do veículo quando a tela de abastecer foi aberta.
 */
export async function registrarAbastecimento(
  uid: string,
  vid: string,
  ciclo: number,
  { kmTrip, ...dados }: { kmTrip: number; litros: number; valor: number | null; preco: number | null; tanqueCheio: boolean },
) {
  const ref = doc(veiculosRef(uid), vid)
  const novo = doc(abastecimentosRef(uid, vid))
  return runTransaction(db!, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Conflito(MSG_EXCLUIDO)
    const atual = paraVeiculo(vid, snap.data())
    const cicloAtual = atual.ciclo ?? 0
    if (cicloAtual !== ciclo) throw new Conflito(MSG_ABASTECEU)
    if (kmTrip + 0.5 < atual.kmTrip) {
      throw new Conflito(
        `O trip foi atualizado em outro aparelho para ${atual.kmTrip.toLocaleString('pt-BR')} km. ` +
          'Confira o número no painel do carro e digite de novo.',
      )
    }
    const { litrosAntes, litrosDepois } = aplicarAbastecimento({ ...atual, kmTrip }, dados.litros, dados.tanqueCheio)
    tx.set(novo, { ...dados, data: serverTimestamp(), kmRodados: kmTrip, litrosAntes, litrosDepois })
    tx.update(ref, {
      litrosBase: litrosDepois,
      kmTrip: 0,
      ciclo: cicloAtual + 1,
      tripEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    })
    return litrosDepois
  })
}
