// Runs bug 2020917's repro page and sysui.js in Playwright's Firefox build, as the probe workflows
// do, for comparison with the release build that sysui.py drives.
import { firefox } from 'playwright'
import { pathToFileURL } from 'node:url'

const browser = await firefox.launch()
const page = await browser.newPage()
await page.goto(pathToFileURL('repro.html').href)
console.log(`Playwright Firefox ${browser.version()}\nrepro.html, unmodified:`)
console.log(await page.textContent('#out'))
await page.goto('about:blank')
await page.addScriptTag({ path: 'sysui.js' })
const result = await page.evaluate(() => window.sysui())
await browser.close()

const families = [...new Set(result.rows.map(row => row.family))]
for (const family of families) {
  const rows = result.rows.filter(row => row.family === family)
  for (const kind of ['canvas', 'offscreen']) {
    const gap = row => Math.abs(row[kind] - row.dom)
    const worst = rows.reduce((a, b) => gap(b) > gap(a) ? b : a)
    const bad = [...new Set(rows.filter(row => gap(row) > 0.05).map(row => row.px))]
    console.log(`${family.padEnd(20)} ${kind.padEnd(9)} max |diff| ${gap(worst).toFixed(3)
      .padStart(8)} px at ${worst.px}px, ${bad.length} sizes over 0.05 px ${bad.join(',')}`)
  }
}
