(() => {
'use strict';
// The page around the WebAssembly engine: level picker, song downloads,
// touch input and the hooks the engine calls (Module.classic*).
const VERSION = 'classic-original-16';
// [name, difficulty, song] for levels 1-100, written by levels/level-list.mjs
const CLASSIC_LEVELS = window.CLASSIC_LEVEL_LIST;
// groups in the level picker
const GROUPS = [[0, '1~15단계'], [15, '비밀 단계 16~20 · 코인으로 열려'], [20, '21단계'], [21, '새 단계 22~40 · 데몬 · 처음부터 열려 있어'], [40, '새 단계 41~100 · 익스트림 데몬'], [110, '마지막 레벨 · 탑 다음 · 가장 어려워']];
const DIFFICULTY_NAMES = {easy: '쉬움', normal: '보통', hard: '어려움', harder: '더 어려움', insane: '아주 어려움', demon: '데몬', extreme: '익스트림 데몬', secret: '비밀 단계'};
// secret levels 16-20 open at 10 to 50 coins (engine: Config::SECRET_COINS)
const SECRET_FIRST = 15;
const SECRET_COINS = [10, 20, 30, 40, 50];
const CUSTOM_LEVEL = CLASSIC_LEVELS.length;
const STATE_PLAYING = 2;

const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const play = document.getElementById('play');
const launcher = document.getElementById('launcher');
const choices = document.getElementById('choices');
const selectButton = document.getElementById('select');
const nowPlaying = document.getElementById('now-playing');
const params = new URLSearchParams(location.search);
const levelParameter = Number(params.get('level'));
let selected = Number.isInteger(levelParameter) && levelParameter >= 1 && levelParameter <= CLASSIC_LEVELS.length ? levelParameter : 1;
let ready = false;

// ---- 라이트 버전 (the designer's plan 4, item 1: "로그인을 안하면 20~100레벨 까지는 없고 완전 다
// 만든 건 활성화 되지 않게 해줘 (geometry dash lite 랑 geometry dash 를 비교해서)") ----
// Like the lite game: without logging in only levels 1-19 open, and the tower, the map maker,
// friends' maps, the online race, online maps and the ranking wait for a login.
const LITE_LEVELS = 19; // engine Config::LITE_LEVELS
// a test copy on this computer or the home network can open everything with ?full=1
const DEV_FULL = params.get('full') === '1' && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
let loggedIn = (() => {
  try {
    return Boolean(localStorage.getItem('inhyuk-net-session'));
  } catch {
    return false;
  }
})();
function isFull() {
  return loggedIn || DEV_FULL || creator;
}
// true (and the login form opens) when this needs the whole game
function needLogin(what) {
  if (isFull()) return false;
  showToast(`🔒 ${what}은(는) 로그인하면 열려. 지금은 라이트 버전이라 1~${LITE_LEVELS}단계만 할 수 있어.`);
  window.classicSocial?.openLogin(`로그인하면 ${what}이(가) 열려!`);
  return true;
}
window.classicLiteLock = what => needLogin(what);
const liteLocked = index => !isFull() && index >= LITE_LEVELS && index < CLASSIC_LEVELS.length;
function applyFull() {
  document.body.classList.toggle('lite', !isFull());
  if (ready) Module._classic_set_full(isFull() ? 1 : 0);
  if (typeof buildChoices === 'function' && !launcher.hidden) buildChoices();
  else if (typeof updateChoice === 'function') updateChoice();
}
window.addEventListener('classic-login', event => {
  const was = loggedIn;
  loggedIn = Boolean(event.detail?.loggedIn);
  applyFull();
  if (loggedIn && !was) {
    showToast('🎉 로그인했어! 100단계, 타워, 맵 만들기, 같이 하기, 순위가 모두 열렸어.');
    sendStats();
  }
});

// localStorage key of a level's record (engine LevelSelect::storageKey):
// levels 1-21 keep base + index, levels 22-100 use base * 10 + index.
function levelKey(base, index) {
  return index < 21 ? base + index : base * 10 + index;
}
const songOf = index => CLASSIC_LEVELS[index]?.[2] ?? index;
// DASH TOWER: {first, floors, doors: [[floor, keys]], skin} from level-list.js
const TOWER = window.CLASSIC_TOWER;
const isTowerFloor = index => index >= TOWER.first && index < TOWER.first + TOWER.floors;

function storedNumber(key) {
  try {
    const value = Number(localStorage.getItem(`dash-classic:${key}`));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function totalCoins() {
  let total = 0;
  // the tower's blue coins are not coins (BLACK ECLIPSE after the tower counts)
  for (let index = 0; index < CLASSIC_LEVELS.length; index++) {
    if (!isTowerFloor(index)) total += coinCount(index);
  }
  return total;
}

function towerKeys() {
  let total = 0;
  for (let floor = 0; floor < TOWER.floors; floor++) total += coinCount(TOWER.first + floor);
  return total;
}

const cleared = index => storedNumber(levelKey(100, index)) >= 100;

// The clock door in front of 10F waits 15 minutes after 9F is first cleared; the engine
// writes when (dash-classic:4, seconds), or the page does the first time it looks.
function towerClockLeft(seconds) {
  if (!cleared(TOWER.first + 8)) return seconds;
  let start = storedNumber(4);
  if (start <= 0) {
    start = Math.floor(Date.now() / 1000);
    try {
      localStorage.setItem('dash-classic:4', String(start));
    } catch {
      // the wait starts again next time
    }
  }
  return Math.max(0, start + seconds - Math.floor(Date.now() / 1000));
}
const clockText = left => [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map(n => String(n).padStart(2, '0')).join(':');
// what a door still needs (0: open)
function doorNeeds([, kind, amount]) {
  if (creator) return 0;
  if (kind === 'coins') return Math.max(0, amount - totalCoins());
  if (kind === 'blue') return Math.max(0, amount - towerKeys());
  return towerClockLeft(amount);
}
function doorText(door) {
  const [floor, kind, amount] = door;
  const left = doorNeeds(door);
  if (kind === 'coins') return left ? `🚪 코인 문 · 코인 ${amount}개 필요 (지금 ${totalCoins()}개)` : `🚪 코인 문 열림 (코인 ${amount}개)`;
  if (kind === 'blue') return left ? `🚪 파란 코인 문 · 파란 코인 ${Math.min(towerKeys(), amount)}/${amount}` : `🚪 파란 코인 문 열림 (${amount}/${amount})`;
  if (!cleared(TOWER.first + floor - 1)) return `🚪 ⏰ 시계 문 · ${floor}층을 깨면 ${clockText(amount)} 뒤에 열려`;
  return left ? `🚪 ⏰ 시계 문 · ${clockText(left)} 뒤에 열려` : '🚪 ⏰ 시계 문 열림';
}

// why a tower floor is still shut ('' when it is open)
function towerLock(floor) {
  if (creator) return '';
  if (floor > 0 && !cleared(TOWER.first + floor - 1)) return `${floor}층을 먼저 깨야 열려`;
  const door = TOWER.doors.find(([at]) => at === floor);
  if (door && doorNeeds(door) > 0) {
    if (door[1] === 'coins') return `코인 문: 코인 ${doorNeeds(door)}개 더 필요해`;
    if (door[1] === 'blue') return `파란 코인 문: 파란 코인 ${doorNeeds(door)}개 더 필요해`;
    return `시계 문: ${clockText(doorNeeds(door))} 뒤에 열려`;
  }
  return '';
}

function coinCount(index) {
  const bits = storedNumber(levelKey(300, index));
  return (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
}

// ---- 나의 레벨, diamonds and the skin shop (the designer's plan 3, items 4-6) ----
// Everything is worked out from the saved records, so it can never drift:
// a first clear gives experience by difficulty, every coin gives 10, and 100
// experience is one level. My level 5, 10, 15, 20, ... each give 10 diamonds;
// a shop skin costs 10 diamonds.
const CLEAR_XP = {easy: 20, normal: 30, hard: 40, harder: 50, insane: 60, demon: 80, extreme: 100, secret: 80};
const COIN_XP = 10;
const XP_PER_LEVEL = 100;
const DIAMOND_EVERY = 5;
const DIAMONDS_PER_REWARD = 10;
const SHOP_FIRST = 25; // engine Config::SHOP_FIRST
const SHOP_PRICE = 10; // engine Config::SHOP_PRICE
const SHOP_SKINS = ['크리스탈', '판다', '우주인', '수박', '번개', '쿠키'];
const BOUGHT_KEY = 2; // engine Storage::BOUGHT_SKINS, one bit per shop skin

function myProgress() {
  let xp = 0;
  CLASSIC_LEVELS.forEach(([, difficulty], index) => {
    if (storedNumber(levelKey(100, index)) >= 100) xp += CLEAR_XP[difficulty] ?? 20;
    xp += COIN_XP * coinCount(index);
  });
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  const bought = storedNumber(BOUGHT_KEY);
  let spent = 0;
  for (let i = 0; i < SHOP_SKINS.length; i++) spent += ((bought >> i) & 1) * SHOP_PRICE;
  const earned = Math.floor(level / DIAMOND_EVERY) * DIAMONDS_PER_REWARD;
  return {xp, level, into: xp % XP_PER_LEVEL, earned, diamonds: Math.max(0, earned - spent), bought};
}

function updateMyLevel(announce = false) {
  const progress = myProgress();
  document.getElementById('my-level-value').textContent = `${progress.level}레벨`;
  document.getElementById('my-diamonds').textContent = `💎 ${progress.diamonds}`;
  document.getElementById('my-level-big').textContent = `${progress.level}레벨`;
  document.getElementById('my-xp').textContent = `경험치 ${progress.into} / ${XP_PER_LEVEL}`;
  document.getElementById('my-xp-bar').style.width = `${progress.into}%`;
  const nextReward = (Math.floor(progress.level / DIAMOND_EVERY) + 1) * DIAMOND_EVERY;
  document.getElementById('my-diamonds-big').textContent = `💎 다이아몬드 ${progress.diamonds}개 · ${nextReward}레벨이 되면 10개 더`;
  let seen = 0;
  try {
    seen = Number(localStorage.getItem('dash-classic:my-level-seen')) || 0;
    localStorage.setItem('dash-classic:my-level-seen', String(progress.level));
  } catch {
    // the level shows; only the "level up" message needs this
  }
  if (announce && seen && progress.level > seen) {
    const rewards = Math.floor(progress.level / DIAMOND_EVERY) - Math.floor(seen / DIAMOND_EVERY);
    showToast(rewards > 0
      ? `🎉 레벨 업! 나의 레벨 ${progress.level}레벨 · 💎 다이아몬드 ${rewards * DIAMONDS_PER_REWARD}개를 받았어!`
      : `🎉 레벨 업! 나의 레벨 ${progress.level}레벨`);
  }
  if (!shop.hidden) buildShop();
  return progress;
}

const shop = document.getElementById('shop');
const shopList = document.getElementById('shop-list');
const skinPictures = new Map();
function skinPicture(skin) {
  if (skinPictures.has(skin)) return skinPictures.get(skin);
  let url = '';
  try {
    url = URL.createObjectURL(new Blob([FS.readFile(`/res/gfx/skins/${skin}.png`)], {type: 'image/png'}));
  } catch {
    return '';
  }
  skinPictures.set(skin, url);
  return url;
}

function buildShop() {
  const progress = myProgress();
  document.getElementById('shop-diamonds').textContent = `가진 다이아몬드 💎 ${progress.diamonds}개 · 나의 레벨 ${progress.level}레벨`;
  shopList.textContent = '';
  const wearing = ready ? Module._classic_player_skin() : -1;
  SHOP_SKINS.forEach((name, i) => {
    const skin = SHOP_FIRST + i;
    const owned = ((progress.bought >> i) & 1) === 1;
    const item = document.createElement('div');
    item.className = 'shop-item';
    const picture = document.createElement('img');
    picture.alt = '';
    picture.src = ready ? skinPicture(skin) : '';
    const title = document.createElement('strong');
    title.textContent = name;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.skin = String(skin);
    if (owned && wearing === skin) {
      button.textContent = '쓰는 중 ✓';
      button.disabled = true;
    } else if (owned) {
      button.textContent = '쓰기';
      button.addEventListener('click', () => wearSkin(skin));
    } else if (progress.diamonds >= SHOP_PRICE) {
      button.textContent = `💎 ${SHOP_PRICE} 사기`;
      button.className = 'buy';
      button.addEventListener('click', () => buySkin(i));
    } else {
      button.textContent = `💎 ${SHOP_PRICE} · ${SHOP_PRICE - progress.diamonds}개 더 필요해`;
      button.disabled = true;
    }
    item.append(picture, title, button);
    shopList.append(item);
  });
}

function buySkin(i) {
  const progress = myProgress();
  if (progress.diamonds < SHOP_PRICE || (progress.bought >> i) & 1) return;
  try {
    localStorage.setItem(`dash-classic:${BOUGHT_KEY}`, String(progress.bought | (1 << i)));
  } catch {
    showToast('이 브라우저에는 저장할 수 없어서 살 수 없어.');
    return;
  }
  Module._classic_refresh_skins();
  Module._classic_select_skin(SHOP_FIRST + i);
  showToast(`💎 ${SHOP_SKINS[i]} 스킨을 샀어! 지금 쓰고 있어.`);
  updateMyLevel();
  buildShop();
}

function wearSkin(skin) {
  if (Module._classic_select_skin(skin)) showToast(`${SHOP_SKINS[skin - SHOP_FIRST]} 스킨으로 바꿨어.`);
  buildShop();
}

// ---- Christmas present (the designer: "크리스마스선물을 주게해줘 (이 게임에 들어온사람에게모두다 스킨을)") ----
// Everyone who opens the game before the end of 2026 (Korean time) gets the
// Santa hat skin straight away; the box on screen only shows it.
const GIFT_SKIN = 32; // engine Config::GIFT_SKIN
const GIFT_KEY = 3; // engine Storage::GIFTS, bit 0 is this present
const GIFT_UNTIL = Date.parse('2027-01-01T00:00:00+09:00');
const GIFT_SEEN_KEY = 'dash-classic:gift-seen';
const gift = document.getElementById('gift');
const giftBox = document.getElementById('gift-box');
const giftWear = document.getElementById('gift-wear');
let giftNew = false;
function hasGift() {
  return (storedNumber(GIFT_KEY) & 1) === 1;
}
function giveGift() {
  if (hasGift() || Date.now() >= GIFT_UNTIL) return;
  try {
    localStorage.setItem(`dash-classic:${GIFT_KEY}`, String(storedNumber(GIFT_KEY) | 1));
    giftNew = localStorage.getItem(GIFT_SEEN_KEY) !== '1';
  } catch {
    // no storage: nothing can be kept, so no present to show either
  }
}
giveGift();
function openGift(open) {
  gift.hidden = !open;
  if (open) {
    giftBox.classList.remove('open');
    document.getElementById('gift-skin').src = skinPicture(GIFT_SKIN);
    document.getElementById('gift-hint').textContent = '상자를 눌러서 열어 봐!';
    giftWear.hidden = true;
  } else {
    try {
      localStorage.setItem(GIFT_SEEN_KEY, '1');
    } catch {
      // it shows again next time
    }
    canvas.focus();
  }
}
giftBox.addEventListener('click', () => {
  if (giftBox.classList.contains('open')) return;
  giftBox.classList.add('open');
  document.getElementById('gift-hint').textContent = '🎅 산타 모자 큐브 스킨을 받았어!';
  giftWear.hidden = false;
  giftWear.disabled = false;
  giftWear.textContent = '🎅 지금 쓰기';
  try {
    localStorage.setItem(GIFT_SEEN_KEY, '1');
  } catch {
    // fine
  }
});
giftWear.addEventListener('click', () => {
  if (!ready) return;
  Module._classic_refresh_skins();
  if (Module._classic_select_skin(GIFT_SKIN)) {
    giftWear.textContent = '지금 쓰고 있어!';
    giftWear.disabled = true;
    if (!shop.hidden) buildShop();
  }
});
document.getElementById('gift-close').addEventListener('click', () => openGift(false));

// ---- 탈것 스킨 (the designer's plan 4: "UFO, 웨이브 같은 것도 스킨을 고를 수 있게 해줘") ----
// Each vehicle comes in six colours (art/art.mjs MODE_PAINTS); all free.
const MODES = [[1, 'ship', '비행선'], [2, 'ball', '공'], [3, 'ufo', 'UFO'], [4, 'wave', '웨이브'], [5, 'spider', '거미']];
const MODE_COLORS = ['기본', '불꽃', '포도', '숲', '밤', '황금'];
const modesPanel = document.getElementById('modes');
let modeTab = 1;
const modePictures = new Map();
function modePicture(name, variant) {
  const file = variant ? `/res/gfx/modes/${name}-${variant}.png` : `/res/gfx/${name}.png`;
  if (!modePictures.has(file)) {
    let url = '';
    try {
      url = URL.createObjectURL(new Blob([FS.readFile(file)], {type: 'image/png'}));
    } catch {
      // the engine is not ready yet
    }
    if (url) modePictures.set(file, url);
    return url;
  }
  return modePictures.get(file);
}
function buildModes() {
  const tabs = document.getElementById('modes-tabs');
  tabs.textContent = '';
  for (const [mode, , label] of MODES) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = label;
    tab.classList.toggle('active', mode === modeTab);
    tab.setAttribute('aria-selected', String(mode === modeTab));
    tab.addEventListener('click', () => {
      modeTab = mode;
      buildModes();
    });
    tabs.append(tab);
  }
  const list = document.getElementById('modes-list');
  list.textContent = '';
  const [, name, label] = MODES.find(([mode]) => mode === modeTab);
  const chosen = ready ? Module._classic_mode_skin(modeTab) : 0;
  MODE_COLORS.forEach((color, variant) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.classList.toggle('on', variant === chosen);
    button.dataset.variant = String(variant);
    const picture = document.createElement('img');
    picture.alt = `${color} ${label}`;
    if (ready) picture.src = modePicture(name, variant);
    const text = document.createElement('span');
    text.textContent = variant === chosen ? `${color} ✓` : color;
    button.append(picture, text);
    button.addEventListener('click', () => {
      if (!ready) return;
      Module._classic_set_mode_skin(modeTab, variant);
      showToast(`${label}을(를) ${color} 색으로 바꿨어!`);
      buildModes();
    });
    list.append(button);
  });
}
function openModes(open) {
  modesPanel.hidden = !open;
  if (open) buildModes();
  else canvas.focus();
}
document.getElementById('modes-open').addEventListener('click', () => openModes(true));
document.getElementById('modes-close').addEventListener('click', () => openModes(false));
window.classicModes = {open: () => openModes(true), close: () => openModes(false), isOpen: () => !modesPanel.hidden};

// ---- 온라인 순위 (the designer's plan 4: "리더보드도 만들어줘. 온라인으로") ----
// The shared server's ranking (PUT /stats, GET /rankings): level = 나의 레벨, xp = its
// experience, trophies = coins (levels and the tower's blue coins). Only numbers go up.
const ranksPanel = document.getElementById('ranks');
let ranksBy = 'level';
let statsSent = '';
function myStats() {
  const progress = myProgress();
  return {level: Math.min(1000, progress.level), xp: progress.xp, trophies: totalCoins() + towerKeys()};
}
function sendStats() {
  if (!loggedIn || !window.classicSocial?.loggedIn()) return Promise.resolve();
  const stats = myStats();
  const key = JSON.stringify(stats);
  if (key === statsSent) return Promise.resolve();
  return window.classicSocial.putStats(stats).then(() => {
    statsSent = key;
  }, () => {});
}
async function loadRanks() {
  const list = document.getElementById('ranks-list');
  const me = document.getElementById('ranks-me');
  for (const tab of ranksPanel.querySelectorAll('.ranks-tab')) tab.classList.toggle('active', tab.dataset.by === ranksBy);
  list.textContent = '';
  if (!window.classicSocial?.loggedIn()) {
    me.textContent = '로그인하면 순위를 볼 수 있고, 내 기록도 올라가.';
    const login = document.createElement('li');
    login.className = 'empty';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '👤 로그인하기';
    button.className = 'gift-wear';
    button.addEventListener('click', () => {
      openRanks(false);
      window.classicSocial?.openLogin('로그인하면 순위가 열려!');
    });
    login.append(button);
    list.append(login);
    return;
  }
  me.textContent = '불러오는 중…';
  await sendStats();
  let data;
  try {
    data = await window.classicSocial.rankings(ranksBy);
  } catch (error) {
    me.textContent = error?.message || '순위를 불러오지 못했어. 인터넷을 확인해 줘.';
    return;
  }
  const value = row => (ranksBy === 'level' ? `${row.level}레벨` : `코인 ${row.trophies}개`);
  const myName = window.classicSocial.status().nickname;
  for (const row of data.list || []) {
    const item = document.createElement('li');
    if (row.nickname === myName) item.classList.add('me');
    const rank = document.createElement('b');
    rank.textContent = row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : `${row.rank}등`;
    const name = document.createElement('span');
    name.textContent = row.nickname;
    const score = document.createElement('em');
    score.textContent = value(row);
    item.append(rank, name, score);
    list.append(item);
  }
  if (!list.children.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = '아직 순위에 오른 사람이 없어. 첫 번째가 되어 봐!';
    list.append(empty);
  }
  const rank = data.me?.ranks?.[ranksBy] ?? data.me?.rank;
  me.textContent = rank ? `내 순위: ${rank}등 · ${ranksBy === 'level' ? `${data.me.level}레벨` : `코인 ${data.me.trophies}개`}` : (ranksBy === 'level' ? '나의 레벨이 2가 되면 순위에 올라가.' : '코인을 하나 모으면 순위에 올라가.');
}
function openRanks(open) {
  ranksPanel.hidden = !open;
  if (open) loadRanks();
  else canvas.focus();
}
for (const tab of document.querySelectorAll('.ranks-tab')) {
  tab.addEventListener('click', () => {
    ranksBy = tab.dataset.by;
    loadRanks();
  });
}
document.getElementById('ranks-open').addEventListener('click', () => openRanks(ranksPanel.hidden));
document.getElementById('ranks-close').addEventListener('click', () => openRanks(false));
document.getElementById('lite-login').addEventListener('click', () => window.classicSocial?.openLogin('로그인하면 모든 게 열려!'));
window.classicRanks = {open: () => openRanks(true), close: () => openRanks(false), isOpen: () => !ranksPanel.hidden, stats: myStats};

function openShop(open) {
  shop.hidden = !open;
  if (open) buildShop();
  else canvas.focus();
}
document.getElementById('my-level').addEventListener('click', () => openShop(shop.hidden));
document.getElementById('shop-open').addEventListener('click', () => openShop(true));
document.getElementById('shop-close').addEventListener('click', () => openShop(false));
window.classicShop = {open: () => openShop(true), close: () => openShop(false), isOpen: () => !shop.hidden, progress: myProgress};

// Creator mode: type 1 3 5 7 0 (the designer's code) to turn it on or off.
// Every level opens, nothing hurts, hitboxes show and nothing is saved.
const CREATOR_CODE = '13570';
let creator = false;
let typed = '';
const toast = document.getElementById('toast');
let toastTimer = 0;
function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}
window.addEventListener('keydown', event => {
  if (!/^[0-9]$/.test(event.key) || (event.target instanceof HTMLElement && event.target.matches('input, select, textarea'))) return;
  typed = (typed + event.key).slice(-CREATOR_CODE.length);
  if (typed !== CREATOR_CODE || !ready) return;
  typed = '';
  creator = !creator;
  Module._classic_set_creator(creator ? 1 : 0);
  document.body.classList.toggle('creator', creator);
  showToast(creator ? '🛠️ 제작자 모드 켜짐: 모든 단계 열림 · 무적 · 히트박스 보기 (기록은 저장 안 돼)' : '제작자 모드 꺼짐');
  if (!launcher.hidden) buildChoices();
  updateChoice();
}, true);

// Coins still needed to open a level; 0 when it is open.
function coinsNeeded(index) {
  if (creator || index < SECRET_FIRST || index >= SECRET_FIRST + SECRET_COINS.length) return 0;
  return Math.max(0, SECRET_COINS[index - SECRET_FIRST] - totalCoins());
}

function bestText(index) {
  const best = storedNumber(levelKey(100, index));
  const coins = coinCount(index);
  const record = best >= 100 ? '클리어! 100%' : best > 0 ? `최고 기록 ${best}%` : '아직 도전 전';
  return `${record} · 코인 ${coins}/3`;
}

function buildChoices() {
  choices.textContent = '';
  const towerCard = document.createElement('button');
  towerCard.type = 'button';
  towerCard.className = 'tower-card-open';
  towerCard.innerHTML = '<b>🗼 DASH TOWER</b><span>10층 탑을 꼭대기까지 올라가 봐! 층마다 파란 코인 3개, 꼭대기에는 보스!</span>';
  towerCard.addEventListener('click', () => openTower(true));
  choices.append(towerCard);
  const mapsCard = document.createElement('button');
  mapsCard.type = 'button';
  mapsCard.className = 'tower-card-open maps-card-open';
  mapsCard.innerHTML = '<b>🌐 온라인 맵</b><span>다른 사람이 만든 맵을 해 보고, 내 맵도 올려 봐!</span>';
  mapsCard.addEventListener('click', () => window.classicMaps?.open());
  choices.append(mapsCard);
  CLASSIC_LEVELS.forEach(([name, difficulty], index) => {
    if (isTowerFloor(index)) return;
    const group = GROUPS.find(([first]) => first === index);
    if (group) {
      const heading = document.createElement('h3');
      heading.className = 'choice-group';
      heading.textContent = group[1];
      choices.append(heading);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `choice ${difficulty}`;
    button.dataset.level = String(index + 1);
    const number = document.createElement('span');
    number.className = 'number';
    // BLACK ECLIPSE comes after the tower's floors: a star instead of its number
    number.textContent = index >= TOWER.first + TOWER.floors ? '★' : String(index + 1).padStart(2, '0');
    const content = document.createElement('span');
    content.className = 'choice-content';
    const label = document.createElement('small');
    label.textContent = DIFFICULTY_NAMES[difficulty];
    const title = document.createElement('strong');
    title.textContent = name;
    const best = document.createElement('em');
    const needed = coinsNeeded(index);
    const lite = liteLocked(index);
    best.textContent = lite ? '🔒 로그인하면 열려' : needed ? `🔒 코인 ${needed}개 더 모으면 열려` : bestText(index);
    if (needed || lite) button.classList.add('locked');
    content.append(label, title, best);
    button.append(number, content);
    button.addEventListener('click', () => {
      selected = index + 1;
      updateChoice();
      prepareSong(songOf(index));
    });
    choices.append(button);
  });
  updateChoice();
}

function updateChoice() {
  for (const button of choices.querySelectorAll('[data-level]')) {
    const active = Number(button.dataset.level) === selected;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  const needed = coinsNeeded(selected - 1);
  if (ready) {
    const lite = liteLocked(selected - 1);
    play.textContent = lite ? '🔒 로그인하면 열려 (눌러서 로그인)' : needed ? `🔒 코인 ${needed}개 더 필요해` : `${selected}단계 시작하기 ▶`;
    play.disabled = needed > 0 && !lite;
  }
  const liteBox = document.getElementById('lite-box');
  if (liteBox) liteBox.hidden = isFull();
  document.getElementById('coin-total').textContent = `모은 코인 ${totalCoins()}개`;
}

// Songs are downloaded only when needed and handed to the engine's file system.
const songRequests = new Map();
function prepareSong(index) {
  if (!ready || songRequests.has(index)) return songRequests.get(index);
  const request = fetch(`music/${index}.ogg?v=${VERSION}`)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then(buffer => FS.writeFile(`/music/${index}.ogg`, new Uint8Array(buffer)))
    .catch(error => {
      // an empty file tells the engine to start without music
      console.warn(`song ${index + 1} failed`, error);
      try {
        FS.writeFile(`/music/${index}.ogg`, new Uint8Array(0));
      } catch {
        // the engine will stop waiting on its own
      }
      setTimeout(() => {
        songRequests.delete(index);
        try {
          FS.unlink(`/music/${index}.ogg`);
        } catch {
          // already replaced by a real song
        }
      }, 10000);
    });
  songRequests.set(index, request);
  return request;
}

function panelOpen() {
  return !launcher.hidden || !shop.hidden || !modesPanel.hidden || !ranksPanel.hidden || Boolean(window.classicMaps?.isOpen()) || !gift.hidden || !tower.hidden || !document.getElementById('shared-map').hidden || Boolean(window.classicEditor?.isOpen()) || Boolean(window.classicOnline?.isOpen()) || Boolean(window.classicSocial?.isOpen());
}

const isField = target => target instanceof HTMLElement && target.matches('input, select, textarea');

// While a page panel is open the engine must not see the keyboard.
for (const type of ['keydown', 'keyup']) {
  window.addEventListener(type, event => {
    if (!panelOpen()) return;
    // a text box keeps its keys; it stops them from reaching the game itself
    if (isField(event.target)) return;
    event.stopImmediatePropagation();
    if (!gift.hidden) {
      if (type === 'keydown' && event.key === 'Escape') openGift(false);
    } else if (window.classicMaps?.isOpen()) {
      if (type === 'keydown' && event.key === 'Escape') window.classicMaps.close();
    } else if (!modesPanel.hidden) {
      if (type === 'keydown' && event.key === 'Escape') openModes(false);
    } else if (!ranksPanel.hidden) {
      if (type === 'keydown' && event.key === 'Escape') openRanks(false);
    } else if (!document.getElementById('shared-map').hidden) {
      if (type === 'keydown' && event.key === 'Escape') document.getElementById('shared-map').hidden = true;
    } else if (!tower.hidden) {
      if (type === 'keydown' && event.key === 'Escape') openTower(false);
    } else if (!shop.hidden) {
      if (type === 'keydown' && event.key === 'Escape') openShop(false);
    } else if (window.classicSocial?.isOpen()) {
      if (type === 'keydown' && event.key === 'Escape') window.classicSocial.close();
    } else if (window.classicOnline?.isOpen()) {
      if (type === 'keydown' && event.key === 'Escape') window.classicOnline.close();
    } else if (window.classicEditor?.isOpen()) {
      window.classicEditor.handleKey(event);
    } else if (type === 'keydown' && event.key === 'Escape') {
      showLauncher(false);
    }
  }, true);
}

function showLauncher(show) {
  launcher.hidden = !show;
  selectButton.textContent = show ? '게임으로 돌아가기' : '단계 선택';
  if (show) {
    buildChoices();
  } else {
    canvas.focus();
  }
}

function startLevel(level) {
  if (!ready) return;
  if (liteLocked(level) && needLogin(`${level + 1}단계`)) return;
  if (isTowerFloor(level) && needLogin('DASH TOWER')) return;
  if (level < CLASSIC_LEVELS.length && coinsNeeded(level) > 0) return;
  if (isTowerFloor(level) && towerLock(level - TOWER.first)) return;
  if (isTowerFloor(level)) towerRun = level;
  openTower(false, false);
  if (level < CLASSIC_LEVELS.length) prepareSong(songOf(level));
  showLauncher(false);
  window.classicEditor?.close();
  Module._classic_start_level(level);
  canvas.focus();
}

const Module = window.Module = {
  canvas,
  locateFile: path => `engine/${path}?v=${VERSION}`,
  print() {},
  printErr(message) {
    console.error(message);
  },
  setStatus(message) {
    if (!ready && message) status.textContent = '게임을 불러오고 있어…';
  },
  onAbort() {
    status.textContent = '게임을 불러오지 못했어. 새로고침해서 다시 해 줘.';
    status.classList.add('error');
  },
  classicReady() {
    ready = true;
    try {
      FS.mkdir('/music');
    } catch {
      // already there
    }
    play.disabled = false;
    status.textContent = '게임 화면에서 PLAY를 눌러도 돼.';
    Module._classic_set_full(isFull() ? 1 : 0);
    document.body.classList.toggle('lite', !isFull());
    updateChoice();
    updateMyLevel();
    Module._classic_refresh_skins();
    // a shared map link opens its own box first; the present waits for the next visit
    if (giftNew && !params.get('map') && !params.get('start')) openGift(true);
    const start = Number(params.get('start'));
    if (Number.isInteger(start) && start >= 1 && start <= CLASSIC_LEVELS.length) startLevel(start - 1);
    if (params.get('map')) openShared(params.get('map'));
  },
  classicPrepareSong(index) {
    prepareSong(index);
  },
  classicOpenEditor() {
    if (needLogin('맵 만들기')) return;
    window.classicEditor?.open();
  },
  classicOnLevelExit(level) {
    sendStats();
    if (level === CUSTOM_LEVEL && window.classicMaps?.afterPlay()) {
      window.classicEditor?.endSharedPlay();
      return;
    }
    // back from a friend's map: its box again, to play once more or keep it
    if (level === CUSTOM_LEVEL && window.classicEditor?.endSharedPlay() && sharedMap) {
      document.getElementById('shared-map').hidden = false;
      return;
    }
    if (level === CUSTOM_LEVEL) window.classicEditor?.reopenAfterTest();
  },
};
window.classicStartLevel = startLevel;
window.classicPrepareSong = prepareSong;

selectButton.addEventListener('click', () => showLauncher(launcher.hidden));
play.addEventListener('click', () => startLevel(selected - 1));

document.getElementById('full').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // fullscreen is optional
  }
});

function key(type) {
  window.dispatchEvent(new KeyboardEvent(type, {key: ' ', code: 'Space', keyCode: 32, which: 32, bubbles: true, cancelable: true}));
}

function isPlaying() {
  return ready && Module._classic_state() === STATE_PLAYING && !Module._classic_is_paused();
}

// A touch during a level is the jump key; menus get the touch as a click.
let touchHeld = false;
canvas.addEventListener('touchstart', event => {
  event.preventDefault();
  if (!isPlaying()) return;
  touchHeld = true;
  canvas.focus();
  key('keydown');
}, {passive: false});
function releaseTouch() {
  if (!touchHeld) return;
  touchHeld = false;
  key('keyup');
}
canvas.addEventListener('touchend', releaseTouch);
canvas.addEventListener('touchcancel', releaseTouch);
window.addEventListener('blur', () => {
  if (ready) key('keyup');
  releaseTouch();
});

// Tower floors walk: on a touch screen, buttons send the arrow keys and the jump key.
const walkPad = document.getElementById('walk-pad');
function walkKey(type, key) {
  const codes = {ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39], ' ': ['Space', 32]};
  const [code, keyCode] = codes[key];
  window.dispatchEvent(new KeyboardEvent(type, {key, code, keyCode, which: keyCode, bubbles: true, cancelable: true}));
}
for (const button of walkPad.querySelectorAll('button')) {
  const key = button.dataset.key;
  let held = false;
  const down = event => {
    event.preventDefault();
    if (held) return;
    held = true;
    button.classList.add('held');
    walkKey('keydown', key);
  };
  const up = event => {
    event.preventDefault();
    if (!held) return;
    held = false;
    button.classList.remove('held');
    walkKey('keyup', key);
  };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('pointerleave', up);
}

// Header shows the level being played; my level is worked out again after each run.
let wasPlaying = false;
setInterval(() => {
  if (!ready) return;
  const playing = Module._classic_state() === STATE_PLAYING;
  const finished = playing && Module._classic_percent() >= 10000;
  if ((wasPlaying && !playing) || (finished && !wasPlaying)) updateMyLevel(true);
  // back from a tower floor: the tower again, showing what opened
  if (wasPlaying && !playing && towerRun >= 0) {
    const floor = towerRun - TOWER.first;
    towerRun = -1;
    openTower(true);
    if (cleared(TOWER.first + floor) && floor + 1 < TOWER.floors && !towerLock(floor + 1)) showToast(`🗼 ${floor + 2}층이 열렸어!`);
    else if (cleared(TOWER.first + floor) && floor + 1 === TOWER.floors) showToast('👑 DASH TOWER 꼭대기까지 올라갔어! 탑 스킨을 받았어!');
  }
  wasPlaying = playing && !finished;
  const level = Module._classic_level();
  document.body.classList.toggle('walking', playing && isTowerFloor(level));
  if (playing && level < CLASSIC_LEVELS.length) {
    nowPlaying.textContent = `${String(level + 1).padStart(2, '0')} / ${CLASSIC_LEVELS[level][0].toUpperCase()}`;
  } else if (playing) {
    nowPlaying.textContent = '내가 만든 맵';
  } else {
    nowPlaying.innerHTML = 'DASH / OVERDRIVE <span>CLASSIC</span>';
  }
}, 500);

window.render_classic_status = () => JSON.stringify({
  ready,
  creator,
  state: ready ? Module._classic_state() : -1,
  level: ready ? Module._classic_level() + 1 : selected,
  percent: ready ? Module._classic_percent() / 100 : 0,
  paused: ready ? Boolean(Module._classic_is_paused()) : false,
  launcher: !launcher.hidden,
  editor: Boolean(window.classicEditor?.isOpen()),
});

// ---- a map from a link (the designer: "내 레벨을 다른사람이 할 수 있게 해줘") ----
// The link holds the whole map (a DOC1. code), so no server is needed. The map
// is checked like a pasted code; nothing a person typed is shown.
let sharedMap = null;
const sharedBox = document.getElementById('shared-map');
async function openShared(code) {
  if (needLogin('친구가 만든 맵')) {
    // after logging in the link's map opens by itself
    const opened = event => {
      if (!event.detail?.loggedIn) return;
      window.removeEventListener('classic-login', opened);
      openShared(code);
    };
    window.addEventListener('classic-login', opened);
    return;
  }
  try {
    sharedMap = await window.classicEditor.importCode(code);
  } catch {
    showToast('링크 속 맵을 읽지 못했어. 링크를 끝까지 다 복사했는지 친구한테 물어봐.');
    return;
  }
  if (!sharedMap.cells.size) return;
  document.getElementById('shared-info').textContent = `블록과 물건 ${sharedMap.cells.size}개 · 노래 ${window.classicEditor.songName(sharedMap.song)}`;
  document.getElementById('shared-note').textContent = '해 보기를 누르면 바로 할 수 있어. 저장하면 맵 만들기의 빈 칸에 들어가.';
  showLauncher(false);
  sharedBox.hidden = false;
}
document.getElementById('shared-play').addEventListener('click', () => {
  if (!sharedMap) return;
  sharedBox.hidden = true;
  window.classicEditor.playShared(sharedMap);
});
document.getElementById('shared-save').addEventListener('click', () => {
  if (!sharedMap) return;
  const number = window.classicEditor.saveShared(sharedMap);
  document.getElementById('shared-note').textContent = number ? `맵 만들기의 맵 ${number}에 저장했어!` : '빈 맵 칸이 없어. 맵 만들기에서 맵 하나를 지우고 다시 눌러 줘.';
});
document.getElementById('shared-close').addEventListener('click', () => {
  sharedBox.hidden = true;
  canvas.focus();
});

// ---- DASH TOWER screen: floors stacked from 1F at the bottom to 10F at the top
const tower = document.getElementById('tower');
const towerFloors = document.getElementById('tower-floors');
let towerRun = -1; // tower floor being played, to come back to the tower after it
function buildTower() {
  document.getElementById('tower-keys').textContent = `🔵 파란 코인 ${towerKeys()}개 · 🪙 코인 ${totalCoins()}개`;
  const reward = document.getElementById('tower-reward');
  if (ready && !reward.src) reward.src = skinPicture(TOWER.skin);
  const wearing = ready ? Module._classic_player_skin() : 0;
  // the player stands on the highest floor that is open
  let here = 0;
  for (let floor = 0; floor < TOWER.floors; floor++) if (!towerLock(floor)) here = floor;
  towerFloors.textContent = '';
  for (let floor = TOWER.floors - 1; floor >= 0; floor--) {
    const index = TOWER.first + floor;
    const [, difficulty] = CLASSIC_LEVELS[index];
    const lock = towerLock(floor);
    const done = cleared(index);
    const row = document.createElement('li');
    row.className = `floor ${done ? 'done' : lock ? 'locked' : 'open'}${floor === here ? ' here' : ''}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.floor = String(floor + 1);
    button.disabled = Boolean(lock);
    const keys = coinCount(index);
    const best = storedNumber(levelKey(100, index));
    button.innerHTML = `<span class="floor-number">${floor + 1}F</span><span class="floor-info"><small class="${difficulty}">${DIFFICULTY_NAMES[difficulty]}</small><b>${done ? '깼어! ✓' : lock ? '🔒 ' + lock : best > 0 ? '최고 ' + best + '%' : '도전해 봐!'}</b></span><span class="floor-keys">${'🔵'.repeat(keys)}<i>${'·'.repeat(3 - keys)}</i></span>${floor === TOWER.floors - 1 ? '<span class="floor-boss">👹 보스</span>' : ''}`;
    if (floor === here && ready) {
      const me = document.createElement('img');
      me.className = 'floor-me';
      me.alt = '';
      me.src = skinPicture(wearing);
      button.prepend(me);
    }
    button.addEventListener('click', () => startLevel(index));
    row.append(button);
    towerFloors.append(row);
    const door = TOWER.doors.find(([at]) => at === floor);
    if (door) {
      const gate = document.createElement('li');
      const open = doorNeeds(door) === 0;
      gate.className = `door${open ? ' open' : ''}${door[1] === 'clock' ? ' clock' : ''}`;
      gate.textContent = doorText(door);
      towerFloors.append(gate);
    }
  }
}
let towerTicker = 0;
function openTower(open, focus = true) {
  if (open && needLogin('DASH TOWER')) return;
  tower.hidden = !open;
  clearInterval(towerTicker);
  // the clock door counts down while the tower is open
  if (open) {
    towerTicker = setInterval(() => {
      const clock = TOWER.doors.find(([, kind]) => kind === 'clock');
      const row = tower.querySelector('.door.clock');
      if (clock && row) {
        const wasOpen = row.classList.contains('open');
        row.textContent = doorText(clock);
        if (!wasOpen && doorNeeds(clock) === 0) buildTower();
      }
    }, 1000);
  }
  if (open) {
    showLauncher(false);
    buildTower();
    // show the floor the player stands on
    tower.querySelector('.floor.here')?.scrollIntoView({block: 'center'});
  } else if (focus) {
    canvas.focus();
  }
}
document.getElementById('tower-open').addEventListener('click', () => openTower(tower.hidden));
// the online race opens in online.mjs; the lite game stops the click first
document.getElementById('online-open').addEventListener('click', event => {
  if (needLogin('같이 하기')) event.stopImmediatePropagation();
}, true);
document.getElementById('tower-close').addEventListener('click', () => openTower(false));
window.classicTower = {open: () => openTower(true), close: () => openTower(false), isOpen: () => !tower.hidden};

buildChoices();
updateMyLevel();
})();
