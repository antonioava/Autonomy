import { useState, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { lerDecimal } from '../lib/numero'
import { Icone } from '../components/Icone'
import { aplicarAbastecimento, diasSemTrip, litrosPorValor, litrosRestantes, type Veiculo } from '../lib/calculo'
import { registrarAbastecimento } from '../lib/dados'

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
  const [tripTexto, setTripTexto] = useState('')
  const [tanqueCheio, setTanqueCheio] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const valorN = lerDecimal(valor)
  const precoN = lerDecimal(preco)
  const litros =
    modo === 'valor'
      ? Number.isFinite(valorN) && Number.isFinite(precoN) ? litrosPorValor(valorN, precoN) : 0
      : Math.max(0, lerDecimal(litrosTexto) || 0)

  const dias = diasSemTrip(veiculo)
  const tripN = lerDecimal(tripTexto)
  const tripValido = tripTexto.trim() !== '' && Number.isFinite(tripN) && tripN >= veiculo.kmTrip
  // Usa o km digitado agora, para não calcular com um trip desatualizado
  const atual: Veiculo = tripValido ? { ...veiculo, kmTrip: tripN } : veiculo
  const antes = litrosRestantes(atual)
  const { litrosDepois } = aplicarAbastecimento(atual, litros, tanqueCheio)
  const passouDoTanque = tripValido && tripN / veiculo.consumo > veiculo.litrosBase + 0.5
  const kmDepois = Math.round(litrosDepois * veiculo.consumo)
  const sobra = !tanqueCheio && antes + litros > veiculo.tanque + 0.5

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (tripTexto.trim() === '' || !Number.isFinite(tripN)) {
      setErro('Informe o km que o trip está marcando agora, antes de zerar.')
      return
    }
    if (tripN < veiculo.kmTrip) {
      setErro(`O trip não pode ser menor que o último registrado (${veiculo.kmTrip.toLocaleString('pt-BR')} km). Confira se ele já foi zerado.`)
      return
    }
    if (!tanqueCheio && litros <= 0) {
      setErro(modo === 'valor' ? 'Informe o valor pago e o preço do litro.' : 'Informe quantos litros entraram.')
      return
    }
    setErro(null)
    setSalvando(true)
    try {
      await registrarAbastecimento(uid, atual, {
        litros,
        valor: modo === 'valor' && Number.isFinite(valorN) ? valorN : null,
        preco: Number.isFinite(precoN) ? precoN : null,
        tanqueCheio,
      })
      onConcluir()
    } catch {
      setErro('Não foi possível salvar. Verifique a internet e tente de novo.')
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

        {dias !== null && dias >= 1 && (
          <div className="aviso aviso--forte" role="status">
            <Icone nome="alerta" />
            <span>O trip não é atualizado há <strong>{dias === 1 ? '1 dia' : `${dias} dias`}</strong>. Confira o painel do carro antes de digitar o km.</span>
          </div>
        )}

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

        <Campo
          rotulo="Km no trip agora"
          inputMode="decimal"
          placeholder={`Último: ${veiculo.kmTrip.toLocaleString('pt-BR')}`}
          sufixo="km"
          value={tripTexto}
          onChange={(e) => setTripTexto(e.target.value)}
          ajuda="Olhe o painel do carro antes de zerar. Assim o app sabe quanto sobrou no tanque."
        />
        {passouDoTanque && (
          <p className="texto-suave">Esse km passa do que o tanque daria. Vou considerar que ele estava vazio.</p>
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
          <span>Depois de salvar, <strong>zere o trip</strong> do painel do carro. O app zera o dele sozinho.</span>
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
