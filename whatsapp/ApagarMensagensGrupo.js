(async () => {
  const PAUSA = [600, 1000];  // ms entre mensagens
  const TENTATIVAS = 3;
  const LOG = false;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const RE_APAGADA = /mensagem foi (apagada|eliminada)|(apagou|eliminou) esta mensagem|message was deleted|deleted this message/i;
  const RE_APAGAR = /^(Apagar|Eliminar|Delete)$/i;
  const RE_TODOS = /para todos|for everyone/i;
  const RE_CANCELAR = /^(Cancelar|Cancel)$/i;
  const log = (...a) => LOG && console.log(...a);

  const esperar = async (fn, t = 3000) => {
    const fim = Date.now() + t;
    while (Date.now() < fim) { const r = fn(); if (r) return r; await sleep(50); }
    return null;
  };

  const clicar = (el, botao = 0) => {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: botao, buttons: botao === 2 ? 2 : 1 };
    el.dispatchEvent(new PointerEvent('pointerover', o));
    el.dispatchEvent(new MouseEvent('mouseover', o));
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent(botao === 2 ? 'contextmenu' : 'click', o));
  };

  const visivel = e => e && e.offsetParent && e.getBoundingClientRect().width > 0;
  const msgs = () => [...document.querySelectorAll('[data-testid^="conv-msg-"]')];

  const porTexto = re => {
    const el = [...document.querySelectorAll('span, div, li, button')]
      .filter(e => visivel(e) && !e.closest('[data-testid^="conv-msg-"]') && re.test((e.innerText || '').trim())).pop();
    return el ? (el.closest('[role="button"], [role="menuitem"], button, li') || el) : null;
  };

  const lixo = () => {
    const el = [...document.querySelectorAll('[aria-label], [data-icon]')]
      .filter(e => visivel(e) && !e.closest('[data-testid^="conv-msg-"]') && !e.closest('[role="menu"], [role="application"]'))
      .filter(e => /^(Apagar|Eliminar|Delete)/i.test(e.getAttribute('aria-label') || '') || /delete|trash/i.test(e.getAttribute('data-icon') || ''))
      .pop();
    return el ? (el.closest('[role="button"], button') || el) : null;
  };

  const sairSelecao = () => {
    const x = [...document.querySelectorAll('[aria-label], [data-icon]')]
      .filter(e => visivel(e) && !e.closest('[data-testid^="conv-msg-"]'))
      .find(e => /cancelar sele|cancel sel|fechar sele|close sel/i.test(e.getAttribute('aria-label') || '') || /^(x|close|ic-close|x-alt)$/i.test(e.getAttribute('data-icon') || ''));
    if (x) clicar(x.closest('[role="button"], button') || x);
  };

  const esc = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));

  const limpar = async () => {
    const c = porTexto(RE_CANCELAR);
    if (c) { clicar(c); await sleep(250); }
    esc();
    await sleep(200);
    sairSelecao();
    await sleep(300);
  };

  const subir = () => {
    let el = msgs()[0];
    while (el && !(el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY !== 'visible')) el = el.parentElement;
    if (!el) return false;
    el.scrollTop = 0;
    return true;
  };

  // devolve 'ok', ou o motivo da falha
  const tentar = async m => {
    const alvo = m.querySelector('[data-testid="msg-container"]') || m;
    alvo.scrollIntoView({ block: 'center' });
    await sleep(200);
    clicar(alvo, 2);

    const item = await esperar(() => porTexto(RE_APAGAR), 2500);
    if (!item) return 'menu sem "Apagar"';
    clicar(item);

    let todos = null;
    const passo = await esperar(() => (todos = porTexto(RE_TODOS)) ? 'todos' : (lixo() ? 'lixo' : null), 3000);
    if (!passo) return 'sem caixote';
    if (passo === 'lixo') {
      clicar(lixo());
      todos = await esperar(() => porTexto(RE_TODOS), 3000);
    }
    if (!todos) return 'sem "para todos"';

    clicar(todos);
    await esperar(() => !porTexto(RE_TODOS), 1500);
    return 'ok';
  };

  window.pararWA = false;
  let apagadas = 0, saltadas = 0, vazias = 0;
  const inicio = Date.now();
  console.log(`A começar — ${msgs().length} mensagens visíveis. Para parar: pararWA = true`);

  while (!window.pararWA) {
    const m = msgs().reverse().find(e => !e.dataset.dmr);
    if (!m) {
      if (!subir()) { console.log('Não encontrei mensagens no ecrã.'); break; }
      await sleep(2000);
      if (++vazias >= 4) { console.log('Já não carrega mais mensagens.'); break; }
      continue;
    }
    vazias = 0;
    m.dataset.dmr = '1';
    if (RE_APAGADA.test(m.innerText || '')) continue;

    let res = '';
    for (let i = 1; i <= TENTATIVAS && !window.pararWA; i++) {
      try { res = await tentar(m); } catch (e) { res = 'erro: ' + e.message; }
      if (res === 'ok') break;
      log(`tentativa ${i} falhou: ${res}`);
      await limpar();
      if (!m.isConnected || RE_APAGADA.test(m.innerText || '')) { res = 'ok'; break; }
    }

    if (res === 'ok') {
      apagadas++;
      if (apagadas % 10 === 0) console.log(`${apagadas} apagadas (${((Date.now() - inicio) / 1000).toFixed(0)}s)`);
    } else {
      saltadas++;
      console.log(`saltada (${res}): ${(m.innerText || '').slice(0, 40).replace(/\n/g, ' ')}`);
    }
    await sleep(rnd(PAUSA[0], PAUSA[1]));
  }

  console.log(`Feito. Apagadas: ${apagadas} | Saltadas: ${saltadas} | ${((Date.now() - inicio) / 1000).toFixed(0)}s`);
})();
