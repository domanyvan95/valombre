// Valombre — serveur de jeu en ligne (coopération, 4 joueurs max, salons à code)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const Core = require('./core.js');
const makeStore = require('./store.js');
let store = makeStore();

const PORT = process.env.PORT || 3000;
const PUB = __dirname;
const PUBLIC_FILES = new Set(['/index.html', '/core.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/icon-maskable.png']);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const SPEEDS = [1, 1.5, 2, 3];
const MAX_PLAYERS = 4;

const server = http.createServer((req, res) => {
  let u = '/';
  try { u = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { /* url invalide */ }
  if (u === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (u === '/api/top') { apiTop(req, res); return; }
  if (u === '/api/score' && req.method === 'POST') { apiScore(req, res); return; }
  if (u === '/') u = '/index.html';
  if (!PUBLIC_FILES.has(u)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Introuvable'); return; }
  const file = path.normalize(path.join(PUB, u));
  if (!file.startsWith(PUB)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Introuvable'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });
const rooms = new Map();
let nextId = 1;

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = ''; for (let i = 0; i < 4; i++) c += A[(Math.random() * A.length) | 0]; } while (rooms.has(c));
  return c;
}
function send(ws, o) { if (ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
// Pseudos uniques : nom (sans accents ni majuscules) -> jeton secret du joueur qui l'a choisi.
// Gardé en mémoire tant que le serveur tourne (remis à zéro quand Render le redémarre).
const NAMES = new Map();
const nameKey = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function claimName(c, rawName, rawToken) {
  const name = String(rawName || '').replace(/\s+/g, ' ').trim(), token = String(rawToken || '');
  if (!/^[\p{L}\p{N} _-]{3,14}$/u.test(name)) return 'Ton pseudo doit faire 3 à 14 caractères (lettres, chiffres, espace, - ou _).';
  if (!/^[a-z0-9]{12,40}$/.test(token)) return 'Recharge la page puis réessaie.';
  const k = nameKey(name), owner = NAMES.get(k);
  if (owner && owner !== token) return 'Le pseudo « ' + name + ' » est déjà pris. Choisis-en un autre.';
  for (const [kk, tt] of NAMES) if (tt === token && kk !== k) NAMES.delete(kk);
  NAMES.set(k, token); c.name = name; c.token = token; store.saveName(k, name, token).catch(e => console.error('saveName', e.message)); return null;
}

/* ---------- classement ---------- */
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(JSON.stringify(o)); };
const topCache = new Map();
async function apiTop(req, res) {
  const q = new URLSearchParams((req.url || '').split('?')[1] || ''), qw = q.get('world') || '';
  if (/^d\d{4}-\d\d-\d\d$/.test(qw)) { try { json(res, 200, { world: qw, store: store.kind, daily: await store.top(qw, 'daily') }); } catch (e) { json(res, 500, { err: 'Classement indisponible' }); } return; }
  const world = Core.WORLDS.some(w => w.id === qw) ? qw : 'w1';
  const c = topCache.get(world); if (c && Date.now() - c.at < 10000) { json(res, 200, c.data); return; }
  try { const data = { world, store: store.kind, solo: await store.top(world, 'solo'), team: await store.top(world, 'team'), inf: await store.top(world, 'inf') }; topCache.set(world, { at: Date.now(), data }); json(res, 200, data); }
  catch (e) { console.error('top', e.message); json(res, 500, { err: 'Classement indisponible' }); }
}
function recordScore(r) { topCache.delete(r.world); return store.addScore(r).catch(e => console.error('addScore', e.message)); }
const lastPost = new Map();
function apiScore(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (Date.now() - (lastPost.get(ip) || 0) < 8000) { json(res, 429, { err: 'Trop rapide' }); return; }
  lastPost.set(ip, Date.now()); let body = '';
  req.on('data', d => { body += d; if (body.length > 2000) req.destroy(); });
  req.on('end', () => {
    let m; try { m = JSON.parse(body); } catch (e) { json(res, 400, { err: 'Données invalides' }); return; }
    const name = String(m.name || '').replace(/\s+/g, ' ').trim(), token = String(m.token || ''), k = nameKey(name);
    if (!/^[\p{L}\p{N} _-]{3,14}$/u.test(name) || !/^[a-z0-9]{12,40}$/.test(token)) { json(res, 400, { err: 'Pseudo invalide' }); return; }
    const owner = NAMES.get(k); if (owner && owner !== token) { json(res, 403, { err: 'Pseudo d\'un autre joueur' }); return; }
    if (!owner) claimName({}, name, token);
    const parisDay = off => new Date(Date.now() - off * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    const daily = typeof m.daily === 'string' && (m.daily === parisDay(0) || m.daily === parisDay(1)) ? m.daily : null;
    const world = Core.WORLDS.some(w => w.id === m.world) ? m.world : null, wave = m.wave | 0, kills = m.kills | 0, time = m.time | 0, inf = !!m.inf, win = !!m.win && !inf, diff = cleanDiff(m.diff);
    if (!world || !Core.HERO_IDS.includes(m.hero) || wave < 1 || wave > (inf ? 999 : Core.LAST_WAVE) || time < (wave - 1) * 44 - 5 || time > 200000 || kills < 0 || kills > time * 40 + 100 || (win && wave !== Core.LAST_WAVE)) { json(res, 400, { err: 'Partie invalide' }); return; }
    recordScore({ world: daily ? 'd' + daily : world, diff, mode: daily ? 'daily' : inf ? 'inf' : 'solo', k, name, heroes: m.hero, players: 1, wave, kills, time, win }).then(() => json(res, 200, { ok: 1 }));
  });
}
function cleanName(n) { n = String(n || '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 14); return n || 'Joueur'; }
const cleanSkin = k => Math.max(0, Math.min(Core.SKINS.length - 1, k | 0));
const cleanDiff = d => Math.max(0, Math.min(2, d | 0));
function cleanHero(h) { return Core.HERO_IDS.includes(h) ? h : 'brakk'; }
function cleanMap(m) { return Core.WORLDS.some(w => w.id === m) ? m : (m === 'cendre' ? 'w2' : 'w1'); }
function lobbyMsg(room) {
  return { t: 'lobby', code: room.code, host: room.host, state: room.state, map: room.map, diff: room.diff, inf: room.inf ? 1 : 0, players: room.clients.map(c => ({ id: c.id, name: c.name, hero: c.hero, skin: c.skin | 0 })) };
}
function broadcast(room, o) { const m = typeof o === 'string' ? o : JSON.stringify(o); for (const c of room.clients) send(c.ws, m); }

function leave(c) {
  const room = c.room; if (!room) return;
  c.room = null;
  room.clients = room.clients.filter(x => x !== c);
  if (room.game) room.game.removePlayer(c.id);
  if (!room.clients.length) { rooms.delete(room.code); return; }
  if (room.host === c.id) room.host = room.clients[0].id;
  broadcast(room, lobbyMsg(room));
}
function startGame(room) {
  room.game = Core.createGame(false, room.map, { diff: room.diff, inf: room.inf });
  for (const c of room.clients) room.game.addPlayer(c.id, c.name, c.hero, c.meta, c.skin);
  room.state = 'play'; room.paused = false; room.speed = 1; room.tick = 0;
  broadcast(room, { t: 'start' });
}

wss.on('connection', ws => {
  let c = { id: nextId++, ws, name: 'Joueur', hero: 'brakk', room: null, alive: true, msgs: 0, gone: 0 };
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', raw => {
    if (++c.msgs > 200) return; // anti-flood (remis à zéro chaque seconde)
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    const room = c.room;
    switch (m.t) {
      case 'claim': { const err = claimName(c, m.name, m.token); send(ws, err ? { t: 'err', msg: err, nameErr: true } : { t: 'claimed', name: c.name }); break; }
      case 'create': {
        if (room) return;
        { const err = claimName(c, m.name, m.token); if (err) { send(ws, { t: 'err', msg: err, nameErr: true }); return; } }
        c.hero = cleanHero(m.hero); c.meta = Core.cleanMeta(m.meta); c.skin = cleanSkin(m.skin);
        const r = { code: makeCode(), map: cleanMap(m.map), diff: cleanDiff(m.diff), inf: !!m.inf, clients: [c], host: c.id, state: 'lobby', game: null, speed: 1, paused: false, tick: 0 };
        rooms.set(r.code, r); c.room = r;
        send(ws, { t: 'you', id: c.id }); broadcast(r, lobbyMsg(r));
        break;
      }
      case 'join': {
        if (room) return;
        const r = rooms.get(String(m.code || '').toUpperCase().trim());
        if (!r) { send(ws, { t: 'err', msg: 'Aucune partie avec ce code.' }); return; }
        if (r.state !== 'lobby') { send(ws, { t: 'err', msg: 'Cette partie a déjà commencé. Attends la fin ou crée la tienne.' }); return; }
        if (r.clients.length >= MAX_PLAYERS) { send(ws, { t: 'err', msg: 'La partie est complète (4 joueurs).' }); return; }
        { const err = claimName(c, m.name, m.token); if (err) { send(ws, { t: 'err', msg: err, nameErr: true }); return; } }
        c.hero = cleanHero(m.hero); c.meta = Core.cleanMeta(m.meta); c.skin = cleanSkin(m.skin);
        r.clients.push(c); c.room = r;
        send(ws, { t: 'you', id: c.id }); broadcast(r, lobbyMsg(r));
        break;
      }
      case 'hero': if (room && room.state === 'lobby') { c.hero = cleanHero(m.hero); if (m.skin !== undefined) c.skin = cleanSkin(m.skin); broadcast(room, lobbyMsg(room)); } break;
      case 'map': if (room && room.host === c.id && room.state === 'lobby') { room.map = cleanMap(m.m); if (m.diff !== undefined) room.diff = cleanDiff(m.diff); if (m.inf !== undefined) room.inf = !!m.inf; broadcast(room, lobbyMsg(room)); } break;
      case 'start': if (room && room.host === c.id && room.state === 'lobby') startGame(room); break;
      case 'in': if (room && room.game) room.game.setInput(c.id, m.x, m.y); break;
      case 'pick': if (room && room.game) room.game.choose(c.id, m.i | 0); break;
      case 'reroll': if (room && room.game) room.game.reroll(c.id); break;
      case 'speed': if (room && room.host === c.id && SPEEDS.includes(m.v)) room.speed = m.v; break;
      case 'pause': if (room && room.host === c.id && room.state === 'play') room.paused = !!m.v; break;
      case 'dash': if (room && room.game) room.game.dash(c.id); break;
      case 'emote': if (room && room.game) room.game.emote(c.id, m.i | 0); break;
      case 'list': send(ws, { t: 'rooms', rooms: [...rooms.values()].filter(r => r.state === 'lobby' && r.clients.length < MAX_PLAYERS && !r.priv).slice(0, 12).map(r => { const h = r.clients.find(x => x.id === r.host); return { code: r.code, host: h ? h.name : '?', world: r.map, diff: r.diff, inf: r.inf ? 1 : 0, n: r.clients.length }; }) }); break;
      case 'resume': {
        if (room) return;
        const r = rooms.get(String(m.code || '').toUpperCase().trim()), tok = String(m.token || '');
        const oc = r && tok && r.clients.find(x => x.token === tok && x.gone);
        if (!oc) { send(ws, { t: 'err', msg: 'Impossible de reprendre la partie (elle est peut-être terminée).', resumeFail: true }); return; }
        if (wss.clientsInfo) wss.clientsInfo.delete(c);
        oc.ws = ws; oc.gone = 0; oc.alive = true; c = oc; if (wss.clientsInfo) wss.clientsInfo.add(oc);
        if (r.game) r.game.setAfk(oc.id, false);
        send(ws, { t: 'you', id: oc.id }); send(ws, lobbyMsg(r)); if (r.state === 'play') send(ws, { t: 'start', resumed: true });
        break;
      }
      case 'leave': leave(c); break;
      case 'ping': send(ws, { t: 'pong' }); break;
    }
  });
  ws.on('close', () => {
    if (c.ws !== ws) return;
    const room = c.room;
    // en pleine partie : on garde la place du joueur 60 s pour qu'il puisse revenir
    if (room && room.state === 'play' && room.game && c.token) { c.gone = Date.now(); room.game.setAfk(c.id, true); return; }
    leave(c); if (wss.clientsInfo) wss.clientsInfo.delete(c);
  });
  ws.on('error', () => {});
  wss.clientsInfo = wss.clientsInfo || new Set(); wss.clientsInfo.add(c);
});

// Simulation 30 fois par seconde, envoi de l'état 15 fois par seconde
const DT = 1 / 30;
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.state !== 'play' || !room.game) continue;
    const g = room.game;
    if (!room.paused) { const n = Math.ceil(room.speed); for (let i = 0; i < n; i++) g.update(DT * room.speed / n); }
    room.tick++;
    if (room.tick % 2 === 0 || g.G.over) {
      const s = g.snapshot(); s.sp = room.speed; s.pa = room.paused ? 1 : 0; s.h = room.host;
      const body = JSON.stringify(s).slice(1);
      for (const c of room.clients) send(c.ws, '{"t":"s","me":' + JSON.stringify(g.meState(c.id)) + ',' + body);
    }
    if (g.G.over) {
      const G = g.G;
      { const names = G.players.map(p => p.name);
        recordScore({ world: Core.WORLDS[G.wi].id, diff: G.diff, mode: G.inf ? 'inf' : G.players.length > 1 ? 'team' : 'solo', k: names.map(nameKey).sort().join('+'), name: names.join(' · ').slice(0, 80), heroes: G.players.map(p => p.hero).join(','), players: G.players.length, wave: Math.max(1, G.wave), kills: G.kills, time: Math.floor(G.t), win: !!G.win }); }
      broadcast(room, { t: 'over', diff: G.diff, inf: G.inf ? 1 : 0, gold: Math.floor(G.gold), win: G.win ? 1 : 0, world: Core.WORLDS[G.wi].name, zone: G.zone, time: Math.floor(G.t), wave: Math.max(1, G.wave), kills: G.kills, bosses: G.bossKills, elites: G.eliteKills, events: G.evUsed, players: G.players.map(p => ({ id: p.id, name: p.name, hero: p.hero, kills: p.kills, lvl: p.lvl, skin: p.skin, evos: Object.values(p.weapons).filter(w => w.evo).length, rep: g.report(p) })) });
      room.state = 'lobby'; room.game = null;
      for (const x of [...room.clients]) if (x.gone) { leave(x); if (wss.clientsInfo) wss.clientsInfo.delete(x); }
      if (!rooms.has(room.code)) continue;
      broadcast(room, lobbyMsg(room));
    }
  }
}, 1000 / 30);

// Joueurs déconnectés depuis plus de 60 s : on libère leur place
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) for (const x of [...r.clients]) if (x.gone && now - x.gone > 60000) { leave(x); if (wss.clientsInfo) wss.clientsInfo.delete(x); } }, 5000);

// Anti-flood + maintien des connexions (Render coupe les connexions inactives)
setInterval(() => { if (wss.clientsInfo) for (const c of wss.clientsInfo) c.msgs = 0; }, 1000);
setInterval(() => {
  if (!wss.clientsInfo) return;
  for (const c of wss.clientsInfo) {
    if (!c.alive) { try { c.ws.terminate(); } catch (e) { /* déjà fermé */ } continue; }
    c.alive = false; try { c.ws.ping(); } catch (e) { /* ignore */ }
  }
}, 25000);

store.init().catch(e => { console.error('Base de données injoignable, passage en mémoire :', e.message); store = makeStore.memory(); return store.init(); })
  .then(names => { for (const [k, t] of names) if (!NAMES.has(k)) NAMES.set(k, t); console.log('Sauvegarde : ' + store.kind + ' (' + NAMES.size + ' pseudos)'); });
server.listen(PORT, () => console.log('Valombre en ligne sur le port ' + PORT));
