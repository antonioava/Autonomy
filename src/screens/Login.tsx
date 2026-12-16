type Props = {
  onEntrar: () => void
  erro: string | null
}

export function Login({ onEntrar, erro }: Props) {
  return (
    <main className="centro">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={96} height={96} className="logo" />
      <h1>Autonomy</h1>
      <p className="sub">Saiba quantos km seu veículo ainda roda até o tanque secar.</p>
      <button className="botao" onClick={onEntrar}>
        Entrar com Google
      </button>
      {erro && <p className="erro">{erro}</p>}
    </main>
  )
}
