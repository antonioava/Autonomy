import { useState, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { lerDecimal } from '../lib/numero'
import { Icone } from '../components/Icone'
import { Medidor } from '../components/Medidor'
import { calcularAutonomia, diasSemTrip, type Abastecimento, type Veiculo } from '../lib/calculo'
import { atualizarKm, mensagemDeErro } from '../lib/dados'
import { textoPrazo, type SituacaoItem } from '../lib/manutencao'

type Props = {
  uid: string
  veiculo: Veiculo
  historico: Abastecimento[]
  onAbastecer: () => void
  onHistorico: () => void
  /** Itens de manutenção vencidos ou chegando, do mais urgente ao menos */
  avisos?: SituacaoItem[]
  onManutencao?: () => void
}

const mensagens = {
  ok: { titulo: 'Tanque tranquilo', texto: 'Você ainda está longe da reserva.' },
  atencao: { titulo: 'Fique de olho', texto: 'A reserva está chegando. Planeje o próximo abastecimento.' },
  reserva: { titulo: 'Você está na reserva', texto: 'Abasteça assim que possível.' },
  vazio: { titulo: 'Tanque no limite', texto: 'Pela conta, o combustível acabou. Abasteça agora.' },
}

export function Painel({ uid, veiculo, historico, onAbastecer, onHistorico, avisos = [], onManutencao }: Props) {
  const a = calcularAutonomia(veiculo)
  const [km, setKm] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const msg = mensagens[a.situacao]
  const dias = diasSemTrip(veiculo)
  const tripVelho = dias !== null && dias >= 1

  async function salvarKm(e: FormEvent) {
    e.preventDefault()
    const valor = lerDecimal(km)
    if (!Number.isFinite(valor) || valor < 0) {
      setErro('Digite o km que aparece no trip do painel.')
      return
    }
    setErro(null)
    setSalvando(true)
    try {
      await atualizarKm(uid, veiculo, valor)
      setKm('')
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className={`painel ${avisos.length ? 'painel--com-aviso' : ''}`}>
      {avisos.length > 0 && (
        <button className={`painel__manut painel__manut--${avisos[0].estado}`} onClick={onManutencao}>
          <span className="painel__manut-icone"><Icone nome="chave" /></span>
          <span className="painel__manut-texto">
            <strong>
              {avisos[0].item.nome}: {textoPrazo(avisos[0]).toLowerCase()}
            </strong>
            <span>
              {avisos.length > 1
                ? `E mais ${avisos.length - 1} ${avisos.length - 1 === 1 ? 'item precisa' : 'itens precisam'} de atenção na manutenção.`
                : 'Toque para ver a manutenção.'}
            </span>
          </span>
          <span className="link-botao">Ver</span>
        </button>
      )}
      <section className="cartao cartao--destaque painel__medidor">
        <div className="painel__cabeca">
          <div>
            <p className="sobretitulo">{veiculo.nome}</p>
            <h1 className="titulo">Autonomia</h1>
          </div>
          <span className={`selo selo--${a.situacao}`}>{msg.titulo}</span>
        </div>
        <Medidor autonomia={a} />
        <div className={`tanque tanque--${a.situacao}`}>
          <div className="tanque__legenda">
            <span>Tanque</span>
            <span>
              {a.litrosRestantes.toLocaleString('pt-BR')} de {veiculo.tanque.toLocaleString('pt-BR')} L
            </span>
          </div>
          <div className="tanque__barra" aria-hidden="true">
            {Array.from({ length: 20 }, (_, i) => {
              const inicio = i * 5
              return (
                <span
                  key={i}
                  className={`tanque__seg ${inicio < a.percentual ? 'tanque__seg--on' : ''} ${inicio < a.percentualReserva ? 'tanque__seg--reserva' : ''}`}
                />
              )
            })}
          </div>
          <div className="tanque__legenda">
            <span>Reserva: {veiculo.reserva.toLocaleString('pt-BR')} L</span>
            <span>{Math.round(a.percentual)}%</span>
          </div>
        </div>
        <p className="painel__mensagem">{msg.texto}</p>
      </section>

      <section className="estatisticas">
        <article className="estatistica">
          <span className="estatistica__icone"><Icone nome="gota" /></span>
          <span className="estatistica__rotulo">No tanque</span>
          <strong className="estatistica__valor">
            {a.litrosRestantes.toLocaleString('pt-BR')} <small>L</small>
          </strong>
          <span className="estatistica__nota">de {veiculo.tanque.toLocaleString('pt-BR')} L</span>
        </article>
        <article className="estatistica">
          <span className="estatistica__icone"><Icone nome="rota" /></span>
          <span className="estatistica__rotulo">Até a reserva</span>
          <strong className="estatistica__valor">
            {a.kmAteReserva.toLocaleString('pt-BR')} <small>km</small>
          </strong>
          <span className="estatistica__nota">{a.kmAteReserva === 0 ? 'Já entrou na reserva' : 'antes da luz acender'}</span>
        </article>
        <article className={`estatistica ${a.situacao === 'reserva' || a.situacao === 'vazio' ? 'estatistica--alerta' : ''}`}>
          <span className="estatistica__icone"><Icone nome="alerta" /></span>
          <span className="estatistica__rotulo">Só na reserva</span>
          <strong className="estatistica__valor">
            {a.kmNaReserva.toLocaleString('pt-BR')} <small>km</small>
          </strong>
          <span className="estatistica__nota">{veiculo.reserva.toLocaleString('pt-BR')} L de reserva</span>
        </article>
        <article className="estatistica">
          <span className="estatistica__icone"><Icone nome="velocimetro" /></span>
          <span className="estatistica__rotulo">Rodados</span>
          <strong className="estatistica__valor">
            {veiculo.kmTrip.toLocaleString('pt-BR')} <small>km</small>
          </strong>
          <span className="estatistica__nota">desde o abastecimento</span>
        </article>
      </section>

      <section className={`cartao painel__km ${tripVelho ? 'painel__km--lembrete' : ''}`}>
        <h2 className="subtitulo">Atualizar km do painel</h2>
        {tripVelho ? (
          <div className="aviso aviso--forte" role="status">
            <Icone nome="alerta" />
            <span>
              Última atualização do trip há <strong>{dias === 1 ? '1 dia' : `${dias} dias`}</strong>. Os km restantes
              podem estar acima do real. Atualize para a conta ficar certa.
            </span>
          </div>
        ) : (
          <p className="texto-suave">Digite o que o hodômetro parcial (trip) está marcando agora.</p>
        )}
        <form className="linha-form" onSubmit={salvarKm}>
          <Campo
            rotulo="Km no trip"
            inputMode="decimal"
            placeholder={String(veiculo.kmTrip)}
            sufixo="km"
            value={km}
            onChange={(e) => setKm(e.target.value)}
          />
          <button className="botao" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Atualizar'}
          </button>
        </form>
        {erro && <p className="erro">{erro}</p>}
        <button className="botao botao--secundario botao--largo" onClick={onAbastecer}>
          <Icone nome="bomba" /> Registrar abastecimento
        </button>
      </section>

      <section className="cartao painel__recentes">
        <div className="titulo-linha">
          <h2 className="subtitulo">Últimos abastecimentos</h2>
          {historico.length > 0 && (
            <button className="link-botao" onClick={onHistorico}>Ver histórico</button>
          )}
        </div>
        {historico.length === 0 ? (
          <p className="texto-suave">Nenhum abastecimento registrado ainda.</p>
        ) : (
          <ul className="recentes">
            {historico.slice(0, 4).map((h) => (
              <li key={h.id}>
                <span className="recentes__data">
                  {new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}
                </span>
                <strong>{h.litros.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L</strong>
                <span className="texto-suave">
                  {h.valor != null
                    ? h.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                    : h.tanqueCheio ? 'Tanque cheio' : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
