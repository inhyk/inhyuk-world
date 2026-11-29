// 온라인 맵: 게임의 맵 만들기에서 만든 맵을 올리고, 다른 사람이 목록에서 골라 해 보고, 좋아요를 누른다 (2026-11-29, Dash CLASSIC).
// - 맵 데이터는 { cells: [[c, r, id], ...], song, colors } 숫자뿐이다. 제목이나 설명 같은 사람이 쓴 글은 받지 않고,
//   글자열, 소수, 다른 키가 있으면 400 'bad-map'. 서버는 블록 번호(id)의 뜻을 모른다 (게임마다 다르다).
// - 목록에는 서버가 아는 만든 사람 닉네임, 그 사람의 맵 번호(#1, #2 ...), 노래 번호, 블록 수, 플레이 수, 좋아요 수, 올린 때만 나온다.
// - 정지된 계정의 맵, 관리자가 숨긴 맵, 나와 차단한 사이(어느 쪽이든)인 사람의 맵은 목록과 받기에서 빠진다(404 'not-found').
// - 신고는 POST /reports 의 context { kind: 'map', game, map } (social.js), 숨기기는 관리 페이지(admin.js).
import { json, fail, readJson, now } from './http.js';
import { requireUser, limit, sha256 } from './auth.js';
import { GAME_RE } from './rooms.js';

export const MAPS_PER_GAME = 20;          // 한 사람이 한 게임에 올려 둘 수 있는 맵 (숨긴 맵도 센다)
const UPLOADS_PER_HOUR = 10;              // 올리기는 한 사람이 1시간에 10번까지 (모든 게임 합쳐)
const LIKES_PER_MINUTE = 60;              // 좋아요 누르기와 취소는 1분에 60번까지
export const CELLS_MAX = 6000;
const COLUMNS = 400, ROWS = 40, BLOCK_MAX = 9999, CHOICE_MAX = 99;
// 블록 6000개면 JSON 이 84KB 쯤이라 다른 길(64KB)보다 크게 받는다.
const MAP_BODY_MAX = 96 * 1024;
const PAGE = 20;
const PAGES_MAX = 50;                     // 목록은 1000개(50쪽)까지만 넘겨 본다

// 줄 세우는 순서: 새로운 순, 좋아요 많은 순, 많이 해 본 순
const ORDERS = {
  new: 'm.id DESC',
  likes: 'm.likes DESC, m.plays DESC, m.id DESC',
  plays: 'm.plays DESC, m.likes DESC, m.id DESC',
};
export const MAP_SORTS = Object.keys(ORDERS);

function gameOf(params) {
  const game = String(params.game ?? '');
  if (!GAME_RE.test(game)) fail(400, 'bad-game');
  return game;
}

// 맵 번호. 숫자가 아니면 없는 맵과 똑같이 404.
export function mapIdOf(value) {
  const n = Number(value);
  if (!/^\d{1,15}$/.test(String(value ?? '')) || !Number.isSafeInteger(n) || n <= 0) fail(404, 'not-found');
  return n;
}

const whole = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

