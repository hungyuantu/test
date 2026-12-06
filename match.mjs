// For a DOM font size that Canvas does not reproduce, searches the Canvas sizes nearby for one
// whose width matches the DOM exactly.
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
  const texts = ['the quick brown fox jumps over the lazy dog '.repeat(8).trim(),
    'Sphinx of black quartz, judge my vow; pack my box with five dozen liquor jugs.']
  const s = document.getElementById('s')
  const ctx = document.createElement('canvas').getContext('2d')
  const out = []
  for (const dom of [15.3, 15.35, 16.4, 18.65, 18.7]) {
    await document.fonts.load(`${dom}px P`)
    s.style.fontSize = dom + 'px'
    const want = texts.map(t => { s.textContent = t; return s.getBoundingClientRect().width })
    const hits = []
    const scaled = []
    for (let k = -120; k <= 120; k++) {
      const size = dom + k / 240
      ctx.font = `${size}px P`
      const got = texts.map(t => ctx.measureText(t).width)
      if (Math.max(...got.map((g, i) => Math.abs(g - want[i]))) < 0.01) hits.push(+size.toFixed(4))
      // Shaping at one size and then scaling linearly to the requested size would match here.
      const far = got.map((g, i) => Math.abs(g * dom / size - want[i]))
      if (Math.max(...far) < 0.01) scaled.push(+size.toFixed(4))
    }
    out.push([dom, hits, scaled])
  }
  return out
})
await browser.close()
for (const [dom, hits, scaled] of rows) {
  console.log(`dom ${dom}  canvas sizes that match: ${show(hits)}  shaped then scaled: ${show(scaled)}`)
}

// helpers ----

function show(list) {
  return list.length ? `${list[0]}..${list.at(-1)} (${list.length})` : 'none'
}
