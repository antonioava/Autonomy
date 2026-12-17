import * as THREE from 'three'
import type { Peca, TipoVeiculo } from '../lib/manutencao'

/**
 * Modelos 3D feitos só com formas simples (sem arquivos externos),
 * desenhados com um material de holograma: brilho nas bordas, linhas de varredura e contornos neon.
 */

export type Modelo = {
  raiz: THREE.Group
  /** Ponto de cada peça onde a linha do mapa mental se conecta */
  ancoras: Map<Peca, THREE.Vector3>
  /** Malhas que respondem a toque/clique */
  clicaveis: THREE.Object3D[]
  meiaAltura: number
  meiaLargura: number
  animar: (t: number) => void
  pintar: (peca: Peca, cor: string, pulsar: boolean, destaque: boolean) => void
  descartar: () => void
}

const NEON = '#22e4ff'

const vertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vVista;
  varying float vAltura;
  void main() {
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vAltura = mundo.y;
    vec4 vista = viewMatrix * mundo;
    vVista = -vista.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * vista;
  }
`

const fragment = /* glsl */ `
  uniform vec3 uCor;
  uniform float uTempo;
  uniform float uForca;
  uniform float uPulso;
  varying vec3 vNormal;
  varying vec3 vVista;
  varying float vAltura;
  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vVista))), 2.2);
    float varredura = smoothstep(0.75, 1.0, sin(vAltura * 70.0 - uTempo * 5.0) * 0.5 + 0.5);
    float onda = smoothstep(0.0, 0.08, 0.08 - abs(fract(vAltura * 0.6 - uTempo * 0.35) - 0.5));
    float pulso = 1.0 + uPulso * (0.6 * sin(uTempo * 6.0));
    float a = (0.05 + fresnel * 0.75 + varredura * 0.08 + onda * 0.5) * uForca * pulso;
    gl_FragColor = vec4(uCor * (0.6 + fresnel), clamp(a, 0.0, 1.0));
  }
