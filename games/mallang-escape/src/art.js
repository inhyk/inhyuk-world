// 그림: 모두 canvas 코드로 그린다 (그림 파일 없음)
import { MALLANGS, mallangById } from '../core.mjs';

export const FONT = 'ui-rounded, "SF Pro Rounded", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif';
export const font = (px, w = 900) => `${w} ${px}px ${FONT}`;

export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function ellipse(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, Math.PI * 2); }
export function seeded(seed) { let x = (seed * 9301 + 49297) % 233280 || 1; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }

// 손으로 그린 듯한 네모 (연필 선)
export function pencilRect(g, x, y, w, h, seed = 1, color = '#3a3550', lw = 2.2) {
  const r = seeded(seed);
  g.save(); g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    const j = () => (r() - 0.5) * 3;
    const pts = [[x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()]];
    g.globalAlpha = pass ? 0.45 : 0.9; g.beginPath(); g.moveTo(pts[0][0] - 3, pts[0][1]);
    for (let i = 1; i <= 4; i++) { const p = pts[i % 4]; g.lineTo(p[0], p[1]); }
    g.lineTo(pts[0][0] + 4, pts[0][1] + j()); g.stroke();
  }
  g.restore();
}

// 공책 종이 (화면 좌표)
export function paper(g, W, H) {
  g.fillStyle = '#fffdf3'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d6e2f6'; g.lineWidth = 1.2;
  for (let y = 70; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = '#ffb3b3'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(52, 0); g.lineTo(52, H); g.stroke();
  g.fillStyle = '#ece4d0';
  for (let y = 60; y < H; y += 150) { ellipse(g, 22, y, 8, 8); g.fill(); }
}

// ---------- Kardi ----------
// (x, y) = 발 가운데, s = 크기 (1 이면 키 약 120)
// o: { t, run, face: 'happy'|'wow'|'sad'|'worried'|'squeeze'|'grin', dir, hold: (g, x, y) => void, wave, jump }
export function drawKardi(g, x, y, s = 1, o = {}) {
  const t = o.t || 0, running = o.run !== undefined && o.run !== null, rp = o.run || 0, face = o.face || 'happy';
  g.save(); g.translate(x, y); g.scale(s * (o.dir || 1), s);
  g.fillStyle = 'rgba(0,0,0,.2)'; ellipse(g, 0, 0, 28, 6); g.fill();
  const bob = running ? -Math.abs(Math.sin(rp * 2)) * 6 : Math.sin(t * 2.2) * 1.2;
  g.translate(0, (o.jump || 0) * -1);
  // 다리와 신발
  const sw = running ? Math.sin(rp * 2) * 11 : 0;
  for (const [lx, k] of [[-8, 1], [8, -1]]) {
    const off = sw * k;
    g.fillStyle = '#34406b'; rr(g, lx - 6 + off * 0.4, -30 + bob, 12, 26, 5); g.fill();
    g.fillStyle = '#ffffff'; ellipse(g, lx + off * 0.6 + 2, -4 + (running && off > 0 ? -3 : 0), 10, 6); g.fill();
    g.fillStyle = '#ff5f6d'; ellipse(g, lx + off * 0.6 + 2, -6 + (running && off > 0 ? -3 : 0), 10, 3.5); g.fill();
  }
  // 몸 (주황 후드티)
  const by = -66 + bob;
  g.fillStyle = '#ff8a3d'; rr(g, -21, by, 42, 40, 15); g.fill();
  g.fillStyle = '#ff7428'; rr(g, -13, by + 22, 26, 13, 6); g.fill();
  g.strokeStyle = '#fff3e6'; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-5, by + 4); g.lineTo(-6, by + 15); g.moveTo(5, by + 4); g.lineTo(6, by + 15); g.stroke();
  // 팔
  const arm = (side) => {
    g.save(); g.translate(side * 19, by + 8);
    let a = running ? Math.sin(rp * 2) * side * 0.9 : side * 0.25 + Math.sin(t * 2.2 + side) * 0.04;
    if (o.wave && side > 0) a = -2.4 + Math.sin(t * 10) * 0.35;
    g.rotate(a); g.fillStyle = '#ff8a3d'; rr(g, -5.5, -2, 11, 24, 5.5); g.fill();
    g.fillStyle = '#ffd8b8'; ellipse(g, 0, 23, 6, 6); g.fill(); g.restore();
  };
  if (!o.hold) { arm(-1); arm(1); }
  // 머리
  const hy = by - 26;
  g.fillStyle = '#ffdcbf'; ellipse(g, 0, hy, 31, 29); g.fill();
  g.fillStyle = '#ffd0ad'; ellipse(g, -30, hy + 3, 6, 8); g.fill(); ellipse(g, 30, hy + 3, 6, 8); g.fill();
  // 머리카락 (짙은 갈색, 삐죽 한 가닥)
  g.fillStyle = '#3d2b26';
  g.beginPath(); g.moveTo(-31, hy + 2); g.bezierCurveTo(-34, hy - 30, -10, hy - 36, 4, hy - 33); g.bezierCurveTo(24, hy - 34, 36, hy - 18, 31, hy + 2);
  g.bezierCurveTo(26, hy - 10, 18, hy - 14, 10, hy - 12); g.lineTo(6, hy - 4); g.lineTo(0, hy - 13); g.bezierCurveTo(-10, hy - 12, -20, hy - 12, -26, hy - 4); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-2, hy - 31); g.quadraticCurveTo(4, hy - 48, 14, hy - 44); g.quadraticCurveTo(6, hy - 40, 6, hy - 31); g.fill();
  // 얼굴
  const ey = hy + 2, blink = (Math.sin(t * 1.3) > 0.985) && face !== 'squeeze';
  g.fillStyle = '#2b2840'; g.strokeStyle = '#2b2840'; g.lineWidth = 2.6; g.lineCap = 'round';
  if (face === 'squeeze') {
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 15, ey - 4); g.lineTo(k * 9, ey); g.lineTo(k * 15, ey + 4); g.stroke(); }
  } else if (face === 'sad' || blink) {
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 15, ey + 1); g.lineTo(k * 7, ey + 1); g.stroke(); }
  } else if (face === 'grin') {
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 11, ey + 2, 4.5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  } else {
    const er = face === 'wow' ? 5.2 : 4.4;
    for (const k of [-1, 1]) { ellipse(g, k * 11, ey, er * 0.85, er); g.fill(); }
    g.fillStyle = '#fff'; for (const k of [-1, 1]) { ellipse(g, k * 11 + 1.4, ey - 1.8, 1.5, 1.5); g.fill(); }
  }
  if (face === 'worried' || face === 'sad') {
    g.lineWidth = 2; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 16, ey - 8); g.lineTo(k * 7, ey - 11); g.stroke(); }
  }
  g.fillStyle = 'rgba(255,120,130,.45)'; ellipse(g, -19, ey + 9, 5.5, 3.5); g.fill(); ellipse(g, 19, ey + 9, 5.5, 3.5); g.fill();
  g.lineWidth = 2.4; g.strokeStyle = '#2b2840'; g.fillStyle = '#c2405a';
  const my = ey + 12;
  if (face === 'wow') { ellipse(g, 0, my + 1, 4, 5); g.fill(); }
  else if (face === 'sad') { g.beginPath(); g.moveTo(-6, my + 3); g.quadraticCurveTo(-3, my - 1, 0, my + 2); g.quadraticCurveTo(3, my + 5, 6, my + 1); g.stroke(); }
  else if (face === 'worried') { g.beginPath(); g.arc(0, my + 5, 5, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  else if (face === 'squeeze') { g.beginPath(); g.moveTo(-5, my); g.lineTo(5, my); g.stroke(); }
  else { g.beginPath(); g.moveTo(-7, my - 1); g.quadraticCurveTo(0, my + 9, 7, my - 1); g.closePath(); g.fill(); g.stroke(); }
  if (o.hold) {
    o.hold(g, 0, by + 30);
    g.fillStyle = '#ffd8b8'; ellipse(g, -13, by + 18, 6, 6); g.fill(); ellipse(g, 13, by + 18, 6, 6); g.fill();
  }
  g.restore();
}

// ---------- 말랑이 ----------
const FACE_Y = { bean: 0.9, berry: 0.95, bear: 0.78, cloud: 0.78, octo: 1.15, peach: 0.85, star: 0.95, cat: 0.85, melon: 0.62, drop: 0.75 };
// (x, y) = 바닥 가운데, r = 크기. o: { sx, sy, rot, face: 'happy'|'squeeze'|'wow'|'sleep', glow, t, stretch: {x, y} }
export function drawMallang(g, m, x, y, r, o = {}) {
  if (typeof m === 'string') m = mallangById(m);
  const sx = o.sx ?? 1, sy = o.sy ?? 1;
  g.save(); g.translate(x, y);
  if (o.glow) {
    const gr = g.createRadialGradient(0, -r, r * 0.3, 0, -r, r * 2.6);
    gr.addColorStop(0, `rgba(180,255,230,${0.55 * o.glow})`); gr.addColorStop(1, 'rgba(180,255,230,0)');
    g.fillStyle = gr; g.fillRect(-r * 3, -r * 4, r * 6, r * 5);
  }
  if (o.shadow !== false) { g.fillStyle = 'rgba(0,0,0,.18)'; ellipse(g, 0, 0, r * 1.05 * sx, r * 0.18); g.fill(); }
  if (o.stretch) {
    const { x: dx, y: dy } = o.stretch, d = Math.hypot(dx, dy);
    if (d > 0.5) {
      const a = Math.atan2(dy, dx), k = d / r;
      g.translate(dx * 0.45, dy * 0.45 - r * 0); g.translate(0, -r); g.rotate(a); g.scale(1 + k * 0.55, 1 / (1 + k * 0.3)); g.rotate(-a); g.translate(0, r);
    }
  }
  if (o.rot) { g.translate(0, -r); g.rotate(o.rot); g.translate(0, r); }
  g.scale(sx, sy);
  g.lineWidth = Math.max(1, r * 0.06); g.strokeStyle = m.dark; g.lineJoin = 'round';
  const fill = (c1, c2) => { const gr = g.createLinearGradient(0, -r * 2, 0, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; };
  const body = fill(lighten(m.color, 0.35), m.color);
  g.fillStyle = body;
  switch (m.shape) {
    case 'berry': {
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.7, -r * 0.1, -r * 1.15, -r * 0.9, -r * 0.95, -r * 1.45); g.bezierCurveTo(-r * 0.7, -r * 1.95, r * 0.7, -r * 1.95, r * 0.95, -r * 1.45); g.bezierCurveTo(r * 1.15, -r * 0.9, r * 0.7, -r * 0.1, 0, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff3a8'; const rs = seeded(3);
      for (let i = 0; i < 11; i++) { const a = rs() * Math.PI * 2, d = rs() * 0.75; const px = Math.cos(a) * d * r * 0.75, py = -r * 1.05 + Math.sin(a) * d * r * 0.65; if (Math.abs(px) < r * 0.45 && py > -r * 1.2 && py < -r * 0.6) continue; ellipse(g, px, py, r * 0.045, r * 0.07); g.fill(); }
      g.fillStyle = '#5fcf6a'; g.strokeStyle = '#2f9e5a';
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * r * 0.2, -r * 1.72, r * 0.12, r * 0.28, i * 0.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
      break;
    }
    case 'bear': {
      for (const k of [-1, 1]) { g.fillStyle = body; ellipse(g, k * r * 0.62, -r * 1.55, r * 0.3, r * 0.3); g.fill(); g.stroke(); }
      g.fillStyle = body; g.beginPath(); g.moveTo(-r * 1.05, 0); g.bezierCurveTo(-r * 1.05, -r * 1.2, -r * 0.8, -r * 1.75, 0, -r * 1.75); g.bezierCurveTo(r * 0.8, -r * 1.75, r * 1.05, -r * 1.2, r * 1.05, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#b86a2a'; g.beginPath(); g.moveTo(-r * 0.72, -r * 1.35); g.bezierCurveTo(-r * 0.5, -r * 1.85, r * 0.5, -r * 1.85, r * 0.72, -r * 1.35);
      for (let i = 4; i >= -4; i--) g.quadraticCurveTo(i * r * 0.18 + r * 0.09, -r * (i % 2 ? 1.12 : 1.28), i * r * 0.18, -r * 1.3); g.closePath(); g.fill();
      break;
    }
    case 'cloud': {
      g.beginPath(); g.arc(-r * 0.55, -r * 0.62, r * 0.55, Math.PI * 0.5, Math.PI * 1.5); g.arc(-r * 0.15, -r * 1.2, r * 0.55, Math.PI * 1.05, Math.PI * 1.85); g.arc(r * 0.45, -r * 1.05, r * 0.5, Math.PI * 1.3, Math.PI * 2.1); g.arc(r * 0.6, -r * 0.5, r * 0.5, Math.PI * 1.6, Math.PI * 0.5); g.closePath();
      g.fillStyle = fill('#ffffff', m.color); g.fill(); g.stroke();
      break;
    }
    case 'octo': {
      for (let i = -3; i <= 3; i += 2) { g.fillStyle = body; ellipse(g, i * r * 0.27, -r * 0.2, r * 0.2, r * 0.3); g.fill(); g.stroke(); }
      g.fillStyle = body; g.beginPath(); g.moveTo(-r * 0.95, -r * 0.35); g.bezierCurveTo(-r * 1.15, -r * 2.1, r * 1.15, -r * 2.1, r * 0.95, -r * 0.35); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)'; ellipse(g, r * 0.4, -r * 1.55, r * 0.12, r * 0.12); g.fill(); ellipse(g, r * 0.62, -r * 1.3, r * 0.08, r * 0.08); g.fill();
      break;
    }
    case 'peach': {
      ellipse(g, 0, -r * 0.95, r * 1.05, r * 0.95); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, -r * 1.85); g.quadraticCurveTo(-r * 0.35, -r * 1.3, 0, -r * 0.55); g.stroke();
      g.fillStyle = '#6ccf6a'; g.strokeStyle = '#3b9e4a'; g.beginPath(); g.ellipse(r * 0.3, -r * 1.9, r * 0.3, r * 0.13, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
      break;
    }
    case 'star': {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.6 : r * 1.12; const px = Math.cos(a) * d, py = -r * 0.98 + Math.sin(a) * d; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath(); g.save(); g.lineJoin = 'round'; g.lineWidth = r * 0.22; g.strokeStyle = m.color; g.stroke(); g.restore(); g.fill(); g.lineWidth = Math.max(1, r * 0.06); g.strokeStyle = m.dark;
      break;
    }
    case 'cat': {
      for (const k of [-1, 1]) { g.fillStyle = body; g.beginPath(); g.moveTo(k * r * 0.95, -r * 1.05); g.lineTo(k * r * 0.8, -r * 1.95); g.lineTo(k * r * 0.25, -r * 1.55); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffb6c6'; g.beginPath(); g.moveTo(k * r * 0.78, -r * 1.25); g.lineTo(k * r * 0.73, -r * 1.7); g.lineTo(k * r * 0.42, -r * 1.48); g.closePath(); g.fill(); }
      g.fillStyle = body; ellipse(g, 0, -r * 0.9, r * 1.08, r * 0.9); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(80,80,100,.6)'; g.lineWidth = Math.max(1, r * 0.035);
      for (const k of [-1, 1]) for (const d of [-0.08, 0.08]) { g.beginPath(); g.moveTo(k * r * 0.5, -r * (0.72 - d)); g.lineTo(k * r * 1.05, -r * (0.75 - d * 2.5)); g.stroke(); }
      g.strokeStyle = m.dark; g.lineWidth = Math.max(1, r * 0.06);
      break;
    }
    case 'melon': {
      g.fillStyle = '#3fb46a'; g.beginPath(); g.moveTo(-r * 1.2, -r * 1.25); g.arc(0, -r * 1.25, r * 1.2, Math.PI, 0, true); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#f4ffe9'; g.beginPath(); g.moveTo(-r * 1.08, -r * 1.25); g.arc(0, -r * 1.25, r * 1.08, Math.PI, 0, true); g.closePath(); g.fill();
      g.fillStyle = fill('#ff9aa6', m.color); g.beginPath(); g.moveTo(-r, -r * 1.25); g.arc(0, -r * 1.25, r, Math.PI, 0, true); g.closePath(); g.fill();
      g.fillStyle = '#2b2840'; for (const [px, py] of [[-0.6, -1.05], [0.6, -1.05], [-0.3, -0.62], [0.3, -0.62], [0, -0.92]]) { g.beginPath(); g.ellipse(px * r, py * r, r * 0.05, r * 0.08, px, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'drop': {
      g.beginPath(); g.moveTo(0, -r * 2.1); g.bezierCurveTo(r * 0.35, -r * 1.5, r * 1.05, -r * 1.1, r * 1.0, -r * 0.6); g.bezierCurveTo(r * 0.95, -r * 0.1, r * 0.4, 0, 0, 0); g.bezierCurveTo(-r * 0.4, 0, -r * 0.95, -r * 0.1, -r * 1.0, -r * 0.6); g.bezierCurveTo(-r * 1.05, -r * 1.1, -r * 0.35, -r * 1.5, 0, -r * 2.1); g.closePath();
      const gr = g.createLinearGradient(-r, 0, r, 0); ['#ff9aa6', '#ffc88a', '#fff38a', '#a6f0a0', '#9fd8ff', '#c7a6ff'].forEach((c, i) => gr.addColorStop(i / 5, c));
      g.fillStyle = gr; g.fill(); g.stroke();
      break;
    }
    default: { // bean
      g.beginPath(); g.moveTo(-r * 1.05, -r * 0.75); g.bezierCurveTo(-r * 1.1, -r * 1.7, -r * 0.2, -r * 1.85, r * 0.05, -r * 1.6); g.bezierCurveTo(r * 0.3, -r * 1.85, r * 1.1, -r * 1.75, r * 1.05, -r * 0.8); g.bezierCurveTo(r * 1.02, -r * 0.05, r * 0.5, 0, 0, 0); g.bezierCurveTo(-r * 0.6, 0, -r * 1.02, -r * 0.1, -r * 1.05, -r * 0.75); g.closePath(); g.fill(); g.stroke();
    }
  }
  // 반짝이는 윤기
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.45, -r * 1.35, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); g.fill();
  // 얼굴
  drawFace(g, 0, -r * (FACE_Y[m.shape] || 0.9), r, o.face || 'happy');
  g.restore();
}
function drawFace(g, x, y, r, face) {
  g.save(); g.translate(x, y); g.fillStyle = '#2b2840'; g.strokeStyle = '#2b2840'; g.lineCap = 'round'; g.lineWidth = Math.max(1.2, r * 0.07);
  const ex = r * 0.33, er = r * 0.1;
  if (face === 'squeeze') { for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * (ex + er), -er); g.lineTo(k * (ex - er * 0.6), 0); g.lineTo(k * (ex + er), er); g.stroke(); } }
  else if (face === 'sleep') { for (const k of [-1, 1]) { g.beginPath(); g.arc(k * ex, 0, er, 0.1, Math.PI - 0.1); g.stroke(); } }
  else { for (const k of [-1, 1]) { ellipse(g, k * ex, 0, er * 0.9, er * (face === 'wow' ? 1.3 : 1.1)); g.fill(); } g.fillStyle = '#fff'; for (const k of [-1, 1]) { ellipse(g, k * ex + er * 0.3, -er * 0.4, er * 0.35, er * 0.35); g.fill(); } }
  g.fillStyle = 'rgba(255,110,140,.45)'; for (const k of [-1, 1]) { ellipse(g, k * r * 0.58, r * 0.16, r * 0.13, r * 0.08); g.fill(); }
  g.fillStyle = '#2b2840';
  if (face === 'wow') { ellipse(g, 0, r * 0.2, r * 0.08, r * 0.11); g.fill(); }
  else if (face === 'squeeze') { g.beginPath(); g.moveTo(-r * 0.12, r * 0.2); g.quadraticCurveTo(0, r * 0.1, r * 0.12, r * 0.2); g.stroke(); }
  else { g.beginPath(); g.moveTo(-r * 0.12, r * 0.12); g.quadraticCurveTo(-r * 0.06, r * 0.22, 0, r * 0.12); g.quadraticCurveTo(r * 0.06, r * 0.22, r * 0.12, r * 0.12); g.stroke(); }
  g.restore();
}
export function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(c + (255 - c) * k);
  return `rgb(${f(r)},${f(gg)},${f(b)})`;
}

// ---------- X키캡 ----------
// (cx, cy) = 가운데, w = 너비, d = 눌린 정도 0~1
export function drawKeycap(g, cx, cy, w, d = 0, o = {}) {
  const u = w / 100;
  g.save(); g.translate(cx, cy); g.scale(u, u);
  g.fillStyle = 'rgba(0,0,0,.25)'; ellipse(g, 0, 64, 70, 10); g.fill();
  g.fillStyle = '#2f2b45'; rr(g, -64, -6, 128, 66, 12); g.fill();
  g.fillStyle = '#3e3960'; rr(g, -64, -6, 128, 56, 12); g.fill();
  const oy = 13 * d;
  // 옆면 (치마)
  const sk = g.createLinearGradient(0, -40, 0, 48); sk.addColorStop(0, o.side || '#e5dccb'); sk.addColorStop(1, o.side2 || '#c9bea8');
  g.fillStyle = sk; rr(g, -50, -42 + oy, 100, 88 - oy, 15); g.fill();
  // 윗면 (살짝 오목)
  const tp = g.createLinearGradient(0, -54 + oy, 0, 18 + oy); tp.addColorStop(0, o.top || '#fffcf3'); tp.addColorStop(1, o.top2 || '#efe6d3');
  g.fillStyle = tp; rr(g, -40, -54 + oy, 80, 72, 13); g.fill();
  const dish = g.createRadialGradient(0, -18 + oy, 4, 0, -18 + oy, 44); dish.addColorStop(0, 'rgba(0,0,0,0)'); dish.addColorStop(1, 'rgba(120,100,70,.12)');
  g.fillStyle = dish; rr(g, -40, -54 + oy, 80, 72, 13); g.fill();
  g.fillStyle = o.legend || '#2b2840'; g.font = font(48); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('X', 0, -16 + oy);
  g.fillStyle = 'rgba(255,255,255,.6)'; rr(g, -32, -50 + oy, 30, 6, 3); g.fill();
  g.restore();
}

// ---------- 왁스 (굳은 왁스가 든 작은 통) ----------
export const WAX_COLORS = [['#ff9ec4', '#d65c8e'], ['#9fe3ff', '#3c9cd6'], ['#ffe28a', '#d69c2a'], ['#b9a6ff', '#6f55d6'], ['#a6f5c4', '#3bb276'], ['#ffb08a', '#e0663a']];
// o: { color: [밝은색, 진한색], cracks: [[x,y]...][] (r 단위 -1~1), dents: [[x,y]], seed, gone: 0~1 }
export function drawWaxTin(g, cx, cy, r, o = {}) {
  const [c1, c2] = o.color || WAX_COLORS[0];
  g.save(); g.translate(cx, cy);
  g.fillStyle = 'rgba(0,0,0,.28)'; ellipse(g, 0, r * 0.18, r * 1.2, r * 1.15); g.fill();
  const rim = g.createLinearGradient(-r, -r, r, r); rim.addColorStop(0, '#f4f6fb'); rim.addColorStop(0.5, '#a9b0c2'); rim.addColorStop(1, '#e3e7f0');
  g.fillStyle = rim; ellipse(g, 0, 0, r * 1.14, r * 1.14); g.fill();
  g.fillStyle = '#8a91a6'; ellipse(g, 0, 0, r * 1.03, r * 1.03); g.fill();
  if (!o.empty) {
    g.save(); ellipse(g, 0, 0, r, r); g.clip();
    const wg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1); wg.addColorStop(0, lighten(c1, 0.45)); wg.addColorStop(0.6, c1); wg.addColorStop(1, c2);
    g.fillStyle = wg; g.fillRect(-r, -r, r * 2, r * 2);
    const rs = seeded(o.seed || 1); g.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 26; i++) { const a = rs() * 6.283, d = Math.sqrt(rs()) * r * 0.95; ellipse(g, Math.cos(a) * d, Math.sin(a) * d, r * 0.012 + rs() * r * 0.012, r * 0.012 + rs() * r * 0.012); g.fill(); }
    for (const [dx, dy] of o.dents || []) { const dg = g.createRadialGradient(dx * r, dy * r, 0, dx * r, dy * r, r * 0.13); dg.addColorStop(0, 'rgba(0,0,0,.25)'); dg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = dg; ellipse(g, dx * r, dy * r, r * 0.13, r * 0.13); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? 'rgba(255,255,255,.55)' : 'rgba(40,20,50,.55)'; g.lineWidth = pass ? r * 0.012 : r * 0.026;
      for (const c of o.cracks || []) { g.beginPath(); c.forEach(([px, py], i) => (i ? g.lineTo(px * r + pass, py * r + pass) : g.moveTo(px * r + pass, py * r + pass))); g.stroke(); }
    }
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-r * 0.42, -r * 0.5, r * 0.3, r * 0.12, -0.7, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.restore();
}

// ---------- 왁뿌볼 (겉에 왁스를 입힌 말랑 공) ----------
// 겉 왁스 조각 14개: 안쪽 5조각 + 바깥 9조각
export const PATCHES = [];
for (let i = 0; i < 5; i++) PATCHES.push({ r0: 0, r1: 0.5, a0: (i / 5) * Math.PI * 2 + 0.3, a1: ((i + 1) / 5) * Math.PI * 2 + 0.3 });
for (let i = 0; i < 9; i++) PATCHES.push({ r0: 0.5, r1: 1, a0: (i / 9) * Math.PI * 2, a1: ((i + 1) / 9) * Math.PI * 2 });
export const patchCenter = (p) => { const a = (p.a0 + p.a1) / 2, d = (p.r0 + p.r1) / 2; return [Math.cos(a) * d, Math.sin(a) * d]; };
export const BALL_COLORS = [
  { inner: '#ff8fb1', shell: '#fff1c9', dot: '#ff6f91' },
  { inner: '#7fd6ff', shell: '#fde3ff', dot: '#9b6bff' },
  { inner: '#9cf0a8', shell: '#fff6e0', dot: '#ffb14a' },
  { inner: '#ffd25f', shell: '#e9f4ff', dot: '#4aa8ff' },
  { inner: '#c3a3ff', shell: '#fff0f0', dot: '#ff5f8f' },
];
// o: { color, removed: 조각 번호 배열, face, sx, sy }
export function drawWaxBall(g, cx, cy, r, o = {}) {
  const c = o.color || BALL_COLORS[0], removed = new Set(o.removed || []);
  g.save(); g.translate(cx, cy);
  g.fillStyle = 'rgba(0,0,0,.25)'; ellipse(g, 0, r * 1.02, r * 0.95 * (o.sx || 1), r * 0.16); g.fill();
  g.scale(o.sx || 1, o.sy || 1);
  const ig = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); ig.addColorStop(0, lighten(c.inner, 0.5)); ig.addColorStop(1, c.inner);
  g.fillStyle = ig; ellipse(g, 0, 0, r, r); g.fill();
  if (o.face) drawFace(g, 0, -r * 0.05, r * 0.8, o.face);
  const rot = o.rot || 0;
  const rs = seeded(o.seed || 5);
  PATCHES.forEach((p, i) => {
    const dots = [0, 1, 2].map(() => [rs(), rs()]);
    if (removed.has(i)) return;
    g.beginPath();
    if (p.r0 === 0) { g.moveTo(0, 0); g.arc(0, 0, r * p.r1, p.a0 + rot, p.a1 + rot); }
    else { g.arc(0, 0, r * p.r1, p.a0 + rot, p.a1 + rot); g.arc(0, 0, r * p.r0, p.a1 + rot, p.a0 + rot, true); }
    g.closePath();
    const sg = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.05, 0, 0, r * 1.05); sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, c.shell); sg.addColorStop(1, lighten(c.dot, 0.55));
    g.fillStyle = sg; g.fill();
    g.strokeStyle = 'rgba(120,90,80,.35)'; g.lineWidth = Math.max(1, r * 0.025); g.stroke();
    g.fillStyle = c.dot;
    for (const [u, v] of dots) { const a = p.a0 + rot + (p.a1 - p.a0) * (0.2 + u * 0.6), d = r * (p.r0 + (p.r1 - p.r0) * (0.25 + v * 0.5)); ellipse(g, Math.cos(a) * d, Math.sin(a) * d, r * 0.035, r * 0.035); g.fill(); }
  });
  g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.5, r * 0.28, r * 0.13, -0.7, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ---------- 도둑 (무섭지 않게, 귀엽게) ----------
