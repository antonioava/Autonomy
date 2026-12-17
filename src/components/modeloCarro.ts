import * as THREE from 'three'
import type { Carroceria, SpecCarro } from '../lib/catalogo'
import type { Peca } from '../lib/manutencao'
import { fechar, iniciar, type Construtor, type Modelo } from './modelos3d'

/*
 * Carros montados a partir das medidas de cada modelo (comprimento, altura, entre-eixos, aro)
 * e do tipo de carroceria. Unidades em metros; x aponta para a frente.
 */

type V2 = [number, number]

/** Silhueta lateral (u: 0 traseira → 1 frente; v: fração da altura), da frente embaixo até a traseira embaixo */
const silhuetas: Record<Carroceria, { pts: V2[]; vidro: V2[] }> = {
  hatch: {
    pts: [[1.0, 0.3], [1.0, 0.47], [0.965, 0.6], [0.78, 0.665], [0.62, 0.96], [0.33, 1.0], [0.1, 0.96], [0.02, 0.76], [0.0, 0.56], [0.008, 0.3]],
    vidro: [[0.765, 0.68], [0.615, 0.935], [0.335, 0.97], [0.11, 0.93], [0.06, 0.7]],
  },
  compacto: {
    pts: [[1.0, 0.3], [1.0, 0.5], [0.96, 0.61], [0.81, 0.67], [0.66, 0.965], [0.26, 1.0], [0.06, 0.95], [0.0, 0.72], [0.0, 0.5], [0.008, 0.3]],
    vidro: [[0.795, 0.685], [0.655, 0.94], [0.265, 0.97], [0.075, 0.92], [0.04, 0.7]],
  },
  sedan: {
    pts: [[1.0, 0.3], [1.0, 0.47], [0.97, 0.6], [0.75, 0.67], [0.58, 0.965], [0.33, 0.99], [0.2, 0.76], [0.06, 0.72], [0.0, 0.62], [0.005, 0.3]],
    vidro: [[0.735, 0.685], [0.575, 0.94], [0.335, 0.96], [0.215, 0.74]],
  },
  suv: {
    pts: [[1.0, 0.28], [1.0, 0.54], [0.965, 0.63], [0.78, 0.68], [0.63, 0.955], [0.18, 0.99], [0.03, 0.93], [0.0, 0.64], [0.006, 0.28]],
    vidro: [[0.765, 0.695], [0.625, 0.93], [0.185, 0.96], [0.06, 0.9], [0.04, 0.7]],
  },
  picape: {
    pts: [[1.0, 0.3], [1.0, 0.53], [0.97, 0.6], [0.81, 0.64], [0.69, 0.96], [0.43, 0.98], [0.42, 0.62], [0.0, 0.62], [0.0, 0.3]],
    vidro: [[0.795, 0.655], [0.685, 0.935], [0.44, 0.955], [0.435, 0.665]],
  },
}

function roda(c: Construtor, x: number, r: number, z: number, largura: number) {
  const perfil = Math.min(0.1, r * 0.33)
  const aro = r - perfil * 1.8
  c.add('pneus', new THREE.TorusGeometry(r - perfil, perfil, 12, 56), [x, r, z], [0, 0, 0], [1, 1, largura / (perfil * 2)], 70)
  c.add('base', new THREE.TorusGeometry(aro, 0.012, 6, 48), [x, r, z], [0, 0, 0], [1, 1, 3])
  const fora = z + Math.sign(z) * largura * 0.3
  c.add('base', new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), [x, r, fora], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    for (const d of [-0.09, 0.09]) {
      const g = new THREE.BoxGeometry(aro - 0.05, 0.022, 0.016)
      g.translate((aro - 0.05) / 2 + 0.05, 0, 0)
      c.add('base', g, [x, r, fora], [0, 0, a + d])
    }
  }
  // Disco e pinça (por dentro da roda)
  const zd = z - Math.sign(z) * largura * 0.15
  const rd = aro * 0.78
  c.add('freios', new THREE.RingGeometry(rd * 0.55, rd, 40), [x, r, zd], [0, 0, 0], [1, 1, 1], 80)
  c.add('freios', new THREE.BoxGeometry(0.12, 0.07, 0.05), [x - rd * 0.6, r + rd * 0.6, zd], [0, 0, 0.8])
}

