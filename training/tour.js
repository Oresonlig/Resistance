/* =========================================================================
   Rundvandring (3.111.0) — visas första gången, INNAN schemat byggs.
   FRISTÅENDE med flit (stilförlaga som andra kan kopiera): egen CSS, egna
   små skisser, inga beroenden. Rör ingen data; pekaren och klicken är bara
   animation. Innehållet är DATA i STEPS — byt det för en annan app.
   Färger/typsnitt ärvs via --red/--black/--white/--display/--sans/--mono.

   window.ChainTour.start({ key, onDone })  key = konto-id; "sedd" sparas lokalt
   window.ChainTour.seen(key)
   /training/?tour=1 spelar upp den utan att markera något.
   ========================================================================= */
(() => {
  'use strict';

  const chain = (on) => '<div class="ct-row">' + ['A', 'B', 'V', 'C'].map((l, i) =>
    `<span class="ct-tab${i === on ? ' on' : ''}${l === 'V' ? ' rest' : ''}"${i === on ? ' data-ct="hit"' : ''}>${l}</span>`).join('') + '</div>';

  // art: skiss av funktionen. data-ct="hit" = det pekaren går till och "klickar" på.
  const STEPS = [
    { title: 'Welcome to The Chain', text: 'A quick look around before you build your own program. Skip whenever you like.',
      art: chain(-1) },
    { title: 'Your chain', text: 'Your program is a chain of sessions done in order: A, B, C. V is a rest day. No weekly schedule — just train the next link.',
      art: chain(0) },
    { title: 'Log a set', text: 'Fill in weight and reps, then tap Log. W rows are warm-ups, S rows are work sets.',
      art: '<div class="ct-card"><b>Bench Press</b><div class="ct-row"><i>S1</i><span class="ct-field">80 kg</span><span class="ct-field">8 reps</span><span class="ct-btn" data-ct="hit" data-after="✓">Log</span></div></div>' },
    { title: 'Finish the session', text: 'When every exercise is done or skipped, finish the session. The chain moves on to the next one.',
      art: chain(0) + '<span class="ct-btn wide" data-ct="hit" data-after="Done ✓">Finish Session →</span>' },
    { title: 'Make it yours', text: 'Add an extra exercise for today, or swap one for this session or permanently. Your history follows the exercise.',
      art: '<div class="ct-card"><b>Bench Press</b><div class="ct-row"><span class="ct-field">Edit ▾</span><span class="ct-field">Swap</span></div></div><span class="ct-btn wide ghost" data-ct="hit">+ Add exercise</span>' },
    { title: 'See your progress', text: 'Personal records are counted for you under Progress. Log your body weight under Weight.',
      art: '<div class="ct-row"><span class="ct-field">The Chain</span><span class="ct-btn ghost" data-ct="hit">Progress</span><span class="ct-field">Weight</span></div><div class="ct-bars"><i style="height:35%"></i><i style="height:48%"></i><i style="height:60%"></i><i style="height:78%"></i><i style="height:100%"></i></div>' },
    { title: 'Your turn', text: 'Next you set up your chain. Answer a few questions, import a template, or skip and do it yourself.',
      art: chain(0) },
  ];

  const CSS = `
  .ct{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px 20px;overflow-y:auto;background:color-mix(in srgb,var(--black,#0a0a0a) 94%,transparent);color:var(--white,#f5f0e8);font-family:var(--sans,system-ui,sans-serif);text-align:center;}
  .ct>*{flex:0 0 auto;max-width:420px;width:100%;}
  .ct-count{font-family:var(--mono,monospace);font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.6;}
  .ct h2{margin:0;font-family:var(--display,sans-serif);font-size:30px;letter-spacing:.04em;font-weight:400;}
  .ct p{margin:0;font-size:15px;line-height:1.5;opacity:.85;min-height:4.5em;}
  .ct-art{position:relative;height:170px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;}
  .ct-row{display:flex;align-items:center;justify-content:center;gap:8px;}
  .ct-card{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid rgba(128,128,128,.35);}
  .ct-card i{font-style:normal;font-family:var(--mono,monospace);font-size:12px;opacity:.6;}
  .ct-tab,.ct-field,.ct-btn{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;border:1px solid rgba(128,128,128,.4);font-size:14px;}
  .ct-tab{width:52px;height:64px;font-family:var(--display,sans-serif);font-size:28px;}
  .ct-tab.rest{color:#d4a640;}
  .ct-tab.on{border-color:var(--red,#c0392b);background:color-mix(in srgb,var(--red,#c0392b) 22%,transparent);}
  .ct-field{height:36px;padding:0 10px;}
  .ct-btn{height:36px;padding:0 16px;border-color:var(--red,#c0392b);background:var(--red,#c0392b);}
  .ct-btn.wide{align-self:center;min-width:200px;}
  .ct-btn.ghost{background:transparent;}
  .ct-bars{display:flex;align-items:flex-end;gap:8px;height:60px;}
  .ct-bars i{width:22px;background:var(--red,#c0392b);transform-origin:bottom;animation:ct-grow .8s ease both;}
  [data-ct=hit]{animation:ct-pulse 1.4s ease-out infinite;}
  [data-ct=hit].pressed{transform:scale(.92);filter:brightness(1.4);}
  .ct-cursor{position:absolute;left:0;top:0;width:22px;height:22px;pointer-events:none;transition:transform .9s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.7));}
  .ct-nav{display:flex;gap:10px;justify-content:center;}
  .ct button{min-height:44px;padding:0 20px;font:inherit;font-size:14px;cursor:pointer;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;}
  .ct button.ct-next{flex:1;background:var(--red,#c0392b);border-color:var(--red,#c0392b);}
  .ct button.ct-skip{border:0;opacity:.7;text-decoration:underline;}
  @keyframes ct-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--red,#c0392b) 80%,transparent);}100%{box-shadow:0 0 0 14px transparent;}}
  @keyframes ct-grow{from{transform:scaleY(0);}}
  @media (prefers-reduced-motion:reduce){.ct *{animation:none!important;transition:none!important;}}`;

  const CURSOR = '<svg class="ct-cursor" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2l16 11h-7l4 8-3 1.500-4-8-6 5z" fill="#fff" stroke="#000"/></svg>';

  const storeKey = (key) => 'tc-tour-training-' + key;
  function seen(key) {
    try { return !!localStorage.getItem(storeKey(key)); } catch (e) { return false; }
  }

  let root = null;
  function start(opts = {}) {
    if (root) return;
    let index = 0;
    let timers = [];
    const stop = () => { timers.forEach(clearTimeout); timers = []; };

    const style = document.createElement('style');
    style.textContent = CSS;
    root = document.createElement('div');
    root.className = 'ct';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Tour');
    root.innerHTML = '<div class="ct-count"></div><h2></h2><div class="ct-art" aria-hidden="true"></div><p aria-live="polite"></p>'
      + '<div class="ct-nav"><button type="button" class="ct-back">Back</button><button type="button" class="ct-next"></button></div>'
      + '<div><button type="button" class="ct-skip">Skip tour</button></div>';
    const q = (s) => root.querySelector(s);

    function finish() {
      stop();
      root.remove(); style.remove(); root = null;
      if (opts.key) { try { localStorage.setItem(storeKey(opts.key), '1'); } catch (e) { /* visas igen, ok */ } }
      if (opts.onDone) opts.onDone();
    }

    // Pekaren glider till målet, "klickar", och börjar om.
    function play(art) {
      const hit = art.querySelector('[data-ct="hit"]');
      if (!hit) return;
      art.insertAdjacentHTML('beforeend', CURSOR);
      const cursor = art.querySelector('.ct-cursor');
      const label = hit.textContent;
      const at = (x, y) => { cursor.style.transform = `translate(${x}px,${y}px)`; };
      const later = (ms, fn) => timers.push(setTimeout(fn, ms));
      const loop = () => {
        stop();
        hit.textContent = label;
        at(art.clientWidth - 30, art.clientHeight - 24);
        later(350, () => {
          const a = art.getBoundingClientRect(), h = hit.getBoundingClientRect();
          at(h.left - a.left + h.width / 2, h.top - a.top + h.height / 2);
        });
        later(1350, () => hit.classList.add('pressed'));
        later(1550, () => { hit.classList.remove('pressed'); if (hit.dataset.after) hit.textContent = hit.dataset.after; });
        later(3200, loop);
      };
      loop();
    }

    function show() {
      stop();
      const step = STEPS[index];
      q('.ct-count').textContent = `${index + 1} / ${STEPS.length}`;
      q('h2').textContent = step.title;
      q('p').textContent = step.text;
      const art = q('.ct-art');
      art.innerHTML = step.art;   // statisk, egen markup — aldrig användardata
      q('.ct-back').hidden = index === 0;
      q('.ct-next').textContent = index === STEPS.length - 1 ? 'Start' : 'Next';
      q('.ct-skip').hidden = index === STEPS.length - 1;
      play(art);
    }

    q('.ct-back').onclick = () => { index -= 1; show(); };
    q('.ct-next').onclick = () => { if (index === STEPS.length - 1) return finish(); index += 1; show(); };
    q('.ct-skip').onclick = finish;
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(); });

    document.head.append(style);
    document.body.append(root);
    show();
    q('.ct-next').focus();
  }

  window.ChainTour = { start, seen };

  if (/[?&]tour=1(&|$)/.test(location.search)) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start());
    else start();
  }
})();
