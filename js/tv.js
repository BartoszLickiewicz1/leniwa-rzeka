// The shared TV screen.
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
  const duckIcon = () => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'duck');
    s.setAttribute('aria-label', 'ducks');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#duck');
    s.append(use);
    return s;
  };

  const fateText = ({ seen, form }) => LR.t({ loop: 'fateLoop', dark: 'fateDark', duck: 'fateDuck' }[form] || { pool: 'fatePool', river: 'fateRiver', hell: 'fateHell', cosmic: 'fateCosmic' }[seen]);

  const river = new LR.Stage($('river'));
  const sound = new LR.Sound();
  const story = new LR.Story($('story'));
  const labels = new Map();
  const world = new LR.World(river, labels);
  let host = null;
  let connection = { state: 'connecting' };
  let lastStep = '';
  let lastVotes = 0;
  let lastLine = '';
  let depth = 0;

  const game = new LR.Game(() => host && update());
  const debug = new LR.DebugPanel($('debug'), game);
  world.onGive = (i) => sound.toll(i);
  world.onLand = () => sound.squeak();
  host = new LR.Host(game, showConnection);

  // ---------- name tags that follow the floats ----------

  function drawLabels() {
    for (const [id, node] of labels) if (!game.find(id)) { node.remove(); labels.delete(id); }
    for (const p of game.players) {
      let node = labels.get(p.id);
      if (!node) {
        node = el('div', 'label');
        labels.set(p.id, node);
        $('labels').append(node);
      }
      const delta = game.phase === 'resolve' ? game.result.deltas[p.id] : 0;
      node.className = 'label' + (node.classList.contains('far') ? ' far' : '') + (game.phase === 'event' && p.vote !== null ? ' voted' : '') + (p.connected ? '' : ' gone');
      node.style.setProperty('--c', p.color);
      node.replaceChildren(el('b', '', p.name));
      if (game.phase !== 'lobby') node.append(duckIcon(), el('span', '', String(p.ducks)));
      if (delta) node.append(el('em', delta > 0 ? 'up' : 'down', signed(delta)));
    }
  }

  // ---------- reactions, held up over the heads ----------

  const pictures = LR.config.reactions.map((name) => Object.assign(new Image(), { src: `reactions/${name}.jpg`, alt: '' })); // loaded ahead

  game.onReact = (id, n) => {
    const old = world.reactions.get(id);
    if (old) old.remove();
    const node = el('div', 'reaction');
    node.style.setProperty('--c', game.find(id).color);
    node.style.setProperty('--time', LR.config.reactionTime + 's');
    node.append(el('div'));
    node.firstChild.append(pictures[n].cloneNode());
    $('reactions').append(node);
    world.reactions.set(id, node);
    setTimeout(() => { node.remove(); if (world.reactions.get(id) === node) world.reactions.delete(id); }, LR.config.reactionTime * 1000);
  };

  // ---------- panels ----------

  function drawEvent() {
    const e = game.event;
    const resolved = game.phase === 'resolve';
    $('event').classList.toggle('resolved', resolved);
    $('ev-title').textContent = e.title;
    $('ev-text').textContent = resolved ? game.result.note : e.race ? `${e.text} ${LR.t('prize', game.prize)}.` : e.text;
    $('ev-options').replaceChildren(...e.options.map((o, i) => {
      const li = el('li', resolved ? (i === game.result.winner ? 'won' : 'lost') : '');
      li.append(el('b', '', 'ABCD'[i]), el('span', '', o.label));
      if (resolved) {
        const voters = el('i');
        game.players.filter((p) => p.vote === i).forEach((p) => {
          const theft = game.result.thefts.find((x) => x.thief === p.id);
          const victim = theft ? game.find(theft.victim) : game.players.find((x) => x.slot === p.target);
          const v = el('em', '', `${p.name}${victim ? ' → ' + victim.name : ''} ${signed(game.result.deltas[p.id])}`);
          v.style.setProperty('--c', p.color);
          voters.append(v);
        });
        li.append(voters);
      }
      return li;
    }));
  }

  function runTimer() {
    const bar = $('ev-timer');
    bar.style.transition = 'none';
    bar.style.transform = 'scaleX(1)';
    void bar.offsetWidth; // restart the transition
    bar.style.transition = `transform ${game.remainingMs()}ms linear`;
    bar.style.transform = 'scaleX(0)';
  }

  function drawVerdicts() {
    $('rule').textContent = LR.config.rules[game.rule].end[LR.lang];
    $('last-line').textContent = game.line;
    $('verdicts').replaceChildren(...game.verdicts.map((v) => {
      const row = el('li', v.fate);
      const name = el('strong', '', v.name);
      name.style.color = v.color;
      const ducks = el('span', 'count', String(v.ducks));
      ducks.append(duckIcon());
      row.append(name, ducks, el('span', 'fate', fateText(v)));
      return row;
    }));
  }

  function showConnection(c) {
    connection = c;
    $('join-ready').hidden = c.state !== 'ready';
    $('join-note').textContent = {
      local: LR.t('netLocal'),
      connecting: LR.t('netConnecting'),
      failed: LR.t('netFailed'),
      ready: '',
    }[c.state];
    if (c.state !== 'ready') return;
    $('room-code').textContent = c.code;
    $('room-url').textContent = c.url.replace(/^https?:\/\//, '');
    if (typeof qrcode === 'undefined') return;
    const qr = qrcode(0, 'M');
    qr.addData(c.url);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
  }

  // ---------- credits: from the menu, or after a game ----------

  function rollCredits(on) {
    $('credits').hidden = !on;
    if (!on) return;
    const { by, roles, end } = LR.t('credits');
    const list = el('dl');
    for (const role of roles) list.append(el('dt', '', role), el('dd', '', by));
    $('credits-list').replaceChildren(el('h2', '', LR.t('title')), list, el('p', '', end));
    $('credits-close').focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-credits]').forEach((b) => { b.onclick = () => rollCredits(true); });
  // Always back to the menu, whether they were opened there or followed a game.
  function closeCredits() { if (game.phase === 'end') game.toLobby(); else rollCredits(false); }
  $('credits-close').onclick = closeCredits;
  $('credits-roll').onanimationend = (e) => { if (e.target === $('credits-roll')) closeCredits(); };

  // ---------- main update ----------

  function onEnter(phase) {
    rollCredits(false);
    const progress = Math.min(1, game.round / (game.deck ? game.deck.length : 1));
    river.targetSpeed = { lobby: 0.5, arrive: 0.8, event: 0.2, outcome: 0.2, resolve: 0.3, tally: 1.2, offering: 0.4, slide: 5, corner: 4, fate: 0.8, end: 0.4 }[phase] || 1.5;
    const { seen, form } = game.turn || {};
    document.body.dataset.form = game.turn ? form : '';
    if (phase === 'fate' && seen === 'hell') river.targetSpeed = 1.5; // this one is not drifting, it is being drawn in
    if (phase === 'fate' && ['charge', 'dark', 'duck'].includes(form)) river.targetSpeed = { charge: 0.6, dark: 0.3, duck: 0.1 }[form];
    sound.restore();
    river.targetDread = phase === 'lobby' ? 0.12 : ['tally', 'offering', 'slide', 'corner', 'fate', 'end'].includes(phase) ? 0.8 : 0.2 + progress * 0.75;
    sound.setDread(river.targetDread);
    world.only = game.turn ? game.turn.id : null;
    $('subtitle').textContent = game.line;
    river.covered = phase === 'story';
    if (phase === 'story') {
      const { scene, step } = LR.storyPages[game.page];
      story.show(scene, step, game.players.map((p) => p.color), game.head);
      sound.say(scene === 'title' ? '' : game.head ? `${game.head}. ${game.line}` : game.line);
      if (scene === 'chant') sound.toll(step * 3);
      if ((scene === 'bend' && step) || scene === 'title') sound.boom();
      if (scene === 'wave') sound.wave(0.5);
      if (scene === 'ducks') sound.squeak();
    } else {
      if (story.running) { story.hide(); river.glitch = 1; }
      if (game.line !== lastLine) sound.say(game.line); // a line may span several phases
    }
    lastLine = game.line;
    sound.mood = { arrive: 'tense', event: 'tense', outcome: 'silent', tally: 'finale', offering: 'finale', slide: 'silent', corner: 'silent', fate: 'silent' }[phase] || 'calm';

    if (phase === 'arrive') { world.show(game.event.anim, game.prize); sound.hush(); if (game.event.anim === 'bubbles') sound.bubble(9); if (game.event.anim === 'tiles') sound.scrape(); if (game.event.anim === 'showers') sound.shower(12); if (game.event.anim === 'telephone') sound.ring(); }
    if (phase === 'event') { if (game.event.race) sound.squeak(); else sound.chime(); runTimer(); }
    if (phase === 'outcome') {
      const { show, heroes, winner } = game.result;
      world.outcome(show, heroes);
      $('choice').textContent = heroes.length ? heroes.map((id) => game.find(id).name).join(', ') : game.event.race || winner === null ? '' : game.event.options[winner].label;
      sound.hush();
      if (game.result.wave) { world.surge(LR.config.waveDelay); sound.wave(LR.config.waveDelay - 0.6); }
    }
    if (phase === 'resolve') {
      world.passDucks(game.result.moves);
      world.bringDucks(game.result.gifts);
      if (game.result.gifts.length) sound.bubble(1.1);
    }
    if (phase === 'drift' || phase === 'tally') world.leave();
    if (phase === 'lobby') world.clear();
    world.close = phase === 'outcome';
    if (phase === 'offering') { river.clearCorner(); $('soul').textContent = game.turn.name; world.offer(game.turn.ducks); }
    if (phase === 'slide') { river.clearCorner(); world.endOffer(); $('soul').textContent = game.turn.name; world.enterPipe(); sound.pipe(LR.config.slideTime); }
    const turnCorner = () => { river.setCorner(seen, form === 'dark'); world.setFinale(form); };
    if (phase === 'corner') { if (game.turn.test) { world.clear(); world.endOffer(); } turnCorner(); } // built only now, so nothing can be glimpsed too early
    if (phase === 'fate') {
      const torn = form === 'fake' && seen === game.turn.fate;
      if (torn && river.ending === 'pool') world.tear(); // back into the water, without moving an inch
      else {
        if (game.turn.slid) { turnCorner(); world.leavePipe(); } // out of the dark, straight into it
        river.passCorner();
        world.release();
        world.reachFinale();
      }
      $('fate-name').textContent = game.turn.name;
      $('fate-text').textContent = fateText(game.turn);
      $('fate').dataset.kind = seen;
      sound.fate(seen, form);
      if (form === 'charge') { const { turn } = game; setTimeout(() => { if (game.turn === turn && game.phase === 'fate') sound.cut(); }, LR.config.chargeCut * 1000); }
    }
    if (phase === 'drift' && river.ending !== 'none') { river.clearCorner(); world.endOffer(); } // an ending was only being tried out
    if (!['corner', 'fate'].includes(phase)) world.setFinale(null);
    if (phase === 'end') { river.clearCorner(); world.endOffer(); world.leavePipe(); drawVerdicts(); rollCredits(true); }
    if (phase === 'lobby') { river.clearCorner(); world.endOffer(); world.leavePipe(); }
  }

  function update() {
    const phase = game.phase;
    const step = `${phase}:${game.round}:${game.verdicts.length}:${game.page}:${game.turn ? game.turn.seen + game.turn.form : ''}`;
    const entered = step !== lastStep;
    lastStep = step;

    document.body.dataset.phase = phase;
    world.players = game.players.filter((p) => !game.slid.has(p.id) || (game.turn && game.turn.id === p.id)); // the slide gives no one back before their turn
    world.crowd = game.players;
    drawLabels();
    if (phase === 'event' || phase === 'resolve') drawEvent();
    $('start').disabled = !game.players.length || !LR.events.length;
    $('add-bot').disabled = $('add-phone').disabled = phase !== 'lobby' || game.players.length >= LR.config.maxPlayers;
    $('lobby-count').textContent = LR.t('floats', game.players.length, LR.config.maxPlayers);
    $('hud-round').textContent = game.waiting ? LR.t('standby') : `${String(game.round).padStart(2, '0')} / ${game.deck.length}`;

    const votes = game.players.filter((p) => p.vote !== null).length;
    if (phase === 'event' && votes > lastVotes) sound.voted();
    lastVotes = phase === 'event' ? votes : 0;

    debug.draw();
    if (entered) onEnter(phase);
    host.broadcast();
  }

  // ---------- simulated phones ----------

  let simCount = 0;
  function addPhone() {
    const n = ++simCount;
    const box = el('div', 'sim');
    const frame = el('iframe');
    frame.title = 'Simulated phone ' + n;
    frame.src = `phone.html?sim=${n}&lang=${LR.lang}`;
    const close = el('button', 'sim-close', '×');
    close.title = 'Remove this phone';
    box.append(frame, close);
    $('sims').append(box);
    const remove = host.addSimulator(frame);
    close.onclick = () => { remove(); box.remove(); document.body.classList.toggle('has-sims', !!$('sims').children.length); };
    document.body.classList.add('has-sims');
  }

  // ---------- controls ----------

  function toggleMute() { sound.toggle(); $('mute').textContent = LR.t('sound', !sound.muted); }

  function applyLang() {
    document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = LR.t(n.dataset.t); });
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === LR.lang)));
    $('mute').textContent = LR.t('sound', !sound.muted);
    showConnection(connection);
  }

  // Lobby only: a running game keeps the language it started in.
  function chooseLang(lang) {
    LR.setLang(lang);
    try { localStorage.setItem('lazyriver.lang', lang); } catch { /* private mode */ }
    host.setLang();
    host.sims.forEach((link) => link.send({ t: 'lang', lang }));
    applyLang();
    update();
  }

  document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => chooseLang(b.dataset.lang); });
  $('ev-errors').replaceChildren(...LR.eventErrors.slice(0, 5).map((e) => el('li', '', 'eventy.txt: ' + e)));

  $('add-bot').onclick = () => game.addBot();
  $('add-phone').onclick = addPhone;
  $('start').onclick = () => { game.start(); };
  $('play-story').onclick = () => game.playStory();
  $('leave-story').onclick = () => game.leaveStory();

  $('skip').onclick = () => game.skip();
  $('mute').onclick = toggleMute;
  $('debug-toggle').onclick = () => debug.toggle();
  // Browsers allow sound only after the first click anywhere.
  const wake = () => { sound.start(); sound.startMusic(); };
  document.addEventListener('pointerdown', wake, { once: true });
  document.addEventListener('keydown', wake, { once: true });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    const rolling = !$('credits').hidden;
    if (e.key === ' ') { e.preventDefault(); if (rolling) closeCredits(); else game.skip(); }
    if (e.key === 'Escape') { if (rolling) closeCredits(); else game.leaveStory(); }
    if (e.key === 'd' || e.key === 'D') debug.toggle();
    if (e.key === 'm' || e.key === 'M') toggleMute();
  });

  setInterval(() => {
    depth += river.speed * 0.4;
    $('hud-depth').textContent = `${LR.t('drift')} ${String(Math.floor(depth)).padStart(5, '0')} M`;
  }, 250);

  applyLang();
  host.open();
  update();
  LR.debug = { game, river, host, world, sound }; // handy in the console while prototyping
})();
