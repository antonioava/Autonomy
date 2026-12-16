import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

/**
 * Aceita o bloco `firebaseConfig` copiado do console do Firebase inteiro
 * (variável VITE_FIREBASE_CONFIG) ou cada valor em uma variável separada.
 */
function lerConfigColada(texto: string | undefined): Record<string, string> {
  const resultado: Record<string, string> = {}
  if (!texto) return resultado
  for (const m of texto.matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g)) {
    resultado[m[1]] = m[2]
  }
  return resultado
}

const colada = lerConfigColada(import.meta.env.VITE_FIREBASE_CONFIG)

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  ...colada,
}

/** true quando as variáveis do Firebase foram preenchidas no .env.local */
export const firebaseConfigurado = Boolean(config.apiKey && config.projectId && config.appId)

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined

if (firebaseConfigurado) {
  app = initializeApp(config)
  auth = getAuth(app)
  db = getFirestore(app)
}

export { app, auth, db }
