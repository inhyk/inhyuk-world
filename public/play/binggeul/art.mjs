// 빙글이: 비 오는 날의 결투, 그림책 같은 벡터 그림 (Canvas 2D 로 직접 그린다. 바깥 이미지 없음)
export const FONT = 'ui-rounded, "NanumSquareRound", "Nanum Square Round", "NanumSquare_ac", "Jua", "BM JUA_OTF", "Arial Rounded MT Bold", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
export const INK = '#46362a';
export const TOP_H = 56;   // 팽이 높이: 끝(땅)에서 윗면까지
export const COLOR = {
  coat: '#ffcd38', coatDark: '#eaa51d', coatLight: '#fff0a8', skin: '#ffe3c8', cheek: '#ff9c9c', hair: '#7a4a2a',
  umb: '#ef4b5a', umbDark: '#c4303f', umbLight: '#ff8f98', boot: '#35b4a6', bootDark: '#23887d',
  paper: '#fffdf5', paperDark: '#e7e0cf', line: '#a7cbea', boatInk: '#4d5d73',
  water: '#5f93c2', waterDeep: '#3f6f9f', waterLight: '#a9d0ee',
  green: '#5fd38a', gold: '#ffd24d', pink: '#ff7fa8', sky: '#3fa9f5',
};
const TAU = Math.PI * 2;

export function font(size, weight = 800) { return `${weight} ${size}px ${FONT}`; }
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}
function blob(ctx, fill, stroke = INK, width = 3) {
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
// 글자 테두리 + 채우기 (그림책 제목 느낌)
export function label(ctx, text, x, y, { size = 20, fill = '#fff', stroke = INK, width = 5, align = 'center', base = 'middle', weight = 800 } = {}) {
  ctx.font = font(size, weight); ctx.textAlign = align; ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); }
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// 글을 너비에 맞게 줄바꿈 (한글은 글자 단위, 띄어쓰기를 먼저 살린다)
export function wrap(ctx, text, width) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= width) { line = test; continue; }
      if (line) lines.push(line);
      if (ctx.measureText(word).width <= width) { line = word; continue; }
      line = '';
      for (const ch of word) { if (ctx.measureText(line + ch).width > width) { lines.push(line); line = ch; } else line += ch; }
    }
    lines.push(line);
  }
  return lines;
}

