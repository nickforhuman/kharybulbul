/**
 * Arka plan ayırma: kenar renk paleti + bölge büyütme + maske temizliği.
 * DOM kullanmaz. `data` yalnızca sonuç güvenilirse değiştirilir.
 */
type Lab = [number, number, number]

const MAX_STEP = 3 // gradyan/gölge takibinde komşu pikseller arası en büyük fark (ΔE)

function toLab(data: Uint8ClampedArray, total: number): Float32Array {
  const lin = new Float32Array(256)
  for (let v = 0; v < 256; v++) {
    const c = v / 255
    lin[v] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const out = new Float32Array(total * 3)
  for (let i = 0; i < total; i++) {
    const r = lin[data[i * 4]!]!
    const g = lin[data[i * 4 + 1]!]!
    const b = lin[data[i * 4 + 2]!]!
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
    out[i * 3] = 116 * y - 16
    out[i * 3 + 1] = 500 * (x - y)
    out[i * 3 + 2] = 200 * (y - z)
  }
  return out
}

const dist = (lab: Float32Array, i: number, c: Lab) =>
  Math.hypot(lab[i * 3]! - c[0], lab[i * 3 + 1]! - c[1], lab[i * 3 + 2]! - c[2])

const at = (lab: Float32Array, i: number): Lab => [lab[i * 3]!, lab[i * 3 + 1]!, lab[i * 3 + 2]!]

/** Kenar piksellerinden en fazla 4 arka plan rengi (k-means). */
function borderPalette(lab: Float32Array, border: number[]): Lab[] {
  let centers: Lab[] = [at(lab, border[0]!)]
  while (centers.length < 4) {
    let far = border[0]!
    let farD = -1
    for (const i of border) {
      const d = Math.min(...centers.map((c) => dist(lab, i, c)))
      if (d > farD) {
        far = i
        farD = d
      }
    }
    if (farD < 6) break
    centers.push(at(lab, far))
  }
  let counts: number[] = []
  for (let iter = 0; iter < 6; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (const i of border) {
      let best = 0
      for (let k = 1; k < centers.length; k++) {
        if (dist(lab, i, centers[k]!) < dist(lab, i, centers[best]!)) best = k
      }
      const s = sums[best]!
      s[0]! += lab[i * 3]!
      s[1]! += lab[i * 3 + 1]!
      s[2]! += lab[i * 3 + 2]!
      s[3]! += 1
    }
    counts = sums.map((s) => s[3]!)
    centers = sums.map((s, k) => (s[3] ? [s[0]! / s[3], s[1]! / s[3], s[2]! / s[3]] : centers[k]!))
  }
  // Kenara değen çikolata parçası paleti kirletmesin
  return centers.filter((_, k) => counts[k]! >= border.length * 0.08)
}

/** `passable` pikseller üzerinde 4 komşulu yayılma. */
function flood(
  w: number,
  h: number,
  seeds: number[],
  visited: Uint8Array,
  passable: (to: number, from: number) => boolean,
): number[] {
  const queue: number[] = []
  const push = (to: number, from: number) => {
    if (!visited[to] && passable(to, from)) {
      visited[to] = 1
      queue.push(to)
    }
  }
  for (const s of seeds) push(s, s)
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!
    const x = i % w
    if (x > 0) push(i - 1, i)
    if (x < w - 1) push(i + 1, i)
    if (i >= w) push(i - w, i)
    if (i < w * (h - 1)) push(i + w, i)
  }
  return queue
}

/** 3x3 aşındırma (grow=false) veya genişletme (grow=true). */
function morph(mask: Uint8Array, w: number, h: number, grow: boolean): Uint8Array {
  const out = new Uint8Array(mask.length)
  const want = grow ? 1 : 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let hit = false
      for (let dy = -1; dy <= 1 && !hit; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx,
            ny = y + dy
          const v = nx < 0 || ny < 0 || nx >= w || ny >= h ? 0 : mask[ny * w + nx]
          if (v === want) {
            hit = true
            break
          }
        }
      }
      out[y * w + x] = hit ? want : 1 - want
    }
  }
  return out
}

export function removeBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strength = 1,
): boolean {
  const total = w * h
  const lab = toLab(data, total)
  const border: number[] = []
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x)
  for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1)

  const palette = borderPalette(lab, border)
  if (palette.length === 0) return false
  const near = (i: number) => Math.min(...palette.map((c) => dist(lab, i, c)))

  const tol = 10 * strength
  const bg = new Uint8Array(total)
  flood(w, h, border, bg, (to, from) => {
    const d = near(to)
    if (d <= tol) return true
    return to !== from && d <= tol * 2.5 && dist(lab, to, at(lab, from)) <= MAX_STEP * strength
  })

  // İnce gölge/yansıma köprülerini kopar (açma işlemi)
  let fg: Uint8Array = bg.map((v) => 1 - v)
  fg = morph(morph(morph(morph(fg, w, h, false), w, h, false), w, h, true), w, h, true)

  // Yalnızca ana parçayı (ve ona yakın büyüklükteki parçaları) tut
  const seen = new Uint8Array(total)
  const parts: number[][] = []
  for (let i = 0; i < total; i++) {
    if (fg[i] && !seen[i]) parts.push(flood(w, h, [i], seen, (to) => fg[to] === 1))
  }
  const largest = parts.reduce((m, p) => Math.max(m, p.length), 0)
  const keep = new Uint8Array(total)
  for (const p of parts) if (p.length >= largest * 0.25) for (const i of p) keep[i] = 1

  // Parçanın içindeki delikleri doldur
  const outside = new Uint8Array(total)
  flood(w, h, border, outside, (to) => keep[to] === 0)

  let kept = 0
  for (let i = 0; i < total; i++) if (!outside[i]) kept++
  const borderRemoved = border.filter((i) => outside[i]).length / border.length
  if (kept < total * 0.05 || kept > total * 0.96 || borderRemoved < 0.8) return false

  // Kenar yumuşatma (3x3 ortalama)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let sum = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.min(w - 1, Math.max(0, x + dx))
          const ny = Math.min(h - 1, Math.max(0, y + dy))
          if (!outside[ny * w + nx]) sum++
        }
      }
      const a = outside[i] ? 0 : sum / 9
      data[i * 4 + 3] = Math.round(data[i * 4 + 3]! * a)
    }
  }
  return true
}
