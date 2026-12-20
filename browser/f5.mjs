#!/usr/bin/env node
// Abre uma página no Chromium e recarrega-a em ciclo. Ctrl+C para parar.
// Uso: f5.mjs <url> [segundos=30]
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { criarContador } from './contador.mjs'

const [url, seg = '30'] = process.argv.slice(2)
const espera = Number(seg)
if (!url || !(espera >= 1)) {
  console.error('Uso: f5.mjs <url> [segundos, mínimo 1]')
  process.exit(1)
}

// perfil à parte: o Chromium não aceita debug no perfil normal
const chrome = spawn('chromium', [
  '--remote-debugging-port=0',
  `--user-data-dir=${homedir()}/.cache/f5-chromium`,
  '--no-first-run',
  ...(process.env.HEADLESS ? ['--headless'] : []),
  url,
], { stdio: ['ignore', 'ignore', 'pipe'] })

const contador = criarContador(url, 'chromium')
const sair = () => chrome.kill() // o script termina quando o Chromium fechar
process.on('SIGINT', sair)
process.on('SIGTERM', sair)
chrome.on('error', e => { console.error(e.message); process.exit(1) })
chrome.on('exit', async () => {
  await contador.fechar()
  process.exit()
})

const porta = await new Promise(ok => {
  let log = ''
  chrome.stderr.on('data', d => {
    log += d
    const m = log.match(/ws:\/\/127\.0\.0\.1:(\d+)/)
    if (m) ok(m[1])
  })
})

let id = 0
let aba
while (!aba) {
  const abas = await (await fetch(`http://127.0.0.1:${porta}/json`)).json()
  aba = abas.find(a => a.type === 'page' && a.url.startsWith('http'))
  if (!aba) await new Promise(r => setTimeout(r, 200))
}

const ws = new WebSocket(aba.webSocketDebuggerUrl)
await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro })
ws.onclose = sair

console.log(`A recarregar ${url} a cada ${espera}s (Ctrl+C para parar)`)
setInterval(() => {
  if (ws.readyState !== WebSocket.OPEN) return
  ws.send(JSON.stringify({ id: ++id, method: 'Page.reload' }))
  console.log(`${new Date().toLocaleTimeString('pt-PT')}  F5 nº ${contador.mais()}`)
}, espera * 1000)