// ---------- 빙글이 ----------
// o: { t, face, spin(우산 회전), squash, umb(우산 들고 있나), arm('up' | 'head' | null), top(팽이), topSpin, blink, sit, lean }
export function drawBinggeul(ctx, x, y, o = {}) {
  const t = o.t || 0, sq = o.squash || 0, face = o.face || 'happy';
  ctx.save();
  ctx.translate(x, y);
  if (o.scale) ctx.scale(o.scale, o.scale);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (o.top) {
    ctx.translate(0, -TOP_H);
    drawTop(ctx, 0, 0, o.topSpin || 0, t);
    ctx.rotate(Math.sin(t * 5.2) * .035);
  }
  if (o.lean) ctx.rotate(o.lean);
  const breathe = Math.sin(t * 2.6) * .018;
  ctx.scale(1 + sq * .17 - breathe * .5, 1 - sq * .15 + breathe);
  const up = o.arm === 'up', head = o.arm === 'head', sit = o.sit;
  // 장화
  if (!sit) {
    for (const s of [-1, 1]) {
      roundRect(ctx, s * 12 - 7, -12, 14, 13, 5); blob(ctx, COLOR.boot);
      roundRect(ctx, s * 12 - 4, -10, 4, 6, 2); ctx.fillStyle = '#8ee3d8'; ctx.fill();
    }
  } else {
    for (const s of [-1, 1]) { ellipse(ctx, s * 20, -4, 11, 8, s * .3); blob(ctx, COLOR.boot); }
  }
  // 우비 몸통
  const hem = sit ? -2 : -8;
  ctx.beginPath();
  ctx.moveTo(-29, hem);
  ctx.bezierCurveTo(-31, -30, -22, -56, 0, -58);
  ctx.bezierCurveTo(22, -56, 31, -30, 29, hem);
  ctx.quadraticCurveTo(14, hem + 5, 0, hem + 2); ctx.quadraticCurveTo(-14, hem + 5, -29, hem);
  const coat = ctx.createLinearGradient(-30, 0, 30, 0);
  coat.addColorStop(0, COLOR.coatLight); coat.addColorStop(.35, COLOR.coat); coat.addColorStop(1, COLOR.coatDark);
  blob(ctx, coat);
  // 단추와 주머니
  for (const by of [-42, -29]) { circle(ctx, 3, by, 3.2); blob(ctx, '#f29b22', INK, 1.6); }
  ctx.beginPath(); ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-13, -20, -7, -24); ctx.lineWidth = 2; ctx.strokeStyle = '#c88a17'; ctx.stroke();
  // 팔
  const armL = head ? [-20, -50, -18, -96] : [-24, -46, -30, -26];
  const armR = head ? [20, -50, 18, -96] : up ? [22, -48, 30, -78] : [22, -46, 24, -40];
  for (const [ax, ay, hx, hy] of [armL, armR]) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + hx) / 2 + (ax < 0 ? -6 : 6), (ay + hy) / 2, hx, hy);
    ctx.lineWidth = 13; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = COLOR.coat; ctx.stroke();
    circle(ctx, hx, hy, 5.5); blob(ctx, COLOR.skin, INK, 2.2);
  }
  // 머리: 모자(후드) 뒤, 얼굴, 앞머리
  circle(ctx, 0, -80, 30); blob(ctx, COLOR.coat);
  ctx.beginPath(); ctx.arc(0, -80, 30, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 5; ctx.strokeStyle = COLOR.coatLight; ctx.stroke();
  circle(ctx, 0, -77, 21.5); blob(ctx, COLOR.skin, INK, 2.5);
  ctx.beginPath(); ctx.moveTo(-17, -86);
  for (let i = 0; i <= 4; i++) ctx.quadraticCurveTo(-17 + i * 8.5 - 4, -96 + (i % 2) * 3, -17 + i * 8.5 + 4, -87 + (i === 2 ? 2 : 0));
  ctx.lineTo(16, -94); ctx.quadraticCurveTo(0, -103, -17, -94); ctx.closePath(); blob(ctx, COLOR.hair, INK, 2);
  // 끈
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8, -56); ctx.lineTo(s * 9, -46); ctx.stroke(); circle(ctx, s * 9, -45, 2.4); blob(ctx, '#ff8a3d', INK, 1.2); }
  drawFace(ctx, face, t, o.blink);
  // 우산
  if (o.umb !== false && !head) drawUmbrella(ctx, up ? 30 : 24, up ? -80 : -42, o.spin || 0, o.umbTilt ?? (up ? -.15 : .12), t);
  ctx.restore();
}
function drawFace(ctx, face, t, blink) {
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ellipse(ctx, -13, -70, 5, 3.2); ctx.fillStyle = COLOR.cheek; ctx.globalAlpha = .8; ctx.fill(); ellipse(ctx, 13, -70, 5, 3.2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  const eyes = (fn) => { for (const s of [-1, 1]) fn(s * 8, -77, s); };
  if (face === 'dizzy') {
    eyes((ex, ey) => { ctx.beginPath(); for (let a = 0; a < 9; a += .35) { const r = a * .5, px = ex + Math.cos(a + t * 8) * r, py = ey + Math.sin(a + t * 8) * r; if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.lineWidth = 1.8; ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-6, -63); for (let i = 1; i <= 4; i++) ctx.lineTo(-6 + i * 3, -63 + (i % 2 ? -2 : 1)); ctx.lineWidth = 2; ctx.stroke();
    return;
  }
  if (face === 'laugh') {
    eyes((ex, ey) => { ctx.beginPath(); ctx.arc(ex, ey + 2, 4.5, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 2.6; ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-8, -67); ctx.quadraticCurveTo(0, -54, 8, -67); ctx.closePath(); blob(ctx, '#a8323e', INK, 2);
    ellipse(ctx, 0, -60.5, 4, 2.2); ctx.fillStyle = '#ff8ea0'; ctx.fill();
    for (const s of [-1, 1]) { ellipse(ctx, s * 15, -76 + Math.sin(t * 9) * 1.2, 2, 3); ctx.fillStyle = '#8fd0ff'; ctx.fill(); }
    return;
  }
  if (blink) eyes((ex, ey) => { ctx.beginPath(); ctx.moveTo(ex - 3.5, ey); ctx.lineTo(ex + 3.5, ey); ctx.lineWidth = 2.4; ctx.stroke(); });
  else eyes((ex, ey) => { ellipse(ctx, ex, ey, 3.2, 4.2); ctx.fillStyle = INK; ctx.fill(); circle(ctx, ex + 1.2, ey - 1.6, 1.3); ctx.fillStyle = '#fff'; ctx.fill(); });
  if (face === 'grumpy') {
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 12, -86); ctx.lineTo(s * 4, -83); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-5, -63); ctx.quadraticCurveTo(0, -67, 5, -63); ctx.lineWidth = 2.4; ctx.stroke();
    ellipse(ctx, 16, -68, 4, 4); ctx.fillStyle = '#ffb3b3'; ctx.fill();
  } else if (face === 'idle') {
    ctx.beginPath(); ctx.arc(0, -66, 4.5, .2, Math.PI - .2); ctx.lineWidth = 2.2; ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-7, -66); ctx.quadraticCurveTo(0, -57, 7, -66); ctx.closePath(); blob(ctx, '#a8323e', INK, 2);
    ellipse(ctx, 0, -61.5, 3, 1.6); ctx.fillStyle = '#ff8ea0'; ctx.fill();
  }
}
// 큰 빨간 우산. (hx, hy) 는 손잡이를 쥔 손. spin 은 우산살이 돌아가는 각도.
export function drawUmbrella(ctx, hx, hy, spin, tilt = 0, t = 0, size = 1) {
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(tilt); ctx.scale(size, size);
  // 손잡이
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -78);
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#8b5a2b'; ctx.stroke();
  ctx.beginPath(); ctx.arc(-6, 6, 6, 0, Math.PI); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#8b5a2b'; ctx.stroke();
  // 덮개 (바람에 살짝 출렁인다)
  const R = 58, top = -80, H = 40 + Math.sin(t * 3.1) * .8;
  ctx.translate(0, top);
  ctx.beginPath();
  ctx.moveTo(-R, 0);
  ctx.bezierCurveTo(-R, -H * 1.25, R, -H * 1.25, R, 0);
  const n = 6;
  for (let i = n; i > 0; i--) { const x0 = -R + (i - 1) * 2 * R / n, x1 = -R + i * 2 * R / n; ctx.quadraticCurveTo((x0 + x1) / 2, -10, x0, 0); }
  ctx.closePath();
  const grad = ctx.createLinearGradient(-R, -H, R, 0);
  grad.addColorStop(0, COLOR.umbLight); grad.addColorStop(.45, COLOR.umb); grad.addColorStop(1, COLOR.umbDark);
  ctx.fillStyle = grad; ctx.fill();
  // 돌아가는 우산살과 물방울 무늬 (앞쪽 반만 보인다)
  ctx.save(); ctx.clip();
  for (let i = 0; i < 8; i++) {
    const a = spin + i * TAU / 8, s = Math.sin(a);
    if (s < 0) continue;
    const px = Math.cos(a) * R;
    ctx.beginPath(); ctx.moveTo(0, -H * .95); ctx.quadraticCurveTo(px * .8, -H * .7, px, 2);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,20,30,.45)'; ctx.stroke();
    const dx = Math.cos(a + .39) * R * .62, ds = Math.sin(a + .39);
    if (ds > 0) { ellipse(ctx, dx, -H * .45, 5 * (.4 + ds * .6), 4.5); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); }
  }
  ctx.beginPath(); ctx.ellipse(-R * .35, -H * .7, R * .3, 6, -.35, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, -H * .98, 4); blob(ctx, COLOR.gold, INK, 2);
  ctx.restore();
}
// 거꾸로 뒤집혀 물에 뜬 우산 (이겼다 결말)
export function drawFloatingUmbrella(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 2) * 2); ctx.rotate(Math.PI + Math.sin(t * 1.6) * .08);
  drawUmbrella(ctx, 0, 56, t * .5, 0, t, .7);
  ctx.restore();
}

