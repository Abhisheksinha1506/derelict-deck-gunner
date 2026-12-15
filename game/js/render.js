'use strict';
/* Derelict Deck Gunner renderer: a wrecked space station deck seen from
   above, with a marine, hostile machines and five weapons. Reads the
   simulation state and draws it; it never changes the rules. */
const RENDER = (() => {
  const VW = 960, VH = 640;            // canvas size game.js starts with
  const T = DATA.tile;
  const MX = 24, MY = 64;              // map origin on the stage
  const { TAU, rnd } = FX;
  const INK = '#05080f';
  const MONO = "'Consolas','SF Mono','Menlo',monospace";
  const FONT = "'Trebuchet MS','Segoe UI',sans-serif";
  const ICON = { bullet: '•', shell: '⁂', missile: '➤', mine: '◎', energy: '≈' };
  const look = { phase: '', mission: -1, shots: 0, kills: 0, flash: 0, hp: 100 };

  function stageOf(s) { return { w: s.W * T + MX * 2, h: s.H * T + MY + 92 }; }
  function wall(s, x, y) { return x < 0 || y < 0 || x >= s.W || y >= s.H || s.grid[y][x] === '#'; }

  // ---------- deck (cached per mission and window size) ----------
  function paintDeck(g, s, v) {
    g.fillStyle = '#02030a'; g.fillRect(v.x, v.y, v.w, v.h);
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(200,220,255,${0.2 + rnd(i) * 0.7})`; g.fillRect(v.x + rnd(i + 1) * v.w, v.y + rnd(i + 2) * v.h, 1.4, 1.4); }
    const neb = g.createRadialGradient(v.x + v.w * 0.8, v.y + v.h * 0.2, 10, v.x + v.w * 0.8, v.y + v.h * 0.2, v.w * 0.6);
    neb.addColorStop(0, 'rgba(120,60,200,.35)'); neb.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = neb; g.fillRect(v.x, v.y, v.w, v.h);
    // hull plate under the map
    g.fillStyle = '#0f1520'; FX.box(g, MX - 10, MY - 10, s.W * T + 20, s.H * T + 20, 10); g.fill();
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (wall(s, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = x * 31 + y * 17 + s.mission * 5;
      g.fillStyle = (x + y) % 2 ? '#2a3240' : '#262d3a'; g.fillRect(px, py, T, T);
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(px + 1, py + 1, T - 2, 2);
      g.fillStyle = 'rgba(150,170,200,.35)'; for (const [rx, ry] of [[4, 4], [T - 4, 4], [4, T - 4], [T - 4, T - 4]]) { g.fillRect(px + rx - 1, py + ry - 1, 2, 2); }
      if (rnd(n) < 0.12) { g.fillStyle = '#1a2029'; g.fillRect(px + 6, py + 6, T - 12, T - 12); g.strokeStyle = 'rgba(120,140,170,.3)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(px + 8, py + 9 + k * 5); g.lineTo(px + T - 8, py + 9 + k * 5); g.stroke(); } }
      if (rnd(n + 5) < 0.08) { g.fillStyle = 'rgba(0,0,0,.35)'; FX.disc(g, px + rnd(n) * T, py + rnd(n + 1) * T, 5 + rnd(n + 2) * 6, 3 + rnd(n + 3) * 3); g.fill(); }
      // hazard stripes where the floor meets a wall
      const edge = (dx, dy, fx, fy, fw, fh) => {
        if (!wall(s, x + dx, y + dy)) return;
        g.save(); g.beginPath(); g.rect(px + fx, py + fy, fw, fh); g.clip();
        for (let k = -T; k < T * 2; k += 8) { g.fillStyle = (k / 8) % 2 ? 'rgba(255,193,7,.55)' : 'rgba(20,20,20,.55)'; g.beginPath(); g.moveTo(px + k, py); g.lineTo(px + k + 4, py); g.lineTo(px + k + 4 + T, py + T); g.lineTo(px + k + T, py + T); g.fill(); }
        g.restore();
      };
      edge(0, -1, 0, 0, T, 3); edge(0, 1, 0, T - 3, T, 3); edge(-1, 0, 0, 0, 3, T); edge(1, 0, T - 3, 0, 3, T);
    }
    // bulkheads: raised walls with a lit top edge
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!wall(s, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = x * 13 + y * 7;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(px + 4, py + 6, T, T);
    }
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!wall(s, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = x * 13 + y * 7;
      g.fillStyle = FX.fade(g, px, py, px, py + T, ['#55657d', '#3a475a']); g.fillRect(px, py, T, T);
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px + 2, py + 2, T - 4, 3);
      if (!wall(s, x, y + 1)) { g.fillStyle = '#1e2633'; g.fillRect(px, py + T - 7, T, 7); }
      if (rnd(n) < 0.25) { g.fillStyle = '#2b3445'; g.fillRect(px + 8, py + 8, T - 16, T - 16); g.fillStyle = 'rgba(120,200,255,.35)'; g.fillRect(px + 11, py + 11, 4, 4); }
    }
  }
  function deck(ctx, s, v, t) {
    const c = FX.layer('deck' + s.mission, v.w, v.h, g => { g.translate(-v.x, -v.y); paintDeck(g, s, v); });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    // blinking strip lights on bulkhead faces
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!wall(s, x, y) || wall(s, x, y + 1) || rnd(x * 7 + y * 3) > 0.35) continue;
      const on = FX.view.calm || Math.sin(t * 3 + x + y * 2) > -0.6;
      const col = rnd(x + y * 11) < 0.15 ? '#ff5252' : '#4fc3f7';
      if (on) { FX.glow(ctx, MX + x * T + T / 2, MY + y * T + T - 3, 26, col, 0.5); ctx.fillStyle = col; ctx.fillRect(MX + x * T + 8, MY + y * T + T - 4, T - 16, 2); }
    }
  }

  // ---------- actors ----------
  function marine(ctx, p, t) {
    const x = MX + p.x, y = MY + p.y, a = Math.atan2(p.face.y, p.face.x);
    const step = p.moving ? Math.sin(t * 16) : 0;
    FX.shadow(ctx, x + 2, y + 4, 11, 8, 0.5);
    if (p.hurtT > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    for (const sd of [-1, 1]) { FX.box(ctx, -5 + step * sd * 3, sd * 5 - 3, 9, 6, 2); FX.ink(ctx, '#2f3b4f', 1.2, INK); }
    FX.box(ctx, -12, -7, 7, 14, 2); FX.ink(ctx, '#46546b', 1.2, INK);
    ctx.fillStyle = '#4fc3f7'; ctx.fillRect(-11, -4, 2, 8);
    FX.box(ctx, -7, -9, 14, 18, 5); FX.ink(ctx, FX.fade(ctx, -7, -9, 7, 9, ['#7d8fa8', '#4a5a73']), 1.5, INK);
    const w = DATA.weapons[p.weapon];
    FX.box(ctx, 2, 2, 17, 5, 2); FX.ink(ctx, '#2a2f38', 1.2, INK);
    ctx.fillStyle = w.color; ctx.fillRect(12, 3, 5, 3);
    if (look.flash > 0) { FX.glow(ctx, 22, 4.5, 18, w.color, look.flash * 4); ctx.fillStyle = '#fff'; FX.disc(ctx, 21, 4.5, 3 * look.flash * 8); ctx.fill(); }
    FX.disc(ctx, 0, 0, 6.5); FX.ink(ctx, '#d6dde8', 1.5, INK);
    ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(1.5, 0, 4.5, -1.1, 1.1); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(3, -2.5, 1.5, 2);
    ctx.restore();
    ctx.globalAlpha = 1;
    FX.glow(ctx, x, y, 60, 'rgba(120,200,255,.6)', 0.18);
  }
  function enemy(ctx, e, t, i) {
    const x = MX + e.x, y = MY + e.y, hit = e.hitT > 0;
    if (e.type === 'drone') {
      const hov = Math.sin(t * 4 + i) * 2;
      FX.shadow(ctx, x + 6, y + 10, 8, 4, 0.4);
      ctx.save(); ctx.translate(x, y + hov);
      ctx.save(); ctx.rotate(t * 14);
      ctx.strokeStyle = 'rgba(200,210,230,.5)'; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, 0); ctx.stroke(); }
      ctx.restore();
      FX.disc(ctx, 0, 0, 9); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -9, -9, 9, 9, ['#8a94a6', '#3a4252']), 1.6, INK);
      FX.disc(ctx, 0, 0, 4.5); FX.ink(ctx, '#ff1744', 1, INK);
      FX.glow(ctx, 0, 0, 16, '#ff1744', 0.8);
      ctx.restore();
    } else if (e.type === 'brute') {
      const walk = Math.sin(t * 8 + i) * 0.3, a = Math.atan2(look.py - e.y, look.px - e.x);
      FX.shadow(ctx, x + 3, y + 6, 17, 11, 0.45);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      for (let k = -1; k <= 1; k++) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 6, sd * 8); ctx.lineTo(k * 7 + walk * 6 * sd, sd * 18); ctx.stroke(); }
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(8, sd * 7); ctx.quadraticCurveTo(20, sd * 14, 22, sd * 5); ctx.lineTo(16, sd * 3); FX.ink(ctx, hit ? '#fff' : '#ff8a50', 1.6, INK); }
      ctx.beginPath(); ctx.ellipse(-2, 0, 15, 12, 0, 0, TAU); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -15, -12, 15, 12, ['#ffab76', '#d8572a', '#8a2e10']), 2, INK);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; for (const k of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(k - 2, -11); ctx.lineTo(k + 2, 11); ctx.stroke(); }
      ctx.fillStyle = '#ffee58'; FX.disc(ctx, 9, -4, 2); ctx.fill(); FX.disc(ctx, 9, 4, 2); ctx.fill();
      ctx.restore();
    } else {
      const a = Math.atan2(look.py - e.y, look.px - e.x), r = e.r;
      FX.shadow(ctx, x + 4, y + 8, r * 1.2, r * 0.8, 0.5);
      FX.glow(ctx, x, y, r * 3.5, 'rgba(255,40,40,.8)', 0.3 + Math.sin(t * 3) * 0.08);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      for (const sd of [-1, 1]) { FX.box(ctx, -r * 0.6, sd * r * 0.9 - 6, r * 1.2, 12, 4); FX.ink(ctx, hit ? '#fff' : '#3a2025', 2, INK); FX.box(ctx, r * 0.2, sd * r * 0.75 - 4, r * 1.1, 8, 2); FX.ink(ctx, '#5a5f6a', 1.5, INK); }
      FX.poly(ctx, [-r, -r * 0.7, r * 0.4, -r * 0.85, r * 0.95, 0, r * 0.4, r * 0.85, -r, r * 0.7]);
      FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#e53935', '#8e1414', '#4a0707']), 2.5, INK);
      FX.disc(ctx, r * 0.2, 0, r * 0.32); FX.ink(ctx, '#ffeb3b', 1.5, INK); FX.glow(ctx, r * 0.2, 0, r * 0.8, '#ffeb3b', 0.7);
      ctx.restore();
      FX.text(ctx, 'WARLORD', x, y - r - 26, { size: 12, font: MONO, weight: 700, color: '#ff8a80', line: INK, width: 3 });
    }
    if (e.hp < e.maxHp) FX.bar(ctx, x - e.r - 4, y - e.r - 14, e.r * 2 + 8, 6, e.hp / e.maxHp, ['#ff8a80', '#c62828']);
  }
  function shot(ctx, b) {
    const x = MX + b.x, y = MY + b.y, sp = Math.hypot(b.vx, b.vy) || 1, col = b.enemy ? '#ff5252' : b.color;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = b.r * 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx / sp * (b.homing ? 22 : 14), y - b.vy / sp * (b.homing ? 22 : 14)); ctx.stroke(); ctx.restore();
    FX.glow(ctx, x, y, b.r * 4, col, 0.85);
    ctx.fillStyle = '#ffffff'; FX.disc(ctx, x, y, b.r * 0.55); ctx.fill();
    if (b.homing && !FX.view.calm && Math.random() < 0.6) FX.emit({ x: x - b.vx / sp * 8, y: y - b.vy / sp * 8, life: 0.5, size: 3, grow: 8, color: '#b0bec5', kind: 'smoke', alpha: 0.4 });
  }
  function mine(ctx, m, t) {
    const x = MX + m.x, y = MY + m.y, armed = m.arm <= 0, blink = armed ? Math.sin(t * 10) > 0 : Math.sin(t * 4) > 0.5;
    FX.disc(ctx, x, y, 8); FX.ink(ctx, '#3a3f4a', 1.6, INK);
    ctx.strokeStyle = m.color; ctx.lineWidth = 2; FX.disc(ctx, x, y, 5); ctx.stroke();
    if (blink) { FX.glow(ctx, x, y, 18, m.color, 0.9); ctx.fillStyle = '#fff'; FX.disc(ctx, x, y, 2); ctx.fill(); }
    if (!armed) { ctx.strokeStyle = 'rgba(255,213,79,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - m.arm / 0.6)); ctx.stroke(); }
  }
  function pickup(ctx, pk, t, i) {
    const x = MX + pk.x, y = MY + pk.y + Math.sin(t * 3 + i) * 2;
    if (pk.t < 3 && Math.floor(t * 8) % 2 === 0) return;
    FX.glow(ctx, x, y, 22, pk.color, 0.6);
    FX.shadow(ctx, x + 2, MY + pk.y + 9, 9, 3, 0.4);
    FX.box(ctx, x - 9, y - 9, 18, 18, 4); FX.ink(ctx, FX.fade(ctx, 0, y - 9, 0, y + 9, ['#e6ebf2', '#8a96a8']), 1.6, INK);
    ctx.fillStyle = pk.color; ctx.fillRect(x - 9, y - 2, 18, 4);
    const sym = pk.kind === 'health' ? '+' : pk.kind === 'armor' ? '⛨' : pk.kind === 'weapon' ? '★' : ICON[pk.w] || '•';
    FX.text(ctx, sym, x, y + 0.5, { size: 13, weight: 900, color: INK });
  }

  // ---------- HUD ----------
  function hud(ctx, s, st) {
    const v = FX.view, p = s.p, top = Math.max(v.y + 8, 4), m = DATA.missions[s.mission];
    FX.box(ctx, MX - 10, top, st.w - (MX - 10) * 2, 46, 10); FX.ink(ctx, 'rgba(8,12,22,.9)', 1.5, 'rgba(79,195,247,.45)');
    FX.text(ctx, m.name, MX + 4, top + 24, { size: 17, align: 'left', font: MONO, weight: 700, color: '#80d8ff', fit: st.w * 0.55 });
    FX.text(ctx, `${s.score}`, st.w - MX - 4, top + 18, { size: 20, align: 'right', font: MONO, weight: 700, color: '#ffe082' });
    const left = s.spawnQ.length + s.enemies.length;
    FX.text(ctx, `${left} hostiles · ${s.kills} down`, st.w - MX - 4, top + 36, { size: 11, align: 'right', font: MONO, color: '#90a4ae' });
    const by = MY + s.H * T + 14;
    FX.box(ctx, MX - 10, by, st.w - (MX - 10) * 2, 72, 10); FX.ink(ctx, 'rgba(8,12,22,.9)', 1.5, 'rgba(79,195,247,.45)');
    FX.text(ctx, 'HP', MX + 4, by + 18, { size: 12, align: 'left', font: MONO, weight: 700, color: '#ff8a80' });
    FX.bar(ctx, MX + 30, by + 9, 150, 16, p.hp / p.maxHp, ['#ff8a80', '#c62828']);
    FX.text(ctx, `${Math.ceil(p.hp)}`, MX + 105, by + 17, { size: 11, font: MONO, weight: 700, color: '#fff' });
    FX.text(ctx, 'AR', MX + 4, by + 44, { size: 12, align: 'left', font: MONO, weight: 700, color: '#90caf9' });
    FX.bar(ctx, MX + 30, by + 35, 150, 16, p.armor / 100, ['#bbdefb', '#1e88e5']);
    FX.text(ctx, `${Math.ceil(p.armor)}`, MX + 105, by + 43, { size: 11, font: MONO, weight: 700, color: '#fff' });
    FX.text(ctx, 'Q / E switch · J fire', MX + 4, by + 63, { size: 10, align: 'left', font: MONO, color: '#78909c' });
    const n = DATA.weaponOrder.length, sx = MX + 196, sw = (st.w - MX - 196 - (MX - 6)) / n;
    DATA.weaponOrder.forEach((k, i) => {
      const w = DATA.weapons[k], own = p.inv.includes(k), cur = p.weapon === k, x = sx + i * sw;
      ctx.globalAlpha = own ? 1 : 0.3;
      FX.box(ctx, x + 2, by + 8, sw - 4, 56, 8); FX.ink(ctx, cur ? 'rgba(79,195,247,.22)' : 'rgba(255,255,255,.04)', cur ? 2 : 1, cur ? '#80d8ff' : 'rgba(255,255,255,.15)');
      FX.glow(ctx, x + sw / 2, by + 26, 16, w.color, own ? 0.6 : 0.2);
      FX.text(ctx, ICON[k], x + sw / 2, by + 26, { size: 18, weight: 900, color: w.color });
      FX.text(ctx, w.name, x + sw / 2, by + 44, { size: 10, font: MONO, weight: 700, color: '#e0f7fa', fit: sw - 8 });
      FX.text(ctx, `${p.ammo[w.ammo]}`, x + sw / 2, by + 57, { size: 10, font: MONO, color: p.ammo[w.ammo] ? '#b0bec5' : '#ff8a80' });
      ctx.globalAlpha = 1;
    });
  }
  function toast(ctx, s, st) {
    if (!(s.msgT > 0) || s.phase !== 'play') return;
    ctx.globalAlpha = Math.min(1, s.msgT * 2.5);
    FX.box(ctx, st.w / 2 - 170, MY + 12, 340, 32, 8); FX.ink(ctx, 'rgba(8,12,22,.85)', 1.5, '#80d8ff');
    FX.text(ctx, s.msg, st.w / 2, MY + 28, { size: 15, font: MONO, weight: 700, color: '#e0f7fa', fit: 320 });
    ctx.globalAlpha = 1;
  }

  // ---------- title and end ----------
  function drawTitle(ctx) {
    const v = FX.begin(ctx, 1280, 760), t = v.t;
    const c = FX.layer('space', v.w, v.h, g => {
      g.translate(-v.x, -v.y);
      g.fillStyle = '#02030a'; g.fillRect(v.x, v.y, v.w, v.h);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(200,220,255,${0.2 + rnd(i) * 0.8})`; g.fillRect(v.x + rnd(i + 1) * v.w, v.y + rnd(i + 2) * v.h, 1.6, 1.6); }
      const neb = g.createRadialGradient(1000, 200, 20, 1000, 200, 700); neb.addColorStop(0, 'rgba(140,60,220,.45)'); neb.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = neb; g.fillRect(v.x, v.y, v.w, v.h);
      // derelict station hull
      g.fillStyle = '#141b27'; FX.poly(g, [-100, 560, 200, 470, 620, 500, 980, 440, 1400, 520, 1400, 900, -100, 900]); g.fill();
      g.fillStyle = '#1d2635'; for (let i = 0; i < 9; i++) g.fillRect(80 + i * 140, 500 - (i % 3) * 20, 90, 40);
      g.strokeStyle = '#2b3648'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(150 + i * 200, 480); g.lineTo(190 + i * 200, 380 - (i % 2) * 60); g.stroke(); }
    });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    for (let i = 0; i < 9; i++) if (Math.sin(t * 2 + i * 1.7) > 0.2 || v.calm) FX.glow(ctx, 125 + i * 140, 510 - (i % 3) * 20, 30, i % 4 ? '#4fc3f7' : '#ff5252', 0.7);
    FX.text(ctx, 'DERELICT DECK', 640, 170, { size: 96, font: MONO, weight: 900, color: FX.fade(ctx, 0, 120, 0, 220, ['#e0f7fa', '#4fc3f7', '#1565c0']), line: INK, width: 10 });
    FX.text(ctx, 'GUNNER', 640, 262, { size: 70, font: MONO, weight: 900, color: '#ffca28', line: INK, width: 8 });
    FX.text(ctx, 'Clear the hostiles from three sectors.', 640, 322, { size: 24, color: '#b3e5fc' });
    FX.box(ctx, 380, 356, 520, 208, 14); FX.ink(ctx, 'rgba(8,12,22,.88)', 1.5, 'rgba(79,195,247,.5)');
    const rows = [['WASD', 'move and aim'], ['J / Space', 'fire'], ['Q  E', 'switch weapon']];
    rows.forEach(([k, w], i) => {
      const y = 396 + i * 44;
      ctx.font = `700 18px ${MONO}`; const kw = ctx.measureText(k).width + 22;
      FX.box(ctx, 600 - kw, y - 16, kw, 32, 6); FX.ink(ctx, '#e0f7fa', 1.5, INK);
      FX.text(ctx, k, 600 - kw / 2, y, { size: 18, font: MONO, weight: 700, color: INK });
      FX.text(ctx, w, 616, y + 1, { size: 20, align: 'left', color: '#e0f7fa' });
    });
    FX.text(ctx, 'Drops: medkits, armour, ammo and new weapons', 640, 536, { size: 17, color: '#90a4ae' });
    ctx.globalAlpha = v.calm ? 1 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.text(ctx, 'PRESS ENTER TO BOARD', 640, 620, { size: 36, font: MONO, weight: 900, color: '#ffca28', line: INK, width: 6 });
    ctx.globalAlpha = 1;
    FX.vignette(ctx, 0.5);
  }
  function drawEnd(ctx, s, st) {
    const v = FX.view, win = s.phase === 'win', cx = st.w / 2, cy = MY + s.H * T / 2;
    ctx.fillStyle = win ? 'rgba(0,12,24,.7)' : 'rgba(20,0,4,.75)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    FX.box(ctx, cx - 240, cy - 110, 480, 220, 14); FX.ink(ctx, 'rgba(8,12,22,.94)', 2, win ? '#80d8ff' : '#ff5252');
    FX.text(ctx, win ? 'STATION SECURED' : 'SIGNAL LOST', cx, cy - 52, { size: 44, font: MONO, weight: 900, color: win ? '#80d8ff' : '#ff5252', line: INK, width: 6, fit: 440 });
    FX.text(ctx, `SCORE ${s.score}`, cx, cy + 4, { size: 30, font: MONO, weight: 700, color: '#ffe082' });
    FX.text(ctx, `${s.kills} hostiles down · sector ${s.mission + 1}`, cx, cy + 40, { size: 15, font: MONO, color: '#b0bec5' });
    FX.text(ctx, 'ENTER — title screen', cx, cy + 80, { size: 17, font: MONO, weight: 700, color: '#e0f7fa' });
  }

  // ---------- frame ----------
  function watch(s) {
    const p = s.p, dt = FX.view.dt;
    if (look.phase !== s.phase) { if (s.phase === 'play' && look.phase === 'title') FX.clear(); look.phase = s.phase; }
    look.px = p.x; look.py = p.y;
    const mine = s.projs.filter(b => !b.enemy).length + s.mines.length;
    if (mine > look.shots && s.phase === 'play') look.flash = 0.08;
    look.shots = mine;
    look.flash = Math.max(0, look.flash - dt);
    for (const e of look.prev || []) {
      if (!e.dead || s.enemies.includes(e)) continue;
      const big = e.boss ? 3 : e.type === 'brute' ? 1.6 : 1;
      FX.burst(Math.round(16 * big), 240 * big, { x: MX + e.x, y: MY + e.y, life: 0.6, size: 3, color: '#ffcc80', kind: 'spark' });
      FX.burst(Math.round(8 * big), 120 * big, { x: MX + e.x, y: MY + e.y, life: 0.9, size: 3, color: '#5a6478', kind: 'chunk', drag: 2 });
      FX.emit({ x: MX + e.x, y: MY + e.y, life: 0.4, size: 6, grow: 120 * big, color: '#ffab40', kind: 'ring', width: 5 });
      FX.emit({ x: MX + e.x, y: MY + e.y - 10, vy: -30, life: 0.9, size: 13, color: '#ffe082', kind: 'text', str: `+${e.score}` });
    }
    look.prev = s.enemies.slice();
    look.kills = s.kills;
    if (p.hp < look.hp) look.hurt = 0.35;
    look.hp = p.hp; look.hurt = Math.max(0, (look.hurt || 0) - dt);
  }
  function draw(ctx, s) {
    if (s.phase === 'title' || !s.p) { look.phase = s.phase; drawTitle(ctx); return; }
    const st = stageOf(s), v = FX.begin(ctx, st.w, st.h), t = v.t;
    watch(s);
    ctx.save();
    if (s.shake > 0 && !v.calm) ctx.translate((Math.random() - 0.5) * s.shake * 16, (Math.random() - 0.5) * s.shake * 16);
    deck(ctx, s, v, t);
    s.pickups.forEach((pk, i) => pickup(ctx, pk, t, i));
    s.mines.forEach(m => mine(ctx, m, t));
    s.enemies.forEach((e, i) => enemy(ctx, e, t, i));
    if (s.p.alive) marine(ctx, s.p, t);
    for (const b of s.projs) shot(ctx, b);
    for (const pt of s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 3);
      FX.glow(ctx, MX + pt.x, MY + pt.y, pt.r * 3, pt.color, 0.7);
      ctx.fillStyle = pt.color; FX.disc(ctx, MX + pt.x, MY + pt.y, pt.r * 0.8); ctx.fill();
    }
    ctx.globalAlpha = 1;
    FX.particles(ctx);
    ctx.restore();
    FX.vignette(ctx, 0.5);
    if (look.hurt > 0) { ctx.fillStyle = `rgba(255,0,30,${look.hurt * 0.4})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
    hud(ctx, s, st);
    toast(ctx, s, st);
    if (s.phase === 'missionclear') {
      const a = Math.min(1, s.overT * 2);
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,10,20,.6)'; ctx.fillRect(v.x, v.y, v.w, v.h);
      FX.text(ctx, 'SECTOR CLEAR', st.w / 2, MY + s.H * T / 2 - 10, { size: 52, font: MONO, weight: 900, color: '#80d8ff', line: INK, width: 7 });
      FX.text(ctx, `+${500 * (s.mission + 1)}`, st.w / 2, MY + s.H * T / 2 + 38, { size: 26, font: MONO, weight: 700, color: '#ffe082' });
      ctx.globalAlpha = 1;
    }
    if (s.phase === 'over' || s.phase === 'win') drawEnd(ctx, s, st);
  }
  return { draw, VW, VH };
})();