// (x, y) = 발, s = 크기 (1 이면 키 약 110). o: { t, walk, look: '?'|'!'|null, dir }
export function drawThief(g, x, y, s = 1, o = {}) {
  const t = o.t || 0, w = o.walk || 0;
  g.save(); g.translate(x, y); g.scale(s * (o.dir || 1), s);
  g.fillStyle = 'rgba(0,0,0,.25)'; ellipse(g, 0, 0, 30, 6); g.fill();
  const lift = Math.abs(Math.sin(w)) * 6;
  for (const k of [-1, 1]) { const off = Math.sin(w) * 8 * k; g.fillStyle = '#2a2638'; rr(g, -6 + k * 8 + off * 0.3, -28 - (k * Math.sin(w) > 0 ? lift : 0), 12, 24, 5); g.fill(); g.fillStyle = '#1b1826'; ellipse(g, k * 8 + off * 0.5 + 3, -4 - (k * Math.sin(w) > 0 ? lift : 0), 9, 5); g.fill(); }
  const by = -70 - lift * 0.3;
  // 보따리
  g.fillStyle = '#c9a87a'; ellipse(g, -24, by + 4, 20, 22); g.fill(); g.strokeStyle = '#8f6f45'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#8ff0d0'; ellipse(g, -26, by + 2, 6, 5); g.fill(); g.fillStyle = '#ff7f98'; ellipse(g, -18, by + 10, 5, 4); g.fill();
  // 몸 (줄무늬 옷)
  g.save(); rr(g, -20, by, 40, 44, 16); g.clip();
  g.fillStyle = '#f4f1ff'; g.fillRect(-20, by, 40, 44); g.fillStyle = '#3a3360';
  for (let i = 0; i < 6; i++) g.fillRect(-20, by + i * 8, 40, 4);
  g.restore();
  // 팔 (살금살금)
  g.fillStyle = '#3a3360'; for (const k of [-1, 1]) { g.save(); g.translate(k * 18, by + 8); g.rotate(k * -0.9 + Math.sin(t * 6) * 0.08); rr(g, -5, -2, 10, 20, 5); g.fill(); g.fillStyle = '#ffd8b8'; ellipse(g, 0, 19, 5.5, 5.5); g.fill(); g.restore(); g.fillStyle = '#3a3360'; }
  // 머리
  const hy = by - 22;
  g.fillStyle = '#ffd8b8'; ellipse(g, 0, hy, 26, 24); g.fill();
  g.fillStyle = '#2a2638'; g.beginPath(); g.arc(0, hy - 4, 27, Math.PI, 0); g.lineTo(27, hy - 8); g.lineTo(-27, hy - 8); g.closePath(); g.fill();
  g.fillStyle = '#ff5f6d'; ellipse(g, 0, hy - 32, 6, 6); g.fill();
  // 눈가리개
  g.fillStyle = '#1b1826'; rr(g, -28, hy - 6, 56, 14, 7); g.fill();
  g.fillStyle = '#fff'; ellipse(g, -10, hy + 1, 6, 5); g.fill(); ellipse(g, 10, hy + 1, 6, 5); g.fill();
  const look = Math.sin(t * 2) * 2;
  g.fillStyle = '#2b2840'; ellipse(g, -10 + look, hy + 1, 2.6, 3); g.fill(); ellipse(g, 10 + look, hy + 1, 2.6, 3); g.fill();
  g.fillStyle = 'rgba(255,120,130,.5)'; ellipse(g, -16, hy + 13, 4, 2.5); g.fill(); ellipse(g, 16, hy + 13, 4, 2.5); g.fill();
  g.strokeStyle = '#2b2840'; g.lineWidth = 2; g.beginPath(); g.arc(0, hy + 14, 4, 0.2, Math.PI - 0.2); g.stroke();
  if (o.look) {
    g.scale(o.dir || 1, 1);
    g.fillStyle = '#fff'; rr(g, 14, hy - 62, 34, 30, 12); g.fill(); g.beginPath(); g.moveTo(20, hy - 34); g.lineTo(16, hy - 24); g.lineTo(28, hy - 33); g.fill();
    g.fillStyle = '#e0452b'; g.font = font(24); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.look, 31, hy - 46);
  }
  g.restore();
}

