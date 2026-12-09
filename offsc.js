/**
 * Runs inside the page. Measures one string with an OffscreenCanvas and with DOM spans, to find
 * which DOM layout OffscreenCanvas reproduces: optical sizing turned off, the optical size set to
 * twice the font size, or the whole font laid out at the size over the device pixel ratio and
 * scaled back up, which is what the canvas element does.
 */
window.offsc = async function () {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const FAMILIES = ['system-ui', 'Newsreader', 'Georgia', '"Helvetica Neue"']
  const TEXT = 'A fraction of a pixel is worth a bug report to Goldilocks.'
  const ratio = devicePixelRatio
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const off = new OffscreenCanvas(1, 1).getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px++) {
      off.font = `${px}px ${family}`
      const offscreen = off.measureText(TEXT).width
      const dom = width(`${px}px ${family}`, '')
      const none = width(`${px}px ${family}`, 'font-optical-sizing:none')
      const twice = width(`${px}px ${family}`, `font-variation-settings:"opsz" ${px * 2}`)
      const scaled = width(`${px / ratio}px ${family}`, '') * ratio
      rows.push({ family, px, offscreen, dom, none, twice, scaled })
    }
  }
  span.remove()
  return { agent: navigator.userAgent, ratio, rows }

  function width(font, css) {
    span.style.cssText = `font:${font};white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }
}
