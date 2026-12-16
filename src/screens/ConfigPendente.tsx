export function ConfigPendente() {
  return (
    <main className="centro">
      <h1>Falta configurar o Firebase</h1>
      <p className="sub">
        Copie o arquivo <code>.env.example</code> para <code>.env.local</code>, preencha com os dados do seu
        app web no Firebase e reinicie o servidor.
      </p>
    </main>
  )
}