// 받은 맵을 검사하고 정리한다: cells 를 c, r 순으로 줄 세워서 같은 맵이면 같은 글자가 되게 한다.
// 빈 맵은 'empty-map', 나머지 잘못은 모두 'bad-map'.
export function cleanMap(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'bad-map');
  const keys = Object.keys(body);
  if (keys.length !== 3 || !['cells', 'song', 'colors'].every(k => keys.includes(k))) fail(400, 'bad-map');
  const { cells, song, colors } = body;
  if (!whole(song, 0, CHOICE_MAX) || !whole(colors, 0, CHOICE_MAX) || !Array.isArray(cells)) fail(400, 'bad-map');
  if (cells.length === 0) fail(400, 'empty-map');
  if (cells.length > CELLS_MAX) fail(400, 'bad-map');
  const seen = new Set();
  for (const cell of cells) {
    if (!Array.isArray(cell) || cell.length !== 3) fail(400, 'bad-map');
    const [c, r, id] = cell;
    if (!whole(c, 0, COLUMNS - 1) || !whole(r, 0, ROWS - 1) || !whole(id, 1, BLOCK_MAX)) fail(400, 'bad-map');
    const key = c * ROWS + r;
    if (seen.has(key)) fail(400, 'bad-map'); // 한 자리에 블록 두 개
    seen.add(key);
  }
  const sorted = cells.map(([c, r, id]) => [c, r, id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { cells: sorted, song, colors };
}

// 목록에 보여 줄 모양 (데이터 없이)
const item = (r, me) => ({
  id: r.id, number: r.number, maker: { id: r.user_id, nickname: r.nickname },
  song: r.song, colors: r.colors, blocks: r.blocks, plays: r.plays, likes: r.likes, created: r.created,
  liked: !!r.liked, mine: r.user_id === me.id,
});

// 남에게 보이는 맵 하나. 없거나, 다른 게임이거나, 숨겼거나, 만든 사람이 정지됐거나, 서로 차단한 사이면 null.
async function visibleMap(env, me, game, id, withData = false) {
  const row = await env.DB.prepare(`
    SELECT m.id, m.game, m.user_id, m.number, m.song, m.colors, m.blocks, m.plays, m.likes, m.created, ${withData ? 'm.data,' : ''} u.nickname,
      EXISTS (SELECT 1 FROM map_likes l WHERE l.map_id = m.id AND l.user_id = ?1) AS liked
    FROM maps m JOIN users u ON u.id = m.user_id
    WHERE m.id = ?2 AND m.game = ?3 AND m.hidden_at IS NULL AND u.suspended_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ?1 AND b.blocked_id = m.user_id) OR (b.blocked_id = ?1 AND b.blocker_id = m.user_id))`)
    .bind(me.id, id, game).first();
  return row ?? null;
}
async function mustSee(env, me, game, id, withData) {
  const row = await visibleMap(env, me, game, id, withData);
  if (!row) fail(404, 'not-found');
  return row;
}

// POST /maps/:game  몸 { cells, song, colors } → 201 { map }
// 409 'same-map' { id, number } (같은 사람이 똑같은 맵을 또 올림), 409 'map-limit' { max } (20개), 429 'rate' (1시간에 10번)
export async function upload(request, env, params) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const map = cleanMap(await readJson(request, MAP_BODY_MAX));
  const data = JSON.stringify(map);
  const hash = await sha256(data);
  await limit(env, `map-upload:${me.id}`, 60 * 60 * 1000, UPLOADS_PER_HOUR);

  const same = () => env.DB.prepare('SELECT id, number FROM maps WHERE user_id = ? AND game = ? AND hash = ?').bind(me.id, game, hash).first();
  const before = await same();
  if (before) fail(409, 'same-map', { id: before.id, number: before.number });
  // 20개 검사와 번호 매기기를 넣기와 한 문장으로 해서, 한꺼번에 몰려와도 20개를 넘지 않고 번호가 겹치지 않는다.
  // 번호는 그 사람의 그 게임 맵 중 가장 큰 번호 + 1 (지운 맵이 가장 큰 번호였으면 그 번호를 다시 쓴다).
  let row;
  try {
    row = await env.DB.prepare(`
      INSERT INTO maps (game, user_id, number, data, hash, song, colors, blocks, created)
      SELECT ?1, ?2, (SELECT coalesce(max(number), 0) + 1 FROM maps WHERE user_id = ?2 AND game = ?1), ?3, ?4, ?5, ?6, ?7, ?8
      WHERE (SELECT count(*) FROM maps WHERE user_id = ?2 AND game = ?1) < ?9
      RETURNING id, number, created`)
      .bind(game, me.id, data, hash, map.song, map.colors, map.cells.length, now(), MAPS_PER_GAME).first();
  } catch (error) {
    if (!/UNIQUE/i.test(String(error?.message))) throw error;
    const dup = await same();
    if (dup) fail(409, 'same-map', { id: dup.id, number: dup.number });
    throw error;
  }
  if (!row) fail(409, 'map-limit', { max: MAPS_PER_GAME });
  return json({
    map: item({ ...row, user_id: me.id, nickname: me.nickname, song: map.song, colors: map.colors, blocks: map.cells.length, plays: 0, likes: 0, liked: false }, me),
  }, 201);
}

// GET /maps/:game?sort=new|likes|plays&page=0 → { sort, page, maps: [...], more }  한 쪽에 20개
export async function list(request, env, params, url) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const sort = url.searchParams.get('sort') ?? 'new';
  if (!ORDERS[sort]) fail(400, 'bad-sort');
  const pageText = url.searchParams.get('page') ?? '0';
  const page = Number(pageText);
  if (!/^\d{1,4}$/.test(pageText) || page >= PAGES_MAX) fail(400, 'bad-page');
  const { results } = await env.DB.prepare(`
    SELECT m.id, m.user_id, m.number, m.song, m.colors, m.blocks, m.plays, m.likes, m.created, u.nickname,
      EXISTS (SELECT 1 FROM map_likes l WHERE l.map_id = m.id AND l.user_id = ?1) AS liked
    FROM maps m JOIN users u ON u.id = m.user_id
    WHERE m.game = ?2 AND m.hidden_at IS NULL AND u.suspended_at IS NULL
      AND m.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?1)
      AND m.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?1)
    ORDER BY ${ORDERS[sort]} LIMIT ?3 OFFSET ?4`)
    .bind(me.id, game, PAGE + 1, page * PAGE).all();
  return json({ sort, page, maps: results.slice(0, PAGE).map(r => item(r, me)), more: results.length > PAGE && page + 1 < PAGES_MAX });
}

