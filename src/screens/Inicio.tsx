import type { User } from 'firebase/auth'

type Props = {
  usuario: User
  onSair: () => void
}

export function Inicio({ usuario, onSair }: Props) {
  const primeiroNome = usuario.displayName?.split(' ')[0] ?? 'motorista'

  return (
    <>
      <header className="topo">
        <strong>Autonomy</strong>
        <button className="link" onClick={onSair}>
          Sair
        </button>
      </header>
      <main className="conteudo">
        <h2>Olá, {primeiroNome}!</h2>
        <section className="cartao">
          <h3>Seus veículos</h3>
          <p className="sub">O cadastro de veículos chega no próximo passo.</p>
        </section>
      </main>
    </>
  )
}
