/**
 * Runs inside the page. For each CSS property that can change shaping, sets it on a DOM span and,
 * where Canvas has a matching setting, on the context too, then compares the widths of the same
 * text across sizes. Canvas runs twice: with textRendering left at auto and set to
 * optimizeLegibility, the setting that let Chrome's Canvas see a kern before a space.
 * "mirror" names the Canvas setting used; none means Canvas has no way to follow.
 */
window.props = async function () {
  document.fonts.add(await new FontFace('Newsreader', 'url(out/newsreader.ttf)', {
    weight: '200 800' }).load())
  const FAMILIES = ['Newsreader', 'Georgia']
  const SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72]
  const TEXT = 'Office affluent flaw. AV Wa To, 1234567890 fifty-five ffi. Yes, Typography.'
  const CASES = [
    ['default', '', {}],
    ['letter-spacing', 'letter-spacing:0.05em', size => ({ letterSpacing: 0.05 * size + 'px' })],
    ['word-spacing', 'word-spacing:0.1em', size => ({ wordSpacing: 0.1 * size + 'px' })],
    ['font-kerning none', 'font-kerning:none', { fontKerning: 'none' }],
    ['small-caps', 'font-variant-caps:small-caps', { fontVariantCaps: 'small-caps' }],
    ['font-weight 650', 'font-weight:650', { weight: 650 }],
    ['optimizeSpeed', 'text-rendering:optimizeSpeed', { textRendering: 'optimizeSpeed' }],
    ['geometricPrecision', 'text-rendering:geometricPrecision',
      { textRendering: 'geometricPrecision' }],
    ['liga off', 'font-variant-ligatures:none', null],
    ['oldstyle-nums', 'font-variant-numeric:oldstyle-nums', null],
    ['tabular-nums', 'font-variant-numeric:tabular-nums', null],
    ['feature onum', 'font-feature-settings:"onum" 1', null],
    ['opsz none', 'font-optical-sizing:none', null],
    ['opsz 72', 'font-variation-settings:"opsz" 72', null]]
  const span = document.createElement('span')
  span.textContent = TEXT
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  const rows = []
  for (const [name, css, mirror] of CASES) {
    for (const rendering of ['auto', 'optimizeLegibility']) {
      let worst = { gap: 0 }
      for (const family of FAMILIES) {
        for (const size of SIZES) {
          span.style.cssText = `font:${size}px ${family};white-space:pre;${css}`
          const set = typeof mirror === 'function' ? mirror(size) : mirror ?? {}
          reset(ctx, rendering)
          ctx.font = `${set.weight ?? 400} ${size}px ${family}`
          for (const [key, value] of Object.entries(set)) if (key !== 'weight') ctx[key] = value
          const gap = ctx.measureText(TEXT).width - span.getBoundingClientRect().width
          if (Math.abs(gap) > Math.abs(worst.gap)) worst = { gap, family, size }
        }
      }
      rows.push({ name, rendering, mirror: mirror === null ? 'none' : 'yes',
        gap: +worst.gap.toFixed(3), family: worst.family, size: worst.size })
    }
  }
  span.remove()
  return { agent: navigator.userAgent, rows }
}

// helpers ----

function reset(ctx, rendering) {
  Object.assign(ctx, { letterSpacing: '0px', wordSpacing: '0px', fontKerning: 'auto',
    fontVariantCaps: 'normal', textRendering: rendering })
}
