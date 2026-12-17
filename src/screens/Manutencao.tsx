import { lazy, Suspense, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { Campo } from '../components/Campo'
import { Icone } from '../components/Icone'
import type { Abastecimento, Veiculo } from '../lib/calculo'
import {
  definirHodometro,
  excluirServico,
  mensagemDeErro,
  registrarServico,
  removerFoto,
  salvarAjustesManutencao,
  salvarFoto,
  useFoto,
} from '../lib/dados'
import { recortarFoto, reduzirFoto, type FotoPronta, type FotoSalva } from '../lib/foto'
import {
  coresEstado,
  hodometroAtual,
  intervaloDe,
  itensDo,
  nomeDoServico,
  porUrgencia,
  situacaoDocumentos,
  situacaoPorPeca,
  situacoes,
  textoIntervalo,
  textoPrazo,
  tipoDe,
  type Documentos,
  type Estado,
  type Intervalo,
  type ItemManutencao,
  type Peca,
  type Servico,
  type SituacaoItem,
  type SituacaoPeca,
} from '../lib/manutencao'
import { lerDecimal } from '../lib/numero'

const Holograma = lazy(() => import('../components/Holograma'))

const moeda = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '')
const kmTexto = (n: number) => `${n.toLocaleString('pt-BR')} km`
const paraInputData = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const deInputData = (s: string) => {
  const [a, m, d] = s.split('-').map(Number)
  return a && m && d ? new Date(a, m - 1, d, 12).getTime() : NaN
}

const rotuloEstado: Record<Estado, string> = { ok: 'Em dia', perto: 'Chegando', vencido: 'Vencido', sem: 'Sem registro' }

type Props = {
  uid: string
  veiculo: Veiculo
  servicos: Servico[]
  abastecimentos: Abastecimento[]
  agora?: number
  /** Só para testes: usa esta foto em vez de buscar no Firestore */
  foto?: FotoSalva | null
}

type Tela = { modo: 'visao' } | { modo: 'servico'; item?: string } | { modo: 'ajustes' }

