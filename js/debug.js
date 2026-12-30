// The debug panel beside the TV (key D): the river's rule, the safe options, and everything that is
// still hidden from the players. Polish only; it is for us, not for the game.
window.LR = window.LR || {};

LR.DebugPanel = class {
  constructor(box, game) {
    this.box = box;
    this.game = game;
    let saved = null;
    try { saved = localStorage.getItem('lazyriver.debug'); } catch { /* private mode */ }
    this.show(saved === null ? LR.config.debug : saved === '1');
  }

  show(on) {
    this.on = on;
    this.box.hidden = !on;
    try { localStorage.setItem('lazyriver.debug', on ? '1' : '0'); } catch { /* private mode */ }
    this.draw();
  }

  toggle() { this.show(!this.on); }

  draw() {
    if (!this.on) return;
    const g = this.game;
    const { chancePerDuck } = LR.config;
    const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
    const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
    const pc = (x) => Math.round(x * 100) + '%';
    const table = (head, rows) => el('table', '', el('tr', '', ...head.map((h) => el('th', '', h))), ...rows.map((r) => el('tr', '', ...r.map((c) => el('td', '', String(c))))));
    const part = (title, ...kids) => el('section', '', el('h3', '', title), ...kids);
    const playing = !g.waiting && g.stats;
    const out = [];

    const { rules } = LR.config;
    const choice = (options, now, forced, set) => el('div', 'wills', ...[[null, 'losowa'], ...Object.entries(options).map(([id, w]) => [id, w.pl])].map(([id, name]) => {
      const b = el('button', '', name);
      b.setAttribute('aria-pressed', String((playing ? now : forced || null) === id || (playing && id === null && !forced)));
      b.onclick = () => { set(id); b.blur(); };
      return b;
    }));
    out.push(part(playing ? `Reguła: ${rules[g.rule].pl}` : 'Reguła (przed grą)', choice(rules, g.rule, g.forcedRule, (id) => g.setRule(id)), ...(playing ? [el('p', '', rules[g.rule].end.pl)] : [])));
    // Endings: a button plays one at once; beside it, how likely it is.
    const names = {
      pool: { plain: 'Basen (wyjście)' }, cosmic: { plain: 'Kosmos' },
      hell: { charge: 'Piekło: szarża kaczki' },
      river: { plain: 'Rzeka: wieczny dryf', fake: 'Rzeka: fałszywe wyjście', loop: 'Rzeka: pętla czasu', dark: 'Rzeka: postać w ciemności', duck: 'Rzeka: zmiana w kaczkę' },
    };
    const rule = playing ? g.rule : g.forcedRule || 'normal';
    const swim = playing ? g.swimmers : [];
    const out1 = playing && swim.length ? swim.reduce((a, p) => a + g.chanceOf(p), 0) / swim.length / 100 : null;
    const share = (x) => (Math.round(x * 1000) / 10 + '%').replace('.', ',');
    const row = (fate, form, stuck) => {
      const on = g.turn && g.turn.test && g.turn.fate === fate && g.turn.form === form;
      const b = el('button', '', names[fate][form] || `${fate}: ${form}`);
      b.setAttribute('aria-pressed', String(!!on));
      b.onclick = () => { b.blur(); g.tryEnding(fate, form); };
      const now = out1 === null ? [] : [fate === 'pool' ? share(out1) : share((1 - out1) * stuck)];
      return el('tr', '', el('td', '', b), ...[fate === 'pool' ? '–' : share(stuck), ...now].map((c) => el('td', '', c)));
    };
    const lots = g.lots(rule), missing = g.lots('normal').filter((x) => !lots.some((y) => y.fate === x.fate && y.form === x.form)).map((x) => ({ ...x, share: 0 }));
    out.push(part('Zakończenia (klik = test)',
      el('table', 'endings', el('tr', '', ...['', 'bez wyjścia', ...(out1 === null ? [] : ['teraz'])].map((h) => el('th', '', h))), row('pool', 'plain'), ...[...lots, ...missing].map((x) => row(x.fate, x.form, x.share))),
      el('p', '', `„Bez wyjścia”: podział losów osób, którym się nie udało (reguła ${rules[rule].pl}).${out1 === null ? '' : ' „Teraz”: szansa po uwzględnieniu kaczek, średnio na osobę w wodzie.'} Spacja przyspiesza. Wagi: forms w js/config.js.`)));

    const about = (e) => { const t = playing && g.deck.find((x) => x.id === g.subject[e.id]); return t ? t.title : 'reguła'; };
    const safe = (e) => 'ABCD'[g.right[e.id]];

    if (playing && g.event && ['arrive', 'event', 'outcome', 'resolve'].includes(g.phase)) {
      const e = g.event;
      const kids = [];
      if (e.hint) kids.push(el('p', '', g.reader ? `Czyta: ${g.find(g.reader).name}. ${g.phrase.text} (o: ${about(e)})` : `Wskazówka o: ${about(e)}. Czytający zostanie wylosowany.`));
      else if (e.race) kids.push(el('p', '', `Wyścig, kaczek: ${g.prize}.${g.takers.length ? ' Złapali: ' + g.takers.map((id) => g.find(id).name).join(', ') : ''}`));
      else {
        if (e.test) kids.push(el('p', '', `Test. Bezpieczna opcja: ${safe(e)}. Inna wywoła falę: wszyscy −1.`));
        else kids.push(el('ul', '', ...e.options.map((o) => el('li', '', `${o.label}: ${o.steal ? `kradnie ${o.steal}` : o.throw ? 'wrzuca' : o.guard ? 'pilnuje' : o.dive !== undefined ? `hasło ${rules[g.rule].open ? 'o teście' : 'o regule'}, ${pc(o.dive)} na stratę kaczki` : 'nic'}`))));
        const votes = g.players.filter((p) => p.vote !== null).map((p) => {
          const at = g.players.find((x) => x.slot === p.target);
          return `${p.name}: ${'ABCD'[p.vote]}${at ? ' → ' + at.name : ''}`;
        });
        kids.push(el('p', '', votes.join(', ') || 'Nikt jeszcze nie wybrał.'));
      }
      out.push(part(`Teraz: ${e.title}`, ...kids));
    }

    if (playing) {
      out.push(part('Gracze', table(['', 'kaczki', 'szansa', 'kradz.', 'wyścig', 'testy', 'inne'], g.players.map((p) => {
        const s = g.stats.get(p.id);
        return [p.name + (g.slid.has(p.id) ? ' (rura)' : ''), p.ducks, g.chanceOf(p) + '%', signed(s.theft), signed(s.race), signed(s.test), signed(s.other)];
      }))));

      out.push(part('Talia', el('ol', '', ...g.deck.map((e, i) => el('li', i === g.round - 1 ? 'now' : i < g.round ? 'past' : '', `${e.title}${e.race ? ' (wyścig)' : e.hint ? ` (wskazówka: ${about(e)})` : e.test ? ` (test: ${safe(e)})` : ''}`)))));
      out.push(part('Dziennik', el('ul', '', ...g.log.slice(-14).reverse().map((x) => el('li', '', `${x.round}. ${x.name} ${signed(x.amount)}: ${x.why}`)))));
    }

    out.push(part('Zasady', el('p', '', `Kaczka = ${chancePerDuck}% szans, a bez kaczek ${LR.config.baseChance}%. Test: trafny wybór +1 dla głosujących, zły to fala, wszyscy −1. Brak głosu: ${signed(LR.config.missedVote)}. Liczby są w js/config.js.`)));

    const top = this.box.scrollTop;
    this.box.replaceChildren(...out);
    this.box.scrollTop = top;
  }
};