// 큰 팽이 (2막). 윗면 한가운데(0,0)에 빙글이가 선다. 끝은 (0, 46).
export function drawTop(ctx, x, y, spin, t) {
  ctx.save(); ctx.translate(x, y + 44); ctx.rotate(Math.sin(t * 5.2) * .035); ctx.translate(0, -44);
  const W = 46;
  // 바람 줄
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.65)';
  for (let i = 0; i < 3; i++) { const a = spin * .7 + i * 2.1; ctx.beginPath(); ctx.ellipse(0, 18, 60 + i * 6, 14 + i * 2, 0, a, a + .9); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-W, 2); ctx.bezierCurveTo(-W, 26, -10, 40, 0, 50); ctx.bezierCurveTo(10, 40, W, 26, W, 2); ctx.closePath();
  const wood = ctx.createLinearGradient(-W, 0, W, 0);
  wood.addColorStop(0, '#f2c58b'); wood.addColorStop(.5, '#d99a5b'); wood.addColorStop(1, '#a8693a');
  ctx.fillStyle = wood; ctx.fill();
  ctx.save(); ctx.clip();
  const bands = [COLOR.umb, '#4a90d9', COLOR.gold, COLOR.green];
  for (let i = 0; i < 10; i++) {
    const a = spin + i * TAU / 10, s = Math.sin(a);
    if (s < 0) continue;
    const px = Math.cos(a) * W, w = 6 + s * 8;
    ctx.fillStyle = bands[i % 4];
    ctx.beginPath(); ctx.moveTo(px - w / 2, 0); ctx.lineTo(px + w / 2, 0); ctx.lineTo(px * .2 + w * .15, 48); ctx.lineTo(px * .2 - w * .15, 48); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-W, 12, W * 2, 4);
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 0, 2, W, 11); blob(ctx, '#f6d3a1');
  ellipse(ctx, 0, 2, W * .55, 6); ctx.strokeStyle = 'rgba(120,70,30,.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 48); ctx.lineTo(0, 57); ctx.lineTo(4, 48); ctx.closePath(); blob(ctx, '#c9d4de', INK, 2);
  ctx.restore();
}

