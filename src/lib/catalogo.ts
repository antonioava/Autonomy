import type { Veiculo } from './calculo'

/**
 * Catálogo de modelos para o holograma 3D.
 * As medidas (entre-eixos, aro, altura do banco etc.) são aproximadas das fichas técnicas
 * e servem para o desenho 3D ter as proporções de cada modelo.
 */

export type FamiliaMoto = 'street' | 'naked' | 'trail' | 'bigtrail' | 'esportiva' | 'scooter' | 'cub' | 'custom' | 'classica'

export type SpecMoto = {
  familia: FamiliaMoto
  /** Distância entre os eixos (m) */
  entreEixos: number
  /** Altura do banco (m) */
  banco: number
  /** Aro dianteiro e traseiro (polegadas) */
  aroF: number
  aroT: number
  /** Perfil do pneu (altura da borracha em m) */
  pneuF?: number
  pneuT?: number
  /** Largura do pneu traseiro (m) */
  largT?: number
  raiada?: boolean
  cilindros?: 1 | 2 | 3 | 4
  liquida?: boolean
  discoTraseiro?: boolean
  bagageiro?: boolean
  protetorMao?: boolean
  parabrisa?: boolean
  /** Para-lama dianteiro alto (estilo off-road) */
  paralamaAlto?: boolean
}

export type Carroceria = 'hatch' | 'sedan' | 'suv' | 'picape' | 'compacto'

export type SpecCarro = {
  carroceria: Carroceria
  comprimento: number
  altura: number
  largura: number
  entreEixos: number
  aro: number
  /** Picape cabine dupla */
  cabineDupla?: boolean
}

type Base = { id: string; marca: string; nome: string; cc: string; palavras: RegExp }
export type ModeloMoto = Base & { tipo: 'moto'; spec: SpecMoto }
export type ModeloCarro = Base & { tipo: 'carro'; spec: SpecCarro }
export type ModeloCatalogo = ModeloMoto | ModeloCarro

const m = (id: string, marca: string, nome: string, cc: string, palavras: RegExp, spec: SpecMoto): ModeloMoto => ({ id, marca, nome, cc, palavras, tipo: 'moto', spec })
const c = (id: string, marca: string, nome: string, cc: string, palavras: RegExp, spec: SpecCarro): ModeloCarro => ({ id, marca, nome, cc, palavras, tipo: 'carro', spec })

