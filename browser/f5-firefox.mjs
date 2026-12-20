#!/usr/bin/env node
// Abre uma página no Firefox e recarrega-a em ciclo. Ctrl+C para parar.
// Uso: f5-firefox.mjs <url> [segundos=30]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { criarContador } from './contador.mjs'

const [url, seg = '30'] = process.argv.slice(2)
const espera = Number(seg)
if (!url || !(espera >= 1)) {
  console.error('Uso: f5-firefox.mjs <url> [segundos, mínimo 1]')
  process.exit(1)
}

// perfil à parte, para não mexer no Firefox que já estiver aberto
const perfil = `${homedir()}/.cache/f5-firefox`
mkdirSync(perfil, { recursive: true })

const firefox = spawn('firefox', [
  '--remote-debugging-port=0',
  '--new-instance',
  '--profile', perfil,
  ...(process.env.HEADLESS ? ['--headless'] : []),
], { stdio: ['ignore', 'ignore', 'pipe'] })

const contador = criarContador(url, 'firefox')
const sair = () => firefox.kill() // o script termina quando o Firefox fechar
process.on('SIGINT', sair)
process.on('SIGTERM', sair)
firefox.on('error', e => { console.error(e.message); process.exit(1) })
firefox.on('exit', async () => {
  await contador.fechar()
  process.exit()
})

const endereco = await new Promise(ok => {
  let log = ''
  firefox.stderr.on('data', d => {
    log += d
    const m = log.match(/ws:\/\/127\.0\.0\.1:\d+/)
    if (m) ok(m[0])
  })
})

const ws = new WebSocket(`${endereco}/session`)
await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = erro })
ws.onclose = sair

let id = 0
const pedidos = new Map()
ws.onmessage = ({ data }) => {
  const r = JSON.parse(data)
  pedidos.get(r.id)?.(r)
  pedidos.delete(r.id)
}
const enviar = (method, params) => new Promise((ok, erro) => {
  pedidos.set(++id, r => r.type === 'error' ? erro(new Error(r.message)) : ok(r.result))
  ws.send(JSON.stringify({ id, method, params }))
})

await enviar('session.new', { capabilities: {} })
const { contexts: [{ context }] } = await enviar('browsingContext.getTree', {})
await enviar('browsingContext.navigate', { context, url, wait: 'none' })

console.log(`A recarregar ${url} a cada ${espera}s (Ctrl+C para parar)`)
setInterval(async () => {
  if (ws.readyState !== WebSocket.OPEN) return
  try {
    await enviar('browsingContext.reload', { context, wait: 'none' })
    console.log(`${new Date().toLocaleTimeString('pt-PT')}  F5 nº ${contador.mais()}`)
  } catch (e) {
    console.error(e.message)
    sair()
  }
}, espera * 1000)