// ---------- 시계 ----------
export function drawClock(g, x, y, r, c, o = {}) {
  g.save(); g.translate(x, y);
  g.fillStyle = o.frame || '#8a6a4e'; ellipse(g, 0, 0, r * 1.12, r * 1.12); g.fill();
  g.fillStyle = o.face || '#fffdf3'; ellipse(g, 0, 0, r, r); g.fill();
  g.fillStyle = '#2b2840';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ellipse(g, Math.sin(a) * r * 0.8, -Math.cos(a) * r * 0.8, i % 3 ? r * 0.04 : r * 0.07, i % 3 ? r * 0.04 : r * 0.07); g.fill(); }
  const hand = (a, len, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * len, -Math.cos(a) * len); g.stroke(); };
  const sec = c.s + (o.frac || 0);
  hand(((c.h % 12) + c.m / 60) / 12 * Math.PI * 2, r * 0.5, r * 0.11, '#2b2840');
  hand((c.m + sec / 60) / 60 * Math.PI * 2, r * 0.72, r * 0.08, '#2b2840');
  hand(sec / 60 * Math.PI * 2, r * 0.78, r * 0.035, '#e0452b');
  g.fillStyle = '#e0452b'; ellipse(g, 0, 0, r * 0.08, r * 0.08); g.fill();
  g.restore();
}

