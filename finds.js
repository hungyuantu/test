/**
 * Runs inside the page finds.py writes. Lays out one justified paragraph per candidate break
 * character X, with X after a word tagged for that candidate ("deltac") and the next word
 * ("echoc") pushed to the next line, every other space an NBSP. finds.py then searches
 * "deltac echoc" with the browser's own find bar and copies whatever it left selected.
 * In MODE "k" the break stays an ordinary space and the candidate is instead a joiner K placed
 * just before it, drawn 0 wide from GoldiK; the first paragraph has no K, as a control.
 * The title reports which paragraphs broke where intended.
 */
const CANDS = MODE === 'k' ? [null, 0x034F, 0x200C, 0x200D, 0x2007, 0x2060, 0xFEFF]
  : [0x20, 0xA0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008,
    0x2009, 0x200A, 0x200B, 0x205F, 0x3000]

document.fonts.ready.then(() => {
  document.title = CANDS.map(paragraph).map(broke => broke ? 1 : 0).join('')
})

// Builds the paragraph for one candidate and tells whether the line broke at X.
function paragraph(code, i) {
  const tag = String.fromCharCode(97 + i)
  const words = ['alpha', 'bravo', 'charlie', 'delta' + tag, 'echo' + tag, 'foxtrot', 'golf']
  const box = document.createElement('p')
  box.style.cssText = 'font:20px GoldiK, Goldi, Georgia;text-align:justify;margin:0 0 12px'
  document.body.append(box)
  box.style.width = 'max-content'
  box.textContent = words.slice(0, 4).join('\u00A0')
  const head = box.getBoundingClientRect().width
  box.textContent = words[4]
  box.style.width = head + box.getBoundingClientRect().width / 2 + 'px'
  const join = MODE === 'k' ? (code === null ? '' : String.fromCodePoint(code)) + ' '
    : String.fromCodePoint(code)
  box.textContent = words.map((w, k) => k === 3 ? w + join
    : k < words.length - 1 ? w + '\u00A0' : w).join('')
  const node = box.firstChild
  const top = word => rect(node, box.textContent.indexOf(word), word.length).top
  return top('echo' + tag) > top('delta' + tag) + 1
}

// helpers ----

function rect(node, at, length) {
  const r = document.createRange()
  r.setStart(node, at)
  r.setEnd(node, at + length)
  return r.getBoundingClientRect()
}
