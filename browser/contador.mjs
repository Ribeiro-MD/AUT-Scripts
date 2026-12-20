// Envia o número de F5 para o contador (pasta contador/).
// Sem ~/.config/f5/config.json, os scripts funcionam na mesma e não enviam nada.
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'

function lerConfig() {
  const ficheiro = process.env.F5_CONFIG || `${homedir()}/.config/f5/config.json`
  try {
    return JSON.parse(readFileSync(ficheiro, 'utf8'))
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`Contador desligado: ${e.message}`)
  }
}

export function criarContador(pagina, browser) {
  const config = lerConfig()
  const sessao = randomUUID()
  // só o domínio, nunca o endereço completo
  const site = new URL(pagina.includes('://') ? pagina : `https://${pagina}`).hostname.replace(/^www\./, '')
  let total = 0
  let enviado = 0

  async function enviar() {
    if (!config || total === enviado) return
    const agora = total
    try {
      const r = await fetch(`${config.url}/api/f5`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.chave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessao, site, browser, total: agora }),
        signal: AbortSignal.timeout(5000),
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      enviado = agora
    } catch (e) {
      console.error(`Contador: não consegui enviar (${e.message})`)
    }
  }

  setInterval(enviar, 60_000)

  return {
    mais: () => ++total,
    async fechar() {
      await enviar()
      if (config && total) console.log(`${enviado} de ${total} F5 guardados em ${site}`)
    },
  }
}
