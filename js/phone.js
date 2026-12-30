// The phone: a dumb remote. It renders whatever view the TV sends.
(() => {
  const params = new URLSearchParams(location.search);
  const sim = params.get('sim');
  const screen = document.getElementById('screen');
  const status = document.getElementById('status');
  const SIM_NAMES = ['Marta', 'Ola', 'Kuba', 'Zosia', 'Michał', 'Ania', 'Tomek', 'Kasia'];

  const store = {
    get(k) { try { return localStorage.getItem('lazyriver.' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('lazyriver.' + k, v); } catch { /* private mode */ } },
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const id = sim ? 'sim-' + newId() : store.get('id') || newId();
  if (!sim) store.set('id', id);

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const show = (...nodes) => screen.replaceChildren(...nodes);
  const ducks = (n) => LR.t('ducks', n);

  let client = null;
  let shown = '';

  function joinForm(error) {
    shown = 'join';
    document.getElementById('react').hidden = true;
    document.body.dataset.mood = 'join';
    const form = el('form');
    const name = el('input');
    name.maxLength = 12;
    name.placeholder = LR.t('yourName');
    name.setAttribute('aria-label', LR.t('yourName'));
    name.value = sim ? SIM_NAMES[(sim - 1) % SIM_NAMES.length] : store.get('name') || '';
    const code = el('input', 'code');
    code.maxLength = 4;
    code.placeholder = LR.t('code');
    code.setAttribute('aria-label', LR.t('roomCode'));
    code.autocapitalize = 'characters';
    code.value = (params.get('room') || '').toUpperCase();
    const go = el('button', 'primary', LR.t('enter'));
    form.append(el('h1', '', LR.t('title')));
    if (error) form.append(el('p', 'error', error));
    form.append(name);
    if (!sim) form.append(code);
    form.append(go);
    form.onsubmit = (e) => {
      e.preventDefault();
      const room = code.value.trim().toUpperCase();
      if (!name.value.trim()) return name.focus();
      if (!sim && room.length !== 4) return code.focus();
      store.set('name', name.value.trim());
      go.disabled = true;
      if (!client || client.room !== room) {
        client = new LR.Client({ room, sim, onMessage, onStatus: (s) => { status.textContent = s; go.disabled = false; } });
      }
      client.connect({ t: 'hello', id, name: name.value.trim() });
    };
    show(form);
  }

  function onMessage(m) {
    if (!m) return;
    if (m.t === 'lang') { LR.setLang(m.lang); if (shown === 'join') joinForm(); return; }
    if (m.t === 'error') return joinForm(m.msg);
    if (m.t === 'state') render(m.view);
  }

  // ---------- reactions ----------

  const tray = document.getElementById('react-menu');
  const grid = document.getElementById('react-grid');
  const opener = document.getElementById('react-open');
  let ready = 0; // when another may be shown
  let waking;
  let lastPhase = '';

  function openTray(on) {
    if (on && !grid.children.length) {
      grid.append(...LR.config.reactions.map((name, n) => {
        const b = el('button');
        const img = el('img');
        img.src = `reactions/${name}.jpg`;
        img.alt = LR.t('reaction', n + 1);
        b.append(img);
        b.onclick = () => { client.send({ t: 'react', n }); rest(LR.config.reactionRest * 1000); openTray(false); };
        return b;
      }));
    }
    tray.hidden = !on;
    opener.setAttribute('aria-expanded', String(on));
  }

  function rest(ms) {
    if (Math.abs(Date.now() + ms - ready) < 400 || (!ms && Date.now() >= ready)) return; // known already
    ready = Date.now() + ms;
    clearTimeout(waking);
    const bar = opener.querySelector('i');
    bar.style.transition = 'none';
    bar.style.transform = `scaleX(${ms / (LR.config.reactionRest * 1000)})`;
    void bar.offsetWidth;
    bar.style.transition = `transform ${ms}ms linear`;
    bar.style.transform = 'scaleX(0)';
    opener.disabled = ms > 0;
    waking = setTimeout(() => { opener.disabled = false; }, ms);
  }

  function reactions(v) {
    document.getElementById('react').hidden = !v.react;
    opener.querySelector('span').textContent = LR.t('react');
    document.getElementById('react-close').textContent = LR.t('back');
    if (!v.react || (v.phase === 'event' && lastPhase !== 'event')) openTray(false); // never in the way of a vote
    lastPhase = v.phase;
    rest(v.rest);
  }

  opener.onclick = () => openTray(tray.hidden);
  document.getElementById('react-close').onclick = () => openTray(false);
  document.body.classList.toggle('sim', !!sim);

  function message(big, small, mood = 'calm') {
    document.body.dataset.mood = mood;
    show(el('h1', big.length > 26 ? 'long' : '', big), el('p', '', small));
  }

  function render(v) {
    if (v.lang !== LR.lang) LR.setLang(v.lang);
    document.body.style.setProperty('--me', v.you.color);
    document.getElementById('me').textContent = v.you.name;
    reactions(v);
    document.getElementById('ducks').textContent = ['lobby', 'story'].includes(v.phase) ? '' : ducks(v.you.ducks);
    const key = [v.lang, v.phase, v.round, v.you.vote, v.fate, v.form, v.turn && v.turn.name, v.phase === 'lobby' ? v.players : 0].join();
    if (key === shown) return;
    const fresh = !shown.startsWith([v.lang, 'event', v.round, ''].join());
    shown = key;
    const buzz = (pattern) => { if (!sim && navigator.vibrate) navigator.vibrate(pattern); };

    if (v.fate) {
      buzz(400);
      const other = LR.t('forms')[v.form];
      if (other) return message(...other, v.fate === 'hell' ? 'hell' : v.form === 'dark' ? 'pitch' : 'dark');
      return {
        pool: () => message(...LR.t('pool'), 'pool'),
        river: () => message(...LR.t('river'), 'dark'),
        hell: () => message(...LR.t('hell'), 'hell'),
        cosmic: () => message(...LR.t('cosmic'), 'cosmic'),
      }[v.fate]();
    }
    if (v.slid && v.phase !== 'resolve') {
      if (v.turn && v.turn.you) buzz([400, 200, 400]);
      return message(...LR.t('slidDark'), 'pitch');
    }
    if (v.hint) {
      if (fresh && v.phase === 'event') buzz(v.hint.phrase ? [80, 60, 80] : 60);
      return v.hint.phrase ? message(v.hint.phrase, LR.t('hintAbout')[v.hint.about], 'event') : message(...LR.t('hintOther'), 'dark');
    }
    switch (v.phase) {
      case 'lobby': return message(...LR.t('lobby'));
      case 'story': return message(...LR.t('story'));
      case 'intro': return message(...LR.t('intro'));
      case 'drift': return message(...LR.t('drifting'));
      case 'arrive': return message(...LR.t(v.race ? 'arriveRace' : 'arrive'), 'dark');
      case 'outcome': return message(...LR.t('outcome'), 'dark');
      case 'event':
        if (v.you.vote !== null && v.event.race) return message(LR.t('raceWon'), LR.t('raceWait'), 'gain');
        if (v.you.vote !== null) return message(LR.t('done'), v.event.options[v.you.vote]);
        if (fresh) buzz([80, 60, 80]);
        return renderEvent(v);
      case 'resolve': {
        const d = v.result.delta;
        const small = v.result.note || (v.you.vote === null ? LR.t('hesitated') : LR.t('othersChose', v.result.label));
        if (d > 0) return message('+' + ducks(d), small, 'gain');
        if (d < 0) return message('−' + ducks(-d), small, 'hell');
        return message(LR.t('nothing'), small);
      }
      case 'offering':
      case 'corner':
      case 'fate':
        if (v.turn.you) { buzz([200, 100, 200]); return message(LR.t('yourTurn'), LR.t('carry', ducks(v.you.ducks)), 'event'); }
        return message(v.turn.name, LR.t('otherTurn'), 'dark');
      default: return message(LR.t('cornerNear'), LR.t('carry', ducks(v.you.ducks)), 'dark');
    }
  }

  function renderEvent(v) {
    document.body.dataset.mood = 'event';
    const bar = el('div', 'timer');
    const fill = el('div');
    bar.append(fill);
    const title = el('h2', '', v.event.title);
    const list = el('div', 'options');
    const send = (b, choice, target) => {
      list.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      b.classList.add('picked');
      client.send({ t: 'vote', round: v.round, choice, target });
    };
    const chooseOption = () => {
      title.textContent = v.event.race ? LR.t('prize', v.event.prize) : v.event.title;
      list.classList.remove('many');
      list.replaceChildren(...v.event.options.map((label, i) => {
        const b = el('button', v.event.race ? 'option race' : 'option');
        if (!v.event.race) b.append(el('b', '', 'ABCD'[i]));
        b.append(el('span', '', label));
        const targets = v.event.aims[i] && v.event.targets;
        b.onclick = () => (targets && targets.length ? choosePerson(i) : send(b, i));
        return b;
      }));
    };
    // Stealing takes a second tap: from whom? Where the whole point is a person (pick),
    // the list comes first, with the other options underneath.
    const choosePerson = (choice) => {
      title.textContent = v.event.pick ? v.event.options[choice] : LR.t('victim');
      list.classList.toggle('many', v.event.targets.length > 4);
      const rest = v.event.pick
        ? v.event.options.flatMap((label, i) => (i === choice ? [] : [Object.assign(el('button', 'option rest', label), { onclick: (e) => send(e.currentTarget, i) })]))
        : [Object.assign(el('button', 'option back', LR.t('back')), { onclick: chooseOption })];
      list.replaceChildren(...v.event.targets.map((p) => {
        const b = el('button', 'option victim');
        b.style.setProperty('--c', p.color);
        b.append(el('span', '', p.name), el('b', '', v.event.targets.length > 4 ? String(p.ducks) : ducks(p.ducks)));
        b.onclick = () => send(b, choice, p.slot);
        return b;
      }), ...rest);
    };
    if (v.event.pick && v.event.targets.length) choosePerson(v.event.aims.indexOf(true));
    else chooseOption();
    show(bar, title, list);
    fill.style.transform = `scaleX(${v.ms / v.total})`;
    void fill.offsetWidth;
    fill.style.transition = `transform ${v.ms}ms linear`;
    fill.style.transform = 'scaleX(0)';
  }

  joinForm();
})();
