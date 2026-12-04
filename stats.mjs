import { readdirSync, readFileSync } from 'node:fs'

const METHODS = ['naive', 'slack', 'reroute', 'native']
const files = readdirSync('out').filter(f => f.endsWith('.json')).sort().map(f => `out/${f}`)
const total = {}
const fails = []

console.log('engine   font        dpr   width   lines | broken: naive slack reroute native' +
  ' | risky covered taken quiet | excess | err min..max | loose opt/slack/native | hyph opt/native')
for (const file of files) {
  const { engine, font, dpr, results } = JSON.parse(readFileSync(file, 'utf8'))
  for (const W of Object.keys(results)) row(engine, font, dpr, W, results[W])
}

// Taken counts paragraphs where the engine really used a planned fallback; quiet counts the taken
// ones whose naive rendering stayed within 1/32 px, so the fallback cured an invisible excess.
console.log('\nTotals per engine')
for (const [engine, t] of Object.entries(total)) {
  console.log(`${engine.padEnd(8)} lines ${t.lines}  ` + METHODS.map(m => `${m} ${t[m]}`).join('  ') +
    `  risky ${t.risky}  covered ${t.covered}  taken ${t.taken}  quiet ${t.quiet}`)
}

console.log('\nBroken paragraphs')
for (const f of fails) console.log(f)

function row(engine, font, dpr, W, a) {
  const t = (total[engine] ??= { lines: 0, risky: 0, covered: 0, taken: 0, quiet: 0,
    naive: 0, slack: 0, reroute: 0, native: 0 })
  const lines = a.reduce((s, p) => s + p.lines, 0)
  const counts = METHODS.map(m => a.filter(p => broken(p, m)).length)
  const risky = a.reduce((s, p) => s + p.plan.risky, 0)
  const covered = a.reduce((s, p) => s + p.plan.covered, 0)
  const taken = a.filter(p => p.reroute.planned).length
  const quiet = a.filter(p => p.reroute.planned && !broken(p, 'naive')).length
  const excess = Math.max(...a.map(p => p.naive.excess))
  const errs = a.flatMap(p => p.naive.errs).map(x => x[0])
  const sum = (m, k) => a.reduce((s, p) => s + p[m][k], 0)
  t.lines += lines
  t.risky += risky
  t.covered += covered
  t.taken += taken
  t.quiet += quiet
  METHODS.forEach((m, k) => { t[m] += counts[k] })
  a.forEach((p, i) => METHODS.forEach(m => {
    if (broken(p, m)) fails.push(`${engine} ${font} dpr ${dpr} W ${W} para ${i} ${m} ${kind(p[m])}`)
  }))
  console.log([
    engine.padEnd(8), font.padEnd(11), String(dpr).padEnd(5), String(W).padEnd(7),
    String(lines).padStart(5), '|', ...counts.map(c => String(c).padStart(5)), '|',
    [risky, covered, taken, quiet].map(c => String(c).padStart(5)).join(' '), '|',
    excess.toFixed(3).padStart(6), '|',
    `${Math.min(...errs).toFixed(3)}..${Math.max(...errs).toFixed(3)}`.padStart(14), '|',
    `${sum('opt', 'loose')}/${sum('slack', 'loose')}/${sum('native', 'loose')}`.padStart(16), '|',
    `${sum('opt', 'hyph')}/${sum('native', 'hyph')}`,
  ].join(' '))
}

// helpers ----

function broken(p, m) {
  const r = p[m]
  return r.overflow > 0 || r.odd || (m !== 'native' && !r.primary && !r.planned)
}

function kind(r) {
  if (r.overflow > 0) return `overflow ${r.overflow} line(s), excess ${r.excess.toFixed(3)} px`
  if (r.odd) return 'odd line count'
  return 'rendered path differs from the plan'
}
