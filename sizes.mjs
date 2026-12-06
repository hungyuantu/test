// Sweeps the font size and reports how DOM and Canvas widths of one long string follow it, to see
// which of the two quantizes the size.
import { chromium, firefox, webkit } from 'playwright'
import { readFileSync } from 'node:fs'

const ENGINES = { chromium, firefox, webkit }
const engine = process.env.ENGINES || 'firefox'
const data = readFileSync('data/fonts/lmroman10-regular.otf').toString('base64')
const html = `<style>@font-face{font-family:P;src:url(data:font/otf;base64,${data})}
#s{font-family:P;white-space:nowrap;font-kerning:normal}</style><span id="s"></span>`

const browser = await ENGINES[engine].launch({ executablePath: process.env.EXEC || undefined })
const page = await browser.newPage()
await page.setContent(html)
const rows = await page.evaluate(async () => {
  const text = 'the quick brown fox jumps over the lazy dog '.repeat(8).trim()
  const s = document.getElementById('s')
  const ctx = document.createElement('canvas').getContext('2d')
  const out = []
  for (let k = 0; k <= 80; k++) {
    const px = +(15 + k * 0.05).toFixed(2)
    await document.fonts.load(`${px}px P`)
    s.style.fontSize = px + 'px'
    s.textContent = text
    const dom = s.getBoundingClientRect().width
    ctx.font = `${px}px P`
    out.push([px, dom, ctx.measureText(text).width])
  }
  return out
})
await browser.close()
// Width per px of size stays constant when a side follows the size exactly.
for (const [px, dom, canvas] of rows) {
  console.log(`${px.toFixed(2)}  dom/px ${(dom / px).toFixed(4)}  canvas/px ${(canvas / px).toFixed(4)}` +
    `  dom-canvas ${(dom - canvas).toFixed(3)}`)
}
