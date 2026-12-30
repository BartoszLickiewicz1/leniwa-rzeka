// Reads the hand-edited eventy.txt (format documented at the top of that file).
// LR.events: parsed encounters, both languages. LR.eventErrors: problems, shown in the lobby in Polish.
window.LR = window.LR || {};

LR.parseEvents = (source) => {
  const events = [];
  const errors = [];
  const hints = {}; // rule -> { pl: [], en: [] }
  const plain = (s) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[−–—]/g, '-').trim();

  const RULES = Object.fromEntries(Object.entries(LR.config.rules).map(([id, r]) => [plain(r.pl), id]));

  const FIELDS = { tytul: 'title', opis: 'text', narrator: 'narr', opcja: 'label', skutek: 'out' };
  let event = null;
  let option = null;
  let phrases = false; // inside === REGUŁY RZEKI
  let append = null; // continues the previous field on a wrapped line

  const parseEffect = (text, line) => {
    const fx = {};
    for (const part of plain(text).split(';').map((s) => s.trim()).filter(Boolean)) {
      let m;
      if (part === 'brak') continue;
      if (part === 'wrzuc') { fx.throw = true; continue; }
      if (part === 'pilnuj') { fx.guard = true; continue; }
      if (part === 'fala') { fx.wave = true; continue; }
      if ((m = part.match(/^wskazowka\s*(\d+)\s*%$/))) { fx.dive = m[1] / 100; continue; }
      if ((m = part.match(/^(wszyscy|ja|sam|tlum)\s*([+-]?\s*\d+)$/))) {
        fx[{ wszyscy: 'all', ja: 'me', sam: 'solo', tlum: 'crowd' }[m[1]]] = Number(m[2].replace(/\s/g, ''));
      } else if ((m = part.match(/^najbogatszy\s*-\s*(\d+)$/))) fx.tax = Number(m[1]);
      else if ((m = part.match(/^pierwszy\s*\+?\s*(\d+)$/))) fx.first = Number(m[1]);
      else if ((m = part.match(/^kradnij\s*\+?(\d+)$/))) fx.steal = Number(m[1]);
      else if ((m = part.match(/^ryzyko\s*(\d+)\s*%\s*([+-]?\d+)\s*\/\s*([+-]?\d+)$/))) fx.gamble = { chance: m[1] / 100, win: Number(m[2]), lose: Number(m[3]) };
      else errors.push(`linia ${line}: nie rozumiem efektu „${part}”`);
    }
    return fx;
  };

  source.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    let text = raw.trim();
    if (!text || text.startsWith('#')) { append = null; return; }

    if (text.startsWith('===')) {
      phrases = plain(text.replace(/=/g, '')) === 'reguly rzeki';
      if (phrases) { event = option = append = null; return; }
      event = { id: text.replace(/=/g, '').trim(), line, title: {}, text: {}, narr: {}, options: [] };
      option = append = null;
      events.push(event);
      return;
    }
    if (phrases) {
      const h = text.match(/^(\p{L}+)\s+(PL|EN)\s*:\s*(.+)$/iu);
      const rule = h && RULES[plain(h[1])];
      if (!rule) return errors.push(`linia ${line}: nie rozumiem hasła „${text.slice(0, 40)}”`);
      hints[rule] = hints[rule] || { pl: [], en: [] };
      hints[rule][h[2].toLowerCase()].push(h[3]);
      return;
    }
    if (!event) return errors.push(`linia ${line}: tekst przed pierwszym ===`);
    if (text.startsWith('*')) {
      text = text.slice(1).trim();
      option = { label: {}, out: {} };
      event.options.push(option);
    }

    // A test: REGUŁA B PL: a phrase which suggests that B is the safe option
    const r = text.match(/^regu[łl]a\s+([A-D])\s+(PL|EN)\s*:\s*(.+)$/iu);
    if (r) {
      const n = 'ABCD'.indexOf(r[1].toUpperCase());
      event.rules = event.rules || {};
      event.rules[n] = event.rules[n] || { pl: [], en: [] };
      event.rules[n][r[2].toLowerCase()].push(r[3]);
      append = null;
      return;
    }

    const m = text.match(/^(\p{L}+)(?:\s+(PL|EN))?\s*:\s*(.*)$/iu);
    const key = m && plain(m[1]);
    if (key === 'zawsze') { event.always = plain(m[3]) === 'tak'; append = null; }
    else if (key === 'wskazowka') { event.hint = plain(m[3]) === 'tak'; append = null; }
    else if (key === 'wybor') { event.pick = plain(m[3]) === 'osoba'; append = null; }
    else if (key === 'koniec') { event.ending = parseInt(m[3], 10) - 1; append = null; }
    else if (key === 'tagi' || key === 'surowosc') append = null; // from an older version; no longer used
    else if (key === 'animacja') { event.anim = plain(m[3]); append = null; }
    else if (key === 'czas') { event.time = parseFloat(m[3]); append = null; }
    else if (key === 'efekt' && option) { Object.assign(option, parseEffect(m[3], line)); append = null; }
    else if (key && FIELDS[key] && m[2]) {
      const field = FIELDS[key];
      const target = field === 'label' || field === 'out' ? option || (event.hint && field === 'out' ? event : null) : event;
      if (!target) return errors.push(`linia ${line}: brakuje gwiazdki * przed OPCJA`);
      const lang = m[2].toLowerCase();
      target[field] = target[field] || {};
      if (field === 'narr' || field === 'out') { // may be given several times: the game draws one of them
        const all = target[field][lang] = target[field][lang] || [];
        all.push(m[3]);
        append = (more) => { all[all.length - 1] += ' ' + more; };
        return;
      }
      target[field][lang] = m[3];
      append = (more) => { target[field][lang] += ' ' + more; };
    } else if (append) append(text);
    else errors.push(`linia ${line}: nie rozumiem „${text.slice(0, 40)}”`);
  });

  const good = events.filter((e) => {
    const has = (t) => t.pl || t.en;
    const problems = [];
    if (!(e.time >= 1 && e.time <= 300)) problems.push('brak poprawnego CZAS');
    if (!has(e.title)) problems.push('brak TYTUŁ');
    const race = e.options.length === 1 && e.options[0].first;
    if (e.hint ? e.options.length : (e.options.length < 2 && !race) || e.options.length > 4) problems.push(`opcji jest ${e.options.length}, a może być od 2 do 4 (jedna tylko z efektem „pierwszy”, żadna we wskazówce)`);
    if (e.options.some((o) => !has(o.label))) problems.push('opcja bez tekstu OPCJA');
    if (e.rules && Object.keys(e.rules).some((n) => !e.options[n])) problems.push('REGUŁA wskazuje opcję, której nie ma');
    if (problems.length) errors.push(`zdarzenie „${e.id}” (linia ${e.line}) pominięte: ${problems.join(', ')}`);
    return !problems.length;
  });
  for (const e of good) if (e.anim && LR.sceneNames && !LR.sceneNames.includes(e.anim)) errors.push(`zdarzenie „${e.id}”: nie znam animacji „${e.anim}”`);
  if (good.some((e) => e.hint)) for (const [t, id] of Object.entries(RULES)) if (!hints[id] && !LR.config.rules[id].open) errors.push(`brak haseł dla „${t}” w === REGUŁY RZEKI`);
  if (good.some((e) => e.rules) && good.filter((e) => e.hint).length < LR.config.tests[1] + LR.config.ruleHints[0]) errors.push('za mało zdarzeń ze wskazówką: każdy test potrzebuje swojej');
  if (!good.some((e) => e.options.some((o) => o.throw))) errors.push('brak zdarzenia z efektem „wrzuć”, a potrzebuje go reguła PIEKŁO');
  return { events: good, errors, hints };
};

