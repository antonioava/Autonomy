import * as THREE from 'three'
import type { Peca } from '../lib/manutencao'
import { iniciar, type Construtor, type Modelo } from './modelos3d'

export type EstiloMoto = 'naked' | 'trail' | 'esportiva' | 'scooter' | 'custom'

const palavras: [EstiloMoto, RegExp][] = [
  ['scooter', /\b(biz|pop|lead|pcx|elite|adv|sh ?\d|nmax|xmax|neo|fluo|burgman|citycom|downtown|vespa|scooter|jet|crypton|c ?100|dream)\b/i],
  ['trail', /\b(bros|xre|lander|crosser|tener[eé]|xtz|xr|crf|tornado|dr|klr|africa|gs|tiger|versys|v-?strom|tracer|ktm|exc|enduro|trail|cross|sahara|falcon|nx|himalayan|transalp)\b/i],
  ['esportiva', /\b(cbr|ninja|r ?[1367]\b|yzf|gsx-?r|zx-?\d|panigale|rsv|rc ?\d|daytona|s ?1000 ?rr|hornet ?r|sport|esportiva)\b/i],
  ['custom', /\b(shadow|harley|davidson|sportster|softail|fat ?boy|iron|bobber|boulevard|intruder|vulcan|rebel|bolt|drag ?star|midnight|chopper|custom|indian|meteor|classic)\b/i],
]

/** Escolhe o estilo da moto pelo nome que a pessoa deu ao veículo */
export function estiloMoto(nome: string): EstiloMoto {
  for (const [estilo, re] of palavras) if (re.test(nome)) return estilo
  return 'naked'
}

export const nomesEstilo: Record<EstiloMoto, string> = {
  naked: 'Street / naked',
  trail: 'Trail',
  esportiva: 'Esportiva',
  scooter: 'Scooter',
  custom: 'Custom',
}

type V2 = [number, number]

/** Peça extrudada a partir do perfil lateral, com cantos arredondados */
function perfil(
  c: Construtor,
  peca: Peca | 'base',
  pontos: (V2 | [V2, V2])[],
  largura: number,
  z = 0,
  arredondar = 0.025,
) {
  const s = new THREE.Shape()
  const primeiro = pontos[0] as V2
  s.moveTo(primeiro[0], primeiro[1])
  for (const p of pontos.slice(1)) {
    if (Array.isArray(p[0])) {
      const [ctrl, fim] = p as [V2, V2]
      s.quadraticCurveTo(ctrl[0], ctrl[1], fim[0], fim[1])
    } else {
      s.lineTo((p as V2)[0], (p as V2)[1])
    }
  }
  s.closePath()
  const prof = Math.max(0.001, largura - arredondar * 2)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: prof,
    bevelEnabled: arredondar > 0,
    bevelThickness: arredondar,
    bevelSize: arredondar * 0.8,
    bevelSegments: 3,
    curveSegments: 14,
  })
  geo.translate(0, 0, -prof / 2 + z)
  return c.add(peca, geo, [0, 0, 0], [0, 0, 0], [1, 1, 1], 40)
}

