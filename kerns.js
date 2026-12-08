/**
 * Runs inside the page. Tests whether a line's width is the sum of its words' Canvas widths, the
 * premise of Goldilocks's measurement. For each text it compares:
 *   whole  Canvas width of the whole string against the DOM span (Canvas vs layout, kerns kept);
 *   sum    Canvas widths of the words and spaces added up against the same DOM span;
 *   gsum   the same sum with every space in the Goldilocks font, against a DOM span whose spaces
 *          are also in that font, so no kern can reach across a space on either side.
 * Kerning pairs that involve the space (space-A, T-space and the like) are what whole-string
 * shaping sees and per-word shaping cannot.
 */
window.kerns = async function () {
  const FAMILIES = ['system-ui', 'sans-serif', 'serif', '"Helvetica Neue"', 'Georgia', 'Inter']
  const TEXTS = ['The quick brown fox jumps over the lazy dog 0123456789',
    'The quick brown fox jumps over the lazy dog. Sphinx of black quartz, judge my vow.',
    'Hamburgefonstiv AVATAR Wolf ToTo 0123456789 iiilllmmmwww',
    'Yes. To Ask, We Vow. A Toy, a Year, a Tree. Ye Old Way. LY AT TA VA',
    'Wait. Your Answer? Take a Vow. Yet a Year. Today, We Try. Avoid Ty, Wy.']
  const fonts = [['Goldilocks', 'data/fonts/goldilocks-space.ttf'], ['Inter', 'data/fonts/Inter.ttf']]
  for (const [name, url] of fonts) document.fonts.add(await new FontFace(name, `url(${url})`).load())
  const dom = document.createElement('span')
  const gold = document.createElement('span')
  dom.style.whiteSpace = gold.style.whiteSpace = 'pre'
  document.body.append(dom, document.createElement('br'), gold)
  const ctx = document.createElement('canvas').getContext('2d')
  const rows = []
  for (const family of FAMILIES) {
    for (let px = 8; px <= 48; px += 2) {
      dom.style.font = gold.style.font = `${px}px ${family}`
      ctx.font = `${px}px Goldilocks`
      const gspace = ctx.measureText(' ').width
      ctx.font = `${px}px ${family}`
      const space = ctx.measureText(' ').width
      for (const text of TEXTS) {
        const words = text.split(' ')
        dom.textContent = text
        gold.replaceChildren(...words.flatMap((word, i) => i ? [spacer(), word] : [word]))
        const widths = words.map(word => ctx.measureText(word).width)
        const total = widths.reduce((a, b) => a + b, 0)
        const gaps = words.length - 1
        rows.push({ family, px, text: text.slice(0, 12),
          dom: dom.getBoundingClientRect().width, dgold: gold.getBoundingClientRect().width,
          whole: ctx.measureText(text).width, sum: total + gaps * space,
          gsum: total + gaps * gspace })
      }
    }
  }
  dom.remove()
  gold.remove()
  return { agent: navigator.userAgent, rows }

  function spacer() {
    const s = document.createElement('span')
    s.style.fontFamily = 'Goldilocks'
    s.textContent = ' '
    return s
  }
}