// ---------- 배동이 (종이배) ----------
// o: { t, tilt, hurt(깜빡임), shield, face: 'happy' | 'ouch' | 'wow' }
export function drawBoat(ctx, x, y, o = {}) {
  const t = o.t || 0;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3.1) * 1.4);
  ctx.rotate((o.tilt || 0) + Math.sin(t * 2.3) * .05);
  if (o.scale) ctx.scale(o.scale, o.scale);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // 물에 비친 그림자
  ellipse(ctx, 0, 10, 21, 5); ctx.fillStyle = 'rgba(20,50,90,.25)'; ctx.fill();
  // 돛 (가운데 세모 접힘)
  ctx.beginPath(); ctx.moveTo(-10, -1); ctx.lineTo(1, -23); ctx.lineTo(11, -1); ctx.closePath(); blob(ctx, COLOR.paper, COLOR.boatInk, 2.2);
  ctx.beginPath(); ctx.moveTo(1, -23); ctx.lineTo(11, -1); ctx.lineTo(1, -1); ctx.closePath(); ctx.fillStyle = COLOR.paperDark; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, -1); ctx.lineTo(1, -23); ctx.lineTo(11, -1); ctx.closePath(); ctx.lineWidth = 2.2; ctx.strokeStyle = COLOR.boatInk; ctx.stroke();
  // 배 몸통
  ctx.beginPath(); ctx.moveTo(-20, -3); ctx.lineTo(20, -3); ctx.lineTo(12, 9); ctx.quadraticCurveTo(0, 12, -12, 9); ctx.closePath();
  ctx.fillStyle = COLOR.paper; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = COLOR.line; ctx.lineWidth = 1.2;
  for (let ly = 0; ly < 12; ly += 4) { ctx.beginPath(); ctx.moveTo(-22, ly); ctx.lineTo(22, ly); ctx.stroke(); }
  ctx.strokeStyle = '#f3a3a3'; ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-14, 12); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-20, -3); ctx.lineTo(20, -3); ctx.lineTo(12, 9); ctx.quadraticCurveTo(0, 12, -12, 9); ctx.closePath();
  ctx.lineWidth = 2.2; ctx.strokeStyle = COLOR.boatInk; ctx.stroke();
  // 얼굴
  ctx.fillStyle = COLOR.boatInk;
  if (o.face === 'ouch') {
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 6 - 2, 1); ctx.lineTo(s * 6 + 2, 4); ctx.moveTo(s * 6 + 2, 1); ctx.lineTo(s * 6 - 2, 4); ctx.lineWidth = 1.6; ctx.strokeStyle = COLOR.boatInk; ctx.stroke(); }
    circle(ctx, 0, 7, 1.8); ctx.fill();
  } else {
    circle(ctx, -6, 2.5, 1.7); ctx.fill(); circle(ctx, 6, 2.5, 1.7); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 4.5, o.face === 'wow' ? 2.4 : 2.6, o.face === 'wow' ? 0 : .3, o.face === 'wow' ? TAU : Math.PI - .3); ctx.lineWidth = 1.5; ctx.strokeStyle = COLOR.boatInk; ctx.stroke();
    ctx.globalAlpha = .55; ellipse(ctx, -10, 5, 2.4, 1.4); ctx.fillStyle = COLOR.cheek; ctx.fill(); ellipse(ctx, 10, 5, 2.4, 1.4); ctx.fill(); ctx.globalAlpha = 1;
  }
  if (o.flag) {
    ctx.beginPath(); ctx.moveTo(1, -23); ctx.lineTo(1, -38); ctx.lineWidth = 2; ctx.strokeStyle = COLOR.boatInk; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -38); ctx.quadraticCurveTo(9, -36 + Math.sin(t * 6) * 2, 15, -33); ctx.lineTo(1, -29); ctx.closePath(); blob(ctx, COLOR.umb, COLOR.boatInk, 1.6);
  }
  ctx.restore();
  if (o.shield) {
    ctx.save(); ctx.translate(x, y - 4);
    circle(ctx, 0, 0, 27 + Math.sin(t * 5) * 1.5);
    ctx.fillStyle = 'rgba(190,232,255,.22)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 21, Math.PI * 1.15, Math.PI * 1.45); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
}

