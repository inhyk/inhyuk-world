// Online maps (the designer's plan 4: "내가 만든 맵을 온라인으로 올릴 수 있게 해줘 (아빠 해주세요)").
// The map maker's map goes up to the shared server (Social.uploadMap) and anyone logged in can
// pick it from the list, play it, like it or report it. Maps carry no words: the list shows the
// maker's nickname from the server, their map number, the song, the block count, likes and plays.
// Until the server is deployed with the maps (services/net README "온라인 맵"), every call fails
// with 'no-maps' and the panel says so.
import {GAME} from './net.mjs';

const $ = id => document.getElementById(id);
const panel = $('maps');
const list = $('maps-list');
const note = $('maps-note');
let sort = 'new';
let page = 0;
let busy = false;
let playing = false; // an online map is being played: the list comes back after it
const reportArmed = new Set(); // maps whose 🚩 was pressed once (a second press reports)

const social = () => window.classicSocial?.social?.() ?? null;
const songName = index => window.classicEditor?.songName(index) ?? '';
const SORTS = {new: '새로 올린 맵', likes: '좋아요 많은 맵', plays: '많이 한 맵', mine: '내가 올린 맵'};

function say(text) {
  note.textContent = text;
}

function why(error) {
  if (error?.code === 'no-maps') return '온라인 맵은 게임 서버가 새 버전이 되면 쓸 수 있어. 아빠가 서버를 올려 주면 열려!';
  return error?.message || '서버에 연결하지 못했어. 인터넷을 확인해 줘.';
}

function needLogin() {
  if (social()) return false;
  window.classicSocial?.openLogin('로그인하면 온라인 맵을 올리고 할 수 있어!');
  return true;
}

function row(map) {
  const item = document.createElement('li');
  item.className = 'map-row';
  item.dataset.map = String(map.id);
  const info = document.createElement('div');
  info.className = 'map-info';
  const title = document.createElement('b');
  title.textContent = `${map.maker.nickname}의 맵 #${map.number}`;
  const meta = document.createElement('small');
  meta.textContent = `블록 ${map.blocks}개 · 노래 ${songName(map.song)} · ❤️ ${map.likes} · ▶ ${map.plays}${map.hidden ? ' · 숨겨짐' : ''}`;
  info.append(title, meta);
  const actions = document.createElement('div');
  actions.className = 'map-actions';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'buy';
  play.textContent = '▶ 해 보기';
  play.disabled = Boolean(map.hidden);
  play.addEventListener('click', () => playMap(map));
  actions.append(play);
  if (map.mine) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '🗑 지우기';
    remove.addEventListener('click', () => removeMap(map, remove));
    actions.append(remove);
  } else {
    const like = document.createElement('button');
    like.type = 'button';
    like.textContent = map.liked ? '❤️ 좋아요 취소' : '🤍 좋아요';
    like.addEventListener('click', () => likeMap(map));
    const report = document.createElement('button');
    report.type = 'button';
    report.textContent = reportArmed.has(map.id) ? '🚩 정말 신고?' : '🚩 신고';
    report.addEventListener('click', () => reportMap(map, report));
    actions.append(like, report);
  }
  item.append(info, actions);
  return item;
}

async function load() {
  for (const tab of panel.querySelectorAll('[data-sort]')) tab.classList.toggle('active', tab.dataset.sort === sort);
  $('maps-more').hidden = true;
  list.textContent = '';
  if (!social()) {
    say('로그인하면 다른 사람이 올린 맵을 할 수 있고, 내 맵도 올릴 수 있어.');
    return;
  }
  say('불러오는 중…');
  try {
    const data = sort === 'mine' ? await social().myMaps(GAME) : await social().maps(GAME, {sort, page});
    for (const map of data.maps) list.append(row(map));
    $('maps-more').hidden = !data.more;
    $('maps-page').textContent = sort === 'mine' ? '' : `${page + 1}쪽`;
    if (!data.maps.length) say(sort === 'mine' ? '아직 올린 맵이 없어. 맵 만들기에서 🌐 온라인에 올리기를 눌러 봐!' : '아직 올라온 맵이 없어. 첫 번째로 올려 봐!');
    else say(sort === 'mine' ? `내 맵 ${data.maps.length}개 (${data.max}개까지 올릴 수 있어)` : SORTS[sort]);
  } catch (error) {
    say(why(error));
  }
}

