// 온라인 맵: 올리기, 검사, 한도, 목록(정렬, 차단, 숨김, 정지), 좋아요, 플레이, 지우기, 신고와 관리 숨기기, 계정 지우기
import { describe, it, expect } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { api, signup } from './helpers.js';

// 시험마다 다른 게임 이름 (목록은 게임마다 따로라서 서로 섞이지 않는다)
const newGame = (prefix = 'm') => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
// 블록 n개짜리 맵. seed 가 다르면 다른 맵이 된다.
const mapOf = (n = 3, seed = 0, extra = {}) => ({ cells: Array.from({ length: n }, (_, i) => [i, seed % 40, 1 + (i % 9)]), song: 2, colors: 1, ...extra });
const upload = (user, game, map) => api(`/maps/${game}`, { method: 'POST', token: user.token, body: map });
const list = (user, game, query = '') => api(`/maps/${game}${query}`, { token: user.token });
const one = (user, game, id) => api(`/maps/${game}/${id}`, { token: user.token });
const like = (user, game, id, on = true) => api(`/maps/${game}/${id}/like`, { method: on ? 'POST' : 'DELETE', token: user.token });
const play = (user, game, id) => api(`/maps/${game}/${id}/play`, { method: 'POST', token: user.token });
const suspend = id => env.DB.prepare('UPDATE users SET suspended_at = ? WHERE id = ?').bind(Date.now(), id).run();
const forgetUploads = user => env.DB.prepare('DELETE FROM throttle WHERE key = ?').bind(`map-upload:${user.id}`).run();
const count = async (sql, ...binds) => (await env.DB.prepare(sql).bind(...binds).first()).n;