// GET /maps/:game/mine → { maps: [... , hidden], max }  내가 올린 맵 (번호 순, 숨겨진 것도 hidden: true 로 나온다)
export async function mine(request, env, params) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const { results } = await env.DB.prepare(`
    SELECT id, user_id, number, song, colors, blocks, plays, likes, created, hidden_at FROM maps
    WHERE user_id = ? AND game = ? ORDER BY number`).bind(me.id, game).all();
  return json({
    maps: results.map(r => ({ ...item({ ...r, nickname: me.nickname, liked: false }, me), hidden: r.hidden_at !== null })),
    max: MAPS_PER_GAME,
  });
}

// GET /maps/:game/:id → { map: { ...목록 모양, data: { cells, song, colors } } }
export async function get(request, env, params) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const row = await mustSee(env, me, game, mapIdOf(params.id), true);
  return json({ map: { ...item(row, me), data: JSON.parse(row.data) } });
}

// POST /maps/:game/:id/play → { counted, plays }  사람마다 맵마다 한 번만 센다. 내 맵은 세지 않는다.
export async function play(request, env, params) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const row = await mustSee(env, me, game, mapIdOf(params.id));
  if (row.user_id === me.id) return json({ counted: false, plays: row.plays });
  const db = env.DB;
  const [inserted, , counted] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO map_plays (map_id, user_id, created) VALUES (?, ?, ?)').bind(row.id, me.id, now()),
    db.prepare('UPDATE maps SET plays = plays + 1 WHERE id = ? AND changes() > 0').bind(row.id),
    db.prepare('SELECT plays FROM maps WHERE id = ?').bind(row.id),
  ]);
  return json({ counted: inserted.meta.changes > 0, plays: counted.results[0]?.plays ?? row.plays });
}

// POST /maps/:game/:id/like → { liked: true, likes },  DELETE /maps/:game/:id/like → { liked: false, likes }
// 사람마다 맵마다 하나. 내 맵에는 400 'own-map'.
async function setLike(request, env, params, on) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const row = await mustSee(env, me, game, mapIdOf(params.id));
  if (row.user_id === me.id) fail(400, 'own-map');
  await limit(env, `map-like:${me.id}`, 60 * 1000, LIKES_PER_MINUTE);
  const db = env.DB;
  const [, , counted] = await db.batch([
    on ? db.prepare('INSERT OR IGNORE INTO map_likes (map_id, user_id, created) VALUES (?, ?, ?)').bind(row.id, me.id, now())
      : db.prepare('DELETE FROM map_likes WHERE map_id = ? AND user_id = ?').bind(row.id, me.id),
    db.prepare(`UPDATE maps SET likes = likes ${on ? '+' : '-'} 1 WHERE id = ? AND changes() > 0`).bind(row.id),
    db.prepare('SELECT likes FROM maps WHERE id = ?').bind(row.id),
  ]);
  return json({ liked: on, likes: counted.results[0]?.likes ?? row.likes });
}
export const like = (request, env, params) => setLike(request, env, params, true);
export const unlike = (request, env, params) => setLike(request, env, params, false);

// DELETE /maps/:game/:id → { ok }  만든 사람만 (403 'not-owner'). 숨겨진 내 맵도 지울 수 있다(자리가 빈다).
export async function remove(request, env, params) {
  const me = await requireUser(request, env);
  const game = gameOf(params);
  const id = mapIdOf(params.id);
  const row = await env.DB.prepare('SELECT user_id FROM maps WHERE id = ? AND game = ?').bind(id, game).first();
  if (!row) fail(404, 'not-found');
  if (row.user_id !== me.id) fail(403, 'not-owner');
  const db = env.DB;
  await db.batch([
    db.prepare('DELETE FROM map_likes WHERE map_id = ?').bind(id),
    db.prepare('DELETE FROM map_plays WHERE map_id = ?').bind(id),
    db.prepare('DELETE FROM maps WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

// 신고와 관리 페이지에 쓰는 맵 요약 (데이터 없이). 없으면 null.
export async function mapSummary(env, id) {
  return env.DB.prepare('SELECT id, game, user_id, number, song, colors, blocks, plays, likes, created, hidden_at FROM maps WHERE id = ?').bind(id).first();
}
