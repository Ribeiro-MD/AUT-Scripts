const json = (dados, status = 200) =>
  Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } })

const resumo = texto => crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))

async function autorizado(req, env) {
  if (!env.CHAVE) return false
  const dada = (req.headers.get('Authorization') || '').replace(/^Bearer /, '')
  return crypto.subtle.timingSafeEqual(await resumo(dada), await resumo(env.CHAVE))
}

async function guardar(req, env) {
  const { sessao, site, browser = null, total } = await req.json().catch(() => null) ?? {}
  const valido = /^[0-9a-f-]{36}$/.test(sessao) &&
    typeof site === 'string' && /^[a-z0-9.-]{1,253}$/.test(site) &&
    [null, 'chromium', 'firefox'].includes(browser) &&
    Number.isSafeInteger(total) && total > 0 && total < 1e9
  if (!valido) return json({ erro: 'dados inválidos' }, 400)

  // o script manda o total da sessão, por isso repetir um envio não conta a dobrar
  await env.DB.prepare(
    `INSERT INTO sessoes (id, site, browser, total, ultima) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET total = max(total, excluded.total), ultima = excluded.ultima`
  ).bind(sessao, site, browser, total, Date.now()).run()
  return json({ ok: true })
}

async function listar(env) {
  const { results } = await env.DB.prepare(
    `SELECT site, sum(total) AS total, max(ultima) AS ultima,
       total(total) FILTER (WHERE browser = 'chromium') AS chromium,
       total(total) FILTER (WHERE browser = 'firefox') AS firefox
     FROM sessoes GROUP BY site ORDER BY sum(total) DESC`
  ).all()
  return json({ total: results.reduce((soma, s) => soma + s.total, 0), sites: results })
}

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/api/f5') return json({ erro: 'não existe' }, 404)
    if (!await autorizado(req, env)) return json({ erro: 'chave errada' }, 401)
    if (req.method === 'POST') return guardar(req, env)
    if (req.method === 'GET') return listar(env)
    return json({ erro: 'método inválido' }, 405)
  },
}
