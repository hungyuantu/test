/**
 * Runs inside the page. Sweeps Newsreader from 8px to 72px with no shaping properties set and
 * asks which optical size each side draws with. For each size it reports the Canvas - DOM gap,
 * and which candidate opsz, set explicitly in the DOM, reproduces the DOM's own width and the
 * Canvas width: the size in px (what CSS says auto means), the size in pt (px * 0.75), or the
 * font's default opsz. A side that matches none of them reports "-".
 */
window.optsz = async function (fallback) {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const TEXT = 'Office affluent flaw. AV Wa To, 1234567890 fifty-five ffi. Yes, Typography.'
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.textRendering = 'optimizeLegibility'
  const rows = []
  for (let size = 8; size <= 72; size++) {
    const dom = width(size, '')
    ctx.font = `${size}px Newsreader`
    const canvas = ctx.measureText(TEXT).width
    const cands = { px: size, pt: size * 0.75, default: fallback }
    const widths = Object.fromEntries(Object.entries(cands).map(([name, opsz]) =>
      [name, width(size, `font-variation-settings:"opsz" ${Math.min(72, Math.max(6, opsz))}`)]))
    rows.push({ size, gap: +(canvas - dom).toFixed(3), dom: match(widths, dom),
      canvas: match(widths, canvas) })
  }
  span.remove()
  return { agent: navigator.userAgent, rows }

  function width(size, css) {
    span.style.cssText = `font:${size}px Newsreader;white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }

  function match(widths, target) {
    const hits = Object.entries(widths).filter(([, w]) => Math.abs(w - target) < 0.02)
    return hits.map(([name]) => name).join('/') || '-'
  }
}
