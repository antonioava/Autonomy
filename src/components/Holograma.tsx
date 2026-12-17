import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { coresEstado, type Peca, type SituacaoPeca, type TipoVeiculo } from '../lib/manutencao'
import { montarFoto, montarModelo, type Modelo } from './modelos3d'

type Props = {
  tipo: TipoVeiculo
  /** Nome do veículo, usado para escolher o estilo do modelo 3D */
  nome?: string
  /** Foto já sem fundo: quando existe, o holograma é feito a partir dela */
  foto?: HTMLCanvasElement | null
  pecas: SituacaoPeca[]
  selecionada: Peca | null
  onSelecionar: (p: Peca) => void
  /** Conteúdo de cada cartão do mapa mental */
  textoCartao: (p: SituacaoPeca) => { linha1: string; linha2: string }
}

const ESQUERDA: Peca[] = ['motor', 'corrente', 'bateria']
const DIREITA: Peca[] = ['pneus', 'freios', 'suspensao']
/** Largura a partir da qual os cartões aparecem em volta do holograma */
const LARGURA_MAPA = 760

export default function Holograma({ tipo, nome = '', foto = null, pecas, selecionada, onSelecionar, textoCartao }: Props) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const linhasRef = useRef<Map<Peca, SVGPolylineElement>>(new Map())
  const pontosRef = useRef<Map<Peca, SVGCircleElement>>(new Map())
  const marcadoresRef = useRef<Map<Peca, HTMLButtonElement>>(new Map())
  const cartoesRef = useRef<Map<Peca, HTMLButtonElement>>(new Map())
  const modeloRef = useRef<Modelo | null>(null)
  const selecionarRef = useRef(onSelecionar)
  const [largo, setLargo] = useState(false)
  const [mexeu, setMexeu] = useState(false)
  const largoRef = useRef(false)

  useLayoutEffect(() => {
    selecionarRef.current = onSelecionar
  })

  // Cena 3D: monta uma vez por tipo de veículo
  useEffect(() => {
    const caixa = caixaRef.current!
    const canvas = canvasRef.current!
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch {
      caixa.classList.add('holograma--sem-3d')
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)

    const cena = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    const alvo = new THREE.Vector3(0, 0.62, 0)
    const modelo = foto ? montarFoto(foto) : montarModelo(tipo, nome)
    const limite = modelo.limiteGiro
    modeloRef.current = modelo
    cena.add(modelo.raiz)

    // Giro com inércia, estilo lobby de jogo
    let yaw = limite ? -0.35 : -0.6
    let fase = -0.5
    let pitch = 0.22
    let vel = 0
    let arrastando = false
    let ultimoX = 0
    let ultimoY = 0
    let inicioX = 0
    let inicioY = 0
    let ultimoToque = -1e9
    let distancia = 5
    let zoom = 1

    function ajustar() {
      const w = caixa.clientWidth
      const h = caixa.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const eLargo = w >= LARGURA_MAPA
      const fracao = eLargo ? 0.46 : 0.92
      distancia = Math.max(modelo.meiaAltura / (t * 0.82), modelo.meiaLargura / (t * camera.aspect * fracao))
      camera.updateProjectionMatrix()
      largoRef.current = eLargo
      setLargo(eLargo)
    }
    const ro = new ResizeObserver(ajustar)
    ro.observe(caixa)
    ajustar()

    const raycaster = new THREE.Raycaster()
    const ponteiro = new THREE.Vector2()

    function pegarPeca(x: number, y: number): Peca | null {
      const r = canvas.getBoundingClientRect()
      ponteiro.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
      raycaster.setFromCamera(ponteiro, camera)
      const hit = raycaster.intersectObjects(modelo.clicaveis, false)[0]
      return (hit?.object.userData.peca as Peca | undefined) ?? null
    }

    function aoDescer(e: PointerEvent) {
      focado = true
      arrastando = true
      ultimoX = inicioX = e.clientX
      ultimoY = inicioY = e.clientY
      vel = 0
      canvas.setPointerCapture(e.pointerId)
      caixa.classList.add('holograma--arrastando')
    }
    function aoMover(e: PointerEvent) {
      if (!arrastando) {
        if (e.pointerType === 'mouse') canvas.style.cursor = pegarPeca(e.clientX, e.clientY) ? 'pointer' : 'grab'
        return
      }
      const dx = e.clientX - ultimoX
      const dy = e.clientY - ultimoY
      ultimoX = e.clientX
      ultimoY = e.clientY
      vel = dx * 0.009
      yaw += vel
      if (limite) yaw = THREE.MathUtils.clamp(yaw, -limite, limite)
      if (e.pointerType === 'mouse') pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.05, 0.75)
      ultimoToque = performance.now()
      if (Math.abs(e.clientX - inicioX) > 6) setMexeu(true)
    }
    function aoSubir(e: PointerEvent) {
      if (!arrastando) return
      arrastando = false
      caixa.classList.remove('holograma--arrastando')
      ultimoToque = performance.now()
      if (Math.hypot(e.clientX - inicioX, e.clientY - inicioY) < 6) {
        vel = 0
        const p = pegarPeca(e.clientX, e.clientY)
        if (p) selecionarRef.current(p)
      }
    }
    // Zoom pela roda do mouse só depois de clicar no holograma (ou com pinça no trackpad),
    // para não atrapalhar quem só está rolando a página
    let focado = false
    const desfocar = () => (focado = false)
    function aoRolar(e: WheelEvent) {
      if (e.ctrlKey || focado) {
        e.preventDefault()
        zoom = THREE.MathUtils.clamp(zoom * (1 + e.deltaY * 0.0012), 0.6, 1.35)
        ultimoToque = performance.now()
      }
    }
    canvas.addEventListener('pointerdown', aoDescer)
    canvas.addEventListener('pointermove', aoMover)
    canvas.addEventListener('pointerup', aoSubir)
    canvas.addEventListener('pointercancel', aoSubir)
    canvas.addEventListener('wheel', aoRolar, { passive: false })
    canvas.addEventListener('pointerleave', desfocar)

    let visivel = true
    const io = new IntersectionObserver(([e]) => (visivel = e.isIntersecting))
    io.observe(caixa)

    const v = new THREE.Vector3()
    const relogio = new THREE.Timer()
    let quadro = 0

    function desenhar() {
      quadro = requestAnimationFrame(desenhar)
      if (!visivel || document.hidden) return
      relogio.update()
      const dt = Math.min(relogio.getDelta(), 0.05)
      const t = relogio.getElapsed()

      if (!arrastando) {
        const parado = performance.now() - ultimoToque > 2500
        if (limite) {
          // Foto: balança de um lado para o outro em vez de dar a volta
          if (parado && !reduzido) {
            fase += dt * 0.35
            yaw = THREE.MathUtils.lerp(yaw, Math.sin(fase) * limite * 0.7, 0.03)
            vel = 0
          } else {
            vel *= 0.94
            yaw += vel * (dt * 60)
            if (Math.abs(yaw) > limite) {
              yaw = Math.sign(yaw) * limite
              vel = 0
            }
            fase = Math.asin(THREE.MathUtils.clamp(yaw / (limite * 0.7), -1, 1))
          }
        } else {
          const auto = reduzido ? 0 : 0.0035
          vel = parado ? THREE.MathUtils.lerp(vel, auto, 0.02) : vel * 0.94
          yaw += vel * (dt * 60)
        }
      }
      modelo.raiz.rotation.y = yaw
      const d = distancia * zoom
      camera.position.set(0, alvo.y + Math.sin(pitch) * d, Math.cos(pitch) * d)
      camera.lookAt(alvo)
      modelo.animar(t)
      renderer.render(cena, camera)

      // Liga os cartões e marcadores às peças projetadas na tela
      const w = caixa.clientWidth
      const h = caixa.clientHeight
      modelo.raiz.updateMatrixWorld()
      for (const [peca, ancora] of modelo.ancoras) {
        v.copy(ancora).applyMatrix4(modelo.raiz.matrixWorld).project(camera)
        const x = (v.x * 0.5 + 0.5) * w
        const y = (-v.y * 0.5 + 0.5) * h
        const ponto = pontosRef.current.get(peca)
        ponto?.setAttribute('cx', String(x))
        ponto?.setAttribute('cy', String(y))
        const marcador = marcadoresRef.current.get(peca)
        if (marcador) {
          marcador.style.transform = `translate(${x}px, ${y}px)`
          marcador.classList.toggle('holo-marcador--esq', x > w * 0.6)
        }
        const linha = linhasRef.current.get(peca)
        const cartao = cartoesRef.current.get(peca)
        if (linha && cartao && largoRef.current) {
          const esquerda = ESQUERDA.includes(peca)
          const cx = esquerda ? cartao.offsetLeft + cartao.offsetWidth : cartao.offsetLeft
          const cy = cartao.offsetTop + cartao.offsetHeight / 2
          const cotovelo = cx + (esquerda ? 28 : -28)
          linha.setAttribute('points', `${cx},${cy} ${cotovelo},${cy} ${x},${y}`)
        }
      }
    }
    desenhar()

    return () => {
      cancelAnimationFrame(quadro)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointerdown', aoDescer)
      canvas.removeEventListener('pointermove', aoMover)
      canvas.removeEventListener('pointerup', aoSubir)
      canvas.removeEventListener('pointercancel', aoSubir)
      canvas.removeEventListener('wheel', aoRolar)
      canvas.removeEventListener('pointerleave', desfocar)
      modelo.descartar()
      modeloRef.current = null
      relogio.dispose()
      renderer.dispose()
    }
  }, [tipo, nome, foto])

  // Cores das peças conforme a situação da manutenção
  useEffect(() => {
    const m = modeloRef.current
    if (!m) return
    for (const p of pecas) m.pintar(p.peca, coresEstado[p.estado], p.estado === 'vencido', selecionada === null || selecionada === p.peca)
  }, [pecas, selecionada, tipo, nome, foto])

  const lado = (lista: Peca[]) =>
    lista
      .map((id) => pecas.find((p) => p.peca === id))
      .filter((p): p is SituacaoPeca => !!p)
      .map((p) => {
        const texto = textoCartao(p)
        return (
          <button
            key={p.peca}
            ref={(el) => {
              if (el) cartoesRef.current.set(p.peca, el)
              else cartoesRef.current.delete(p.peca)
            }}
            className={`holo-cartao holo-cartao--${p.estado} ${selecionada === p.peca ? 'holo-cartao--ativo' : ''}`}
            style={{ '--cor': coresEstado[p.estado] } as CSSProperties}
            onClick={() => onSelecionar(p.peca)}
          >
            <span className="holo-cartao__nome">
              <i /> {p.nome}
            </span>
            <span className="holo-cartao__linha1">{texto.linha1}</span>
            <span className="holo-cartao__linha2">{texto.linha2}</span>
          </button>
        )
      })

  return (
    <>
    <div ref={caixaRef} className={`holograma ${largo ? 'holograma--largo' : ''}`}>
      <div className="holograma__base" aria-hidden="true" />
      <canvas ref={canvasRef} className="holograma__canvas" aria-label="Holograma 3D do veículo. Arraste para girar." />
      <svg className="holograma__linhas" aria-hidden="true">
        {pecas.map((p) => (
          <g key={p.peca} style={{ '--cor': coresEstado[p.estado] } as CSSProperties} className={selecionada === p.peca ? 'ativo' : ''}>
            {largo && (
              <polyline
                ref={(el) => {
                  if (el) linhasRef.current.set(p.peca, el)
                  else linhasRef.current.delete(p.peca)
                }}
              />
            )}
            <circle
              r={largo ? 4 : 0}
              ref={(el) => {
                if (el) pontosRef.current.set(p.peca, el)
                else pontosRef.current.delete(p.peca)
              }}
            />
          </g>
        ))}
      </svg>
      {!largo &&
        pecas.map((p) => (
          <button
            key={p.peca}
            ref={(el) => {
              if (el) marcadoresRef.current.set(p.peca, el)
              else marcadoresRef.current.delete(p.peca)
            }}
            className={`holo-marcador ${selecionada === p.peca ? 'holo-marcador--ativo' : ''}`}
            style={{ '--cor': coresEstado[p.estado] } as CSSProperties}
            onClick={() => onSelecionar(p.peca)}
            aria-label={p.nome}
          >
            <span>{p.nome}</span>
          </button>
        ))}
      {largo && (
        <>
          <div className="holograma__coluna holograma__coluna--esq">{lado(ESQUERDA)}</div>
          <div className="holograma__coluna holograma__coluna--dir">{lado(DIREITA)}</div>
        </>
      )}
      <span className={`holograma__dica ${mexeu ? 'holograma__dica--some' : ''}`}>⟲ Arraste para girar</span>
    </div>
    {!largo && (
      <div className="holo-pilulas" role="list">
        {pecas.map((p) => (
          <button
            key={p.peca}
            role="listitem"
            className={`holo-pilula ${selecionada === p.peca ? 'holo-pilula--ativa' : ''}`}
            style={{ '--cor': coresEstado[p.estado] } as CSSProperties}
            onClick={() => onSelecionar(p.peca)}
            aria-pressed={selecionada === p.peca}
          >
            <i /> {p.nome}
          </button>
        ))}
      </div>
    )}
    </>
  )
}
