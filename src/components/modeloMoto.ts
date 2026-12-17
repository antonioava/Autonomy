import * as THREE from 'three'
import type { SpecMoto } from '../lib/catalogo'
import type { Peca } from '../lib/manutencao'
import { fechar, iniciar, type Construtor, type Modelo } from './modelos3d'

/*
 * Motos montadas a partir das medidas de cada modelo (entre-eixos, aro, altura do banco)
 * e da família (street, trail, naked...). Unidades em metros; x aponta para a frente.
 */

type V2 = [number, number]
type V3 = [number, number, number]

/** Peça com o contorno lateral suavizado, extrudada na largura indicada */
function painel(c: Construtor, peca: Peca | 'base', pontos: V2[], largura: number, z = 0, raio = 0.02, suave = true) {
  const s = new THREE.Shape()
  s.moveTo(...pontos[0])
  if (suave) s.splineThru(pontos.slice(1).map(([x, y]) => new THREE.Vector2(x, y)))
  else for (const p of pontos.slice(1)) s.lineTo(...p)
  s.closePath()
  const prof = Math.max(0.002, largura - raio * 2)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: prof,
    bevelEnabled: raio > 0,
    bevelThickness: raio,
    bevelSize: raio * 0.85,
    bevelSegments: 3,
    curveSegments: 10,
  })
  geo.translate(0, 0, -prof / 2 + z)
  return c.add(peca, geo, [0, 0, 0], [0, 0, 0], [1, 1, 1], 35)
}

/** Painel espelhado dos dois lados (carenagens laterais, tampas) */
function par(c: Construtor, peca: Peca | 'base', pontos: V2[], espessura: number, z: number, raio = 0.006) {
  painel(c, peca, pontos, espessura, z, raio)
  painel(c, peca, pontos, espessura, -z, raio)
}

function circulo(x: number, y: number, z: number, r: number, n = 64) {
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const b = ((i + 1) / n) * Math.PI * 2
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + Math.cos(b) * r, y + Math.sin(b) * r, z)
  }
  return pts
}

function roda(c: Construtor, x: number, r: number, perfil: number, largura: number, raiada: boolean, cravos: boolean) {
  const y = r
  const aro = r - perfil * 1.7
  // Pneu: toro achatado na largura
  c.add('pneus', new THREE.TorusGeometry(r - perfil, perfil, 12, 56), [x, y, 0], [0, 0, 0], [1, 1, largura / (perfil * 2)], 70)
  if (cravos) {
    // Cravos do pneu de uso misto
    const n = 34
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      for (const lado of [-1, 1]) {
        const zz = lado * largura * (i % 2 ? 0.22 : 0.32)
        c.add('pneus', new THREE.BoxGeometry(0.026, 0.014, largura * 0.26), [x + Math.cos(a) * (r + 0.004), y + Math.sin(a) * (r + 0.004), zz], [0, 0, a + Math.PI / 2], [1, 1, 1], 60)
      }
    }
  } else {
    c.linhas('pneus', circulo(x, y, largura * 0.2, r + 0.002).concat(circulo(x, y, -largura * 0.2, r + 0.002)))
  }
  // Aro e cubo
  c.add('base', new THREE.TorusGeometry(aro, 0.011, 6, 56), [x, y, 0], [0, 0, 0], [1, 1, 1.6])
  c.add('base', new THREE.CylinderGeometry(0.05, 0.05, largura * 0.85, 18), [x, y, 0], [Math.PI / 2, 0, 0])
  if (raiada) {
    // 36 raios cruzados, presos nas bordas do cubo
    const pts: number[] = []
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2
      const lado = i % 2 ? 1 : -1
      const b = a + lado * 0.5
      pts.push(x + Math.cos(b) * 0.045, y + Math.sin(b) * 0.045, lado * 0.04, x + Math.cos(a) * aro, y + Math.sin(a) * aro, 0)
    }
    c.linhas('base', pts)
  } else {
    // Roda de liga: raios em Y
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      for (const d of [-0.13, 0.13]) {
        const g = new THREE.BoxGeometry(aro - 0.05, 0.018, 0.016)
        g.translate((aro - 0.05) / 2 + 0.05, 0, 0)
        c.add('base', g, [x, y, 0], [0, 0, a + d])
      }
    }
  }
}

function disco(c: Construtor, x: number, y: number, z: number, r: number, pinca: number) {
  c.add('freios', new THREE.RingGeometry(r * 0.62, r, 40, 1), [x, y, z], [0, 0, 0], [1, 1, 1], 80)
  c.linhas('freios', circulo(x, y, z, r, 48))
  // furos do disco
  const pts: number[] = []
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    pts.push(...circulo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, z, 0.007, 6))
  }
  c.linhas('freios', pts)
  const px = x + Math.cos(pinca) * r * 0.82
  const py = y + Math.sin(pinca) * r * 0.82
  c.add('freios', new THREE.BoxGeometry(0.11, 0.055, 0.05), [px, py, z + Math.sign(z) * 0.018], [0, 0, pinca + Math.PI / 2])
}

function tambor(c: Construtor, x: number, y: number, z: number) {
  c.add('freios', new THREE.CylinderGeometry(0.075, 0.075, 0.05, 28), [x, y, z], [Math.PI / 2, 0, 0])
  c.add('freios', new THREE.BoxGeometry(0.09, 0.012, 0.012), [x + 0.06, y + 0.07, z + Math.sign(z) * 0.028], [0, 0, 0.6])
}

function corrente(c: Construtor, pinhao: V2, coroa: V2, rp: number, rc: number, z: number) {
  c.add('corrente', new THREE.CylinderGeometry(rc, rc, 0.01, 36), [coroa[0], coroa[1], z], [Math.PI / 2, 0, 0])
  c.add('corrente', new THREE.CylinderGeometry(rp, rp, 0.01, 16), [pinhao[0], pinhao[1], z], [Math.PI / 2, 0, 0])
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI / 2 + (i / 18) * Math.PI
    pts.push(new THREE.Vector3(coroa[0] + Math.cos(a) * (rc + 0.01), coroa[1] + Math.sin(a) * (rc + 0.01), z))
  }
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI
    pts.push(new THREE.Vector3(pinhao[0] + Math.cos(a) * (rp + 0.01), pinhao[1] + Math.sin(a) * (rp + 0.01), z))
  }
  c.add('corrente', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 100, 0.009, 5, true))
}

