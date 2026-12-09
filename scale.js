/**
 * Runs inside the page. Measures one string with a canvas element and with DOM spans, to find
 * which font size Canvas looks up size-dependent font data with at the current device pixel
 * ratio. Optical size alone explains Newsreader's gap at ratio 2 but not system-ui's, and SF also
 * tracks by size through its trak table, so each row compares Canvas with the DOM drawn at the
 * CSS size, with only opsz set to the size over the ratio, and with the whole font drawn at the
 * size over the ratio and scaled back up.
 */
window.scale = async function () {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const FAMILIES = ['system-ui', 'Newsreader', 'Georgia', '"Helvetica Neue"']
  const TEXT = 'A fraction of a pixel is worth a bug report to Goldilocks.'
  const ratio = devicePixelRatio
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px++) {
      ctx.font = `${px}px ${family}`
      const canvas = ctx.measureText(TEXT).width
      const dom = width(`${px}px ${family}`, '')
      const optic = width(`${px}px ${family}`, `font-variation-settings:"opsz" ${px / ratio}`)
      const whole = width(`${px / ratio}px ${family}`, '') * ratio
      rows.push({ family, px, canvas, dom, optic, whole })
    }
  }
  span.remove()
  return { agent: navigator.userAgent, ratio, rows }

  function width(font, css) {
    span.style.cssText = `font:${font};white-space:pre;${css}`
    return span.getBoundingClientRect().width
  }
}
