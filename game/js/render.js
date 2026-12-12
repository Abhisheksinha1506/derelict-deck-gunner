'use strict';
const RENDER = (() => {
  const VW = 960, VH = 640;
  function draw(ctx, s) {
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    if (s.phase === 'win' || s.phase === 'over' || s.phase === 'missionclear') return drawEnd(ctx, s);
    const T = DATA.tile;
    const mw = s.W * T, mh = s.H * T;
    const ox = (VW - mw) / 2, oy = (VH - mh) / 2 + 10;
    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 20, (Math.random() - 0.5) * s.shake * 20);
    // floor + walls
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const c = s.grid[y][x];
      if (c === '#') { ctx.fillStyle = '#1a2332'; ctx.fillRect(ox + x * T, oy + y * T, T, T); ctx.strokeStyle = '#2c3a52'; ctx.strokeRect(ox + x * T + 0.5, oy + y * T + 0.5, T - 1, T - 1); }
      else { ctx.fillStyle = ((x + y) % 2) ? '#0d1420' : '#101a2a'; ctx.fillRect(ox + x * T, oy + y * T, T, T); }
    }
    // pickups
    for (const pk of s.pickups) {
      const blink = pk.t < 3 && ((pk.t * 6) | 0) % 2 === 0; if (blink) continue;
      ctx.fillStyle = pk.color; ctx.beginPath(); ctx.arc(ox + pk.x, oy + pk.y, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#000'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pk.name[0], ox + pk.x, oy + pk.y + 1); ctx.textBaseline = 'alphabetic';
    }
    // mines
    for (const mn of s.mines) {
      ctx.fillStyle = mn.color; ctx.beginPath(); ctx.arc(ox + mn.x, oy + mn.y, 7, 0, 7); ctx.fill();
      if (mn.arm > 0) { ctx.strokeStyle = '#fff'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(ox + mn.x, oy + mn.y, 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    // enemies
    for (const e of s.enemies) {
      const X = ox + e.x, Y = oy + e.y;
      ctx.fillStyle = e.hitT > 0 ? '#fff' : e.color;
      ctx.beginPath(); ctx.arc(X, Y, e.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      // eyes toward player
      const a = Math.atan2(s.p.y - e.y, s.p.x - e.x);
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath(); ctx.arc(X + Math.cos(a - 0.4) * e.r * 0.5, Y + Math.sin(a - 0.4) * e.r * 0.5, e.r * 0.18, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(X + Math.cos(a + 0.4) * e.r * 0.5, Y + Math.sin(a + 0.4) * e.r * 0.5, e.r * 0.18, 0, 7); ctx.fill();
      if (e.boss) { ctx.fillStyle = '#000'; ctx.fillRect(X - e.r, Y - e.r - 8, e.r * 2, 5); ctx.fillStyle = '#ef5350'; ctx.fillRect(X - e.r, Y - e.r - 8, e.r * 2 * e.hp / e.maxHp, 5); }
    }
    // projectiles
    for (const b of s.projs) {
      ctx.fillStyle = b.enemy ? '#ff5252' : b.color;
      ctx.shadowColor = b.color; ctx.shadowBlur = b.enemy ? 0 : 8;
      ctx.beginPath(); ctx.arc(ox + b.x, oy + b.y, b.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    }
    // player: trooper
    const p = s.p;
    if (p.alive) {
      const X = ox + p.x, Y = oy + p.y;
      ctx.globalAlpha = p.hurtT > 0 && ((p.hurtT * 12) | 0) % 2 ? 0.4 : 1;
      ctx.fillStyle = '#42a5f5'; ctx.beginPath(); ctx.arc(X, Y, DATA.player.radius, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1565c0'; ctx.lineWidth = 2; ctx.stroke();
      // gun toward face
      ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + p.face.x * 20, Y + p.face.y * 20); ctx.stroke();
      ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(X + p.face.x * 4 - p.face.y * 3, Y + p.face.y * 4 + p.face.x * 3, 2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(X + p.face.x * 4 + p.face.y * 3, Y + p.face.y * 4 - p.face.x * 3, 2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // particles
    for (const pt of s.parts) { ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(ox + pt.x, oy + pt.y, pt.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
    // HUD — icon bar style
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, VW, 58);
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = '#7e57c2'; ctx.fillText(DATA.missions[s.mission].name, 12, 20);
    ctx.fillStyle = '#ffd54f'; ctx.textAlign = 'right'; ctx.fillText(`SCORE ${s.score}  KILLS ${s.kills}`, VW - 12, 20); ctx.textAlign = 'left';
    // bars
    bar(ctx, 12, 30, 160, 10, p.hp / p.maxHp, '#ef5350');
    bar(ctx, 12, 44, 160, 8, p.armor / 100, '#90caf9');
    // ammo readout
    const w = DATA.weapons[p.weapon];
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace'; ctx.fillText(`${w.name} [${p.ammo[w.ammo]}]`, 190, 40);
    ctx.fillStyle = '#888'; ctx.font = '10px monospace';
    ctx.fillText('Q/E switch weapon', 190, 56);
    // weapon inventory pips
    let px = 340;
    for (const wk of DATA.weaponOrder) {
      if (!p.inv.includes(wk)) continue;
      ctx.fillStyle = wk === p.weapon ? DATA.weapons[wk].color : '#444';
      ctx.beginPath(); ctx.arc(px, 52, 6, 0, 7); ctx.fill(); px += 18;
    }
    if (s.msgT > 0) { ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.msg, VW / 2, VH - 12); }
  }
  function bar(ctx, x, y, w, h, f, c) { ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); ctx.fillStyle = c; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, f)), h); }
  function drawTitle(ctx, s) {
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, VW, VH);
    // starfield
    for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.12})`; ctx.fillRect((i * 137) % VW, (i * 89) % VH, 2, 2); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7e57c2'; ctx.font = 'bold 46px monospace';
    ctx.fillText('DERELICT DECK GUNNER', VW / 2, VH / 2 - 80);
    ctx.fillStyle = '#4fc3f7'; ctx.font = 'bold 20px monospace';
    ctx.fillText('Three sectors. Scarce ammo.', VW / 2, VH / 2 - 50);
    ctx.fillStyle = '#aaa'; ctx.font = '14px monospace';
    ctx.fillText('Count every round', VW / 2, VH / 2 - 18);
    ctx.fillStyle = '#ccc'; ctx.font = '14px monospace';
    ctx.fillText('WASD move · J/Z fire · Q/E switch weapon · 3 sectors', VW / 2, VH / 2 + 12);
    ctx.fillText('5 weapon types: Pulse, Scatter, Seeker, Mine, Arc Whip', VW / 2, VH / 2 + 34);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 18px monospace';
    ctx.fillText('— PRESS ENTER —', VW / 2, VH / 2 + 88);
  }
  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.phase === 'win' ? '#ffd54f' : '#ef5350';
    ctx.font = 'bold 40px monospace';
    ctx.fillText(s.phase === 'win' ? 'GALACTIC VICTORY' : s.phase === 'missionclear' ? 'SECTOR CLEAR' : 'SIGNAL LOST', VW / 2, VH / 2 - 30);
    ctx.fillStyle = '#fff'; ctx.font = '18px monospace';
    ctx.fillText(`SCORE ${s.score} — KILLS ${s.kills}`, VW / 2, VH / 2 + 12);
    ctx.fillText('ENTER — title', VW / 2, VH / 2 + 50);
  }
  return { draw, VW, VH };
})();
