/**
 * Runs inside the page. Measures the same strings with Canvas measureText and with a DOM span for
 * system-ui and a few control families, to check whether both resolve to the same font. A wrong
 * font or optical variant shows up as several px; Gecko's 1/60 px layout grid stays far below.
 */
window.sysui = function () {
  const FAMILIES = ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif', 'serif',
    '"Helvetica Neue"', 'Georgia']
  const TEXTS = ['The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow.',
    'Hamburgefonstiv AVATAR Wolf ToTo 0123456789 iiilllmmmwww']
  const span = document.createElement('span')
  span.style.whiteSpace = 'pre'
  document.body.append(span)
  const ctx = document.createElement('canvas').getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px += 0.5) {
      const font = `${px}px ${family}`
      span.style.font = font
      ctx.font = font
      for (const text of TEXTS) {
        span.textContent = text
        const dom = span.getBoundingClientRect().width
        const canvas = ctx.measureText(text).width
        rows.push({ family, px, text: text.slice(0, 12), dom, canvas, diff: canvas - dom })
      }
    }
  }
  span.remove()
  return { agent: navigator.userAgent, rows }
}
