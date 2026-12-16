import { firebaseConfigurado } from './firebase'
import { useAuth } from './hooks/useAuth'
import { ConfigPendente } from './screens/ConfigPendente'
import { Inicio } from './screens/Inicio'
import { Login } from './screens/Login'

export default function App() {
  const { usuario, carregando, erro, entrarComGoogle, sair } = useAuth()

  if (!firebaseConfigurado) return <ConfigPendente />
  if (carregando) return <main className="centro sub">Carregando…</main>
  if (!usuario) return <Login onEntrar={entrarComGoogle} erro={erro} />
  return <Inicio usuario={usuario} onSair={sair} />
}
