import { Icone } from '../components/Icone'
import { consumoReal, type Abastecimento, type Veiculo } from '../lib/calculo'

const moeda = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

export function Historico({ veiculo, lista }: { veiculo: Veiculo; lista: Abastecimento[] }) {
  const real = consumoReal(lista)
  const totalGasto = lista.reduce((s, a) => s + (a.valor ?? (a.preco ? a.preco * a.litros : 0)), 0)
  const totalLitros = lista.reduce((s, a) => s + a.litros, 0)

  return (
    <div className="historico">
      <div>
        <p className="sobretitulo">{veiculo.nome}</p>
        <h1 className="titulo">Histórico</h1>
      </div>

      <section className="estatisticas estatisticas--3">
        <article className="estatistica">
          <span className="estatistica__rotulo">Abastecimentos</span>
          <strong className="estatistica__valor">{lista.length}</strong>
        </article>
        <article className="estatistica">
          <span className="estatistica__rotulo">Gasto total</span>
          <strong className="estatistica__valor">{moeda(totalGasto)}</strong>
          <span className="estatistica__nota">{totalLitros.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L</span>
        </article>
        <article className="estatistica">
          <span className="estatistica__rotulo">Consumo real</span>
          <strong className="estatistica__valor">
            {real ? <>{real.toLocaleString('pt-BR')} <small>km/l</small></> : '—'}
          </strong>
          <span className="estatistica__nota">
            {real ? `Cadastrado: ${veiculo.consumo.toLocaleString('pt-BR')} km/l` : 'Complete o tanque 2 vezes para medir'}
          </span>
        </article>
      </section>

      {lista.length === 0 ? (
        <div className="cartao vazio">
          <Icone nome="bomba" tamanho={32} />
          <p>Nenhum abastecimento ainda.</p>
        </div>
      ) : (
        <ul className="cartao lista">
          {lista.map((a) => (
            <li key={a.id} className="lista__item">
              <span className="lista__icone"><Icone nome="bomba" /></span>
              <div className="lista__corpo">
                <strong>
                  {a.litros.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L
                  {a.tanqueCheio && <span className="etiqueta">Tanque cheio</span>}
                </strong>
                <span className="texto-suave">
                  {dataCurta(a.data)} · {a.kmRodados.toLocaleString('pt-BR')} km rodados antes
                </span>
              </div>
              <div className="lista__valor">
                {a.valor != null ? moeda(a.valor) : a.preco ? moeda(a.preco * a.litros) : ''}
                {a.preco != null && <span className="texto-suave">{moeda(a.preco)}/L</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
