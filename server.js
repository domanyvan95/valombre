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
// Version du jeu (lue dans index.html) : les clients la comparent à la leur pour se mettre à jour tout seuls
const GAME_VERSION = (() => { try { const m = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').match(/const VERSION='([^']+)'/); return m ? m[1] : '?'; } catch (e) { return '?'; } })();
const PUBLIC_FILES = new Set(['/index.html', '/core.js', '/story.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/sw.js']);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const SPEEDS = [1, 1.5, 2, 3];
const MAX_PLAYERS = 4;

const server = http.createServer((req, res) => {
  let u = '/';
  try { u = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { /* url invalide */ }
  if (u === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (u === '/api/version') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ v: GAME_VERSION })); return; }
  if (u === '/api/top') { apiTop(req, res); return; }
  if (u === '/api/score' && req.method === 'POST') { apiScore(req, res); return; }
  if (u === '/api/save' && req.method === 'POST') { apiSave(req, res); return; }
  if (u === '/api/load' && req.method === 'POST') { apiLoad(req, res); return; }
  if (u === '/api/season' && req.method === 'POST') { apiSeason(req, res); return; }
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
const NAMES = new Map(), DISP = new Map(), ONLINE = new Map(); // ONLINE : clé du pseudo -> connexions ouvertes
const nameKey = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function keyOfToken(t) { for (const [kk, tt] of NAMES) if (tt === t) return kk; return null; }
function claimName(c, rawName, rawToken) {
  const name = String(rawName || '').replace(/\s+/g, ' ').trim(), token = String(rawToken || '');
  if (!/^[\p{L}\p{N} _-]{3,14}$/u.test(name)) return 'Ton pseudo doit faire 3 à 14 caractères (lettres, chiffres, espace, - ou _).';
  if (!/^[a-z0-9]{12,40}$/.test(token)) return 'Recharge la page puis réessaie.';
  // Pseudo définitif : un joueur qui a déjà un pseudo le garde (on ignore le nouveau nom demandé)
  const own = keyOfToken(token); if (own && own !== nameKey(name)) return claimName(c, DISP.get(own) || own, token);
  const k = nameKey(name), owner = NAMES.get(k);
  if (owner && owner !== token) return 'Le pseudo « ' + name + ' » est déjà pris. Choisis-en un autre.';
  for (const [kk, tt] of NAMES) if (tt === token && kk !== k) { NAMES.delete(kk); DISP.delete(kk); store.rename(kk, k).catch(e => console.error('rename', e.message)); }
  NAMES.set(k, token); DISP.set(k, name); if (c.nk && c.nk !== k) offline(c); c.name = name; c.token = token; if (c.ws) { c.nk = k; if (!ONLINE.has(k)) ONLINE.set(k, new Set()); ONLINE.get(k).add(c); } store.saveName(k, name, token).catch(e => console.error('saveName', e.message)); return null;
}

function offline(c) { const s = ONLINE.get(c.nk); if (s) { s.delete(c); if (!s.size) ONLINE.delete(c.nk); } c.nk = null; }
/* ---------- amis ---------- */
function friendStatus(k) { const s = ONLINE.get(k); if (!s || !s.size) return { st: 'off' }; for (const c of s) if (c.room) return { st: c.room.state === 'play' ? 'play' : 'lobby', code: c.room.state === 'lobby' && c.room.clients.length < MAX_PLAYERS ? c.room.code : null }; return { st: 'on' }; }
async function sendFriends(c) { if (!c.nk) return; try { const fs = await store.friendsOf(c.nk); send(c.ws, { t: 'friends', list: fs.map(f => Object.assign({ name: DISP.get(f) || f }, friendStatus(f))) }); } catch (e) { console.error('friends', e.message); } }
/* ---------- sauvegarde en ligne ---------- */
function readJson(req, max, cb) { let body = ''; req.on('data', d => { body += d; if (body.length > max) req.destroy(); }); req.on('end', () => { let m = null; try { m = JSON.parse(body); } catch (e) { /* invalide */ } cb(m); }); }
function authOf(m) { const name = String(m && m.name || '').replace(/\s+/g, ' ').trim(), token = String(m && m.token || ''), k = nameKey(name); return NAMES.get(k) === token && /^[a-z0-9]{12,40}$/.test(token) ? k : null; }
function apiSave(req, res) { readJson(req, 40000, m => { const k = authOf(m); if (!k) { json(res, 403, { err: 'Pseudo ou code incorrect' }); return; }
  const data = String(m.data || ''); try { JSON.parse(data); } catch (e) { json(res, 400, { err: 'Données invalides' }); return; }
  store.saveData(k, data).then(() => json(res, 200, { ok: 1 }), e => { console.error('save', e.message); json(res, 500, { err: 'Sauvegarde impossible' }); }); }); }
function apiLoad(req, res) { readJson(req, 2000, m => { const k = authOf(m); if (!k) { json(res, 403, { err: 'Pseudo ou code de sauvegarde incorrect' }); return; }
  store.loadData(k).then(d => json(res, 200, { data: d, name: DISP.get(k) || m.name }), e => { console.error('load', e.message); json(res, 500, { err: 'Chargement impossible' }); }); }); }
/* ---------- saisons : un classement par héros et par mois (heure de Paris) ---------- */
function seasonKey(off) { const p = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 7).split('-').map(Number); let y = p[0], mo = p[1] - off; while (mo < 1) { mo += 12; y--; } return y + '-' + String(mo).padStart(2, '0'); }
const SEASON_GOLD = [3000, 2000, 1000];
function apiSeason(req, res) { readJson(req, 2000, async m => { const k = authOf(m); if (!k) { json(res, 403, { err: 'Pseudo ou code incorrect' }); return; }
  const season = seasonKey(1);
  try { const places = []; for (const h of Core.HERO_IDS) { const L = await store.top('s' + season, 'h:' + h); const i = L.slice(0, 3).findIndex(r => nameKey(r.name) === k); if (i >= 0) places.push({ hero: h, pos: i + 1, gold: SEASON_GOLD[i] }); }
    const gold = places.reduce((a, p) => a + p.gold, 0); if (!gold) { json(res, 200, { season, gold: 0 }); return; }
    if (!(await store.claim(k, season))) { json(res, 200, { season, gold: 0, already: 1 }); return; }
    json(res, 200, { season, gold, places }); }
  catch (e) { console.error('season', e.message); json(res, 500, { err: 'Saison indisponible' }); } }); }