export function Manutencao({ uid, veiculo, servicos, abastecimentos, agora: agoraFixo, foto: fotoFixa }: Props) {
  const remota = useFoto(uid, fotoFixa === undefined ? veiculo.id : undefined)
  const foto = fotoFixa !== undefined ? fotoFixa : remota.foto
  const [pronta, setPronta] = useState<{ de: string; canvas: HTMLCanvasElement } | null>(null)
  const [usar3d, setUsar3d] = useState(false)
  const [editandoFoto, setEditandoFoto] = useState(false)
  const chaveFoto = foto ? `${foto.frente}:${foto.dados.length}:${foto.dados.slice(-32)}` : null
  useEffect(() => {
    if (!foto || !chaveFoto) return
    let vivo = true
    recortarFoto(foto)
      .then((r) => vivo && setPronta({ de: chaveFoto, canvas: r.canvas }))
      .catch(() => vivo && setPronta(null))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveFoto])
  const fotoHolo = !usar3d && pronta && pronta.de === chaveFoto ? pronta.canvas : null
  const [agoraInicial] = useState(() => Date.now())
  const agora = agoraFixo ?? agoraInicial
  const [tela, setTela] = useState<Tela>({ modo: 'visao' })
  const [peca, setPeca] = useState<Peca | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  const itens = itensDo(veiculo)
  const km = hodometroAtual(veiculo)
  const lista = useMemo(() => situacoes(veiculo, servicos, agora).sort(porUrgencia), [veiculo, servicos, agora])
  const pecas = useMemo(() => situacaoPorPeca(veiculo, servicos, agora), [veiculo, servicos, agora])
  const docs = situacaoDocumentos(veiculo.documentos, agora)
  const filtrada = peca ? lista.filter((s) => s.item.peca === peca) : lista
  const pecaAtual = pecas.find((p) => p.peca === peca)

  if (tela.modo === 'servico') {
    return <FormServico uid={uid} veiculo={veiculo} itens={itens} itemInicial={tela.item} onPronto={() => setTela({ modo: 'visao' })} />
  }
  if (tela.modo === 'ajustes') {
    return <FormAjustes uid={uid} veiculo={veiculo} itens={itens} onPronto={() => setTela({ modo: 'visao' })} />
  }

  async function feitoAgora(item: ItemManutencao) {
    setErro(null)
    setOcupado(item.id)
    try {
      await registrarServico(uid, veiculo.id, {
        item: item.id,
        descricao: '',
        data: Date.now(),
        km,
        valor: null,
        oficina: '',
        obs: '',
      })
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(null)
    }
  }

  function selecionar(p: Peca) {
    setPeca((atual) => (atual === p ? null : p))
  }

  // Gastos
  const gastoManutencao = servicos.reduce((s, x) => s + (x.valor ?? 0), 0)
  const anoAtual = new Date(agora).getFullYear()
  const gastoAno = servicos.filter((s) => new Date(s.data).getFullYear() === anoAtual).reduce((s, x) => s + (x.valor ?? 0), 0)
  const gastoCombustivel = abastecimentos.reduce((s, a) => s + (a.valor ?? (a.preco ? a.preco * a.litros : 0)), 0)
  const kmRodados = abastecimentos.reduce((s, a) => s + a.kmRodados, 0) + veiculo.kmTrip
  // Só conta a manutenção do mesmo período em que os km foram medidos pelos abastecimentos
  const inicioMedicao = abastecimentos.length ? Math.min(...abastecimentos.map((a) => a.data)) : agora
  const manutPeriodo = servicos.filter((s) => s.data >= inicioMedicao).reduce((s, x) => s + (x.valor ?? 0), 0)
  const custoKm = kmRodados > 0 ? (gastoCombustivel + manutPeriodo) / kmRodados : null

  const textoCartao = (p: SituacaoPeca) => {
    const urgente = p.itens.find((s) => s.estado !== 'sem')
    return {
      linha1: urgente ? `${urgente.item.nome}: ${textoPrazo(urgente).toLowerCase()}` : 'Nenhum serviço registrado',
      linha2: p.ultimo
        ? `Último: ${nomeDoServico(p.ultimo, itens)} · ${dataCurta(p.ultimo.data)}${p.ultimo.km != null ? ` · ${kmTexto(p.ultimo.km)}` : ''}`
        : 'Toque para ver os itens',
    }
  }

  const alertas = lista.filter((s) => s.estado === 'vencido' || s.estado === 'perto').length

  return (
    <div className="manutencao">
      <div className="titulo-linha">
        <div>
          <p className="sobretitulo">{veiculo.nome}</p>
          <h1 className="titulo">Manutenção</h1>
        </div>
        <div className="manutencao__botoes">
          <button className="botao botao--fantasma" onClick={() => setTela({ modo: 'ajustes' })}>
            <Icone nome="editar" /> Lembretes
          </button>
          <button className="botao" onClick={() => setTela({ modo: 'servico' })}>
            <Icone nome="mais" /> <span className="so-largo">Registrar serviço</span><span className="so-curto">Serviço</span>
          </button>
        </div>
      </div>

      {km == null && <Hodometro uid={uid} veiculo={veiculo} />}

      <section className="cartao cartao--destaque manutencao__holo">
        <div className="manutencao__holo-topo">
          <div className="hodometro">
            <span className="estatistica__rotulo">Hodômetro</span>
            <strong>{km != null ? kmTexto(km) : '—'}</strong>
          </div>
          <div className="legenda-estados">
            {(['ok', 'perto', 'vencido', 'sem'] as Estado[]).map((e) => (
              <span key={e} style={{ '--cor': coresEstado[e] } as CSSProperties}>
                <i /> {rotuloEstado[e]}
              </span>
            ))}
          </div>
        </div>
        <div className="holo-fonte">
          {foto && (
            <div className="alternador alternador--mini" role="tablist" aria-label="Holograma">
              <button type="button" role="tab" aria-selected={!usar3d} onClick={() => setUsar3d(false)}>Minha foto</button>
              <button type="button" role="tab" aria-selected={usar3d} onClick={() => setUsar3d(true)}>3D</button>
            </div>
          )}
          <button className="link-botao" onClick={() => setEditandoFoto((v) => !v)}>
            <Icone nome="camera" tamanho={16} /> {foto ? 'Trocar foto' : 'Usar foto da minha moto'}
          </button>
        </div>
        {editandoFoto && (
          <FotoEditor
            atual={foto}
            onCancelar={() => setEditandoFoto(false)}
            onSalvar={async (f) => {
              await salvarFoto(uid, veiculo.id, f)
              setUsar3d(false)
              setEditandoFoto(false)
            }}
            onRemover={async () => {
              await removerFoto(uid, veiculo.id)
              setEditandoFoto(false)
            }}
          />
        )}
        <Suspense fallback={<div className="holograma holograma--carregando"><span className="girando" /></div>}>
          <Holograma tipo={tipoDe(veiculo)} nome={veiculo.nome} foto={fotoHolo} pecas={pecas} selecionada={peca} onSelecionar={selecionar} textoCartao={textoCartao} />
        </Suspense>
      </section>

      {erro && <p className="erro">{erro}</p>}

      <div className="manutencao__grade">
        <section className="cartao manutencao__proximos">
          <div className="titulo-linha">
            <h2 className="subtitulo">
              {pecaAtual ? pecaAtual.nome : 'Próximos serviços'}
              {!pecaAtual && alertas > 0 && <span className="contador">{alertas}</span>}
            </h2>
            {pecaAtual && (
              <button className="filtro" onClick={() => setPeca(null)}>
                Ver todas <Icone nome="x" tamanho={14} />
              </button>
            )}
          </div>
          <ul className="itens-manut">
            {filtrada.map((s) => (
              <ItemLinha key={s.item.id} s={s} ocupado={ocupado === s.item.id} onFeito={() => feitoAgora(s.item)} onRegistrar={() => setTela({ modo: 'servico', item: s.item.id })} />
            ))}
          </ul>
        </section>

        <div className="manutencao__lado">
          <section className="cartao">
            <div className="titulo-linha">
              <h2 className="subtitulo">Documentos</h2>
              <button className="link-botao" onClick={() => setTela({ modo: 'ajustes' })}>Editar</button>
            </div>
            <ul className="docs">
              {docs.map((d) => (
                <li key={d.id} style={{ '--cor': coresEstado[d.estado] } as CSSProperties} className={`docs__item docs__item--${d.estado}`}>
                  <span className="docs__icone"><Icone nome="documento" /></span>
                  <span className="docs__nome">{d.nome}</span>
                  <span className="docs__prazo">
                    {d.vence == null
                      ? 'Informe o vencimento'
                      : d.dias! < 0
                        ? `Venceu há ${-d.dias!} dias`
                        : d.dias === 0
                          ? 'Vence hoje'
                          : `${dataCurta(d.vence)} · ${d.dias} dias`}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="estatisticas">
            <article className="estatistica">
              <span className="estatistica__icone"><Icone nome="chave" /></span>
              <span className="estatistica__rotulo">Manutenção {anoAtual}</span>
              <strong className="estatistica__valor">{moeda(gastoAno)}</strong>
              <span className="estatistica__nota">Total: {moeda(gastoManutencao)}</span>
            </article>
            <article className="estatistica">
              <span className="estatistica__icone"><Icone nome="rota" /></span>
              <span className="estatistica__rotulo">Custo por km</span>
              <strong className="estatistica__valor">
                {custoKm != null ? custoKm.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}
              </strong>
              <span className="estatistica__nota">Combustível + manutenção</span>
            </article>
          </section>
        </div>
      </div>

      <section className="cartao manutencao__historico">
        <h2 className="subtitulo">Histórico de serviços</h2>
        {servicos.length === 0 ? (
          <div className="vazio">
            <Icone nome="chave" tamanho={32} />
            <p>Nenhum serviço registrado ainda. Comece pela última troca de óleo.</p>
          </div>
        ) : (
          <ul className="lista">
            {servicos.map((s) => (
              <ServicoLinha key={s.id} s={s} itens={itens} onExcluir={() => excluirServico(uid, veiculo.id, s.id).catch((e) => setErro(mensagemDeErro(e)))} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ItemLinha({ s, ocupado, onFeito, onRegistrar }: { s: SituacaoItem; ocupado: boolean; onFeito: () => void; onRegistrar: () => void }) {
  const progresso = Math.min(1, s.uso)
  return (
    <li className={`item-manut item-manut--${s.estado}`} style={{ '--cor': coresEstado[s.estado] } as CSSProperties}>
      <div className="item-manut__info">
        <strong>{s.item.nome}</strong>
        <span className="item-manut__prazo">{textoPrazo(s)}</span>
        <span className="texto-suave">
          {s.ultimo ? `Último: ${dataCurta(s.ultimo.data)}${s.ultimo.km != null ? ` · ${kmTexto(s.ultimo.km)}` : ''}` : textoIntervalo(s.intervalo)}
        </span>
      </div>
      <div className="item-manut__acoes">
        {s.item.feito ? (
          <button className="botao botao--secundario botao--mini" onClick={onFeito} disabled={ocupado}>
            <Icone nome="check" /> {ocupado ? '…' : s.item.feito}
          </button>
        ) : (
          <button className="botao botao--secundario botao--mini" onClick={onRegistrar}>
            <Icone nome="mais" /> Registrar
          </button>
        )}
      </div>
      {s.estado !== 'sem' && (
        <div className="item-manut__barra" aria-hidden="true">
          <span style={{ width: `${progresso * 100}%` }} />
        </div>
      )}
    </li>
  )
}

function ServicoLinha({ s, itens, onExcluir }: { s: Servico; itens: ItemManutencao[]; onExcluir: () => void }) {
  const [confirmar, setConfirmar] = useState(false)
  return (
    <li className="lista__item">
      <span className="lista__icone"><Icone nome="chave" /></span>
      <div className="lista__corpo">
        <strong>{nomeDoServico(s, itens)}</strong>
        <span className="texto-suave">
          {dataCurta(s.data)}
          {s.km != null && ` · ${kmTexto(s.km)}`}
          {s.oficina && ` · ${s.oficina}`}
        </span>
        {s.obs && <span className="texto-suave">{s.obs}</span>}
      </div>
      <div className="lista__valor">{s.valor != null ? moeda(s.valor) : ''}</div>
      {confirmar ? (
        <button className="botao botao--perigo botao--mini" onClick={onExcluir}>Excluir</button>
      ) : (
        <button className="botao-icone" aria-label="Excluir serviço" onClick={() => setConfirmar(true)}>
          <Icone nome="lixo" />
        </button>
      )}
    </li>
  )
}

function Hodometro({ uid, veiculo }: { uid: string; veiculo: Veiculo }) {
  const [valor, setValor] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const n = lerDecimal(valor)
    if (!Number.isFinite(n) || n < 0) return setErro('Digite o km total que aparece no painel.')
    setErro(null)
    setSalvando(true)
    try {
      await definirHodometro(uid, veiculo, n)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <section className="cartao painel__km painel__km--lembrete">
      <div className="aviso aviso--forte">
        <Icone nome="alerta" />
        <span>
          <strong>Informe o hodômetro</strong> (o km total do painel) para os lembretes por km funcionarem. Depois disso o app
          soma sozinho o que você roda pelo trip.
        </span>
      </div>
      <form className="linha-form" onSubmit={salvar}>
        <Campo rotulo="Km total agora" inputMode="numeric" placeholder="Ex.: 12500" sufixo="km" value={valor} onChange={(e) => setValor(e.target.value)} />
        <button className="botao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
      </form>
      {erro && <p className="erro">{erro}</p>}
    </section>
  )
}

function FormServico({
  uid,
  veiculo,
  itens,
  itemInicial,
  onPronto,
}: {
  uid: string
  veiculo: Veiculo
  itens: ItemManutencao[]
  itemInicial?: string
  onPronto: () => void
}) {
  const km = hodometroAtual(veiculo)
  const [item, setItem] = useState(itemInicial ?? itens[0].id)
  const [descricao, setDescricao] = useState('')
  const [hoje] = useState(() => paraInputData(Date.now()))
  const [data, setData] = useState(hoje)
  const [kmServico, setKmServico] = useState(km != null ? String(km) : '')
  const [valor, setValor] = useState('')
  const [oficina, setOficina] = useState('')
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const grupos = itens.reduce<Record<string, ItemManutencao[]>>((g, i) => ((g[i.peca] ??= []).push(i), g), {})
  const nomesGrupos: Record<string, string> = { motor: 'Motor', corrente: tipoDe(veiculo) === 'moto' ? 'Corrente' : 'Transmissão', pneus: 'Pneus', freios: 'Freios', bateria: 'Elétrica', suspensao: 'Suspensão' }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const quando = deInputData(data)
    const kmN = kmServico.trim() ? lerDecimal(kmServico) : null
    const valorN = valor.trim() ? lerDecimal(valor) : null
    if (!Number.isFinite(quando)) return setErro('Escolha a data do serviço.')
    if (quando > Date.now() + 86400000) return setErro('A data não pode ser no futuro.')
    if (kmN != null && !(kmN >= 0)) return setErro('Confira o km do serviço.')
    if (valorN != null && !(valorN >= 0)) return setErro('Confira o valor.')
    if (item === 'outro' && !descricao.trim()) return setErro('Descreva o serviço.')
    setErro(null)
    setSalvando(true)
    try {
      await registrarServico(uid, veiculo.id, {
        item,
        descricao: item === 'outro' ? descricao.trim() : '',
        data: quando,
        km: kmN,
        valor: valorN,
        oficina: oficina.trim(),
        obs: obs.trim(),
      })
      onPronto()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form className="cartao formulario formulario--estreito" onSubmit={salvar}>
      <div>
        <p className="sobretitulo">Manutenção</p>
        <h1 className="titulo">Registrar serviço</h1>
      </div>
      <label className="campo">
        <span className="campo__rotulo">Serviço</span>
        <span className="campo__caixa">
          <select value={item} onChange={(e) => setItem(e.target.value)}>
            {Object.entries(grupos).map(([g, lista]) => (
              <optgroup key={g} label={nomesGrupos[g]}>
                {lista.map((i) => (
                  <option key={i.id} value={i.id}>{i.nome}</option>
                ))}
              </optgroup>
            ))}
            <option value="outro">Outro serviço…</option>
          </select>
        </span>
      </label>
      {item === 'outro' && (
        <Campo rotulo="Qual serviço?" placeholder="Ex.: Troca do cabo de embreagem" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      )}
      <div className="grade-campos">
        <Campo rotulo="Data" type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} />
        <Campo
          rotulo="Km no painel"
          inputMode="numeric"
          sufixo="km"
          placeholder="Ex.: 12500"
          value={kmServico}
          onChange={(e) => setKmServico(e.target.value)}
          ajuda={km != null ? `Hodômetro agora: ${kmTexto(km)}` : 'Km total quando o serviço foi feito'}
        />
      </div>
      <div className="grade-campos">
        <Campo rotulo="Valor" inputMode="decimal" sufixo="R$" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} />
        <Campo rotulo="Oficina" placeholder="Opcional" value={oficina} onChange={(e) => setOficina(e.target.value)} />
      </div>
      <Campo rotulo="Observação" placeholder="Ex.: Óleo 10W30 semissintético" value={obs} onChange={(e) => setObs(e.target.value)} />
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <span className="acoes__espaco" />
        <button type="button" className="botao botao--fantasma" onClick={onPronto}>Cancelar</button>
        <button className="botao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar serviço'}</button>
      </div>
    </form>
  )
}

function FormAjustes({ uid, veiculo, itens, onPronto }: { uid: string; veiculo: Veiculo; itens: ItemManutencao[]; onPronto: () => void }) {
  const km = hodometroAtual(veiculo)
  const [valores, setValores] = useState(() =>
    Object.fromEntries(
      itens.map((i) => {
        const iv = intervaloDe(i, veiculo)
        return [i.id, { km: iv.km ? String(iv.km) : '', dias: iv.dias ? String(iv.dias) : '' }]
      }),
    ),
  )
  const docIniciais = veiculo.documentos
  const [docs, setDocs] = useState({
    ipva: docIniciais?.ipva ? paraInputData(docIniciais.ipva) : '',
    licenciamento: docIniciais?.licenciamento ? paraInputData(docIniciais.licenciamento) : '',
    seguro: docIniciais?.seguro ? paraInputData(docIniciais.seguro) : '',
  })
  const [hodometro, setHodometro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const intervalos: Record<string, Intervalo> = {}
    for (const i of itens) {
      const v = valores[i.id]
      const kmN = v.km.trim() ? lerDecimal(v.km) : null
      const diasN = v.dias.trim() ? lerDecimal(v.dias) : null
      if ((kmN != null && !(kmN > 0)) || (diasN != null && !(diasN > 0))) return setErro(`Confira o intervalo de "${i.nome}".`)
      intervalos[i.id] = { km: kmN ? Math.round(kmN) : null, dias: diasN ? Math.round(diasN) : null }
    }
    const documentos: Documentos = {
      ipva: docs.ipva ? deInputData(docs.ipva) : null,
      licenciamento: docs.licenciamento ? deInputData(docs.licenciamento) : null,
      seguro: docs.seguro ? deInputData(docs.seguro) : null,
    }
    const odo = hodometro.trim() ? lerDecimal(hodometro) : null
    if (odo != null && !(odo >= 0)) return setErro('Confira o km do hodômetro.')
    setErro(null)
    setSalvando(true)
    try {
      await salvarAjustesManutencao(uid, veiculo.id, { intervalos, documentos })
      if (odo != null) await definirHodometro(uid, veiculo, odo)
      onPronto()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form className="cartao formulario formulario--estreito" onSubmit={salvar}>
      <div>
        <p className="sobretitulo">Manutenção</p>
        <h1 className="titulo">Lembretes</h1>
        <p className="texto-suave">O que vencer primeiro (km ou tempo) dispara o aviso. Deixe em branco para não usar.</p>
      </div>

      <Campo
        rotulo="Hodômetro (km total do painel)"
        inputMode="numeric"
        sufixo="km"
        placeholder={km != null ? String(km) : 'Ex.: 12500'}
        value={hodometro}
        onChange={(e) => setHodometro(e.target.value)}
        ajuda={km != null ? `O app calcula ${kmTexto(km)} agora. Corrija se estiver diferente do painel.` : 'Necessário para os lembretes por km.'}
      />

      <div className="intervalos">
        {itens.map((i) => (
          <div key={i.id} className="intervalos__linha">
            <span className="intervalos__nome">{i.nome}</span>
            <Campo
              id={`km-${i.id}`}
              rotulo="A cada"
              inputMode="numeric"
              sufixo="km"
              placeholder="—"
              value={valores[i.id].km}
              onChange={(e) => setValores((v) => ({ ...v, [i.id]: { ...v[i.id], km: e.target.value } }))}
            />
            <Campo
              id={`dias-${i.id}`}
              rotulo="ou a cada"
              inputMode="numeric"
              sufixo="dias"
              placeholder="—"
              value={valores[i.id].dias}
              onChange={(e) => setValores((v) => ({ ...v, [i.id]: { ...v[i.id], dias: e.target.value } }))}
            />
          </div>
        ))}
      </div>

      <h2 className="subtitulo">Vencimento dos documentos</h2>
      <div className="grade-campos">
        <Campo rotulo="IPVA" type="date" value={docs.ipva} onChange={(e) => setDocs((d) => ({ ...d, ipva: e.target.value }))} />
        <Campo rotulo="Licenciamento" type="date" value={docs.licenciamento} onChange={(e) => setDocs((d) => ({ ...d, licenciamento: e.target.value }))} />
        <Campo rotulo="Seguro" type="date" value={docs.seguro} onChange={(e) => setDocs((d) => ({ ...d, seguro: e.target.value }))} />
      </div>

      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <span className="acoes__espaco" />
        <button type="button" className="botao botao--fantasma" onClick={onPronto}>Cancelar</button>
        <button className="botao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </form>
  )
}

function FotoEditor({
  atual,
  onSalvar,
  onCancelar,
  onRemover,
}: {
  atual: FotoSalva | null
  onSalvar: (f: FotoSalva) => Promise<void>
  onCancelar: () => void
  onRemover: () => Promise<void>
}) {
  const [dados, setDados] = useState<string | null>(atual?.dados ?? null)
  const [frente, setFrente] = useState<'esq' | 'dir'>(atual?.frente ?? 'dir')
  const [previa, setPrevia] = useState<{ chave: string; url: string; r: FotoPronta } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const chave = dados ? `${frente}:${dados.length}` : null

  useEffect(() => {
    if (!dados || !chave) return
    let vivo = true
    recortarFoto({ dados, frente })
      .then((r) => vivo && setPrevia({ chave, url: r.canvas.toDataURL('image/png'), r }))
      .catch(() => vivo && setErro('Não foi possível ler essa foto.'))
    return () => {
      vivo = false
    }
  }, [dados, frente, chave])

  const p = previa && previa.chave === chave ? previa : null
  const recorteRuim = p != null && (p.r.cobertura < 0.04 || p.r.cobertura > 0.9)

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    setErro(null)
    try {
      setDados(await reduzirFoto(arquivo))
    } catch {
      setErro('Não foi possível abrir essa imagem.')
    }
  }

  async function agir(f: () => Promise<void>) {
    setOcupado(true)
    setErro(null)
    try {
      await f()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setOcupado(false)
    }
  }

  return (
    <div className="foto-editor">
      <div className="foto-editor__dicas">
        <strong>Foto da sua moto</strong>
        <span>Tire de lado, com a moto inteira e um fundo liso (parede ou muro). O app tira o fundo e transforma em holograma.</span>
      </div>
      <div className="foto-editor__corpo">
        <div className="foto-editor__previa">
          {p ? <img src={p.url} alt="Prévia da moto sem o fundo" /> : <span className="texto-suave">{dados ? 'Recortando…' : 'Nenhuma foto escolhida'}</span>}
        </div>
        <div className="foto-editor__acoes">
          <label className="botao botao--secundario">
            <Icone nome="camera" /> {dados ? 'Escolher outra' : 'Escolher foto'}
            <input type="file" accept="image/*" className="visualmente-oculto" onChange={(e) => escolher(e.target.files?.[0])} />
          </label>
          {dados && (
            <div className="alternador" role="tablist" aria-label="Para que lado está a frente da moto">
              <button type="button" role="tab" aria-selected={frente === 'esq'} onClick={() => setFrente('esq')}>← Frente</button>
              <button type="button" role="tab" aria-selected={frente === 'dir'} onClick={() => setFrente('dir')}>Frente →</button>
            </div>
          )}
          {dados && <span className="texto-suave">Marque para que lado a frente da moto está virada na foto.</span>}
          {recorteRuim && (
            <div className="aviso aviso--forte">
              <Icone nome="alerta" />
              <span>O fundo não saiu direito. Uma foto com fundo mais liso fica melhor.</span>
            </div>
          )}
        </div>
      </div>
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        {atual && (
          <button type="button" className="botao botao--fantasma botao--perigo-texto" disabled={ocupado} onClick={() => agir(onRemover)}>
            <Icone nome="lixo" /> Tirar foto
          </button>
        )}
        <span className="acoes__espaco" />
        <button type="button" className="botao botao--fantasma" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="botao" disabled={!dados || !p || ocupado} onClick={() => dados && agir(() => onSalvar({ dados, frente }))}>
          {ocupado ? 'Salvando…' : 'Usar no holograma'}
        </button>
      </div>
    </div>
  )
}