/** Cilindro com aletas (motor a ar) ou liso (a água), inclinado para a frente */
function cilindro(c: Construtor, base: V2, inclinacao: number, z: number, aletas: boolean, altura = 0.2, raio = 0.07) {
  const g = new THREE.Group()
  const partes: THREE.Mesh[] = [c.add('motor', new THREE.CylinderGeometry(raio, raio * 1.1, altura, 18), [0, altura / 2, 0])]
  if (aletas) for (let i = 0; i < 6; i++) partes.push(c.add('motor', new THREE.BoxGeometry(raio * 3, 0.007, raio * 2.9), [0, 0.03 + (i * (altura - 0.05)) / 6, 0]))
  partes.push(c.add('motor', new THREE.BoxGeometry(raio * 2.6, 0.06, raio * 2.6), [0, altura + 0.02, 0]))
  for (const p of partes) {
    p.removeFromParent()
    g.add(p)
  }
  g.position.set(base[0], base[1], z)
  g.rotation.z = inclinacao
  c.grupo.add(g)
}

type Familia = SpecMoto['familia']
const rakes: Record<Familia, number> = {
  street: 0.46, naked: 0.43, trail: 0.47, bigtrail: 0.47, esportiva: 0.41, scooter: 0.47, cub: 0.47, custom: 0.56, classica: 0.47,
}
const porFamilia = (f: Familia, t: Partial<Record<Familia, number>>, padrao: number) => t[f] ?? padrao

