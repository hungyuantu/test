// Runs sysui.js in Playwright's Firefox build, as the probe workflows do, for comparison with the
// release build that sysui.py drives.
import { firefox } from 'playwright'

const browser = await firefox.launch()
const page = await browser.newPage()
await page.addScriptTag({ path: 'sysui.js' })
const result = await page.evaluate(() => window.sysui())
await browser.close()

console.log(`Playwright Firefox ${browser.version()}`)
const families = [...new Set(result.rows.map(row => row.family))]
for (const family of families) {
  const rows = result.rows.filter(row => row.family === family)
  const worst = rows.reduce((a, b) => Math.abs(b.diff) > Math.abs(a.diff) ? b : a)
  const bad = [...new Set(rows.filter(row => Math.abs(row.diff) > 0.05).map(row => row.px))]
  console.log(`${family.padEnd(20)} max |diff| ${Math.abs(worst.diff).toFixed(3).padStart(8)} px`
    + ` at ${worst.px}px, ${bad.length} sizes over 0.05 px ${bad.length ? bad.join(',') : ''}`)
}
