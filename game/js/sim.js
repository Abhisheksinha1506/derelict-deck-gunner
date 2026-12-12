'use strict';
// Top-down corridor shooter rebuilt from recovered design notes semantics:
// 5 weapon types, ammo types, bonus pickups, enemy AI, sector missions.
const SIM = (() => {
  const T = DATA.tile;
  function create() {
    return { phase: 'title', mission: 0, score: 0, time: 0, kills: 0,
      p: null, enemies: [], projs: [], mines: [], pickups: [], parts: [],
      spawnQ: [], spawnT: 0, msg: '', msgT: 0, shake: 0, overT: 0, W: 0, H: 0, grid: null };
  }
  function toast(s, m) { s.msg = m; s.msgT = 1.6; }
  function loadMission(s, mi) {
    const m = DATA.missions[mi];
    const rows = m.map;
    s.W = rows[0].length; s.H = rows.length;
    s.grid = rows.map(r => r.split(''));
    // normalize widths
    for (const r of s.grid) while (r.length < s.W) r.push('#');
    let spawn = null;
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const c = s.grid[y][x];
      if (c === 'P') { spawn = { x: (x + 0.5) * T, y: (y + 0.5) * T }; s.grid[y][x] = '.'; }
      else if (c !== '#') s.grid[y][x] = '.';
    }
    if (!spawn) spawn = { x: T * 1.5, y: T * 1.5 };
    const w0 = DATA.weaponOrder[0];
    s.p = { x: spawn.x, y: spawn.y, hp: DATA.player.hp, maxHp: DATA.player.hp,
      armor: 0, alive: true, weapon: w0, fireCd: 0, inv: ['bullet'],
      ammo: { bullet: DATA.ammoStart.bullet, shell: DATA.ammoStart.shell,
        missile: DATA.ammoStart.missile, mine: DATA.ammoStart.mine, energy: DATA.ammoStart.energy },
      hurtT: 0, moving: false, face: { x: 1, y: 0 } };
    s.enemies = []; s.projs = []; s.mines = []; s.pickups = []; s.parts = [];
    s.spawnQ = [];
    for (const [t, n] of m.spawns) for (let i = 0; i < n; i++) s.spawnQ.push(t);
    for (let i = s.spawnQ.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [s.spawnQ[i], s.spawnQ[j]] = [s.spawnQ[j], s.spawnQ[i]]; }
    s.spawnT = 1.0; s.phase = 'play';
    toast(s, m.name);
  }
  function start(s) { s.mission = 0; s.score = 0; s.kills = 0; loadMission(s, 0); }
  function tileAt(s, x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= s.W || ty >= s.H) return '#';
    return s.grid[ty][tx];
  }
  function walkable(s, x, y) { return tileAt(s, x, y) !== '#'; }
  function moveEnt(s, e, dx, dy) {
    const r = e.r || DATA.player.radius;
    if (walkable(s, e.x + dx + Math.sign(dx || 1) * r, e.y - r * 0.6) && walkable(s, e.x + dx + Math.sign(dx || 1) * r, e.y + r * 0.6)) e.x += dx;
    if (walkable(s, e.x - r * 0.6, e.y + dy + Math.sign(dy || 1) * r) && walkable(s, e.x + r * 0.6, e.y + dy + Math.sign(dy || 1) * r)) e.y += dy;
  }
  function spawnEnemy(s, type) {
    const d = DATA.enemies[type];
    // spawn at random floor tile away from player
    for (let tries = 0; tries < 50; tries++) {
      const tx = 1 + (Math.random() * (s.W - 2)) | 0, ty = 1 + (Math.random() * (s.H - 2)) | 0;
      if (s.grid[ty][tx] !== '.') continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
      if (Math.hypot(x - s.p.x, y - s.p.y) < 200) continue;
      s.enemies.push({ type, x, y, hp: d.hp, maxHp: d.hp, r: d.r, dmg: d.dmg, score: d.score,
        speed: d.speed * (0.85 + Math.random() * 0.3), ranged: !!d.ranged, melee: !!d.melee, boss: !!d.boss,
        color: d.color, hitT: 0, fireT: 1 + Math.random() * 2, repath: Math.random() });
      return;
    }
  }
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.parts.push({ x, y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, t: 0.4, color, r: 2 + Math.random() * 3 });
  }
  function hurtP(s, dmg) {
    const p = s.p;
    if (!p.alive || p.hurtT > 0) return;
    let rem = dmg;
    if (p.armor > 0) { const ab = Math.min(p.armor, rem); p.armor -= ab; rem -= ab; }
    p.hp -= rem; p.hurtT = 0.8; s.shake = 0.3; burst(s, p.x, p.y, '#ef5350', 8);
    if (p.hp <= 0) { p.hp = 0; p.alive = false; s.phase = 'over'; s.overT = 0; toast(s, 'SIGNAL LOST'); }
  }
  function dropPickup(s, x, y) {
    const keys = Object.keys(DATA.pickups);
    const k = keys[(Math.random() * keys.length) | 0];
    s.pickups.push({ x, y, ...DATA.pickups[k], t: 14 });
  }
  function givePickup(s, pk) {
    const p = s.p;
    if (pk.kind === 'health') { p.hp = Math.min(p.maxHp, p.hp + pk.amt); toast(s, `+${pk.amt} HP`); }
    else if (pk.kind === 'armor') { p.armor = Math.min(100, p.armor + pk.amt); toast(s, `+${pk.amt} ARMOR`); }
    else if (pk.kind === 'ammo') { p.ammo[pk.w] = Math.min(DATA.ammoMax[pk.w], p.ammo[pk.w] + pk.amt); toast(s, `+${pk.amt} ${pk.w.toUpperCase()}`); }
    else if (pk.kind === 'weapon') {
      // grant a random unowned weapon
      const unowned = DATA.weaponOrder.filter(w => !p.inv.includes(w));
      if (unowned.length) { const w = unowned[(Math.random() * unowned.length) | 0]; p.inv.push(w); p.weapon = w; toast(s, `GOT ${DATA.weapons[w].name}!`); }
      else { p.ammo.bullet += 50; toast(s, '+50 BULLETS'); }
    }
  }
  function fireWeapon(s, wKey) {
    const p = s.p, w = DATA.weapons[wKey];
    if (p.ammo[w.ammo] <= 0) { toast(s, 'NO AMMO'); return; }
    if (w.place) {
      p.ammo[w.ammo]--;
      s.mines.push({ x: p.x, y: p.y, dmg: w.dmg, arm: 0.6, owner: 'p', color: w.color });
      return;
    }
    p.ammo[w.ammo]--;
    const base = Math.atan2(p.face.y, p.face.x);
    if (w.pellets) {
      for (let i = 0; i < w.pellets; i++) {
        const a = base + (Math.random() - 0.5) * w.spread * 2;
        s.projs.push({ x: p.x, y: p.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, dmg: w.dmg, color: w.color, r: 4, life: 1.2, pierce: 0 });
      }
    } else {
      s.projs.push({ x: p.x, y: p.y, vx: Math.cos(base) * 520, vy: Math.sin(base) * 520, dmg: w.dmg,
        color: w.color, r: w.homing ? 6 : 5, life: 1.6, pierce: w.pierce ? 99 : 0, homing: w.homing });
    }
    burst(s, p.x + p.face.x * 16, p.y + p.face.y * 16, w.color, 3);
  }
  function switchWeapon(s, dir) {
    const inv = s.p.inv;
    const i = DATA.weaponOrder.indexOf(s.p.weapon);
    const owned = DATA.weaponOrder.filter(w => inv.includes(w));
    if (!owned.length) return;
    const cur = owned.indexOf(s.p.weapon);
    const nxt = owned[(cur + dir + owned.length) % owned.length];
    s.p.weapon = nxt;
    toast(s, DATA.weapons[nxt].name);
  }
  function step(s, inp, dt) {
    s.time += dt;
    if (s.msgT > 0) s.msgT -= dt;
    if (s.shake > 0) s.shake -= dt;
    for (const pt of s.parts) pt.t -= dt;
    for (let i = s.parts.length - 1; i >= 0; i--) { const pt = s.parts[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.t <= 0) s.parts.splice(i, 1); }
    if (s.phase === 'over') { s.overT += dt; return; }
    if (s.phase === 'missionclear') { s.overT += dt; if (s.overT > 2.4) { if (s.mission + 1 >= DATA.missions.length) { s.phase = 'win'; s.overT = 0; } else { s.mission += 1; loadMission(s, s.mission); } } return; }
    if (s.phase !== 'play') return;
    const p = s.p;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    // face direction from aim (last nonzero move dir or explicit aim)
    const mx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), my = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    if (mx || my) { const l = Math.hypot(mx, my); p.face = { x: mx / l, y: my / l }; }
    if (inp.aim) p.face = inp.aim;
    p.moving = !!(mx || my);
    moveEnt(s, p, mx * DATA.player.speed * dt, my * DATA.player.speed * dt);
    // weapon switch
    if (inp.wswitch === 1) switchWeapon(s, 1);
    if (inp.wswitch === -1) switchWeapon(s, -1);
    // fire
    const w = DATA.weapons[p.weapon];
    const wantFire = w.auto ? inp.fire : (inp.fire && !inp.firePrev);
    if (wantFire && p.fireCd <= 0) { p.fireCd = w.cd; fireWeapon(s, p.weapon); }
    // spawn queue
    if (s.spawnQ.length) { s.spawnT -= dt; if (s.spawnT <= 0) { s.spawnT = 0.9; spawnEnemy(s, s.spawnQ.shift()); } }
    // projectiles
    for (let i = s.projs.length - 1; i >= 0; i--) {
      const b = s.projs[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.homing) {
        let best = null, bd = 1e9;
        for (const e of s.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } }
        if (best) { const sp = 520; const cur = Math.atan2(b.vy, b.vx), want = Math.atan2(best.y - b.y, best.x - b.x);
          let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = cur + Math.max(-6 * dt, Math.min(6 * dt, da));
          b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; }
      }
      let dead = b.life <= 0 || !walkable(s, b.x, b.y) || tileAt(s, b.x, b.y) === '#';
      if (tileAt(s, b.x, b.y) === '#') { burst(s, b.x, b.y, b.color, 3); dead = true; }
      if (!dead) for (const e of s.enemies) {
        if (e.dead) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
          e.hp -= b.dmg; e.hitT = 0.12; dead = true;
          burst(s, b.x, b.y, b.color, 5);
          if (e.hp <= 0) killEnemy(s, e);
          if (!b.pierce || b.pierce <= 0) break;
          if (b.pierce > 0 && b.pierce < 90) b.pierce--;
        }
      }
      if (dead) s.projs.splice(i, 1);
    }
    // mines
    for (let i = s.mines.length - 1; i >= 0; i--) {
      const mn = s.mines[i]; mn.arm -= dt;
      if (mn.arm > 0) continue;
      let boom = false;
      for (const e of s.enemies) if (!e.dead && Math.hypot(e.x - mn.x, e.y - mn.y) < e.r + 14) { damageEnemy(s, e, mn.dmg); boom = true; }
      if (p.alive && Math.hypot(p.x - mn.x, p.y - mn.y) < DATA.player.radius + 14 && mn.owner === 'e') hurtP(s, mn.dmg);
      if (boom) { burst(s, mn.x, mn.y, mn.color, 18); s.shake = 0.3; s.mines.splice(i, 1); }
      else if (mn.arm < -8) s.mines.splice(i, 1);
      mn.arm -= 0; // arm counts down only
    }
    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      if (e.hitT > 0) e.hitT -= dt;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.ranged && d < 320 && d > 90) {
        e.fireT -= dt;
        if (e.fireT <= 0) { e.fireT = e.boss ? 1.4 : 2.2;
          const a = Math.atan2(dy, dx);
          s.projs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, dmg: e.dmg, color: '#ff5252', r: 5, life: 2.5, enemy: true }); }
        // strafe slowly
        moveEnt(s, e, -dy / d * e.speed * 0.4 * dt, dx / d * e.speed * 0.4 * dt);
      } else {
        moveEnt(s, e, dx / d * e.speed * dt, dy / d * e.speed * dt);
      }
      // separation
      for (const o of s.enemies) { if (o === e || o.dead) continue;
        const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy), min = e.r + o.r;
        if (od > 0.01 && od < min) { e.x += ox / od * (min - od) * 0.3; e.y += oy / od * (min - od) * 0.3; } }
      // contact
      if (p.alive && d < e.r + DATA.player.radius - 2 && p.hurtT <= 0) hurtP(s, e.dmg);
    }
    s.enemies = s.enemies.filter(e => !e.dead);
    // enemy projectiles hit player
    for (let i = s.projs.length - 1; i >= 0; i--) {
      const b = s.projs[i];
      if (b.enemy && p.alive && Math.hypot(b.x - p.x, b.y - p.y) < DATA.player.radius + b.r) { hurtP(s, b.dmg); s.projs.splice(i, 1); }
    }
    // pickups
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const pk = s.pickups[i]; pk.t -= dt;
      if (Math.hypot(pk.x - p.x, pk.y - p.y) < DATA.player.radius + 12) { givePickup(s, pk); s.pickups.splice(i, 1); }
      else if (pk.t <= 0) s.pickups.splice(i, 1);
    }
    // mission complete?
    if (!s.spawnQ.length && !s.enemies.length) {
      s.score += 500 * (s.mission + 1);
      if (s.mission + 1 >= DATA.missions.length) { s.phase = 'win'; s.overT = 0; }
      else { s.phase = 'missionclear'; s.overT = 0; toast(s, 'SECTOR CLEAR!'); }
    }
  }
  function damageEnemy(s, e, dmg) {
    if (e.dead) return;
    e.hp -= dmg; e.hitT = 0.12;
    if (e.hp <= 0) killEnemy(s, e);
  }
  function killEnemy(s, e) {
    e.dead = true; s.kills++; s.score += e.score;
    burst(s, e.x, e.y, e.color, e.boss ? 30 : 14);
    if (Math.random() < (e.boss ? 1 : 0.25)) dropPickup(s, e.x, e.y);
  }
  return { create, start, step, switchWeapon, loadMission, walkable, tileAt };
})();
if (typeof module !== 'undefined') module.exports = SIM;
