// Valombre — serveur de jeu en ligne (coopération, 4 joueurs max, salons à code)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const Core = require('./core.js');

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
  NAMES.set(k, token); c.name = name; c.token = token; return null;
}
function cleanName(n) { n = String(n || '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 14); return n || 'Joueur'; }
function cleanHero(h) { return Core.HERO_IDS.includes(h) ? h : 'brakk'; }
function cleanMap(m) { return Core.WORLDS.some(w => w.id === m) ? m : (m === 'cendre' ? 'w2' : 'w1'); }
function lobbyMsg(room) {
  return { t: 'lobby', code: room.code, host: room.host, state: room.state, map: room.map, players: room.clients.map(c => ({ id: c.id, name: c.name, hero: c.hero })) };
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
  room.game = Core.createGame(false, room.map);
  for (const c of room.clients) room.game.addPlayer(c.id, c.name, c.hero, c.meta);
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
        c.hero = cleanHero(m.hero); c.meta = Core.cleanMeta(m.meta);
        const r = { code: makeCode(), map: cleanMap(m.map), clients: [c], host: c.id, state: 'lobby', game: null, speed: 1, paused: false, tick: 0 };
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
        c.hero = cleanHero(m.hero); c.meta = Core.cleanMeta(m.meta);
        r.clients.push(c); c.room = r;
        send(ws, { t: 'you', id: c.id }); broadcast(r, lobbyMsg(r));
        break;
      }
      case 'hero': if (room && room.state === 'lobby') { c.hero = cleanHero(m.hero); broadcast(room, lobbyMsg(room)); } break;
      case 'map': if (room && room.host === c.id && room.state === 'lobby') { room.map = cleanMap(m.m); broadcast(room, lobbyMsg(room)); } break;
      case 'start': if (room && room.host === c.id && room.state === 'lobby') startGame(room); break;
      case 'in': if (room && room.game) room.game.setInput(c.id, m.x, m.y); break;
      case 'pick': if (room && room.game) room.game.choose(c.id, m.i | 0); break;
      case 'reroll': if (room && room.game) room.game.reroll(c.id); break;
      case 'speed': if (room && room.host === c.id && SPEEDS.includes(m.v)) room.speed = m.v; break;
      case 'pause': if (room && room.host === c.id && room.state === 'play') room.paused = !!m.v; break;
      case 'dash': if (room && room.game) room.game.dash(c.id); break;
      case 'emote': if (room && room.game) room.game.emote(c.id, m.i | 0); break;
      case 'list': send(ws, { t: 'rooms', rooms: [...rooms.values()].filter(r => r.state === 'lobby' && r.clients.length < MAX_PLAYERS && !r.priv).slice(0, 12).map(r => { const h = r.clients.find(x => x.id === r.host); return { code: r.code, host: h ? h.name : '?', world: r.map, n: r.clients.length }; }) }); break;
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
      broadcast(room, { t: 'over', gold: G.gold, win: G.win ? 1 : 0, world: Core.WORLDS[G.wi].name, zone: G.zone, time: Math.floor(G.t), wave: Math.max(1, G.wave), kills: G.kills, players: G.players.map(p => ({ name: p.name, hero: p.hero, kills: p.kills, lvl: p.lvl })) });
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

server.listen(PORT, () => console.log('Valombre en ligne sur le port ' + PORT));
