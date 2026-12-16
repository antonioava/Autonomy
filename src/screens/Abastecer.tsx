import { useState, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { lerDecimal } from '../lib/numero'
import { Icone } from '../components/Icone'
import { aplicarAbastecimento, conferirTrip, diasSemTrip, litrosPorValor, litrosRestantes, type Veiculo } from '../lib/calculo'
import { mensagemDeErro, registrarAbastecimento } from '../lib/dados'

type Props = {
  uid: string
  veiculo: Veiculo
  onConcluir: () => void
}

type Modo = 'valor' | 'litros'

const moeda = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function Abastecer({ uid, veiculo, onConcluir }: Props) {
  const [modo, setModo] = useState<Modo>('valor')
  const [valor, setValor] = useState('')
  const [preco, setPreco] = useState('')
  const [litrosTexto, setLitrosTexto] = useState('')
  const [tanqueCheio, setTanqueCheio] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [kmTexto, setKmTexto] = useState('')
  const [avisoVisto, setAvisoVisto] = useState(false)
  // Ciclo do veículo quando esta tela abriu: muda se outro aparelho registrar um abastecimento
  const [ciclo, setCiclo] = useState(() => veiculo.ciclo ?? 0)
  const abasteceuEmOutroAparelho = (veiculo.ciclo ?? 0) !== ciclo

  // O km do trip é obrigatório: sem ele, a conta de quanto havia no tanque fica errada
  const kmN = lerDecimal(kmTexto)
  const kmInformado = kmTexto.trim() !== ''
  const conferencia = kmInformado ? conferirTrip(veiculo, kmN) : {}
  const veiculoAgora = kmInformado && !conferencia.erro ? { ...veiculo, kmTrip: kmN } : veiculo
  const dias = diasSemTrip(veiculo)

  const valorN = lerDecimal(valor)
  const precoN = lerDecimal(preco)
  const litros =
    modo === 'valor'
      ? Number.isFinite(valorN) && Number.isFinite(precoN) ? litrosPorValor(valorN, precoN) : 0
      : Math.max(0, lerDecimal(litrosTexto) || 0)

  const antes = litrosRestantes(veiculoAgora)
  const { litrosDepois } = aplicarAbastecimento(veiculoAgora, litros, tanqueCheio)
  const kmDepois = Math.round(litrosDepois * veiculo.consumo)
  const sobra = !tanqueCheio && antes + litros > veiculo.tanque + 0.5

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!kmInformado) {
      setErro('Antes de salvar, digite o km que o trip está marcando agora.')
      return
    }
    if (conferencia.erro) {
      setErro(conferencia.erro)
      return
    }
    if (!tanqueCheio && litros <= 0) {
      setErro(modo === 'valor' ? 'Informe o valor pago e o preço do litro.' : 'Informe quantos litros entraram.')
      return
    }
    if (conferencia.aviso && !avisoVisto) {
      setAvisoVisto(true)
      setErro('Confira o aviso sobre o km. Se estiver certo, toque em Salvar de novo.')
      return
    }
    setErro(null)
    setSalvando(true)
    try {
      await registrarAbastecimento(uid, veiculo.id, ciclo, {
        kmTrip: kmN,
        litros,
        valor: modo === 'valor' && Number.isFinite(valorN) ? valorN : null,
        preco: Number.isFinite(precoN) ? precoN : null,
        tanqueCheio,
      })
      onConcluir()
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível salvar. Verifique a internet e tente de novo.'))
      setSalvando(false)
    }
  }

  return (
    <div className="duas-colunas">
      <form className="cartao formulario" onSubmit={salvar}>
        <div>
          <p className="sobretitulo">{veiculo.nome}</p>
          <h1 className="titulo">Novo abastecimento</h1>
        </div>

        {abasteceuEmOutroAparelho && (
          <div className="aviso aviso--forte" role="alert">
            <Icone nome="alerta" />
            <span>
              Um abastecimento acabou de ser registrado em outro aparelho e o trip foi zerado. Confira o histórico para
              não lançar duas vezes.{' '}
              <button
                type="button"
                className="link-botao"
                onClick={() => {
                  setCiclo(veiculo.ciclo ?? 0)
                  setKmTexto('')
                  setErro(null)
                }}
              >
                É outro abastecimento, continuar
              </button>
            </span>
          </div>
        )}

        {dias !== null && dias >= 1 && (
          <div className="aviso aviso--forte" role="status">
            <Icone nome="alerta" />
            <span>
              Você não atualiza o trip há <strong>{dias === 1 ? '1 dia' : `${dias} dias`}</strong>. Olhe o painel do carro
              antes de zerar e digite o km abaixo.
            </span>
          </div>
        )}

        <Campo
          rotulo="Km no trip agora (antes de zerar)"
          inputMode="decimal"
          placeholder={`último: ${veiculo.kmTrip.toLocaleString('pt-BR')}`}
          sufixo="km"
          value={kmTexto}
          aria-required="true"
          aria-invalid={Boolean(conferencia.erro)}
          onChange={(e) => {
            setKmTexto(e.target.value)
            setAvisoVisto(false)
            setErro(null)
          }}
          ajuda={
            conferencia.erro ? <span className="erro">{conferencia.erro}</span>
            : conferencia.aviso ? <span className="campo__alerta">{conferencia.aviso}</span>
            : 'Obrigatório. É com ele que o app sabe quanto tinha no tanque antes de abastecer.'
          }
        />

        <div className="alternador" role="tablist" aria-label="Como informar o abastecimento">
          <button type="button" role="tab" aria-selected={modo === 'valor'} onClick={() => setModo('valor')}>
            Por valor (R$)
          </button>
          <button type="button" role="tab" aria-selected={modo === 'litros'} onClick={() => setModo('litros')}>
            Por litros
          </button>
        </div>

        {modo === 'valor' ? (
          <div className="grade-campos">
            <Campo rotulo="Valor pago" inputMode="decimal" placeholder="150,00" sufixo="R$" value={valor} onChange={(e) => setValor(e.target.value)} />
            <Campo rotulo="Preço do litro" inputMode="decimal" placeholder="6,29" sufixo="R$/L" value={preco} onChange={(e) => setPreco(e.target.value)} />
          </div>
        ) : (
          <div className="grade-campos">
            <Campo rotulo="Litros abastecidos" inputMode="decimal" placeholder="25" sufixo="L" value={litrosTexto} onChange={(e) => setLitrosTexto(e.target.value)} />
            <Campo rotulo="Preço do litro (opcional)" inputMode="decimal" placeholder="6,29" sufixo="R$/L" value={preco} onChange={(e) => setPreco(e.target.value)} />
          </div>
        )}

        <label className="interruptor">
          <input type="checkbox" checked={tanqueCheio} onChange={(e) => setTanqueCheio(e.target.checked)} />
          <span className="interruptor__trilho" aria-hidden="true" />
          <span>
            <strong>Completei o tanque</strong>
            <span className="texto-suave"> O app considera o tanque cheio, mais preciso.</span>
          </span>
        </label>

        <div className="aviso">
          <Icone nome="velocimetro" />
          <span>Depois de salvar, <strong>zere o trip</strong> do painel do carro.</span>
        </div>

        {erro && <p className="erro">{erro}</p>}

        <div className="acoes">
          <button type="button" className="botao botao--fantasma" onClick={onConcluir}>Cancelar</button>
          <button className="botao" disabled={salvando}>
            <Icone nome="check" /> {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>

      <aside className="cartao resumo">
        <h2 className="subtitulo">Como vai ficar</h2>
        <dl className="resumo__lista">
          <div><dt>Trip</dt><dd>{kmInformado && !conferencia.erro ? `${kmN.toLocaleString('pt-BR')} km` : '—'}</dd></div>
          <div><dt>Antes</dt><dd>{antes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L</dd></div>
          <div><dt>Entrando</dt><dd>{tanqueCheio ? 'Até completar' : `${litros.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`}</dd></div>
          {modo === 'valor' && Number.isFinite(valorN) && valorN > 0 && <div><dt>Valor</dt><dd>{moeda(valorN)}</dd></div>}
          <div className="resumo__total"><dt>No tanque</dt><dd>{litrosDepois.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L</dd></div>
          <div className="resumo__total"><dt>Autonomia</dt><dd>{kmDepois.toLocaleString('pt-BR')} km</dd></div>
        </dl>
        {sobra && <p className="texto-suave">Passa da capacidade do tanque ({veiculo.tanque} L). Vou considerar o tanque cheio.</p>}
      </aside>
    </div>
  )
}
