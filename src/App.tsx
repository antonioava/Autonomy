import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { Estrutura, type Aba } from './components/Estrutura'
import { firebaseConfigurado } from './firebase'
import { useAuth } from './hooks/useAuth'
import { useAbastecimentos, useServicos, useVeiculos } from './lib/dados'
import { porUrgencia, situacoes } from './lib/manutencao'
import { Abastecer } from './screens/Abastecer'
import { ConfigPendente } from './screens/ConfigPendente'
import { Historico } from './screens/Historico'
import { Login } from './screens/Login'
import { Manutencao } from './screens/Manutencao'
import { Painel } from './screens/Painel'
import { Veiculos } from './screens/Veiculos'

export default function App() {
  const { usuario, carregando, erro, entrarComGoogle, sair } = useAuth()

  if (!firebaseConfigurado) return <ConfigPendente />
  if (carregando) return <Carregando />
  if (!usuario) return <Login onEntrar={entrarComGoogle} erro={erro} />
  return <AreaLogada usuario={usuario} onSair={sair} />
}

function Carregando() {
  return (
    <main className="tela-central">
      <span className="girando" aria-label="Carregando" />
    </main>
  )
}

const CHAVE_VEICULO = 'autonomy:veiculo'

function lerSalvo() {
  try {
    return localStorage.getItem(CHAVE_VEICULO) ?? undefined
  } catch {
    return undefined
  }
}

function AreaLogada({ usuario, onSair }: { usuario: User; onSair: () => void }) {
  const uid = usuario.uid
  const { veiculos, carregando, erro } = useVeiculos(uid)
  const [aba, setAba] = useState<Aba>('painel')
  const [selecionado, setSelecionado] = useState<string | undefined>(lerSalvo)

  const veiculo = veiculos.find((v) => v.id === selecionado) ?? veiculos[0]
  const historico = useAbastecimentos(uid, veiculo?.id)
  const servicos = useServicos(uid, veiculo?.id)
  const avisos = veiculo ? situacoes(veiculo, servicos).filter((s) => s.estado === 'vencido' || s.estado === 'perto').sort(porUrgencia) : []

  useEffect(() => {
    if (!veiculo) return
    try {
      localStorage.setItem(CHAVE_VEICULO, veiculo.id)
    } catch {
      /* sem armazenamento local */
    }
  }, [veiculo])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [aba])

  function selecionar(id: string) {
    setSelecionado(id)
    setAba('painel')
  }

  if (carregando) return <Carregando />

  const semVeiculo = veiculos.length === 0

  return (
    <Estrutura
      usuario={usuario}
      aba={aba}
      onAba={setAba}
      veiculos={veiculos}
      selecionado={veiculo?.id}
      onSelecionar={selecionar}
      onSair={onSair}
      semNavegacao={semVeiculo}
      alertas={avisos.length}
    >
      {erro && <p className="erro">{erro}</p>}
      {semVeiculo || !veiculo ? (
        <Veiculos uid={uid} veiculos={veiculos} onSelecionar={selecionar} primeiro />
      ) : aba === 'painel' ? (
        <Painel key={veiculo.id} uid={uid} veiculo={veiculo} historico={historico} onAbastecer={() => setAba('abastecer')} onHistorico={() => setAba('historico')} avisos={avisos} onManutencao={() => setAba('manutencao')} nomeUsuario={usuario.displayName ?? undefined} />
      ) : aba === 'abastecer' ? (
        <Abastecer key={veiculo.id} uid={uid} veiculo={veiculo} onConcluir={() => setAba('painel')} />
      ) : aba === 'manutencao' ? (
        <Manutencao key={veiculo.id} uid={uid} veiculo={veiculo} servicos={servicos} abastecimentos={historico} />
      ) : aba === 'historico' ? (
        <Historico veiculo={veiculo} lista={historico} />
      ) : (
        <Veiculos uid={uid} veiculos={veiculos} selecionado={veiculo.id} onSelecionar={selecionar} />
      )}
    </Estrutura>
  )
}
