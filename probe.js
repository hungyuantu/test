/**
 * Runs inside the page. For one width, solves each paragraph with a throwaway Knuth–Plass,
 * renders it with several strategies, and reads back where the engine actually broke the lines.
 *
 * Widths come from Canvas measureText, one word at a time, which returns unquantized floats; the
 * engine quantizes only when it compares a whole run against the line. Each run between allowed
 * breaks is a nowrap element, because Chrome ignores word joiners around U+0020 and U+00A0 has
 * its own width in some fonts. Words carry a style (regular, italic, bold) and every space is
 * regular, so the Canvas pieces and the DOM text nodes always match one to one.
 *
 * Strategies: naive (exact width), slack (width minus a fixed margin, as kpre does), reroute
 * (exact width plus precomputed fallback breaks for risky lines), and native (every break allowed,
 * so the engine's own greedy breaking decides).
 */
window.probe = function (paras, cfg) {
  const { eps, px, family, slack, goldi } = cfg
  // Engines lay text out on a grid, 1/64 px in Blink and WebKit and 1/60 px in Gecko, so a line can
  // only use the container width rounded down to that grid. Planning on the smaller of the two
  // keeps every engine inside the real edge.
  const W = Math.min(Math.floor(cfg.W * 64) / 64, Math.floor(cfg.W * 60) / 60)
  const ctx = document.createElement('canvas').getContext('2d')
  const cache = new Map()
  const space = goldi ? measure(3, ' ') : measure(0, ' ')
  const dash = hyphen()
  SPACE.v = space
  const host = document.getElementById('host')
  host.style.width = cfg.W + 'px'
  host.style.font = `${px * cfg.scale}px ${family}`
  host.style.lineHeight = px * 1.5 + 'px'
  return paras.map(paragraph)

  function paragraph(para) {
    const words = para.words
    const n = words.length
    const bp = [{ i: 0, c: 0, hy: false, end: false }]
    for (let i = 0; i < n; i++) {
      for (const c of para.hyph[i]) bp.push({ i, c, hy: true, end: false })
      bp.push({ i: i + 1, c: 0, hy: false, end: i === n - 1 })
    }
    const N = bp.length
    const E = edges(bp, words, N)
    const naive = solve(bp, E, N, W)
    const tight = solve(bp, E, N, W - slack)
    const best = naive.cost

    const res = { lines: naive.path.length - 1 }
    res.naive = trial(bp, E, words, N, naive.path, [], best)
    res.slack = trial(bp, E, words, N, tight.path, [], best)
    const plan = reroute(bp, E, N, naive)
    res.plan = { risky: plan.risky, covered: plan.fallbacks.length }
    res.reroute = trial(bp, E, words, N, naive.path, plan.fallbacks, best, plan)
    res.native = trial(bp, E, words, N, naive.path, bp.map((_, k) => k), best)
    res.opt = cost(bp, E, naive.path)
    return res
  }

  // Lists, for every breakpoint, the lines that start there, up to a little past the width.
  function edges(bp, words, N) {
    const E = []
    for (let a = 0; a < N; a++) {
      const list = []
      for (let b = a + 1; b < N; b++) {
        const line = width(bp[a], bp[b], words)
        if (line.w === Infinity) continue
        list.push({ b, w: line.w, gaps: line.gaps })
        if (line.w > W + 40) break
      }
      E.push(list)
    }
    return E
  }

  function width(A, B, words) {
    if (B.hy && A.i === B.i) return { w: Infinity, gaps: 0 }
    const last = B.hy ? B.i : B.i - 1
    let w = 0
    for (let j = A.i; j <= last; j++) {
      const from = j === A.i ? A.c : 0
      const to = B.hy && j === B.i ? B.c : words[j].t.length
      w += measure(words[j].s, words[j].t.slice(from, to))
    }
    const gaps = last - A.i
    w += gaps * space
    // At a soft hyphen break Chrome shapes the hyphen on its own, unkerned, in the word's style,
    // yet keeps the kerning between the letters on both sides of the break on the first line.
    // WebKit drops that kerning, so only a positive kern is added and WebKit gets a hair of room.
    if (B.hy) {
      const { t, s } = words[B.i]
      const kern = measure(s, t[B.c - 1] + t[B.c]) - measure(s, t[B.c - 1]) - measure(s, t[B.c])
      w += measure(s, dash) + Math.max(0, kern)
    }
    return { w, gaps }
  }

  // Backward DP: the cost to finish the paragraph from every (breakpoint, fitness, hyphen) state.
  // A line a→b is allowed only if the engine's greedy fill would also stop there, that is, if the
  // run after b does not fit on the same line. TeX has no such rule and sometimes adds a short
  // last line that a browser would pull back up.
  function solve(bp, E, N, Weff) {
    const C = new Float64Array(N * 6).fill(Infinity)
    const nx = new Int32Array(N * 6).fill(-1)
    for (let s = 0; s < 6; s++) C[(N - 1) * 6 + s] = 0
    for (let a = N - 2; a >= 0; a--) {
      for (let s = 0; s < 6; s++) {
        for (const e of E[a]) {
          if (e.w > Weff) continue
          const step = demerits(bp, e, s, Weff)
          const after = bp[e.b].end ? -1 : nx[e.b * 6 + step.s]
          if (after >= 0 && E[a].some(f => f.b === after && f.w <= W)) continue
          const total = step.d + C[e.b * 6 + step.s]
          if (total < C[a * 6 + s]) { C[a * 6 + s] = total; nx[a * 6 + s] = e.b }
        }
      }
    }
    const path = [0]
    const states = [START]
    for (let u = 0, s = START; !bp[u].end;) {
      const v = nx[u * 6 + s]
      s = demerits(bp, E[u].find(e => e.b === v), s, Weff).s
      u = v
      path.push(u)
      states.push(s)
    }
    return { C, nx, path, states, cost: C[START] }
  }

  function trial(bp, E, words, N, path, extra, best, plan) {
    const inS = new Uint8Array(N)
    for (const p of path) inS[p] = 1
    for (const p of extra) inS[p] = 1
    const seen = render(bp, words, N, inS)
    const same = (x, y) => x.length === y.length && x.every((v, k) => v === y[k])
    const r = { overflow: seen.overflow, odd: seen.odd, errs: seen.errs, excess: seen.excess,
      ink: seen.ink, rag: seen.rag, scroll: seen.scroll }
    r.primary = same(seen.path, path)
    r.planned = !r.primary && !!plan && plan.scenarios.some(sc => same(seen.path, sc))
    const c = cost(bp, E, seen.path)
    r.extra = c.total - best
    r.loose = c.loose
    r.hyph = c.hyph
    return r
  }

  // Scores a rendered path with the predicted widths; loose counts lines TeX would call underfull
  // at its default tolerance of 200.
  function cost(bp, E, path) {
    let total = 0
    let loose = 0
    let hyph = 0
    let s = START
    for (let k = 0; k + 1 < path.length; k++) {
      const e = E[path[k]].find(x => x.b === path[k + 1])
      if (!e || e.w > W + eps) return { total: Infinity, loose, hyph }
      const step = demerits(bp, e, s, W)
      if (step.bad > 200) loose++
      if (bp[e.b].hy) hyph++
      total += step.d
      s = step.s
    }
    return { total, loose, hyph }
  }

  // Adds, for each risky primary line, the cheapest earlier break that surely fits, plus the
  // breaks of its best continuation until it rejoins the primary path. A candidate is kept only
  // if greedy over the enlarged set still reproduces the primary path and every planned detour.
  function reroute(bp, E, N, sol) {
    const { path, states, C } = sol
    const inS = new Uint8Array(N)
    for (const p of path) inS[p] = 1
    const fallbacks = []
    const flips = []
    let risky = 0
    for (let k = 0; k + 1 < path.length; k++) {
      const u = path[k]
      const A = path[k + 1]
      if (bp[A].end) continue
      if (E[u].find(e => e.b === A).w < W - eps) continue
      risky++
      const s = states[k]
      const cands = E[u]
        .filter(e => e.b < A && e.w <= W - eps)
        .map(e => {
          const step = demerits(bp, e, s, W)
          return { b: e.b, total: step.d + C[e.b * 6 + step.s], s: step.s }
        })
        .sort((x, y) => x.total - y.total)
      for (const c of cands.slice(0, 6)) {
        const added = []
        for (const v of detour(bp, E, sol, c.b, c.s, inS)) {
          if (!inS[v]) { inS[v] = 1; added.push(v) }
        }
        flips.push([u, A])
        if (consistent(bp, E, N, inS, path, flips)) { fallbacks.push(...added); break }
        flips.pop()
        for (const v of added) inS[v] = 0
      }
    }
    const scenarios = flips.map(f => greedy(bp, E, N, inS, [f]).path)
    return { fallbacks, risky, scenarios }
  }

  function detour(bp, E, sol, b, s, inS) {
    const nodes = [b]
    for (let u = b; !bp[u].end && !(u !== b && inS[u]);) {
      const v = sol.nx[u * 6 + s]
      s = demerits(bp, E[u].find(e => e.b === v), s, W).s
      u = v
      nodes.push(u)
    }
    return nodes
  }

  function consistent(bp, E, N, inS, path, flips) {
    const base = greedy(bp, E, N, inS, [])
    if (base.overflow || base.path.join() !== path.join()) return false
    return flips.every(f => !greedy(bp, E, N, inS, [f]).overflow)
  }

  // Simulates the engine: from each line start, take the last allowed break that fits.
  function greedy(bp, E, N, inS, flips) {
    const fits = (u, e) => {
      const flipped = flips.some(f => f[0] === u && f[1] === e.b)
      return flipped ? false : e.w <= W
    }
    const path = [0]
    let overflow = false
    for (let u = 0; !bp[u].end;) {
      let pick = -1
      for (const e of E[u]) if (inS[e.b] && fits(u, e)) pick = e.b
      if (pick < 0) {
        overflow = true
        pick = u + 1
        while (!inS[pick]) pick++
      }
      u = pick
      path.push(u)
    }
    return { path, overflow }
  }

  function render(bp, words, N, inS) {
    const stops = []
    for (let k = 0; k < N; k++) if (inS[k]) stops.push(k)
    host.textContent = ''
    const runs = []
    const seps = []
    for (let j = 0; j + 1 < stops.length; j++) {
      const run = document.createElement('span')
      run.className = 'run'
      fill(run, bp[stops[j]], bp[stops[j + 1]], words)
      host.append(run)
      runs.push(run)
      const B = bp[stops[j + 1]]
      if (B.end) break
      const sep = B.hy ? document.createTextNode('­') : blank()
      host.append(sep)
      seps.push(sep)
    }
    const box = host.getBoundingClientRect()
    const range = document.createRange()
    const path = [0]
    let overflow = 0
    // A run holding styled words reports one rect per child fragment, so lines are told apart by
    // the top of each rect. Firefox also reports empty rects, which carry no position worth
    // trusting. Overflow is checked per line below, once its right edge is known.
    const solid = run => [...run.getClientRects()].filter(r => r.width > 0 && r.height > 0)
    const tops = runs.map(run => solid(run).map(r => r.top))
    for (let j = 0; j < runs.length; j++) {
      const wrapped = tops[j].some(t => Math.abs(t - tops[j][0]) > px * 0.5)
      if (wrapped) overflow++
      if (j > 0 && tops[j][0] > tops[j - 1][0] + px * 0.5) path.push(stops[j])
    }
    path.push(N - 1)
    const odd = Math.round(box.height / (px * 1.5)) !== path.length - 1
    const errs = []
    let excess = -Infinity
    let ink = -Infinity
    const rag = [Infinity, -Infinity]
    let first = 0
    for (let j = 0; j < runs.length; j++) {
      const v = stops[j + 1]
      if (!path.includes(v)) continue
      let right = runs[j].getBoundingClientRect().right
      if (bp[v].hy) { range.selectNode(seps[j]); right = range.getBoundingClientRect().right }
      const left = runs[first].getBoundingClientRect().left
      // The soft hyphen is drawn after the run, so a hyphenated line ends at its separator.
      // Excess below 1/32 px is kept for the report but not counted, since it is invisible.
      const over = right - box.left - cfg.W
      excess = Math.max(excess, over)
      // A justified line ends flush, yet its ink still sits off the edge by its last glyph's
      // bearing; the spread of those offsets is the raggedness every justified text has.
      const lean = -bearing(bp[v], words)
      ink = Math.max(ink, over + lean)
      if (!bp[v].end) rag[0] = Math.min(rag[0], lean), rag[1] = Math.max(rag[1], lean)
      if (over > 1 / 32) overflow++
      errs.push([right - left - width(bp[stops[first]], bp[v], words).w, bp[v].hy ? 1 : 0])
      first = j + 1
    }
    // A scroll container rounds its overflow to whole pixels, so a sub-pixel excess may still
    // show a scrollbar. Native rendering never overflows and serves as the control.
    host.style.overflowX = 'auto'
    const scroll = host.scrollWidth > host.clientWidth
    host.style.overflowX = ''
    return { path, overflow, odd, errs, excess, ink, rag, scroll }
  }

  // Returns the blank space right of the ink of the glyph that ends a line at B.
  function bearing(B, words) {
    const k = B.end ? words.length - 1 : B.hy ? B.i : B.i - 1
    const glyph = B.hy ? dash : words[k].t.at(-1)
    ctx.font = `${FONT[words[k].s]} ${px}px ${family}`
    const m = ctx.measureText(glyph)
    return m.width - m.actualBoundingBoxRight
  }

  // Appends the text from A to B, wrapping each styled word on its own so spaces stay regular.
  function fill(run, A, B, words) {
    const last = B.end ? words.length - 1 : B.hy ? B.i : B.i - 1
    let text = ''
    for (let j = A.i; j <= last; j++) {
      const from = j === A.i ? A.c : 0
      const to = B.hy && j === B.i ? B.c : words[j].t.length
      const piece = words[j].t.slice(from, to)
      if (words[j].s === 0) text += piece
      else {
        if (text) run.append(text)
        text = ''
        const el = document.createElement('span')
        el.className = STYLE[words[j].s]
        el.textContent = piece
        run.append(el)
      }
      if (j < last && goldi) run.append(text, blank()), text = ''
      else if (j < last) text += ' '
    }
    if (text) run.append(text)
  }

  // A space in its own element takes the Goldilocks font, which also cuts shaping at the space, so
  // each word renders exactly as Canvas measures it on its own.
  function blank() {
    if (!goldi) return document.createTextNode(' ')
    const el = document.createElement('span')
    el.className = 'sp'
    el.textContent = ' '
    return el
  }

  // Engines draw a soft hyphen with U+2010 when the font has it, and with U+002D otherwise.
  // A glyph the font lacks falls back, so it measures differently under two generic families.
  function hyphen() {
    ctx.font = `${px}px ${family}, serif`
    const a = ctx.measureText('‐').width
    ctx.font = `${px}px ${family}, monospace`
    const b = ctx.measureText('‐').width
    return a === b ? '‐' : '-'
  }

  function measure(s, str) {
    const key = s + str
    let v = cache.get(key)
    if (v === undefined) {
      ctx.font = s === 3 ? `${px}px Goldilocks` : `${FONT[s]} ${px}px ${family}`
      v = ctx.measureText(str).width
      cache.set(key, v)
    }
    return v
  }
}