/* ---------- classement ---------- */
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(JSON.stringify(o)); };
const topCache = new Map();
async function apiTop(req, res) {
  const q = new URLSearchParams((req.url || '').split('?')[1] || ''), qw = q.get('world') || '';
  const qs = q.get('season') || '', qh = q.get('hero') || '';
  if (/^\d{4}-\d\d$/.test(qs) && Core.HERO_IDS.includes(qh)) { try { json(res, 200, { season: qs, hero: qh, store: store.kind, cur: seasonKey(0), list: await store.top('s' + qs, 'h:' + qh) }); } catch (e) { json(res, 500, { err: 'Classement indisponible' }); } return; }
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
    if (!owner) { const own = keyOfToken(token); if (own) { json(res, 403, { err: 'Pseudo définitif : ' + (DISP.get(own) || own) }); return; } claimName({}, name, token); }
    const parisDay = off => new Date(Date.now() - off * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    const daily = typeof m.daily === 'string' && (m.daily === parisDay(0) || m.daily === parisDay(1)) ? m.daily : null;
    const world = Core.WORLDS.some(w => w.id === m.world) ? m.world : null, wave = m.wave | 0, kills = m.kills | 0, time = m.time | 0, inf = !!m.inf, win = !!m.win && !inf, diff = cleanDiff(m.diff);
    if (!world || !Core.HERO_IDS.includes(m.hero) || wave < 1 || wave > (inf ? 999 : Core.LAST_WAVE) || time < (wave - 1) * 44 - 5 || time > 200000 || kills < 0 || kills > time * 40 + 100 || (win && wave !== Core.LAST_WAVE)) { json(res, 400, { err: 'Partie invalide' }); return; }
    if (!daily && !inf) recordScore({ world: 's' + seasonKey(0), diff, mode: 'h:' + m.hero, k, name, heroes: m.hero + '|' + world, players: 1, wave, kills, time, win, pts: Core.WORLDS.findIndex(w => w.id === world) * 35 + wave });
    recordScore({ world: daily ? 'd' + daily : world, diff, mode: daily ? 'daily' : inf ? 'inf' : 'solo', k, name, heroes: m.hero, players: 1, wave, kills, time, win }).then(() => json(res, 200, { ok: 1 }));
  });
}
function cleanName(n) { n = String(n || '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 14); return n || 'Joueur'; }
const cleanSkin = k => Math.max(0, Math.min(Core.SKINS.length - 1, k | 0));
const cleanDiff = d => Math.max(0, Math.min(2, d | 0));
function cleanHero(h) { return Core.HERO_IDS.includes(h) ? h : 'brakk'; }
function cleanMap(m) { return Core.WORLDS.some(w => w.id === m) ? m : (m === 'cendre' ? 'w2' : 'w1'); }
function lobbyMsg(room) {
  return { t: 'lobby', code: room.code, host: room.host, state: room.state, map: room.map, diff: room.diff, inf: room.inf ? 1 : 0, vs: room.vs ? 1 : 0, players: room.clients.map(c => ({ id: c.id, name: c.name, hero: c.hero, skin: c.skin | 0, team: c.team | 0 })) };
}
function broadcast(room, o) { const m = typeof o === 'string' ? o : JSON.stringify(o); for (const c of room.clients) send(c.ws, m); }

function leave(c) {
  const room = c.room; if (!room) return;
  c.room = null;
  room.clients = room.clients.filter(x => x !== c);
  if (room.games) for (const g of room.games) g.removePlayer(c.id);
  if (!room.clients.length) { rooms.delete(room.code); return; }
  if (room.host === c.id) room.host = room.clients[0].id;
  broadcast(room, lobbyMsg(room));
}
const gameOf = (room, c) => room && room.games ? room.games[room.vs ? c.team | 0 : 0] : null;
function startGame(room) {
  if (room.vs) { const n0 = room.clients.filter(c => !c.team).length; if (!n0 || n0 === room.clients.length) { const h = room.clients.find(c => c.id === room.host); if (h) send(h.ws, { t: 'err', msg: 'Mode Versus : il faut au moins un joueur dans chaque équipe.' }); return; } }
  const xmas = Core.isXmas(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }));
  room.games = room.vs ? [0, 1].map(() => Core.createGame(false, room.map, { diff: room.diff, vs: true, xmas })) : [Core.createGame(false, room.map, { diff: room.diff, inf: room.inf, xmas })];
  for (const c of room.clients) gameOf(room, c).addPlayer(c.id, c.name, c.hero, c.meta, c.skin);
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
      case 'friends': sendFriends(c); break;
      case 'addfriend': { if (!c.nk) break; const f = nameKey(String(m.name || '').replace(/\s+/g, ' ').trim()); if (!NAMES.has(f)) { send(ws, { t: 'err', msg: 'Aucun joueur ne s\'appelle « ' + String(m.name || '').slice(0, 14) + ' ».' }); break; } if (f === c.nk) break; store.addFriend(c.nk, f).then(() => sendFriends(c)).catch(() => {}); break; }
      case 'delfriend': { if (!c.nk) break; store.delFriend(c.nk, nameKey(String(m.name || ''))).then(() => sendFriends(c)).catch(() => {}); break; }
      case 'invite': { if (!c.room || c.room.state !== 'lobby' || (c.lastInv && Date.now() - c.lastInv < 2000)) break; c.lastInv = Date.now(); const s = ONLINE.get(nameKey(String(m.name || ''))); if (s) for (const x of s) if (!x.room) send(x.ws, { t: 'invited', from: c.name, code: c.room.code }); send(ws, { t: 'info', msg: s && s.size ? 'Invitation envoyée à ' + String(m.name).slice(0, 14) + ' !' : String(m.name).slice(0, 14) + ' n\'est pas en ligne.' }); break; }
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
        c.team = r.vs ? (r.clients.filter(x => x.team).length < r.clients.filter(x => !x.team).length ? 1 : 0) : 0;
        r.clients.push(c); c.room = r;
        send(ws, { t: 'you', id: c.id }); broadcast(r, lobbyMsg(r));
        break;
      }
      case 'hero': if (room && room.state === 'lobby') { c.hero = cleanHero(m.hero); if (m.skin !== undefined) c.skin = cleanSkin(m.skin); if (m.mast !== undefined && c.meta) c.meta.mast = Math.max(1, Math.min(10, m.mast | 0)); broadcast(room, lobbyMsg(room)); } break;
      case 'map': if (room && room.host === c.id && room.state === 'lobby') { room.map = cleanMap(m.m); if (m.diff !== undefined) room.diff = cleanDiff(m.diff); if (m.inf !== undefined) room.inf = !!m.inf;
        if (m.vs !== undefined && !!m.vs !== !!room.vs) { room.vs = !!m.vs; if (room.vs) { room.inf = false; room.clients.forEach((x, i) => { x.team = i % 2; }); } } broadcast(room, lobbyMsg(room)); } break;
      case 'team': if (room && room.state === 'lobby' && room.vs) { c.team = m.v ? 1 : 0; broadcast(room, lobbyMsg(room)); } break;
      case 'start': if (room && room.host === c.id && room.state === 'lobby') startGame(room); break;
      case 'in': if (gameOf(room, c)) gameOf(room, c).setInput(c.id, m.x, m.y); break;
      case 'pick': if (gameOf(room, c)) gameOf(room, c).choose(c.id, m.i | 0); break;
      case 'reroll': if (gameOf(room, c)) gameOf(room, c).reroll(c.id); break;
      case 'speed': if (room && room.host === c.id && SPEEDS.includes(m.v)) room.speed = m.v; break;
      case 'pause': if (room && room.host === c.id && room.state === 'play') room.paused = !!m.v; break;
      case 'dash': if (gameOf(room, c)) gameOf(room, c).dash(c.id); break;
      case 'skill': if (gameOf(room, c)) gameOf(room, c).skill(c.id); break;
      case 'emote': if (gameOf(room, c)) gameOf(room, c).emote(c.id, m.i | 0); break;
      case 'list': send(ws, { t: 'rooms', rooms: [...rooms.values()].filter(r => r.state === 'lobby' && r.clients.length < MAX_PLAYERS && !r.priv).slice(0, 12).map(r => { const h = r.clients.find(x => x.id === r.host); return { code: r.code, host: h ? h.name : '?', world: r.map, diff: r.diff, inf: r.inf ? 1 : 0, vs: r.vs ? 1 : 0, n: r.clients.length }; }) }); break;
      case 'resume': {
        if (room) return;
        const r = rooms.get(String(m.code || '').toUpperCase().trim()), tok = String(m.token || '');
        const oc = r && tok && r.clients.find(x => x.token === tok && x.gone);
        if (!oc) { send(ws, { t: 'err', msg: 'Impossible de reprendre la partie (elle est peut-être terminée).', resumeFail: true }); return; }
        if (wss.clientsInfo) wss.clientsInfo.delete(c);
        oc.ws = ws; oc.gone = 0; { const k = nameKey(oc.name || ''); if (NAMES.get(k) === oc.token) { oc.nk = k; if (!ONLINE.has(k)) ONLINE.set(k, new Set()); ONLINE.get(k).add(oc); } } oc.alive = true; c = oc; if (wss.clientsInfo) wss.clientsInfo.add(oc);
        if (gameOf(r, oc)) gameOf(r, oc).setAfk(oc.id, false);
        send(ws, { t: 'you', id: oc.id }); send(ws, lobbyMsg(r)); if (r.state === 'play') send(ws, { t: 'start', resumed: true });
        break;
      }
      case 'leave': leave(c); break;
      case 'ping': send(ws, { t: 'pong' }); break;
    }
  });
  ws.on('close', () => {
    if (c.ws === ws) offline(c);
    if (c.ws !== ws) return;
    const room = c.room;
    // en pleine partie : on garde la place du joueur 60 s pour qu'il puisse revenir
    if (room && room.state === 'play' && gameOf(room, c) && c.token) { c.gone = Date.now(); gameOf(room, c).setAfk(c.id, true); return; }
    leave(c); if (wss.clientsInfo) wss.clientsInfo.delete(c);
  });
  ws.on('error', () => {});
  wss.clientsInfo = wss.clientsInfo || new Set(); wss.clientsInfo.add(c);
});

