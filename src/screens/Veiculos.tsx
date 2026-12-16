import { useState, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { lerDecimal } from '../lib/numero'
import { Icone } from '../components/Icone'
import { calcularAutonomia, type Veiculo } from '../lib/calculo'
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
                <span className="veiculo__icone"><Icone nome="carro" tamanho={24} /></span>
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

/** Ajuda para quem não sabe um dado do carro: onde procurar e uma pesquisa pronta */
function NaoSei({ nome, pesquisa, onde }: { nome: string; pesquisa: string; onde: string }) {
  const modelo = nome.trim()
  const link = `https://www.google.com/search?q=${encodeURIComponent(`${modelo} ${pesquisa}`)}`
  return (
    <details className="nao-sei">
      <summary>Não sei esse dado</summary>
      <p>{onde}</p>
      {modelo ? (
        <a href={link} target="_blank" rel="noopener noreferrer">
          Pesquisar “{modelo} {pesquisa}” na internet ↗
        </a>
      ) : (
        <p className="texto-suave">Preencha o nome com modelo e ano (ex.: Onix 1.0 2020) para eu montar a pesquisa.</p>
      )}
    </details>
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
  const [tanque, setTanque] = useState(veiculo ? String(veiculo.tanque) : '')
  const [reserva, setReserva] = useState(veiculo ? String(veiculo.reserva) : '')
  const [consumo, setConsumo] = useState(veiculo ? String(veiculo.consumo).replace('.', ',') : '')
  const [litrosAgora, setLitrosAgora] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const dados = {
      nome: nome.trim() || 'Meu veículo',
      tanque: lerDecimal(tanque),
      reserva: lerDecimal(reserva),
      consumo: lerDecimal(consumo),
    }
    if (!(dados.tanque > 0)) return setErro('Informe a capacidade do tanque.')
    if (!(dados.reserva >= 0) || dados.reserva >= dados.tanque) return setErro('A reserva precisa ser menor que o tanque.')
    if (!(dados.consumo > 0)) return setErro('Informe quantos km o veículo faz por litro.')
    setErro(null)
    setSalvando(true)
    try {
      if (veiculo) {
        await editarVeiculo(uid, veiculo.id, dados)
        onPronto(veiculo.id)
      } else {
        const agora = lerDecimal(litrosAgora)
        onPronto(await criarVeiculo(uid, dados, Number.isFinite(agora) ? agora : 0))
      }
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível salvar. Tente de novo.'))
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!veiculo) return
    setSalvando(true)
    await excluirVeiculo(uid, veiculo.id)
    onPronto()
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

      <Campo
        rotulo="Nome"
        placeholder="Ex.: Onix 1.0 2020"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        ajuda="Modelo, motor e ano. Ajuda a pesquisar os dados abaixo se você não souber."
      />
      <div className="grade-campos">
        <Campo
          rotulo="Tanque"
          inputMode="decimal"
          placeholder="44"
          sufixo="L"
          value={tanque}
          onChange={(e) => setTanque(e.target.value)}
          ajuda={
            <NaoSei
              nome={nome}
              pesquisa="capacidade do tanque em litros"
              onde="Está no manual do proprietário, na parte de especificações técnicas, ou no site da montadora."
            />
          }
        />
        <Campo
          rotulo="Reserva"
          inputMode="decimal"
          placeholder="7"
          sufixo="L"
          value={reserva}
          onChange={(e) => setReserva(e.target.value)}
          ajuda={
            <>
              Litros que sobram quando a luz acende.
              <NaoSei
                nome={nome}
                pesquisa="quantos litros tem a reserva"
                onde="Procure no manual por “reserva” ou “luz de combustível”. Se não achar, muitos carros ficam entre 10% e 15% do tanque."
              />
            </>
          }
        />
      </div>
      <Campo
        rotulo="Consumo médio"
        inputMode="decimal"
        placeholder="11,5"
        sufixo="km/l"
        value={consumo}
        onChange={(e) => setConsumo(e.target.value)}
        ajuda={
          <>
            Use o do computador de bordo ou o que você costuma fazer.
            <NaoSei
              nome={nome}
              pesquisa="consumo km/l cidade estrada Inmetro"
              onde="Veja o computador de bordo, a etiqueta do Inmetro (PBEV) ou pesquise. Depois de dois abastecimentos de tanque cheio, o histórico mostra o seu consumo real, e você pode corrigir aqui."
            />
          </>
        }
      />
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