export function montarMoto(s: SpecMoto): Modelo {
  if (s.familia === 'scooter') return scooter(s)
  if (s.familia === 'cub') return cub(s)
  const base = iniciar()
  const { c } = base
  const f = s.familia
  const offroad = f === 'trail' || f === 'bigtrail'
  const rF = (s.aroF * 0.0254) / 2 + (s.pneuF ?? 0.06)
  const rT = (s.aroT * 0.0254) / 2 + (s.pneuT ?? 0.065)
  const L = s.entreEixos
  const fx = L / 2
  const tx = -L / 2
  const S = s.banco
  const cil = s.cilindros ?? 1

  // Coluna de direção
  const hy = S + porFamilia(f, { street: 0.15, naked: 0.13, trail: 0.16, bigtrail: 0.2, esportiva: 0.06, custom: 0.17 }, 0.17)
  const hx = fx - (hy - rF) * Math.tan(rakes[f]) - 0.04
  // Eixo da balança
  const px = tx + L * (offroad ? 0.43 : 0.4)
  const py = rT + (offroad ? 0.16 : 0.1) + (S - 0.8) * 0.3
  // Altura livre do motor, topo do tanque, fim do banco
  const chao = offroad ? 0.27 : f === 'custom' ? 0.13 : 0.16
  const topoTanque = S + porFamilia(f, { street: 0.1, naked: 0.13, trail: 0.06, bigtrail: 0.1, esportiva: 0.14, custom: 0.14 }, 0.12)
  const fimTanque = px + (f === 'custom' ? 0.18 : 0.12)
  const fimBanco = tx + (offroad ? -0.02 : f === 'custom' ? 0.18 : 0.04)

  // Rodas e freios
  roda(c, fx, rF, s.pneuF ?? 0.06, f === 'esportiva' || f === 'naked' ? 0.12 : 0.1, !!s.raiada, offroad && !!s.raiada)
  roda(c, tx, rT, s.pneuT ?? 0.065, s.largT ?? 0.12, !!s.raiada, offroad && !!s.raiada)
  const rDisco = Math.min(rF - 0.1, offroad ? 0.135 : 0.15)
  disco(c, fx, rF, 0.07, rDisco, 2.3)
  if (cil >= 2 && !offroad && f !== 'custom') disco(c, fx, rF, -0.07, rDisco, 2.3)
  if (s.discoTraseiro) disco(c, tx, rT, -0.075, 0.11, -0.4)
  else tambor(c, tx, rT, 0.07)

  // Garfo
  const meio = (t: number): V2 => [fx + (hx - fx) * t, rF + (hy - rF) * t]
  const invertido = f === 'esportiva' || f === 'bigtrail' || (f === 'naked' && cil >= 2)
  for (const z of [0.085, -0.085]) {
    const m = meio(0.5)
    c.tubo('suspensao', [fx, rF, z], [m[0], m[1], z], invertido ? 0.03 : 0.022)
    c.tubo('suspensao', [m[0], m[1], z], [hx, hy, z], invertido ? 0.024 : 0.03)
    if (offroad) {
      // protetor da bengala
      const a = meio(0.08)
      const b = meio(0.42)
      c.tubo('suspensao', [a[0] + 0.02, a[1], z * 1.15], [b[0] + 0.02, b[1], z * 1.15], 0.012)
    }
  }
  c.add('suspensao', new THREE.BoxGeometry(0.07, 0.03, 0.24), [hx + 0.005, hy, 0], [0, 0, rakes[f]])
  const mesaInf = meio(0.82)
  c.add('suspensao', new THREE.BoxGeometry(0.07, 0.03, 0.24), [mesaInf[0], mesaInf[1], 0], [0, 0, rakes[f]])

  // Guidão, manoplas, manetes, retrovisores
  const gy = hy + porFamilia(f, { street: 0.13, naked: 0.1, trail: 0.15, bigtrail: 0.14, esportiva: -0.05, custom: 0.2 }, 0.14)
  const gx = hx - (f === 'custom' ? 0.18 : f === 'esportiva' ? 0.02 : 0.08)
  const gl = offroad ? 0.4 : f === 'custom' ? 0.42 : f === 'esportiva' ? 0.33 : 0.37
  if (f === 'esportiva') {
    for (const z of [1, -1]) c.tubo('base', [hx - 0.02, gy + 0.04, z * 0.1], [gx - 0.06, gy, z * gl], 0.013)
  } else {
    const curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(gx - 0.06, gy, -gl), new THREE.Vector3(gx, gy + 0.02, -gl * 0.6), new THREE.Vector3(hx - 0.01, hy + 0.05, 0),
      new THREE.Vector3(gx, gy + 0.02, gl * 0.6), new THREE.Vector3(gx - 0.06, gy, gl),
    ])
    c.add('base', new THREE.TubeGeometry(curva, 40, 0.012, 6, false))
  }
  for (const z of [1, -1]) {
    c.add('base', new THREE.CylinderGeometry(0.019, 0.019, 0.12, 12), [gx - 0.06, gy, z * (gl - 0.02)], [Math.PI / 2, 0, 0])
    c.tubo('base', [gx - 0.03, gy + 0.01, z * (gl - 0.12)], [gx + 0.05, gy - 0.03, z * (gl - 0.02)], 0.006)
    if (s.protetorMao) painel(c, 'base', [[gx - 0.02, gy - 0.04], [gx + 0.09, gy - 0.01], [gx + 0.07, gy + 0.06], [gx - 0.03, gy + 0.03]], 0.12, z * (gl - 0.02), 0.01)
    if (f !== 'esportiva') {
      const topo: V3 = [gx - 0.05, gy + 0.2, z * (gl - 0.04)]
      c.tubo('base', [gx - 0.02, gy + 0.01, z * (gl - 0.14)], topo, 0.006)
      c.add('base', new THREE.CylinderGeometry(0.048, 0.048, 0.012, 20), [topo[0], topo[1] + 0.02, topo[2] + z * 0.03], [Math.PI / 2, 0.2 * z, 0], [1.35, 1, 1])
    } else {
      c.add('base', new THREE.BoxGeometry(0.03, 0.04, 0.09), [hx + 0.12, hy + 0.08, z * 0.25])
    }
  }

  // Painel de instrumentos
  c.add('bateria', new THREE.BoxGeometry(0.035, offroad ? 0.08 : 0.09, 0.15), [hx + 0.03, hy + 0.11, 0], [0, 0, 0.55], [1, 1, 1], 40)

  // Quadro
  const sobreMotor: V3 = [px + 0.1, S - 0.17, 0]
  if (f === 'esportiva' || (f === 'naked' && cil >= 2)) {
    // quadro de longarinas (chapas)
    for (const z of [0.13, -0.13]) painel(c, 'base', [[hx, hy - 0.02], [hx - 0.06, hy - 0.12], [px + 0.04, py + 0.05], [px - 0.03, py + 0.18], [px + 0.12, S - 0.1]], 0.03, z, 0.008, false)
  } else {
    c.tubo('base', [hx, hy - 0.05, 0], sobreMotor, 0.024)
    c.tubo('base', [hx - 0.02, hy - 0.12, 0], [hx - 0.08, chao + 0.08, 0], 0.02)
    for (const z of [0.09, -0.09]) c.tubo('base', [sobreMotor[0], sobreMotor[1], 0], [px, py, z], 0.02)
  }
  // subquadro
  for (const z of [0.08, -0.08]) c.tubo('base', [px + 0.06, py + 0.15, z], [fimBanco + 0.1, S - 0.07, z], 0.012)

  // Balança e amortecedores
  for (const z of [0.1, -0.1]) c.tubo('base', [px, py, z], [tx, rT, z], 0.022)
  c.tubo('base', [px, py, 0.11], [px, py, -0.11], 0.016)
  const duplos = f === 'street' || f === 'classica'
  if (duplos) {
    for (const z of [0.12, -0.12]) {
      c.tubo('suspensao', [tx + 0.06, rT + 0.02, z], [tx + 0.14, S - 0.06, z], 0.018)
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        c.add('suspensao', new THREE.TorusGeometry(0.03, 0.005, 5, 14), [tx + 0.07 + t * 0.065, rT + 0.08 + t * (S - 0.2 - rT), z], [Math.PI / 2, 0, -0.4])
      }
    }
  } else if (f !== 'custom') {
    c.tubo('suspensao', [px - 0.1, py + 0.02, 0], [px - 0.02, py + 0.33, 0], 0.024)
    for (let i = 0; i < 6; i++) c.add('suspensao', new THREE.TorusGeometry(0.036, 0.006, 5, 16), [px - 0.09 + i * 0.012, py + 0.07 + i * 0.04, 0], [Math.PI / 2, 0, 0.25])
  }

  // Motor
  const mx0 = px + 0.03
  const mx1 = hx - (offroad ? 0.1 : 0.14)
  const my0 = chao
  const my1 = my0 + 0.2
  const largMotor = cil >= 3 ? 0.42 : cil === 2 && f !== 'custom' ? 0.36 : 0.28
  painel(c, 'motor', [[mx0, my0 + 0.04], [mx0 + 0.04, my0], [mx1 - 0.08, my0], [mx1, my0 + 0.06], [mx1 - 0.02, my1], [mx0 + 0.02, my1 + 0.02]], largMotor, 0, 0.03)
  c.add('motor', new THREE.CylinderGeometry(0.085, 0.085, 0.03, 28), [mx0 + 0.13, my0 + 0.1, largMotor / 2 + 0.01], [Math.PI / 2, 0, 0])
  c.add('motor', new THREE.CylinderGeometry(0.07, 0.07, 0.03, 28), [mx1 - 0.12, my0 + 0.1, -largMotor / 2 - 0.01], [Math.PI / 2, 0, 0])
  if (f === 'custom' && cil === 2) {
    // V2: um cilindro para frente e outro para trás
    cilindro(c, [(mx0 + mx1) / 2 + 0.06, my1 - 0.02], -0.5, 0, !s.liquida, 0.24, 0.08)
    cilindro(c, [(mx0 + mx1) / 2 - 0.06, my1 - 0.02], 0.5, 0, !s.liquida, 0.24, 0.08)
  } else {
    const n = Math.max(1, cil)
    const inclin = f === 'esportiva' ? -0.55 : offroad ? -0.25 : -0.4
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * (cil >= 3 ? 0.1 : 0.15)
      cilindro(c, [mx1 - 0.14, my1 - 0.02], inclin, z, !s.liquida, 0.19, cil >= 3 ? 0.045 : 0.065)
    }
  }
  if (s.liquida) {
    // radiador
    if (offroad) par(c, 'motor', [[hx - 0.16, my1 + 0.02], [hx - 0.06, my1 + 0.06], [hx - 0.1, S - 0.12], [hx - 0.2, S - 0.15]], 0.04, 0.15)
    else painel(c, 'motor', [[mx1 + 0.01, my1 - 0.02], [mx1 + 0.06, my1], [hx - 0.06, S - 0.12], [hx - 0.12, S - 0.12]], 0.34, 0, 0.01, false)
  }
  // Pedaleiras e descanso
  for (const z of [0.18, -0.18]) c.add('base', new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), [f === 'custom' ? mx1 + 0.05 : px + 0.06, my0 + 0.08, z], [Math.PI / 2, 0, 0])
  c.tubo('base', [px + 0.06, my0 + 0.04, -0.14], [px - 0.08, 0.02, -0.26], 0.01)

  // Corrente (as Harley grandes usam correia)
  if (!(f === 'custom' && cil === 2 && L > 1.6)) corrente(c, [mx0 + 0.07, my0 + 0.11], [tx, rT], 0.042, rT * 0.42, -0.12)
  else c.add('corrente', new THREE.BoxGeometry(L * 0.42, 0.06, 0.02), [tx + L * 0.22, rT + 0.03, -0.13], [0, 0, 0.12])

  // Escapamento
  const colY = my1 - 0.03
  const colX = mx1 - 0.04
  const lado = 0.17
  if (f === 'custom') {
    for (const dy of [0, 0.07]) {
      c.tubo('motor', [colX, colY - dy, 0.1], [colX - 0.08, my0 + 0.02 + dy, lado], 0.024)
      c.add('motor', new THREE.CylinderGeometry(0.038, 0.036, L * 0.68, 16), [tx + L * 0.38, my0 + 0.05 + dy, lado + 0.02], [0, 0, Math.PI / 2 + 0.05])
    }
  } else if (f === 'classica') {
    c.tubo('motor', [colX, colY, 0.08], [colX - 0.05, my0 + 0.02, lado], 0.024)
    c.tubo('motor', [colX - 0.05, my0 + 0.02, lado], [px - 0.1, my0 + 0.08, lado], 0.024)
    c.add('motor', new THREE.CylinderGeometry(0.035, 0.05, 0.55, 18), [tx + 0.1, my0 + 0.16, lado], [0, 0, Math.PI / 2 - 0.12])
  } else {
    const cabos = cil >= 3 ? cil : 1
    for (let i = 0; i < cabos; i++) {
      const z = cabos > 1 ? (i - (cabos - 1) / 2) * 0.06 : 0.06
      c.tubo('motor', [colX + 0.02, colY, z], [colX + 0.02, my0 - 0.02, z * 0.5 + 0.05], 0.018)
    }
    const coletorFim: V3 = [px + 0.05, offroad ? my0 + 0.06 : my0 + 0.0, lado * 0.7]
    c.tubo('motor', [colX + 0.02, my0 - 0.02, 0.07], coletorFim, 0.022)
    const ponteira: V2 =
      f === 'trail' ? [fimBanco + 0.2, S - 0.12]
      : f === 'bigtrail' ? [fimBanco + 0.22, S - 0.14]
      : f === 'naked' ? [px - 0.15, py - 0.02]
      : f === 'esportiva' ? [px - 0.1, my0 + 0.04]
      : [tx + 0.18, rT + 0.05]
    const ini: V2 = [coletorFim[0], coletorFim[1]]
    const ang = Math.atan2(ponteira[1] - ini[1], ponteira[0] - ini[0])
    const comp = Math.hypot(ponteira[0] - ini[0], ponteira[1] - ini[1])
    const tamSilencioso = f === 'naked' || f === 'esportiva' ? Math.min(0.28, comp) : Math.min(0.42, comp * 0.7)
    const meioX = ponteira[0] - (Math.cos(ang) * tamSilencioso) / 2
    const meioY = ponteira[1] - (Math.sin(ang) * tamSilencioso) / 2
    c.tubo('motor', [ini[0], ini[1], lado * 0.7], [meioX + Math.cos(ang) * tamSilencioso * 0.4, meioY + Math.sin(ang) * tamSilencioso * 0.4, lado], 0.02)
    c.add('motor', new THREE.CylinderGeometry(f === 'street' ? 0.045 : 0.055, 0.06, tamSilencioso, 18), [meioX, meioY, lado + 0.01], [0, 0, ang + Math.PI / 2])
    if (offroad) par(c, 'motor', [[meioX - 0.12, meioY - 0.02], [meioX + 0.1, meioY + 0.04], [meioX + 0.1, meioY + 0.08], [meioX - 0.13, meioY + 0.03]], 0.008, lado + 0.07)
  }

  // Tanque
  const tq0 = hx - 0.03
  painel(c, 'base', [
    [tq0, S - 0.1], [tq0 + 0.02, topoTanque - 0.03], [tq0 - 0.12, topoTanque + 0.01], [(tq0 + fimTanque) / 2, topoTanque],
    [fimTanque + 0.02, S + 0.02], [fimTanque, S - 0.09], [(tq0 + fimTanque) / 2, S - 0.14],
  ], f === 'naked' || f === 'esportiva' || f === 'bigtrail' ? 0.38 : 0.31, 0, 0.06)
  if (f === 'classica' || f === 'street') {
    // friso do tanque
    par(c, 'base', [[tq0 - 0.06, S - 0.02], [(tq0 + fimTanque) / 2, S + 0.03], [fimTanque + 0.04, S - 0.02], [(tq0 + fimTanque) / 2, S - 0.06]], 0.004, 0.16)
  }
  if (offroad || f === 'naked') {
    // abas laterais (carenagens do tanque)
    const ax = hx + (offroad ? 0.05 : 0.02)
    if (f === 'trail') {
      // abas grandes, marca registrada da Bros/XRE/Lander: descem do tanque até perto do motor
      par(c, 'base', [[ax + 0.02, S - 0.06], [ax - 0.02, topoTanque + 0.01], [ax - 0.2, topoTanque + 0.02], [ax - 0.36, S - 0.02], [ax - 0.38, my1 + 0.04], [ax - 0.2, my1 - 0.02], [ax - 0.04, my1 + 0.12]], 0.03, 0.17, 0.012)
      // detalhe em baixo-relevo nas abas
      par(c, 'bateria', [[ax - 0.1, S - 0.04], [ax - 0.28, S - 0.03], [ax - 0.3, S - 0.07], [ax - 0.12, S - 0.08]], 0.006, 0.19)
    } else {
      par(c, 'base', [[ax, S - 0.02], [ax - 0.04, topoTanque - 0.02], [ax - 0.3, S + 0.0], [ax - 0.34, my1 + 0.05], [ax - 0.12, my1 + 0.02]], 0.014, offroad ? 0.2 : 0.21, 0.005)
    }
  }
  if (offroad) {
    // protetor de cárter
    painel(c, 'base', [[mx0 + 0.06, my0 - 0.02], [mx1 - 0.02, my0 - 0.03], [mx1 + 0.08, my0 + 0.1], [mx1 + 0.03, my0 + 0.12], [mx1 - 0.06, my0 + 0.01], [mx0 + 0.08, my0 + 0.01]], largMotor + 0.03, 0, 0.01)
    // tampas laterais sob o banco
    par(c, 'base', [[px + 0.12, S - 0.05], [fimBanco + 0.42, S - 0.03], [fimBanco + 0.36, S - 0.16], [px + 0.06, py + 0.14]], 0.016, 0.12, 0.006)
  }

  // Banco
  const bancoFrente = fimTanque + 0.02
  const degrau = f === 'custom' || offroad ? 0 : 0.03
  painel(c, 'base', [
    [bancoFrente, S - 0.05], [bancoFrente - 0.02, S + 0.0], [bancoFrente - 0.2, S + 0.02], [fimBanco + 0.25, S + 0.02 + degrau],
    [fimBanco + 0.02, S + 0.04 + degrau], [fimBanco, S - 0.02 + degrau], [bancoFrente - 0.3, S - 0.07],
  ], offroad ? 0.22 : f === 'custom' ? 0.3 : 0.27, 0, 0.04)

  // Rabeta e laterais
  if (f !== 'custom') {
    painel(c, 'base', [
      [bancoFrente - 0.05, S - 0.05], [fimBanco + 0.1, S - 0.03 + degrau], [fimBanco - 0.12, S + (f === 'esportiva' ? 0.12 : 0.04) + degrau],
      [fimBanco - 0.14, S + 0.0 + degrau], [fimBanco + 0.05, S - 0.12], [px + 0.04, py + 0.12],
    ], 0.2, 0, 0.02)
  }
  // Lanterna, piscas e suporte da placa
  const lx = f === 'custom' ? tx - 0.02 : fimBanco - 0.13
  c.add('bateria', new THREE.BoxGeometry(0.03, 0.04, 0.13), [lx, (f === 'custom' ? rT + 0.24 : S - 0.02) + degrau, 0])
  for (const z of [0.12, -0.12]) {
    c.tubo('bateria', [lx + 0.03, S - 0.08, z * 0.5], [lx + 0.03, S - 0.08, z], 0.006)
    c.add('bateria', new THREE.SphereGeometry(0.018, 10, 8), [lx + 0.03, S - 0.08, z], [0, 0, 0], [1.6, 1, 1])
  }
  if (f !== 'custom') {
    c.tubo('base', [fimBanco + 0.02, S - 0.1, 0], [fimBanco - 0.05, S - 0.28, 0], 0.012)
    c.add('base', new THREE.BoxGeometry(0.012, 0.13, 0.19), [fimBanco - 0.06, S - 0.32, 0], [0, 0, -0.25])
  } else {
    c.add('base', new THREE.TorusGeometry(rT + 0.05, 0.05, 8, 28, Math.PI * 0.62), [tx, rT, 0], [0, 0, Math.PI * 0.28], [1, 1, 2.6])
  }
  if (s.bagageiro) {
    const by = S + 0.04 + degrau
    for (const z of [0.1, -0.1]) c.tubo('base', [fimBanco + 0.3, by, z], [fimBanco - 0.12, by + 0.01, z], 0.009)
    for (const x of [fimBanco + 0.2, fimBanco + 0.05, fimBanco - 0.1]) c.tubo('base', [x, by, -0.1], [x, by, 0.1], 0.008)
  }

  // Bateria (embaixo do banco)
  const bat: V3 = [px + 0.04, S - 0.17, 0]
  c.add('bateria', new THREE.BoxGeometry(0.14, 0.1, 0.11), bat)

  // Frente: farol, carenagem, para-lama
  if (f === 'esportiva') {
    painel(c, 'base', [
      [fx + 0.06, rF + 0.42], [fx + 0.02, rF + 0.58], [hx + 0.2, hy + 0.05], [hx + 0.02, hy + 0.12], [hx - 0.04, hy - 0.06],
      [mx1 - 0.06, my0 + 0.02], [mx1 + 0.14, my0 - 0.02], [fx - 0.18, rF + 0.18],
    ], 0.44, 0, 0.06)
    painel(c, 'base', [[hx + 0.2, hy + 0.05], [hx + 0.1, hy + 0.2], [hx, hy + 0.16], [hx + 0.02, hy + 0.12]], 0.26, 0, 0.01)
    for (const z of [0.09, -0.09]) c.add('bateria', new THREE.BoxGeometry(0.05, 0.035, 0.1), [fx + 0.04, rF + 0.5, z], [0, 0, 0.9])
  } else if (f === 'bigtrail') {
    painel(c, 'base', [[hx + 0.2, hy - 0.18], [hx + 0.24, hy + 0.02], [hx + 0.08, hy + 0.14], [hx - 0.02, hy + 0.08], [hx, hy - 0.2]], 0.36, 0, 0.04)
    painel(c, 'base', [[hx + 0.08, hy + 0.14], [hx + 0.02, hy + 0.42], [hx - 0.04, hy + 0.4], [hx - 0.02, hy + 0.1]], 0.32, 0, 0.008)
    c.add('bateria', new THREE.BoxGeometry(0.04, 0.07, 0.18), [hx + 0.2, hy - 0.05, 0], [0, 0, 0.35])
  } else if (f === 'trail') {
    // Carenagem do farol com viseira (estilo Bros)
    painel(c, 'base', [[hx + 0.15, hy - 0.2], [hx + 0.2, hy - 0.04], [hx + 0.16, hy + 0.08], [hx + 0.06, hy + 0.16], [hx + 0.01, hy + 0.1], [hx + 0.03, hy - 0.16]], 0.24, 0, 0.025, false)
    c.add('bateria', new THREE.BoxGeometry(0.03, 0.09, 0.14), [hx + 0.17, hy - 0.08, 0], [0, 0, 0.22])
    if (s.parabrisa) painel(c, 'base', [[hx + 0.06, hy + 0.16], [hx + 0.0, hy + 0.3], [hx - 0.03, hy + 0.28], [hx + 0.02, hy + 0.12]], 0.22, 0, 0.006)
  } else if (f === 'naked') {
    painel(c, 'bateria', [[hx + 0.1, hy - 0.16], [hx + 0.16, hy - 0.08], [hx + 0.12, hy + 0.04], [hx + 0.04, hy + 0.04], [hx + 0.02, hy - 0.12]], 0.2, 0, 0.02, false)
  } else {
    // farol redondo (street, custom, clássica)
    const fr: V3 = [hx + 0.12, hy - 0.08, 0]
    c.add('bateria', new THREE.SphereGeometry(f === 'street' ? 0.09 : 0.1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), fr, [0, 0, -Math.PI / 2], [1, 0.75, 1])
    c.add('bateria', new THREE.TorusGeometry(f === 'street' ? 0.08 : 0.09, 0.008, 6, 28), [fr[0] + 0.07, fr[1], 0], [0, Math.PI / 2, 0])
    if (f === 'street') painel(c, 'base', [[hx + 0.2, hy - 0.16], [hx + 0.2, hy + 0.02], [hx + 0.06, hy + 0.08], [hx + 0.02, hy - 0.14]], 0.22, 0, 0.02, false)
  }
  for (const z of [0.12, -0.12]) c.add('bateria', new THREE.SphereGeometry(0.018, 10, 8), [hx + 0.1, hy - 0.06, z * (f === 'esportiva' ? 1.4 : 1)], [0, 0, 0], [1.6, 1, 1])

  if (s.paralamaAlto) {
    const a = mesaInf
    painel(c, 'base', [[a[0] - 0.26, a[1] - 0.03], [a[0] - 0.02, a[1] + 0.02], [a[0] + 0.3, a[1] - 0.1], [a[0] + 0.3, a[1] - 0.14], [a[0] + 0.02, a[1] - 0.05], [a[0] - 0.24, a[1] - 0.08]], 0.15, 0, 0.01)
  } else {
    const arco = f === 'custom' || f === 'classica' ? Math.PI * 0.6 : Math.PI * 0.42
    c.add('base', new THREE.TorusGeometry(rF + 0.04, f === 'custom' || f === 'classica' ? 0.035 : 0.02, 6, 26, arco), [fx, rF, 0], [0, 0, Math.PI * 0.5 - arco / 2 - 0.1], [1, 1, 2.8])
  }

  const ancoras = new Map<Peca, THREE.Vector3>([
    ['motor', new THREE.Vector3((mx0 + mx1) / 2, my0 + 0.1, largMotor / 2 + 0.02)],
    ['corrente', new THREE.Vector3((px + tx) / 2, (py + rT) / 2 + 0.02, -0.12)],
    ['bateria', new THREE.Vector3(bat[0], bat[1], 0.06)],
    ['pneus', new THREE.Vector3(fx + rF * 0.7, rF * 1.7, 0)],
    ['freios', new THREE.Vector3(fx, rF, 0.07)],
    ['suspensao', new THREE.Vector3(meio(0.4)[0], meio(0.4)[1], 0.09)],
  ])
  const alto = Math.max(gy + 0.25, s.parabrisa ? hy + 0.42 : 0)
  return fechar(base, ancoras, L + rF + rT, alto)
}

