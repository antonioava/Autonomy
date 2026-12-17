/**
 * Foto do veículo para o holograma.
 * A foto é reduzida e guardada como JPEG no Firestore (cabe com folga no limite de 1 MB do documento).
 * O fundo é removido na hora de mostrar, crescendo uma região a partir das bordas da foto:
 * funciona bem com a moto de lado e um fundo liso (parede, muro, chão).
 */

const LADO_MAX = 900

export type FotoSalva = { dados: string; frente: 'esq' | 'dir' }

export type FotoPronta = {
  /** Foto com o fundo transparente, já virada para a frente ficar à direita e recortada na moto */
  canvas: HTMLCanvasElement
  /** Quanto da foto original sobrou como moto (0 a 1); muito pouco ou quase tudo indica recorte ruim */
  cobertura: number
}

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => falha(new Error('Não foi possível abrir a imagem.'))
    img.src = src
  })
}

/** Reduz a foto escolhida e devolve um JPEG em data URL */
export async function reduzirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await carregar(url)
    const escala = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * escala)
    const h = Math.round(img.naturalHeight * escala)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0, w, h)
    let q = 0.82
    let dados = c.toDataURL('image/jpeg', q)
    while (dados.length > 700_000 && q > 0.4) {
      q -= 0.12
      dados = c.toDataURL('image/jpeg', q)
    }
    return dados
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Remove o fundo e recorta a moto */
export async function recortarFoto(foto: FotoSalva, tolerancia = 26): Promise<FotoPronta> {
  const img = await carregar(foto.dados)
  const w = img.naturalWidth
  const h = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  if (foto.frente === 'esq') {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(img, 0, 0)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  const imagem = ctx.getImageData(0, 0, w, h)
  const px = imagem.data

  // Cor média das bordas: o fundo não pode se afastar muito dela
  let br = 0, bg = 0, bb = 0, n = 0
  const somaBorda = (i: number) => {
    br += px[i * 4]
    bg += px[i * 4 + 1]
    bb += px[i * 4 + 2]
    n++
  }
  for (let x = 0; x < w; x++) {
    somaBorda(x)
    somaBorda((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    somaBorda(y * w)
    somaBorda(y * w + w - 1)
  }
  br /= n
  bg /= n
  bb /= n

  const fundo = new Uint8Array(w * h)
  const fila = new Int32Array(w * h)
  let ini = 0
  let fim = 0
  const dist = (a: number, b: number) => {
    const dr = px[a * 4] - px[b * 4]
    const dg = px[a * 4 + 1] - px[b * 4 + 1]
    const db = px[a * 4 + 2] - px[b * 4 + 2]
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.7
  }
  const distBorda = (a: number) => {
    const dr = px[a * 4] - br
    const dg = px[a * 4 + 1] - bg
    const db = px[a * 4 + 2] - bb
    return Math.sqrt(dr * dr + dg * dg + db * db)
  }
  const semear = (i: number) => {
    if (!fundo[i]) {
      fundo[i] = 1
      fila[fim++] = i
    }
  }
  for (let x = 0; x < w; x++) {
    semear(x)
    semear((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    semear(y * w)
    semear(y * w + w - 1)
  }
  const limiteBorda = tolerancia * 4.5
  while (ini < fim) {
    const i = fila[ini++]
    const x = i % w
    const y = (i - x) / w
    const vizinhos = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]
    for (const v of vizinhos) {
      if (v < 0 || fundo[v]) continue
      if (dist(i, v) < tolerancia && distBorda(v) < limiteBorda) semear(v)
    }
  }

  // Separa os pedaços de "moto" e descarta só a sujeira pequena (peças cromadas parecidas com o fundo
  // podem dividir a moto em partes, então não dá para ficar só com o maior pedaço)
  const rotulo = new Int32Array(w * h)
  const tamanhos: number[] = [0]
  let atual = 0
  for (let i = 0; i < w * h; i++) {
    if (fundo[i] || rotulo[i]) continue
    atual++
    let tam = 0
    ini = fim = 0
    fila[fim++] = i
    rotulo[i] = atual
    while (ini < fim) {
      const j = fila[ini++]
      tam++
      const x = j % w
      const y = (j - x) / w
      for (const v of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) {
        if (v >= 0 && !fundo[v] && !rotulo[v]) {
          rotulo[v] = atual
          fila[fim++] = v
        }
      }
    }
    tamanhos.push(tam)
  }
  const maiorTam = Math.max(0, ...tamanhos)
  const minimo = Math.max(60, maiorTam * 0.015)
  let maior = 0
  const manter = (i: number) => rotulo[i] > 0 && tamanhos[rotulo[i]] >= minimo
  for (let i = 0; i < w * h; i++) if (manter(i)) maior++

  // Máscara suave e caixa da moto
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  const alfa = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (manter(i)) {
      alfa[i] = 1
      const x = i % w
      const y = (i - x) / w
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  const suave = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0, k = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) {
            s += alfa[yy * w + xx]
            k++
          }
        }
      suave[y * w + x] = s / k
    }
  for (let i = 0; i < w * h; i++) px[i * 4 + 3] = Math.round(suave[i] * 255)
  ctx.putImageData(imagem, 0, 0)

  if (maior === 0) {
    x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1
  }
  const margem = 4
  x0 = Math.max(0, x0 - margem)
  y0 = Math.max(0, y0 - margem)
  x1 = Math.min(w - 1, x1 + margem)
  y1 = Math.min(h - 1, y1 + margem)
  const recorte = document.createElement('canvas')
  recorte.width = x1 - x0 + 1
  recorte.height = y1 - y0 + 1
  recorte.getContext('2d')!.drawImage(c, x0, y0, recorte.width, recorte.height, 0, 0, recorte.width, recorte.height)
  return { canvas: recorte, cobertura: maior / (w * h) }
}