// helpers ----

const START = 2 * 2
const STYLE = ['', 'it', 'bd']
const FONT = ['normal 400', 'italic 400', 'normal 700']
const SPACE = { v: 0 }

// TeX's rules with stretch only: browsers' justify can widen spaces but never narrow them.
// Badness is 100 r^3 capped at 10000, fitness classes follow plain TeX, and the demerits use
// linepenalty 10, hyphenpenalty 50, adjdemerits and doublehyphendemerits 10000, finalhyphen 5000.
function demerits(bp, e, s, Weff) {
  const B = bp[e.b]
  const fc = s >> 1
  const hy = s & 1
  let bad = 0
  if (!B.end) {
    const stretch = e.gaps * 0.5 * SPACE.v
    const room = Weff - e.w
    if (stretch <= 0) bad = room < 0.01 ? 0 : 10000
    else bad = Math.min(10000, Math.round(100 * (room / stretch) ** 3))
  }
  const fc2 = B.end ? 2 : bad > 99 ? 0 : bad > 12 ? 1 : 2
  let d = (10 + bad) ** 2 + (B.hy ? 2500 : 0)
  if (Math.abs(fc2 - fc) > 1) d += 10000
  if (hy && B.hy) d += 10000
  if (hy && B.end) d += 5000
  return { d, bad, s: fc2 * 2 + (B.hy ? 1 : 0) }
}
