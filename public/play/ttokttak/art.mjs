// 똑딱 경: 한밤의 시계탑, 벡터 그림 (Canvas 2D 로 직접 그린다. 바깥 이미지 없음, 글꼴은 시스템 글꼴만)
export const FONT = 'ui-rounded, "SF Pro Rounded", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
export const INK = '#1d1838';
export const COLOR = {
  navy: '#121d44', navyMid: '#1e2d63', navyLight: '#33488a', night: '#0b1230',
  brass: '#d9a441', brassDark: '#9a6b22', brassLight: '#f6d488', brassDeep: '#6e4a17',
  cream: '#f8efd6', creamDark: '#e4d3a8', creamLight: '#fffaf0',
  mint: '#5fe3c0', mintDark: '#2a9f84', mintLight: '#c3f7e8',
  coral: '#ff6f61', coralDark: '#c8423a', coralLight: '#ffb0a6',
  gold: '#ffd25e', lilac: '#b9a7ff', lilacDark: '#7a66d1',
  fur: '#d8d1e6', furDark: '#a79fbd', furLight: '#f3effa', pink: '#ff9fb4',
  cape: '#173f57', capeLight: '#24607c',
};
const TAU = Math.PI * 2;

export function font(size, weight = 800) { return `${weight} ${size}px ${FONT}`; }
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}
function fillStroke(ctx, fill, stroke = INK, width = 3) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, TAU); }
// 글자 테두리 + 채우기
export function label(ctx, text, x, y, { size = 20, fill = '#fff', stroke = INK, width = 5, align = 'center', base = 'middle', weight = 800 } = {}) {
  ctx.font = font(size, weight); ctx.textAlign = align; ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); }
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// 글을 너비에 맞게 줄바꿈 (띄어쓰기를 먼저 살리고, 긴 낱말은 글자 단위로)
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
export function brassGrad(ctx, x0, y0, x1, y1, light = COLOR.brassLight, mid = COLOR.brass, dark = COLOR.brassDark) {
  const gr = ctx.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, light); gr.addColorStop(.55, mid); gr.addColorStop(1, dark); return gr;
}