// Simulation 30 fois par seconde, envoi de l'état 15 fois par seconde
const DT = 1 / 30;
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.state !== 'play' || !room.games) continue;
    const gs = room.games;
    if (!room.paused) { const n = Math.ceil(room.speed); for (let i = 0; i < n; i++) for (const g of gs) g.update(DT * room.speed / n); }
    if (room.vs) for (let t = 0; t < 2; t++) { const o = gs[t].G; if (o.sendOut > 0 && !gs[1 - t].G.over) { gs[1 - t].receive(o.sendOut); o.sendOut = 0; } }
    room.tick++;
    const anyOver = gs.some(g => g.G.over);
    if (room.tick % 2 === 0 || anyOver) gs.forEach((g, t) => {
      const s = g.snapshot(); s.sp = room.speed; s.pa = room.paused ? 1 : 0; s.h = room.host;
      if (room.vs) { const O = gs[1 - t].G; s.vs = [t, Math.max(1, O.wave), O.players.filter(p => !p.down).length, O.players.length, O.kills, g.G.sentTotal, g.G.recv]; }
      const body = JSON.stringify(s).slice(1);
      for (const c of room.clients) if (!room.vs || (c.team | 0) === t) send(c.ws, '{"t":"s","me":' + JSON.stringify(g.meState(c.id)) + ',' + body);
    });
    if (anyOver) {
      let winT = -1;
      if (room.vs) { const [A, B] = gs.map(g => g.G); winT = A.win ? 0 : B.win ? 1 : (A.over && !B.over) ? 1 : (B.over && !A.over) ? 0 : (A.wave !== B.wave ? (A.wave > B.wave ? 0 : 1) : (A.kills >= B.kills ? 0 : 1)); }
      gs.forEach((g, t) => { const G = g.G;
        if (!room.vs) { const names = G.players.map(p => p.name);
          recordScore({ world: Core.WORLDS[G.wi].id, diff: G.diff, mode: G.inf ? 'inf' : G.players.length > 1 ? 'team' : 'solo', k: names.map(nameKey).sort().join('+'), name: names.join(' · ').slice(0, 80), heroes: G.players.map(p => p.hero).join(','), players: G.players.length, wave: Math.max(1, G.wave), kills: G.kills, time: Math.floor(G.t), win: !!G.win }); }
        const O = room.vs ? gs[1 - t].G : null;
        const msg = JSON.stringify({ t: 'over', vs: room.vs ? 1 : 0, team: t, vsWin: room.vs ? (winT === t ? 1 : 0) : 0, opp: O ? { wave: Math.max(1, O.wave), kills: O.kills, names: O.players.map(p => p.name) } : null,
          diff: G.diff, inf: G.inf ? 1 : 0, gold: Math.floor(G.gold * (room.vs && winT === t ? 1.5 : 1)), win: G.win ? 1 : 0, world: Core.WORLDS[G.wi].name, zone: G.zone, time: Math.floor(G.t), wave: Math.max(1, G.wave), kills: G.kills, bosses: G.bossKills, elites: G.eliteKills, events: G.evUsed, gifts: G.gifts, players: G.players.map(p => ({ id: p.id, name: p.name, hero: p.hero, kills: p.kills, lvl: p.lvl, skin: p.skin, evos: Object.values(p.weapons).filter(w => w.evo).length, rep: g.report(p) })) });
        for (const c of room.clients) if (!room.vs || (c.team | 0) === t) send(c.ws, msg); });
      room.state = 'lobby'; room.games = null;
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
  .then(({ tokens, disp }) => { for (const [k, t] of tokens) if (!NAMES.has(k)) NAMES.set(k, t); for (const [k, n] of disp) if (!DISP.has(k)) DISP.set(k, n); console.log('Sauvegarde : ' + store.kind + ' (' + NAMES.size + ' pseudos)'); });
server.listen(PORT, () => console.log('Valombre en ligne sur le port ' + PORT));