`

type Material = { preench: THREE.ShaderMaterial; linha: THREE.LineBasicMaterial }

function criarMaterial(cor: string, forca = 1): Material {
  return {
    preench: new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uCor: { value: new THREE.Color(cor) },
        uTempo: { value: 0 },
        uForca: { value: forca },
        uPulso: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    linha: new THREE.LineBasicMaterial({
      color: cor,
      transparent: true,
      opacity: 0.85 * forca,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  }
}

type Construtor = {
  add: (
    peca: Peca | 'base',
    geo: THREE.BufferGeometry,
    pos?: [number, number, number],
    rot?: [number, number, number],
    escala?: [number, number, number],
  ) => THREE.Mesh
  tubo: (peca: Peca | 'base', de: [number, number, number], ate: [number, number, number], raio: number) => void
}

function iniciar() {
  const raiz = new THREE.Group()
  const veiculo = new THREE.Group()
  raiz.add(veiculo)
  const materiais = new Map<Peca | 'base', Material>()
  const geometrias: THREE.BufferGeometry[] = []
  const clicaveis: THREE.Object3D[] = []

  const mat = (peca: Peca | 'base') => {
    let m = materiais.get(peca)
    if (!m) {
      m = criarMaterial(NEON, peca === 'base' ? 0.55 : 1)
      materiais.set(peca, m)
    }
    return m
  }

  const c: Construtor = {
    add(peca, geo, pos = [0, 0, 0], rot = [0, 0, 0], escala = [1, 1, 1]) {
      const m = mat(peca)
      const malha = new THREE.Mesh(geo, m.preench)
      malha.position.set(...pos)
      malha.rotation.set(...rot)
      malha.scale.set(...escala)
      const bordas = new THREE.EdgesGeometry(geo, 25)
      geometrias.push(geo, bordas)
      malha.add(new THREE.LineSegments(bordas, m.linha))
      if (peca !== 'base') {
        malha.userData.peca = peca
        clicaveis.push(malha)
      }
      veiculo.add(malha)
      return malha
    },
    tubo(peca, de, ate, raio) {
      const a = new THREE.Vector3(...de)
      const b = new THREE.Vector3(...ate)
      const geo = new THREE.CylinderGeometry(raio, raio, a.distanceTo(b), 8, 1)
      const m = c.add(peca, geo, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2])
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    },
  }

  // Plataforma do projetor
  const plataforma = new THREE.Group()
  raiz.add(plataforma)
  const matAnel = new THREE.LineBasicMaterial({ color: NEON, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  const matAnel2 = new THREE.LineBasicMaterial({ color: '#ff2bd6', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  for (const [r, m, tracos] of [
    [1.25, matAnel, 0],
    [1.45, matAnel2, 48],
    [0.95, matAnel, 24],
  ] as const) {
    const pts: THREE.Vector3[] = []
    const n = 128
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r))
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geometrias.push(geo)
    const linha = tracos ? new THREE.LineSegments(geo, m) : new THREE.Line(geo, m)
    plataforma.add(linha)
  }
  // Disco de luz no chão
  const discoGeo = new THREE.CircleGeometry(1.25, 64)
  geometrias.push(discoGeo)
  const discoMat = new THREE.ShaderMaterial({
    uniforms: { uTempo: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTempo; varying vec2 vUv;
      void main(){ float d = distance(vUv, vec2(0.5)) * 2.0;
        float aneis = smoothstep(0.9, 1.0, sin(d * 30.0 - uTempo * 2.0) * 0.5 + 0.5) * 0.25;
        float a = (1.0 - d) * 0.22 + aneis * (1.0 - d);
        gl_FragColor = vec4(0.13, 0.89, 1.0, a); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const disco = new THREE.Mesh(discoGeo, discoMat)
  disco.rotation.x = -Math.PI / 2
  plataforma.add(disco)

  // Feixe de luz subindo do projetor
  const feixeGeo = new THREE.CylinderGeometry(1.15, 1.25, 1.6, 48, 1, true)
  geometrias.push(feixeGeo)
  const feixeMat = new THREE.ShaderMaterial({
    uniforms: { uTempo: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTempo; varying vec2 vUv;
      void main(){ float listras = 0.5 + 0.5 * sin(vUv.x * 160.0 + uTempo);
        float a = pow(1.0 - vUv.y, 2.5) * 0.10 * (0.6 + 0.4 * listras);
        gl_FragColor = vec4(0.13, 0.89, 1.0, a); }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  const feixe = new THREE.Mesh(feixeGeo, feixeMat)
  feixe.position.y = 0.8
  plataforma.add(feixe)

  // Partículas subindo
  const N = 120
  const posicoes = new Float32Array(N * 3)
  const sementes = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2
    const r = Math.sqrt(Math.random()) * 1.2
    posicoes.set([Math.cos(a) * r, Math.random() * 1.6, Math.sin(a) * r], i * 3)
    sementes[i] = Math.random()
  }
  const partGeo = new THREE.BufferGeometry()
  partGeo.setAttribute('position', new THREE.BufferAttribute(posicoes, 3))
  geometrias.push(partGeo)
  const partMat = new THREE.PointsMaterial({ color: NEON, size: 0.018, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
  const particulas = new THREE.Points(partGeo, partMat)
  plataforma.add(particulas)

  const cores = new Map<Peca | 'base', THREE.Color>()

  function animar(t: number) {
    for (const m of materiais.values()) m.preench.uniforms.uTempo.value = t
    discoMat.uniforms.uTempo.value = t
    feixeMat.uniforms.uTempo.value = t
    plataforma.rotation.y = -t * 0.15 - veiculo.parent!.rotation.y
    const p = partGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      p.setY(i, (sementes[i] * 1.6 + t * (0.12 + sementes[i] * 0.1)) % 1.6)
    }
    p.needsUpdate = true
    // Pequena oscilação de "sinal" do holograma
    veiculo.position.y = Math.sin(t * 1.4) * 0.015
    const falha = Math.sin(t * 13.0) > 0.995 ? 0.5 : 1
    for (const [peca, m] of materiais) {
      const base = peca === 'base' ? 0.55 : (m.linha.userData.forca as number | undefined) ?? 1
      m.linha.opacity = 0.85 * base * falha
    }
  }

  function pintar(peca: Peca, cor: string, pulsar: boolean, destaque: boolean) {
    const m = materiais.get(peca)
    if (!m) return
    const c = cores.get(peca) ?? new THREE.Color()
    c.set(cor)
    cores.set(peca, c)
    m.preench.uniforms.uCor.value.copy(c)
    m.linha.color.copy(c)
    m.preench.uniforms.uPulso.value = pulsar ? 1 : 0
    const forca = destaque ? 1.2 : 0.28
    m.preench.uniforms.uForca.value = forca
    m.linha.userData.forca = forca
  }

  function descartar() {
    for (const g of geometrias) g.dispose()
    for (const m of materiais.values()) {
      m.preench.dispose()
      m.linha.dispose()
    }
    matAnel.dispose()
    matAnel2.dispose()
    discoMat.dispose()
    feixeMat.dispose()
    partMat.dispose()
  }

  return { raiz, veiculo, c, clicaveis, animar, pintar, descartar }
}

function roda(c: Construtor, x: number, r: number, z: number, peca: Peca, largura = 0.07) {
  c.add('pneus', new THREE.TorusGeometry(r, largura, 10, 42), [x, r, z])
  c.add('base', new THREE.TorusGeometry(r * 0.72, 0.012, 6, 36), [x, r, z])
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI
    c.add('base', new THREE.BoxGeometry(r * 1.4, 0.012, 0.012), [x, r, z], [0, 0, a])
  }
  // disco de freio
  c.add(peca, new THREE.CylinderGeometry(r * 0.48, r * 0.48, 0.012, 32), [x, r, z + (z >= 0 ? 0.07 : -0.07)], [Math.PI / 2, 0, 0])
  c.add(peca, new THREE.BoxGeometry(0.08, 0.1, 0.05), [x + r * 0.35, r + r * 0.32, z + (z >= 0 ? 0.09 : -0.09)])
}

function moto(): Modelo {
  const { raiz, c, clicaveis, animar, pintar, descartar } = iniciar()
  const r = 0.33
  const fx = 0.78
  const tx = -0.72

  // Rodas, freios
  roda(c, fx, r, 0, 'freios')
  roda(c, tx, r, 0, 'freios')

  // Suspensão: garfo dianteiro e amortecedor traseiro
  c.tubo('suspensao', [fx, r, 0.08], [0.55, 1.02, 0.08], 0.03)
  c.tubo('suspensao', [fx, r, -0.08], [0.55, 1.02, -0.08], 0.03)
  c.tubo('suspensao', [-0.28, 0.5, 0.07], [-0.12, 0.86, 0.07], 0.035)
  c.add('suspensao', new THREE.TorusGeometry(0.045, 0.01, 6, 16), [-0.2, 0.68, 0.07], [Math.PI / 2, 0, 0.4])

  // Motor
  c.add('motor', new THREE.BoxGeometry(0.42, 0.3, 0.26), [0.05, 0.5, 0])
  c.add('motor', new THREE.BoxGeometry(0.2, 0.26, 0.22), [0.17, 0.74, 0], [0, 0, -0.35])
  for (let i = 0; i < 4; i++) {
    c.add('motor', new THREE.BoxGeometry(0.26, 0.012, 0.28), [0.2 - i * 0.012, 0.66 + i * 0.05, 0], [0, 0, -0.35])
  }
  // Escapamento
  c.tubo('motor', [0.24, 0.62, 0.1], [0.28, 0.38, 0.16], 0.03)
  c.tubo('motor', [0.28, 0.38, 0.16], [-0.3, 0.36, 0.16], 0.03)
  c.add('motor', new THREE.CylinderGeometry(0.065, 0.055, 0.42, 14), [-0.5, 0.46, 0.17], [0, 0, Math.PI / 2 - 0.3])

  // Corrente e coroa/pinhão
  c.add('corrente', new THREE.CylinderGeometry(0.15, 0.15, 0.015, 24), [tx, r, -0.1], [Math.PI / 2, 0, 0])
  c.add('corrente', new THREE.CylinderGeometry(0.06, 0.06, 0.015, 16), [-0.08, 0.46, -0.1], [Math.PI / 2, 0, 0])
  const curva = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.08, 0.52, -0.1),
      new THREE.Vector3(-0.4, 0.52, -0.1),
      new THREE.Vector3(tx, r + 0.15, -0.1),
      new THREE.Vector3(tx - 0.15, r, -0.1),
      new THREE.Vector3(tx, r - 0.15, -0.1),
      new THREE.Vector3(-0.4, 0.38, -0.1),
      new THREE.Vector3(-0.08, 0.4, -0.1),
      new THREE.Vector3(-0.02, 0.46, -0.1),
    ],
    true,
  )
  c.add('corrente', new THREE.TubeGeometry(curva, 80, 0.012, 6, true))

  // Balança traseira
  c.tubo('base', [tx, r, 0.09], [-0.12, 0.46, 0.09], 0.025)
  c.tubo('base', [tx, r, -0.09], [-0.12, 0.46, -0.09], 0.025)

  // Quadro
  c.tubo('base', [0.55, 1.0, 0], [0.05, 0.66, 0], 0.03)
  c.tubo('base', [0.55, 0.98, 0], [-0.15, 0.88, 0], 0.03)
  c.tubo('base', [-0.15, 0.88, 0], [-0.75, 0.96, 0], 0.025)
  c.tubo('base', [-0.15, 0.88, 0], [-0.12, 0.46, 0], 0.03)

  // Tanque, banco, rabeta
  c.add('base', new THREE.SphereGeometry(1, 20, 12), [0.2, 1.02, 0], [0, 0, -0.12], [0.34, 0.15, 0.19])
  c.add('base', new THREE.CapsuleGeometry(0.08, 0.5, 4, 12), [-0.32, 0.98, 0], [0, 0, Math.PI / 2 + 0.08], [1, 1, 1.4])
  c.add('base', new THREE.ConeGeometry(0.1, 0.3, 12), [-0.72, 1.02, 0], [0, 0, Math.PI / 2 + 0.15])

  // Para-lamas
  c.add('base', new THREE.TorusGeometry(r + 0.07, 0.016, 6, 24, Math.PI * 0.55), [fx, r, 0], [0, 0, Math.PI * 0.22])
  c.add('base', new THREE.TorusGeometry(r + 0.07, 0.016, 6, 24, Math.PI * 0.4), [tx, r, 0], [0, 0, Math.PI * 0.42])
  // Carenagem lateral
  c.add('base', new THREE.BoxGeometry(0.34, 0.16, 0.2), [-0.5, 0.88, 0], [0, 0, 0.12])

  // Guidão, painel e farol
  c.tubo('base', [0.52, 1.14, -0.34], [0.52, 1.14, 0.34], 0.018)
  c.tubo('base', [0.55, 1.02, 0], [0.52, 1.14, 0], 0.025)
  c.add('bateria', new THREE.SphereGeometry(0.09, 16, 10), [0.66, 1.0, 0], [0, 0, 0], [0.7, 1, 1])
  c.add('bateria', new THREE.BoxGeometry(0.06, 0.06, 0.12), [0.5, 1.2, 0])
  // Bateria embaixo do banco
  c.add('bateria', new THREE.BoxGeometry(0.16, 0.12, 0.12), [-0.3, 0.78, 0])
  c.add('bateria', new THREE.BoxGeometry(0.06, 0.04, 0.04), [-0.75, 0.92, 0.06])

  return {
    raiz,
    ancoras: new Map<Peca, THREE.Vector3>([
      ['motor', new THREE.Vector3(0.05, 0.5, 0.13)],
      ['corrente', new THREE.Vector3(-0.4, 0.45, -0.1)],
      ['bateria', new THREE.Vector3(-0.3, 0.78, 0.06)],
      ['pneus', new THREE.Vector3(fx + r * 0.75, r + r * 0.6, 0)],
      ['freios', new THREE.Vector3(fx, r, 0.07)],
      ['suspensao', new THREE.Vector3(0.66, 0.68, 0.08)],
    ]),
    clicaveis,
    meiaAltura: 0.75,
    meiaLargura: 1.25,
    animar,
    pintar,
    descartar,
  }
}

function carro(): Modelo {
  const { raiz, c, clicaveis, animar, pintar, descartar } = iniciar()
  const r = 0.22
  const fx = 0.68
  const tx = -0.66
  const z = 0.45

  for (const x of [fx, tx]) for (const lado of [z, -z]) roda(c, x, r, lado, 'freios', 0.07)

  // Carroceria: perfil lateral extrudado
  const perfil = new THREE.Shape()
  const pts: [number, number][] = [
    [-1.05, 0.25], [1.08, 0.25], [1.1, 0.48], [1.0, 0.6], [0.45, 0.68], [0.18, 0.98],
    [-0.5, 1.0], [-0.85, 0.74], [-1.07, 0.68],
  ]
  perfil.moveTo(...pts[0])
  for (const p of pts.slice(1)) perfil.lineTo(...p)
  perfil.closePath()
  const corpo = new THREE.ExtrudeGeometry(perfil, { depth: 0.9, bevelEnabled: false })
  corpo.translate(0, 0, -0.45)
  c.add('base', corpo)
  // Vidros
  c.add('base', new THREE.PlaneGeometry(0.62, 0.22), [-0.15, 0.85, 0.452])
  c.add('base', new THREE.PlaneGeometry(0.62, 0.22), [-0.15, 0.85, -0.452])

  // Motor no capô
  c.add('motor', new THREE.BoxGeometry(0.4, 0.26, 0.5), [0.7, 0.44, 0])
  c.add('motor', new THREE.BoxGeometry(0.3, 0.06, 0.4), [0.7, 0.6, 0])
  // Correia
  c.add('corrente', new THREE.TorusGeometry(0.1, 0.012, 6, 24), [0.7, 0.45, 0.3], [0, 0, 0], [1, 1.6, 1])
  // Bateria
  c.add('bateria', new THREE.BoxGeometry(0.16, 0.12, 0.12), [0.95, 0.48, -0.28])
  c.add('bateria', new THREE.SphereGeometry(0.06, 12, 8), [1.07, 0.5, 0.33], [0, 0, 0], [0.5, 1, 1.4])
  c.add('bateria', new THREE.SphereGeometry(0.06, 12, 8), [1.07, 0.5, -0.33], [0, 0, 0], [0.5, 1, 1.4])
  // Suspensão
  for (const x of [fx, tx])
    for (const lado of [z - 0.12, -(z - 0.12)]) {
      c.tubo('suspensao', [x, r, lado], [x, 0.55, lado], 0.025)
      for (let i = 0; i < 4; i++) c.add('suspensao', new THREE.TorusGeometry(0.04, 0.008, 6, 14), [x, 0.3 + i * 0.06, lado], [Math.PI / 2, 0, 0])
    }

  return {
    raiz,
    ancoras: new Map<Peca, THREE.Vector3>([
      ['motor', new THREE.Vector3(0.7, 0.5, 0.2)],
      ['corrente', new THREE.Vector3(0.7, 0.45, 0.31)],
      ['bateria', new THREE.Vector3(0.95, 0.48, -0.28)],
      ['pneus', new THREE.Vector3(fx + r, r + 0.1, z)],
      ['freios', new THREE.Vector3(tx, r, z + 0.07)],
      ['suspensao', new THREE.Vector3(fx, 0.45, -(z - 0.12))],
    ]),
    clicaveis,
    meiaAltura: 0.72,
    meiaLargura: 1.3,
    animar,
    pintar,
    descartar,
  }
}

export function montarModelo(tipo: TipoVeiculo): Modelo {
  return tipo === 'moto' ? moto() : carro()
}