/** Motoneta (Biz, Pop): quadro aberto, escudo na frente, rodas grandes */
function cub(s: SpecMoto): Modelo {
  const base = iniciar()
  const { c } = base
  const rF = (s.aroF * 0.0254) / 2 + (s.pneuF ?? 0.05)
  const rT = (s.aroT * 0.0254) / 2 + (s.pneuT ?? 0.055)
  const L = s.entreEixos
  const fx = L / 2
  const tx = -L / 2
  const S = s.banco
  roda(c, fx, rF, s.pneuF ?? 0.05, 0.08, !!s.raiada, false)
  roda(c, tx, rT, s.pneuT ?? 0.055, s.largT ?? 0.09, !!s.raiada, false)
  tambor(c, fx, rF, 0.06)
  tambor(c, tx, rT, 0.07)
  const hy = S + 0.22
  const hx = fx - (hy - rF) * Math.tan(0.47) - 0.02
  for (const z of [0.07, -0.07]) c.tubo('suspensao', [fx, rF, z], [hx, hy - 0.1, z], 0.022)
  // Escudo frontal e assoalho
  painel(c, 'base', [[hx + 0.12, hy - 0.08], [hx + 0.08, hy - 0.42], [hx - 0.06, 0.34], [-0.05, 0.3], [-0.08, 0.38], [hx - 0.14, 0.42], [hx - 0.04, hy - 0.08]], 0.3, 0, 0.04)
  // Carenagem central e banco
  painel(c, 'base', [[-0.06, 0.38], [0.02, S - 0.1], [-0.1, S - 0.04], [tx + 0.05, S - 0.06], [tx - 0.02, S - 0.18], [-0.3, 0.4]], 0.3, 0, 0.05)
  painel(c, 'base', [[0.02, S - 0.06], [-0.05, S + 0.02], [tx + 0.1, S + 0.03], [tx + 0.02, S - 0.02], [tx + 0.1, S - 0.07]], 0.25, 0, 0.04)
  // Guidão com carenagem e farol
  painel(c, 'bateria', [[hx + 0.1, hy - 0.06], [hx + 0.12, hy + 0.04], [hx - 0.08, hy + 0.08], [hx - 0.1, hy - 0.04]], 0.32, 0, 0.03)
  c.tubo('base', [hx - 0.02, hy + 0.02, -0.34], [hx - 0.02, hy + 0.02, 0.34], 0.013)
  for (const z of [1, -1]) {
    c.tubo('base', [hx - 0.02, hy + 0.04, z * 0.2], [hx - 0.05, hy + 0.22, z * 0.25], 0.006)
    c.add('base', new THREE.CylinderGeometry(0.042, 0.042, 0.012, 18), [hx - 0.05, hy + 0.24, z * 0.27], [Math.PI / 2, 0.2 * z, 0], [1.35, 1, 1])
  }
  c.add('base', new THREE.TorusGeometry(rF + 0.04, 0.02, 6, 24, Math.PI * 0.5), [fx, rF, 0], [0, 0, Math.PI * 0.2], [1, 1, 2.8])
  c.add('base', new THREE.TorusGeometry(rT + 0.04, 0.02, 6, 24, Math.PI * 0.45), [tx, rT, 0], [0, 0, Math.PI * 0.5], [1, 1, 3])
  // Motor horizontal baixo
  painel(c, 'motor', [[-0.25, 0.16], [0.08, 0.16], [0.14, 0.24], [0.02, 0.32], [-0.25, 0.32]], 0.26, 0, 0.03)
  cilindro(c, [0.06, 0.26], -1.3, 0, true, 0.16, 0.055)
  c.tubo('motor', [0.18, 0.24, 0.05], [0.12, 0.14, 0.13], 0.016)
  c.tubo('motor', [0.12, 0.14, 0.13], [-0.25, 0.18, 0.15], 0.016)
  c.add('motor', new THREE.CylinderGeometry(0.045, 0.05, 0.34, 16), [tx + 0.22, 0.25, 0.15], [0, 0, Math.PI / 2 - 0.15])
  corrente(c, [-0.16, 0.24], [tx, rT], 0.035, rT * 0.4, -0.11)
  c.add('corrente', new THREE.BoxGeometry(-tx - 0.1, 0.09, 0.03), [(tx - 0.16) / 2 + 0.03, (rT + 0.24) / 2, -0.13], [0, 0, Math.atan2(0.24 - rT, -0.16 - tx)])
  // Balança e amortecedores
  for (const z of [0.1, -0.1]) {
    c.tubo('base', [-0.2, 0.32, z], [tx, rT, z], 0.02)
    c.tubo('suspensao', [tx + 0.05, rT + 0.02, z * 1.2], [tx + 0.12, S - 0.08, z * 1.2], 0.017)
  }
  c.add('bateria', new THREE.BoxGeometry(0.03, 0.04, 0.12), [tx - 0.02, S - 0.08, 0])
  c.add('bateria', new THREE.BoxGeometry(0.12, 0.09, 0.1), [-0.25, S - 0.2, 0])
  if (s.bagageiro) for (const z of [0.09, -0.09]) c.tubo('base', [tx + 0.12, S + 0.02, z], [tx - 0.1, S + 0.03, z], 0.008)
  const ancoras = new Map<Peca, THREE.Vector3>([
    ['motor', new THREE.Vector3(-0.05, 0.24, 0.15)],
    ['corrente', new THREE.Vector3((tx - 0.16) / 2, (rT + 0.24) / 2, -0.14)],
    ['bateria', new THREE.Vector3(-0.25, S - 0.2, 0.05)],
    ['pneus', new THREE.Vector3(fx + rF * 0.7, rF * 1.7, 0)],
    ['freios', new THREE.Vector3(fx, rF, 0.06)],
    ['suspensao', new THREE.Vector3((fx + hx) / 2, (rF + hy) / 2, 0.07)],
  ])
  return fechar(base, ancoras, L + rF + rT, hy + 0.3)
}

