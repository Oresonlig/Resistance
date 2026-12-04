/* =========================================================================
   The Chain — delad kod för landningssidan (/) och sektionssidorna (/diet/, /evosuite/, /misc/).
   3.97.0. Träningsappen (/training/) har sin egen klient men SAMMA Supabase-projekt
   och samma localStorage-nyckel (supabase-js default) → en inloggning gäller alla.

   Laddas EFTER /vendor/supabase.js och FÖRE landing.js / sektionssidans kod.
   ========================================================================= */
(() => {
  'use strict';

  // ---------- 1. Vidarebefordran från roten (körs innan klienten skapas) ----------
  // Mejllänkar (bekräfta konto, återställ lösenord) från MK2-appen och äldre
  // hemsideversioner har redirect till ROTEN. Träningsappen äger det flödet
  // (PASSWORD_RECOVERY-UI:t) → skicka länken vidare med hash + query intakta.
  // MK1-appens skal (TheChainShell) laddar roten → rakt till träningsappen,
  // där bryggan till MK2-appen bor.
  if (location.pathname === '/') {
    const h = location.hash, s = location.search;
    const authLink = /(^|[#&])(access_token|error|error_description|type)=/.test(h) || /[?&](code|token_hash)=/.test(s);
    if (authLink || /TheChainShell\//.test(navigator.userAgent)) {
      location.replace('/training/' + s + h);
      window.TC_REDIRECTING = true;
      return;
    }
  }

  // ---------- 2. Supabase ----------
  // Anon-nyckeln är publik (samma som i /training/), skyddet är RLS.
  const SB_URL = 'https://qjmjqideqrgozexudaqr.supabase.co';
  const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFqbWpxaWRlcXJnb3pleHVkYXFyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwOTIwODQsImV4cCI6MjA5MTY2ODA4NH0.byRwDswpbfMWDoln4n7Opp0ntrNis_du4EnLVMFuIp8';
  const sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  // Mottagare för "Request access"-mejlet (Niklas valde adressen 2026-11-25).
  const ACCESS_REQUEST_TO = 'oresonlig@proton.me';

  const SECTIONS = {
    training: { name: 'Training', kicker: '01', href: '/training/', signup: true,
      desc: 'Log sets and rounds, run rest timers, and build your chain of exercises one session at a time.' },
    diet:     { name: 'Diet', kicker: '02', href: '/diet/', signup: true,
      desc: 'Shop good groceries at good prices, and find recipes to cook with them.' },
    // 3.98.0: EvoSuite = egen sektion (spelgruppens konto + inbjudna). Ingen registrering.
    evosuite: { name: 'Games', kicker: '03', href: '/evosuite/', signup: false,
      desc: 'The game group\'s companion app for Eon.' },
    misc:     { name: 'Misc', kicker: '04', href: '/misc/', signup: false,
      desc: 'General workshop projects.' },
  };

  // 3.102.1: IndexedDB-cachar som sektionernas laddare äger (Basketly-bundlen i /diet/).
  // Raderas vid VARJE utloggning på hemsidan. /training/ har en egen kopia av listan
  // (clearSiteCaches i training/index.html) — håll dem lika.
  const LOCAL_CACHES = ['tc-basketly-cache'];
  function clearLocalCaches() {
    try { localStorage.removeItem('tc-profile'); } catch (e) { /* ok */ }   // profilcachen (3.105.0) hör till kontot
    return Promise.all(LOCAL_CACHES.map((name) => new Promise((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(name);
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      } catch (e) { resolve(); }
    })));
  }

  /** Fel → 'invalid_credentials' | 'email_not_confirmed' | 'network' | 'other' */
  function classify(err) {
    if (!err) return 'other';
    if (err.code === 'invalid_credentials') return 'invalid_credentials';
    if (err.code === 'email_not_confirmed') return 'email_not_confirmed';
    if (err.name === 'AuthRetryableFetchError' || err.status === 0 || err instanceof TypeError) return 'network';
    if (err.status === 400 && /invalid login/i.test(err.message || '')) return 'invalid_credentials';
    return 'other';
  }
  const fail = (err) => {
    const e = err instanceof Error ? err : new Error(String((err && err.message) || err));
    e.kind = classify(err);
    throw e;
  };

  const Auth = {
    /** @returns {Promise<{email:string}|null>} */
    async getUser() {
      const { data } = await sb.auth.getSession();
      const u = data && data.session && data.session.user;
      return u ? { email: u.email } : null;
    },

    async signInWithPassword(email, password) {
      let res;
      try { res = await sb.auth.signInWithPassword({ email, password }); } catch (e) { fail(e); }
      if (res.error) fail(res.error);
      return { email: res.data.user.email };
    },

    /** Display name blank → e-postadressen (Niklas 2026-11-25). */
    async signUp(email, password, displayName, returnTo) {
      let res;
      try {
        res = await sb.auth.signUp({ email, password, options: {
          emailRedirectTo: location.origin + returnTo,
          data: { display_name: displayName || email },
        } });
      } catch (e) { fail(e); }
      if (res.error) fail(res.error);
    },

    async signInWithGoogle(returnTo) {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google',
        options: { redirectTo: location.origin + returnTo } });
      if (error) fail(error);
    },

    /** 3.102.1: rensar lokala sektionscachar FÖRE utloggningen (delade datorer).
     *  3.103.0: scope 'local' — bara den här webbläsaren. Default ('global') återkallade
     *  ALLA kontots sessioner, även MK2-appens (Niklas 2026-12-01). */
    async signOut() { await clearLocalCaches(); await sb.auth.signOut({ scope: 'local' }); },

    /** 3.104.0: "Sign out everywhere" — återkallar alla kontots sessioner (webben + MK2-appen). */
    async signOutEverywhere() {
      const { error } = await sb.auth.signOut({ scope: 'global' });
      if (error) throw error;      // nätfel: sessionen är KVAR — säg det, låtsas inte att allt är utloggat
      await clearLocalCaches();
    },

    /** Sektioner användaren får gå in i. Server-side: my_sections() (security definer,
     *  läser sections.open_to_all + section_access). Fel/saknad funktion → bara Training,
     *  som är öppen för alla konton. Spärren för sektionens DATA är RLS, inte detta. */
    async getAccess() {
      try {
        const { data, error } = await sb.rpc('my_sections');
        if (error || !Array.isArray(data)) return ['training'];
        return Object.keys(SECTIONS).filter((k) => data.includes(k));
      } catch (e) { return ['training']; }
    },

    /** Öppnar användarens mejlprogram med en färdig förfrågan. */
    requestAccess(section, account) {
      const name = SECTIONS[section].name;
      const subject = encodeURIComponent(`Access request: ${name}`);
      const body = encodeURIComponent(`Hi!\n\nI'd like access to ${name}.\nMy account: ${account || ''}\n`);
      location.href = `mailto:${ACCESS_REQUEST_TO}?subject=${subject}&body=${body}`;
    },

    /** Återställningslänken landar i träningsappen, som har UI:t för nytt lösenord. */
    async resetPassword(email) {
      let res;
      try { res = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/training/' }); } catch (e) { fail(e); }
      if (res.error) fail(res.error);
    },
  };

  // ---------- 3. Partiklar (panelerna, inloggningen och sektionssidorna) ----------
  const PARTICLES = { desktop: 7, mobile: 5 };
  const mqMobile = matchMedia('(max-width: 760px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function seedParticles() {
    const n = mqMobile.matches ? PARTICLES.mobile : PARTICLES.desktop;
    document.querySelectorAll('.tc-fx').forEach((fx) => {
      fx.textContent = '';
      if (reduce.matches) return;
      const kind = fx.closest('[data-section]').dataset.section;
      for (let i = 0; i < n; i++) {
        const p = document.createElement('span');
        p.className = 'tc-p';
        const size = kind === 'training' ? 2 + (i % 3) : kind === 'diet' ? 3 + (i % 4) : kind === 'evosuite' ? 2 + (i % 2) : 5 + (i * 3) % 10;
        const base = kind === 'training' ? 8 : kind === 'diet' ? 13 : kind === 'evosuite' ? 15 : 11;   // sekunder att stiga
        p.style.setProperty('--x', `${8 + (84 / n) * i + ((i * 7) % 9)}%`);
        p.style.setProperty('--s', `${size}px`);
        p.style.setProperty('--d', `${base + (i % 5)}s`);
        p.style.setProperty('--dl', `-${(i * 1.7).toFixed(1)}s`);
        fx.appendChild(p);
      }
    });
  }
  mqMobile.addEventListener('change', seedParticles);
  reduce.addEventListener('change', seedParticles);

  // ---------- 4. Account-ikonen (3.104.0) ----------
  // Fast uppe till höger på alla hemsidans sidor (Niklas 2026-12-01): e-post, Android-appen
  // (bara Android-webbläsare), Sign out (den här webbläsaren) och Sign out everywhere (alla
  // enheter, även MK2-appen). Sitter i body ovanför Basketlys helskärmsiframe; Basketly lämnar
  // utrymme åt den. TC.account() öppnar menyn (kontrakt mot Basketly).
  const ANDROID_APK_URL = 'https://github.com/Oresonlig/Resistance/releases/latest/download/thechain.apk';
  const WARN_TEXT = 'Signs you out on every device, including The Chain app.';
  let acctEl = null;
  let acctObserver = null;

  // Helskärmsiframen (Basketly/EvoSuite) ritar sin egen lodräta scrollbar längst till höger; ikonen ska ligga
  // innanför den. Blob-iframen är same-origin → bredden är mätbar (0 på mobil/overlay-scrollbars).
  function fitAccount() {
    if (!acctEl) return;
    let sb = 0;
    try {
      const f = document.querySelector('#basketly-root iframe, #evosuite-root iframe');
      const d = f && f.contentDocument && f.contentDocument.documentElement;
      if (d) sb = Math.max(0, f.offsetWidth - d.clientWidth);
    } catch (e) { /* ej åtkomlig → 0 */ }
    acctEl.style.setProperty('--tc-sb', sb + 'px');
  }

  // ---------- 4b. Profil: visningsnamn + profilbild (3.105.0) ----------
  // Lagras på public.profiles (display_name + avatar), skrivs via RPC set_profile (MK1\SQL_PROFILE.sql).
  // avatar = null (initialen) | 'p0'..'p9' (förinställd sten) | data-URL (jpeg/webp, 128 px, max 30 000 tecken).
  // Cachas lokalt (tc-profile) så ikonen inte blinkar; cachen rensas vid utloggning (clearLocalCaches).
  const STONE_NAMES = ['Granite', 'Basalt', 'Obsidian', 'Marble', 'Sandstone', 'Slate', 'Amethyst', 'Jade', 'Lapis', 'Carnelian'];
  // Samma kantiga kristallform i alla; palett, rotation och en liten detalj gör varje sten egen.
  const stone = (c, rot, extra) => '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="' + c[0] + '"/>'
    + '<g transform="rotate(' + rot + ' 32 32)"><polygon points="32,5 57,24 47,53 17,53 7,24" fill="' + c[1] + '"/>'
    + '<polygon points="32,5 57,24 32,35" fill="' + c[2] + '"/><polygon points="32,5 7,24 32,35" fill="' + c[3] + '"/>'
    + '<polygon points="32,35 57,24 47,53" fill="#000" fill-opacity=".16"/><polygon points="32,35 47,53 17,53" fill="#000" fill-opacity=".3"/>'
    + '<polygon points="32,35 7,24 17,53" fill="#fff" fill-opacity=".1"/></g>' + (extra || '') + '</svg>';
  const glint = '<polygon points="21,14 28,9 26,20" fill="#fff" fill-opacity=".5"/>';
  const STONES = [
    stone(['#58534e', '#8a847c', '#a9a299', '#6f6962'], 0, '<g fill="#2b2825"><circle cx="22" cy="30" r="1.6"/><circle cx="38" cy="26" r="1.3"/><circle cx="31" cy="44" r="1.8"/><circle cx="44" cy="40" r="1.2"/></g>'),
    stone(['#1f2226', '#3a4048', '#505862', '#2c3138'], 20),
    stone(['#0a0a10', '#1b1b2a', '#2f2f4d', '#14141f'], 8, glint),
    stone(['#cfcbc4', '#f0ede7', '#ffffff', '#dedad2'], -10, '<path d="M8 44C24 36 30 50 44 38S56 30 62 26" stroke="#7d7a76" stroke-width="1.4" fill="none" opacity=".7"/>'),
    stone(['#a9743f', '#d29a5c', '#e6b97f', '#bd8447'], 0, '<path d="M0 24H64M0 38H64M0 50H64" stroke="#7a4f27" stroke-width="1.2" opacity=".35"/>'),
    stone(['#2c3a46', '#4d6073', '#667e93', '#3a4c5b'], 35, '<path d="M0 20H64M0 32H64M0 46H64" stroke="#9fb4c6" stroke-width="1" opacity=".25"/>'),
    stone(['#2d1747', '#7a45b3', '#a875d9', '#5b2f8c'], 0, glint),
    stone(['#0f3a2c', '#2f8f6a', '#58b98d', '#1f6b4d'], -20),
    stone(['#0b1e55', '#1f4bb0', '#3f73d6', '#163a8a'], 12, '<g fill="#e2b75a"><circle cx="24" cy="30" r="1.3"/><circle cx="40" cy="22" r="1"/><circle cx="35" cy="44" r="1.5"/></g>'),
    stone(['#5a1a08', '#c4531f', '#e8803a', '#9a3a14'], -6),
  ];
  const DATA_URL = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  const PROFILE_KEY = 'tc-profile';
  let profile = { name: '', avatar: null };
  let acctEmail = '';

  function paintAvatar(host, p, email) {
    host.textContent = '';
    const a = p && p.avatar;
    if (a && /^p[0-9]$/.test(a)) { host.innerHTML = STONES[+a[1]]; return; }   // egna konstanter ovan, aldrig användardata
    if (a && DATA_URL.test(a) && a.length <= 30000) {
      const img = document.createElement('img');
      img.alt = ''; img.src = a;
      host.append(img);
      return;
    }
    host.textContent = ((p && p.name) || email || '?').charAt(0).toUpperCase();
  }
  const readProfileCache = (email) => {
    try { const p = JSON.parse(localStorage.getItem(PROFILE_KEY)); return p && p.email === email ? p : null; } catch (e) { return null; }
  };
  const writeProfileCache = (p) => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(Object.assign({ email: acctEmail }, p))); } catch (e) { /* full/privat läge */ } };
  async function fetchProfile() {
    try {
      const { data: s } = await sb.auth.getSession();
      const uid = s && s.session && s.session.user.id;
      if (!uid) return null;
      const { data, error } = await sb.from('profiles').select('display_name,avatar').eq('id', uid).maybeSingle();
      if (error || !data) return null;      // t.ex. avatar-kolumnen saknas (SQL ej körd) → initialen
      return { name: data.display_name || '', avatar: data.avatar || null };
    } catch (e) { return null; }
  }
  function paintAccount() {
    if (!acctEl) return;
    paintAvatar(acctEl.querySelector('.tc-acct-btn .tc-avatar'), profile, acctEmail);
    const who = acctEl.querySelector('.tc-acct-who');
    who.textContent = '';
    if (profile.name && profile.name !== acctEmail) {
      const n = document.createElement('strong');
      n.textContent = profile.name;
      who.append(n, document.createElement('br'));
    }
    who.append(document.createTextNode(acctEmail));
  }

  // Bild → kvadrat 128 px (webp, annars jpeg). FileReader (data:) i stället för blob: — sidornas CSP tillåter data: men inte blob: i img-src.
  function resizeToAvatar(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Choose an image file.'));
      if (file.size > 12 * 1024 * 1024) return reject(new Error('That image is too large.'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error("Couldn't read that image."));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Couldn't read that image."));
        img.onload = () => {
          const S = 128, c = document.createElement('canvas');
          c.width = c.height = S;
          const m = Math.min(img.naturalWidth, img.naturalHeight);
          c.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, S, S);
          let out = c.toDataURL('image/webp', 0.82);
          if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.82);   // Safari kan inte webp
          if (out.length > 30000) return reject(new Error("Couldn't shrink that image enough."));
          resolve(out);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function openProfile() {
    if (!acctEl || document.getElementById('tc-prof')) return;
    account(false);
    const draft = { name: profile.name || '', avatar: profile.avatar || null };
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    const btn = (label, cls) => { const b = mk('button', cls, label); b.type = 'button'; return b; };

    const overlay = mk('div', 'tc-prof'); overlay.id = 'tc-prof';
    const card = mk('div', 'tc-prof-card');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', 'Profile');
    const preview = mk('span', 'tc-avatar tc-prof-preview');
    const nameLabel = mk('label', 'tc-prof-label', 'Display name'); nameLabel.htmlFor = 'tc-prof-name';
    const name = mk('input', 'tc-prof-input'); name.id = 'tc-prof-name'; name.type = 'text'; name.maxLength = 40; name.value = draft.name; name.autocomplete = 'nickname';
    const grid = mk('div', 'tc-prof-grid');
    const stones = STONE_NAMES.map((n, i) => {
      const b = btn('', 'tc-prof-stone'); b.innerHTML = STONES[i]; b.setAttribute('aria-label', n); b.title = n;
      b.onclick = () => { draft.avatar = 'p' + i; repaint(); };
      grid.append(b); return b;
    });
    const file = mk('input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
    const upload = btn('Upload photo', 'tc-prof-btn'), remove = btn('Remove picture', 'tc-prof-btn');
    const msg = mk('p', 'tc-prof-msg'); msg.setAttribute('role', 'status');
    const cancel = btn('Cancel', 'tc-prof-btn'), save = btn('Save', 'tc-prof-save');
    const row1 = mk('div', 'tc-prof-row'); row1.append(upload, remove);
    const row2 = mk('div', 'tc-prof-row'); row2.append(cancel, save);
    card.append(mk('h2', 'tc-prof-title', 'Profile'), preview, nameLabel, name, mk('p', 'tc-prof-label', 'Picture'), grid, row1, file, msg, row2);
    overlay.append(card);

    function repaint() {
      paintAvatar(preview, { name: name.value || draft.name, avatar: draft.avatar }, acctEmail);
      stones.forEach((b, i) => b.setAttribute('aria-pressed', String(draft.avatar === 'p' + i)));
    }
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); acctEl && acctEl.querySelector('.tc-acct-btn').focus(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
    name.addEventListener('input', repaint);
    upload.onclick = () => file.click();
    remove.onclick = () => { draft.avatar = null; repaint(); };
    file.onchange = async () => {
      if (!file.files[0]) return;
      msg.textContent = '';
      try { draft.avatar = await resizeToAvatar(file.files[0]); repaint(); }
      catch (err) { msg.textContent = err.message; }
      file.value = '';
    };
    cancel.onclick = close;
    save.onclick = async () => {
      const newName = name.value.trim();
      save.disabled = true; msg.textContent = 'Saving…';
      try {
        const { error } = await sb.rpc('set_profile', { p_name: newName, p_avatar: draft.avatar, p_set_avatar: true });
        if (error) throw error;
      } catch (err) {
        save.disabled = false;
        msg.textContent = "Couldn't save. Check your connection and try again.";
        return;
      }
      profile = { name: newName || profile.name, avatar: draft.avatar };
      writeProfileCache(profile);
      paintAccount();
      window.dispatchEvent(new CustomEvent('tc:profile', { detail: profile }));
      close();
    };
    repaint();
    document.body.append(overlay);
    name.focus();
  }

  function account(open) {
    if (!acctEl) return;
    const btn = acctEl.querySelector('.tc-acct-btn'), menu = acctEl.querySelector('.tc-acct-menu');
    const show = open !== false && menu.hidden;
    menu.hidden = !show;
    btn.setAttribute('aria-expanded', String(show));
    if (!show) acctEl.querySelector('.tc-acct-confirm').hidden = true;
    else acctEl.querySelector('.tc-acct-item').focus();
  }

  // Kontrakt mot Basketly: TC.accountSettings({ lang:'sv'|'en', theme:'light'|'dark', onChange(key, value) })
  // visar två rader i kontomenyn (klick växlar och anropar onChange). Nytt anrop uppdaterar värdena,
  // accountSettings(null) tar bort raderna. Inget anrop = inga rader.
  let acctSettings = null;
  function renderSettings() {
    if (!acctEl) return;
    const box = acctEl.querySelector('.tc-acct-settings');
    if (!box) return;
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.acct : '';
    box.replaceChildren();
    const s = acctSettings;
    if (!s) return;
    const rows = [['lang', 'Language', { sv: 'SV', en: 'EN' }], ['theme', 'Theme', { light: 'Light', dark: 'Dark' }]];
    rows.forEach(([key, label, names]) => {
      if (!Object.prototype.hasOwnProperty.call(names, s[key])) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tc-acct-item'; b.setAttribute('role', 'menuitem'); b.dataset.acct = 'set-' + key;
      const v = document.createElement('span');
      v.className = 'tc-acct-val'; v.textContent = names[s[key]];
      b.append(label, v);
      box.append(b);
    });
    if (focused && focused.startsWith('set-')) { const f = box.querySelector('[data-acct="' + focused + '"]'); if (f) f.focus(); }
  }
  function accountSettings(cfg) {
    acctSettings = cfg && typeof cfg === 'object' ? { lang: cfg.lang, theme: cfg.theme, onChange: cfg.onChange } : null;
    renderSettings();
  }

  // 3.109.0: "Cheat code" — dolda testfunktioner. Koden kontrolleras ENBART på servern (cheat_unlock,
  // hash i databasen; repot är publikt). Kontrakt mot Basketly: TC.cheat() → boolean, händelsen 'tc:cheat'
  // ({ detail: { on } }) vid ändring, och public.has_cheat() i databasen för spärrar.
  let cheatOn = false;
  const CHEAT_MSG = { wrong: 'Wrong code.', wait: 'Too many attempts. Try again later.', full: 'All test spots are taken.' };
  function paintCheat() {
    if (!acctEl) return;
    const row = acctEl.querySelector('[data-acct="cheat"]');
    if (!row) return;
    const v = document.createElement('span');
    v.className = 'tc-acct-val'; v.textContent = cheatOn ? 'On' : 'Off';
    row.replaceChildren('Cheat code', v);
  }
  function setCheat(on) {
    const changed = on !== cheatOn;
    cheatOn = on;
    paintCheat();
    if (changed) window.dispatchEvent(new CustomEvent('tc:cheat', { detail: { on } }));
  }

  function mountAccount(email) {
    if (acctEl) acctEl.remove();
    const el = document.createElement('div');
    el.className = 'tc-account';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'tc-acct-btn';
    btn.setAttribute('aria-label', 'Account'); btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    const av = document.createElement('span');
    av.className = 'tc-avatar'; av.setAttribute('aria-hidden', 'true');
    btn.append(av);

    const menu = document.createElement('div');
    menu.className = 'tc-acct-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
    const who = document.createElement('p');
    who.className = 'tc-acct-who';
    menu.append(who);
    const item = (tag, label, attrs) => {
      const n = document.createElement(tag);
      n.className = 'tc-acct-item'; n.setAttribute('role', 'menuitem'); n.textContent = label;
      if (tag === 'button') n.type = 'button';
      Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
      return n;
    };
    if (/Android/i.test(navigator.userAgent) && !/TheChainShell\//.test(navigator.userAgent)) {
      menu.append(item('a', 'Get the Training app (Android)', { href: ANDROID_APK_URL }));
    }
    const settingsBox = document.createElement('div');
    settingsBox.className = 'tc-acct-settings';
    const cheatForm = document.createElement('form');
    cheatForm.className = 'tc-acct-cheat'; cheatForm.hidden = true;
    const code = document.createElement('input');
    code.type = 'password'; code.autocomplete = 'off'; code.setAttribute('aria-label', 'Cheat code'); code.required = true;
    const go = document.createElement('button');
    go.type = 'submit'; go.textContent = 'Unlock';
    const cheatNote = document.createElement('p');
    cheatNote.setAttribute('role', 'status');
    cheatForm.append(code, go, cheatNote);
    cheatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      go.disabled = true; cheatNote.textContent = '';
      try {
        const { data, error } = await sb.rpc('cheat_unlock', { p_code: code.value });
        if (error) throw error;
        if (data === 'ok') { code.value = ''; cheatForm.hidden = true; setCheat(true); }
        else cheatNote.textContent = CHEAT_MSG[data] || 'Not available.';
      } catch (err) { console.warn('[account] cheat_unlock:', err); cheatNote.textContent = 'Not available right now.'; }
      go.disabled = false;
    });
    // 3.108.0: feedback = mejl till samma officiella adress; ämnet säger vilken sida.
    const page = { diet: 'Diet', evosuite: 'Games', misc: 'Misc' }[location.pathname.split('/')[1]] || 'Website';
    menu.append(item('button', 'Profile', { 'data-acct': 'profile' }), settingsBox,
      // 3.113.0: "Tour" bara på /diet/. Kontrakt mot Basketly: händelsen 'tc:diet-tour' på window.
      ...(page === 'Diet' ? [item('button', 'Tour', { 'data-acct': 'tour' })] : []),
      item('a', 'Send feedback', { href: `mailto:${ACCESS_REQUEST_TO}?subject=${encodeURIComponent('Feedback: ' + page)}` }),
      item('button', 'Cheat code', { 'data-acct': 'cheat' }), cheatForm,
      item('button', 'Sign out', { 'data-acct': 'out' }), item('button', 'Sign out everywhere', { 'data-acct': 'ask' }));
    const confirm = document.createElement('div');
    confirm.className = 'tc-acct-confirm'; confirm.hidden = true;
    const warn = document.createElement('p');
    warn.textContent = WARN_TEXT;
    const yes = document.createElement('button');
    yes.type = 'button'; yes.className = 'tc-acct-danger'; yes.dataset.acct = 'all'; yes.textContent = 'Sign out everywhere';
    const no = item('button', 'Cancel', { 'data-acct': 'cancel' });
    confirm.append(warn, yes, no);
    menu.append(confirm);
    el.append(btn, menu);

    el.addEventListener('click', async (e) => {
      if (e.target.closest('.tc-acct-btn')) return account();
      const a = e.target.closest('[data-acct]');
      if (!a) return;
      const act = a.dataset.acct;
      if (act === 'profile') openProfile();
      else if (act === 'tour') { account(false); window.dispatchEvent(new Event('tc:diet-tour')); }
      else if (act === 'ask') { warn.textContent = WARN_TEXT; confirm.hidden = false; yes.focus(); }
      else if (act === 'cancel') { confirm.hidden = true; }
      else if (act === 'cheat') {
        if (!cheatOn) { cheatForm.hidden = !cheatForm.hidden; if (!cheatForm.hidden) code.focus(); return; }
        try { const { error } = await sb.rpc('cheat_lock'); if (!error) setCheat(false); }   // På → klick stänger av
        catch (err) { console.warn('[account] cheat_lock:', err); }
      }
      else if (act.startsWith('set-')) {
        const s = acctSettings;
        if (!s) return;
        const key = act.slice(4), order = key === 'lang' ? ['sv', 'en'] : ['light', 'dark'];
        const next = s[key] === order[0] ? order[1] : order[0];
        s[key] = next;
        renderSettings();
        try { if (s.onChange) s.onChange(key, next); } catch (err) { console.warn('[account] onChange:', err); }
      }
      else if (act === 'out' || act === 'all') {
        a.disabled = true;
        if (act === 'all') {
          try { await Promise.race([Auth.signOutEverywhere(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]); }
          catch (err) {
            a.disabled = false;
            warn.textContent = "Couldn't reach the server, so you're still signed in everywhere. Check your connection and try again.";
            return;
          }
        } else {
          try { await Promise.race([Auth.signOut(), new Promise((r) => setTimeout(r, 4000))]); }
          catch (err) { console.warn('[account] signOut:', err); }
        }
        location.href = '/';
      }
    });
    document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !el.contains(e.target)) account(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { account(false); btn.focus(); } });
    document.body.append(el);
    acctEl = el;
    renderSettings();
    // Helskärmsöverlägg (Basketly/EvoSuite) läggs i body EFTER ikonen och har samma z-index (max) → de täckte
    // ikonen (3.105.0). Håll ikonen sist i body: vid varje tillägg flyttas den ned igen.
    if (!acctObserver) {
      acctObserver = new MutationObserver(() => {
        const last = document.body.lastElementChild;
        if (acctEl && last !== acctEl && last.id !== 'tc-prof') document.body.append(acctEl);
        fitAccount();
      });
      acctObserver.observe(document.body, { childList: true });
      window.addEventListener('resize', fitAccount);
      setInterval(fitAccount, 1000);   // scrollbaren kommer/går när innehållet laddas eller byter vy
    }
    fitAccount();
    acctEmail = email;
    profile = readProfileCache(email) || { name: '', avatar: null };
    paintAccount();
    paintCheat();
    Promise.resolve(sb.rpc('has_cheat')).then(({ data }) => { if (acctEl === el) setCheat(data === true); }).catch(() => {});
    // färsk profil från servern (cachen visas under tiden)
    fetchProfile().then((p) => {
      if (!p || acctEl !== el) return;
      profile = p; writeProfileCache(p); paintAccount();
      window.dispatchEvent(new CustomEvent('tc:profile', { detail: p }));
    });
  }
  function unmountAccount() { if (acctEl) { acctEl.remove(); acctEl = null; } }

  window.TC = { sb, Auth, SECTIONS, seedParticles, mqMobile, account, mountAccount, unmountAccount, openProfile, accountSettings, cheat: () => cheatOn };
})();