// Encounters in one language, falling back to the other. narr and out are lists to draw from, the rest plain strings.
LR.eventsFor = (lang) => {
  const pick = (t) => t[lang] || t.pl || t.en || '';
  const pool = (t) => pick(t || {}) || [''];
  const phrases = (r) => (r[lang].length ? r[lang] : r.pl.concat(r.en));
  return LR.events.map((e) => ({
    test: !!e.rules, rules: e.rules && Object.fromEntries(Object.entries(e.rules).map(([n, r]) => [n, phrases(r)])), // safe option -> phrases
    id: e.id, anim: e.anim || e.id, always: !!e.always, hint: !!e.hint, pick: !!e.pick, ending: e.ending || 0, out: pool(e.out), race: e.options.some((o) => o.first), time: e.time, title: pick(e.title), text: pick(e.text), narr: pool(e.narr),
    options: e.options.map((o) => ({ ...o, label: pick(o.label), out: pool(o.out) })),
  }));
};

(() => {
  const missing = 'nie udało się wczytać eventy.txt; sprawdź pierwszą i ostatnią linię oraz czy w tekście nie ma odwrotnego apostrofu';
  const parsed = LR.eventsText ? LR.parseEvents(LR.eventsText) : { events: [], errors: [missing], hints: {} };
  LR.events = parsed.events;
  LR.eventErrors = parsed.errors;
  LR.hints = parsed.hints || {};
})();