async function playMap(map) {
  if (busy || needLogin()) return;
  busy = true;
  say('맵을 받는 중…');
  try {
    const full = await social().map(GAME, map.id);
    social().playMap(GAME, map.id).catch(() => {});
    open(false);
    playing = true;
    window.classicEditor.playData(full.data);
  } catch (error) {
    say(error?.code === 'not-found' ? '이 맵은 이제 없어.' : why(error));
  }
  busy = false;
}

async function likeMap(map) {
  if (busy || needLogin()) return;
  busy = true;
  try {
    const result = map.liked ? await social().unlikeMap(GAME, map.id) : await social().likeMap(GAME, map.id);
    map.liked = result.liked;
    map.likes = result.likes;
    list.querySelector(`[data-map="${map.id}"]`)?.replaceWith(row(map));
  } catch (error) {
    say(why(error));
  }
  busy = false;
}

async function reportMap(map, button) {
  if (busy || needLogin()) return;
  if (!reportArmed.has(map.id)) {
    reportArmed.add(map.id);
    button.textContent = '🚩 정말 신고?';
    say('나쁜 그림이나 글자를 만든 맵이면 한 번 더 눌러 줘. 어른이 확인해.');
    return;
  }
  busy = true;
  try {
    await social().reportMap(GAME, map.id, map.maker.id, 'map');
    say('신고했어. 고마워! 어른이 확인할 거야.');
    button.disabled = true;
    button.textContent = '🚩 신고함';
  } catch (error) {
    say(why(error));
  }
  busy = false;
}

async function removeMap(map, button) {
  if (busy) return;
  if (button.dataset.armed !== '1') {
    button.dataset.armed = '1';
    button.textContent = '🗑 정말 지울까?';
    return;
  }
  busy = true;
  try {
    await social().deleteMap(GAME, map.id);
    list.querySelector(`[data-map="${map.id}"]`)?.remove();
    say(`맵 #${map.number}을 서버에서 지웠어. 내 컴퓨터의 맵은 그대로야.`);
  } catch (error) {
    say(why(error));
  }
  busy = false;
}

// 🌐 온라인에 올리기 in the map maker
async function upload() {
  if (needLogin()) return;
  const data = window.classicEditor.map();
  if (!data.cells.length) {
    window.classicEditor.say('빈 맵은 올릴 수 없어. 블록을 놓아 봐!');
    return;
  }
  window.classicEditor.say('온라인에 올리는 중…');
  try {
    const map = await social().uploadMap(GAME, data);
    window.classicEditor.say(`🌐 올렸어! 온라인 맵 #${map.number}. 다른 사람이 🌐 온라인 맵에서 할 수 있어.`);
  } catch (error) {
    if (error?.code === 'same-map') window.classicEditor.say(`이 맵은 벌써 올렸어 (#${error.map?.number ?? '?'}).`);
    else if (error?.code === 'map-limit') window.classicEditor.say(`온라인 맵은 ${error.max ?? 20}개까지야. 🌐 온라인 맵의 "내가 올린 맵"에서 하나 지우고 다시 올려 줘.`);
    else if (error?.code === 'rate') window.classicEditor.say('너무 많이 올렸어. 조금 뒤에 다시 해 줘.');
    else window.classicEditor.say(why(error));
  }
}

function open(show = true) {
  if (show && window.classicLiteLock?.('온라인 맵')) return;
  panel.hidden = !show;
  if (show) {
    page = 0;
    load();
  } else {
    $('canvas').focus();
  }
}

for (const tab of panel.querySelectorAll('[data-sort]')) {
  tab.addEventListener('click', () => {
    sort = tab.dataset.sort;
    page = 0;
    load();
  });
}
$('maps-more').addEventListener('click', () => {
  page++;
  load();
});
$('maps-close').addEventListener('click', () => open(false));
$('maps-open').addEventListener('click', () => open(true));
$('editor-upload').addEventListener('click', upload);
$('editor-online').addEventListener('click', () => {
  window.classicEditor.close();
  open(true);
});
window.addEventListener('classic-login', () => {
  if (!panel.hidden) load();
});
window.classicMaps = {
  open: () => open(true),
  close: () => open(false),
  isOpen: () => !panel.hidden,
  // back from an online map: the list again (true when it was one)
  afterPlay() {
    if (!playing) return false;
    playing = false;
    open(true);
    return true;
  },
};