export const motos: ModeloMoto[] = [
  // Honda
  m('honda-bros-160', 'Honda', 'NXR 160 Bros', '162 cc · Trail', /\bbros\b|nxr/i, { familia: 'trail', entreEixos: 1.36, banco: 0.836, aroF: 19, aroT: 17, pneuF: 0.075, pneuT: 0.08, largT: 0.11, raiada: true, discoTraseiro: true, bagageiro: true, paralamaAlto: true }),
  m('honda-cg-160', 'Honda', 'CG 160 Fan / Titan / Start', '162 cc · Street', /\bcg\b|\bfan\b|titan|\bstart\b|cargo/i, { familia: 'street', entreEixos: 1.32, banco: 0.79, aroF: 18, aroT: 18, pneuF: 0.06, pneuT: 0.065, largT: 0.09, bagageiro: true }),
  m('honda-pop-110', 'Honda', 'Pop 110i', '109 cc · Cub', /\bpop\b/i, { familia: 'cub', entreEixos: 1.2, banco: 0.76, aroF: 17, aroT: 17, pneuF: 0.05, pneuT: 0.055, largT: 0.08, raiada: true, bagageiro: true }),
  m('honda-biz-125', 'Honda', 'Biz 125', '125 cc · Cub', /\bbiz\b/i, { familia: 'cub', entreEixos: 1.24, banco: 0.77, aroF: 17, aroT: 14, pneuF: 0.05, pneuT: 0.065, largT: 0.08 }),
  m('honda-xre-190', 'Honda', 'XRE 190', '184 cc · Trail', /xre ?190|xre(?! ?300)/i, { familia: 'trail', entreEixos: 1.36, banco: 0.836, aroF: 19, aroT: 17, pneuF: 0.075, pneuT: 0.08, largT: 0.11, raiada: true, discoTraseiro: true, paralamaAlto: true, protetorMao: true }),
  m('honda-xre-300', 'Honda', 'XRE 300 Sahara', '293 cc · Trail', /xre ?300|sahara/i, { familia: 'trail', entreEixos: 1.42, banco: 0.86, aroF: 21, aroT: 18, pneuF: 0.075, pneuT: 0.085, largT: 0.12, raiada: true, discoTraseiro: true, paralamaAlto: true, protetorMao: true, parabrisa: true, liquida: true }),
  m('honda-cb-300f', 'Honda', 'CB 300F Twister', '293 cc · Naked', /twister|cb ?300|cb ?250/i, { familia: 'naked', entreEixos: 1.36, banco: 0.79, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.065, largT: 0.14, discoTraseiro: true }),
  m('honda-cb-500f', 'Honda', 'CB 500F / Hornet', '471 cc · Naked', /cb ?500 ?f|hornet|cb ?650/i, { familia: 'naked', entreEixos: 1.41, banco: 0.785, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.07, largT: 0.16, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('honda-nx-500', 'Honda', 'NX 500 / CB 500X', '471 cc · Big trail', /nx ?500|cb ?500 ?x/i, { familia: 'bigtrail', entreEixos: 1.445, banco: 0.83, aroF: 19, aroT: 17, pneuF: 0.065, pneuT: 0.07, largT: 0.16, cilindros: 2, liquida: true, discoTraseiro: true, parabrisa: true, protetorMao: true }),
  m('honda-africa-twin', 'Honda', 'CRF 1100L Africa Twin', '1084 cc · Big trail', /africa|crf ?1100/i, { familia: 'bigtrail', entreEixos: 1.575, banco: 0.87, aroF: 21, aroT: 18, pneuF: 0.075, pneuT: 0.085, largT: 0.15, raiada: true, cilindros: 2, liquida: true, discoTraseiro: true, parabrisa: true, protetorMao: true }),
  m('honda-cbr-650r', 'Honda', 'CBR 650R', '649 cc · Esportiva', /cbr/i, { familia: 'esportiva', entreEixos: 1.45, banco: 0.81, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.075, largT: 0.18, cilindros: 4, liquida: true, discoTraseiro: true }),
  m('honda-pcx-160', 'Honda', 'PCX 160', '157 cc · Scooter', /pcx/i, { familia: 'scooter', entreEixos: 1.31, banco: 0.764, aroF: 14, aroT: 13, pneuF: 0.06, pneuT: 0.065, largT: 0.12, liquida: true, discoTraseiro: false }),
  m('honda-elite-125', 'Honda', 'Elite 125', '124 cc · Scooter', /elite|lead/i, { familia: 'scooter', entreEixos: 1.26, banco: 0.74, aroF: 12, aroT: 10, pneuF: 0.06, pneuT: 0.065, largT: 0.1 }),
  // Yamaha
  m('yamaha-factor-150', 'Yamaha', 'Factor 150', '149 cc · Street', /factor|ybr|yes/i, { familia: 'street', entreEixos: 1.29, banco: 0.785, aroF: 18, aroT: 18, pneuF: 0.06, pneuT: 0.065, largT: 0.09 }),
  m('yamaha-fazer-250', 'Yamaha', 'Fazer FZ25', '249 cc · Naked', /fazer|fz ?25|fz ?15/i, { familia: 'naked', entreEixos: 1.36, banco: 0.795, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.065, largT: 0.14, discoTraseiro: true }),
  m('yamaha-lander-250', 'Yamaha', 'Lander 250', '249 cc · Trail', /lander|xtz ?250/i, { familia: 'trail', entreEixos: 1.395, banco: 0.875, aroF: 21, aroT: 18, pneuF: 0.075, pneuT: 0.085, largT: 0.12, raiada: true, discoTraseiro: true, paralamaAlto: true, protetorMao: true }),
  m('yamaha-crosser-150', 'Yamaha', 'Crosser 150', '149 cc · Trail', /crosser|xtz ?150/i, { familia: 'trail', entreEixos: 1.35, banco: 0.85, aroF: 19, aroT: 17, pneuF: 0.075, pneuT: 0.08, largT: 0.11, raiada: true, paralamaAlto: true, bagageiro: true }),
  m('yamaha-mt-03', 'Yamaha', 'MT-03', '321 cc · Naked', /mt ?-?0?3\b/i, { familia: 'naked', entreEixos: 1.38, banco: 0.78, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.07, largT: 0.14, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('yamaha-mt-07', 'Yamaha', 'MT-07', '689 cc · Naked', /mt ?-?0?7|mt ?-?0?9/i, { familia: 'naked', entreEixos: 1.4, banco: 0.805, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.075, largT: 0.18, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('yamaha-r3', 'Yamaha', 'YZF-R3', '321 cc · Esportiva', /\br ?3\b|yzf|\br ?15\b/i, { familia: 'esportiva', entreEixos: 1.38, banco: 0.78, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.07, largT: 0.14, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('yamaha-tenere-700', 'Yamaha', 'Ténéré 700', '689 cc · Big trail', /t[eé]n[eé]r[eé]/i, { familia: 'bigtrail', entreEixos: 1.595, banco: 0.875, aroF: 21, aroT: 18, pneuF: 0.075, pneuT: 0.085, largT: 0.15, raiada: true, cilindros: 2, liquida: true, discoTraseiro: true, parabrisa: true, protetorMao: true, paralamaAlto: true }),
  m('yamaha-nmax-160', 'Yamaha', 'NMax 160', '155 cc · Scooter', /nmax|xmax/i, { familia: 'scooter', entreEixos: 1.34, banco: 0.765, aroF: 13, aroT: 13, pneuF: 0.065, pneuT: 0.07, largT: 0.13, liquida: true, discoTraseiro: true }),
  m('yamaha-neo-125', 'Yamaha', 'Neo 125 / Fluo', '125 cc · Scooter', /\bneo\b|fluo/i, { familia: 'scooter', entreEixos: 1.27, banco: 0.775, aroF: 12, aroT: 12, pneuF: 0.06, pneuT: 0.065, largT: 0.1 }),
  // Suzuki, Kawasaki, BMW, outras
  m('suzuki-v-strom-650', 'Suzuki', 'V-Strom 650', '645 cc · Big trail', /v-?strom/i, { familia: 'bigtrail', entreEixos: 1.56, banco: 0.835, aroF: 19, aroT: 17, pneuF: 0.065, pneuT: 0.075, largT: 0.15, cilindros: 2, liquida: true, discoTraseiro: true, parabrisa: true }),
  m('suzuki-gsx-s', 'Suzuki', 'GSX-S 750', '749 cc · Naked', /gsx|hayabusa|bandit/i, { familia: 'naked', entreEixos: 1.455, banco: 0.82, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.075, largT: 0.18, cilindros: 4, liquida: true, discoTraseiro: true }),
  m('suzuki-burgman', 'Suzuki', 'Burgman 125', '125 cc · Scooter', /burgman|haojue|dk ?150|nk ?150/i, { familia: 'scooter', entreEixos: 1.27, banco: 0.735, aroF: 12, aroT: 10, pneuF: 0.06, pneuT: 0.065, largT: 0.1 }),
  m('kawasaki-ninja-400', 'Kawasaki', 'Ninja 400', '399 cc · Esportiva', /ninja|zx-?\d/i, { familia: 'esportiva', entreEixos: 1.37, banco: 0.785, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.07, largT: 0.15, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('kawasaki-z400', 'Kawasaki', 'Z400 / Z900', '399 cc · Naked', /\bz ?\d{3}\b/i, { familia: 'naked', entreEixos: 1.37, banco: 0.785, aroF: 17, aroT: 17, pneuF: 0.055, pneuT: 0.07, largT: 0.15, cilindros: 2, liquida: true, discoTraseiro: true }),
  m('kawasaki-versys', 'Kawasaki', 'Versys 650', '649 cc · Big trail', /versys/i, { familia: 'bigtrail', entreEixos: 1.415, banco: 0.845, aroF: 17, aroT: 17, pneuF: 0.06, pneuT: 0.07, largT: 0.16, cilindros: 2, liquida: true, discoTraseiro: true, parabrisa: true }),
  m('bmw-g-310-gs', 'BMW', 'G 310 GS', '313 cc · Trail', /g ?310 ?gs/i, { familia: 'trail', entreEixos: 1.42, banco: 0.835, aroF: 19, aroT: 17, pneuF: 0.065, pneuT: 0.075, largT: 0.13, liquida: true, discoTraseiro: true, protetorMao: true, parabrisa: true }),
  m('bmw-r-1250-gs', 'BMW', 'R 1250 GS', '1254 cc · Big trail', /r ?1[23]\d0 ?gs|\bgs\b/i, { familia: 'bigtrail', entreEixos: 1.525, banco: 0.85, aroF: 19, aroT: 17, pneuF: 0.065, pneuT: 0.08, largT: 0.17, cilindros: 2, discoTraseiro: true, parabrisa: true, protetorMao: true }),
  m('triumph-tiger-900', 'Triumph', 'Tiger 900', '888 cc · Big trail', /tiger/i, { familia: 'bigtrail', entreEixos: 1.55, banco: 0.85, aroF: 21, aroT: 17, pneuF: 0.075, pneuT: 0.08, largT: 0.15, raiada: true, cilindros: 3, liquida: true, discoTraseiro: true, parabrisa: true, protetorMao: true }),
  m('royal-enfield-meteor', 'Royal Enfield', 'Meteor 350', '349 cc · Custom', /meteor|super ?meteor/i, { familia: 'custom', entreEixos: 1.4, banco: 0.765, aroF: 19, aroT: 17, pneuF: 0.06, pneuT: 0.075, largT: 0.14, discoTraseiro: true }),
  m('royal-enfield-classic', 'Royal Enfield', 'Classic 350', '349 cc · Clássica', /classic|bullet|hunter|interceptor|continental/i, { familia: 'classica', entreEixos: 1.39, banco: 0.805, aroF: 19, aroT: 18, pneuF: 0.06, pneuT: 0.065, largT: 0.12, raiada: true, discoTraseiro: true }),
  m('royal-enfield-himalayan', 'Royal Enfield', 'Himalayan', '411 cc · Trail', /himalayan/i, { familia: 'trail', entreEixos: 1.465, banco: 0.8, aroF: 21, aroT: 17, pneuF: 0.075, pneuT: 0.08, largT: 0.12, raiada: true, discoTraseiro: true, parabrisa: true, bagageiro: true, paralamaAlto: false }),
  m('harley-fat-boy', 'Harley-Davidson', 'Fat Boy / Softail', '1868 cc · Custom', /harley|fat ?boy|softail|street ?bob|heritage/i, { familia: 'custom', entreEixos: 1.665, banco: 0.675, aroF: 18, aroT: 18, pneuF: 0.075, pneuT: 0.09, largT: 0.24, cilindros: 2, discoTraseiro: true }),
  m('harley-iron-883', 'Harley-Davidson', 'Sportster Iron 883', '883 cc · Custom', /iron|sportster|forty/i, { familia: 'custom', entreEixos: 1.515, banco: 0.735, aroF: 19, aroT: 16, pneuF: 0.06, pneuT: 0.085, largT: 0.15, cilindros: 2, discoTraseiro: true }),
  m('shineray-jet-50', 'Shineray', 'Jet 50 / Phoenix', '50 cc · Cub', /shineray|jet ?50|phoenix|traxx|mottu|sport ?110/i, { familia: 'cub', entreEixos: 1.18, banco: 0.75, aroF: 17, aroT: 17, pneuF: 0.05, pneuT: 0.055, largT: 0.075, raiada: true }),
]

export const carros: ModeloCarro[] = [
  c('chevrolet-onix', 'Chevrolet', 'Onix', '1.0 · Hatch', /onix(?! ?plus)/i, { carroceria: 'hatch', comprimento: 4.16, altura: 1.47, largura: 1.73, entreEixos: 2.55, aro: 15 }),
  c('chevrolet-onix-plus', 'Chevrolet', 'Onix Plus', '1.0 · Sedã', /onix ?plus|prisma|cobalt/i, { carroceria: 'sedan', comprimento: 4.47, altura: 1.47, largura: 1.73, entreEixos: 2.6, aro: 15 }),
  c('chevrolet-tracker', 'Chevrolet', 'Tracker', '1.0 turbo · SUV', /tracker|spin|equinox/i, { carroceria: 'suv', comprimento: 4.27, altura: 1.63, largura: 1.79, entreEixos: 2.57, aro: 17 }),
  c('chevrolet-s10', 'Chevrolet', 'S10', '2.8 diesel · Picape', /s ?10|montana|trailblazer/i, { carroceria: 'picape', comprimento: 5.36, altura: 1.8, largura: 1.87, entreEixos: 3.1, aro: 17, cabineDupla: true }),
  c('fiat-mobi', 'Fiat', 'Mobi', '1.0 · Compacto', /mobi|uno|palio/i, { carroceria: 'compacto', comprimento: 3.6, altura: 1.5, largura: 1.63, entreEixos: 2.31, aro: 14 }),
  c('fiat-argo', 'Fiat', 'Argo', '1.0 · Hatch', /argo|punto/i, { carroceria: 'hatch', comprimento: 4.0, altura: 1.5, largura: 1.72, entreEixos: 2.52, aro: 15 }),
  c('fiat-cronos', 'Fiat', 'Cronos', '1.3 · Sedã', /cronos|siena|grand ?siena/i, { carroceria: 'sedan', comprimento: 4.36, altura: 1.5, largura: 1.73, entreEixos: 2.52, aro: 15 }),
  c('fiat-pulse', 'Fiat', 'Pulse / Fastback', '1.0 turbo · SUV', /pulse|fastback/i, { carroceria: 'suv', comprimento: 4.1, altura: 1.58, largura: 1.77, entreEixos: 2.53, aro: 16 }),
  c('fiat-strada', 'Fiat', 'Strada', '1.3 · Picape', /strada|toro/i, { carroceria: 'picape', comprimento: 4.48, altura: 1.6, largura: 1.73, entreEixos: 2.74, aro: 15, cabineDupla: true }),
  c('vw-gol', 'Volkswagen', 'Gol', '1.0 · Hatch', /\bgol\b|fox|up!?\b/i, { carroceria: 'hatch', comprimento: 3.9, altura: 1.46, largura: 1.66, entreEixos: 2.47, aro: 14 }),
  c('vw-polo', 'Volkswagen', 'Polo', '1.0 TSI · Hatch', /polo/i, { carroceria: 'hatch', comprimento: 4.07, altura: 1.47, largura: 1.75, entreEixos: 2.57, aro: 16 }),
  c('vw-virtus', 'Volkswagen', 'Virtus', '1.0 TSI · Sedã', /virtus|voyage|jetta/i, { carroceria: 'sedan', comprimento: 4.56, altura: 1.48, largura: 1.75, entreEixos: 2.65, aro: 16 }),
  c('vw-t-cross', 'Volkswagen', 'T-Cross / Nivus', '1.0 TSI · SUV', /t-?cross|nivus|taos|tiguan/i, { carroceria: 'suv', comprimento: 4.2, altura: 1.57, largura: 1.76, entreEixos: 2.65, aro: 17 }),
  c('vw-saveiro', 'Volkswagen', 'Saveiro / Amarok', 'Picape', /saveiro|amarok/i, { carroceria: 'picape', comprimento: 4.49, altura: 1.5, largura: 1.71, entreEixos: 2.75, aro: 15 }),
  c('hyundai-hb20', 'Hyundai', 'HB20', '1.0 · Hatch', /hb20(?! ?s)/i, { carroceria: 'hatch', comprimento: 4.02, altura: 1.47, largura: 1.72, entreEixos: 2.53, aro: 15 }),
  c('hyundai-hb20s', 'Hyundai', 'HB20S', '1.0 · Sedã', /hb20 ?s/i, { carroceria: 'sedan', comprimento: 4.34, altura: 1.48, largura: 1.72, entreEixos: 2.53, aro: 15 }),
  c('hyundai-creta', 'Hyundai', 'Creta', '1.0 turbo · SUV', /creta|tucson|ix35/i, { carroceria: 'suv', comprimento: 4.33, altura: 1.63, largura: 1.79, entreEixos: 2.61, aro: 17 }),
  c('renault-kwid', 'Renault', 'Kwid', '1.0 · Compacto', /kwid|sandero|logan|stepway/i, { carroceria: 'compacto', comprimento: 3.73, altura: 1.5, largura: 1.58, entreEixos: 2.42, aro: 14 }),
  c('renault-duster', 'Renault', 'Duster / Oroch', '1.6 · SUV', /duster|captur|oroch/i, { carroceria: 'suv', comprimento: 4.37, altura: 1.69, largura: 1.83, entreEixos: 2.67, aro: 16 }),
  c('toyota-corolla', 'Toyota', 'Corolla', '2.0 · Sedã', /corolla(?! ?cross)|etios|yaris/i, { carroceria: 'sedan', comprimento: 4.63, altura: 1.46, largura: 1.78, entreEixos: 2.7, aro: 17 }),
  c('toyota-corolla-cross', 'Toyota', 'Corolla Cross / SW4', '2.0 · SUV', /corolla ?cross|sw4|rav ?4/i, { carroceria: 'suv', comprimento: 4.46, altura: 1.62, largura: 1.83, entreEixos: 2.64, aro: 18 }),
  c('toyota-hilux', 'Toyota', 'Hilux', '2.8 diesel · Picape', /hilux/i, { carroceria: 'picape', comprimento: 5.33, altura: 1.82, largura: 1.86, entreEixos: 3.09, aro: 18, cabineDupla: true }),
  c('honda-civic', 'Honda', 'Civic / City', 'Sedã', /civic|city/i, { carroceria: 'sedan', comprimento: 4.67, altura: 1.42, largura: 1.8, entreEixos: 2.73, aro: 17 }),
  c('honda-hr-v', 'Honda', 'HR-V / WR-V', 'SUV', /hr-?v|wr-?v|cr-?v|fit/i, { carroceria: 'suv', comprimento: 4.33, altura: 1.59, largura: 1.79, entreEixos: 2.61, aro: 17 }),
  c('jeep-renegade', 'Jeep', 'Renegade', '1.3 turbo · SUV', /renegade/i, { carroceria: 'suv', comprimento: 4.27, altura: 1.71, largura: 1.8, entreEixos: 2.57, aro: 17 }),
  c('jeep-compass', 'Jeep', 'Compass / Commander', '1.3 turbo · SUV', /compass|commander/i, { carroceria: 'suv', comprimento: 4.4, altura: 1.65, largura: 1.82, entreEixos: 2.64, aro: 18 }),
  c('nissan-kicks', 'Nissan', 'Kicks', '1.6 · SUV', /kicks/i, { carroceria: 'suv', comprimento: 4.3, altura: 1.6, largura: 1.76, entreEixos: 2.62, aro: 17 }),
  c('nissan-versa', 'Nissan', 'Versa / Sentra', 'Sedã', /versa|sentra|march/i, { carroceria: 'sedan', comprimento: 4.5, altura: 1.47, largura: 1.74, entreEixos: 2.62, aro: 16 }),
  c('ford-ranger', 'Ford', 'Ranger', 'Picape', /ranger|maverick/i, { carroceria: 'picape', comprimento: 5.37, altura: 1.88, largura: 1.92, entreEixos: 3.27, aro: 18, cabineDupla: true }),
  c('ford-ka', 'Ford', 'Ka / Fiesta', 'Hatch', /\bka\b|fiesta|ecosport/i, { carroceria: 'hatch', comprimento: 3.95, altura: 1.52, largura: 1.7, entreEixos: 2.49, aro: 15 }),
  c('byd-dolphin', 'BYD', 'Dolphin', 'Elétrico · Hatch', /dolphin|byd|seal|song/i, { carroceria: 'hatch', comprimento: 4.29, altura: 1.57, largura: 1.77, entreEixos: 2.7, aro: 16 }),
]

export const catalogo: ModeloCatalogo[] = [...motos, ...carros]

export const PADRAO_MOTO = 'honda-cg-160'
export const PADRAO_CARRO = 'chevrolet-onix'

export function modeloPorId(id: string | undefined): ModeloCatalogo | undefined {
  return id ? catalogo.find((x) => x.id === id) : undefined
}

/** Tenta descobrir o modelo pelo nome que a pessoa deu ao veículo */
export function detectarModelo(nome: string, tipo: 'moto' | 'carro'): ModeloCatalogo | undefined {
  const lista = tipo === 'moto' ? motos : carros
  return lista.find((x) => x.palavras.test(nome))
}

export function modeloDoVeiculo(v: Pick<Veiculo, 'modelo' | 'nome' | 'tipo' | 'tanque'>): ModeloCatalogo {
  const tipo: 'moto' | 'carro' = v.tipo === 'moto' || v.tipo === 'carro' ? v.tipo : v.tanque > 0 && v.tanque <= 25 ? 'moto' : 'carro'
  const escolhido = modeloPorId(v.modelo)
  if (escolhido && escolhido.tipo === tipo) return escolhido
  return detectarModelo(v.nome, tipo) ?? modeloPorId(tipo === 'moto' ? PADRAO_MOTO : PADRAO_CARRO)!
}

export const nomesFamilia: Record<FamiliaMoto | Carroceria, string> = {
  street: 'Street', naked: 'Naked', trail: 'Trail', bigtrail: 'Big trail', esportiva: 'Esportiva', scooter: 'Scooter',
  cub: 'Cub', custom: 'Custom', classica: 'Clássica', hatch: 'Hatch', sedan: 'Sedã', suv: 'SUV', picape: 'Picape', compacto: 'Compacto',
}
