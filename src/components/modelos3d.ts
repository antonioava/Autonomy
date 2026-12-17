import * as THREE from 'three'
import type { Peca, TipoVeiculo } from '../lib/manutencao'
import { estiloMoto, montarMoto } from './modeloMoto'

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
  /** Giro máximo para cada lado (radianos). Sem valor, gira a volta inteira. */
  limiteGiro?: number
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

export type Construtor = {
  add: (
    peca: Peca | 'base',
    geo: THREE.BufferGeometry,
    pos?: [number, number, number],
    rot?: [number, number, number],
    escala?: [number, number, number],
    anguloBordas?: number,
  ) => THREE.Mesh
  tubo: (peca: Peca | 'base', de: [number, number, number], ate: [number, number, number], raio: number) => void
  /** Grupo onde ficam as peças do veículo */
  grupo: THREE.Group
}

export function iniciar() {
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
    grupo: veiculo,
    add(peca, geo, pos = [0, 0, 0], rot = [0, 0, 0], escala = [1, 1, 1], anguloBordas = 25) {
      const m = mat(peca)
      const malha = new THREE.Mesh(geo, m.preench)
      malha.position.set(...pos)
      malha.rotation.set(...rot)
      malha.scale.set(...escala)
      const bordas = new THREE.EdgesGeometry(geo, anguloBordas)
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

export function montarModelo(tipo: TipoVeiculo, nome = ''): Modelo {
  return tipo === 'moto' ? montarMoto(estiloMoto(nome)) : carro()
}

const vertFoto = /* glsl */ `
  varying vec2 vUv;
  varying float vAltura;
  void main() {
    vUv = uv;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vAltura = mundo.y;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`

const fragFoto = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uTexel;
  uniform float uTempo;
  uniform float uCamada;
  uniform float uSoBordas;
  varying vec2 vUv;
  varying float vAltura;
  float lum(vec2 p) { vec4 t = texture2D(uMapa, p); return dot(t.rgb, vec3(0.3, 0.59, 0.11)) * t.a; }
  void main() {
    vec4 t = texture2D(uMapa, vUv);
    float l = dot(t.rgb, vec3(0.3, 0.59, 0.11));
    float tl = lum(vUv + uTexel * vec2(-1.0, 1.0)), tc = lum(vUv + uTexel * vec2(0.0, 1.0)), tr = lum(vUv + uTexel * vec2(1.0, 1.0));
    float ml = lum(vUv + uTexel * vec2(-1.0, 0.0)), mr = lum(vUv + uTexel * vec2(1.0, 0.0));
    float bl = lum(vUv + uTexel * vec2(-1.0, -1.0)), bc = lum(vUv + uTexel * vec2(0.0, -1.0)), br = lum(vUv + uTexel * vec2(1.0, -1.0));
    float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    float gy = -bl - 2.0 * bc - br + tl + 2.0 * tc + tr;
    float borda = clamp(length(vec2(gx, gy)) * 1.6, 0.0, 1.0);
    float varredura = smoothstep(0.7, 1.0, sin(vAltura * 90.0 - uTempo * 5.0) * 0.5 + 0.5);
    float onda = smoothstep(0.0, 0.06, 0.06 - abs(fract(vAltura * 0.6 - uTempo * 0.35) - 0.5));
    vec3 neon = vec3(0.13, 0.89, 1.0);
    float corpo = (0.34 + l * 0.6) * (1.0 - uSoBordas);
    vec3 cor = neon * (corpo + borda * 2.2) + vec3(1.0) * borda * 0.6 + neon * onda * 0.8;
    float a = t.a * (corpo + borda * 1.8 + varredura * 0.12 + onda * 0.6) * uCamada;
    gl_FragColor = vec4(cor, clamp(a, 0.0, 1.0));
  }
`

/** Holograma feito a partir da foto da moto (já sem fundo e com a frente para a direita) */
export function montarFoto(foto: HTMLCanvasElement): Modelo {
  const base = iniciar()
  const { c } = base
  const textura = new THREE.CanvasTexture(foto)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = 4
  const proporcao = foto.height / foto.width
  const largura = proporcao > 0.75 ? 1.65 / proporcao : 2.2
  const altura = largura * proporcao
  const y0 = 0.06
  const plano = new THREE.PlaneGeometry(largura, altura)
  const materiais: THREE.ShaderMaterial[] = []
  for (const [z, camada, soBordas] of [
    [-0.09, 0.32, 1],
    [-0.045, 0.45, 1],
    [0, 1, 0],
    [0.045, 0.3, 1],
  ] as const) {
    const m = new THREE.ShaderMaterial({
      vertexShader: vertFoto,
      fragmentShader: fragFoto,
      uniforms: {
        uMapa: { value: textura },
        uTexel: { value: new THREE.Vector2(1 / foto.width, 1 / foto.height) },
        uTempo: { value: 0 },
        uCamada: { value: camada },
        uSoBordas: { value: soBordas },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
    materiais.push(m)
    const malha = new THREE.Mesh(plano, m)
    malha.position.set(0, y0 + altura / 2, z)
    c.grupo.add(malha)
  }

  // Pontos de cada peça, em fração da largura/altura da moto (frente à direita)
  const pos = (u: number, v: number, z = 0.06) => new THREE.Vector3((u - 0.5) * largura, y0 + v * altura, z)
  const ancoras = new Map<Peca, THREE.Vector3>([
    ['motor', pos(0.5, 0.32)],
    ['corrente', pos(0.3, 0.24)],
    ['bateria', pos(0.4, 0.58)],
    ['pneus', pos(0.84, 0.08)],
    ['freios', pos(0.17, 0.2)],
    ['suspensao', pos(0.76, 0.5)],
  ])
  for (const [peca, p] of ancoras) {
    c.add(peca, new THREE.TorusGeometry(0.06, 0.008, 6, 28), [p.x, p.y, p.z])
    c.add(peca, new THREE.SphereGeometry(0.022, 12, 8), [p.x, p.y, p.z])
  }

  return {
    raiz: base.raiz,
    ancoras,
    clicaveis: base.clicaveis,
    meiaAltura: Math.max(0.75, (altura + y0) / 2 + 0.05),
    meiaLargura: largura / 2 + 0.1,
    limiteGiro: 0.75,
    animar(t) {
      base.animar(t)
      for (const m of materiais) m.uniforms.uTempo.value = t
    },
    pintar: base.pintar,
    descartar() {
      base.descartar()
      plano.dispose()
      textura.dispose()
      for (const m of materiais) m.dispose()
    },
  }
}
