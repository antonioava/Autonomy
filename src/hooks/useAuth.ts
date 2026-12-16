import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { auth } from '../firebase'

export function useAuth() {
  const [usuario, setUsuario] = useState<User | null>(null)
  const [carregando, setCarregando] = useState(Boolean(auth))
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (u) => {
      setUsuario(u)
      setCarregando(false)
    })
  }, [])

  async function entrarComGoogle() {
    if (!auth) return
    setErro(null)
    try {
      await signInWithPopup(auth, new GoogleAuthProvider())
    } catch (e) {
      const codigo = (e as { code?: string }).code
      if (codigo !== 'auth/popup-closed-by-user' && codigo !== 'auth/cancelled-popup-request') {
        setErro('Não foi possível entrar. Tente de novo.')
      }
    }
  }

  async function sair() {
    if (auth) await signOut(auth)
  }

  return { usuario, carregando, erro, entrarComGoogle, sair }
}
