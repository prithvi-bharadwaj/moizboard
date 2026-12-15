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
  D = 39.7,
  F = 30
const S = W / width,
  B = Math.round(S * height)
const canvas = createCanvas(W, H),
  c = canvas.getContext('2d')
const cues = readFileSync(new URL('./moizboard.vtt', import.meta.url), 'utf8')
  .trim()
  .split('\n\n')
  .slice(1)
  .map((s) => {
    const [time, ...lines] = s.split('\n')
    return { t: +time.split(' ')[0].slice(-6), lines }
  })
const cl = (x) => Math.max(0, Math.min(x, 1)),
  smooth = (x) => cl(x) ** 2 * (3 - 2 * cl(x))
const interp = (a, b, k) => a + (b - a) * k
// Slow push-ins on dense parts of the desktop report.
const keys = [
  [0, 1, 0, 0],
  [5.37, 1, 0, 0],
  [6.65, 1.2, 0.7, 0.95],
  [8.72, 1.2, 0.7, 0.95],
  [9.79, 1.13, 0.98, 0.02],
  [12.78, 1.13, 0.98, 0.02],
  [13.52, 1.29, 1, 0.53],
  [15.86, 1.29, 1, 0.53],
  [16.41, 1, 0, 0],
  [22.43, 1, 0, 0],
  [24.19, 1.13, 1, 0.05],
  [25.16, 1.13, 1, 0.05],
  [25.84, 1.15, 0.5, 0.7],
  [29.48, 1.15, 0.5, 0.7],
  [30.13, 1.12, 0.98, 0],
  [35.8, 1.12, 0.98, 0],
  [36.8, 1, 0, 0],
]
function framing(t) {
  if (phone) return [1, 0, 0]
  const a = keys.findLast((k) => k[0] <= t),
    b = keys.find((k) => k[0] > t)
  if (!b) return a.slice(1)
  return a.slice(1).map((v, i) => interp(v, b[i + 1], smooth((t - a[0]) / (b[0] - a[0]))))
}
function dot(x, y, r, fill, stroke, w) {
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
function pointer(t) {
  const a = moves.findLast((m) => m.t <= t) || { x: width * 0.68, y: height * 0.35, t: 0 }
  const b = moves.find((m) => m.t > t)
  if (!phone) {
    const f = b ? smooth(1 - (b.t - t) / Math.min(0.62, b.t - a.t - 0.09)) : 0
    const x = interp(a.x, b?.x || a.x, f),
      y = interp(a.y, b?.y || a.y, f) - 12 * Math.sin(Math.PI * f)
    c.save()
    c.translate(x, y)
    const scale = 1.08 - (a.click ? 0.22 * Math.exp(-((t - a.t) * 18)) : 0)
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
    c.globalAlpha = smooth((age + 0.26) / 0.16) * (1 - smooth(age / 0.35))
    if (age < 0 || phone) {
      const r = (phone ? 16 : 13) * (1 - 0.24 * smooth((age + 0.09) / 0.09))
      dot(m.x, m.y, r, '#ff621f66', '#ffffff', 1.5)
      dot(m.x, m.y, r - 1.5, '#ff733400', '#f05918', 1.6)
    }
    if (age >= 0)
      dot(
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
let last, image
async function frame(t) {
  const shot = shots.findLast((s) => s.t <= t)
  if (shot.name !== last) {
    image = await loadImage(join(dir, shot.name))
    last = shot.name
  }
  const [z, ax, ay] = framing(t)
  c.fillStyle = '#161719'
  c.fillRect(0, 0, W, H)
  c.save()
  c.beginPath()
  c.rect(0, 0, W, B)
  c.clip()
  c.translate(-W * (z - 1) * ax, -B * (z - 1) * ay)
  c.scale(S * z, S * z)
  c.drawImage(image, 0, 0, width, height)
  pointer(t)
  c.restore()
  const caption = cues.findLast((q) => q.t <= t)
  const lines = phone ? caption.lines : [caption.lines.join(' ')]
  c.font = '550 ' + (phone ? 48 : 36) + 'px Inter'
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  lines.forEach((l, i) =>
    c.fillText(l, W / 2, (H + B) / 2 + (i - (lines.length - 1) / 2) * 57 + 1, W - 64),
  )
  c.fillStyle = '#ff6b35'
  c.fillRect(0, H - 6, (W * t) / D, 6)
}
const base = join(root, 'moizboard' + (phone ? '-vertical' : ''))
if (preview) {
  const folder = dir + '-review'
  mkdirSync(folder, { recursive: true })
  for (const t of [1, 4, 6, 8, 11, 14, 15.72, 17, 19, 23, 27, 31, 35, 38.5]) {
    await frame(t)
    writeFileSync(
      folder + '/' + String(t * 100).padStart(4, '0') + '.png',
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
