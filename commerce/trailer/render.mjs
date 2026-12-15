// Deterministic 30 fps motion design. Both edits use the same soundtrack and cue points.
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const root = resolve(process.env.TRAILER_WORK || '.context/tmp/video')
const { createCanvas, loadImage, GlobalFonts } = createRequire(join(root, 'render.cjs'))(
  '@napi-rs/canvas',
)
for (const f of ['Anton', 'Inter'])
  if (!GlobalFonts.registerFromPath(join(root, '../' + f + '.ttf'), f)) throw Error(f)
const vertical = process.argv.includes('--vertical'),
  preview = process.argv.includes('--preview')
const tag = vertical ? 'vertical' : 'wide'
const W = vertical ? 1080 : 1920,
  H = vertical ? 1920 : 1080,
  D = 38.4,
  F = 30
const C = createCanvas(W, H),
  ctx = C.getContext('2d')
const imgs = {}
for (const f of readdirSync(root + '/panels'))
  if (f.endsWith('.png') && f !== 'overview.png')
    imgs[f.slice(0, -4)] = await loadImage(root + '/panels/' + f)
const ink = '#101113',
  paper = '#f7f5ed',
  fire = '#ff5e2a',
  jade = '#74e3b5'
const bounds = [0, 2, 4, 6.8, 9.6, 12.8, 16, 20.8, 24, 26.8, 30.4, 32, 33.6, 35.2, 36.8, 38.4]
const clamp = (n) => Math.max(0, Math.min(1, n))
const ease = (x) => 1 - (1 - clamp(x)) ** 4
const fmt = (n) => Math.round(n).toLocaleString('en-US')
const url = process.env.TRAILER_URL || 'Daybook'
let t, age, end, scene, front, soft, hot, bg, beat
const rect = (x, y, w, h, c) => {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}
function round(x, y, w, h, r, c) {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
function line(x, y, a, b, w, c) {
  ctx.strokeStyle = c
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(a, b)
  ctx.stroke()
}
function text(msg, x, y, size, color = front, max = W, align = 'left', font = 'Anton', weight = '400') {
  ctx.save()
  ctx.font = weight + ' ' + size + 'px ' + font
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  const m = ctx.measureText(msg)
  const r = Math.min(1, max / Math.max(1, m.width))
  ctx.translate(x, y)
  ctx.scale(r, 1)
  ctx.fillText(msg, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  ctx.restore()
}
function mono(msg, x, y, size = 26, color = front, max = W, align = 'left') {
  text(msg, x, y, size, color, max, align, 'Menlo', '700')
}
function sans(msg, x, y, size, color = front, max = W, align = 'left') {
  text(msg, x, y, size, color, max, align, 'Inter', '680')
}
function logo(x, y, s, col) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s / 40, s / 40)
  rect(0, 0, 6, 40, col)
  rect(9, 0, 8, 40, col)
  ctx.beginPath()
  ctx.arc(17, 20, 20, -Math.PI / 2, Math.PI / 2)
  ctx.arc(17, 20, 10, Math.PI / 2, -Math.PI / 2, true)
  ctx.fillStyle = col
  ctx.fill()
  ctx.restore()
}
function bgLayer(base, light) {
  const canvas = createCanvas(W, H),
    c = canvas.getContext('2d')
  const gr = c.createRadialGradient(W * 0.8, H * 0.52, 5, W * 0.8, H * 0.52, W * 0.81)
  gr.addColorStop(0, light)
  gr.addColorStop(1, base)
  c.fillStyle = gr
  c.fillRect(0, 0, W, H)
  c.fillStyle = base === ink ? '#ffffff19' : '#11111115'
  for (let j = 24; j < H; j += 36) for (let i = 24; i < W; i += 36) c.fillRect(i, j, 2, 2)
  return canvas
}
const black = bgLayer(ink, '#282529'),
  white = bgLayer(paper, '#e5e1d5'),
  red = bgLayer(fire, '#ff823a')