/** Roda com pneu, aro, raios em Y, cubo e disco de freio */
function roda(c: Construtor, x: number, r: number, pneu: number, largura: number, raios = 5) {
  const y = r
  c.add('pneus', new THREE.TorusGeometry(r - pneu, pneu, 10, 48), [x, y, 0], [0, 0, 0], [1, 1, largura / (pneu * 2)], 60)
  // banda de rodagem
  c.add('pneus', new THREE.TorusGeometry(r - 0.004, 0.006, 4, 48), [x, y, largura * 0.25])
  c.add('pneus', new THREE.TorusGeometry(r - 0.004, 0.006, 4, 48), [x, y, -largura * 0.25])
  const aro = r - pneu * 2
  c.add('base', new THREE.TorusGeometry(aro, 0.012, 6, 48), [x, y, 0])
  c.add('base', new THREE.CylinderGeometry(0.045, 0.045, largura * 0.9, 16), [x, y, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < raios; i++) {
    const a = (i / raios) * Math.PI * 2
    for (const d of [-0.12, 0.12]) {
      const g = new THREE.BoxGeometry(aro - 0.04, 0.014, 0.01)
      g.translate((aro - 0.04) / 2 + 0.04, 0, 0)
      c.add('base', g, [x, y, 0], [0, 0, a + d * (aro > 0.2 ? 1 : 1.5)])
    }
  }
}

function freio(c: Construtor, x: number, r: number, z: number, raioDisco: number, cima = true) {
  c.add('freios', new THREE.CylinderGeometry(raioDisco, raioDisco, 0.008, 36, 1, true), [x, r, z], [Math.PI / 2, 0, 0])
  c.add('freios', new THREE.TorusGeometry(raioDisco - 0.025, 0.004, 4, 36), [x, r, z])
  c.add('freios', new THREE.TorusGeometry(raioDisco, 0.006, 4, 36), [x, r, z])
  const a = cima ? 0.9 : -0.6
  c.add('freios', new THREE.BoxGeometry(0.1, 0.06, 0.045), [x + Math.cos(a) * raioDisco * 0.85, r + Math.sin(a) * raioDisco * 0.85, z + Math.sign(z) * 0.02], [0, 0, a + Math.PI / 2])
}

function corrente(c: Construtor, pinhao: V2, coroa: V2, rp: number, rc: number, z: number) {
  c.add('corrente', new THREE.CylinderGeometry(rc, rc, 0.012, 30), [coroa[0], coroa[1], z], [Math.PI / 2, 0, 0])
  c.add('corrente', new THREE.CylinderGeometry(rp, rp, 0.012, 16), [pinhao[0], pinhao[1], z], [Math.PI / 2, 0, 0])
  const pts: THREE.Vector3[] = []
  // Volta aproximada: arco da coroa (atrás), reta de cima, arco do pinhão, reta de baixo
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI / 2 + (i / 16) * Math.PI
    pts.push(new THREE.Vector3(coroa[0] + Math.cos(a) * (rc + 0.01), coroa[1] + Math.sin(a) * (rc + 0.01), z))
  }
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI
    pts.push(new THREE.Vector3(pinhao[0] + Math.cos(a) * (rp + 0.01), pinhao[1] + Math.sin(a) * (rp + 0.01), z))
  }
  const curva = new THREE.CatmullRomCurve3(pts, true)
  c.add('corrente', new THREE.TubeGeometry(curva, 90, 0.01, 5, true))
}

/** Motor de um ou dois cilindros, com aletas */
function motor(c: Construtor, cx: number, cy: number, larg: number, alt: number, inclinacao: number, cilindros = 1) {
  perfil(c, 'motor', [
    [cx - larg / 2, cy - alt / 2],
    [cx + larg / 2, cy - alt / 2],
    [[cx + larg / 2 + 0.05, cy], [cx + larg / 2, cy + alt / 2]],
    [cx - larg / 2 + 0.05, cy + alt / 2],
    [[cx - larg / 2 - 0.04, cy + alt / 2], [cx - larg / 2, cy]],
  ], 0.28, 0, 0.03)
  // tampa do alternador / embreagem
  c.add('motor', new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24), [cx - larg * 0.1, cy - 0.01, 0.16], [Math.PI / 2, 0, 0])
  c.add('motor', new THREE.CylinderGeometry(0.075, 0.075, 0.03, 24), [cx + larg * 0.15, cy, -0.16], [Math.PI / 2, 0, 0])
  for (let k = 0; k < cilindros; k++) {
    const base = new THREE.Vector2(cx + larg * 0.18 - k * 0.2, cy + alt / 2)
    const g = new THREE.Group()
    const cil = c.add('motor', new THREE.CylinderGeometry(0.085, 0.095, 0.22, 16), [0, 0.11, 0])
    const aletas: THREE.Mesh[] = [cil]
    for (let i = 0; i < 6; i++) aletas.push(c.add('motor', new THREE.BoxGeometry(0.24, 0.008, 0.22), [0, 0.03 + i * 0.033, 0]))
    aletas.push(c.add('motor', new THREE.BoxGeometry(0.2, 0.07, 0.2), [0, 0.25, 0]))
    for (const m of aletas) {
      m.removeFromParent()
      g.add(m)
    }
    g.position.set(base.x, base.y - 0.02, 0)
    g.rotation.z = inclinacao + k * 0.9
    c.grupo.add(g)
  }
}

