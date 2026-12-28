#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const output = process.env.CAPTURE_DIR
const url = process.env.CAPTURE_URL
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const configFile = join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json')
const config = JSON.parse(readFileSync(configFile, 'utf8'))
if (process.platform === 'linux') {
  try { process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim() } catch {}
}
mkdirSync(output, { recursive: true })
const elapsed = (label, start) => console.log(`${label}: ${(Date.now() - start) / 1000}s`)
const temporary = error => Object.assign(error instanceof Error ? error : new Error(String(error)), { exitCode: 75 })
const defects = []
let browser

try {
  const launchAt = Date.now()
  try {
    browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 })
  } catch (error) {
    throw temporary(error)
  }
  elapsed('Browser launch', launchAt)

  for (const [name, viewport, mobile] of [
    ['desktop', { width: 1280, height: 800 }, false],
    ['mobile', { width: 390, height: 844 }, true]
  ]) {
    const captureAt = Date.now()
    let page
    try {
      page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 })
      page.setDefaultTimeout(15000)
      page.on('pageerror', error => {
        if (!/NotAllowedError.*pointer lock|pointer lock.*NotAllowedError/i.test(error.message)) defects.push(`${name}: ${error.message}`)
      })
      const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(error => { throw temporary(error) })
      if (!response?.ok()) {
        const status = response?.status()
        const transientStatus = !status || [408, 429, 500, 502, 503, 504].includes(status)
        throw Object.assign(new Error(`Preview navigation returned HTTP ${status ?? 'no response'}`), { exitCode: transientStatus ? 75 : 1 })
      }

      await page.locator('body').waitFor({ state: 'visible' })
      await page.waitForFunction(() => document.readyState === 'complete' && document.querySelector('canvas')?.width > 0)
      const start = page.locator('#play')
      if (await start.count()) {
        // Trigger the game's own start handler without relying on pointer-lock/browser gesture support.
        await page.evaluate(() => document.querySelector('#play')?.click())
      }
      await page.waitForTimeout(900)
      const result = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')
        if (!canvas || canvas.width < 2 || canvas.height < 2) return { ok: false, reason: 'missing or zero-size canvas' }
        const ctx = canvas.getContext('2d')
        if (!ctx) return { ok: false, reason: 'canvas has no 2D renderer' }
        const colors = new Set()
        for (let y = 8; y < canvas.height; y += Math.max(1, Math.floor(canvas.height / 12))) {
          for (let x = 8; x < canvas.width; x += Math.max(1, Math.floor(canvas.width / 16))) {
            const pixel = ctx.getImageData(x, y, 1, 1).data
            colors.add(`${pixel[0]},${pixel[1]},${pixel[2]}`)
          }
        }
        const overlay = document.querySelector('#overlay')
        const menuVisible = overlay && getComputedStyle(overlay).display !== 'none'
        const hud = document.querySelector('#hotbar')
        if (menuVisible && !document.querySelector('#play')) return { ok: false, reason: 'start screen is obscuring gameplay without a start control' }
        // A valid low-color voxel scene can legitimately have only a few dominant colors.
        if (!hud || colors.size < 3) return { ok: false, reason: `rendered scene is blank or incomplete (${colors.size} sampled colors)` }
        return { ok: true, colors: colors.size, menuVisible }
      })
      if (!result.ok) throw new Error(`${name}: ${result.reason}`)

      await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 }).catch(error => {
        if (error.name === 'TimeoutError' || !browser?.isConnected()) throw temporary(error)
        throw error
      })
      console.log(`Captured ${name}: ${result.colors} sampled canvas colors; menu ${result.menuVisible ? 'visible' : 'dismissed'}`)
      await page.close()
      page = undefined
      elapsed(`Capture ${name}`, captureAt)
    } catch (error) {
      if (error.exitCode) throw error
      if (!browser?.isConnected() || /Target closed|browser has been closed|Navigation timeout|net::ERR_|TimeoutError/i.test(error.message)) throw temporary(error)
      throw error
    } finally {
      await page?.close().catch(() => {})
    }
  }
  if (defects.length) throw new Error(`Browser rendering errors: ${defects.join('; ')}`)
} catch (error) {
  console.error(error)
  process.exitCode = error.exitCode || 1
} finally {
  if (browser) {
    const closeAt = Date.now()
    await browser.close().catch(error => {
      console.error(`Browser close failed: ${error.message}`)
      process.exitCode ||= 75
    })
    elapsed('Browser close', closeAt)
  }
}
NODE