// ---------- 톱니바퀴 ----------
export function gearPath(ctx, x, y, r, teeth, rot = 0, depth = .2) {
  const inner = r * (1 - depth), step = TAU / teeth;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * step;
    ctx.lineTo(x + Math.cos(a - step * .5) * inner, y + Math.sin(a - step * .5) * inner);
    ctx.lineTo(x + Math.cos(a - step * .24) * r, y + Math.sin(a - step * .24) * r);
    ctx.lineTo(x + Math.cos(a + step * .24) * r, y + Math.sin(a + step * .24) * r);
    ctx.lineTo(x + Math.cos(a + step * .5) * inner, y + Math.sin(a + step * .5) * inner);
  }
  ctx.closePath();
}
// o: { fill, stroke, width, hole, spokes, shade }
export function drawGear(ctx, x, y, r, teeth, rot, o = {}) {
  gearPath(ctx, x, y, r, teeth, rot, o.depth ?? .2);
  ctx.fillStyle = o.fill || brassGrad(ctx, x - r, y - r, x + r, y + r);
  ctx.fill();
  if (o.stroke !== null) { ctx.lineWidth = o.width ?? 3; ctx.strokeStyle = o.stroke || INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  const ring = r * .62;
  ctx.lineWidth = Math.max(1.5, r * .07); ctx.strokeStyle = o.shade || 'rgba(60,35,10,.35)';
  circle(ctx, x, y, ring); ctx.stroke();
  const spokes = o.spokes ?? (r > 30 ? 5 : 0);
  if (spokes) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = o.cut || 'rgba(20,18,46,.55)';
    for (let i = 0; i < spokes; i++) {
      const a0 = i * TAU / spokes + .22, a1 = (i + 1) * TAU / spokes - .22;
      ctx.beginPath(); ctx.arc(0, 0, ring * .9, a0, a1); ctx.arc(0, 0, r * .26, a1, a0, true); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  circle(ctx, x, y, o.hole ?? r * .18); fillStroke(ctx, o.holeFill || COLOR.navy, o.stroke === null ? null : INK, 2);
}

// ---------- 별, 화살표, 작은 그림 ----------
export function starPath(ctx, x, y, r, rot = 0, points = 5, inner = .45) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / points, rr = i % 2 ? r * inner : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
export function drawStar(ctx, x, y, r, rot = 0, fill = COLOR.mint, stroke = INK) {
  starPath(ctx, x, y, r, rot); fillStroke(ctx, fill, stroke, Math.max(1.5, r * .18));
  starPath(ctx, x - r * .1, y - r * .14, r * .42, rot); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
}
const ARROW_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
export function drawArrow(ctx, x, y, dir, size, fill = '#fff', stroke = INK) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ARROW_ANGLE[dir] ?? 0);
  ctx.beginPath();
  ctx.moveTo(size * .62, 0); ctx.lineTo(-size * .05, -size * .58); ctx.lineTo(-size * .05, -size * .24); ctx.lineTo(-size * .58, -size * .24);
  ctx.lineTo(-size * .58, size * .24); ctx.lineTo(-size * .05, size * .24); ctx.lineTo(-size * .05, size * .58); ctx.closePath();
  ctx.lineJoin = 'round'; fillStroke(ctx, fill, stroke, Math.max(2, size * .14));
  ctx.restore();
}
export function drawBellIcon(ctx, x, y, s = 1, swing = 0, fill = COLOR.gold) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(swing);
  ctx.beginPath(); ctx.moveTo(-16, 12); ctx.quadraticCurveTo(-15, -14, 0, -16); ctx.quadraticCurveTo(15, -14, 16, 12); ctx.quadraticCurveTo(19, 16, 21, 17); ctx.lineTo(-21, 17); ctx.quadraticCurveTo(-19, 16, -16, 12); ctx.closePath();
  fillStroke(ctx, brassGrad(ctx, -16, -16, 16, 17, '#fff0b8', fill, COLOR.brassDark), INK, 3);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-8, -6, -2, -10); ctx.stroke();
  circle(ctx, 0, -19, 4); fillStroke(ctx, COLOR.brassDark, INK, 2);
  circle(ctx, 0, 20, 5); fillStroke(ctx, COLOR.brassDark, INK, 2.5);
  ctx.restore();
}
export function drawMoonNote(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(-3, 0, 17, Math.PI * .28, Math.PI * 1.72); ctx.arc(5, -4, 13, Math.PI * 1.6, Math.PI * .4, true); ctx.closePath();
  fillStroke(ctx, COLOR.cream, INK, 3);
  ctx.fillStyle = COLOR.mint; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ellipse(ctx, 12, 12, 5.5, 4.2, -.4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(17, 11); ctx.lineTo(17, -10); ctx.quadraticCurveTo(22, -6, 24, -2); ctx.stroke();
  ctx.restore();
}
export function drawSnackIcon(ctx, id, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round';
  if (id === 'cheese') {
    ctx.beginPath(); ctx.moveTo(-18, 10); ctx.lineTo(18, 10); ctx.lineTo(18, -4); ctx.lineTo(-18, -14); ctx.closePath();
    fillStroke(ctx, '#ffd24d', INK, 3);
    ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(18, -4); ctx.lineTo(10, -12); ctx.closePath(); fillStroke(ctx, '#ffe88a', INK, 2.5);
    ctx.fillStyle = '#e8a91c'; for (const [cx, cy, r] of [[-8, 1, 3.5], [6, 4, 2.6], [11, -1, 2], [-1, -4, 2]]) { circle(ctx, cx, cy, r); ctx.fill(); }
  } else if (id === 'milk') {
    roundRect(ctx, -13, -12, 26, 26, 6); fillStroke(ctx, COLOR.creamLight, INK, 3);
    ctx.beginPath(); ctx.arc(14, 1, 7, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = COLOR.lilac; ctx.fillRect(-10, 2, 20, 4);
    ctx.strokeStyle = 'rgba(29,24,56,.45)'; ctx.lineWidth = 2.5;
    for (const dx of [-5, 3]) { ctx.beginPath(); ctx.moveTo(dx, -16); ctx.quadraticCurveTo(dx + 4, -20, dx, -24); ctx.quadraticCurveTo(dx - 4, -28, dx, -31); ctx.stroke(); }
  } else {
    for (const [dx, dy, r] of [[-8, 2, -.5], [6, -2, .4], [0, 8, .1]]) {
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(r);
      ellipse(ctx, 0, 0, 6, 10); fillStroke(ctx, '#3b3550', INK, 2.5);
      ctx.strokeStyle = '#e9e3f5'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-3.5, -5); ctx.lineTo(-3.5, 5); ctx.moveTo(3.5, -5); ctx.lineTo(3.5, 5); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---------- 째깍이 (태엽 생쥐) ----------
// 원점은 맞는 점(몸 한가운데). o: { t, dir, moving, key(열쇠 회전), winding, alpha, down, scale, cheer, sit }
export function drawMouse(ctx, x, y, o = {}) {
  const t = o.t || 0, dir = o.dir || 1, s = o.scale || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (o.down) ctx.rotate(Math.PI * .92);
  const hop = o.moving ? Math.abs(Math.sin(t * 15)) * 2.2 : o.cheer ? Math.abs(Math.sin(t * 6)) * 6 : 0;
  ctx.translate(0, -hop);
  // 꼬리 (용수철처럼 돌돌)
  ctx.strokeStyle = COLOR.furDark; ctx.lineWidth = 3;
  const wag = Math.sin(t * (o.moving ? 12 : 3)) * 3;
  ctx.beginPath(); ctx.moveTo(-15, 3); ctx.bezierCurveTo(-26, 6, -32, -2 + wag, -27, -9); ctx.bezierCurveTo(-23, -14, -18, -8, -23, -5); ctx.stroke();
  // 발
  const step = o.moving ? Math.sin(t * 15) * 3 : 0;
  ctx.fillStyle = COLOR.pink; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ellipse(ctx, -7 + step, 10, 4.5, 3); ctx.fill(); ctx.stroke();
  ellipse(ctx, 6 - step, 10, 4.5, 3); ctx.fill(); ctx.stroke();
  // 뒤쪽 귀
  circle(ctx, 1, -14, 6.5); fillStroke(ctx, COLOR.furDark, INK, 2.5);
  // 몸
  ctx.beginPath(); ctx.moveTo(-16, 3); ctx.bezierCurveTo(-17, -12, -2, -15, 9, -12); ctx.bezierCurveTo(17, -11, 23, -5, 23, -2); ctx.bezierCurveTo(22, 2, 16, 4, 12, 6); ctx.bezierCurveTo(6, 10, -12, 11, -16, 3); ctx.closePath();
  fillStroke(ctx, COLOR.fur, INK, 3);
  ctx.beginPath(); ctx.moveTo(-10, 6); ctx.bezierCurveTo(-4, 10, 8, 8, 13, 4); ctx.bezierCurveTo(6, 3, -4, 4, -10, 6); ctx.fillStyle = COLOR.furLight; ctx.fill();
  // 옆구리 나사 (장난감이라서)
  circle(ctx, -5, -1, 2.6); fillStroke(ctx, COLOR.brass, INK, 1.6);
  ctx.beginPath(); ctx.moveTo(-6.6, -1); ctx.lineTo(-3.4, -1); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  // 앞쪽 귀
  circle(ctx, 7, -15, 7.5); fillStroke(ctx, COLOR.fur, INK, 2.5);
  circle(ctx, 7.5, -15, 4.2); ctx.fillStyle = COLOR.pink; ctx.fill();
  // 눈, 코, 수염
  if (o.down) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(17, -3); ctx.moveTo(17, -8); ctx.lineTo(12, -3); ctx.stroke(); }
  else if (o.cheer) { ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(14.5, -5, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  else {
    const blink = (t % 3.3) < .12;
    if (blink) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, -6); ctx.lineTo(17, -6); ctx.stroke(); }
    else { circle(ctx, 14.5, -6, 2.6); ctx.fillStyle = INK; ctx.fill(); circle(ctx, 15.4, -7, .9); ctx.fillStyle = '#fff'; ctx.fill(); }
  }
  circle(ctx, 23, -2.5, 2.6); fillStroke(ctx, COLOR.pink, INK, 1.5);
  circle(ctx, 17, -1, 2.2); ctx.fillStyle = 'rgba(255,140,170,.45)'; ctx.fill();
  ctx.strokeStyle = 'rgba(29,24,56,.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(20, -1); ctx.lineTo(28, -3); ctx.moveTo(20, 0); ctx.lineTo(28, 2); ctx.stroke();
  // 등의 태엽 열쇠 (돈다)
  const k = o.key || 0, cw = Math.cos(k), wide = Math.abs(cw) * 7 + 1.2;
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-3, -12); ctx.lineTo(-3, -20); ctx.stroke();
  ctx.fillStyle = cw > 0 ? COLOR.brassLight : COLOR.brass;
  ellipse(ctx, -3 - wide * .55, -23, wide * .55, 4.6); ctx.fill(); ctx.stroke();
  ellipse(ctx, -3 + wide * .55, -23, wide * .55, 4.6); ctx.fill(); ctx.stroke();
  if (o.winding) {
    ctx.strokeStyle = COLOR.mint; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const a = t * 9 + i * TAU / 3; ctx.beginPath(); ctx.arc(-3, -23, 11, a, a + .7); ctx.stroke(); }
  }
  ctx.restore();
}

// ---------- 똑딱 경 (태엽 기사) ----------
// 원점은 두 발 사이 땅. 키는 330쯤. o: { t, face, nod, pose, hurt, jolt, key, yawn, sit, lie, glow, cap }
const FACE_HANDS = {
  sleepy: [30, 160], asleep: [62, 128], startled: [-32, -148], smug: [-24, -156], ouch: [-8, 196], dizzy: null,
};
function clockFace(ctx, cx, cy, r, o) {
  const t = o.t || 0, face = o.face || 'sleepy';
  // 테두리 (황동)
  circle(ctx, cx, cy, r); fillStroke(ctx, brassGrad(ctx, cx - r, cy - r, cx + r, cy + r), INK, 3.5);
  const fr = r - 9;
  const gr = ctx.createRadialGradient(cx - fr * .3, cy - fr * .35, 2, cx, cy, fr);
  gr.addColorStop(0, COLOR.creamLight); gr.addColorStop(1, COLOR.creamDark);
  circle(ctx, cx, cy, fr); fillStroke(ctx, gr, INK, 2);
  // 눈금
  ctx.strokeStyle = 'rgba(29,24,56,.55)';
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + i * TAU / 12, big = i % 3 === 0;
    ctx.lineWidth = big ? 3 : 1.6;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (fr - 2), cy + Math.sin(a) * (fr - 2)); ctx.lineTo(cx + Math.cos(a) * (fr - (big ? 9 : 5)), cy + Math.sin(a) * (fr - (big ? 9 : 5))); ctx.stroke();
  }
  // 볼
  ctx.fillStyle = 'rgba(255,150,160,.35)';
  ellipse(ctx, cx - 26, cy + 10, 8, 5); ctx.fill(); ellipse(ctx, cx + 26, cy + 10, 8, 5); ctx.fill();
  // 눈
  const ey = cy - 8, ex = 18;
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    const x = cx + side * ex;
    if (face === 'sleepy') {
      ctx.beginPath(); ctx.ellipse(x, ey + 1, 6, 6.5, 0, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - side * 8, ey - 1); ctx.lineTo(x + side * 8, ey + 2.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(29,24,56,.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, ey + 7, 6, Math.PI * .15, Math.PI * .85); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 3;
    } else if (face === 'asleep') {
      ctx.beginPath(); ctx.arc(x, ey, 6, Math.PI * .1, Math.PI * .9); ctx.stroke();
    } else if (face === 'startled') {
      circle(ctx, x, ey, 8.5); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      circle(ctx, x + side * .5, ey + 1, 3.6); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 7, ey - 15); ctx.lineTo(x + 7, ey - 17 + side * 1.5); ctx.stroke();
    } else if (face === 'smug') {
      ctx.beginPath(); ctx.arc(x, ey + 4, 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else if (face === 'ouch') {
      ctx.beginPath(); ctx.moveTo(x - side * 6, ey - 6); ctx.lineTo(x + side * 5, ey); ctx.lineTo(x - side * 6, ey + 6); ctx.stroke();
    } else if (face === 'dizzy') {
      ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i < 26; i++) { const a = i * .55 + t * 6 * side, rr = i * .32; ctx.lineTo(x + Math.cos(a) * rr, ey + Math.sin(a) * rr); }
      ctx.stroke(); ctx.lineWidth = 3;
    }
  }
  if (o.glow) {
    ctx.save(); ctx.globalAlpha = o.glow; ctx.fillStyle = COLOR.mint; ctx.shadowColor = COLOR.mint; ctx.shadowBlur = 16;
    for (const side of [-1, 1]) { circle(ctx, cx + side * ex, ey, 5); ctx.fill(); }
    ctx.restore();
  }
  // 입
  const my = cy + 22, yawn = o.yawn || 0;
  if (yawn > .05) { ellipse(ctx, cx, my, 6 + yawn * 3, 3 + yawn * 9); fillStroke(ctx, '#5a2c44', INK, 2.5); ellipse(ctx, cx, my + 2 + yawn * 4, 4, 2 + yawn * 3); ctx.fillStyle = COLOR.pink; ctx.fill(); }
  else if (face === 'startled') { ellipse(ctx, cx, my, 4.5, 5.5); fillStroke(ctx, '#5a2c44', INK, 2.5); }
  else if (face === 'smug') { ctx.beginPath(); ctx.moveTo(cx - 8, my); ctx.quadraticCurveTo(cx + 2, my + 6, cx + 10, my - 3); ctx.lineWidth = 3; ctx.stroke(); }
  else if (face === 'ouch') { ctx.beginPath(); ctx.moveTo(cx - 9, my + 2); for (let i = 1; i <= 6; i++) ctx.lineTo(cx - 9 + i * 3, my + (i % 2 ? -2 : 2)); ctx.lineWidth = 2.5; ctx.stroke(); }
  else if (face === 'asleep') { ellipse(ctx, cx, my, 3.5, 3); fillStroke(ctx, '#5a2c44', INK, 2); }
  else { ctx.beginPath(); ctx.moveTo(cx - 6, my + 1); ctx.quadraticCurveTo(cx, my + 4, cx + 6, my + 1); ctx.lineWidth = 2.5; ctx.stroke(); }
  // 콧수염 = 시곗바늘 두 개
  const hy = cy + 9;
  let angles = FACE_HANDS[face];
  if (!angles) angles = [t * 400 % 360, -t * 260 % 360];
  for (const [i, deg] of angles.entries()) {
    const a = deg * Math.PI / 180, len = i === 0 ? 27 : 22, w = i === 0 ? 4 : 5.5;
    ctx.save(); ctx.translate(cx, hy); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, -w / 2); ctx.lineTo(len - 6, -w / 2 - 1); ctx.lineTo(len, 0); ctx.lineTo(len - 6, w / 2 + 1); ctx.lineTo(0, w / 2); ctx.closePath();
    fillStroke(ctx, COLOR.navy, INK, 1.5);
    circle(ctx, len - 9, 0, 2.2); ctx.fillStyle = COLOR.brassLight; ctx.fill();
    ctx.restore();
  }
  circle(ctx, cx, hy, 4.5); fillStroke(ctx, COLOR.brass, INK, 2);
}
function capOn(ctx, cx, cy, r, t) {
  // 잠잘 때 쓰는 고깔 잠모자
  ctx.save(); ctx.translate(cx, cy - r + 6); ctx.rotate(-.35 + Math.sin(t * 1.3) * .05);
  ctx.beginPath(); ctx.moveTo(-r * .85, 6); ctx.quadraticCurveTo(-10, -60, 46, -54); ctx.quadraticCurveTo(10, -30, r * .85, 6); ctx.closePath();
  fillStroke(ctx, COLOR.lilacDark, INK, 3);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-r * .4, -10); ctx.quadraticCurveTo(0, -36, 30, -46); ctx.stroke();
  roundRect(ctx, -r * .95, -2, r * 1.9, 14, 7); fillStroke(ctx, COLOR.creamLight, INK, 2.5);
  circle(ctx, 48, -54, 8); fillStroke(ctx, COLOR.creamLight, INK, 2.5);
  ctx.restore();
}
export function drawKnight(ctx, x, y, o = {}) {
  const t = o.t || 0, s = o.scale || 1, hurt = o.hurt || 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (o.lie) ctx.rotate(-Math.PI / 2 + .08);   // 누우면 머리가 왼쪽
  if (hurt > 0) { ctx.translate(Math.sin(t * 70) * hurt * 6, 0); ctx.rotate(hurt * .06); }
  ctx.translate(0, -(o.jolt || 0) * 22);
  const sit = o.sit ? 1 : 0, breathe = Math.sin(t * 2.1) * 1.6, sway = Math.sin(t * 1.3) * 3;
  const hipY = sit ? -38 : -66, bodyY = sit ? 30 : 0;
  // 등의 태엽 열쇠 (축은 뒤로, 손잡이가 돈다)
  if (!o.noKey) {
    const kx = -86, ky = -224 + bodyY, k = o.key || 0, cw = Math.cos(k), wide = Math.abs(cw) * 26 + 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-24, -176 + bodyY); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = COLOR.brassDark; ctx.lineWidth = 6; ctx.stroke();
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(-.55);
    ctx.fillStyle = cw > 0 ? brassGrad(ctx, -20, -30, 20, 30) : COLOR.brassDark; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    for (const side of [-1, 1]) { ellipse(ctx, 0, side * 17, wide * .5, 15); ctx.fill(); ctx.stroke(); ellipse(ctx, 0, side * 17, wide * .22, 6); ctx.fillStyle = COLOR.night; ctx.fill(); ctx.fillStyle = cw > 0 ? brassGrad(ctx, -20, -30, 20, 30) : COLOR.brassDark; }
    circle(ctx, 0, 0, 6); fillStroke(ctx, COLOR.brass, INK, 2.5);
    ctx.restore();
  }
  // 망토 (뒤)
  ctx.beginPath();
  ctx.moveTo(-54, -206 + bodyY); ctx.bezierCurveTo(-80 + sway * .5, -140, -92 + sway, -70, -84 + sway, -30 + bodyY * .4);
  ctx.quadraticCurveTo(-40, -18 + bodyY * .4, 0 + sway, -26 + bodyY * .4); ctx.quadraticCurveTo(44, -16 + bodyY * .4, 84 + sway, -32 + bodyY * .4);
  ctx.bezierCurveTo(92 + sway, -70, 80 + sway * .5, -140, 54, -206 + bodyY); ctx.closePath();
  fillStroke(ctx, COLOR.cape, INK, 3.5);
  ctx.strokeStyle = COLOR.mint; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-82 + sway, -36 + bodyY * .4); ctx.quadraticCurveTo(-40, -24 + bodyY * .4, 0 + sway, -32 + bodyY * .4); ctx.quadraticCurveTo(44, -22 + bodyY * .4, 82 + sway, -38 + bodyY * .4); ctx.stroke();
  // 다리와 장화
  if (sit) {
    for (const side of [-1, 1]) {
      roundRect(ctx, side * 18 - 12, -40, 24, 26, 8); fillStroke(ctx, COLOR.navyMid, INK, 3);
      ctx.beginPath(); ctx.ellipse(side * 44, -10, 22, 12, side * .2, 0, TAU); fillStroke(ctx, COLOR.navy, INK, 3);
      ctx.beginPath(); ctx.ellipse(side * 56, -12, 10, 9, 0, 0, TAU); fillStroke(ctx, COLOR.brass, INK, 2.5);
    }
  } else {
    for (const side of [-1, 1]) {
      roundRect(ctx, side * 18 - 9, -74, 18, 62, 6); fillStroke(ctx, COLOR.navyMid, INK, 3);
      circle(ctx, side * 18, -46, 8); fillStroke(ctx, COLOR.brass, INK, 2.5);
      roundRect(ctx, side * 18 - 14 + (side > 0 ? 2 : -6), -20, 30, 20, 9); fillStroke(ctx, COLOR.navy, INK, 3);
      ctx.beginPath(); ctx.ellipse(side * 18 + side * 10, -6, 7, 6, 0, 0, TAU); fillStroke(ctx, COLOR.brass, INK, 2);
    }
  }
  // 겉옷 (치마 모양)
  const ty = bodyY;
  ctx.beginPath(); ctx.moveTo(-40, -152 + ty); ctx.lineTo(40, -152 + ty); ctx.lineTo(52, hipY + ty * .1 + (sit ? 10 : 0));
  for (let i = 4; i >= -4; i--) ctx.quadraticCurveTo(i * 12 + 6, hipY + 9 + ty * .1 + (sit ? 10 : 0), i * 12 - 6 + (i === -4 ? -6 : 0), hipY + ty * .1 + (sit ? 10 : 0));
  ctx.closePath(); fillStroke(ctx, COLOR.navyLight, INK, 3);
  ctx.fillStyle = COLOR.brass; ctx.fillRect(-7, -150 + ty, 14, hipY + 150 + (sit ? 10 : 0));
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-7, -150 + ty, 14, hipY + 150 + (sit ? 10 : 0));
  // 가슴판
  ctx.beginPath(); ctx.moveTo(-46, -206 + ty + breathe); ctx.quadraticCurveTo(0, -222 + ty + breathe, 46, -206 + ty + breathe); ctx.quadraticCurveTo(50, -160 + ty, 36, -142 + ty); ctx.quadraticCurveTo(0, -130 + ty, -36, -142 + ty); ctx.quadraticCurveTo(-50, -160 + ty, -46, -206 + ty + breathe); ctx.closePath();
  fillStroke(ctx, brassGrad(ctx, -46, -220 + ty, 46, -134 + ty), INK, 3.5);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-32, -196 + ty); ctx.quadraticCurveTo(-36, -170 + ty, -26, -152 + ty); ctx.stroke();
  drawGear(ctx, 0, -176 + ty + breathe * .5, 17, 10, t * .6, { fill: COLOR.navy, spokes: 0, hole: 5, holeFill: COLOR.mint, shade: 'rgba(95,227,192,.6)' });
  // 허리띠와 시계 버클
  roundRect(ctx, -42, -150 + ty, 84, 13, 5); fillStroke(ctx, COLOR.brassDeep, INK, 2.5);
  circle(ctx, 0, -143.5 + ty, 9); fillStroke(ctx, COLOR.cream, INK, 2.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(0, -143.5 + ty); ctx.lineTo(0, -149 + ty); ctx.moveTo(0, -143.5 + ty); ctx.lineTo(4, -142 + ty); ctx.stroke();
  // 오른손(화면 오른쪽): 큰 시곗바늘 창 (누워 자면 내려놓는다)
  const lx = 74, grip = -128 + ty;
  if (!o.lie) {
  ctx.save(); ctx.translate(lx, grip); ctx.rotate(o.pose === 'point' ? .1 : .03 + Math.sin(t * 1.1) * .015);
  ctx.beginPath(); ctx.moveTo(-5, 124 - ty); ctx.lineTo(-4, -170); ctx.lineTo(4, -170); ctx.lineTo(5, 124 - ty); ctx.closePath();
  fillStroke(ctx, brassGrad(ctx, -5, 0, 5, 0), INK, 3);
  // 창끝 = 바늘 끝 장식 (열린 고리 + 뾰족한 끝)
  ctx.beginPath(); ctx.moveTo(0, -226); ctx.lineTo(15, -186); ctx.quadraticCurveTo(6, -180, 4, -170); ctx.lineTo(-4, -170); ctx.quadraticCurveTo(-6, -180, -15, -186); ctx.closePath();
  fillStroke(ctx, brassGrad(ctx, -15, -226, 15, -170), INK, 3);
  circle(ctx, 0, -192, 6.5); ctx.fillStyle = COLOR.night; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  circle(ctx, 0, -150, 10); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = COLOR.brass; ctx.stroke();
  // 작은 민트 깃발
  ctx.beginPath(); ctx.moveTo(4, -164); ctx.quadraticCurveTo(26 + Math.sin(t * 4) * 4, -158, 34, -150 + Math.sin(t * 4 + 1) * 3); ctx.quadraticCurveTo(22, -146, 4, -140); ctx.closePath(); fillStroke(ctx, COLOR.mint, INK, 2.5);
  ctx.restore();
  }
  // 팔
  const arm = (fromX, fromY, toX, toY) => {
    ctx.strokeStyle = INK; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
    ctx.strokeStyle = COLOR.navyMid; ctx.lineWidth = 14; ctx.stroke();
    circle(ctx, toX, toY, 11); fillStroke(ctx, COLOR.brassLight, INK, 3);
  };
  if (o.lie) arm(50, -196 + ty, 58, -126 + ty); else arm(50, -196 + ty, lx, grip + 4);
  if (o.pose === 'point') arm(-50, -196 + ty, -112, -236 + ty);
  else if (o.lie || o.sit) arm(-50, -196 + ty, -62, -126 + ty);
  else arm(-50, -196 + ty, -64 - Math.sin(t * 1.5) * 2, -124 + ty);
  // 어깨 갑옷
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * 50, -198 + ty, 22, Math.PI, 0); ctx.quadraticCurveTo(side * 50 + 22, -184 + ty, side * 50, -182 + ty); ctx.quadraticCurveTo(side * 50 - 22, -184 + ty, side * 50 - 22, -198 + ty);
    fillStroke(ctx, brassGrad(ctx, side * 50 - 22, -220 + ty, side * 50 + 22, -182 + ty), INK, 3);
    for (const dx of [-11, 0, 11]) { circle(ctx, side * 50 + dx, -201 + ty + Math.abs(dx) * .3, 2.2); ctx.fillStyle = COLOR.brassDeep; ctx.fill(); }
  }
  // 목 가리개
  roundRect(ctx, -26, -224 + ty, 52, 20, 8); fillStroke(ctx, COLOR.navy, INK, 3);
  // 머리 (시계 얼굴 투구). 꾸벅 졸면 앞으로 숙여진다.
  const nod = o.nod || 0;
  ctx.save(); ctx.translate(0, -214 + ty); ctx.rotate(nod * .32 + (o.lie ? .1 : 0)); ctx.translate(nod * 4, nod * 10);
  // 투구 꼭대기 장식과 깃털
  ctx.beginPath(); ctx.moveTo(4, -100); ctx.bezierCurveTo(30, -132 + sway, 70, -122 + sway, 82 + sway, -96); ctx.bezierCurveTo(58, -110, 34, -104, 10, -92); ctx.closePath();
  fillStroke(ctx, COLOR.mint, INK, 3);
  ctx.strokeStyle = COLOR.mintDark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, -98); ctx.bezierCurveTo(36, -114, 58, -114, 76, -100); ctx.stroke();
  drawBellIcon(ctx, 0, -104, .62, Math.sin(t * 2) * .08);
  clockFace(ctx, 0, -50, 54, { t, face: o.face, yawn: o.yawn, glow: o.glow });
  if (o.cap) capOn(ctx, 0, -50, 54, t);
  ctx.restore();
  ctx.restore();
}

