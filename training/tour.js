/* =========================================================================
   Rundvandring (3.112.0) — på den RIKTIGA sidan: strålkastare på ett element,
   en pekare som glider dit, och man klickar själv (eller "Next" klickar).
   Allt utanför det belysta är spärrat. Värden kör sidan i ett demoläge som
   inte sparar något (se startTourDemo i index.html).

   Motorn är fristående (stilförlaga): innehållet är DATA (steg), inget app-
   specifikt här utom TRAINING_STEPS längst ned i datadelen.
   Steg: { title, text, target?: css, click?: bool, before?: fn }
   window.ChainTour.requested() · shouldShow(key) · url(key) · run(steps, onDone) · finish
   ========================================================================= */
(() => {
  'use strict';

  const w = window;
  const q = (s) => [...document.querySelectorAll(s)].find((n) => n.getClientRects().length) || null;
  const call = (name, ...args) => { if (typeof w[name] === 'function') w[name](...args); };
  const nav = (i) => `nav button:nth-child(${i})`;
  const home = () => { const b = document.querySelector(nav(1)); if (b) call('showView', 'chain', b); call('selectSession', 'A'); };
  const OPEN = '#chain-ex-area .ex-block:not(.collapsed)';

  const TRAINING_STEPS = [
    { title: 'Welcome to The Chain', text: 'A short tour of your training page, shown with example workouts. Nothing you do during the tour is saved.', before: home },
    { title: 'Your chain', text: 'Your program is a chain of sessions done in order. V is a rest day. No weekly schedule: you train the next link.', target: '.chain-strip-outer', before: home },
    { title: 'Look ahead', text: 'Tap another link to see what is in that session.', target: '#chain-tab-B', click: true, before: home },
    { title: 'Log a set', text: 'Fill in weight and reps, then tap Log. Try it.', target: OPEN + ' .set-log-btn', click: true,
      before: () => {
        home();
        const btn = q(OPEN + ' .set-log-btn');
        if (!btn) return;
        const values = ['60', '8'];
        [...btn.closest('.set-row').querySelectorAll('input')].forEach((input, i) => { if (!input.value && values[i]) input.value = values[i]; });
      } },
    { title: 'Done with the exercise', text: 'When your sets are logged, tap Done and the next exercise opens.', target: OPEN + ' .ex-done-primary' },
    { title: 'Change anything', text: 'Edit lets you swap an exercise for today or for good, set tags, or remove it.', target: OPEN + ' .ex-edit-dropdown > .ex-btn-edit', click: true },
    { title: 'Add an exercise', text: 'Something extra today? Add it at the bottom of the session.', target: '#chain-ex-area .add-ex-btn' },
    { title: 'Finish the session', text: 'When every exercise is done or skipped, finish. The chain moves to the next link.', target: '#chain-ex-area [onclick^="finishSession"]' },
    { title: 'Your own program', text: 'Under Edit you change sessions, order and rest days.', target: '.btn-chain-edit', before: home },
    { title: 'Progress', text: 'Personal records are counted for you here.', target: nav(2), click: true },
    { title: 'Body weight', text: 'Log your weight here and follow the trend.', target: nav(3), click: true },
    { title: 'Your turn', text: 'Now build your own chain, or skip the questions and set it up yourself.', before: home },
  ];

  const CSS = `
  .ct-block{position:fixed;z-index:2147483000;background:rgba(2,6,12,.72);}
  .ct-ring{position:fixed;z-index:2147483001;pointer-events:none;border:2px solid var(--red,#00d4ff);border-radius:8px;animation:ct-pulse 1.4s ease-out infinite;}
  .ct-shield{position:fixed;z-index:2147483001;}
  .ct-cursor{position:fixed;left:0;top:0;z-index:2147483003;width:28px;height:28px;pointer-events:none;transition:transform .9s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 3px 4px rgba(0,0,0,.8));}
  .ct-card{position:fixed;z-index:2147483002;left:50%;transform:translateX(-50%);box-sizing:border-box;width:min(420px,calc(100vw - 24px));padding:16px;border-radius:12px;background:var(--surface-elevated,#0c1828);border:1px solid var(--red,#00d4ff);box-shadow:0 0 30px rgba(0,212,255,.25);color:var(--white,#e0faff);font-family:var(--sans,sans-serif);}
  .ct-count{font-family:var(--mono,monospace);font-size:11px;letter-spacing:.12em;opacity:.65;}
  .ct-card h2{margin:6px 0;font-family:var(--display,sans-serif);font-size:18px;font-weight:700;letter-spacing:.04em;color:var(--red,#00d4ff);}
  .ct-card p{margin:0 0 12px;font-size:14px;line-height:1.5;}
  .ct-nav{display:flex;gap:8px;align-items:center;}
  .ct-card button{min-height:40px;padding:0 14px;font:inherit;font-size:14px;cursor:pointer;border-radius:8px;border:1px solid var(--border-subtle,#1a2a40);background:transparent;color:inherit;}
  .ct-card button.ct-next{margin-left:auto;min-width:96px;background:var(--red,#00d4ff);border-color:var(--red,#00d4ff);color:var(--black,#050810);font-weight:700;}
  .ct-card button.ct-skip{border:0;padding:0 4px;opacity:.7;text-decoration:underline;}
  @keyframes ct-pulse{0%{box-shadow:0 0 0 0 rgba(0,212,255,.7);}100%{box-shadow:0 0 0 14px rgba(0,212,255,0);}}
  @media (prefers-reduced-motion:reduce){.ct-ring,.ct-cursor{animation:none;transition:none;}}`;

  const CURSOR = '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2l16 11h-7l4 8-3 1.5-4-8-6 5z" fill="#fff" stroke="#000"/></svg>';

  const storeKey = (key) => 'tc-tour-training-' + key;
  // Går det inte att minnas (privat läge) visas turen inte automatiskt — annars loopar omdirigeringen.
  function shouldShow(key) {
    try {
      if (localStorage.getItem(storeKey(key))) return false;
      localStorage.setItem('tc-tour-probe', '1'); localStorage.removeItem('tc-tour-probe');
      return true;
    } catch (e) { return false; }
  }
  const requested = () => /[?&]tour=1(&|$)/.test(location.search);
  const url = (key) => '/training/?tour=1&u=' + encodeURIComponent(key);
  function markSeenFromUrl() {
    const key = new URLSearchParams(location.search).get('u');
    if (key) { try { localStorage.setItem(storeKey(key), '1'); } catch (e) { /* ok */ } }
  }

  let running = false;
  function run(steps = TRAINING_STEPS, onDone) {
    if (running) return;
    running = true;
    let index = 0, clock = 0, aim = 0, shown = '';

    const make = (cls, html) => { const n = document.createElement('div'); n.className = cls; if (html) n.innerHTML = html; document.body.append(n); return n; };
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const blocks = [0, 1, 2, 3].map(() => make('ct-block'));
    const shield = make('ct-shield');   // ligger över målet i steg där man bara ska titta
    const ring = make('ct-ring');
    const cursor = make('ct-cursor', CURSOR);
    const card = make('ct-card', '<div class="ct-count"></div><h2></h2><p aria-live="polite"></p><div class="ct-nav"><button type="button" class="ct-skip">Skip tour</button><button type="button" class="ct-back">Back</button><button type="button" class="ct-next"></button></div>');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Tour');
    const el = (s) => card.querySelector(s);
    const target = () => (steps[index].target ? q(steps[index].target) : null);
    const box = (n, x, y, width, height) => { n.style.cssText += `;left:${x}px;top:${y}px;width:${Math.max(0, width)}px;height:${Math.max(0, height)}px`; };

    // Följer målet: sidan ritas om vid klick, så elementet slås upp på nytt varje gång.
    function place() {
      const node = target();
      const W = innerWidth, H = innerHeight;
      ring.hidden = shield.hidden = cursor.hidden = !node;
      let r = null;
      if (node) {
        const b = node.getBoundingClientRect(), pad = 5;
        r = { x: b.left - pad, y: b.top - pad, w: b.width + pad * 2, h: b.height + pad * 2 };
        box(ring, r.x, r.y, r.w, r.h);
        box(shield, r.x, r.y, r.w, r.h);
        shield.hidden = !!steps[index].click;
        box(blocks[0], 0, 0, W, r.y);
        box(blocks[1], 0, r.y + r.h, W, H - r.y - r.h);
        box(blocks[2], 0, r.y, r.x, r.h);
        box(blocks[3], r.x + r.w, r.y, W - r.x - r.w, r.h);
        const at = `translate(${r.x + r.w / 2}px,${r.y + r.h / 2}px)`;
        if (shown === 'aimed') cursor.style.transform = at;
      } else {
        box(blocks[0], 0, 0, W, H);
        [1, 2, 3].forEach((i) => box(blocks[i], 0, 0, 0, 0));
      }
      const low = r && r.y + r.h / 2 > H / 2;
      card.style.top = low ? '12px' : 'auto';
      card.style.bottom = low ? 'auto' : '12px';
    }

    function show() {
      const step = steps[index];
      if (step.before) step.before();
      const node = target();
      if (node && node.scrollIntoView) node.scrollIntoView({ block: 'center', inline: 'center' });
      el('.ct-count').textContent = `${index + 1} / ${steps.length}`;
      el('h2').textContent = step.title;
      el('p').textContent = step.text;
      el('.ct-back').hidden = index === 0;
      el('.ct-skip').hidden = index === steps.length - 1;
      el('.ct-next').textContent = index === steps.length - 1 ? 'Start' : 'Next';
      shown = '';
      cursor.style.transform = `translate(${innerWidth - 40}px,${innerHeight - 40}px)`;
      clearTimeout(aim);
      aim = setTimeout(() => { shown = 'aimed'; place(); }, 350);
      place();
    }

    function go(next) {
      if (next >= steps.length) return finish();
      index = Math.max(0, next);
      show();
    }

    function finish() {
      running = false;
      clearInterval(clock); clearTimeout(aim);
      removeEventListener('resize', place);
      removeEventListener('scroll', place, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      [...blocks, shield, ring, cursor, card, style].forEach((n) => n.remove());
      markSeenFromUrl();
      if (onDone) onDone();
    }

    // Klick på det belysta elementet (klickstegen) → vidare när sidan hunnit rita om.
    function onClick(e) {
      const step = steps[index];
      const node = target();
      if (step.click && node && node.contains(e.target)) {
        const at = index;
        setTimeout(() => { if (running && index === at) go(at + 1); }, 900);
      }
    }
    // Tangentbordet får inte nå förbi spärren (t.ex. Log out).
    function onKey(e) {
      if (e.key === 'Escape') return finish();
      if (!card.contains(e.target)) { e.preventDefault(); e.stopPropagation(); el('.ct-next').focus(); }
    }

    el('.ct-back').onclick = () => go(index - 1);
    el('.ct-skip').onclick = finish;
    el('.ct-next').onclick = () => {
      const node = target();
      if (steps[index].click && node) node.click();   // onClick för stegen vidare
      else go(index + 1);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    clock = setInterval(place, 250);
    show();
    el('.ct-next').focus();
  }

  window.ChainTour = { requested, shouldShow, url, run, steps: TRAINING_STEPS };
})();