/** Scooter (PCX, NMax, Elite...): rodas pequenas, motor junto da roda traseira */
function scooter(s: SpecMoto): Modelo {
  const base = iniciar()
  const { c } = base
  const rF = (s.aroF * 0.0254) / 2 + (s.pneuF ?? 0.06)
  const rT = (s.aroT * 0.0254) / 2 + (s.pneuT ?? 0.065)
  const L = s.entreEixos
  const fx = L / 2
  const tx = -L / 2
  const S = s.banco
  const grande = L > 1.3
  roda(c, fx, rF, s.pneuF ?? 0.06, 0.1, false, false)
  roda(c, tx, rT, s.pneuT ?? 0.065, s.largT ?? 0.11, false, false)
  disco(c, fx, rF, 0.07, rF * 0.6, 2.3)
  if (s.discoTraseiro) disco(c, tx, rT, 0.08, rT * 0.55, 0.6)
  else tambor(c, tx, rT, 0.07)
  const hy = S + 0.32
  const hx = fx - (hy - rF) * Math.tan(0.47)
  for (const z of [0.07, -0.07]) c.tubo('suspensao', [fx, rF, z], [hx + 0.02, hy - 0.25, z], 0.025)
  // Escudo frontal fino, protetor de pernas e assoalho (+ túnel central nas maxi-scooters)
  painel(c, 'base', [
    [fx - 0.05, rF + 0.16], [fx - 0.01, hy - 0.12], [hx + 0.06, hy + 0.0], [hx - 0.03, hy - 0.01], [fx - 0.12, hy - 0.16], [fx - 0.15, rF + 0.2],
  ], 0.4, 0, 0.04)
  painel(c, 'base', [[fx - 0.15, rF + 0.2], [fx - 0.12, hy - 0.16], [fx - 0.2, hy - 0.2], [fx - 0.32, 0.36], [fx - 0.24, 0.3]], 0.34, 0, 0.03)
  painel(c, 'base', [[fx - 0.24, 0.3], [fx - 0.32, 0.36], [-0.2, 0.33], [-0.24, 0.24], [fx - 0.3, 0.22]], 0.3, 0, 0.03)
  if (grande) painel(c, 'base', [[0.15, 0.3], [0.0, 0.42], [-0.2, 0.42], [-0.2, 0.3]], 0.16, 0, 0.03)
  // Carenagem traseira e banco
  painel(c, 'base', [[-0.18, 0.3], [-0.12, S - 0.08], [-0.4, S - 0.02], [tx - 0.1, S - 0.0], [tx - 0.2, S - 0.1], [tx - 0.04, S - 0.22], [-0.42, 0.36]], 0.36, 0, 0.06)
  painel(c, 'base', [[-0.1, S - 0.04], [-0.2, S + 0.06], [-0.45, S + 0.03], [-0.6, S + 0.08], [tx - 0.16, S + 0.04], [tx - 0.1, S - 0.02], [-0.12, S - 0.08]], 0.3, 0, 0.05)
  // Guidão carenado, farol e para-brisa
  painel(c, 'bateria', [[hx + 0.08, hy - 0.02], [hx + 0.09, hy + 0.05], [hx - 0.06, hy + 0.08], [hx - 0.08, hy + 0.0]], 0.26, 0, 0.025)
  c.tubo('base', [hx - 0.02, hy + 0.06, -0.36], [hx - 0.02, hy + 0.06, 0.36], 0.013)
  for (const z of [1, -1]) {
    c.tubo('base', [hx - 0.02, hy + 0.08, z * 0.22], [hx - 0.05, hy + 0.26, z * 0.27], 0.006)
    c.add('base', new THREE.CylinderGeometry(0.042, 0.042, 0.012, 18), [hx - 0.05, hy + 0.28, z * 0.29], [Math.PI / 2, 0.2 * z, 0], [1.35, 1, 1])
  }
  c.add('bateria', new THREE.BoxGeometry(0.04, 0.05, 0.24), [fx - 0.02, hy - 0.12, 0], [0, 0, -0.5])
  if (grande) painel(c, 'base', [[hx + 0.07, hy + 0.07], [hx + 0.02, hy + 0.22], [hx - 0.02, hy + 0.2], [hx + 0.02, hy + 0.06]], 0.3, 0, 0.006)
  c.add('bateria', new THREE.BoxGeometry(0.03, 0.04, 0.16), [tx - 0.19, S - 0.06, 0])
  c.add('bateria', new THREE.BoxGeometry(0.14, 0.09, 0.1), [0.0, 0.26, 0])
  c.add('base', new THREE.TorusGeometry(rF + 0.04, 0.02, 6, 24, Math.PI * 0.5), [fx, rF, 0], [0, 0, Math.PI * 0.22], [1, 1, 3])
  // Motor oscilante com CVT do lado esquerdo
  painel(c, 'motor', [[-0.2, 0.18], [0.0, 0.2], [0.04, 0.34], [-0.24, 0.38]], 0.22, 0.05, 0.03)
  painel(c, 'corrente', [[0.0, 0.22], [0.02, 0.34], [-0.1, 0.4], [tx + 0.02, rT + 0.12], [tx - 0.1, rT], [tx + 0.02, rT - 0.1], [-0.12, 0.2]], 0.07, -0.13, 0.02)
  c.tubo('motor', [-0.05, 0.2, 0.13], [-0.38, 0.22, 0.15], 0.02)
  c.add('motor', new THREE.CylinderGeometry(0.065, 0.06, 0.34, 16), [tx + 0.12, rT + 0.08, 0.16], [0, 0, Math.PI / 2 - 0.3])
  c.tubo('suspensao', [tx + 0.04, rT + 0.08, 0.13], [-0.36, S - 0.12, 0.13], 0.02)
  if (grande) c.tubo('suspensao', [tx + 0.04, rT + 0.08, -0.13], [-0.36, S - 0.12, -0.13], 0.02)
  const ancoras = new Map<Peca, THREE.Vector3>([
    ['motor', new THREE.Vector3(-0.1, 0.28, 0.14)],
    ['corrente', new THREE.Vector3((tx - 0.1) / 2, rT + 0.12, -0.16)],
    ['bateria', new THREE.Vector3(hx, hy + 0.05, 0)],
    ['pneus', new THREE.Vector3(fx + rF * 0.7, rF * 1.7, 0)],
    ['freios', new THREE.Vector3(fx, rF, 0.07)],
    ['suspensao', new THREE.Vector3((fx + hx) / 2, (rF + hy - 0.25) / 2, 0.07)],
  ])
  return fechar(base, ancoras, L + rF + rT + 0.15, hy + 0.32)
}
