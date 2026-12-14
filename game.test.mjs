import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { expedition, updateGame } = vm.runInNewContext(
  source('src/math.js') + '\n' + source('src/game.js') + '\n({expedition,updateGame})',
);
const noInput = { x: 0, y: 0 };
function run(g, seconds = 1, input = () => noInput) {
  const events = [];
  const log = (kind, data) => events.push({ kind, data });
  for (let i = 0; i < seconds * 120 && !g.ended; i++) updateGame(g, input(g), 1 / 120, log);
  return events;
}
test('an undefended fleet loses boats and submarines', () => {
  const g = expedition(13);
  g.aspect = 16 / 9;
  run(g, 55);
  assert.equal(g.ended, 'lost');
  assert(g.ships.every((s) => s.hp === 0));
});
test('aimed fire, score, song damage and recharge', () => {
  const g = expedition(13);
  g.aspect = 1.8;
  run(g, 1.52);
  run(g, 0.36, () => ({ ...noInput, fire: true, aim: g.enemies[0] }));
  assert.equal(g.kills, 1);
  assert.equal(g.score, 100);
  run(g, 1.35);
  const events = run(g, 1, () => ({ ...noInput, song: true }));
  assert.equal(events.filter((e) => e.kind === 'song').length, 1);
  assert(g.kills >= 2);
  assert(g.whale.charge > 8);
});
test('a song cancels a charged boss attack and clears hostile orbs', () => {
  const g = expedition();
  g.wave = 3;
  g.waveTime = 1.2;
  g.spawnIn = 30;
  run(g, 5.85);
  assert(g.boss.beam);
  assert(g.orbs.length);
  run(g, 0.02, () => ({ ...noInput, song: true }));
  assert.equal(g.boss.beam, null);
  assert.equal(g.orbs.length, 0);
  assert.equal(g.boss.hp, g.boss.maxHp - 12);
});
for (const aspect of [16 / 9, 1, 390 / 844])
  test('all four stages can be won at aspect ' + aspect.toFixed(2), () => {
    const g = expedition(13);
    g.aspect = aspect;
    const events = run(g, 145, (state) => ({
      x: 0,
      y: Math.sign(Math.sin(1.7 * state.elapsed)),
      auto: true,
      song: !!state.boss || state.enemies.length >= 3,
    }));
    assert.equal(events.filter((e) => e.kind === 'wave').length, 3);
    assert(g.ships.some((s) => s.hp > 0));
    assert.equal(g.boss.hp, 0);
    assert.equal(g.ended, 'won');
    assert(g.score > 10000);
  });
test('the standalone file embeds the recording and uses no external script', () => {
  const html = source('index.html');
  assert(html.includes(readFileSync(new URL('src/humpback.mp3', import.meta.url)).toString('base64')));
  assert(!/<script[^>]+src=/i.test(html));
});