// ---------- 작은 그림 (카드, 목록, 상태 표시) ----------
export function drawIcon(ctx, id, x, y, s = 1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  switch (id) {
    case 'water': {
      // 물총: 몸통, 물통, 방아쇠, 뿜어 나가는 물
      for (let i = 0; i < 4; i++) { circle(ctx, 30 + i * 9 + Math.sin(t * 6 + i) * 1.5, -14 - i * 3, 4 - i * .5); ctx.fillStyle = 'rgba(95,180,255,.85)'; ctx.fill(); }
      roundRect(ctx, -30, -22, 56, 22, 10); blob(ctx, '#35b6c9');
      roundRect(ctx, 22, -17, 12, 10, 3); blob(ctx, '#2b8fa0');
      roundRect(ctx, -14, -42, 26, 22, 8); blob(ctx, '#ffb347');
      ctx.beginPath(); ctx.moveTo(-8, -36); ctx.lineTo(4, -36); ctx.lineWidth = 3; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -2); ctx.lineTo(-30, 26); ctx.lineTo(-14, 26); ctx.lineTo(-10, -2); ctx.closePath(); blob(ctx, '#2b8fa0');
      ctx.beginPath(); ctx.arc(-2, 2, 7, 0, Math.PI); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ellipse(ctx, -14, -15, 9, 3); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
      break;
    }
    case 'play': {
      // 비치볼과 음표
      const r = 26;
      circle(ctx, 0, 0, r); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.save(); circle(ctx, 0, 0, r); ctx.clip();
      const cols = ['#ef4b5a', '#ffd24d', '#3fa9f5', '#5fd38a'];
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, t * .8 + i * Math.PI / 2, t * .8 + i * Math.PI / 2 + Math.PI / 4); ctx.closePath(); ctx.fillStyle = cols[i]; ctx.fill(); }
      ctx.restore();
      circle(ctx, 0, 0, r); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      circle(ctx, -9, -10, 6); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
      ctx.fillStyle = INK; ellipse(ctx, 34, 14 + Math.sin(t * 4) * 3, 6, 4.5, -.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(39, 12 + Math.sin(t * 4) * 3); ctx.lineTo(39, -16 + Math.sin(t * 4) * 3); ctx.lineTo(48, -10 + Math.sin(t * 4) * 3); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'snack': case 'bread': {
      // 붕어빵
      ctx.rotate(-.15);
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.bezierCurveTo(-26, -22, 14, -24, 22, -4); ctx.lineTo(36, -16); ctx.quadraticCurveTo(32, 0, 36, 16); ctx.lineTo(22, 4); ctx.bezierCurveTo(14, 24, -26, 22, -30, 0); ctx.closePath();
      const g = ctx.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#f6c46a'); g.addColorStop(1, '#d28a35');
      blob(ctx, g);
      ctx.strokeStyle = 'rgba(140,80,20,.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(-6 + i * 9, -6 + j * 10, 4.5, .2, Math.PI - .2); ctx.stroke(); }
      circle(ctx, -20, -4, 3); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-28, 4); ctx.quadraticCurveTo(-24, 7, -20, 5); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'cocoa': {
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-10 + i * 10, -26); ctx.bezierCurveTo(-16 + i * 10, -34 - Math.sin(t * 3 + i) * 3, -4 + i * 10, -38, -10 + i * 10, -48); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); }
      roundRect(ctx, -22, -22, 40, 40, 9); blob(ctx, '#ff8fa8');
      ctx.beginPath(); ctx.arc(20, -2, 9, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff8fa8'; ctx.stroke();
      ellipse(ctx, -2, -20, 18, 4); blob(ctx, '#7a4528', INK, 2);
      circle(ctx, -2, 2, 6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(2, 2); ctx.moveTo(-2, -2); ctx.lineTo(-2, 6); ctx.lineWidth = 2; ctx.strokeStyle = '#ff8fa8'; ctx.stroke();
      break;
    }
    case 'candy': {
      const cols = ['#ffd24d', '#ff7fa8', '#7fd6ff', '#9be27b'];
      [[-12, 4], [10, -6], [6, 14], [-4, -16]].forEach(([cx, cy], i) => { star(ctx, cx, cy, 11, 5.5, 5, t * (i % 2 ? 1 : -1)); blob(ctx, cols[i], INK, 2); });
      break;
    }
    case 'praise': {
      drawUmbrella(ctx, 0, 40, t, 0, t, .42);
      heart(ctx, 22, -16 + Math.sin(t * 4) * 3, 9); blob(ctx, COLOR.pink, INK, 2);
      break;
    }
    case 'splash': {
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .45; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 18, 8 + Math.sin(a) * 22, 4, 7, a + Math.PI / 2, 0, TAU); blob(ctx, '#7fc4ff', INK, 1.8); }
      ellipse(ctx, 0, 16, 26, 7); blob(ctx, '#5f93c2', INK, 2);
      break;
    }
    case 'top': ctx.scale(.55, .55); drawTop(ctx, 0, -30, t * 6, t); break;
    case 'riddle': {
      roundRect(ctx, -26, -26, 52, 42, 14); blob(ctx, '#fff6c9');
      ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(-12, 28); ctx.lineTo(4, 16); ctx.fillStyle = '#fff6c9'; ctx.fill();
      label(ctx, '?', 0, -4, { size: 34, fill: COLOR.umb, width: 4 });
      break;
    }
    case 'mimic': {
      ctx.beginPath(); for (let a = 0; a < 14; a += .3) { const r = a * 1.9, px = Math.cos(a + t * 3) * r, py = Math.sin(a + t * 3) * r; if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.lineWidth = 5; ctx.strokeStyle = COLOR.coat; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'heart': heart(ctx, 0, 0, 12); blob(ctx, COLOR.pink, INK, 2); break;
    case 'smile': circle(ctx, 0, 0, 13); blob(ctx, COLOR.gold, INK, 2.5); ctx.fillStyle = INK; circle(ctx, -4.5, -3, 1.8); ctx.fill(); circle(ctx, 4.5, -3, 1.8); ctx.fill(); ctx.beginPath(); ctx.arc(0, 1, 6, .2, Math.PI - .2); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); break;
    case 'bolt': ctx.beginPath(); ctx.moveTo(4, -15); ctx.lineTo(-8, 2); ctx.lineTo(0, 2); ctx.lineTo(-4, 15); ctx.lineTo(9, -3); ctx.lineTo(1, -3); ctx.closePath(); blob(ctx, '#ff9c3d', INK, 2.2); break;
    case 'spark': star(ctx, 0, 0, 13, 5, 4, t * 2); blob(ctx, '#fff27a', INK, 2); break;
    case 'drop': ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(10, -2, 10, 10, 0, 10); ctx.bezierCurveTo(-10, 10, -10, -2, 0, -14); blob(ctx, '#7fc4ff', INK, 2.2); break;
    default:
  }
  ctx.restore();
}
export function star(ctx, x, y, R, r, n = 5, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
export function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * .9);
  ctx.bezierCurveTo(x - s * 1.4, y - s * .1, x - s * .7, y - s * 1.2, x, y - s * .45);
  ctx.bezierCurveTo(x + s * .7, y - s * 1.2, x + s * 1.4, y - s * .1, x, y + s * .9);
  ctx.closePath();
}
// 빗방울 모양 (위험 탄)
export function raindrop(ctx, x, y, r, vx, vy, fill, glow) {
  // 둥근 쪽이 앞, 뾰족한 꼬리가 뒤. 멈춰 있으면 꼬리가 위로.
  const a = vx || vy ? Math.atan2(vy, vx) + Math.PI / 2 : Math.PI;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(0, r * 2.1); ctx.bezierCurveTo(r * 1.15, r * .4, r * 1.05, -r, 0, -r); ctx.bezierCurveTo(-r * 1.05, -r, -r * 1.15, r * .4, 0, r * 2.1);
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = glow; ctx.stroke();
  circle(ctx, -r * .3, -r * .1, r * .35); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
  ctx.restore();
}
