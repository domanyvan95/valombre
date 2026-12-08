// Valombre — sauvegarde des pseudos et du classement.
// Avec la variable d'environnement DATABASE_URL (PostgreSQL, ex. Neon) : tout est gardé pour toujours.
// Sans elle : tout reste en mémoire (remis à zéro quand le serveur redémarre).
'use strict';

// victoire = 10 vagues de plus ; la difficulté multiplie (Normal ×1, Difficile ×1,5, Cauchemar ×2)
const rank = r => Math.round((r.wave + (r.win ? 10 : 0)) * (1 + .5 * (r.diff || 0))) * 1e6 + Math.min(999999, r.kills);

function memoryStore() {
  const names = new Map(), best = new Map();
  return {
    kind: 'mémoire',
    async init() { return names; },
    async saveName() { /* déjà dans la Map */ },
    async addScore(r) {
      const id = r.world + '|' + r.mode + '|' + r.k, old = best.get(id);
      if (!old || rank(r) > old.score) best.set(id, Object.assign({}, r, { score: rank(r), at: Date.now() }));
    },
    async top(world, mode) {
      return [...best.values()].filter(r => r.world === world && r.mode === mode).sort((a, b) => b.score - a.score || a.time - b.time).slice(0, 10)
        .map(({ name, heroes, players, wave, kills, time, win, diff }) => ({ name, heroes, players, wave, kills, time, win, diff: diff || 0 }));
    },
  };
}

function pgStore(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }, max: 4 });
  pool.on('error', e => console.error('Base de données :', e.message));
  return {
    kind: 'PostgreSQL',
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS vo_names (k TEXT PRIMARY KEY, name TEXT NOT NULL, token TEXT NOT NULL, updated TIMESTAMPTZ NOT NULL DEFAULT now())`);
      await pool.query(`CREATE TABLE IF NOT EXISTS vo_best (world TEXT NOT NULL, mode TEXT NOT NULL, k TEXT NOT NULL, name TEXT NOT NULL, heroes TEXT NOT NULL, players INT NOT NULL,
        wave INT NOT NULL, kills INT NOT NULL, time INT NOT NULL, win BOOLEAN NOT NULL, score BIGINT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (world, mode, k))`);
      await pool.query('ALTER TABLE vo_best ADD COLUMN IF NOT EXISTS diff INT NOT NULL DEFAULT 0');
      const names = new Map();
      for (const row of (await pool.query('SELECT k, token FROM vo_names')).rows) names.set(row.k, row.token);
      return names;
    },
    async saveName(k, name, token) {
      await pool.query('DELETE FROM vo_names WHERE token = $1 AND k <> $2', [token, k]);
      await pool.query(`INSERT INTO vo_names (k, name, token) VALUES ($1, $2, $3)
        ON CONFLICT (k) DO UPDATE SET name = EXCLUDED.name, token = EXCLUDED.token, updated = now()`, [k, name, token]);
    },
    async addScore(r) {
      await pool.query(`INSERT INTO vo_best (world, mode, k, name, heroes, players, wave, kills, time, win, score, diff) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (world, mode, k) DO UPDATE SET name = EXCLUDED.name, heroes = EXCLUDED.heroes, players = EXCLUDED.players, wave = EXCLUDED.wave,
        kills = EXCLUDED.kills, time = EXCLUDED.time, win = EXCLUDED.win, score = EXCLUDED.score, diff = EXCLUDED.diff, at = now() WHERE EXCLUDED.score > vo_best.score`,
      [r.world, r.mode, r.k, r.name, r.heroes, r.players, r.wave, r.kills, r.time, r.win, rank(r), r.diff || 0]);
    },
    async top(world, mode) {
      const q = await pool.query('SELECT name, heroes, players, wave, kills, time, win, diff FROM vo_best WHERE world = $1 AND mode = $2 ORDER BY score DESC, time ASC LIMIT 10', [world, mode]);
      return q.rows;
    },
  };
}

module.exports = makeStore;
makeStore.memory = memoryStore;
function makeStore() {
  const url = process.env.DATABASE_URL;
  if (url) { try { return pgStore(url); } catch (e) { console.error('PostgreSQL indisponible, passage en mémoire :', e.message); } }
  return memoryStore();
};
