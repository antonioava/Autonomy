export function ConfigPendente() {
  return (
    <main className="tela-central">
      <div className="cartao formulario--estreito">
        <h1 className="titulo">Falta configurar o Firebase</h1>
        <p className="texto-suave">
          Copie o arquivo <code>.env.example</code> para <code>.env.local</code>, preencha com os dados do seu app web
          no Firebase e reinicie o servidor.
        </p>
      </div>
    </main>
  )
}