type Cfg = {
  rodaF: number
  rodaT: number
  pneuF: number
  pneuT: number
  largF: number
  largT: number
  fx: number
  tx: number
  /** Topo da coluna de direção */
  cabeca: V2
  pivo: V2
  guidao: { y: number; largura: number; recuo: number }
  motor: { cx: number; cy: number; larg: number; alt: number; inc: number; cil: number }
}

const pecasAncora = (m: Map<Peca, THREE.Vector3>) => m

function moto(estilo: Exclude<EstiloMoto, 'scooter'>): Modelo {
  const base = iniciar()
  const { c } = base
  const cfgs: Record<typeof estilo, Cfg> = {
    naked: {
      rodaF: 0.31, rodaT: 0.31, pneuF: 0.05, pneuT: 0.06, largF: 0.11, largT: 0.14, fx: 0.7, tx: -0.68,
      cabeca: [0.47, 1.0], pivo: [-0.14, 0.52],
      guidao: { y: 1.14, largura: 0.38, recuo: 0.06 },
      motor: { cx: 0.05, cy: 0.47, larg: 0.36, alt: 0.24, inc: -0.45, cil: 1 },
    },
    trail: {
      rodaF: 0.37, rodaT: 0.34, pneuF: 0.055, pneuT: 0.065, largF: 0.1, largT: 0.13, fx: 0.75, tx: -0.68,
      cabeca: [0.5, 1.14], pivo: [-0.14, 0.6],
      guidao: { y: 1.3, largura: 0.42, recuo: 0.08 },
      motor: { cx: 0.06, cy: 0.56, larg: 0.34, alt: 0.24, inc: -0.35, cil: 1 },
    },
    esportiva: {
      rodaF: 0.3, rodaT: 0.31, pneuF: 0.05, pneuT: 0.07, largF: 0.12, largT: 0.18, fx: 0.7, tx: -0.66,
      cabeca: [0.45, 0.98], pivo: [-0.14, 0.5],
      guidao: { y: 0.98, largura: 0.3, recuo: -0.04 },
      motor: { cx: 0.06, cy: 0.46, larg: 0.38, alt: 0.24, inc: -0.6, cil: 1 },
    },
    custom: {
      rodaF: 0.32, rodaT: 0.3, pneuF: 0.05, pneuT: 0.085, largF: 0.11, largT: 0.2, fx: 0.86, tx: -0.72,
      cabeca: [0.52, 0.98], pivo: [-0.16, 0.45],
      guidao: { y: 1.2, largura: 0.44, recuo: 0.16 },
      motor: { cx: 0.08, cy: 0.42, larg: 0.4, alt: 0.22, inc: -0.45, cil: 2 },
    },
  }
  const k = cfgs[estilo]
  const { fx, tx } = k
  const [hx, hy] = k.cabeca

  // Rodas e freios
  roda(c, fx, k.rodaF, k.pneuF, k.largF, estilo === 'trail' ? 8 : estilo === 'custom' ? 9 : 5)
  roda(c, tx, k.rodaT, k.pneuT, k.largT, estilo === 'trail' ? 8 : estilo === 'custom' ? 9 : 5)
  freio(c, fx, k.rodaF, 0.085, k.rodaF * 0.58)
  if (estilo === 'esportiva') freio(c, fx, k.rodaF, -0.085, k.rodaF * 0.58)
  freio(c, tx, k.rodaT, 0.09, k.rodaT * 0.45, false)

  // Garfo dianteiro: canela grossa embaixo, tubo fino em cima
  for (const z of [0.085, -0.085]) {
    const meio: [number, number, number] = [fx + (hx - fx) * 0.45, k.rodaF + (hy - k.rodaF) * 0.45, z]
    c.tubo('suspensao', [fx, k.rodaF, z], meio, estilo === 'trail' ? 0.032 : 0.028)
    c.tubo('suspensao', meio, [hx, hy, z], 0.019)
  }
  c.add('suspensao', new THREE.BoxGeometry(0.06, 0.03, 0.22), [hx, hy, 0], [0, 0, 0.45])
  c.add('suspensao', new THREE.BoxGeometry(0.06, 0.03, 0.22), [hx - 0.03, hy - 0.09, 0], [0, 0, 0.45])

  // Guidão
  const gx = hx - k.guidao.recuo
  c.tubo('base', [hx, hy, 0], [gx, k.guidao.y - 0.02, 0], 0.016)
  c.tubo('base', [gx, k.guidao.y, -k.guidao.largura], [gx, k.guidao.y, k.guidao.largura], 0.013)
  for (const z of [k.guidao.largura, -k.guidao.largura]) {
    c.add('base', new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10), [gx, k.guidao.y, z * 0.92], [Math.PI / 2, 0, 0])
    if (estilo !== 'esportiva') {
      // retrovisores
      c.tubo('base', [gx, k.guidao.y, z * 0.7], [gx - 0.04, k.guidao.y + 0.17, z * 0.78], 0.006)
      c.add('base', new THREE.CylinderGeometry(0.045, 0.045, 0.012, 18), [gx - 0.04, k.guidao.y + 0.19, z * 0.8], [Math.PI / 2, 0.15, 0], [1.3, 1, 1])
    }
  }
  // Painel de instrumentos
  c.add('bateria', new THREE.BoxGeometry(0.05, 0.08, 0.14), [hx + 0.02, hy + 0.1, 0], [0, 0, 0.5])

  // Quadro
  const [px, py] = k.pivo
  c.tubo('base', [hx, hy - 0.04, 0.06], [px + 0.08, py + 0.32, 0.12], 0.022)
  c.tubo('base', [hx, hy - 0.04, -0.06], [px + 0.08, py + 0.32, -0.12], 0.022)
  c.tubo('base', [px + 0.08, py + 0.32, 0.12], [px, py, 0.12], 0.022)
  c.tubo('base', [px + 0.08, py + 0.32, -0.12], [px, py, -0.12], 0.022)
  c.tubo('base', [hx - 0.02, hy - 0.12, 0], [k.motor.cx + 0.14, k.motor.cy - 0.05, 0], 0.018)

  // Balança traseira e amortecedor
  for (const z of [0.1, -0.1]) c.tubo('base', [px, py, z], [tx, k.rodaT, z], 0.022)
  c.tubo('base', [px - 0.15, py + 0.0, 0.1], [px - 0.15, py, -0.1], 0.015)
  if (estilo === 'custom') {
    for (const z of [0.13, -0.13]) c.tubo('suspensao', [tx + 0.08, k.rodaT + 0.04, z], [tx + 0.22, k.rodaT + 0.42, z], 0.022)
  } else {
    c.tubo('suspensao', [px - 0.12, py + 0.03, 0], [px - 0.06, py + 0.34, 0], 0.024)
    for (let i = 0; i < 5; i++) {
      c.add('suspensao', new THREE.TorusGeometry(0.035, 0.006, 5, 14), [px - 0.12 + i * 0.012, py + 0.1 + i * 0.045, 0], [Math.PI / 2, 0, 0.2])
    }
  }

  // Motor, corrente e escapamento
  motor(c, k.motor.cx, k.motor.cy, k.motor.larg, k.motor.alt, k.motor.inc, k.motor.cil)
  corrente(c, [px + 0.06, py - 0.03], [tx, k.rodaT], 0.045, k.rodaT * 0.42, -0.12)
  const escY = estilo === 'trail' ? 0.72 : estilo === 'custom' ? 0.33 : 0.4
  c.tubo('motor', [k.motor.cx + 0.12, k.motor.cy + 0.1, 0.06], [k.motor.cx + 0.14, k.motor.cy - 0.12, 0.13], 0.022)
  c.tubo('motor', [k.motor.cx + 0.14, k.motor.cy - 0.12, 0.13], [px - 0.02, escY, 0.16], 0.022)
  if (estilo === 'custom') {
    c.add('motor', new THREE.CylinderGeometry(0.045, 0.04, 0.75, 14), [-0.4, escY, 0.17], [0, 0, Math.PI / 2 + 0.06])
  } else {
    const ponta: [number, number] = estilo === 'trail' ? [-0.55, 0.88] : estilo === 'esportiva' ? [-0.42, 0.42] : [-0.42, 0.5]
    const ang = Math.atan2(ponta[1] - escY, ponta[0] - (px - 0.02))
    c.add('motor', new THREE.CylinderGeometry(0.07, 0.06, 0.36, 16), [(px - 0.02 + ponta[0]) / 2 - 0.05, (escY + ponta[1]) / 2, 0.17], [0, 0, ang + Math.PI / 2])
  }

  // Carenagem, tanque, banco, rabeta
  if (estilo === 'naked') {
    perfil(c, 'base', [[0.44, 0.96], [[0.42, 1.14], [0.2, 1.15]], [0.0, 1.12], [-0.14, 1.0], [-0.1, 0.9], [0.3, 0.86]], 0.36, 0, 0.05)
    for (const z of [0.2, -0.2]) perfil(c, 'base', [[0.48, 0.92], [0.26, 1.05], [0.08, 0.8], [0.3, 0.74]], 0.02, z, 0.005)
    perfil(c, 'base', [[-0.12, 1.0], [-0.55, 1.03], [[-0.62, 1.07], [-0.66, 1.04]], [-0.58, 0.97], [-0.12, 0.93]], 0.24, 0, 0.035)
    perfil(c, 'base', [[-0.5, 0.95], [-0.88, 1.08], [-0.9, 1.05], [-0.56, 0.88]], 0.17, 0, 0.02)
    c.add('bateria', new THREE.SphereGeometry(0.085, 18, 12), [hx + 0.1, hy - 0.04, 0], [0, 0, 0], [0.75, 1, 1])
    c.add('bateria', new THREE.BoxGeometry(0.03, 0.03, 0.12), [-0.89, 1.04, 0])
    c.add('base', new THREE.TorusGeometry(k.rodaF + 0.04, 0.014, 6, 24, Math.PI * 0.45), [fx, k.rodaF, 0], [0, 0, Math.PI * 0.25], [1, 1, 3])
    c.tubo('base', [-0.75, 0.94, 0], [-0.85, 0.72, 0], 0.012)
    c.add('base', new THREE.BoxGeometry(0.02, 0.12, 0.18), [-0.86, 0.7, 0], [0, 0, -0.3])
  } else if (estilo === 'trail') {
    perfil(c, 'base', [[0.42, 1.1], [[0.38, 1.25], [0.18, 1.22]], [-0.02, 1.16], [-0.06, 1.04], [0.3, 1.0]], 0.34, 0, 0.05)
    for (const z of [0.19, -0.19]) perfil(c, 'base', [[0.46, 1.08], [0.2, 1.2], [0.0, 0.92], [0.32, 0.86]], 0.02, z, 0.005)
    perfil(c, 'base', [[-0.04, 1.16], [-0.72, 1.12], [-0.74, 1.08], [-0.04, 1.08]], 0.2, 0, 0.03)
    perfil(c, 'base', [[-0.6, 1.08], [-0.98, 1.1], [-0.96, 1.05], [-0.62, 1.0]], 0.16, 0, 0.015)
    // farol com carenagem e bico
    perfil(c, 'bateria', [[hx + 0.12, hy - 0.12], [hx + 0.16, hy + 0.08], [hx + 0.04, hy + 0.18], [hx + 0.0, hy - 0.1]], 0.18, 0, 0.02)
    c.add('base', new THREE.BoxGeometry(0.1, 0.05, 0.02), [gx - 0.06, k.guidao.y + 0.01, 0.38], [0, 0.2, 0])
    c.add('base', new THREE.BoxGeometry(0.1, 0.05, 0.02), [gx - 0.06, k.guidao.y + 0.01, -0.38], [0, -0.2, 0])
    perfil(c, 'base', [[-0.1, 0.36], [0.26, 0.36], [0.3, 0.5], [-0.1, 0.42]], 0.22, 0, 0.01)
    c.add('bateria', new THREE.BoxGeometry(0.03, 0.03, 0.1), [-0.97, 1.07, 0])
    // Para-lama dianteiro alto, preso embaixo da mesa (estilo Bros)
    perfil(c, 'base', [[fx - 0.2, hy - 0.32], [[fx, hy - 0.26], [fx + 0.22, hy - 0.4]], [fx + 0.2, hy - 0.44], [[fx, hy - 0.32], [fx - 0.22, hy - 0.37]]], 0.14, 0, 0.012)
    // Bagageiro
    c.tubo('base', [-0.6, 1.12, 0.1], [-0.98, 1.13, 0.1], 0.01)
    c.tubo('base', [-0.6, 1.12, -0.1], [-0.98, 1.13, -0.1], 0.01)
    for (const x of [-0.7, -0.84, -0.98]) c.tubo('base', [x, 1.13, -0.1], [x, 1.13, 0.1], 0.01)
  } else if (estilo === 'esportiva') {
    // Carenagem frontal com bolha
    perfil(c, 'base', [
      [0.8, 0.7], [[0.84, 0.86], [0.7, 1.0]], [0.5, 1.14], [0.36, 1.12], [0.32, 0.9], [0.1, 0.62], [0.3, 0.42], [0.55, 0.45],
    ], 0.4, 0, 0.06)
    perfil(c, 'base', [[0.5, 1.14], [[0.42, 1.24], [0.32, 1.22]], [0.38, 1.12]], 0.26, 0, 0.01)
    perfil(c, 'base', [[0.32, 1.06], [[0.25, 1.14], [0.05, 1.12]], [-0.12, 1.02], [-0.1, 0.92], [0.28, 0.9]], 0.34, 0, 0.05)
    perfil(c, 'base', [[-0.12, 1.0], [-0.5, 1.03], [-0.5, 0.97], [-0.12, 0.94]], 0.24, 0, 0.03)
    perfil(c, 'base', [[-0.45, 0.94], [-0.95, 1.15], [-0.96, 1.1], [-0.55, 0.88]], 0.2, 0, 0.03)
    c.add('bateria', new THREE.BoxGeometry(0.06, 0.04, 0.18), [0.8, 0.84, 0], [0, 0, 0.9])
    c.add('bateria', new THREE.BoxGeometry(0.03, 0.03, 0.12), [-0.95, 1.12, 0])
    c.add('base', new THREE.TorusGeometry(k.rodaF + 0.03, 0.014, 6, 24, Math.PI * 0.4), [fx, k.rodaF, 0], [0, 0, Math.PI * 0.3], [1, 1, 3])
  } else {
    // Custom: tanque gota, banco baixo, para-lamas envolventes
    perfil(c, 'base', [[0.46, 0.94], [[0.38, 1.12], [0.12, 1.08]], [-0.06, 0.96], [0.2, 0.88]], 0.3, 0, 0.06)
    perfil(c, 'base', [[-0.06, 0.86], [[-0.2, 0.74], [-0.46, 0.84]], [-0.5, 0.92], [[-0.3, 0.84], [-0.06, 0.94]]], 0.32, 0, 0.04)
    c.add('base', new THREE.TorusGeometry(k.rodaT + 0.05, 0.03, 6, 24, Math.PI * 0.62), [tx, k.rodaT, 0], [0, 0, Math.PI * 0.3], [1, 1, 3.5])
    c.add('base', new THREE.TorusGeometry(k.rodaF + 0.04, 0.02, 6, 24, Math.PI * 0.5), [fx, k.rodaF, 0], [0, 0, Math.PI * 0.2], [1, 1, 3])
    c.add('bateria', new THREE.SphereGeometry(0.1, 18, 12), [hx + 0.1, hy - 0.06, 0], [0, 0, 0], [0.75, 1, 1])
    c.add('bateria', new THREE.BoxGeometry(0.03, 0.04, 0.1), [tx - 0.3, k.rodaT + 0.3, 0])
  }

  // Bateria embaixo do banco e pedaleiras
  const bat = new THREE.Vector3(-0.3, estilo === 'trail' ? 0.86 : estilo === 'custom' ? 0.66 : 0.76, 0)
  c.add('bateria', new THREE.BoxGeometry(0.15, 0.11, 0.12), [bat.x, bat.y, 0])
  for (const z of [0.2, -0.2]) c.add('base', new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), [estilo === 'custom' ? 0.35 : -0.08, k.motor.cy - 0.06, z], [Math.PI / 2, 0, 0])

  const meiaLargura = Math.max(fx + k.rodaF, -(tx - k.rodaT)) + 0.08
  return {
    raiz: base.raiz,
    ancoras: pecasAncora(
      new Map<Peca, THREE.Vector3>([
        ['motor', new THREE.Vector3(k.motor.cx, k.motor.cy, 0.16)],
        ['corrente', new THREE.Vector3((px + tx) / 2, (py + k.rodaT) / 2 + 0.05, -0.12)],
        ['bateria', new THREE.Vector3(bat.x, bat.y, 0.06)],
        ['pneus', new THREE.Vector3(fx + k.rodaF * 0.72, k.rodaF * 1.7, 0)],
        ['freios', new THREE.Vector3(fx, k.rodaF, 0.09)],
        ['suspensao', new THREE.Vector3(fx + (hx - fx) * 0.4, k.rodaF + (hy - k.rodaF) * 0.4, 0.085)],
      ]),
    ),
    clicaveis: base.clicaveis,
    meiaAltura: estilo === 'trail' ? 0.82 : 0.75,
    meiaLargura,
    animar: base.animar,
    pintar: base.pintar,
    descartar: base.descartar,
  }
}

