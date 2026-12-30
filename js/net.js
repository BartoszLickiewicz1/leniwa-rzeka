// Transport. The TV is the server; phones reach it over WebRTC (PeerJS) or, for the
// built-in phone simulator, over postMessage from an iframe. Both look identical to the game.
//
// phone -> TV: {t:'hello', id, name} | {t:'vote', round, choice, target?: slot} | {t:'react', n}
// TV -> phone: {t:'state', view} | {t:'error', msg}
window.LR = window.LR || {};

LR.Host = class {
  constructor(game, onStatus) {
    this.game = game;
    this.onStatus = onStatus;
    this.links = new Map(); // player id -> link
    this.sims = new Map(); // iframe window -> link
    window.addEventListener('message', (e) => {
      const link = this.sims.get(e.source);
      if (link) this.receive(link, e.data);
    });
  }

  setLang() { if (this.url) { this.url.searchParams.set('lang', LR.lang); this.announce(); } }
  announce() { this.onStatus({ state: 'ready', code: this.code, url: this.url.href }); }

  // Phones need a real URL; from file:// only the simulator makes sense.
  online() { return location.protocol.startsWith('http') && typeof Peer !== 'undefined'; }

  open(attempt = 0) {
    if (!this.online()) return this.onStatus({ state: 'local' });
    const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
    const code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    const peer = new Peer(LR.config.peerPrefix + code);
    this.onStatus({ state: 'connecting' });
    peer.on('open', () => {
      const url = new URL('phone.html', location.href);
      url.search = '?room=' + code + '&lang=' + LR.lang;
      this.code = code;
      this.url = url;
      this.announce();
    });
    peer.on('connection', (conn) => {
      const link = { send: (m) => conn.open && conn.send(m), close: () => conn.close() };
      conn.on('data', (m) => this.receive(link, m));
      conn.on('close', () => this.dropped(link));
      conn.on('iceStateChanged', (s) => { if (s === 'failed') this.dropped(link); });
    });
    // Losing the broker does not affect connected phones, only new ones.
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && attempt < 5) { peer.destroy(); this.open(attempt + 1); }
      else if (['network', 'server-error', 'socket-error', 'browser-incompatible'].includes(err.type)) this.onStatus({ state: 'failed' });
    });
  }

  addSimulator(iframe) {
    const target = iframe.contentWindow;
    const link = { send: (m) => target.postMessage(m, '*'), close() {} };
    this.sims.set(target, link);
    return () => { this.sims.delete(target); this.dropped(link); };
  }

  receive(link, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello' && typeof m.id === 'string' && m.id.length < 64) {
      const old = this.links.get(m.id);
      const res = this.game.join(m.id, m.name);
      if (!res.ok) return link.send({ t: 'error', msg: res.error });
      link.playerId = m.id;
      this.links.set(m.id, link);
      if (old && old !== link) old.close();
      this.push(m.id);
    } else if (m.t === 'vote' && link.playerId) {
      this.game.vote(link.playerId, m.round, m.choice, m.target);
    } else if (m.t === 'react' && link.playerId) {
      this.game.react(link.playerId, m.n);
      this.push(link.playerId); // so that the phone knows how long it has to wait
    }
  }

  dropped(link) {
    if (!link.playerId || this.links.get(link.playerId) !== link) return; // replaced by a reconnect
    this.links.delete(link.playerId);
    this.game.disconnect(link.playerId);
  }

  push(id) {
    const view = this.game.viewFor(id);
    if (view) this.links.get(id).send({ t: 'state', view });
  }

  broadcast() { for (const id of this.links.keys()) this.push(id); }
};

// Phone side. Keeps retrying until the TV answers again.
LR.Client = class {
  constructor({ room, sim, onMessage, onStatus }) {
    Object.assign(this, { room, sim, onMessage, onStatus });
    if (sim) {
      window.addEventListener('message', (e) => { if (e.source === window.parent) onMessage(e.data); });
    }
  }

  connect(hello) {
    this.hello = hello;
    if (this.sim) return this.send(hello);
    this.dial();
  }

  dial() {
    if (typeof Peer === 'undefined') return this.onStatus(LR.t('offline'));
    clearTimeout(this.retry);
    if (this.peer) this.peer.destroy();
    this.onStatus(LR.t('entering'));
    const peer = (this.peer = new Peer());
    let over = false;
    const again = (msg) => {
      if (over || this.peer !== peer) return;
      over = true;
      this.onStatus(msg);
      this.retry = setTimeout(() => this.dial(), 2500);
    };
    const giveUp = setTimeout(() => again(LR.t('searching')), 12000);
    peer.on('open', () => {
      const conn = (this.conn = peer.connect(LR.config.peerPrefix + this.room, { reliable: true }));
      conn.on('open', () => { clearTimeout(giveUp); this.onStatus(''); conn.send(this.hello); });
      conn.on('data', this.onMessage);
      conn.on('close', () => again(LR.t('lost')));
      conn.on('iceStateChanged', (s) => { if (s === 'failed') again(LR.t('lost')); });
    });
    peer.on('error', (err) => {
      clearTimeout(giveUp);
      again(err.type === 'peer-unavailable' ? LR.t('noRoom', this.room) : LR.t('retrying'));
    });
  }

  send(m) {
    if (this.sim) window.parent.postMessage(m, '*');
    else if (this.conn && this.conn.open) this.conn.send(m);
  }
};
