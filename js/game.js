// Game rules and phase machine. Runs only on the TV; knows nothing about DOM or network.
//
// lobby (-> story -> lobby, whenever someone asks for it) -> intro -> drift -> [arrive -> event -> outcome -> resolve -> drift] x rounds
//       -> tally -> [offering -> corner -> fate] per player -> [slide -> fate] for whoever was thrown in -> end
//
// Four kinds of encounter: decisions (steal, dive, throw someone in), races (fewer ducks than hands),
// tests (a hidden local rule says which option is safe; the wrong one angers the river, and its wave
// takes a duck from all) and hints (one phone shows a phrase). Every test has its hint, some time
// before it; the other hints speak of the one secret rule that decides how ducks turn into a way out.
window.LR = window.LR || {};

LR.shuffle = (list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

LR.Game = class {
  constructor(onChange) {
    this.onChange = onChange;
    this.onReact = () => {}; // (player id, number of the picture)
    this.players = [];
    this.timers = [];
    this.heard = new Set(); // what the narrator has already said, over several games
    this.toLobby();
  }

  // Before the game: in the menu, or watching the story, which is played from there.
  get waiting() { return ['lobby', 'story'].includes(this.phase); }

  // ---------- players ----------

  find(id) { return this.players.find((p) => p.id === id); }

  join(id, name, bot = false) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || LR.t('nameless');
    const known = this.find(id);
    if (known) {
      known.connected = true;
      if (this.waiting) known.name = name;
      this.onChange();
      return { ok: true };
    }
    if (!this.waiting) return { ok: false, error: LR.t('alreadyIn') };
    if (this.players.length >= LR.config.maxPlayers) return { ok: false, error: LR.t('full') };
    const slot = LR.config.colors.findIndex((c) => !this.players.some((p) => p.color === c));
    this.players.push({ id, name, bot, slot, color: LR.config.colors[slot], connected: true, vote: null, ducks: 0 });
    this.onChange();
    return { ok: true };
  }

  addBot() {
    const name = LR.config.botNames.find((n) => !this.players.some((p) => p.name === n));
    this.join('bot-' + Math.random().toString(36).slice(2), name, true);
  }

  disconnect(id) {
    const p = this.find(id);
    if (!p) return;
    if (this.waiting) this.players = this.players.filter((x) => x !== p);
    else p.connected = false; // seat is kept, they can come back
    this.onChange();
    this.checkAllVoted();
  }

  // ---------- reactions ----------

  // Only for those whose head can be seen on the TV just now.
  canReact(id) {
    if (!this.find(id) || ['story', 'end'].includes(this.phase)) return false;
    if (this.turn) return this.turn.id ? this.turn.id === id : !this.slid.has(id);
    return !this.slid.has(id);
  }

  reactionRest(p) { return Math.max(0, (p.reacted || 0) + LR.config.reactionRest * 1000 - Date.now()); }

  react(id, n) {
    if (!this.canReact(id) || !Number.isInteger(n) || !LR.config.reactions[n]) return;
    const p = this.find(id);
    if (this.reactionRest(p)) return;
    p.reacted = Date.now();
    this.onReact(id, n);
  }

  // ---------- phases ----------

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  after(seconds, fn) { this.timers.push(setTimeout(fn, seconds * 1000)); }

  enter(phase, seconds, next) {
    this.clearTimers();
    this.phase = phase;
    this.duration = seconds;
    this.endsAt = seconds ? performance.now() + seconds * 1000 : null;
    this.next = next || null;
    if (next) this.after(seconds + (phase === 'event' ? LR.config.voteGrace : 0), next);
    this.onChange();
  }

  remainingMs() { return this.endsAt ? Math.max(0, this.endsAt - performance.now()) : 0; }

  skip() { if (this.next) this.next(); }

  // One of the narrator's lines, none of them twice before all have been heard.
  tell(pool) {
    let fresh = pool.filter((x) => !this.heard.has(x));
    if (!fresh.length) {
      const last = pool.length > 1 ? [...this.heard].filter((x) => pool.includes(x)).pop() : null;
      pool.forEach((x) => this.heard.delete(x));
      fresh = pool.filter((x) => x !== last);
    }
    const line = LR.pick(fresh);
    this.heard.add(line);
    return line;
  }

  toLobby() {
    this.round = 0;
    this.page = null; // of the prologue
    this.event = null;
    this.result = null;
    this.turn = null;
    this.rule = null;
    this.slid = new Set(); // who went down the slide: out of the game until the finale
    this.line = '';
    this.verdicts = [];
    this.players = this.players.filter((p) => p.connected);
    for (const p of this.players) { p.ducks = 0; p.vote = null; }
    this.enter('lobby');
  }

  start() {
    if (this.phase !== 'lobby' || !this.players.length || !LR.events.length) return;
    this.text = LR.lines[LR.lang]; // the language is fixed for the whole game

    // alone in the water there is no "all", no "only one", and nobody to throw you in
    this.rule = this.forcedRule || LR.pick(this.players.length > 1 ? Object.keys(LR.config.rules) : ['normal']);

    this.deck = this.deal();
    this.right = {}; // test id -> its safe option in this game
    for (const e of this.deck) if (e.test) this.right[e.id] = Number(LR.pick(Object.keys(e.rules)));
    this.pairHints();
    this.told = []; // phrases already shown
    this.readers = []; // who has already had a hint
    this.log = []; // for the debug panel only
    this.stats = new Map(this.players.map((p) => [p.id, { theft: 0, race: 0, test: 0, other: 0 }]));

    for (const p of this.players) { p.ducks = LR.config.startDucks; p.vote = null; }
    this.prologue();
  }

  playStory() {
    if (this.phase !== 'lobby') return;
    this.text = LR.lines[LR.lang];
    this.turnPage(0);
  }

  leaveStory() {
    if (this.phase !== 'story') return;
    this.page = null;
    this.line = '';
    this.enter('lobby');
  }

  turnPage(n) {
    if (n >= LR.storyPages.length) return this.leaveStory();
    const words = this.text.story[n];
    this.page = n;
    this.head = words.head || ''; // written large, inside the picture
    this.line = words.head ? words.text : words;
    this.enter('story', LR.storyPages[n].time, () => this.turnPage(n + 1));
  }

  prologue() {
    this.page = null;
    this.line = this.tell(this.text.intro);
    this.enter('intro', LR.config.introTime, () => this.drift());
  }

  // How many of each kind varies from game to game; ZAWSZE goes first in its kind.
  deal() {
    const { races, tests, ruleHints } = LR.config;
    const between = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
    const rounds = between(LR.config.rounds);
    const all = LR.shuffle(LR.eventsFor(LR.lang)).sort((a, b) => b.always - a.always);
    let deck = [];
    const take = (n, fits) => {
      for (const e of all) if (n > 0 && fits(e) && !deck.some((d) => d.anim === e.anim)) { deck.push(e); n--; }
    };
    const open = LR.config.rules[this.rule].open; // nothing to give away about this rule
    const n = { races: between(races), tests: between(tests), extra: open ? 0 : between(ruleHints) };
    while (n.races + 2 * n.tests + n.extra > rounds - 2) {
      if (n.extra > (open ? 0 : ruleHints[0])) n.extra--;
      else if (n.races > races[0]) n.races--;
      else n.tests--;
    }
    const has = (key) => (e) => e.options.some((o) => o[key] !== undefined);
    const spare = new Set(all.filter((e) => !e.race && !e.hint && !e.test).map((e) => e.anim)).size; // decisions there are to fill up with
    const hints = all.filter((e) => e.hint).length, trials = all.filter((e) => e.test).length;
    while (n.races + 2 * n.tests + n.extra < rounds - spare) { // a long game: more hints, or more tests, as far as they go
      const wider = n.tests + n.extra < hints, harder = wider && n.tests < trials;
      if (n.races < races[1]) n.races++;
      else if (harder && (open || Math.random() < 0.5)) n.tests++;
      else if (wider && !open) n.extra++;
      else break;
    }
    if (this.needsSlide()) take(1, has('throw'));
    take(n.tests, (e) => e.test);
    take(n.races, (e) => e.race);
    take(n.tests + n.extra, (e) => e.hint);
    take(rounds - deck.length, (e) => !e.race && !e.hint && !e.test);

    return this.arrange(deck);
  }

  // The order. What must hold: ducks to be caught before the first test, so that there is something to lose,
  // a hint for every test some time before it, no clue in the last round, nobody
  // robbed before there is anything to take, and the slide late, since whoever falls in has to wait. Where the
  // slide is the only way out, everything that may speak of the rule comes before it.
  // What is wished for: no two of a kind in a row, and never three.
  arrange(cards) {
    const has = (key) => (e) => e.options.some((o) => o[key] !== undefined);
    const steal = has('steal'), pit = has('throw'), dive = has('dive');
    const kind = (e) => (e.hint ? 'hint' : e.test ? 'test' : e.race ? 'race' : 'choice');
    const last = cards.length - 1;
    const cost = (deck) => {
      const at = (fits) => deck.flatMap((e, i) => (fits(e) ? [i] : []));
      const clues = at((e) => e.hint), secrets = at((e) => e.hint || dive(e));
      const gain = Math.min(...at((e) => e.race || e.test)), slide = at(pit)[0];
      const trials = at((e) => e.test), race = at((e) => e.race)[0];
      let c = 0;
      if (race > trials[0]) c += 100;
      if (LR.config.rules[this.rule].open) at(dive).forEach((i) => { if (!trials.some((t) => t >= i + 2)) c += 100; }); // the bottom speaks of a test then
      at((e) => e.test).forEach((t, i) => { if (!(clues[i] <= t - 2)) c += 100; });
      if (secrets.includes(last)) c += 100;
      at(steal).forEach((i) => { if (i < gain) c += 100; });
      if (slide !== undefined) {
        if (this.needsSlide()) c += 100 * secrets.filter((i) => i > slide).length;
        if (slide < Math.floor(cards.length * 0.4)) c += 100;
        if (slide < Math.floor(cards.length * 0.6)) c += 12;
      }
      for (let i = 1; i <= last; i++) {
        if (kind(deck[i]) !== kind(deck[i - 1])) continue;
        c += deck[i].hint ? 3 : 2;
        if (i > 1 && kind(deck[i]) === kind(deck[i - 2])) c += 40;
      }
      return c;
    };
    let best = null, least = Infinity;
    for (let run = 0; run < 12 && least > 0; run++) { // from a random order, swap two at a time while it helps
      const deck = LR.shuffle(cards);
      let now = cost(deck);
      for (let better = true; better && now > 0;) {
        better = false;
        for (const i of LR.shuffle([...deck.keys()])) for (let j = 0; j <= last; j++) {
          [deck[i], deck[j]] = [deck[j], deck[i]];
          const c = cost(deck);
          if (c < now) { now = c; better = true; } else [deck[i], deck[j]] = [deck[j], deck[i]];
        }
      }
      if (now < least) { least = now; best = deck; }
    }
    return best;
  }

  // Which hint speaks of which test. The hints left over speak of the river's rule.
  pairHints() {
    this.subject = {}; // hint id -> test id
    this.deck.forEach((test, t) => {
      if (!test.test) return;
      const open = this.deck.slice(0, t).filter((h) => h.hint && !this.subject[h.id]);
      const apart = open.filter((h) => this.deck.indexOf(h) < t - 1); // never the very next thing, if it can be helped
      const hint = LR.pick(apart.length ? apart : open);
      if (hint) this.subject[hint.id] = test.id;
    });
  }

  // Everyone still in the water.
  get swimmers() { return this.players.filter((p) => !this.slid.has(p.id)); }

  needsSlide() { return this.players.length > 1 && this.rule === 'doom'; }

  // Debug: choose the rule by hand; null leaves it to chance.
  setRule(rule) {
    this.forcedRule = rule;
    if (!this.waiting && rule) {
      this.rule = rule;
      const slide = LR.eventsFor(LR.lang).find((e) => e.options.some((o) => o.throw));
      if (this.needsSlide() && slide && !this.deck.some((e) => e.id === slide.id)) { // it has to come up
        const at = this.deck.findIndex((e, i) => i >= this.round && !e.race && !e.hint && !e.test);
        if (at >= 0) this.deck[at] = slide;
      }
    }
    this.onChange();
  }

  // A player's chance of a way out, in percent, as this game's rule has it.
  chanceOf(p) {
    if (this.rule === 'doom') return this.slid.has(p.id) ? 100 : 0;
    if (this.rule === 'single') { const all = this.leaders(); return all.includes(p) ? Math.round(100 / all.length) : 0; }
    if (this.rule === 'together') return Math.round(this.players.reduce((a, x) => a + LR.chanceFor(x.ducks), 0) / this.players.length);
    return LR.chanceFor(p.ducks);
  }

  leaders() { const top = Math.max(...this.players.map((p) => p.ducks)); return this.players.filter((p) => p.ducks === top); }

  // A phrase about the given test, or else about the river's rule. { text, about: 'local' | 'rule' }
  // A rule with nothing to hide leaves only the tests still to come, and rather not the very next thing.
  nextPhrase(testId) {
    if (!testId && LR.config.rules[this.rule].open) {
      const coming = this.deck.slice(this.round).filter((e) => e.test);
      const test = coming.find((e) => e !== this.deck[this.round]) || coming[0];
      if (test) testId = test.id;
    }
    const test = testId && this.deck.find((e) => e.id === testId);
    const h = LR.hints[this.rule] || { pl: [], en: [] };
    const list = test ? test.rules[this.right[testId]] : h[LR.lang].length ? h[LR.lang] : h.pl;
    const fresh = list.filter((x) => !this.told.includes(x));
    const text = LR.pick(fresh.length ? fresh : list) || '...';
    this.told.push(text);
    return { about: test ? 'local' : 'rule', text };
  }

  drift() {
    this.line = this.tell(this.text.drift);
    this.enter('drift', LR.config.driftTime, () => this.startEvent());
  }

  startEvent() {
    this.event = this.deck[this.round];
    this.round++;
    this.result = null;
    this.closing = false;
    this.line = this.tell(this.event.narr);
    this.reader = this.phrase = null;
    this.takers = []; // a race: whoever got a duck, in order
    const [least, most] = LR.config.raceDucks;
    const enough = this.swimmers.filter((p) => p.connected).length - 1; // someone always goes without
    this.prize = this.event.race ? Math.max(1, Math.min(enough, least + Math.floor(Math.random() * (most - least + 1)))) : 0;
    for (const p of this.players) p.vote = p.target = null;
    const suspense = this.event.race ? Math.random() * 3 : 0;
    this.enter('arrive', LR.config.arriveTime + suspense, () => this.openVote());
  }

  openVote() {
    if (this.event.hint) {
      const here = LR.shuffle(this.swimmers.filter((p) => p.connected));
      const chosen = here.find((p) => !p.bot && !this.readers.includes(p.id)) || here.find((p) => !this.readers.includes(p.id)) || here[0];
      if (chosen) { this.reader = chosen.id; this.readers.push(chosen.id); }
      this.phrase = this.nextPhrase(this.subject[this.event.id]);
      return this.enter('event', this.event.time, () => this.resolve());
    }
    this.enter('event', this.event.time, () => this.resolve());
    for (const p of this.swimmers.filter((x) => x.bot)) {
      if (Math.random() < 0.05) continue; // bots hesitate too
      const choice = Math.floor(Math.random() * this.event.options.length);
      const others = this.swimmers.filter((x) => x !== p);
      const target = others.length ? LR.pick(others).slot : null;
      const wait = this.event.race ? 1.3 + Math.random() * 3 : this.event.time * (0.25 + Math.random() * 0.6);
      this.after(wait, () => this.vote(p.id, this.round, choice, target));
    }
  }

  // target: slot of the player to steal from or to throw in
  vote(id, round, choice, target = null) {
    const p = this.find(id);
    if (!p || this.slid.has(id) || this.phase !== 'event' || round !== this.round || p.vote !== null || this.closing) return;
    if (!Number.isInteger(choice) || !this.event.options[choice]) return;
    p.vote = choice;
    p.target = (this.event.options[choice].steal || this.event.options[choice].throw) && Number.isInteger(target) ? target : null;
    if (this.event.race) this.takers.push(p.id);
    const gone = this.event.race && this.takers.length >= this.prize; // that was the last one
    if (gone) this.closing = true;
    this.onChange();
    if (gone) return this.after(0.25, () => this.resolve());
    this.checkAllVoted();
  }

  checkAllVoted() {
    if (this.phase !== 'event' || this.closing || this.event.hint) return;
    const active = this.swimmers.filter((p) => p.connected);
    if (!active.length || active.some((p) => p.vote === null)) return;
    this.closing = true;
    this.after(0.8, () => this.resolve()); // a beat, so the last vote is visible
  }

  // result.show / result.heroes: which ending the scene plays, and to whom it happens
  resolve() {
    const { options, race, hint, test } = this.event;
    const base = { wave: false, winner: null, counts: [], note: '', show: 0, heroes: [], deltas: {}, thefts: [], moves: [], gifts: [], notes: new Map() };
    this.result = base;
    if (hint) {
      base.show = this.event.ending;
      this.line = this.tell(this.event.out);
    } else {
      base.counts = options.map((_, i) => this.players.filter((p) => p.vote === i).length);
      const top = Math.max(...base.counts);
      const leaders = base.counts.flatMap((c, i) => (c === top ? [i] : []));
      base.winner = base.show = LR.pick(leaders);
      base.note = top === 0 ? this.tell(this.text.nobodyVoted) : leaders.length > 1 ? this.tell(this.text.tie) : '';
      if (race) { base.show = this.takers.length ? 0 : 1; base.heroes = this.takers; }
      const pit = options.findIndex((o) => o.throw);
      if (pit >= 0) { // the slide
        const lost = this.thrown(pit);
        if (lost) base.heroes = [lost];
        base.show = base.winner = lost ? pit : options.findIndex((o) => !o.throw);
        base.note = '';
      }
      const dive = options.findIndex((o) => o.dive !== undefined);
      if (dive >= 0 && base.counts[dive]) base.show = dive; // one diver is enough to see it
      base.wave = !!options[base.winner].wave || (test && base.winner !== this.right[this.event.id]);
      this.line = race && !this.takers.length ? base.note : this.tell(options[base.winner].out);
    }
    this.enter('outcome', LR.config.outcomeTime + (base.wave ? LR.config.waveTime : 0), () => this.settle());
  }

  // Whoever has more votes than anyone else, and than "no one". A tie saves them.
  thrown(pit) {
    const votes = new Map([[null, this.players.filter((p) => p.vote !== null && p.vote !== pit).length]]);
    for (const p of this.players) {
      if (p.vote !== pit) continue;
      const target = this.swimmers.find((x) => x !== p && x.slot === p.target);
      const key = target ? target.id : null;
      votes.set(key, (votes.get(key) || 0) + 1);
    }
    const top = Math.max(...votes.values());
    const leaders = [...votes].filter(([, n]) => n === top);
    return leaders.length === 1 ? leaders[0][0] : null;
  }

  settle() {
    const before = new Map(this.players.map((p) => [p, p.ducks]));
    this.consequences();
    if (this.result.wave) this.line = this.tell(this.text.wave);
    this.result.deltas = Object.fromEntries(this.players.map((p) => [p.id, p.ducks - before.get(p)]));
    const last = this.round >= this.deck.length;
    this.enter('resolve', LR.config.resolveTime, () => (last ? this.tally() : this.drift()));
  }

  // ---------- ducks ----------

  // kind: which column of the statistics it belongs to. Returns what really changed.
  give(p, n, kind, why) {
    const was = p.ducks;
    p.ducks = Math.max(0, Math.min(LR.config.maxDucks, p.ducks + n));
    const got = p.ducks - was;
    this.stats.get(p.id)[kind] += got;
    if (kind === 'test' || kind === 'other') for (let i = 0; i < got; i++) this.result.gifts.push(p.id); // straight from the river
    if (n) this.log.push({ round: this.round, name: p.name, amount: got, why });
    return got;
  }

  move(from, to, n, why) {
    const taken = Math.min(n, from.ducks);
    if (!taken) return 0;
    this.give(from, -taken, 'theft', why);
    this.give(to, taken, 'theft', why);
    this.result.moves.push({ from: from.id, to: to.id });
    return taken;
  }

  say(p, text) { this.result.notes.set(p.id, [...(this.result.notes.get(p.id) || []), text]); }

  consequences() {
    const { options, race, hint, test, rules } = this.event;
    const { winner, counts, wave } = this.result;
    if (race) {
      for (const p of this.swimmers) {
        const quick = this.takers.includes(p.id);
        if (quick) this.give(p, options[0].first, 'race', 'wyścig');
        this.say(p, quick ? LR.t('raceWon') : this.takers.length ? LR.t('raceLost', this.takers.map((id) => this.find(id).name).join(', ')) : LR.t('raceNobody'));
      }
    } else if (hint) {
      for (const p of this.swimmers) this.say(p, p.id === this.reader ? LR.t('hintYours', this.phrase.text) : LR.t('hintTheirs'));
    } else {
      this.effects(options, counts, winner);
      this.thieves(options);
      for (const id of this.result.heroes) {
        const p = this.find(id);
        this.slid.add(p.id);
        this.log.push({ round: this.round, name: p.name, amount: 0, why: 'wpada do zjeżdżalni' });
        this.say(p, LR.t('slideIn'));
      }
      if (wave) for (const p of this.swimmers) this.say(p, LR.t(this.give(p, -1, 'test', 'fala') ? 'waveTook' : 'waveNothing'));
      else if (test) {
        // Where the river could have wanted either thing, those who guessed are paid. A fixed rule only spares.
        const pays = Object.keys(rules).length > 1;
        for (const p of this.swimmers) {
          const got = pays && p.vote === winner ? this.give(p, 1, 'test', 'zdany test') : 0;
          this.say(p, LR.t(got ? 'testPassed' : 'testCalm'));
        }
      }
    }
  }

  // Fixed effects written in eventy.txt.
  effects(options, counts, winner) {
    for (const p of this.swimmers) {
      let change = options[winner].all || 0;
      if (p.vote === null) { this.give(p, LR.config.missedVote, 'other', 'brak głosu'); this.say(p, LR.t('hesitated')); } else {
        const o = options[p.vote];
        change += (o.me || 0) + ((counts[p.vote] === 1 ? o.solo : o.crowd) || 0);
        if (o.dive !== undefined) { // a look beneath the surface, at a price
          const lost = Math.random() < o.dive && this.give(p, -1, 'other', 'nurkowanie');
          this.say(p, LR.t(lost ? 'divePaid' : 'diveFree', this.nextPhrase().text));
        }
        if (o.gamble) change += Math.random() < o.gamble.chance ? o.gamble.win : o.gamble.lose;
      }
      if (change) this.give(p, change, 'other', 'stały efekt');
    }
    if (options[winner].tax && counts[winner]) this.give(this.richest(this.swimmers), -options[winner].tax, 'other', 'stały efekt');
  }

  richest(list) { return LR.shuffle(list).sort((a, b) => b.ducks - a.ducks)[0]; }

  thieves(options) {
    for (const thief of LR.shuffle(this.swimmers)) {
      const amount = thief.vote !== null && options[thief.vote].steal;
      if (!amount) continue;
      const others = this.swimmers.filter((p) => p !== thief);
      const victim = others.find((p) => p.slot === thief.target) || this.richest(others);
      if (!victim) continue;
      const caught = victim.vote !== null && !!options[victim.vote].guard;
      // the watchful keep theirs, and the thief pays
      const taken = caught ? this.move(thief, victim, 1, 'przyłapanie') : this.move(victim, thief, amount, 'kradzież');
      this.result.thefts.push({ thief: thief.id, victim: victim.id, caught, taken });
      this.say(thief, LR.t(caught ? 'theftCaught' : taken ? 'theftDone' : 'theftEmpty', victim.name));
      if (caught || taken) this.say(victim, LR.t(caught ? 'theftStopped' : 'theftSuffered', thief.name));
    }
  }

  // ---------- finale ----------

  tally() {
    this.line = this.tell(this.text.tally);
    this.queue = [...LR.shuffle(this.swimmers), ...this.players.filter((p) => this.slid.has(p.id))]; // the slide comes last
    this.shared = null; // the one fate, when all share it
    this.chosen = LR.pick(this.leaders()).id; // matters only when a single person may leave

    this.verdicts = [];
    this.enter('tally', LR.config.tallyTime, () => this.startTurn());
  }

  startTurn() {
    const p = this.queue.shift();
    if (!p) return this.end();
    const slid = this.slid.has(p.id);
    const all = this.rule === 'together' && !slid; // one fate, so they round the corner side by side
    if (all) this.queue = this.queue.filter((x) => this.slid.has(x.id));
    const chance = this.chanceOf(p);
    let escaped = this.rule === 'single' ? p.id === this.chosen : Math.random() * 100 < chance;
    let { fate, form } = escaped ? { fate: 'pool', form: 'plain' } : this.drawLot();
    if (this.rule === 'together') ({ escaped, fate, form } = this.shared = this.shared || { escaped, fate, form });
    // seen: what the TV shows and says it is; only the false way out begins as something else
    this.turn = { id: p.id, name: p.name, color: p.color, ducks: p.ducks, chance, escaped, fate, form, seen: form === 'fake' ? 'pool' : fate, slid };
    if (slid) {
      this.line = this.tell(this.text.slide);
      return this.enter('slide', LR.config.slideTime, () => this.showFate());
    }
    if (all) Object.assign(this.turn, { id: null, name: LR.t('allOfYou'), ducks: Math.max(...this.swimmers.map((x) => x.ducks)) });
    this.line = this.tell(this.text.offering);
    this.enter('offering', LR.config.offerTime + this.turn.ducks * LR.config.offerPerDuck, () => this.corner());
  }

  // What may become of someone who does not get out: [{ fate, form, share }], the shares adding up to 1.
  lots(rule = this.rule) {
    const { hellShare, cosmicShare, forms } = LR.config;
    const fates = rule === 'doom' ? { hell: 1 } : { hell: hellShare, cosmic: cosmicShare, river: 1 - hellShare - cosmicShare };
    return Object.entries(fates).flatMap(([fate, share]) => {
      const of = Object.entries(forms[fate] || { plain: 1 }), sum = of.reduce((a, [, w]) => a + w, 0);
      return of.map(([form, w]) => ({ fate, form, share: (share * w) / sum }));
    });
  }

  drawLot() {
    const lots = this.lots().filter((x) => x.share > 0);
    let roll = Math.random();
    return lots.find((x) => (roll -= x.share) < 0) || lots[lots.length - 1];
  }

  // Debug: play one ending now, for one player, starting at the corner. Afterwards the game goes on, or back to the menu.
  tryEnding(fate, form) {
    const late = ['tally', 'offering', 'slide', 'corner', 'fate', 'end'].includes(this.phase);
    const back = this.turn && this.turn.test ? this.turn.back : this.waiting || late ? 'lobby' : 'game';
    if (this.phase === 'story') this.leaveStory();
    if (!this.players.length) for (let i = 0; i < 4; i++) this.addBot();
    if (this.phase === 'lobby') this.start();
    const p = this.swimmers[0] || this.players[0];
    this.verdicts = [];
    this.queue = [];
    this.turn = { id: p.id, name: p.name, color: p.color, ducks: p.ducks, escaped: fate === 'pool', fate, form, seen: form === 'fake' ? 'pool' : fate, slid: false, test: true, back };
    this.corner();
  }

  endTest() {
    if (this.turn.back === 'lobby') return this.toLobby();
    this.turn = null;
    this.verdicts = [];
    if (this.round < this.deck.length) this.drift(); else this.tally();
  }

  corner() {
    this.line = '';
    this.enter('corner', LR.config.cornerTime, () => this.showFate());
  }

  showFate() {
    const { id, seen, form, fate, test } = this.turn;
    const who = id ? [this.find(id)] : this.swimmers;
    this.verdicts.push(...who.map((p) => ({ ...this.turn, id: p.id, name: p.name, color: p.color, ducks: p.ducks })));
    const done = () => (test ? this.endTest() : this.startTurn());
    if (seen === fate) {
      this.line = this.tell(form === 'charge' ? [...this.text.hell, ...this.text.charge] : this.text[form] || this.text[fate]);
      return this.enter('fate', LR.config.formTime[form] || LR.config.fateTime, done);
    }
    this.line = this.tell(this.text[seen]);
    this.enter('fate', LR.config.fakeTime, () => { // it was never the way out
      this.turn.seen = fate;
      this.verdicts.forEach((v) => { v.seen = v.fate; });
      this.line = this.tell(this.text[form]);
      this.enter('fate', LR.config.fateTime, done);
    });
  }

  end() {
    this.turn = null;
    const free = this.verdicts.filter((v) => v.escaped).length;
    this.line = this.tell(free === 0 ? this.text.endNone : free === this.verdicts.length ? this.text.endAll : this.text.endMixed);
    this.enter('end');
  }

  // ---------- what one phone is allowed to know ----------

  viewFor(id) {
    const p = this.find(id);
    if (!p) return null;
    const view = {
      lang: LR.lang, phase: this.phase, round: this.round,
      ms: this.remainingMs(), total: (this.duration || 0) * 1000,
      you: { name: p.name, color: p.color, vote: p.vote, ducks: p.ducks }, // no percentages: how ducks count is the secret
      players: this.players.length,
      slid: this.slid.has(id),
      react: this.canReact(id), rest: this.reactionRest(p),
    };
    const e = this.event;
    if (this.phase === 'event' && !e.hint) {
      view.event = { title: e.title, options: e.options.map((o) => o.label), aims: e.options.map((o) => !!(o.steal || o.throw)), race: e.race, prize: this.prize, pick: e.pick };
      if (view.event.aims.includes(true)) view.event.targets = this.swimmers.filter((x) => x !== p).map((x) => ({ slot: x.slot, name: x.name, color: x.color, ducks: x.ducks }));
    }
    // The phrase goes to one phone only; the others learn that someone has read something.
    if (e && e.hint && ['event', 'outcome'].includes(this.phase)) view.hint = id === this.reader && this.phrase ? { phrase: this.phrase.text, about: this.phrase.about } : { phrase: null };
    if (this.phase === 'arrive') view.race = e.race;
    if (this.phase === 'resolve') view.result = { label: this.result.winner === null ? '' : e.options[this.result.winner].label, delta: this.result.deltas[id], note: (this.result.notes.get(id) || []).join(' ') };
    if (this.turn) view.turn = { name: this.turn.name, you: this.turn.id ? this.turn.id === id : !view.slid };
    // The fate is sent only once the TV has rounded the corner, never earlier.
    const verdict = this.verdicts.find((v) => v.id === id);
    if (verdict) { view.fate = verdict.seen; view.form = verdict.seen === verdict.fate ? verdict.form : 'plain'; }
    return view;
  }
};