// ---------- 탄막 그림 ----------
export function drawCuckoo(ctx, x, y, angle, t, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(s, s);
  const flap = Math.sin(t * 30) * .6;
  ctx.lineJoin = 'round';
  // 꼬리
  ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-26, -9); ctx.lineTo(-24, 0); ctx.lineTo(-27, 8); ctx.closePath(); fillStroke(ctx, COLOR.brassDark, INK, 2.5);
  // 몸
  ellipse(ctx, 0, 0, 16, 11); fillStroke(ctx, '#7b5236', INK, 3);
  ellipse(ctx, 4, 4, 9, 5); ctx.fillStyle = '#f3d9b0'; ctx.fill();
  // 날개
  ctx.save(); ctx.translate(-2, -3); ctx.rotate(-.4 + flap);
  ellipse(ctx, -4, -6, 11, 6); fillStroke(ctx, '#5d3a22', INK, 2.5);
  ctx.restore();
  // 머리와 부리
  circle(ctx, 12, -4, 7.5); fillStroke(ctx, '#7b5236', INK, 2.5);
  ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(27, -3); ctx.lineTo(18, 0); ctx.closePath(); fillStroke(ctx, COLOR.gold, INK, 2);
  circle(ctx, 14, -6, 2); ctx.fillStyle = INK; ctx.fill();
  ctx.restore();
}
export function drawScrew(ctx, x, y, r, rot, big = false) {
  ctx.save(); ctx.translate(x, y);
  circle(ctx, 0, 0, r); fillStroke(ctx, brassGrad(ctx, -r, -r, r, r, '#fff1c2', big ? COLOR.coral : COLOR.brass, big ? COLOR.coralDark : COLOR.brassDark), INK, 3);
  ctx.rotate(rot); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2.5, r * .3);
  ctx.beginPath(); ctx.moveTo(-r * .6, 0); ctx.lineTo(r * .6, 0); ctx.moveTo(0, -r * .6); ctx.lineTo(0, r * .6); ctx.stroke();
  ctx.restore();
}
export function drawBob(ctx, x, y, r, t) {
  ctx.save(); ctx.translate(x, y);
  circle(ctx, 0, 0, r); fillStroke(ctx, brassGrad(ctx, -r, -r, r, r, '#fff0c0', COLOR.brass, COLOR.brassDeep), INK, 4);
  circle(ctx, 0, 0, r * .66); fillStroke(ctx, null, 'rgba(70,40,10,.4)', 3);
  ctx.rotate(t * .5);
  ctx.fillStyle = COLOR.coral; starPath(ctx, 0, 0, r * .42, 0, 6, .5); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ellipse(ctx, x - r * .35, y - r * .42, r * .3, r * .18, -.5); ctx.fill();
}
export function drawPellet(ctx, x, y, r, t, hot = 1) {
  circle(ctx, x, y, r + 2.5); ctx.fillStyle = `rgba(255,111,97,${.35 * hot})`; ctx.fill();
  circle(ctx, x, y, r); fillStroke(ctx, COLOR.coral, INK, 2.5);
  circle(ctx, x - r * .3, y - r * .3, r * .32); ctx.fillStyle = '#fff'; ctx.fill();
}
