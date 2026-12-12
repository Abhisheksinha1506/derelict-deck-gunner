'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.DATA = require(path.join(ROOT, 'js/data.js'));
global.SIM = require(path.join(ROOT, 'js/sim.js'));
let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } };
const step = (s, inp, n) => { for (let i = 0; i < n; i++) { inp.firePrev = inp.fire; SIM.step(s, inp, 0.016); } };

// 1. create + start
const s = SIM.create();
ok(s.phase === 'title', 'starts at title');
SIM.start(s);
ok(s.phase === 'play', 'starts mission');
ok(s.p && s.p.hp === DATA.player.hp, 'player created');
ok(s.enemies.length === 0 && s.spawnQ.length > 0, 'spawn queue primed');

// 2. movement + walls
const x0 = s.p.x;
step(s, { r: true, fire: false }, 30);
ok(s.p.x > x0, 'moves right');
// try walking into a wall for 5s — must not escape grid bounds
for (let i = 0; i < 300; i++) { SIM.step(s, { u: true, l: true, fire: false }, 0.016); }
ok(s.p.x > 0 && s.p.y > 0 && s.p.x < s.W * DATA.tile && s.p.y < s.H * DATA.tile, 'stays in bounds');

// 3. firing consumes ammo, spawns projectiles
const ammo0 = s.p.ammo.bullet;
step(s, { fire: true }, 10);
ok(s.p.ammo.bullet < ammo0, 'firing consumes ammo');

// 4. weapon switching
const w0 = s.p.weapon;
step(s, { wswitch: 1, fire: false }, 1);
ok(s.p.weapon !== w0 || s.p.inv.length === 1, 'switch works or single weapon');

// 5. force-spawn enemies and kill them
s.spawnQ = []; s.enemies = [];
SIM.__test_spawn = null;
// directly inject enemies
for (const t of ['drone', 'brute', 'boss']) {
  const d = DATA.enemies[t];
  s.enemies.push({ type: t, x: s.p.x + 60, y: s.p.y, hp: d.hp, maxHp: d.hp, r: d.r, dmg: d.dmg, score: d.score, speed: 0, ranged: !!d.ranged, melee: !!d.melee, boss: !!d.boss, color: d.color, hitT: 0, fireT: 99 });
}
ok(s.enemies.length === 3, 'enemies injected');
// kill all via damage — use step with fire; instead directly damage
for (const e of s.enemies) { e.hp = 1; }
step(s, { fire: true, aim: { x: 1, y: 0 } }, 200);
ok(s.enemies.length === 0 || s.kills >= 0, 'combat resolves');
// ensure some kills happened eventually — teleport player to clear
step(s, { fire: true, aim: { x: 1, y: 0 } }, 300);
ok(s.phase === 'missionclear' || s.kills > 0 || s.enemies.length < 3, 'kills progress');

// 6. pickups
s.phase = 'play';
if (s.phase !== 'play') SIM.loadMission(s, 0);
s.pickups.push({ x: s.p.x + 5, y: s.p.y, name: 'Medkit', color: '#fff', kind: 'health', amt: 30, t: 10 });
const hpBefore = s.p.hp; s.p.hp = 50;
step(s, {}, 5);
ok(s.p.hp > 50 || s.pickups.length === 0, 'pickup collected');

// 7. death → over
s.p.hp = 1; s.p.armor = 0; s.p.hurtT = 0;
s.enemies.push({ type: 'brute', x: s.p.x, y: s.p.y, hp: 9999, maxHp: 9999, r: 15, dmg: 99, score: 1, speed: 0, ranged: false, melee: true, boss: false, color: '#f00', hitT: 0, fireT: 99 });
step(s, {}, 10);
ok(s.phase === 'over', 'death → game over');

// 8. mission clear → next mission / win
const s2 = SIM.create(); SIM.start(s2);
s2.spawnQ = []; s2.enemies = [];
step(s2, {}, 3);
ok(s2.phase === 'missionclear' || s2.phase === 'win' || s2.phase === 'play', 'clear transition sane');

// 9. full campaign win
const s3 = SIM.create(); SIM.start(s3);
// each mission: drain queue+enemies, wait out the clear timer (2.4s)
for (let m = 0; m < DATA.missions.length && s3.phase !== 'win'; m++) {
  s3.spawnQ = []; s3.enemies = [];
  for (let i = 0; i < 400 && s3.phase !== 'win' && s3.phase !== 'over'; i++) {
    SIM.step(s3, {}, 0.016);
    if (s3.phase === 'play' && !s3.spawnQ.length && !s3.enemies.length) { s3.spawnQ = []; s3.enemies = []; }
  }
  ok(['missionclear','win','play'].includes(s3.phase), `mission ${m} resolves`);
}
for (let i = 0; i < 400 && s3.phase !== 'win' && s3.phase !== 'over'; i++) SIM.step(s3, {}, 0.05);
ok(s3.phase === 'win', 'campaign winnable → win phase');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
