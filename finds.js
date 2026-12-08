/**
 * Runs inside finds.html. Lays out one justified paragraph per candidate break character X, with X
 * after a word tagged for that candidate ("deltac") and the next word ("echoc") pushed to the
 * next line, every other space an NBSP. finds.py then searches "deltac echoc" with the browser's
 * own find bar. Whatever the find bar matched is left selected when it closes, so on each request
 * from finds.py the page reports the selection and clears it.
 */
const CANDS = [0x20, 0xA0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006,
  0x2007, 0x2008, 0x2009, 0x200A, 0x200B, 0x205F, 0x3000]

main()

async function main() {
  const range = 'U+A0, U+1680, U+2000-200B, U+205F, U+3000'
  const face = new FontFace('Goldi', 'url(out/xchar.ttf)', { unicodeRange: range })
  document.fonts.add(await face.load())
  const layout = CANDS.map(paragraph)
  await post('/layout', layout)
  let served = -1
  setInterval(async () => {
    const { report } = await (await fetch('/state')).json()
    if (report === served) return
    served = report
    const text = getSelection().toString()
    getSelection().removeAllRanges()
    await post('/report', { report, text })
  }, 200)
}

// Builds the paragraph for one candidate and reports whether the line broke at X.
function paragraph(code, i) {
  const tag = String.fromCharCode(97 + i)
  const words = ['alpha', 'bravo', 'charlie', 'delta' + tag, 'echo' + tag, 'foxtrot', 'golf']
  const box = document.createElement('p')
  box.style.cssText = 'font:20px Goldi, Georgia;text-align:justify;margin:0 0 12px'
  document.body.append(box)
  box.style.width = 'max-content'
  box.textContent = words.slice(0, 4).join(' ')
  const head = box.getBoundingClientRect().width
  box.textContent = words[4]
  box.style.width = head + box.getBoundingClientRect().width / 2 + 'px'
  box.textContent = words.map((w, k) => k === 3 ? w + String.fromCodePoint(code)
    : k < words.length - 1 ? w + ' ' : w).join('')
  const node = box.firstChild
  const top = word => rect(node, box.textContent.indexOf(word), word.length).top
  return { code: code.toString(16), query: `delta${tag} echo${tag}`,
    broke: top('echo' + tag) > top('delta' + tag) + 1 }
}

// helpers ----

function rect(node, at, length) {
  const r = document.createRange()
  r.setStart(node, at)
  r.setEnd(node, at + length)
  return r.getBoundingClientRect()
}

function post(path, body) {
  return fetch(path, { method: 'POST', body: JSON.stringify(body) })
}
