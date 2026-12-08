/**
 * Runs inside the page. Tests joiners K placed between a word and the space after it, to cut the
 * kern between the word's last letter and the space. Text is in KernT, whose only kerning pair
 * pushes A and a following space 500 units apart; K comes from GoldiK, 0 units wide. At 100px a
 * surviving kern adds 50px. For each K it reports:
 *   inline  the kern left in "A" K " B" set on one line;
 *   end     the kern left on A when the line breaks at the space, from A's own box;
 *   broke   whether the line broke at the space.
 */
window.kjoin = async function () {
  const KS = [null, 0x034F, 0x200C, 0x200D, 0x2007, 0x2060, 0xFEFF]
  const range = 'U+34F, U+200C-200D, U+2007, U+2060, U+FEFF'
  document.fonts.add(await new FontFace('KernT', 'url(out/kernt.ttf)').load())
  document.fonts.add(await new FontFace('GoldiK', 'url(out/kzero.ttf)', { unicodeRange: range })
    .load())
  const font = '100px GoldiK, KernT'
  const line = document.createElement('span')
  line.style.cssText = `font:${font};white-space:pre`
  const box = document.createElement('p')
  box.style.cssText = `font:${font};width:100px;margin:0;text-align:left`
  document.body.append(line, box)
  const rows = []
  for (const code of KS) {
    const k = code === null ? '' : String.fromCodePoint(code)
    const text = 'A' + k + ' B'
    line.textContent = text
    box.textContent = text
    const node = box.firstChild
    const a = rect(node, 0, 1 + k.length)
    const b = rect(node, text.length - 1, text.length)
    rows.push({ k: code === null ? 'none' : 'U+' + code.toString(16).toUpperCase().padStart(4, '0'),
      inline: +(line.getBoundingClientRect().width - 145).toFixed(3),
      end: +(a.width - 60).toFixed(3), broke: b.top > a.top + 1 })
  }
  line.remove()
  box.remove()
  return { agent: navigator.userAgent, rows }

  function rect(node, from, to) {
    const r = document.createRange()
    r.setStart(node, from)
    r.setEnd(node, to)
    return r.getBoundingClientRect()
  }
}