// ---------- 창고 (설계 좌표 400 x 400, 바닥 선 y = 300) ----------
export const SPOT_RECTS = {
  shelftop: { x: 14, y: 96, w: 104, h: 56, name: '선반 위' },
  shelflow: { x: 14, y: 172, w: 104, h: 54, name: '선반 아래' },
  drawer: { x: 146, y: 238, w: 56, h: 30, name: '책상 서랍' },
  bigbox: { x: 20, y: 296, w: 96, h: 78, name: '큰 상자' },
  smallbox: { x: 120, y: 322, w: 58, h: 56, name: '작은 상자' },
  bucket: { x: 222, y: 318, w: 54, h: 60, name: '양동이' },
  blanket: { x: 296, y: 334, w: 98, h: 60, name: '담요 더미' },
  door: { x: 300, y: 150, w: 80, h: 150, name: '나가는 문' },
};
export const DESK_MALLANG = { x: 206, y: 232 };
// o: { t, doorOpen 0~1, alarm 0~1, clock {h,m,s}, opened: Set, mallang: bool, glow, shake: {id, k} }
export function drawWarehouse(g, o = {}) {
  const t = o.t || 0, opened = o.opened || new Set();
  // 벽
  const wg = g.createLinearGradient(0, -200, 0, 300); wg.addColorStop(0, '#463a55'); wg.addColorStop(1, '#5e4c66');
  g.fillStyle = wg; g.fillRect(-3000, -3000, 6400, 3300);
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
  for (let x = -1200; x < 1600; x += 36) { g.beginPath(); g.moveTo(x, -3000); g.lineTo(x, 300); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.04)'; for (let x = -1200; x < 1600; x += 72) g.fillRect(x + 2, -3000, 16, 3300);
  // 바닥
  const fg = g.createLinearGradient(0, 300, 0, 420); fg.addColorStop(0, '#4a3b4f'); fg.addColorStop(1, '#2e2533');
  g.fillStyle = fg; g.fillRect(-3000, 300, 6400, 3000);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5;
  for (let y = 316; y < 1200; y += y < 400 ? 22 : 30) { g.beginPath(); g.moveTo(-3000, y); g.lineTo(3400, y); g.stroke(); }
  g.fillStyle = '#2f2636'; g.fillRect(-3000, 294, 6400, 8);
  // 높은 창 (밖은 밤하늘)
  g.fillStyle = '#2b2a55'; rr(g, 60, 34, 120, 46, 4); g.fill();
  g.fillStyle = '#fff6c8'; ellipse(g, 150, 52, 9, 9); g.fill(); g.fillStyle = '#2b2a55'; ellipse(g, 155, 49, 8, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)'; for (const [sx, sy] of [[78, 46], [100, 62], [126, 44], [170, 70]]) { ellipse(g, sx, sy, 1.3, 1.3); g.fill(); }
  g.strokeStyle = '#6b5a70'; g.lineWidth = 4; rr(g, 60, 34, 120, 46, 4); g.stroke();
  g.lineWidth = 3; for (let x = 80; x < 180; x += 20) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 80); g.stroke(); }
  // 거미줄
  g.strokeStyle = 'rgba(230,230,255,.35)'; g.lineWidth = 1;
  for (const [cx, sgn] of [[-200, 1], [600, -1]]) { for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI / 2; g.beginPath(); g.moveTo(cx, -60); g.lineTo(cx + sgn * Math.cos(a) * 260, -60 + Math.sin(a) * 260); g.stroke(); } for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(cx, -60, k * 55, sgn > 0 ? 0 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : Math.PI); g.stroke(); } }
  g.save(); g.translate(0, 0); for (const [cx, cy] of [[8, 8], [392, 8]]) { g.beginPath(); for (let k = 1; k < 4; k++) { g.moveTo(cx, cy); g.arc(cx, cy, k * 14, cx < 200 ? 0 : Math.PI / 2, cx < 200 ? Math.PI / 2 : Math.PI); } g.stroke(); } g.restore();
  // 환풍구
  g.fillStyle = '#7d7088'; rr(g, 252, 32, 46, 30, 4); g.fill(); g.strokeStyle = '#3f3548'; g.lineWidth = 2; for (let y = 38; y < 60; y += 6) { g.beginPath(); g.moveTo(256, y); g.lineTo(294, y); g.stroke(); }
  // 시계
  if (o.clock !== null) drawClock(g, 214, 64, 22, o.clock || { h: 11, m: 59, s: 0 }, { frac: o.clockFrac || 0 });
  // 비상벨
  const ring = o.alarm > 0.05;
  g.save(); g.translate(278, 112); if (ring) g.rotate(Math.sin(t * 60) * 0.12);
  g.fillStyle = '#d93a3a'; g.beginPath(); g.arc(0, 0, 13, Math.PI, 0); g.lineTo(13, 4); g.lineTo(-13, 4); g.closePath(); g.fill(); g.fillStyle = '#ffd36b'; ellipse(g, 0, 6, 3, 3); g.fill();
  g.restore();
  if (ring) { g.strokeStyle = `rgba(255,90,90,${0.8 * o.alarm})`; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(278, 112, 18 + i * 7 + ((t * 40) % 7), -2.6, -0.5); g.stroke(); } }
  // 선반
  const shelfShake = o.shake && o.shake.id && o.shake.id.startsWith('shelf') ? Math.sin(t * 50) * o.shake.k * 3 : 0;
  g.save(); g.translate(shelfShake, 0);
  g.fillStyle = '#6e4f3a'; g.fillRect(14, 92, 8, 208); g.fillRect(110, 92, 8, 208);
  g.fillStyle = '#8a6448'; for (const y of [150, 226, 290]) { g.fillRect(10, y, 112, 8); }
  g.fillStyle = '#5a3f2e'; for (const y of [158, 234]) g.fillRect(10, y, 112, 3);
  // 선반 위 물건
  const tipped = opened.has('shelftop');
  [[34, '#9fd8ff'], [60, '#ffd36b'], [88, '#c79bff']].forEach(([x, c], i) => {
    g.save(); g.translate(x, 150); if (tipped && i === 1) { g.translate(8, 0); g.rotate(1.3); }
    g.fillStyle = c; rr(g, -9, -30, 18, 30, 5); g.fill(); g.fillStyle = '#e8e2f0'; g.fillRect(-10, -36, 20, 7); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-6, -26, 4, 20); g.restore();
  });
  const low = opened.has('shelflow');
  g.fillStyle = '#c28a5a'; rr(g, 24, 194, 40, 32, 3); g.fill(); g.strokeStyle = '#8a5a34'; g.lineWidth = 2; g.strokeRect(24, 194, 40, 32);
  if (low) { g.fillStyle = '#c28a5a'; g.save(); g.translate(24, 194); g.rotate(-0.6); g.fillRect(0, -3, 40, 5); g.restore(); }
  g.fillStyle = ['#e0627a', '#5f8fe0', '#58c46a', '#f2b33d'][0]; for (let i = 0; i < 4; i++) { g.fillStyle = ['#e0627a', '#5f8fe0', '#58c46a', '#f2b33d'][i]; g.fillRect(70 + i * 9, 198 + (low && i === 3 ? 18 : 0), 8, 28 - (low && i === 3 ? 18 : 0)); }
  g.restore();
  // 책상
  g.fillStyle = '#7a5640'; g.fillRect(144, 238, 8, 62); g.fillRect(244, 238, 8, 62);
  g.fillStyle = '#946a4d'; rr(g, 136, 228, 124, 12, 3); g.fill(); g.fillStyle = '#6a4a36'; g.fillRect(136, 238, 124, 3);
  const dOpen = opened.has('drawer') ? 1 : 0, dShake = o.shake && o.shake.id === 'drawer' ? Math.sin(t * 50) * o.shake.k * 2 : 0;
  g.fillStyle = '#5e4232'; g.fillRect(146, 241, 56, 25);
  g.fillStyle = '#a77a58'; rr(g, 148 + dShake, 242 + dOpen * 8, 52, 22, 3); g.fill(); g.fillStyle = '#ffd36b'; ellipse(g, 174 + dShake, 253 + dOpen * 8, 4, 3); g.fill();
  // 책상 위 말랑이
  if (o.mallang) {
    const gl = o.glow || 0;
    drawMallang(g, MALLANGS[0], DESK_MALLANG.x, DESK_MALLANG.y, 7, { glow: 0.4 + gl * 0.8, t, face: gl > 0.5 ? 'happy' : 'sleep' });
  }
  // 문
  drawDoor(g, o.doorOpen || 0, o.alarm || 0, t);
  // 앞쪽 물건들
  drawBox(g, 'bigbox', 20, 296, 96, 78, opened.has('bigbox'), o.shake, t);
  drawBox(g, 'smallbox', 120, 322, 58, 56, opened.has('smallbox'), o.shake, t);
  // 양동이
  {
    const sh = o.shake && o.shake.id === 'bucket' ? Math.sin(t * 50) * o.shake.k * 3 : 0, tip = opened.has('bucket');
    g.save(); g.translate(249 + sh, 376); if (tip) g.rotate(-1.35);
    g.fillStyle = '#9aa6b8'; g.beginPath(); g.moveTo(-24, -52); g.lineTo(24, -52); g.lineTo(19, 0); g.lineTo(-19, 0); g.closePath(); g.fill();
    g.fillStyle = '#c4ccd8'; ellipse(g, 0, -52, 24, 6); g.fill(); g.fillStyle = '#5c6576'; ellipse(g, 0, -52, 20, 4); g.fill();
    g.strokeStyle = '#6b7488'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -52, 22, Math.PI, 0); g.stroke();
    g.restore();
  }
  // 담요 더미
  {
    const sh = o.shake && o.shake.id === 'blanket' ? Math.sin(t * 50) * o.shake.k * 3 : 0, flat = opened.has('blanket');
    g.save(); g.translate(sh, 0);
    g.fillStyle = '#7d5fb0';
    g.beginPath(); g.moveTo(298, 392); g.bezierCurveTo(296, flat ? 372 : 350, 320, flat ? 360 : 330, 342, flat ? 368 : 342); g.bezierCurveTo(356, flat ? 356 : 326, 392, flat ? 360 : 334, 394, 392); g.closePath(); g.fill();
    g.strokeStyle = '#a98ad6'; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(306, 384); g.bezierCurveTo(320, flat ? 372 : 356, 360, flat ? 372 : 350, 386, 382); g.stroke(); g.setLineDash([]);
    g.restore();
  }
}
function drawBox(g, id, x, y, w, h, open, shake, t) {
  const sh = shake && shake.id === id ? Math.sin(t * 50) * shake.k * 3 : 0;
  g.save(); g.translate(sh, 0);
  g.fillStyle = '#c28a5a'; g.fillRect(x, y + 10, w, h - 10);
  g.fillStyle = '#a9744a'; g.fillRect(x + w - 10, y + 10, 10, h - 10);
  if (open) {
    g.fillStyle = '#3a2a22'; g.fillRect(x + 3, y + 8, w - 6, 8);
    g.fillStyle = '#d69c6a'; g.save(); g.translate(x, y + 10); g.rotate(-0.5); g.fillRect(-2, -16, w * 0.5, 16); g.restore();
    g.save(); g.translate(x + w, y + 10); g.rotate(0.5); g.fillRect(-w * 0.5, -16, w * 0.5, 16); g.restore();
  } else {
    g.fillStyle = '#d69c6a'; g.fillRect(x - 2, y, w + 4, 14);
    g.fillStyle = 'rgba(240,220,160,.8)'; g.fillRect(x + w / 2 - 6, y, 12, h * 0.6);
  }
  g.strokeStyle = '#7a4f30'; g.lineWidth = 1.5; g.strokeRect(x, y + 10, w, h - 10);
  g.restore();
}
function drawDoor(g, open, alarm, t) {
  const x = 300, y = 150, w = 80, h = 150;
  g.fillStyle = '#3a2d3f'; g.fillRect(x - 6, y - 6, w + 12, h + 6);
  if (open > 0) {
    const lg = g.createLinearGradient(x, y, x + w, y + h); lg.addColorStop(0, '#fff8d6'); lg.addColorStop(1, '#ffd98a');
    g.fillStyle = lg; g.fillRect(x, y, w, h);
    // 문으로 들어오는 빛
    g.save(); g.globalAlpha = 0.35 * open; g.fillStyle = '#ffe9a8';
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w - 30, 420); g.lineTo(x - 150, 420); g.closePath(); g.fill(); g.restore();
  }
  const lw = w * (1 - open * 0.85);
  g.fillStyle = '#7b5a48'; g.fillRect(x, y, lw, h);
  if (lw > 20) {
    g.strokeStyle = '#5c4234'; g.lineWidth = 3; g.strokeRect(x + 8, y + 10, lw - 16, 56); g.strokeRect(x + 8, y + 76, lw - 16, 62);
    g.fillStyle = '#ffd36b'; ellipse(g, x + lw - 12, y + 80, 5, 5); g.fill();
  }
  // 나가는 문 표지
  const red = alarm > 0.05;
  g.fillStyle = red ? (Math.sin(t * 12) > 0 ? '#ff4a4a' : '#8a1f2a') : '#2fbf71'; rr(g, x + 6, y - 32, w - 12, 20, 4); g.fill();
  g.fillStyle = '#fff'; g.font = font(12); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('나가는 문', x + w / 2, y - 21.5);
}

