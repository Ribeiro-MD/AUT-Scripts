# Scripts

Scripts pequenos de automação, uma pasta por tipo.

| Pasta | Script | O que faz |
|---|---|---|
| [`twitter`](twitter) | `RemoveBookmarks.js` | Remove os itens guardados do X |
| | `UndoAllReposts.js` | Desfaz os reposts |
| | `UnfollowAll.js` | Deixa de seguir as contas |
| [`whatsapp`](whatsapp) | `ApagarMensagensGrupo.js` | Apaga para todos as mensagens de um grupo em que és administrador |
| [`browser`](browser) | `f5.mjs` | Recarrega uma página em ciclo no Chromium |
| | `f5-firefox.mjs` | O mesmo no Firefox |
| [`contador`](contador) | Worker + D1 | Soma os F5 dos dois scripts por site, numa página com chave |
| [`portatil`](portatil) | `ventoinha.sh` | Põe a ventoinha no máximo durante 10 segundos (Lenovo IdeaPad/V14) |

## Como usar

**twitter**: ver o [README da pasta](twitter/README.md).

**whatsapp**: abre o grupo no WhatsApp Web, carrega em `F12`, cola o script na consola e dá Enter.
Começa logo a apagar, e não dá para desfazer. Para parar, escreve `pararWA = true`.

**browser**: correm no terminal, não na consola do browser. Precisam do Node 22 ou mais recente.

```bash
browser/f5.mjs <url> [segundos]
browser/f5-firefox.mjs <url> [segundos]
```

Sem segundos, recarrega a cada 30. Para parar, Ctrl+C.

**portatil**: `portatil/ventoinha.sh [segundos]`. Pede a password do sudo.

**contador**: os scripts de `browser` enviam o total de F5 e o domínio, de minuto a minuto e ao fechar.
O endereço e a chave ficam em `~/.config/f5/config.json`, fora do repo. Sem esse ficheiro não enviam nada:

```json
{ "url": "https://contador-f5.devribeiromd.workers.dev", "chave": "..." }
```

Para publicar alterações: `cd contador && npx wrangler deploy`.
