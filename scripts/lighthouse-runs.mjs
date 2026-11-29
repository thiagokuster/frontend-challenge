import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'

function findChrome() {
  const fromEnv = process.env.CHROME_PATH
  if (fromEnv && existsSync(fromEnv)) return fromEnv
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

const chrome = findChrome()
if (!chrome) throw new Error('Defina CHROME_PATH com o executável do Chrome ou instale o Google Chrome.')

const base = (process.env.LH_BASE ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
let reachable = false
for (let attempt = 0; attempt < 30; attempt += 1) {
  try {
    const response = await fetch(base)
    if (response.ok) {
      reachable = true
      break
    }
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}
if (!reachable) throw new Error(`Nada respondeu em ${base}. Suba o preview ou defina LH_BASE.`)

const jobs = [
  ['home-mobile', `${base}/?reset=1`, 'mobile'],
  ['home-desktop', `${base}/?reset=1`, 'desktop'],
  ['detail-mobile', `${base}/nfts/nft_emerald_ape_042`, 'mobile'],
  ['detail-desktop', `${base}/nfts/nft_emerald_ape_042`, 'desktop'],
]

const folder = base.includes('127.0.0.1') || base.includes('localhost') ? 'reports/lighthouse' : 'reports/lighthouse/public'
await mkdir(folder, { recursive: true })

async function runOnce(name, url, formFactor, index) {
  const output = `${folder}/${name}-${index}`
  const args = [
    'lighthouse',
    url,
    '--only-categories=performance,accessibility,best-practices,seo',
    '--output=json',
    '--output=html',
    `--output-path=${output}`,
    '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
    `--form-factor=${formFactor}`,
    '--quiet',
    '--max-wait-for-load=45000',
  ]
  if (formFactor === 'desktop') {
    args.push('--preset=desktop', '--screenEmulation.mobile=false', '--screenEmulation.width=1440', '--screenEmulation.height=900', '--screenEmulation.deviceScaleFactor=1')
  }
  const reportPath = `${output}.report.json`
  await rm(reportPath, { force: true })
  await rm(`${output}.report.html`, { force: true })
  return new Promise((resolve, reject) => {
    const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx'
    const child = spawn(bin, ['--yes', ...args], {
      stdio: 'inherit',
      shell: true,
      detached: process.platform !== 'win32',
      env: { ...process.env, CHROME_PATH: chrome },
    })
    let settled = false
    let lastSize = 0
    const finish = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearInterval(poll)
      killTree(child.pid)
      if (error) reject(error)
      else resolve(reportPath)
    }
    const timer = setTimeout(() => finish(new Error(`${name} #${index} excedeu 3 minutos`)), 180_000)
    const poll = setInterval(() => {
      stat(reportPath)
        .then((info) => {
          if (info.size > 1000 && info.size === lastSize) finish()
          lastSize = info.size
        })
        .catch(() => {})
    }, 2000)
    child.on('exit', (code) => {
      if (settled) return
      stat(reportPath)
        .then((info) => {
          if (code === 0 || info.size > 1000) finish()
          else finish(new Error(`${name} #${index} saiu com ${code}`))
        })
        .catch(() => finish(new Error(`${name} #${index} saiu com ${code}`)))
    })
  })
}

function killTree(pid) {
  if (!pid) return
  if (process.platform === 'win32') {
    const taskkill = `${process.env.SystemRoot || 'C:\\Windows'}\\System32\\taskkill.exe`
    const child = spawn(taskkill, ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' })
    child.on('error', () => {})
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try {
      process.kill(pid, 'SIGTERM')
    } catch {
      // already gone
    }
  }
}

const only = (process.env.LH_ONLY ?? '').split(',').map((item) => item.trim()).filter(Boolean)
const runs = Number(process.env.LH_RUNS ?? 3)
const selected = only.length ? jobs.filter((job) => only.includes(job[0])) : jobs

const summary = {}
for (const [name, url, formFactor] of selected) {
  const scores = []
  for (let index = 1; index <= runs; index += 1) {
    const file = await runOnce(name, url, formFactor, index)
    const report = JSON.parse(await (await import('node:fs/promises')).readFile(file, 'utf8'))
    const categories = report.categories
    const audits = report.audits
    scores.push({
      performance: Math.round(categories.performance.score * 100),
      accessibility: Math.round(categories.accessibility.score * 100),
      bestPractices: Math.round(categories['best-practices'].score * 100),
      seo: Math.round(categories.seo.score * 100),
      lcp: audits['largest-contentful-paint']?.displayValue ?? null,
      cls: audits['cumulative-layout-shift']?.displayValue ?? null,
      tbt: audits['total-blocking-time']?.displayValue ?? null,
      lighthouse: report.lighthouseVersion,
    })
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  const median = (key) => {
    const sorted = scores.map((item) => item[key]).sort((a, b) => a - b)
    return sorted[Math.floor((sorted.length - 1) / 2)]
  }
  summary[name] = {
    runs: scores,
    median: {
      performance: median('performance'),
      accessibility: median('accessibility'),
      bestPractices: median('bestPractices'),
      seo: median('seo'),
    },
  }
}

const summaryFile = base.includes('127.0.0.1') || base.includes('localhost') ? 'summary.json' : 'summary-public.json'
let stored = summary
if (selected.length < jobs.length) {
  try {
    const existing = JSON.parse(await readFile(`${folder}/${summaryFile}`, 'utf8'))
    stored = { ...(existing.summary ?? {}), ...summary }
  } catch {
    stored = summary
  }
}
await writeFile(`${folder}/${summaryFile}`, JSON.stringify({ base, summary: stored }, null, 2))
console.log(JSON.stringify(summary, null, 2))
process.exit(0)
