'use strict';
// Derelict Deck Gunner — canvas renderer.
// Space-station deck: riveted hull plates, corridor walls with trim,
// ammo/health pickups as glowing orbs, plasma mines, drone/brute/warlord
// enemies, weapon projectiles, detailed trooper with aiming gun.
const RENDER = (() => {
  const VW = 960, VH = 640;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let CLOCK = 0; // seconds of animation; T inside draw() is the tile size

  function draw(ctx, s) {
    CLOCK += 1 / 60;
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    if (s.phase === 'win' || s.phase === 'over' || s.phase === 'missionclear') return drawEnd(ctx, s);
    const T = DATA.tile;
    const mw = s.W * T, mh = s.H * T;
    const ox = (VW - mw) / 2, oy = (VH - mh) / 2 + 10;
    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 20, (Math.random() - 0.5) * s.shake * 20);

    // ---- deck floor + hull walls ----
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const c = s.grid[y][x];
      const X = ox + x * T, Y = oy + y * T;
      if (c === '#') {
        // wall: dark hull plate with rivets + edge trim
        ctx.fillStyle = '#161f2e'; ctx.fillRect(X, Y, T, T);
        ctx.fillStyle = '#1e2a3e'; ctx.fillRect(X + 2, Y + 2, T - 4, T - 4);
        ctx.strokeStyle = '#2c3a52'; ctx.lineWidth = 1;
        ctx.strokeRect(X + 2.5, Y + 2.5, T - 5, T - 5);
        // rivets
        ctx.fillStyle = 'rgba(160,190,220,0.25)';
        ctx.fillRect(X + 4, Y + 4, 2, 2); ctx.fillRect(X + T - 6, Y + 4, 2, 2);
        ctx.fillRect(X + 4, Y + T - 6, 2, 2); ctx.fillRect(X + T - 6, Y + T - 6, 2, 2);
        // glow strip where wall borders floor
        const near = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of near) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= s.W || ny >= s.H || s.grid[ny][nx] === '#') continue;
          ctx.fillStyle = 'rgba(255,82,82,0.35)';
          if (dy === 1) ctx.fillRect(X, Y + T - 4, T, 4);
          if (dy === -1) ctx.fillRect(X, Y, T, 4);
          if (dx === 1) ctx.fillRect(X + T - 4, Y, 4, T);
          if (dx === -1) ctx.fillRect(X, Y, 4, T);
        }
      } else {
        // deck plate: subtle noise + seams
        const n = ((x * 41 + y * 29) % 7) / 7;
        ctx.fillStyle = n > 0.75 ? '#0f1726' : ((x + y) % 2 ? '#0d1420' : '#101a2a');
        ctx.fillRect(X, Y, T, T);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
        // hazard stripe occasionally
        if ((x * 7 + y * 13) % 29 === 0) {
          ctx.fillStyle = 'rgba(255,213,79,0.12)'; ctx.fillRect(X, Y + T - 6, T, 6);
        }
      }
    }

    // ---- pickups ----
    for (const pk of s.pickups) {
      const blink = pk.t < 3 && ((pk.t * 6) | 0) % 2 === 0; if (blink) continue;
      const X = ox + pk.x, Y = oy + pk.y;
      const pulse = 1 + Math.sin(CLOCK * 5 + pk.x) * 0.12;
      FX.glow(ctx, X, Y, 18, pk.color, 0.55);
      ctx.save(); ctx.translate(X, Y); ctx.scale(pulse, pulse);
      // orb
      const g = ctx.createRadialGradient(-2, -3, 1, 0, 0, 11);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, pk.color); g.addColorStop(1, 'rgba(0,0,0,0.4)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      // letter
      ctx.fillStyle = '#000'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pk.name[0], 0, 1); ctx.textBaseline = 'alphabetic';
      ctx.restore();
      // timer ring
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X, Y, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, pk.t / 14)); ctx.stroke();
    }

    // ---- mines ----
    for (const mn of s.mines) {
      const X = ox + mn.x, Y = oy + mn.y;
      FX.glow(ctx, X, Y, 12, mn.color, 0.5);
      ctx.fillStyle = '#26313f';
      ctx.beginPath(); ctx.arc(X, Y, 7, 0, 7); ctx.fill();
      ctx.strokeStyle = mn.color; ctx.lineWidth = 2; ctx.stroke();
      // spikes
      ctx.fillStyle = mn.color;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + T;
        ctx.beginPath();
        ctx.moveTo(X + Math.cos(a) * 6, Y + Math.sin(a) * 6);
        ctx.lineTo(X + Math.cos(a) * 10, Y + Math.sin(a) * 10);
        ctx.lineTo(X + Math.cos(a + 0.3) * 6, Y + Math.sin(a + 0.3) * 6);
        ctx.fill();
      }
      if (mn.arm > 0) {
        ctx.strokeStyle = '#fff'; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(X, Y, 13, T * 4, T * 4 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // ---- enemies ----
    for (const e of s.enemies) {
      const X = ox + e.x, Y = oy + e.y;
      const flash = e.hitT > 0;
      const a = Math.atan2(s.p.y - e.y, s.p.x - e.x);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(X, Y + e.r * 0.7, e.r * 1.1, e.r * 0.4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(X, Y);
      if (e.type === 'drone') {
        // hovering drone: rotors + eye
        const bob = Math.sin(CLOCK * 6 + e.x) * 2;
        ctx.translate(0, bob);
        const dg = ctx.createRadialGradient(-2, -2, 1, 0, 0, e.r * 1.1);
        dg.addColorStop(0, flash ? '#fff' : '#ff8a80'); dg.addColorStop(1, flash ? '#fff' : '#7a1f16');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3d1512'; ctx.lineWidth = 2; ctx.stroke();
        // rotors
        ctx.strokeStyle = 'rgba(200,220,255,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-e.r * 0.8, -e.r * 0.9); ctx.lineTo(e.r * 0.8, -e.r * 0.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-e.r * 0.8, e.r * 0.9); ctx.lineTo(e.r * 0.8, e.r * 0.9); ctx.stroke();
        // eye toward player
        FX.glow(ctx, Math.cos(a) * e.r * 0.5, Math.sin(a) * e.r * 0.5, 10, '#ffeb3b', 0.8);
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(Math.cos(a) * e.r * 0.5, Math.sin(a) * e.r * 0.5, 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(Math.cos(a) * e.r * 0.5, Math.sin(a) * e.r * 0.5, 1.8, 0, 7); ctx.fill();
      } else if (e.type === 'brute' || e.melee) {
        // brute: bulky mech with fists
        const step = Math.sin(CLOCK * 8 + e.x) * 3;
        ctx.fillStyle = flash ? '#fff' : '#4a3524';
        // legs
        ctx.fillRect(-e.r * 0.5, e.r * 0.1 + step * 0.3, e.r * 0.35, e.r * 0.7);
        ctx.fillRect(e.r * 0.15, e.r * 0.1 - step * 0.3, e.r * 0.35, e.r * 0.7);
        // torso
        ctx.fillRect(-e.r * 0.6, -e.r * 0.5, e.r * 1.2, e.r * 0.7);
        ctx.fillStyle = flash ? '#fff' : '#6b4a2e';
        ctx.fillRect(-e.r * 0.6, -e.r * 0.5, e.r * 1.2, e.r * 0.25);
        // chest core
        FX.glow(ctx, 0, -e.r * 0.2, 12, '#ff7043', 0.7);
        ctx.fillStyle = '#ff7043';
        ctx.beginPath(); ctx.arc(0, -e.r * 0.2, 5, 0, 7); ctx.fill();
        // head
        ctx.fillStyle = flash ? '#fff' : '#8d6e63';
        ctx.beginPath(); ctx.arc(0, -e.r * 0.65, e.r * 0.38, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3d1512'; ctx.lineWidth = 2; ctx.stroke();
        // visor eye
        ctx.fillStyle = '#ff5252';
        ctx.fillRect(-e.r * 0.2, -e.r * 0.72, e.r * 0.4, 4);
        // fists toward player
        ctx.fillStyle = flash ? '#fff' : '#6b4a2e';
        for (const s of [-1, 1]) {
          const fa = a + s * 0.5;
          ctx.save(); ctx.translate(Math.cos(fa) * e.r * 0.8, Math.sin(fa) * e.r * 0.8); ctx.rotate(fa);
          ctx.beginPath(); ctx.arc(e.r * 0.4, 0, e.r * 0.32, 0, 7); ctx.fill();
          ctx.restore();
        }
      } else {
        // warlord boss: armored skull-mech
        const pulse = 1 + Math.sin(CLOCK * 3) * 0.05;
        ctx.scale(pulse, pulse);
        // cape
        ctx.fillStyle = '#3a0d0d';
        ctx.beginPath(); ctx.moveTo(-e.r, -e.r * 0.6);
        ctx.quadraticCurveTo(-e.r * 1.4, e.r * 0.8, -e.r * 0.3, e.r);
        ctx.lineTo(e.r * 0.3, e.r); ctx.quadraticCurveTo(e.r * 1.4, e.r * 0.8, e.r, -e.r * 0.6);
        ctx.closePath(); ctx.fill();
        // body armor
        const bg = ctx.createRadialGradient(-e.r * 0.3, -e.r * 0.3, e.r * 0.3, 0, 0, e.r * 1.1);
        bg.addColorStop(0, flash ? '#fff' : '#e57373'); bg.addColorStop(1, '#5d1414');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3a0d0d'; ctx.lineWidth = 3; ctx.stroke();
        // horns
        ctx.fillStyle = '#ffccbc';
        ctx.beginPath(); ctx.moveTo(-e.r * 0.8, -e.r * 0.5); ctx.lineTo(-e.r * 1.3, -e.r * 1.2); ctx.lineTo(-e.r * 0.4, -e.r * 0.8); ctx.fill();
        ctx.beginPath(); ctx.moveTo(e.r * 0.8, -e.r * 0.5); ctx.lineTo(e.r * 1.3, -e.r * 1.2); ctx.lineTo(e.r * 0.4, -e.r * 0.8); ctx.fill();
        // eyes
        FX.glow(ctx, -e.r * 0.35, -e.r * 0.2, 12, '#ffeb3b', 0.9);
        FX.glow(ctx, e.r * 0.35, -e.r * 0.2, 12, '#ffeb3b', 0.9);
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(-e.r * 0.35, -e.r * 0.2, 5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(e.r * 0.35, -e.r * 0.2, 5, 0, 7); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(-e.r * 0.35 + Math.cos(a) * 2, -e.r * 0.2 + Math.sin(a) * 2, 2, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(e.r * 0.35 + Math.cos(a) * 2, -e.r * 0.2 + Math.sin(a) * 2, 2, 0, 7); ctx.fill();
        // jaw
        ctx.strokeStyle = '#3a0d0d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, e.r * 0.35, e.r * 0.4, 0.2, Math.PI - 0.2); ctx.stroke();
      }
      ctx.restore();
      // hp bar
      if (e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(X - e.r, Y - e.r - 10, e.r * 2, 4);
        ctx.fillStyle = e.boss ? '#ffd54f' : '#ef5350';
        ctx.fillRect(X - e.r, Y - e.r - 10, e.r * 2 * Math.max(0, e.hp / e.maxHp), 4);
      }
      if (e.boss) {
        ctx.fillStyle = '#ff5252'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
        ctx.fillText('WARLORD', X, Y - e.r - 16); ctx.textAlign = 'left';
      }
    }

    // ---- projectiles ----
    for (const b of s.projs) {
      const X = ox + b.x, Y = oy + b.y;
      if (b.enemy) {
        FX.glow(ctx, X, Y, b.r * 3, '#ff5252', 0.7);
        ctx.fillStyle = '#ff1744';
        ctx.beginPath(); ctx.arc(X, Y, b.r, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffcdd2';
        ctx.beginPath(); ctx.arc(X, Y, b.r * 0.5, 0, 7); ctx.fill();
      } else {
        FX.glow(ctx, X, Y, b.r * 3, b.color, 0.8);
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(X, Y, b.r, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(X, Y, b.r * 0.4, 0, 7); ctx.fill();
        // tracer
        const sp = Math.hypot(b.vx, b.vy) || 1;
        ctx.strokeStyle = b.color; ctx.globalAlpha = 0.4; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X - b.vx / sp * 14, Y - b.vy / sp * 14); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // ---- player ----
    const p = s.p;
    if (p && p.alive) {
      const X = ox + p.x, Y = oy + p.y;
      const blink = p.hurtT > 0 && ((p.hurtT * 12) | 0) % 2 === 0;
      ctx.globalAlpha = blink ? 0.4 : 1;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(X, Y + DATA.player.radius * 0.8, DATA.player.radius, DATA.player.radius * 0.4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(X, Y);
      const fa = Math.atan2(p.face.y, p.face.x);
      // legs (walk cycle hint)
      const wk = p.moving ? Math.sin(CLOCK * 12) * 3 : 0;
      ctx.fillStyle = '#26313f';
      ctx.fillRect(-6 + wk, 6, 5, 6); ctx.fillRect(1 - wk, 6, 5, 6);
      // torso armor
      const tg = ctx.createRadialGradient(-2, -3, 1, 0, 0, DATA.player.radius);
      tg.addColorStop(0, '#64b5f6'); tg.addColorStop(1, '#1565c0');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(0, 0, DATA.player.radius, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0d47a1'; ctx.lineWidth = 2; ctx.stroke();
      // chest light
      FX.glow(ctx, -3, -2, 8, '#69f0ae', 0.7);
      ctx.fillStyle = '#69f0ae';
      ctx.beginPath(); ctx.arc(-3, -2, 2.5, 0, 7); ctx.fill();
      // helmet visor toward face
      ctx.save(); ctx.rotate(fa);
      ctx.fillStyle = '#0d1b2a';
      ctx.beginPath(); ctx.arc(0, 0, DATA.player.radius * 0.55, -0.6, 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7e57c2';
      ctx.beginPath(); ctx.arc(0, 0, DATA.player.radius * 0.45, -0.45, 0.45); ctx.closePath(); ctx.fill();
      ctx.restore();
      // gun toward face
      ctx.save(); ctx.rotate(fa);
      ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(20, 0); ctx.stroke();
      ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(12, 5); ctx.stroke();
      ctx.restore();
      // muzzle glow while firing handled by projectile glow
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // ---- particles ----
    for (const pt of s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      FX.glow(ctx, ox + pt.x, oy + pt.y, pt.r * 2.5, pt.color, 0.5);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(ox + pt.x, oy + pt.y, pt.r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // ---- HUD ----
    FX.panel(ctx, 8, 6, VW - 16, 56, { radius: 10, fill: 'rgba(5,7,13,0.92)', border: 'rgba(126,87,194,0.45)' });
    FX.text(ctx, DATA.missions[s.mission].name, 16, 24, 14, '#b39ddb', { align: 'left', bold: true });
    FX.text(ctx, `SCORE ${s.score}  KILLS ${s.kills}`, VW - 14, 24, 14, '#ffd54f', { align: 'right', bold: true });
    // hp + armor bars
    FX.bar(ctx, 16, 34, 170, 12, Math.max(0, p.hp / p.maxHp), { fg: p.hp / p.maxHp > 0.35 ? '#7ee08a' : '#ef5350', bg: 'rgba(80,30,30,0.6)' });
    FX.text(ctx, `HP ${Math.ceil(p.hp)}`, 192, 43, 10, '#fff', { align: 'left' });
    FX.bar(ctx, 16, 48, 170, 9, Math.max(0, p.armor / 100), { fg: '#90caf9', bg: 'rgba(20,40,80,0.6)' });
    // weapon + ammo
    const w = DATA.weapons[p.weapon];
    FX.text(ctx, `${w.name} [${p.ammo[w.ammo]}]`, 240, 44, 13, '#fff', { align: 'left', bold: true });
    // weapon pips
    let px = 430;
    for (const wk of DATA.weaponOrder) {
      if (!p.inv.includes(wk)) continue;
      const wc = DATA.weapons[wk].color;
      FX.glow(ctx, px, 40, 9, wc, wk === p.weapon ? 0.8 : 0.2);
      ctx.fillStyle = wk === p.weapon ? wc : '#3a4456';
      ctx.beginPath(); ctx.arc(px, 40, 6, 0, 7); ctx.fill();
      if (wk === p.weapon) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
      px += 20;
    }
    FX.text(ctx, 'Q/E switch · WASD move · J/Z fire', VW - 14, 46, 11, '#7a8aa0', { align: 'right' });
    if (s.msgT > 0) {
      FX.panel(ctx, VW / 2 - 170, VH - 44, 340, 30, { radius: 9, fill: 'rgba(5,7,13,0.9)', border: '#ffd54f' });
      FX.text(ctx, s.msg, VW / 2, VH - 30, 15, '#ffd54f', { bold: true });
    }
    FX.vignette(ctx, VW, VH, 0.35);
  }

  function drawTitle(ctx, s) {
    // deep space + station silhouette
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#0a1024'); g.addColorStop(0.6, '#070b16'); g.addColorStop(1, '#04060c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // stars
    for (let i = 0; i < 100; i++) {
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(CLOCK * 1.2 + i * 0.7));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = i % 7 === 0 ? '#b39ddb' : '#c8d4e8';
      ctx.fillRect((i * 149) % VW, (i * 71) % VH, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    // planet
    const pg = ctx.createRadialGradient(VW * 0.78, VH * 0.25, 10, VW * 0.78, VH * 0.25, 90);
    pg.addColorStop(0, '#5c6bc0'); pg.addColorStop(0.7, '#3949ab'); pg.addColorStop(1, 'rgba(57,73,171,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(VW * 0.78, VH * 0.25, 90, 0, 7); ctx.fill();
    // station ring
    ctx.strokeStyle = 'rgba(126,160,200,0.25)'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.ellipse(VW * 0.2, VH * 0.8, 160, 40, -0.3, 0, 7); ctx.stroke();
    // trooper silhouette
    ctx.save(); ctx.translate(VW / 2, VH / 2 + 60); ctx.rotate(-0.5);
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#64b5f6'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(70, -30); ctx.stroke();
    ctx.restore();
    FX.glow(ctx, VW / 2 + 60, VH / 2 + 20, 24, '#7e57c2', 0.5);
    FX.text(ctx, 'DERELICT DECK GUNNER', VW / 2, VH / 2 - 80, 46, '#b39ddb', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
    FX.text(ctx, '— three sectors. scarce ammo. —', VW / 2, VH / 2 - 46, 19, '#4fc3f7', { bold: true });
    FX.text(ctx, 'Count every round', VW / 2, VH / 2 - 14, 15, '#9aa8c0');
    FX.text(ctx, 'WASD move · J/Z fire · Q/E switch weapon', VW / 2, VH / 2 + 18, 14, '#c8d4e8');
    FX.text(ctx, '5 weapon types: Pulse, Scatter, Seeker, Mine, Arc Whip', VW / 2, VH / 2 + 42, 13, '#7a8aa0');
    FX.text(ctx, '— PRESS ENTER —', VW / 2, VH / 2 + 92, 17, '#ffd54f', { bold: true });
    FX.vignette(ctx, VW, VH, 0.5);
  }

  function drawEnd(ctx, s) {
    const win = s.phase === 'win', clear = s.phase === 'missionclear';
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, VH);
    FX.panel(ctx, VW / 2 - 280, VH / 2 - 100, 560, 200, { radius: 18, fill: 'rgba(8,10,16,0.95)', border: win || clear ? '#ffd54f' : '#ef5350' });
    FX.text(ctx, win ? 'GALACTIC VICTORY' : clear ? 'SECTOR CLEAR' : 'SIGNAL LOST', VW / 2, VH / 2 - 56, 38, win || clear ? '#ffd54f' : '#ef5350', { bold: true });
    FX.text(ctx, `SCORE ${s.score} — KILLS ${s.kills}`, VW / 2, VH / 2 - 6, 19, '#eef2fa');
    FX.text(ctx, clear ? 'Next sector inbound…' : win ? 'The derelict is quiet.' : 'The deck goes dark.', VW / 2, VH / 2 + 28, 13, '#9aa8c0');
    FX.text(ctx, 'ENTER — title', VW / 2, VH / 2 + 66, 15, '#ffd54f', { bold: true });
    FX.vignette(ctx, VW, VH, 0.5);
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
