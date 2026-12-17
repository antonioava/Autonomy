import * as THREE from 'three'
import type { ModeloCatalogo } from '../lib/catalogo'
import type { Peca } from '../lib/manutencao'
import { montarCarro } from './modeloCarro'
import { montarMoto } from './modeloMoto'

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
  /** Linhas soltas (raios de roda, frisos): pares de pontos x,y,z */
  linhas: (peca: Peca | 'base', pontos: number[]) => void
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
    linhas(peca, pontos) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3))
      geometrias.push(geo)
      veiculo.add(new THREE.LineSegments(geo, mat(peca).linha))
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

export function montarModelo(modelo: ModeloCatalogo): Modelo {
  return modelo.tipo === 'moto' ? montarMoto(modelo.spec) : montarCarro(modelo.spec)
}


type Base = ReturnType<typeof iniciar>

/** Ajusta a escala para o veículo caber na plataforma e devolve o modelo pronto */
export function fechar(base: Base, ancoras: Map<Peca, THREE.Vector3>, comprimento: number, altura: number): Modelo {
  const escala = Math.min(1, 2.25 / comprimento)
  base.veiculo.scale.setScalar(escala)
  for (const a of ancoras.values()) a.multiplyScalar(escala)
  return {
    raiz: base.raiz,
    ancoras,
    clicaveis: base.clicaveis,
    meiaAltura: Math.max(0.72, (altura * escala) / 2 + 0.12),
    meiaLargura: (comprimento * escala) / 2 + 0.12,
    animar: base.animar,
    pintar: base.pintar,
    descartar: base.descartar,
  }
}
