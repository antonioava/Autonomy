import type { ReactNode } from 'react'
import type { User } from 'firebase/auth'
import type { Veiculo } from '../lib/calculo'
import { Icone, type NomeIcone } from './Icone'

export type Aba = 'painel' | 'abastecer' | 'historico' | 'manutencao' | 'veiculos'

const abas: { id: Aba; rotulo: string; curto?: string; icone: NomeIcone }[] = [
  { id: 'painel', rotulo: 'Painel', icone: 'painel' },
  { id: 'abastecer', rotulo: 'Abastecer', icone: 'bomba' },
  { id: 'historico', rotulo: 'Histórico', icone: 'historico' },
  { id: 'manutencao', rotulo: 'Manutenção', curto: 'Serviços', icone: 'chave' },
  { id: 'veiculos', rotulo: 'Veículos', icone: 'carro' },
]

type Props = {
  usuario: User
  aba: Aba
  onAba: (a: Aba) => void
  veiculos: Veiculo[]
  selecionado?: string
  onSelecionar: (id: string) => void
  onSair: () => void
  semNavegacao?: boolean
  /** Quantos itens de manutenção estão vencidos ou chegando */
  alertas?: number
  children: ReactNode
}

const base = import.meta.env.BASE_URL

export function Estrutura({ usuario, aba, onAba, veiculos, selecionado, onSelecionar, onSair, semNavegacao, alertas = 0, children }: Props) {
  const iniciais = (usuario.displayName ?? usuario.email ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const seletor =
    veiculos.length > 0 ? (
      <label className="seletor">
        <span className="visualmente-oculto">Veículo</span>
        <Icone nome="carro" />
        <select value={selecionado} onChange={(e) => onSelecionar(e.target.value)}>
          {veiculos.map((v) => (
            <option key={v.id} value={v.id}>{v.nome}</option>
          ))}
        </select>
      </label>
    ) : null

  const avatar = usuario.photoURL ? (
    <img src={usuario.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />
  ) : (
    <span className="avatar avatar--letras">{iniciais}</span>
  )

  return (
    <div className={`estrutura ${semNavegacao ? 'estrutura--simples' : ''}`}>
      <aside className="lateral">
        <div className="marca">
          <img src={`${base}icon-192.png`} alt="" width={32} height={32} />
          <span>Autonomy</span>
        </div>
        {!semNavegacao && seletor}
        {!semNavegacao && (
          <nav className="lateral__nav" aria-label="Principal">
            {abas.map((a) => (
              <button key={a.id} className="lateral__item" aria-current={aba === a.id ? 'page' : undefined} onClick={() => onAba(a.id)}>
                <Icone nome={a.icone} /> {a.rotulo}
                {a.id === 'manutencao' && alertas > 0 && <span className="contador">{alertas}</span>}
              </button>
            ))}
          </nav>
        )}
        {semNavegacao && (
          <p className="lateral__dica">Cadastre seu primeiro veículo para liberar o painel, o abastecimento e o histórico.</p>
        )}
        <div className="lateral__usuario">
          {avatar}
          <span className="lateral__nome">{usuario.displayName ?? usuario.email}</span>
          <button className="botao-icone" onClick={onSair} aria-label="Sair">
            <Icone nome="sair" />
          </button>
        </div>
      </aside>

      <header className="topo">
        <div className="marca">
          <img src={`${base}icon-192.png`} alt="" width={28} height={28} />
          <span>Autonomy</span>
        </div>
        {!semNavegacao && seletor}
        <button className="botao-icone topo__sair" onClick={onSair} aria-label="Sair" title="Sair">
          <Icone nome="sair" />
        </button>
      </header>

      <main className="conteudo">{children}</main>

      {!semNavegacao && (
        <nav className="abas" aria-label="Principal">
          {abas.map((a) => (
            <button key={a.id} className="abas__item" aria-current={aba === a.id ? 'page' : undefined} onClick={() => onAba(a.id)}>
              <Icone nome={a.icone} tamanho={22} />
              {a.id === 'manutencao' && alertas > 0 && <span className="contador contador--aba">{alertas}</span>}
              <span>{a.curto ?? a.rotulo}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