function chrome() {
  const pad = vertical ? 68 : 82,
    top = vertical ? 118 : 73,
    foot = vertical ? H - 170 : H - 71
  logo(pad, top - 20, 40, scene === 1 ? ink : hot)
  sans('Daybook', pad + 55, top, 39, front)
  mono('FOR MOIZ ALI   /   DEMO', W - pad, top, vertical ? 24 : 25, front, W * 0.48, 'right')
  const width = W - pad * 2
  for (let i = 0; i < 24; i++) {
    const x = pad + (i * width) / 24
    rect(x, foot, width / 24 - 6, 5, soft + '55')
    rect(x, foot, (width / 24 - 6) * clamp(t / 1.6 - i), 5, scene === 1 ? ink : hot)
  }
}
function shot(name, x, y, w, h, enter = age, tilt = 0, crop = 1) {
  const pic = imgs[name],
    ratio = pic.width / (pic.height * crop)
  const a = Math.min(w, h * ratio),
    b = a / ratio
  const k = ease(enter / 0.38),
    zoom = 0.89 + 0.11 * k + 0.026 * clamp(age / 3)
  ctx.save()
  ctx.translate(x + (1 - k) * 110, y + (1 - k) * 65)
  ctx.rotate(tilt + (1 - k) * 0.035)
  ctx.scale(zoom, zoom)
  const sx = -a / 2,
    sy = -b / 2
  ctx.shadowColor = '#00000040'
  ctx.shadowBlur = 23
  ctx.shadowOffsetY = 15
  round(sx - 6, sy - 6, a + 12, b + 12, 26, '#fcfcfb')
  ctx.shadowColor = 'transparent'
  ctx.beginPath()
  ctx.roundRect(sx, sy, a, b, 21)
  ctx.clip()
  ctx.drawImage(pic, 0, 0, pic.width, pic.height * crop, sx, sy, a, b)
  ctx.restore()
}
function callout(msg, x, y, a = age) {
  const k = ease(a / 0.2)
  if (k === 0) return
  ctx.save()
  ctx.translate(x, y + (1 - k) * 60)
  ctx.scale(k, k)
  const w = msg.length * 19 + 62
  round(-w / 2, -34, w, 68, 12, fire)
  mono(msg, 0, 0, 30, ink, w - 30, 'center')
  ctx.restore()
}
function copy(label, lines, notes) {
  const x = vertical ? 69 : 86,
    width = vertical ? 940 : 762,
    y = vertical ? 274 : 282
  const dy = vertical ? 160 : 169
  mono(label, x, y, vertical ? 34 : 29, hot, width)
  for (let i = 0; i < lines.length; i++) {
    const a = ease((age - 0.045 * i) / 0.3)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x - 6, y + 53 + i * dy, width + 16, dy)
    ctx.clip()
    text(
      lines[i],
      x,
      y + dy * 0.8 + 7 + dy * i + (1 - a) * dy,
      vertical ? 149 : 150,
      i === 1 ? hot : front,
      width,
    )
    ctx.restore()
  }
  const y0 = y + dy * lines.length + 103
  for (const [i, n] of notes.entries()) sans(n, x, y0 + i * 53, vertical ? 43 : 38, front, width)
}
function board(name, options = {}) {
  const { y = 0, w = 1, h = 1, dt = age, crop = 1, tilt = 0 } = options
  shot(
    name,
    vertical ? 540 : 1362,
    (vertical ? 1285 : 532) + y,
    (vertical ? 912 : 913) * w,
    (vertical ? 755 : 764) * h,
    dt,
    tilt,
    crop,
  )
}
function opener() {
  const first = scene === 0,
    k = ease(age / 0.38)
  const y = vertical ? 870 : 520
  for (let i = 0; i < 24; i++) {
    const x = (i * W) / 24
    const h = (0.08 + (first ? i : 24 - i) * 0.025) * H * ease((age - i * 0.018) / 0.6)
    rect(x, H - h, W / 24 - 5, h, first ? '#72ffc614' : '#6c1e0619')
  }
  mono(
    'CEDARVALE    /    NOVEMBER vs OCTOBER',
    W / 2,
    y - (vertical ? 332 : 297),
    vertical ? 32 : 32,
    front,
    W * 0.85,
    'center',
  )
  text(
    first ? 'SALES UP' : 'PROFIT DOWN',
    W / 2,
    y - (vertical ? 169 : 167),
    vertical ? 144 : 160,
    front,
    W * 0.85,
    'center',
  )
  ctx.save()
  ctx.translate(W / 2, y + (vertical ? 140 : 143))
  ctx.scale(0.75 + 0.25 * k, 0.75 + 0.25 * k)
  text(
    first ? '+' + (34.2 * ease(age / 0.53)).toFixed(1) + '%' : '−$' + fmt(23740 * ease(age / 0.45)),
    0,
    0,
    vertical ? 315 : 350,
    first ? jade : ink,
    W * 0.91,
    'center',
  )
  ctx.restore()
}
function render(now) {
  t = now
  scene = bounds.findLastIndex((x) => x <= now)
  age = now - bounds[scene]
  end = bounds[scene + 1] - now
  beat = Math.exp(-10 * (now % 0.4))
  bg = scene === 1 || scene === 10 ? red : [3, 5, 8, 11, 13].includes(scene) ? white : black
  front = bg === black ? paper : ink
  soft = bg === black ? '#e2e2e2' : '#272727'
  hot = bg === red ? ink : bg === black ? fire : '#cf4317'
  ctx.drawImage(bg, 0, 0)
  const y = vertical ? 1285 : 532
  switch (scene) {
    case 0:
    case 1:
      opener()
      break
    case 2:
      copy('01    PORTFOLIO', ['3 BRANDS.', 'ONE P&L.'], ['$2.61M net sales', '$347,551 net profit'])
      board('portfolio', { tilt: -0.017 })
      if (age > 1.1) callout('CEDARVALE   −30.2%', vertical ? 690 : 1510, y + 290, age - 1.1)
      break
    case 3:
      copy(
        '02    DAILY BRIEF',
        ['REFUNDS', 'SPIKED.'],
        ['3.7% of gross sales', 'vs 2.5% on prior Mondays'],
      )
      board('morning', { y: -155, w: 0.88, h: 0.51 })
      board('signals', { y: 174, w: 0.94, h: 0.44, dt: age - 0.12, crop: 0.51 })
      break
    case 4: {
      const on = age < 1.36
      copy(
        '03    90-DAY RETENTION',
        [on ? '49% REPEAT' : '37% REPEAT', on ? 'WITH RENEWALS' : 'MANUAL ONLY'],
        ['August cohort', '4,000 first-time buyers'],
      )
      board(on ? 'auto' : 'manual', { crop: 0.6, dt: on ? age : 1 })
      if (!on) callout('−12 PTS   /   AUTO OFF', vertical ? 622 : 1432, y + 314, age - 1.36)
      break
    }
    case 5:
      copy(
        '04    CLAUDE  /  RECORDED',
        ['PROFIT UP.', 'LESS PER ORDER.'],
        ['Contribution per order', 'fell $0.77 to $20.37.'],
      )
      board('bridge', { y: -173, h: 0.48 })
      board('claude', { y: 167, h: 0.43, w: 0.88, crop: 0.51, dt: age - 0.11 })
      break
    case 6: {
      const done = age >= 3.02
      copy(
        '05    MONTHLY CLOSE',
        done ? ['8 OF 8', 'MATCHED.'] : ['$4,820', 'BANK GAP.'],
        done
          ? ['Amazon paid Dec 2.', 'November profit holds.']
          : ['Store → ledger → bank', 'Check payout timing.'],
      )
      if (age < 1.75) board('cltable', { crop: 0.8 })
      else {
        board(done ? 'cl2' : 'cl1', { y: -145, dt: age - 1.75 })
        board('payout', { y: 157, w: 0.91, dt: age - 1.96 })
      }
      break
    }
    case 7: {
      const rushed = age >= 1.18
      copy('06    INVENTORY', rushed ? ['6 DAYS', 'RECOVERED.'] : ['6 DAYS', 'OUT OF STOCK.'], [
        'Deodorant  /  8,652 units',
        rushed ? 'Modeled with rush freight.' : 'At risk from Dec 13.',
      ])
      board(rushed ? 'rush' : 'stock')
      if (rushed) callout('EXPEDITE   /   ON', vertical ? 663 : 1500, y + 268, age - 1.18)
      break
    }
    case 8:
      copy(
        '07    CASH FORECAST',
        ['13 WEEKS.', '$896,117'],
        ['Projected closing cash', 'after $16,612 extra freight.'],
      )
      board('cash', { tilt: 0.012 })
      break
    case 9:
      copy(
        '08    RETAIL',
        ['298 STORES.', '60.2% MARGIN'],
        ['7.9 units / store / week', '$9,356 total deductions.'],
      )
      board('velocity', { y: -174, h: 0.48, w: 0.9 })
      board('deductions', { y: 194, h: 0.43, dt: age - 0.14 })
      break
    case 10:
    case 11:
    case 12:
    case 13: {
      const i = scene - 10
      const labels = ['WHAT I’D', 'CONNECT', 'REPLAY', 'FLAG ONLY']
      const words = ['DO NEXT.', 'ACCOUNTS.', '3 CLOSES.', 'EXCEPTIONS.']
      const foot = [
        '',
        'Shopify  /  Amazon  /  bank  /  ledger',
        'Verify each P&L against the books.',
        'Get a daily alert on your phone.',
      ]
      const mid = H * 0.49
      mono(
        i ? 'NEXT  /  0' + i + ' OF 03' : 'DAYBOOK   /   IMPLEMENTATION',
        W / 2,
        mid - 323,
        vertical ? 35 : 31,
        front,
        W * 0.84,
        'center',
      )
      for (let j = 0; j < 2; j++) {
        const k = ease((age - 0.05 * j) / 0.26)
        ctx.save()
        ctx.translate((1 - k) * W * (j ? -0.42 : 0.42), 0)
        text(
          j ? words[i] : labels[i],
          W / 2,
          mid - 119 + j * 231,
          vertical ? 218 : 211,
          j ? hot : front,
          W * 0.88,
          'center',
        )
        ctx.restore()
      }
      sans(foot[i], W / 2, mid + 340, vertical ? 45 : 43, front, W * 0.86, 'center')
      break
    }
    case 14:
      logo(W / 2 - 48, H * 0.5 - 278, 104, fire)
      text('DAYBOOK', W / 2, H * 0.49, vertical ? 223 : 260, front, W * 0.85, 'center')
      sans(url, W / 2, H * 0.5 + 197, vertical ? 48 : 53, fire, W * 0.87, 'center')
      break
  }
  if (scene < 14) chrome()
  // Four-frame cut with a leading hairline, synced to the air hits.
  if (scene > 0 && age < 0.155) {
    const k = ease(age / 0.155)
    rect(W * k, 0, W * (1 - k), H, scene === 1 || scene === 10 ? paper : fire)
    rect(W * k - 7, 0, 7, H, ink)
  }
}
const folder = root + '/frames-' + tag
if (preview) {
  mkdirSync(folder, { recursive: true })
  const samples = [
    1, 3.25, 5.4, 8.5, 10.8, 12.2, 15, 16.9, 18.4, 19.8, 21.6, 23.2, 25.1, 28.8, 31.5, 32.8, 34.6, 36,
    38,
  ]
  for (const [i, time] of samples.entries()) {
    render(time)
    writeFileSync(folder + '/' + String(i).padStart(2, '0') + '.png', C.toBuffer('image/png'))
  }
} else {
  const out = root + '/daybook' + (vertical ? '-vertical' : '') + '.mp4'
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
      join(root, '../audio/soundtrack.wav'),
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
      '192k',
      '-movflags',
      '+faststart',
      out,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const exit = once(ff, 'close')
  for (let n = 0; n < Math.round(F * D); n++) {
    render(n / F)
    if (!ff.stdin.write(C.data())) await once(ff.stdin, 'drain')
    if (n % 210 === 0) console.log(tag, n)
  }
  ff.stdin.end()
  if ((await exit)[0]) throw Error('encode failed')
}