export function montarCarro(s: SpecCarro): Modelo {
  const base = iniciar()
  const { c } = base
  const C = s.comprimento
  const A = s.altura
  const W = s.largura
  const r = (s.aro * 0.0254) / 2 + (s.carroceria === 'suv' || s.carroceria === 'picape' ? 0.12 : 0.1)
  const balancoF = (C - s.entreEixos) * 0.56
  const fx = C / 2 - balancoF
  const tx = fx - s.entreEixos
  const zr = W / 2 - 0.13
  const larguraPneu = 0.2
  const sil = silhuetas[s.carroceria]
  const P = ([u, v]: V2): V2 => [(u - 0.5) * C, v * A]
  const fundo = Math.max(0.17, r * 0.62)
  const raioArco = r + 0.05

  // Forma em planta: a cabine se estreita para cima (tumblehome) e as pontas se arredondam
  const cintura = A * (s.carroceria === 'picape' ? 0.62 : 0.64)
  const fatorZ = (x: number, y: number) => {
    const cima = y > cintura ? THREE.MathUtils.smoothstep(y, cintura, A) * 0.24 : 0
    const ponta = THREE.MathUtils.smoothstep(Math.abs(x) / (C / 2), 0.8, 1.02) * 0.16
    const baixo = y < fundo + 0.08 ? (1 - THREE.MathUtils.smoothstep(y, fundo - 0.05, fundo + 0.08)) * 0.05 : 0
    return 1 - cima - ponta - baixo
  }
  const afinar = (g: THREE.BufferGeometry) => {
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) * fatorZ(pos.getX(i), pos.getY(i)))
    g.computeVertexNormals()
    return g
  }
  const L = (pontos: number[]) => {
    for (let i = 0; i < pontos.length; i += 3) pontos[i + 2] *= fatorZ(pontos[i], pontos[i + 1])
    return pontos
  }

  // Carroceria: silhueta com as caixas de roda recortadas
  const forma = new THREE.Shape()
  const pts = sil.pts.map(P)
  forma.moveTo(pts[0][0], fundo)
  forma.lineTo(pts[0][0], pts[0][1])
  forma.splineThru(pts.slice(1, -1).map(([x, y]) => new THREE.Vector2(x, y)))
  const ultimo = pts[pts.length - 1]
  forma.lineTo(ultimo[0], ultimo[1])
  forma.lineTo(ultimo[0], fundo)
  forma.lineTo(tx - raioArco, fundo)
  forma.absarc(tx, r, raioArco, Math.PI + 0.25, -0.25, true)
  forma.lineTo(fx - raioArco, fundo)
  forma.absarc(fx, r, raioArco, Math.PI + 0.25, -0.25, true)
  forma.lineTo(pts[0][0], fundo)
  const arred = 0.09
  const prof = W - arred * 2 - 0.04
  const corpo = new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: true, bevelThickness: arred, bevelSize: 0.06, bevelSegments: 4, curveSegments: 18 })
  corpo.translate(0, 0, -prof / 2)
  afinar(corpo)
  c.add('base', corpo, [0, 0, 0], [0, 0, 0], [1, 1, 1], 30)

  // Vidros laterais com coluna central
  const vid = sil.vidro.map(P)
  for (const z of [W / 2 - 0.035, -(W / 2 - 0.035)]) {
    const v = new THREE.Shape()
    v.moveTo(...vid[0])
    for (const p of vid.slice(1)) v.lineTo(...p)
    v.closePath()
    const g = new THREE.ExtrudeGeometry(v, { depth: 0.012, bevelEnabled: false })
    g.translate(0, 0, z - 0.006)
    afinar(g)
    c.add('base', g, [0, 0, 0], [0, 0, 0], [1, 1, 1], 20)
    const colunaX = s.carroceria === 'picape' && !s.cabineDupla ? vid[0][0] : (vid[0][0] + vid[vid.length - 1][0]) / 2 + 0.05
    c.linhas('base', L([colunaX, A * 0.66, z * 1.01, colunaX + 0.04, A * 0.95, z * 1.01]))
    // linhas das portas e maçanetas
    const portas = s.carroceria === 'picape' && !s.cabineDupla ? [vid[0][0] + 0.02, vid[vid.length - 1][0] - 0.02] : [vid[0][0] + 0.02, colunaX, vid[vid.length - 1][0] - 0.05]
    for (const x of portas) c.linhas('base', L([x, fundo + 0.05, z * 1.04, x + 0.02, A * 0.64, z * 1.04]))
    c.linhas('base', L([pts[0][0] * 0.9, A * 0.5, z * 1.04, 0, A * 0.51, z * 1.04, 0, A * 0.51, z * 1.04, ultimo[0] * 0.9, A * 0.52, z * 1.04]))
    for (const x of portas.slice(1)) c.add('base', new THREE.BoxGeometry(0.12, 0.025, 0.02), [x - 0.15, A * 0.58, z * 1.05])
  }

  // Para-brisa e vidro traseiro (só o contorno, para dar a ideia do vidro)
  const pb0 = P(sil.vidro[0])
  const pb1 = P(sil.vidro[1])
  const vt0 = P(sil.vidro[sil.vidro.length - 2])
  const vt1 = P(sil.vidro[sil.vidro.length - 1])
  const zv = W / 2 - 0.1
  c.linhas('base', L([pb0[0], pb0[1], zv, pb1[0], pb1[1], zv * 0.95, pb0[0], pb0[1], -zv, pb1[0], pb1[1], -zv * 0.95, pb0[0], pb0[1], zv, pb0[0], pb0[1], -zv, pb1[0], pb1[1], zv * 0.95, pb1[0], pb1[1], -zv * 0.95]))
  c.linhas('base', L([vt0[0], vt0[1], zv * 0.95, vt1[0], vt1[1], zv, vt0[0], vt0[1], -zv * 0.95, vt1[0], vt1[1], -zv]))

  // Caçamba da picape
  if (s.carroceria === 'picape') {
    const x0 = P([0.0, 0])[0] + 0.05
    const x1 = vid[vid.length - 1][0] - 0.06
    const yb = A * 0.62
    for (const z of [W / 2 - 0.08, -(W / 2 - 0.08)]) c.tubo('base', [x0, yb + 0.02, z], [x1, yb + 0.02, z], 0.018)
    c.add('base', new THREE.BoxGeometry(x1 - x0, 0.01, W - 0.24), [(x0 + x1) / 2, yb - 0.25, 0])
  }

  // Faróis, lanternas, grade, retrovisores
  const frente = pts[0][0]
  const tras = ultimo[0]
  const yFarol = s.carroceria === 'suv' || s.carroceria === 'picape' ? A * 0.53 : A * 0.5
  for (const z of [W / 2 - 0.26, -(W / 2 - 0.26)]) {
    c.add('bateria', new THREE.BoxGeometry(0.1, 0.07, 0.32), [frente - 0.02, yFarol, z], [0, z > 0 ? 0.25 : -0.25, -0.2])
    c.add('bateria', new THREE.BoxGeometry(0.06, 0.08, 0.28), [tras + 0.03, A * (s.carroceria === 'picape' ? 0.55 : 0.62), z * 1.02], [0, z > 0 ? -0.2 : 0.2, 0])
    const esp: [number, number, number] = [pb0[0] - 0.05, A * 0.66, z > 0 ? W / 2 + 0.12 : -(W / 2 + 0.12)]
    c.add('base', new THREE.BoxGeometry(0.1, 0.09, 0.14), esp, [0, 0, 0.1])
  }
  c.add('base', new THREE.BoxGeometry(0.03, A * 0.12, W * 0.5), [frente + 0.03, A * 0.38, 0])
  c.linhas('base', [frente + 0.045, A * 0.33, -W * 0.25, frente + 0.045, A * 0.33, W * 0.25, frente + 0.045, A * 0.38, -W * 0.25, frente + 0.045, A * 0.38, W * 0.25, frente + 0.045, A * 0.43, -W * 0.25, frente + 0.045, A * 0.43, W * 0.25])

  // Rodas
  for (const x of [fx, tx]) for (const z of [zr, -zr]) roda(c, x, r, z, larguraPneu)

  // Motor e câmbio no cofre
  const capo = P(sil.pts[3])
  const mx = fx + 0.05
  const my = r + 0.18
  c.add('motor', new THREE.BoxGeometry(0.5, 0.36, 0.62), [mx, my, 0], [0, 0, 0], [1, 1, 1], 30)
  c.add('motor', new THREE.BoxGeometry(0.42, 0.08, 0.56), [mx, my + 0.22, 0])
  for (let i = 0; i < 4; i++) c.add('motor', new THREE.CylinderGeometry(0.035, 0.035, 0.08, 10), [mx + 0.05, my + 0.28, -0.2 + i * 0.13])
  c.add('motor', new THREE.BoxGeometry(0.05, 0.34, W * 0.6), [frente - 0.15, my + 0.04, 0])
  c.add('corrente', new THREE.BoxGeometry(0.3, 0.26, 0.3), [mx - 0.02, my - 0.04, -0.42], [0, 0, 0], [1, 1, 1], 30)
  for (const z of [zr - 0.18, -(zr - 0.18)]) c.tubo('corrente', [mx - 0.02, r, Math.sign(z) * 0.3], [fx, r, z], 0.022)
  // Escapamento por baixo
  c.tubo('motor', [mx - 0.2, my - 0.15, 0.15], [fx - 0.6, fundo - 0.02, 0.2], 0.03)
  c.tubo('motor', [fx - 0.6, fundo - 0.02, 0.2], [tras + 0.4, fundo - 0.02, 0.25], 0.03)
  c.add('motor', new THREE.CylinderGeometry(0.1, 0.1, 0.4, 18), [tras + 0.3, fundo, 0.3], [0, 0, Math.PI / 2], [1, 1, 0.7])
  // Bateria
  const bat: [number, number, number] = [mx - 0.08, Math.min(capo[1] - 0.18, my + 0.3), W / 2 - 0.32]
  c.add('bateria', new THREE.BoxGeometry(0.24, 0.17, 0.16), bat)

  // Suspensão (McPherson na frente, molas atrás)
  for (const x of [fx, tx]) {
    for (const z of [zr - 0.15, -(zr - 0.15)]) {
      const topo = x === fx ? Math.min(A * 0.62, r + 0.5) : r + 0.36
      c.tubo('suspensao', [x, r, z], [x - 0.02, topo, z * 0.95], 0.022)
      for (let i = 0; i < 6; i++) c.add('suspensao', new THREE.TorusGeometry(0.06, 0.008, 5, 18), [x - 0.004 * i, r + 0.1 + i * ((topo - r - 0.15) / 6), z * 0.97], [Math.PI / 2, 0, 0])
    }
  }
  // Eixos
  c.tubo('suspensao', [tx, r, zr - 0.1], [tx, r, -(zr - 0.1)], 0.025)

  const ancoras = new Map<Peca, THREE.Vector3>([
    ['motor', new THREE.Vector3(mx, my + 0.1, 0.3)],
    ['corrente', new THREE.Vector3(mx - 0.02, my - 0.04, -0.42)],
    ['bateria', new THREE.Vector3(bat[0], bat[1], bat[2])],
    ['pneus', new THREE.Vector3(fx + r * 0.7, r * 1.7, zr + 0.08)],
    ['freios', new THREE.Vector3(tx, r, zr - 0.05)],
    ['suspensao', new THREE.Vector3(fx - 0.01, r + 0.3, zr - 0.15)],
  ])
  return fechar(base, ancoras, C, A)
}