// ---------- 작은 그림을 이미지로 (버튼, 도감, 알림에 씀) ----------
const iconCache = new Map();
export function iconURL(kind, size = 96) {
  const key = `${kind}@${size}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), k = size / 100;
  g.scale(k, k);
  const [type, id] = kind.split(':');
  if (type === 'mallang') drawMallang(g, mallangById(id), 50, 90, 26, { shadow: false });
  else if (type === 'lock') { g.globalAlpha = 0.9; drawMallang(g, mallangById(id), 50, 90, 26, { shadow: false }); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#9a9184'; g.fillRect(0, 0, 100, 100); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.font = font(34); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 50, 60); }
  else if (type === 'xkey') drawKeycap(g, 50, 46, 64, 0);
  else if (type === 'wax') drawWaxTin(g, 50, 50, 34, { color: WAX_COLORS[0], seed: 2, cracks: [[[-0.4, -0.2], [0, 0.05], [0.3, -0.3]], [[0, 0.05], [0.1, 0.5]]] });
  else if (type === 'ball') drawWaxBall(g, 50, 48, 34, { color: BALL_COLORS[0], removed: [2, 9] });
  else if (type === 'kardi') { g.save(); g.translate(50, 158); g.scale(1.1, 1.1); drawKardi(g, 0, 0, 1, { face: id || 'happy' }); g.restore(); }
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}
