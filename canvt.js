/**
 * Runs inside the page. Asks whether some Canvas setting lets measureText see the kern between a
 * word's last letter and the space after it, the kern DOM layout applies at a line end. Text is in
 * KernT (gen/kjoin.py), whose only pair pushes A and a following space 500 units apart, 50px at
 * 100px. For each setting it reports A-space kern as Canvas sees it, against the DOM's.
 */
window.canvt = async function () {
  document.fonts.add(await new FontFace('KernT', 'url(out/kernt.ttf)').load())
  const SETTINGS = [{}, { fontKerning: 'normal' }, { textRendering: 'optimizeLegibility' },
    { textRendering: 'geometricPrecision' }, { fontKerning: 'normal', textRendering:
    'optimizeLegibility' }, { letterSpacing: '0.01px' }]
  const span = document.createElement('span')
  span.style.cssText = 'font:100px KernT;white-space:pre'
  document.body.append(span)
  const dom = kern(text => {
    span.textContent = text
    return span.getBoundingClientRect().width
  })
  span.remove()
  const rows = SETTINGS.map(setting => {
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.font = '100px KernT'
    Object.assign(ctx, setting)
    const applied = Object.keys(setting).every(key => ctx[key] === setting[key])
    return { setting: JSON.stringify(setting), applied,
      canvas: kern(text => ctx.measureText(text).width) }
  })
  return { agent: navigator.userAgent, dom, rows }

  function kern(width) {
    return +(width('A ') - width('A') - width(' ')).toFixed(3)
  }
}
