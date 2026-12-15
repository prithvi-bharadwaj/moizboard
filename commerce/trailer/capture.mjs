// Drive the published UI. Every shot is a native Chrome frame from this one session.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
const base = process.argv[2] || 'http://127.0.0.1:5229'
const root = process.env.TRAILER_WORK || '.context/tmp/video'
const b = await chromium.launch({ channel: 'chrome' })
async function record(phone) {
  const width = phone ? 432 : 1312,
    height = phone ? 702 : 688
  const dir = root + (phone ? '/phone' : '/desktop')
  mkdirSync(dir, { recursive: true })
  const page = await b.newPage({
    viewport: { width, height },
    deviceScaleFactor: phone ? 3 : 2,
    hasTouch: phone,
    isMobile: phone,
  })
  page.setDefaultTimeout(4000)
  await page.goto(base + '/?view=portfolio')
  await page.waitForSelector('.founder-rank')
  await page.evaluate(() => document.fonts.ready)
  const shots = [],
    moves = []
  const locator = (sel) => page.locator(sel).first()
  async function snap(t, tag) {
    const name = String(shots.length).padStart(2, '0') + '-' + tag + '.png'
    await page.screenshot({ path: dir + '/' + name, animations: 'disabled' })
    shots.push({ t, name })
  }
  async function point(t, sel, x = 0.5, y = 0.5, tag = '') {
    const el = locator(sel)
    await el.waitFor()
    const box = await el.boundingBox()
    x = box.x + x * box.width
    y = box.y + y * box.height
    const hit = await el.evaluate(
      (el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
      [x, y],
    )
    if (!hit) throw Error('Target obscured ' + [phone, sel, x, y, JSON.stringify(box)])
    moves.push({ t, x, y, click: !!tag })
    if (!tag) return
    if (phone) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await page.waitForTimeout(230)
    await snap(t + 0.025, tag)
  }
  async function scroll(t, delta) {
    const start = await page.evaluate(() => scrollY)
    for (let k = 1; k <= 12; k++) {
      await page.evaluate(
        (y) => window.scrollTo(0, y),
        start + delta * (0.5 - 0.5 * Math.cos((Math.PI * k) / 12)),
      )
      await snap(t + k / 30, 'scroll')
    }
  }
  await snap(0, 'portfolio')
  await point(1.85, '.founder-rank', 0.21, 0.45)
  await point(2.58, '.founder-rank:nth-of-type(2)', 0.21, 0.45)
  await point(3.7, '[aria-label="Open Native overview"]', 0.25, 0.36, 'native')
  await point(5.1, '.brief', 0.66, 0.52, 'profit')
  await point(6.95, '.disclose', 0.39, 0.54, 'sales')
  if (phone) await scroll(7.25, 184)
  await point(8.1, '.child', 0.38, 0.45)
  if (phone) await scroll(9.18, -184)
  await point(9.82, '.bridge .heading', 0.88, 0.49, 'math')
  await point(11.2, '.math', 0.47, 0.4)
  await point(12.94, phone ? '.dock button:last-child' : 'header .btn.dark', 0.46, 0.5, 'claude')
  await point(14.25, '.answer', 0.38, 0.31)
  await point(15.34, '.prompt:nth-of-type(2)', 0.45, 0.5, 'buyers')
  await point(16.17, '.answer button', 0.51, 0.5, 'retention')
  await point(17.7, '.renewals', 0.92, 0.5, 'repeat')
  await point(18.76, '.big-rate', 0.86, 0.8)
  if (phone) await point(21.43, '.dock button', 0.46, 0.56, 'overview')
  await point(
    22.22,
    phone ? '.jump button:nth-of-type(3)' : 'aside [title="Monthly close"]',
    0.5,
    0.52,
    'close',
  )
  await point(23.43, '.cl-message h2', 0.55, 0.62)
  await point(25.21, '.cl-hero .btn', 0.68, 0.5, 'review')
  await point(27.23, '.cl-evidence', 0.56, 0.59)
  await point(29.53, '.cl-review .btn.dark', 0.55, 0.53, 'applied')
  await point(30.6, '.cl-ring', 0.54, 0.6)
  await point(31.85, '.cl-message p', 0.42, 0.5)
  const dl = page.waitForEvent('download')
  await point(33.94, '.cl-recon .heading .btn', 0.63, 0.52, 'export')
  await (await dl).saveAs(dir + '/close.csv')
  await locator('.cl-exported').waitFor()
  await point(35.14, '.cl-exported', 0.28, 0.68)
  await point(36.79, '.cl-hero .btn', 0.47, 0.51, 'statement')
  await scroll(37.35, phone ? 280 : 185)
  await point(38.32, '.pl .highlight', 0.54, 0.51)
  writeFileSync(dir + '/track.json', JSON.stringify({ width, height, shots, moves }, null, 2))
  await page.close()
}
try {
  await Promise.all([record(true), record(false)])
} finally {
  await b.close()
}
