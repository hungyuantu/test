/**
 * Runs inside the page. Sweeps font sizes in one of three orders, given as `mode`: OffscreenCanvas
 * alone, the canvas element alone, or OffscreenCanvas before the canvas element at each size.
 * Chrome's OffscreenCanvas misses the DOM only when a canvas element measured the same font
 * first, which points at a font cache the two share, so each mode runs in a fresh browser. Each
 * row also records the DOM width with only opsz set to the size over the device pixel ratio,
 * which is what Chrome's canvas element seems to draw at even sizes.
 */
window.blink = async function (mode) {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const FAMILIES = ['system-ui', 'Newsreader', 'Georgia']
  const TEXT = 'A fraction of a pixel is worth a bug report to Goldilocks.'
  const ratio = devicePixelRatio
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  const off = new OffscreenCanvas(1, 1).getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px++) {
      const font = `${px}px ${family}`
      const row = { family, px }
      if (mode !== 'canvas') row.offscreen = measure(off, font)
      if (mode !== 'offscreen') row.canvas = measure(ctx, font)
      row.dom = width(font, '')
      row.optic = width(font, `font-variation-settings:"opsz" ${px / ratio}`)
      rows.push(row)
    }
  }
  span.remove()
  return { agent: navigator.userAgent, ratio, mode, rows }

  function measure(context, font) {
    context.font = font
    return context.measureText(TEXT).width
  }

  function width(font, css) {
    span.style.cssText = `font:${font};white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }
}
