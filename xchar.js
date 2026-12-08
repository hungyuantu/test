/**
 * Runs inside the page. Screens candidates for X, the character Goldilocks puts at the breaks its
 * solver chooses while every other space is an NBSP. For each candidate it sets one justified
 * paragraph where X sits after "delta" and "echo" cannot fit on the first line, then reports:
 *   broke   whether the line broke at X;
 *   gap     px between "delta" and the right edge, 0 when X hangs or vanishes at the line end;
 *   found   whether find-in-page matches "delta echo" across X;
 *   text    the code point Range.toString() and innerText give at X's place.
 * Candidates outside U+0020 are drawn from a blank font built by sysui.py, 0.25 em each, as the
 * Goldilocks font would draw them.
 */
window.xchar = async function () {
  const CANDS = [0x20, 0xA0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006,
    0x2007, 0x2008, 0x2009, 0x200A, 0x200B, 0x205F, 0x3000]
  const WORDS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel']
  const K = 3
  const range = 'U+A0, U+1680, U+2000-200B, U+205F, U+3000'
  const face = new FontFace('Goldi', 'url(out/xchar.ttf)', { unicodeRange: range })
  document.fonts.add(await face.load())
  const box = document.createElement('p')
  box.style.cssText = 'font:16px Goldi, Georgia;text-align:justify;white-space:normal;margin:0'
  document.body.append(box)
  box.style.width = 'max-content'
  box.textContent = WORDS.slice(0, K + 1).join(' ')
  const head = box.getBoundingClientRect().width
  box.textContent = 'echo'
  box.style.width = head + box.getBoundingClientRect().width / 2 + 'px'
  const sel = getSelection()
  const rows = []
  for (const code of CANDS) {
    const text = WORDS.map((w, i) => i === K ? w + String.fromCodePoint(code) : i < WORDS.length - 1
      ? w + ' ' : w).join('')
    box.textContent = text
    const node = box.firstChild
    const at = text.indexOf('delta')
    const delta = rect(node, at, at + 5)
    const echo = rect(node, text.indexOf('echo'), text.indexOf('echo') + 4)
    sel.removeAllRanges()
    const found = window.find('delta echo', false, false, true)
    sel.removeAllRanges()
    const nbsp = window.find('alpha bravo', false, false, true)
    sel.removeAllRanges()
    const r = document.createRange()
    r.selectNodeContents(box)
    rows.push({ code: hex(code), broke: echo.top > delta.top + 1,
      gap: +(box.getBoundingClientRect().right - delta.right).toFixed(3),
      overflow: box.scrollWidth > box.clientWidth, found, nbsp,
      text: hex(r.toString().codePointAt(at + 5)), inner: hex(box.innerText.codePointAt(at + 5)) })
  }
  box.remove()
  return { agent: navigator.userAgent, rows }

  function rect(node, from, to) {
    const r = document.createRange()
    r.setStart(node, from)
    r.setEnd(node, to)
    return r.getBoundingClientRect()
  }

  function hex(code) {
    return code === undefined ? '-' : 'U+' + code.toString(16).toUpperCase().padStart(4, '0')
  }
}
