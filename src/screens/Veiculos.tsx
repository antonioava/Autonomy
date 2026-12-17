import { useState, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { lerDecimal } from '../lib/numero'
import { Icone } from '../components/Icone'
import { calcularAutonomia, type Veiculo } from '../lib/calculo'
import { tipoDe } from '../lib/manutencao'
import { carros, detectarModelo, motos } from '../lib/catalogo'
import { criarVeiculo, editarVeiculo, excluirVeiculo, mensagemDeErro } from '../lib/dados'

type Props = {
  uid: string
  veiculos: Veiculo[]
  selecionado?: string
  onSelecionar: (id: string) => void
  primeiro?: boolean
}

type Edicao = { modo: 'novo' } | { modo: 'editar'; veiculo: Veiculo } | null

export function Veiculos({ uid, veiculos, selecionado, onSelecionar, primeiro }: Props) {
  const [edicao, setEdicao] = useState<Edicao>(primeiro ? { modo: 'novo' } : null)

  if (edicao && primeiro) {
    return (
      <div className="boas-vindas">
        <section className="cartao cartao--destaque boas-vindas__lado">
          <p className="sobretitulo">Como funciona</p>
          <h2 className="titulo">Três passos e você sabe até onde o tanque vai.</h2>
          <ol className="passos">
            <li>
              <span className="passos__icone"><Icone nome="carro" /></span>
              <span><strong>Cadastre o veículo</strong>Tamanho do tanque, litros da reserva e consumo médio.</span>
            </li>
            <li>
              <span className="passos__icone"><Icone nome="bomba" /></span>
              <span><strong>Registre o abastecimento</strong>Pelo valor pago ou pelos litros, e zere o trip do painel.</span>
            </li>
            <li>
              <span className="passos__icone"><Icone nome="velocimetro" /></span>
              <span><strong>Acompanhe a autonomia</strong>Informe o km do trip e veja quanto falta, até dentro da reserva.</span>
            </li>
          </ol>
        </section>
        <FormVeiculo uid={uid} primeiro onPronto={(id) => id && onSelecionar(id)} />
      </div>
    )
  }

  if (edicao) {
    return (
      <FormVeiculo
        uid={uid}
        veiculo={edicao.modo === 'editar' ? edicao.veiculo : undefined}
        primeiro={primeiro}
        onPronto={(id) => {
          setEdicao(null)
          if (id) onSelecionar(id)
        }}
      />
    )
  }

  return (
    <div className="veiculos">
      <div className="titulo-linha">
        <div>
          <p className="sobretitulo">Garagem</p>
          <h1 className="titulo">Seus veículos</h1>
        </div>
        <button className="botao" onClick={() => setEdicao({ modo: 'novo' })}>
          <Icone nome="mais" /> Adicionar
        </button>
      </div>
      <div className="grade-veiculos">
        {veiculos.map((v) => {
          const a = calcularAutonomia(v)
          return (
            <article key={v.id} className={`cartao veiculo ${v.id === selecionado ? 'veiculo--ativo' : ''}`}>
              <button className="veiculo__principal" onClick={() => onSelecionar(v.id)}>
                <span className="veiculo__icone"><Icone nome={tipoDe(v) === 'moto' ? 'moto' : 'carro'} tamanho={24} /></span>
                <span>
                  <strong>{v.nome}</strong>
                  <span className="texto-suave">
                    {v.tanque} L · reserva {v.reserva.toLocaleString('pt-BR')} L · {v.consumo.toLocaleString('pt-BR')} km/l
                  </span>
                </span>
              </button>
              <div className="barra" aria-hidden="true">
                <span className={`barra__nivel barra__nivel--${a.situacao}`} style={{ width: `${a.percentual}%` }} />
              </div>
              <div className="veiculo__rodape">
                <span><strong>{a.kmRestantes}</strong> km restantes</span>
                <button className="botao-icone" aria-label={`Editar ${v.nome}`} onClick={() => setEdicao({ modo: 'editar', veiculo: v })}>
                  <Icone nome="editar" />
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function FormVeiculo({
  uid,
  veiculo,
  primeiro,
  onPronto,
}: {
  uid: string
  veiculo?: Veiculo
  primeiro?: boolean
  onPronto: (id?: string) => void
}) {
  const [nome, setNome] = useState(veiculo?.nome ?? '')
  const [tipo, setTipo] = useState<'moto' | 'carro'>(veiculo ? tipoDe(veiculo) : 'moto')
  const [odometro, setOdometro] = useState('')
  /** '' = automático pelo nome */
  const [modelo, setModelo] = useState(veiculo?.modelo ?? '')
  const lista = tipo === 'moto' ? motos : carros
  const marcas = [...new Set(lista.map((m) => m.marca))]
  const detectado = detectarModelo(nome, tipo)
  const [tanque, setTanque] = useState(veiculo ? String(veiculo.tanque) : '')
  const [reserva, setReserva] = useState(veiculo ? String(veiculo.reserva) : '')
  const [consumo, setConsumo] = useState(veiculo ? String(veiculo.consumo).replace('.', ',') : '')
  const [litrosAgora, setLitrosAgora] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const linkPesquisa = `https://www.google.com/search?q=${encodeURIComponent(
    `${nome.trim() || tipo} capacidade do tanque litros reserva consumo km/l`,
  )}`

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const dados = {
      tipo,
      nome: nome.trim() || 'Meu veículo',
      tanque: lerDecimal(tanque),
      reserva: lerDecimal(reserva),
      consumo: lerDecimal(consumo),
      modelo: lista.some((m) => m.id === modelo) ? modelo : '',
    }
    if (!(dados.tanque > 0)) return setErro('Informe a capacidade do tanque.')
    if (!(dados.reserva >= 0) || dados.reserva >= dados.tanque) return setErro('A reserva precisa ser menor que o tanque.')
    if (!(dados.consumo > 0)) return setErro('Informe quantos km o veículo faz por litro.')
    setErro(null)
    setSalvando(true)
    try {
      if (veiculo) {
        await editarVeiculo(uid, veiculo, dados)
        onPronto(veiculo.id)
      } else {
        const agora = lerDecimal(litrosAgora)
        const odo = lerDecimal(odometro)
        onPronto(await criarVeiculo(uid, dados, Number.isFinite(agora) ? agora : 0, Number.isFinite(odo) && odo >= 0 ? odo : null))
      }
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!veiculo) return
    setSalvando(true)
    try {
      await excluirVeiculo(uid, veiculo.id)
      onPronto()
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível excluir. Verifique a internet e tente de novo.'))
      setSalvando(false)
    }
  }

  return (
    <form className={`cartao formulario ${primeiro ? '' : 'formulario--estreito'}`} onSubmit={salvar}>
      <div>
        <p className="sobretitulo">{primeiro ? 'Bem-vindo' : 'Garagem'}</p>
        <h1 className="titulo">{veiculo ? 'Editar veículo' : primeiro ? 'Cadastre seu veículo' : 'Novo veículo'}</h1>
        {primeiro && (
          <p className="texto-suave">Com esses dados o app calcula quantos km ainda dá para rodar.</p>
        )}
      </div>

      <div className="alternador" role="tablist" aria-label="Tipo de veículo">
        <button type="button" role="tab" aria-selected={tipo === 'moto'} onClick={() => setTipo('moto')}>
          <Icone nome="moto" /> Moto
        </button>
        <button type="button" role="tab" aria-selected={tipo === 'carro'} onClick={() => setTipo('carro')}>
          <Icone nome="carro" /> Carro
        </button>
      </div>
      <Campo rotulo="Nome" placeholder={tipo === 'moto' ? 'Ex.: CB 300F Twister 2024' : 'Ex.: Onix 1.0 2020'} value={nome} onChange={(e) => setNome(e.target.value)} />
      <label className="campo">
        <span className="campo__rotulo">Modelo do holograma</span>
        <span className="campo__caixa">
          <select value={lista.some((m) => m.id === modelo) ? modelo : ''} onChange={(e) => setModelo(e.target.value)}>
            <option value="">Automático{detectado ? ` (${detectado.marca} ${detectado.nome})` : ' pelo nome'}</option>
            {marcas.map((marca) => (
              <optgroup key={marca} label={marca}>
                {lista
                  .filter((m) => m.marca === marca)
                  .map((m) => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
              </optgroup>
            ))}
          </select>
        </span>
        <span className="campo__ajuda">É o desenho 3D que aparece na aba Manutenção. Dá para trocar lá também.</span>
      </label>
      <div className="grade-campos">
        <Campo rotulo="Tanque" inputMode="decimal" placeholder="44" sufixo="L" value={tanque} onChange={(e) => setTanque(e.target.value)} />
        <Campo
          rotulo="Reserva"
          inputMode="decimal"
          placeholder="7"
          sufixo="L"
          value={reserva}
          onChange={(e) => setReserva(e.target.value)}
          ajuda="Litros quando a luz acende. Está no manual."
        />
      </div>
      <Campo
        rotulo="Consumo médio"
        inputMode="decimal"
        placeholder="11,5"
        sufixo="km/l"
        value={consumo}
        onChange={(e) => setConsumo(e.target.value)}
        ajuda="Use o do computador de bordo ou o que você costuma fazer."
      />
      <div className="aviso aviso--ajuda">
        <Icone nome="alerta" />
        <span>
          <strong>Não sabe esses números?</strong> Eles estão no manual do veículo, na parte de especificações.
          Também dá para{' '}
          <a href={linkPesquisa} target="_blank" rel="noopener noreferrer">pesquisar na internet</a>
          {nome.trim() ? ` por "${nome.trim()}".` : ' pelo modelo do veículo.'}
        </span>
      </div>
      {!veiculo && (
        <Campo
          rotulo="Quanto tem no tanque agora?"
          inputMode="decimal"
          placeholder="0"
          sufixo="L"
          value={litrosAgora}
          onChange={(e) => setLitrosAgora(e.target.value)}
          ajuda="Pode deixar em branco e registrar um abastecimento em seguida."
        />
      )}
      {!veiculo && (
        <Campo
          rotulo="Km total no painel (hodômetro)"
          inputMode="numeric"
          placeholder="Ex.: 12500"
          sufixo="km"
          value={odometro}
          onChange={(e) => setOdometro(e.target.value)}
          ajuda="Usado nos lembretes de manutenção por km. Dá para informar depois."
        />
      )}

      {erro && <p className="erro">{erro}</p>}

      <div className="acoes">
        {veiculo &&
          (confirmarExclusao ? (
            <button type="button" className="botao botao--perigo" onClick={excluir} disabled={salvando}>
              Confirmar exclusão
            </button>
          ) : (
            <button type="button" className="botao botao--fantasma botao--perigo-texto" onClick={() => setConfirmarExclusao(true)}>
              <Icone nome="lixo" /> Excluir
            </button>
          ))}
        <span className="acoes__espaco" />
        {!primeiro && (
          <button type="button" className="botao botao--fantasma" onClick={() => onPronto()}>
            Cancelar
          </button>
        )}
        <button className="botao" disabled={salvando}>
          {salvando ? 'Salvando…' : veiculo ? 'Salvar' : 'Cadastrar veículo'}
        </button>
      </div>
    </form>
  )
}
