/**
 * Runs inside the page. Measures one string with a DOM span, a canvas element and an
 * OffscreenCanvas for system fonts, generic families, installed fonts and Newsreader (a variable
 * web font with an opsz axis), at the page's current device pixel ratio. When Canvas misses the
 * DOM, it also checks whether Canvas drew the optical size for the size in device pixels rather
 * than in CSS px, which would explain a gap that only shows on a Retina display.
 */
window.hidpi = async function () {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const FAMILIES = ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif', 'serif',
    '"Helvetica Neue"', 'Georgia', '"SF Pro"', 'Newsreader']
  const TEXT = 'A fraction of a pixel is worth a bug report to Goldilocks.'
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  const off = new OffscreenCanvas(1, 1).getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px++) {
      const font = `${px}px ${family}`
      ctx.font = off.font = font
      const dom = width(font, '')
      // SF and Newsreader cap opsz well below 96, so a large device size reads as the maximum.
      const device = width(font, `font-variation-settings:"opsz" ${px * devicePixelRatio}`)
      const canvas = ctx.measureText(TEXT).width
      const offscreen = off.measureText(TEXT).width
      rows.push({ family, px, dom, device, canvas, offscreen })
    }
  }
  span.remove()
  return { agent: navigator.userAgent, ratio: devicePixelRatio, rows }

  function width(font, css) {
    span.style.cssText = `font:${font};white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }
}
