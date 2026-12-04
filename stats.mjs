import { readdirSync, readFileSync } from 'node:fs'

const METHODS = ['naive', 'slack', 'reroute', 'native']
const files = readdirSync('out').filter(f => f.endsWith('.json')).sort().map(f => `out/${f}`)
const total = {}

console.log('engine   font        dpr   width   lines | broken: naive slack reroute native' +
  ' | planned | err min..max | loose opt/slack/native | hyph opt/native')
for (const file of files) {
  const { engine, font, dpr, results } = JSON.parse(readFileSync(file, 'utf8'))
  for (const W of Object.keys(results)) row(engine, font, dpr, W, results[W])
}
console.log('\nTotals per engine (lines, broken paragraphs per method, planned fallbacks)')
for (const [engine, t] of Object.entries(total)) {
  console.log(`${engine.padEnd(8)} lines ${t.lines}  ` +
    METHODS.map(m => `${m} ${t[m]}`).join('  ') + `  planned ${t.planned}`)
}

function row(engine, font, dpr, W, a) {
  const t = (total[engine] ??= { lines: 0, planned: 0, naive: 0, slack: 0, reroute: 0, native: 0 })
  const lines = a.reduce((s, p) => s + p.lines, 0)
  const broken = m => a.filter(p => p[m].overflow > 0 || p[m].odd || !p[m].primary && !p[m].planned
    && m !== 'native').length
  const planned = a.filter(p => p.reroute.planned).length
  const errs = a.flatMap(p => p.naive.errs).map(x => x[0])
  const sum = (m, k) => a.reduce((s, p) => s + p[m][k], 0)
  const opt = k => a.reduce((s, p) => s + p.opt[k], 0)
  t.lines += lines
  t.planned += planned
  for (const m of METHODS) t[m] += broken(m)
  console.log([
    engine.padEnd(8), font.padEnd(11), String(dpr).padEnd(5), String(W).padEnd(7),
    String(lines).padStart(5), '|', ...METHODS.map(m => String(broken(m)).padStart(5)), '|',
    String(planned).padStart(3), '|',
    `${Math.min(...errs).toFixed(3)}..${Math.max(...errs).toFixed(3)}`.padStart(14), '|',
    `${opt('loose')}/${sum('slack', 'loose')}/${sum('native', 'loose')}`.padStart(16), '|',
    `${opt('hyph')}/${sum('native', 'hyph')}`,
  ].join(' '))
}