const BASE = 'https://net.test';
const admin = (path, { token, method = 'GET', body } = {}) => SELF.fetch(`${BASE}/admin${path}`, {
  method,
  headers: {
    'CF-Connecting-IP': '10.201.0.1', ...(token ? { Cookie: `net_admin=${token}` } : {}), ...(method !== 'GET' ? { Origin: BASE } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  },
  body: body === undefined ? undefined : JSON.stringify(body),
});
async function adminLogin() {
  const res = await admin('/login', { method: 'POST', body: { password: env.ADMIN_PASSWORD } });
  if (res.status !== 200) throw Error(`admin login ${res.status}`);
  return /net_admin=([^;]*)/.exec(res.headers.get('Set-Cookie'))[1];
}

describe('uploading a map', () => {
  it('stores the map with cells sorted, numbers each person\'s maps from 1, and gives it back with its data', async () => {
    const a = await signup(), b = await signup(), g = newGame();
    const first = await upload(a, g, { cells: [[5, 0, 3], [0, 2, 7], [0, 1, 7]], song: 4, colors: 2 });
    expect(first.status).toBe(201);
    expect(first.data.map).toMatchObject({
      number: 1, maker: { id: a.id, nickname: a.nickname }, song: 4, colors: 2, blocks: 3, plays: 0, likes: 0, liked: false, mine: true,
    });
    expect(first.data.map.created).toBeGreaterThan(0);
    expect((await upload(a, g, mapOf(4))).data.map.number).toBe(2);
    expect((await upload(b, g, mapOf(4))).data.map.number).toBe(1); // 번호는 사람마다 따로, 남과 같은 맵은 올려도 된다
    expect((await upload(a, newGame(), mapOf(4))).data.map.number).toBe(1); // 게임마다 따로

    const got = await one(b, g, first.data.map.id);
    expect(got.status).toBe(200);
    expect(got.data.map).toMatchObject({ id: first.data.map.id, number: 1, maker: { id: a.id, nickname: a.nickname }, mine: false, liked: false });
    expect(got.data.map.data).toEqual({ cells: [[0, 1, 7], [0, 2, 7], [5, 0, 3]], song: 4, colors: 2 });
  });

  it('takes only whole numbers in the editor\'s shape: no strings, decimals, extra keys or nested objects', async () => {
    const a = await signup(), g = newGame();
    const bads = [
      {}, [], { cells: [[0, 0, 1]], song: 0 }, { cells: [[0, 0, 1]], song: 0, colors: 0, title: '내 맵' },
      { cells: [[0, 0, 1]], song: '1', colors: 0 }, { cells: [[0, 0, 1]], song: 0.5, colors: 0 }, { cells: [[0, 0, 1]], song: 100, colors: 0 },
      { cells: [[0, 0, 1]], song: 0, colors: -1 }, { cells: [[0, 0, 1]], song: 0, colors: { x: 1 } }, { cells: 'abc', song: 0, colors: 0 },
      { cells: [[0, 0, '1']], song: 0, colors: 0 }, { cells: [[0, 0, 1.5]], song: 0, colors: 0 }, { cells: [[0, 0]], song: 0, colors: 0 },
      { cells: [[0, 0, 1, 2]], song: 0, colors: 0 }, { cells: [{ c: 0, r: 0, id: 1 }], song: 0, colors: 0 }, { cells: [[0, 0, [1]]], song: 0, colors: 0 },
      { cells: [[400, 0, 1]], song: 0, colors: 0 }, { cells: [[0, 40, 1]], song: 0, colors: 0 }, { cells: [[-1, 0, 1]], song: 0, colors: 0 },
      { cells: [[0, 0, 0]], song: 0, colors: 0 }, { cells: [[0, 0, 10000]], song: 0, colors: 0 }, { cells: [[0, 0, null]], song: 0, colors: 0 },
      { cells: [[3, 3, 1], [3, 3, 2]], song: 0, colors: 0 }, // 한 자리에 블록 두 개
      { cells: Array.from({ length: 6001 }, (_, i) => [i % 400, Math.floor(i / 400), 1]), song: 0, colors: 0 },
    ];
    for (const bad of bads) {
      const res = await upload(a, g, bad);
      expect(res.status, JSON.stringify(bad).slice(0, 80)).toBe(400);
      expect(res.data, JSON.stringify(bad).slice(0, 80)).toEqual({ error: 'bad-map' });
    }
    expect((await upload(a, g, { cells: [], song: 0, colors: 0 })).data).toEqual({ error: 'empty-map' });
    // 가장 큰 맵 (블록 6000개, 끝 번호들)은 된다 (JSON 이 64KB 보다 크다)
    const big = { cells: Array.from({ length: 6000 }, (_, i) => [399 - (i % 400), 39 - Math.floor(i / 400), 9999]), song: 99, colors: 99 };
    expect(JSON.stringify(big).length).toBeGreaterThan(64 * 1024);
    const ok = await upload(a, g, big);
    expect(ok.status).toBe(201);
    expect(ok.data.map.blocks).toBe(6000);
    // 96KB 를 넘는 몸은 읽지 않는다
    expect((await upload(a, g, { cells: [[0, 0, 1]], song: 0, colors: 0, pad: 'x'.repeat(100 * 1024) })).data).toEqual({ error: 'too-big' });
    expect((await api(`/maps/${g}`, { method: 'POST', body: mapOf() })).status).toBe(401);
    expect((await upload(a, 'Bad Game', mapOf())).data).toEqual({ error: 'bad-game' });
    expect(await count('SELECT count(*) AS n FROM maps WHERE user_id = ?', a.id)).toBe(1);
  });

  it('refuses the same map twice from the same person (409 same-map), even with the cells in another order', async () => {
    const a = await signup(), g = newGame();
    const first = (await upload(a, g, { cells: [[1, 0, 1], [2, 0, 2]], song: 0, colors: 0 })).data.map;
    const again = await upload(a, g, { cells: [[2, 0, 2], [1, 0, 1]], song: 0, colors: 0 });
    expect(again.status).toBe(409);
    expect(again.data).toEqual({ error: 'same-map', id: first.id, number: 1 });
    // 노래나 색이 다르면 다른 맵
    expect((await upload(a, g, { cells: [[1, 0, 1], [2, 0, 2]], song: 1, colors: 0 })).status).toBe(201);
  });

  it('keeps 20 maps per person per game (hidden ones count), frees a place when one is deleted, and limits uploads to 10 an hour', async () => {
    const a = await signup(), g = newGame();
    for (let i = 0; i < 10; i++) expect((await upload(a, g, mapOf(2, i))).status).toBe(201);
    const rate = await upload(a, g, mapOf(2, 10));
    expect(rate.status).toBe(429);
    expect(rate.data).toEqual({ error: 'rate' });
    await forgetUploads(a);
    for (let i = 10; i < 20; i++) expect((await upload(a, g, mapOf(2, i))).status).toBe(201);
    await forgetUploads(a);
    await env.DB.prepare('UPDATE maps SET hidden_at = 1 WHERE user_id = ? AND game = ? AND number = 3').bind(a.id, g).run();
    const full = await upload(a, g, mapOf(2, 21));
    expect(full.status).toBe(409);
    expect(full.data).toEqual({ error: 'map-limit', max: 20 });
    expect((await upload(a, newGame(), mapOf(2, 21))).status).toBe(201); // 다른 게임은 따로

    const mine = (await api(`/maps/${g}/mine`, { token: a.token })).data;
    expect(mine.max).toBe(20);
    expect(mine.maps.map(m => m.number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(mine.maps.filter(m => m.hidden).map(m => m.number)).toEqual([3]);
    expect(mine.maps[0]).toMatchObject({ mine: true, liked: false, maker: { id: a.id, nickname: a.nickname }, hidden: false });

    // 숨겨진 맵(#3)을 지우면 자리가 난다. 번호는 가장 큰 번호 + 1
    const hidden = mine.maps.find(m => m.number === 3);
    expect((await api(`/maps/${g}/${hidden.id}`, { method: 'DELETE', token: a.token })).data).toEqual({ ok: true });
    const next = await upload(a, g, mapOf(2, 22));
    expect(next.status).toBe(201);
    expect(next.data.map.number).toBe(21);
  });
});

describe('the map list', () => {
  it('sorts by new, likes and plays, marks my maps and the ones I liked, and pages 20 at a time', async () => {
    const g = newGame();
    const [a, b, c, d] = await Promise.all([signup(), signup(), signup(), signup()]);
    const ma = (await upload(a, g, mapOf(3, 1))).data.map;
    const mb = (await upload(b, g, mapOf(3, 2))).data.map;
    const mc = (await upload(c, g, mapOf(3, 3))).data.map;
    // 좋아요: mb 2개, ma 1개. 플레이: mc 2번, mb 1번
    await like(a, g, mb.id); await like(c, g, mb.id); await like(d, g, ma.id);
    await play(a, g, mc.id); await play(b, g, mc.id); await play(d, g, mb.id);

    const fresh = (await list(d, g)).data;
    expect(fresh).toMatchObject({ sort: 'new', page: 0, more: false });
    expect(fresh.maps.map(m => m.id)).toEqual([mc.id, mb.id, ma.id]);
    expect(fresh.maps[2]).toEqual({
      id: ma.id, number: 1, maker: { id: a.id, nickname: a.nickname }, song: 2, colors: 1, blocks: 3, plays: 0, likes: 1,
      created: ma.created, liked: true, mine: false,
    });
    expect(fresh.maps.map(m => m.data)).toEqual([undefined, undefined, undefined]); // 목록에는 맵 데이터가 없다
    expect((await list(d, g, '?sort=likes')).data.maps.map(m => [m.id, m.likes])).toEqual([[mb.id, 2], [ma.id, 1], [mc.id, 0]]);
    expect((await list(d, g, '?sort=plays')).data.maps.map(m => [m.id, m.plays])).toEqual([[mc.id, 2], [mb.id, 1], [ma.id, 0]]);
    const mineFlags = (await list(a, g)).data.maps.map(m => [m.id, m.mine, m.liked]);
    expect(mineFlags).toEqual([[mc.id, false, false], [mb.id, false, true], [ma.id, true, false]]);

    expect((await list(d, g, '?sort=coins')).data).toEqual({ error: 'bad-sort' });
    for (const page of ['-1', '1.5', 'x', '50']) expect((await list(d, g, `?page=${page}`)).data, page).toEqual({ error: 'bad-page' });
    expect((await api(`/maps/${g}`)).status).toBe(401);

    // 한 쪽에 20개 (맵 21개: early 가 먼저 1개, many 가 20개)
    const early = await signup(), many = await signup(), g2 = newGame();
    const oldest = (await upload(early, g2, mapOf(1, 0))).data.map;
    for (let i = 0; i < 10; i++) await upload(many, g2, mapOf(1, i));
    await forgetUploads(many);
    for (let i = 10; i < 20; i++) await upload(many, g2, mapOf(1, i));
    const p0 = (await list(d, g2)).data, p1 = (await list(d, g2, '?page=1')).data;
    expect([p0.maps.length, p0.more, p1.maps.length, p1.more, p1.page]).toEqual([20, true, 1, false, 1]);
    expect(p1.maps[0].id).toBe(oldest.id); // 가장 먼저 올린 것이 맨 끝
    expect(new Set([...p0.maps, ...p1.maps].map(m => m.id)).size).toBe(21);
  });

  it('leaves out hidden maps, suspended makers, and people I blocked or who blocked me (also for getting one)', async () => {
    const g = newGame();
    const [me, hiddenMaker, bad, blockedByMe, blocksMe, fine] = await Promise.all([signup(), signup(), signup(), signup(), signup(), signup()]);
    const maps = {};
    for (const [name, user] of Object.entries({ hiddenMaker, bad, blockedByMe, blocksMe, fine })) maps[name] = (await upload(user, g, mapOf(2, 5))).data.map;
    await env.DB.prepare('UPDATE maps SET hidden_at = ? WHERE id = ?').bind(Date.now(), maps.hiddenMaker.id).run();
    await suspend(bad.id);
    await api(`/blocks/${blockedByMe.id}`, { method: 'POST', token: me.token });
    await api(`/blocks/${me.id}`, { method: 'POST', token: blocksMe.token });

    for (const sort of ['new', 'likes', 'plays']) {
      expect((await list(me, g, `?sort=${sort}`)).data.maps.map(m => m.id), sort).toEqual([maps.fine.id]);
    }
    for (const name of ['hiddenMaker', 'bad', 'blockedByMe', 'blocksMe']) {
      expect((await one(me, g, maps[name].id)).data, name).toEqual({ error: 'not-found' });
      expect((await play(me, g, maps[name].id)).status, name).toBe(404);
      expect((await like(me, g, maps[name].id)).status, name).toBe(404);
    }
    // 다른 사람에게는 차단한 사이의 맵이 보인다
    expect((await list(fine, g)).data.maps.map(m => m.id).sort()).toEqual([maps.blockedByMe.id, maps.blocksMe.id, maps.fine.id].sort());
    // 다른 게임 이름, 없는 번호, 숫자가 아닌 번호는 404
    expect((await one(me, newGame(), maps.fine.id)).status).toBe(404);
    expect((await one(me, g, 999999999)).status).toBe(404);
    expect((await one(me, g, 'abc')).status).toBe(404);
    expect((await api(`/maps/${g}/mine`, { method: 'DELETE', token: me.token })).status).toBe(404);
    // 브라우저가 먼저 묻는 OPTIONS 에도 CORS 로 답한다 (예전 서버는 모르는 길이라 CORS 없는 404)
    for (const path of [`/maps/${g}`, `/maps/${g}/mine`, `/maps/${g}/7`, `/maps/${g}/7/like`, `/maps/${g}/7/play`]) {
      const res = await SELF.fetch(`${BASE}${path}`, { method: 'OPTIONS', headers: { Origin: 'https://seonn.dev', 'Access-Control-Request-Method': 'POST' } });
      expect(res.status, path).toBe(204);
      expect(res.headers.get('Access-Control-Allow-Origin'), path).toBe('https://seonn.dev');
    }
  });
});

describe('likes, plays and deleting', () => {
  it('counts one like per person (and none on my own map) and lets it be taken back', async () => {
    const a = await signup(), b = await signup(), c = await signup(), g = newGame();
    const m = (await upload(a, g, mapOf())).data.map;
    expect((await like(b, g, m.id)).data).toEqual({ liked: true, likes: 1 });
    expect((await like(b, g, m.id)).data).toEqual({ liked: true, likes: 1 }); // 두 번 눌러도 1
    expect((await like(c, g, m.id)).data).toEqual({ liked: true, likes: 2 });
    expect((await like(b, g, m.id, false)).data).toEqual({ liked: false, likes: 1 });
    expect((await like(b, g, m.id, false)).data).toEqual({ liked: false, likes: 1 }); // 두 번 취소해도 그대로
    const own = await like(a, g, m.id);
    expect(own.status).toBe(400);
    expect(own.data).toEqual({ error: 'own-map' });
    expect((await one(c, g, m.id)).data.map).toMatchObject({ likes: 1, liked: true });
    expect(await count('SELECT count(*) AS n FROM map_likes WHERE map_id = ?', m.id)).toBe(1);
  });

  it('counts a play once per person and never for the maker', async () => {
    const a = await signup(), b = await signup(), c = await signup(), g = newGame();
    const m = (await upload(a, g, mapOf())).data.map;
    expect((await play(b, g, m.id)).data).toEqual({ counted: true, plays: 1 });
    expect((await play(b, g, m.id)).data).toEqual({ counted: false, plays: 1 });
    expect((await play(a, g, m.id)).data).toEqual({ counted: false, plays: 1 });
    expect((await play(c, g, m.id)).data).toEqual({ counted: true, plays: 2 });
    expect((await one(a, g, m.id)).data.map.plays).toBe(2);
  });

  it('lets only the maker delete a map, and takes its likes and plays with it', async () => {
    const a = await signup(), b = await signup(), g = newGame();
    const m = (await upload(a, g, mapOf())).data.map;
    await like(b, g, m.id); await play(b, g, m.id);
    const other = await api(`/maps/${g}/${m.id}`, { method: 'DELETE', token: b.token });
    expect(other.status).toBe(403);
    expect(other.data).toEqual({ error: 'not-owner' });
    expect((await api(`/maps/${newGame()}/${m.id}`, { method: 'DELETE', token: a.token })).status).toBe(404); // 다른 게임 이름
    expect((await api(`/maps/${g}/${m.id}`, { method: 'DELETE', token: a.token })).data).toEqual({ ok: true });
    expect((await one(b, g, m.id)).status).toBe(404);
    expect((await api(`/maps/${g}/${m.id}`, { method: 'DELETE', token: a.token })).status).toBe(404);
    expect(await count('SELECT count(*) AS n FROM map_likes WHERE map_id = ?', m.id)).toBe(0);
    expect(await count('SELECT count(*) AS n FROM map_plays WHERE map_id = ?', m.id)).toBe(0);
    // 지운 맵과 똑같은 맵은 다시 올릴 수 있다
    expect((await upload(a, g, mapOf())).status).toBe(201);
  });
});

describe('reporting a map', () => {
  it('goes into the report list with the map, and the admin can look at it, hide it (closing its reports) and show it again', async () => {
    const token = await adminLogin();
    const maker = await signup(), reporter = await signup(), other = await signup(), g = newGame();
    const m = (await upload(maker, g, { cells: [[0, 0, 4], [1, 0, 4], [1, 1, 8]], song: 5, colors: 3 })).data.map;
    await like(other, g, m.id);
    // 신고 대상은 그 맵을 만든 사람이어야 한다
    expect((await api('/reports', { method: 'POST', token: reporter.token, body: { target: other.id, context: { kind: 'map', game: g, map: m.id } } })).status).toBe(404);
    expect((await api('/reports', { method: 'POST', token: reporter.token, body: { target: maker.id, context: { kind: 'map', game: newGame(), map: m.id } } })).status).toBe(404);
    expect((await api('/reports', { method: 'POST', token: reporter.token, body: { target: maker.id, context: { kind: 'map', game: g, map: 'x' } } })).data).toEqual({ error: 'bad-map' });
    const r = await api('/reports', { method: 'POST', token: reporter.token, body: { target: maker.id, context: { kind: 'map', game: g, map: m.id }, reason: '이상한 그림' } });
    expect(r.status).toBe(201);
    const r2 = await api('/reports', { method: 'POST', token: other.token, body: { target: maker.id, context: { kind: 'map', game: g, map: m.id } } });

    const reports = await (await admin('/api/reports', { token })).json();
    const report = reports.reports.find(x => x.id === r.data.id);
    expect(report).toMatchObject({
      reporter: { id: reporter.id }, target: { id: maker.id }, reason: '이상한 그림', context: { kind: 'map', game: g, map: m.id },
      evidence: { nickname: maker.nickname, map: { id: m.id, game: g, number: 1, blocks: 3, song: 5, colors: 3, likes: 1, plays: 0 } },
    });
    const view = await (await admin(`/api/maps/${m.id}`, { token })).json();
    expect(view.map).toMatchObject({
      id: m.id, game: g, number: 1, maker: { id: maker.id, nickname: maker.nickname, suspended: false }, blocks: 3, likes: 1, hidden: false,
      cells: [[0, 0, 4], [1, 0, 4], [1, 1, 8]],
    });
    expect((await admin('/api/maps/999999999', { token })).status).toBe(404);
    expect((await admin(`/api/maps/${m.id}`)).status).toBe(401);
    const page = await (await admin('', { token })).text();
    expect(page).toContain('맵 숨기기');

    expect(await (await admin(`/api/maps/${m.id}/hide`, { token, method: 'POST', body: { reason: '나쁜 그림' } })).json()).toEqual({ ok: true });
    expect((await list(reporter, g)).data.maps).toEqual([]);
    expect((await one(other, g, m.id)).status).toBe(404);
    expect((await one(maker, g, m.id)).status).toBe(404); // 만든 사람도 받을 수 없고, 내 맵 목록에 hidden 으로 나온다
    expect((await api(`/maps/${g}/mine`, { token: maker.token })).data.maps[0]).toMatchObject({ id: m.id, hidden: true });
    const actioned = await (await admin('/api/reports?status=actioned', { token })).json();
    expect(actioned.reports.map(x => x.id)).toEqual(expect.arrayContaining([r.data.id, r2.data.id]));
    expect((await (await admin(`/api/maps/${m.id}`, { token })).json()).map.hidden).toBe(true);

    expect(await (await admin(`/api/maps/${m.id}/unhide`, { token, method: 'POST', body: {} })).json()).toEqual({ ok: true });
    expect((await list(reporter, g)).data.maps.map(x => x.id)).toEqual([m.id]);
    const audit = await env.DB.prepare("SELECT action, target_id, detail FROM admin_actions WHERE action IN ('hide-map', 'unhide-map') AND target_id = ? ORDER BY id").bind(maker.id).all();
    expect(audit.results).toEqual([
      { action: 'hide-map', target_id: maker.id, detail: `${g} #1 (맵 ${m.id}) 나쁜 그림` },
      { action: 'unhide-map', target_id: maker.id, detail: `${g} #1 (맵 ${m.id})` },
    ]);
    expect((await admin('/api/maps/999999999/hide', { token, method: 'POST', body: {} })).status).toBe(404);
  });
});

describe('deleting my account', () => {
  it('removes my maps with their likes and plays, and takes my likes off other people\'s maps', async () => {
    const a = await signup(), b = await signup(), g = newGame();
    const mine = (await upload(a, g, mapOf())).data.map;
    const theirs = (await upload(b, g, mapOf())).data.map;
    await like(b, g, mine.id); await play(b, g, mine.id);
    await like(a, g, theirs.id); await play(a, g, theirs.id);
    expect((await one(b, g, theirs.id)).data.map).toMatchObject({ likes: 1, plays: 1 });
    expect((await api('/auth/delete', { method: 'POST', token: a.token, body: { password: a.password } })).data).toEqual({ ok: true });
    expect(await count('SELECT count(*) AS n FROM maps WHERE user_id = ?', a.id)).toBe(0);
    expect(await count('SELECT count(*) AS n FROM map_likes WHERE user_id = ?1 OR map_id = ?2', a.id, mine.id)).toBe(0);
    expect(await count('SELECT count(*) AS n FROM map_plays WHERE user_id = ?1 OR map_id = ?2', a.id, mine.id)).toBe(0);
    expect((await one(b, g, theirs.id)).data.map).toMatchObject({ likes: 0, plays: 1 }); // 플레이 수는 그대로 둔다
    expect((await list(b, g)).data.maps.map(m => m.id)).toEqual([theirs.id]);
  });
});
