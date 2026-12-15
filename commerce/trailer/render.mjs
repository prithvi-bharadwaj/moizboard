// Assemble the captured browser frames at 30 fps. No recreated dashboard UI.
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const root = resolve(process.env.TRAILER_WORK || '.context/tmp/video')
const { createCanvas, loadImage, GlobalFonts } = createRequire(join(root, 'render.cjs'))(
  '@napi-rs/canvas',
)
if (!GlobalFonts.registerFromPath(join(root, '../Inter.ttf'), 'Inter'))
  throw Error('Missing Inter.ttf')
const phone = process.argv.includes('--vertical'),
  preview = process.argv.includes('--preview')
const name = phone ? 'phone' : 'desktop',
  dir = join(root, name)
const { width, height, moves, shots } = JSON.parse(readFileSync(dir + '/track.json'))
const W = phone ? 1080 : 1920,
  H = phone ? 1920 : 1080,
  D = 24.6,
  F = 30
const A = W - 72,
  S = A / width,
  B = Math.round(S * height),
  X = 36,
  Y = 36,
  R = phone ? 34 : 26
const canvas = createCanvas(W, H),
  c = canvas.getContext('2d'),
  sample = createCanvas(A, B),
  sc = sample.getContext('2d')
const seconds = (s) => s.split(':').reduce((n, part) => n * 60 + Number(part), 0)
const cues = readFileSync(new URL('./moizboard.vtt', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n\s*\r?\n/)
  .flatMap((block) => {
    const rows = block.split(/\r?\n/), i = rows.findIndex((s) => s.includes('-->'))
    if (i < 0) return []
    const [start, end] = rows[i].split(/\s+-->\s+/)
    return [{ t: seconds(start), end: seconds(end.split(/\s/)[0]), lines: rows.slice(i + 1) }]
  })
const cl = (x) => Math.max(0, Math.min(x, 1)),
  smooth = (x) => cl(x) ** 2 * (3 - 2 * cl(x))
const interp = (a, b, k) => a + (b - a) * k
// Analytic unit-step response: mass 1, stiffness 170, damping 26.
// Adding target deltas preserves both position and velocity at interruptions.
const spring = (t) => t <= 0 ? 0 : 1 - Math.exp(-13 * t) * (Math.cos(t) + 13 * Math.sin(t))
const maxZoom = phone ? 1.2 : 1.6,
  margin = phone ? 90 : 140,
  wide = [1, 0, 0]
const offset = (size, z, x) => Math.max(size * (1 - z), Math.min(0, x))
function fit(start, end = start + 1.3) {
  const points = moves.filter((m) => m.t >= start && m.t <= end + 1e-6),
    xs = points.map((m) => m.x), ys = points.map((m) => m.y),
    left = Math.min(...xs), right = Math.max(...xs),
    top = Math.min(...ys), bottom = Math.max(...ys)
  const z = Math.max(1, Math.min(maxZoom, width / (right - left + 2 * margin),
    height / (bottom - top + 2 * margin)))
  return [z, offset(width, z, (width - (left + right) * z) / 2),
    offset(height, z, (height - (top + bottom) * z) / 2)]
}
// Hold each explanation through its follow-up taps. Claude fills the phone
// and sits against the right edge on desktop.
const holds = [
  [10.2, 12.95, wide],
  [12.95, 16.25, [1.04, -0.04 * width * (phone ? 0.5 : 1), -0.02 * height]],
  [17.55, 19.2, fit(17.55)], // toggle and 37% headline
  [19.2, D, fit(19.2, 22.8)], // monthly close, review, apply, export and result
]
const keys = holds.map(([start, , target]) => [start, ...target])
for (let i = 0; i < moves.length; i++) {
  const { t } = moves[i]
  if (t < 0.8 || t >= D - 1 || holds.some(([start, end]) => t >= start && t < end)) continue
  keys.push([t, ...fit(t)])
  if ((moves[i + 1]?.t ?? D) - t > 1.3 + 1e-6) keys.push([t + 0.8, ...wide])
}
keys.sort((a, b) => a[0] - b[0])
function framing(t) {
  const v = [1, 0, 0]
  let previous = [1, 0, 0]
  for (const [at, ...target] of keys) {
    if (at > t) break
    const k = spring(t - at)
    target.forEach((n, i) => { v[i] += (n - previous[i]) * k })
    previous = target
  }
  // Reach an exact wide hold for the last second, with zero endpoint velocity.
  const out = 1 - smooth((t - (D - 1.7)) / 0.7)
  const z = Math.min(maxZoom, Math.max(1, 1 + (v[0] - 1) * out))
  return [z, offset(width, z, v[1] * out), offset(height, z, v[2] * out)]
}
function pointerPosition(t) {
  const a = moves.findLast((m) => m.t <= t) || { x: width * 0.68, y: height * 0.35, t: 0 },
    b = moves.find((m) => m.t > t)
  if (!b) return [a.x, a.y]
  const duration = Math.min(0.55, b.t - a.t),
    f = spring(cl((t - b.t + duration) / duration) * 0.55) / spring(0.55)
  return [interp(a.x, b.x, f), interp(a.y, b.y, f) - 8 * Math.sin(Math.PI * f)]
}
function dot(c, x, y, r, fill, stroke, w) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  if (w) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke()
  }
}
function pointer(c, t) {
  const a = moves.findLast((m) => m.t <= t),
    [x, y] = pointerPosition(t)
  if (!phone) {
    c.save()
    c.translate(x, y)
    const scale = 1.08 - (a?.click ? 0.22 * Math.exp(-((t - a.t) * 18)) : 0)
    c.scale(scale, scale)
    c.shadowColor = '#1115'
    c.shadowBlur = 5
    c.shadowOffsetY = 2
    c.beginPath()
    c.moveTo(0, 0)
    for (const p of [
      [1, 23],
      [7, 17],
      [12, 27],
      [16.5, 25],
      [11.6, 15],
      [20, 15],
    ])
      c.lineTo(...p)
    c.closePath()
    c.lineJoin = 'round'
    c.lineWidth = 2.5
    c.strokeStyle = 'white'
    c.stroke()
    c.fillStyle = '#111217'
    c.fill()
    c.restore()
  }
  for (const m of moves) {
    if (!m.click) continue
    const age = t - m.t
    if (age < -0.26 || age > 0.36) continue
    c.save()
    c.globalAlpha *= smooth((age + 0.26) / 0.16) * (1 - smooth(age / 0.35))
    if (age < 0 || phone) {
      const r = (phone ? 16 : 13) * (1 - 0.24 * smooth((age + 0.09) / 0.09))
      dot(c, age < 0 ? x : m.x, age < 0 ? y : m.y, r, '#ff621f66', '#ffffff', 1.5)
      dot(c, age < 0 ? x : m.x, age < 0 ? y : m.y, r - 1.5, '#ff733400', '#f05918', 1.6)
    }
    if (age >= 0)
      dot(
        c,
        m.x,
        m.y,
        14 + (phone ? 24 : 29) * (1 - (1 - cl(age / 0.36)) ** 2),
        '#f5641d12',
        '#ff641d',
        2,
      )
    c.restore()
  }
}
const images = new Map()
async function shotImage(shot) {
  if (!images.has(shot.name)) images.set(shot.name, await loadImage(join(dir, shot.name)))
  // Keep just the nearby shots; random-access previews still reload correctly.
  if (images.size > 4) images.delete(images.keys().next().value)
  return images.get(shot.name)
}
function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
const crossfade = 0.07
async function page(t, index) {
  const shot = shots[index],
    image = await shotImage(shot),
    fade = cl((t - shot.t) / crossfade),
    previous = index > 0 && fade < 1 ? await shotImage(shots[index - 1]) : null,
    [z, x, y] = framing(t)
  sc.clearRect(0, 0, A, B)
  sc.save()
  sc.translate(x * S, y * B / height)
  sc.scale(S * z, B / height * z)
  if (previous) sc.drawImage(previous, 0, 0, width, height)
  sc.globalAlpha = previous ? fade : 1
  sc.drawImage(image, 0, 0, width, height)
  sc.globalAlpha = 1
  pointer(sc, t)
  sc.restore()
}
function captionLines(cue, size) {
  c.font = '700 ' + size + 'px Inter'
  const lines = [], max = phone ? W - 112 : W - 240
  for (const line of cue.lines) {
    let row = ''
    for (const word of line.split(/\s+/)) {
      const next = row ? row + ' ' + word : word
      if (row && c.measureText(next).width > max) { lines.push(row); row = word }
      else row = next
    }
    lines.push(row)
  }
  return lines
}
async function frame(t) {
  const bg = c.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0e0f12')
  bg.addColorStop(1, '#1a1512')
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(W * 0.8, H * 0.72, 0, W * 0.8, H * 0.72, W * 0.85)
  glow.addColorStop(0, '#ff6b3510')
  glow.addColorStop(1, '#ff6b3500')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)
  c.save()
  rounded(c, X, Y, A, B, R)
  c.shadowColor = '#000a'
  c.shadowBlur = 48
  c.shadowOffsetY = 16
  c.fillStyle = '#141519'
  c.fill()
  c.restore()
  c.save()
  rounded(c, X, Y, A, B, R)
  c.clip()
  const index = Math.max(0, shots.findLastIndex((s) => s.t <= t)),
    before = framing(Math.max(0, t - 1 / F)), after = framing(t),
    speed = Math.max(Math.abs(after[0] - before[0]) * A,
      Math.abs(after[1] - before[1]) * S, Math.abs(after[2] - before[2]) * B / height),
    shutter = Math.min(0.35, 3 / Math.max(1, speed)) / F,
    blur = speed > 12 && t - shutter >= shots[index].t + crossfade
  // Keep the current frame dominant and never sample across a transition.
  for (const [i, alpha] of (blur ? [1, 0.1, 0.05] : [1]).entries()) {
    await page(t - i * shutter / 2, index)
    c.globalAlpha = alpha
    c.drawImage(sample, X, Y)
  }
  c.restore()
  rounded(c, X + 0.5, Y + 0.5, A - 1, B - 1, R)
  c.strokeStyle = '#ffffff14'
  c.lineWidth = 1
  c.stroke()
  const caption = cues.findLast((q) => q.t <= t && t < q.end)
  if (caption) {
    let size = phone ? 68 : 44, lines = captionLines(caption, size)
    while (lines.length > 2 || lines.some((l) => c.measureText(l).width > (phone ? W - 112 : W - 240))) {
      size -= 2
      lines = captionLines(caption, size)
    }
    const pop = cl(spring((t - caption.t) * 2)),
      lineHeight = size * 1.16,
      pillW = Math.max(...lines.map((l) => c.measureText(l).width)) + 64,
      pillH = lines.length * lineHeight + 30,
      y = phone ? (Y + B + H - 6) / 2 : Y + B - 28 - pillH / 2
    c.save()
    c.translate(W / 2, y)
    c.scale(interp(0.92, 1, pop), interp(0.92, 1, pop))
    c.globalAlpha = pop
    if (!phone) {
      rounded(c, -pillW / 2, -pillH / 2, pillW, pillH, 24)
      c.fillStyle = '#0e0f12e8'
      c.fill()
    }
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * lineHeight))
    c.restore()
  }
  c.fillStyle = '#ff6b35'
  c.fillRect(0, H - 6, W * cl(t / D), 6)
}
const base = join(root, 'moizboard' + (phone ? '-vertical' : ''))
if (preview) {
  const folder = dir + '-review'
  mkdirSync(folder, { recursive: true })
  for (const t of [0.5, 2, 3.2, 5, 6.4, 8, 9.6, 11, 13.3, 15.6, 17.8, 19.9, 20.9, 21.5, 22.2, 23.9]) {
    await frame(t)
    writeFileSync(
      folder + '/' + String(Math.round(t * 100)).padStart(4, '0') + '.png',
      canvas.toBuffer('image/png'),
    )
  }
} else {
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgba',
      '-video_size',
      W + 'x' + H,
      '-framerate',
      String(F),
      '-i',
      'pipe:0',
      '-i',
      join(root, '../audio/' + name + '.wav'),
      '-c:v',
      'libx264',
      '-threads',
      '6',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-vf',
      'scale=out_color_matrix=bt709',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      base + '.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const exit = once(ff, 'close')
  for (let n = 0; n < Math.round(D * F); n++) {
    await frame(n / F)
    if (n === 39) writeFileSync(base + '.jpg', canvas.toBuffer('image/jpeg', 92))
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  if ((await exit)[0]) throw Error('FFmpeg failed')
}
