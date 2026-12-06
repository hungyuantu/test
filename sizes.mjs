// Sweeps the font size and reports width per px for the DOM and for Canvas, under several
// settings, to see which side quantizes the size and whether any setting removes the gap.
import { chromium, firefox, webkit } from 'playwright'
import { readFileSync } from 'node:fs'

const ENGINES = { chromium, firefox, webkit }
const engine = process.env.ENGINES || 'firefox'
const data = readFileSync('data/fonts/lmroman10-regular.otf').toString('base64')
const html = `<style>@font-face{font-family:P;src:url(data:font/otf;base64,${data})}
span{font-family:P;white-space:nowrap;font-kerning:normal}
#g{text-rendering:geometricPrecision}
#o{text-rendering:optimizeSpeed}</style>
<span id="s"></span><br><span id="g"></span><br><span id="o"></span>`

const browser = await ENGINES[engine].launch({ executablePath: process.env.EXEC || undefined })
const page = await browser.newPage()
await page.setContent(html)
const rows = await page.evaluate(async () => {
  const text = 'the quick brown fox jumps over the lazy dog '.repeat(8).trim()
  const spans = ['s', 'g', 'o'].map(id => document.getElementById(id))
  const ctx = document.createElement('canvas').getContext('2d')
  const off = new OffscreenCanvas(1, 1).getContext('2d')
  const out = []
  for (let k = 0; k <= 80; k++) {
    const px = +(15 + k * 0.02).toFixed(2)
    await document.fonts.load(`${px}px P`)
    const dom = spans.map(s => {
      s.style.fontSize = px + 'px'
      s.textContent = text
      return s.getBoundingClientRect().width
    })
    ctx.font = `${px}px P`
    off.font = `${px}px P`
    const back = ctx.font
    const canvas = ctx.measureText(text).width
    const offscreen = off.measureText(text).width
    // Measuring at 4x and dividing back avoids whatever rounding the size gets near 16px.
    ctx.font = `${px * 4}px P`
    const big = ctx.measureText(text).width / 4
    out.push({ px, back, dom, canvas, offscreen, big })
  }
  return out
})
await browser.close()
// Width per px is flat for a side that follows the size exactly and steps for one that rounds it.
for (const r of rows) {
  const per = v => (v / r.px).toFixed(4)
  console.log(`${r.px.toFixed(2)}  font "${r.back}"  dom ${r.dom.map(per).join(' ')}` +
    `  canvas ${per(r.canvas)}  offscreen ${per(r.offscreen)}  4x ${per(r.big)}`)
}
