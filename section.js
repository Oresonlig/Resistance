/* =========================================================================
   The Chain — sektionssida (/diet/, /evosuite/, /misc/). 3.97.0.
   Spärren gäller HÄR också, inte bara på landningssidan: utloggad eller utan
   åtkomst → tillbaka till landningssidan med ?enter=<sektion>, där inloggning
   eller "no access" visas. Sektionens DATA skyddas av RLS (has_section_access).
   ========================================================================= */
(() => {
  'use strict';
  if (!window.TC) return;
  const { Auth, SECTIONS, seedParticles } = window.TC;
  const root = document.getElementById('tc');
  const key = root.dataset.section;
  const back = () => location.replace('/?enter=' + encodeURIComponent(key));

  // 3.107.2: ett hängande eller kastande anrop lämnade sidan tom för alltid → meddelande + retry.
  // Åtkomstreglerna är oförändrade: sidan förblir dold (data-checking) tills kontrollen gått igenom.
  const withTimeout = (promise) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), window.TC_TIMEOUT_MS || 15000);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
  const showRetry = () => {
    const box = document.createElement('div');
    box.id = 'tc-retry';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;';
    const msg = document.createElement('p');
    msg.textContent = 'Could not load the page. Check your connection.';
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'tc-back';
    again.style.alignSelf = 'center';
    again.textContent = 'Try again';
    again.onclick = () => location.reload();
    const home = document.createElement('a');
    home.className = 'tc-back';
    home.style.alignSelf = 'center';
    home.href = '/';
    home.textContent = 'Back to main';
    box.append(msg, again, home);
    root.appendChild(box);
  };

  (async () => {
    let user, access;
    try {
      user = await withTimeout(Auth.getUser());
      if (!user) return back();
      access = await withTimeout(Auth.getAccess());
    } catch (e) {
      console.error('[section] åtkomstkontrollen gick inte igenom:', e);
      return showRetry();
    }
    if (!access.includes(key)) return back();

    document.querySelectorAll('[data-bind="email"]').forEach((el) => { el.textContent = user.email; });
    window.TC.mountAccount(user.email);   // 3.104.0: Account-ikonen uppe till höger
    document.querySelectorAll('[data-bind="desc"]').forEach((el) => { el.textContent = SECTIONS[key].desc; });
    root.removeAttribute('data-checking');
    seedParticles();
    // 3.115.0: senaste besök (adminsidan). Får aldrig störa sidan: fel sväljs.
    try { window.TC.sb.rpc('log_visit', { p_section: key }).then(() => {}, () => {}); } catch (e) { /* ignorera */ }
    // 3.98.0: sidans egen kod (t.ex. /evosuite/evosuite.js) startar först när åtkomsten är bekräftad.
    window.dispatchEvent(new CustomEvent('tc:ready', { detail: { email: user.email } }));
  })();
})();
