import { useEffect, useMemo, useRef, useState } from 'react'
import { carros, motos } from '../lib/catalogo'

type Props = {
  tipo: 'moto' | 'carro'
  /** Modelo mostrado agora no holograma */
  atual: string
  onPrevia: (id: string) => void
  onCancelar: () => void
  onSalvar: (id: string) => Promise<void>
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Faixa estilo "garagem de jogo": escolhe o modelo e o holograma logo abaixo mostra a prévia */
export function SeletorModelo({ tipo, atual, onPrevia, onCancelar, onSalvar }: Props) {
  const lista = tipo === 'moto' ? motos : carros
  const marcas = useMemo(() => [...new Set(lista.map((m) => m.marca))], [lista])
  const [busca, setBusca] = useState('')
  const [marca, setMarca] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState(false)
  const trilhoRef = useRef<HTMLDivElement>(null)
  const caixaRef = useRef<HTMLDivElement>(null)

  // Ao abrir, mostra a faixa inteira (o holograma fica logo acima)
  useEffect(() => {
    caixaRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [])

  const filtrados = useMemo(() => {
    const q = semAcento(busca.trim())
    return lista.filter(
      (m) => (!marca || m.marca === marca) && (!q || semAcento(`${m.marca} ${m.nome} ${m.cc}`).includes(q)),
    )
  }, [lista, busca, marca])

  // Deixa o modelo escolhido à vista no trilho
  useEffect(() => {
    const el = trilhoRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [atual, marca])

  async function salvar() {
    setSalvando(true)
    setErro(false)
    try {
      await onSalvar(atual)
    } catch {
      setErro(true)
      setSalvando(false)
    }
  }

  return (
    <div ref={caixaRef} className="seletor-modelo" role="dialog" aria-label="Escolher modelo do holograma">
      <div className="seletor-modelo__topo">
        <div>
          <p className="sobretitulo seletor-modelo__sobre">Garagem</p>
          <h2 className="subtitulo">Escolha {tipo === 'moto' ? 'sua moto' : 'seu carro'}</h2>
        </div>
        <label className="seletor-modelo__busca">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          <input
            type="search"
            placeholder="Buscar modelo"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar modelo"
          />
        </label>
      </div>

      <div className="seletor-modelo__marcas" role="group" aria-label="Marcas">
        <button className={!marca ? 'ativo' : ''} onClick={() => setMarca(null)}>Todas</button>
        {marcas.map((m) => (
          <button key={m} className={marca === m ? 'ativo' : ''} onClick={() => setMarca(marca === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>

      <div className="seletor-modelo__trilho" ref={trilhoRef}>
        {filtrados.map((m) => (
          <button
            key={m.id}
            className="seletor-modelo__item"
            aria-pressed={m.id === atual}
            onClick={() => onPrevia(m.id)}
          >
            <span className="seletor-modelo__marca">{m.marca}</span>
            <strong>{m.nome}</strong>
            <span className="seletor-modelo__cc">{m.cc}</span>
          </button>
        ))}
        {filtrados.length === 0 && <p className="texto-suave seletor-modelo__vazio">Nenhum modelo encontrado.</p>}
      </div>

      {erro && <p className="erro">Não foi possível salvar. Verifique a internet e tente de novo.</p>}
      <div className="seletor-modelo__acoes">
        <span className="texto-suave seletor-modelo__dica">Toque num modelo para ver no holograma acima.</span>
        <button className="botao botao--secundario botao--mini" onClick={onCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button className="botao botao--mini" onClick={salvar} disabled={salvando}>
          {salvando ? 'Salvando…' : 'Usar este modelo'}
        </button>
      </div>
    </div>
  )
}
