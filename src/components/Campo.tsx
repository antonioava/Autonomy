import type { InputHTMLAttributes, ReactNode } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string
  sufixo?: string
  ajuda?: ReactNode
}

export function Campo({ rotulo, sufixo, ajuda, id, ...resto }: Props) {
  const campoId = id ?? `campo-${rotulo.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <label className="campo" htmlFor={campoId}>
      <span className="campo__rotulo">{rotulo}</span>
      <span className="campo__caixa">
        <input id={campoId} {...resto} />
        {sufixo && <span className="campo__sufixo">{sufixo}</span>}
      </span>
      {ajuda && <span className="campo__ajuda">{ajuda}</span>}
    </label>
  )
}
