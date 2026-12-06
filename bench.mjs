import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium, firefox, webkit } from 'playwright'

const require = createRequire(import.meta.url)
const { hyphenateSync } = require('hyphen/en-us')

const BOOKS = ['austen-emma', 'melville-moby_dick', 'chesterton-thursday', 'carroll-alice']
const ENGINES = { chromium, firefox, webkit }
const env = process.env

// Bundled fonts are embedded as regular, italic and bold faces; variable fonts cover bold through
// their weight axis. Georgia and system-ui come from macOS and cannot be redistributed.
const FONTS = {
  lmroman: { regular: 'lmroman10-regular.otf', italic: 'lmroman10-italic.otf',
    bold: 'lmroman10-bold.otf' },
  garamond: { regular: 'EBGaramond.ttf', italic: 'EBGaramond-Italic.ttf' },
  sourceserif: { regular: 'SourceSerif4.ttf', italic: 'SourceSerif4-Italic.ttf' },
  inter: { regular: 'Inter.ttf', italic: 'Inter-Italic.ttf' },
  georgia: { local: 'Georgia' },
  system: { local: 'system-ui' },
}

const names = list(env.ENGINES, 'chromium,firefox,webkit')
const fonts = list(env.FONTS, Object.keys(FONTS).join(','))
// Layout does not depend on the device pixel ratio, so one ratio is enough by default.
const dprs = list(env.DPRS, '1').map(Number)
// Fractional sizes stand in for page zoom and rem-based sizing.
const sizes = list(env.SIZES, '17').map(Number)
const widths = list(env.WIDTHS, '358,357.33,680,679.6').flatMap(span)
const styled = env.STYLES !== '0'
// Spaces either stay in the text font or take the one-glyph Goldilocks font built by gen/space.py.
const goldi = env.SPACE === 'font'
const paras = BOOKS.flatMap(book => pick(readFileSync(`data/${book}.txt`, 'utf8')))
// A space span in another font would grow the line box, so it gets zero line height.
const html = `<style>${faces().join('\n')}
.run{white-space:nowrap}
.it{font-style:italic}
.bd{font-weight:700}
.sp{font-family:Goldilocks;line-height:0}
#host{text-align:left;hyphens:manual;overflow-wrap:normal;white-space:normal;font-kerning:normal}
</style><div id="host"></div>`

mkdirSync('out', { recursive: true })
for (const name of names) {
  const browser = name === 'msedge'
    ? await chromium.launch({ channel: 'msedge' })
    : await ENGINES[name].launch({ executablePath: env.EXEC || undefined })
  const version = browser.version()
  for (const font of fonts) {
    for (const dpr of dprs) for (const px of sizes) {
      const family = FONTS[font].local ?? `Probe-${font}`
      const page = await browser.newPage({ deviceScaleFactor: dpr })
      await page.setContent(html)
      await page.addScriptTag({ path: 'probe.js' })
      await page.evaluate(([f, s]) => Promise.all(['', 'italic ', 'bold ']
        .map(v => document.fonts.load(`${v}${s}px ${f}`))
        .concat(document.fonts.load(`${s}px Goldilocks`))), [family, px])
      const results = {}
      for (const W of widths) {
        const cfg = { W, eps: Number(env.EPS || 1), px, family, slack: 2, goldi }
        cfg.scale = Number(env.SCALE || 1)
        results[W] = await page.evaluate(([p, c]) => window.probe(p, c), [paras, cfg])
      }
      await page.close()
      const meta = { engine: name, version, font, dpr, px, goldi, styled, count: paras.length }
      const tag = `${styled ? '' : '-plain'}${goldi ? '-goldi' : ''}`
      const file = `out/${name}-${font}-dpr${dpr}-px${px}${tag}.json`
      writeFileSync(file, JSON.stringify({ ...meta, results }))
      console.log(`${name} ${version} ${font} dpr ${dpr} px ${px} -> ${file}`)
    }
  }
  await browser.close()
}

// helpers ----

function list(value, fallback) {
  return (value || fallback).split(',')
}

// Expands "from:to:count" into count evenly spaced widths, so a sweep lands on fractional values.
function span(item) {
  const [from, to, count] = item.split(':').map(Number)
  if (to === undefined) return [from]
  return Array.from({ length: count }, (_, k) => +(from + k * (to - from) / (count - 1)).toFixed(3))
}

function faces() {
  const out = []
  for (const [key, f] of Object.entries(FONTS)) {
    if (f.local) continue
    const weight = f.bold ? '400' : '100 900'
    out.push(face(key, f.regular, 'normal', weight), face(key, f.italic, 'italic', weight))
    if (f.bold) out.push(face(key, f.bold, 'normal', '700'))
  }
  const data = readFileSync('data/fonts/goldilocks-space.ttf').toString('base64')
  out.push(`@font-face{font-family:Goldilocks;src:url(data:font/ttf;base64,${data})}`)
  return out
}

function face(key, file, style, weight) {
  const data = readFileSync(`data/fonts/${file}`).toString('base64')
  return `@font-face{font-family:Probe-${key};font-style:${style};font-weight:${weight};` +
    `src:url(data:font/ttf;base64,${data})}`
}

function pick(raw) {
  return raw.split(/\n\s*\n/)
    .map(p => p.replace(/\s+/g, ' ').replace(/--/g, ' — ').trim())
    .map(p => p.replace(/(\w)-(\w)/g, '$1‑$2'))
    .filter(p => p.length >= 500 && p.length <= 2000)
    .filter(p => /^[A-Za-z0-9 ,.;:'"!?()_—‑]+$/.test(p))
    .slice(0, 100)
    .map(split)
}

// Gutenberg marks italics with underscores. Every 23rd regular word is set bold as well, so most
// paragraphs switch font several times.
function split(p) {
  const words = []
  let italic = false
  for (const raw of p.split(' ').filter(Boolean)) {
    const open = raw.startsWith('_') || /^\W_/.test(raw)
    const close = raw.includes('_') && !(open && raw.indexOf('_') === raw.lastIndexOf('_'))
    const t = raw.replace(/_/g, '')
    if (!t) continue
    if (open) italic = true
    const s = !styled ? 0 : italic ? 1 : words.length % 23 === 22 ? 2 : 0
    if (close || (open && raw.endsWith('_'))) italic = false
    words.push({ t, s })
  }
  const hyph = words.map(({ t }) => {
    const m = /^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/.exec(t)
    if (!m || m[2].length < 5) return []
    const parts = hyphenateSync(m[2], { hyphenChar: '|' }).split('|')
    const cuts = []
    let at = 0
    for (const part of parts.slice(0, -1)) {
      at += part.length
      // Chrome keeps an f-ligature whole across a soft hyphen between inline elements, drawing
      // "suffi-" over "ce", so the probe never offers a break after an f. Fonts differ in which
      // f-pairs ligate (Source Serif also joins "ft"), so every f is excluded.
      const lig = /f$/.test(m[2].slice(0, at))
      if (at >= 2 && m[2].length - at >= 3 && !lig) cuts.push(m[1].length + at)
    }
    return cuts
  })
  return { words, hyph }
}