function scooter(): Modelo {
  const base = iniciar()
  const { c } = base
  const fx = 0.66
  const tx = -0.6
  const r = 0.24
  roda(c, fx, r, 0.05, 0.11, 5)
  roda(c, tx, r, 0.055, 0.12, 5)
  freio(c, fx, r, 0.085, r * 0.62)
  freio(c, tx, r, -0.085, r * 0.5, false)

  // Garfo e coluna
  for (const z of [0.07, -0.07]) c.tubo('suspensao', [fx, r, z], [0.5, 0.78, z], 0.024)
  // Escudo frontal e assoalho em uma peça só
  perfil(c, 'base', [
    [0.62, 0.5], [[0.66, 0.9], [0.55, 1.12]], [0.44, 1.12], [[0.42, 0.7], [0.3, 0.44]], [-0.2, 0.42], [-0.2, 0.34], [0.2, 0.32], [[0.5, 0.34], [0.62, 0.5]],
  ], 0.36, 0, 0.05)
  // Carenagem traseira e banco
  perfil(c, 'base', [
    [-0.18, 0.42], [-0.12, 0.74], [-0.4, 0.82], [-0.86, 0.82], [[-0.94, 0.72], [-0.82, 0.62]], [-0.5, 0.52], [-0.3, 0.42],
  ], 0.34, 0, 0.06)
  perfil(c, 'base', [[-0.12, 0.8], [[-0.3, 0.92], [-0.5, 0.86]], [-0.86, 0.88], [-0.86, 0.82], [-0.12, 0.74]], 0.28, 0, 0.04)
  // Guidão com carenagem
  perfil(c, 'bateria', [[0.42, 1.12], [0.56, 1.16], [0.54, 1.24], [0.38, 1.24]], 0.22, 0, 0.02)
  c.tubo('base', [0.47, 1.2, -0.32], [0.47, 1.2, 0.32], 0.014)
  for (const z of [0.3, -0.3]) {
    c.tubo('base', [0.47, 1.2, z * 0.8], [0.44, 1.36, z * 0.9], 0.006)
    c.add('base', new THREE.CylinderGeometry(0.04, 0.04, 0.01, 16), [0.44, 1.38, z * 0.92], [Math.PI / 2, 0.15, 0], [1.3, 1, 1])
  }
  c.add('bateria', new THREE.BoxGeometry(0.04, 0.05, 0.14), [0.63, 0.86, 0], [0, 0, -0.3])
  c.add('bateria', new THREE.BoxGeometry(0.03, 0.03, 0.12), [-0.9, 0.74, 0])
  c.add('bateria', new THREE.BoxGeometry(0.15, 0.1, 0.12), [0.1, 0.38, 0])

  // Motor junto da roda traseira, transmissão CVT do lado esquerdo
  perfil(c, 'motor', [[-0.2, 0.3], [0.02, 0.32], [0.05, 0.5], [-0.25, 0.52]], 0.24, 0.04, 0.03)
  perfil(c, 'corrente', [[0.0, 0.34], [[0.04, 0.46], [-0.06, 0.48]], [tx - 0.04, r + 0.12], [[tx - 0.14, r], [tx, r - 0.1]], [-0.1, 0.3]], 0.06, -0.14, 0.015)
  c.tubo('motor', [-0.05, 0.32, 0.12], [-0.4, 0.3, 0.15], 0.02)
  c.add('motor', new THREE.CylinderGeometry(0.06, 0.055, 0.32, 14), [-0.58, 0.38, 0.16], [0, 0, Math.PI / 2 - 0.35])
  c.tubo('suspensao', [tx + 0.05, r + 0.08, 0.13], [-0.36, 0.66, 0.13], 0.02)
  c.add('base', new THREE.TorusGeometry(r + 0.04, 0.014, 6, 24, Math.PI * 0.5), [fx, r, 0], [0, 0, Math.PI * 0.22], [1, 1, 3])

  return {
    raiz: base.raiz,
    ancoras: new Map<Peca, THREE.Vector3>([
      ['motor', new THREE.Vector3(-0.1, 0.42, 0.14)],
      ['corrente', new THREE.Vector3(-0.3, 0.36, -0.15)],
      ['bateria', new THREE.Vector3(0.48, 1.2, 0)],
      ['pneus', new THREE.Vector3(fx + r * 0.72, r * 1.7, 0)],
      ['freios', new THREE.Vector3(fx, r, 0.09)],
      ['suspensao', new THREE.Vector3(0.58, 0.5, 0.07)],
    ]),
    clicaveis: base.clicaveis,
    meiaAltura: 0.75,
    meiaLargura: 1.05,
    animar: base.animar,
    pintar: base.pintar,
    descartar: base.descartar,
  }
}

export function montarMoto(estilo: EstiloMoto): Modelo {
  return estilo === 'scooter' ? scooter() : moto(estilo)
}
