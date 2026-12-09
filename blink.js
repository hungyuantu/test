/**
 * Runs inside the page. Sweeps font sizes, measuring at each size in the order given by `steps`,
 * a list of "dom", "canvas" and "offscreen". Chrome's OffscreenCanvas matches the DOM when the DOM
 * lays the font out first and misses it otherwise, which points at a font cache shared within
 * the page, so each order runs in a fresh browser. Each row also records the DOM width with only
 * opsz set to the size over the device pixel ratio, which Chrome's canvas element seems to draw
 * at even sizes.
 */
window.blink = async function (steps) {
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
      for (const step of steps) {
        if (step === 'dom') row.dom = width(font, '')
        if (step === 'canvas') row.canvas = measure(ctx, font)
        if (step === 'offscreen') row.offscreen = measure(off, font)
      }
      row.optic = width(font, `font-variation-settings:"opsz" ${px / ratio}`)
      rows.push(row)
    }
  }
  span.remove()
  return { agent: navigator.userAgent, ratio, steps, rows }

  function measure(context, font) {
    context.font = font
    return context.measureText(TEXT).width
  }

  function width(font, css) {
    span.style.cssText = `font:${font};white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }
}
