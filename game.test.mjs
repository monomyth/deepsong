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
for (const aspect of [16 / 9, 390 / 844]) {
  test('steer up, down and back after hitting the right edge at aspect ' + aspect.toFixed(2), () => {
    const g = expedition();
    g.aspect = aspect;
    g.spawnIn = 20;
    const whale = g.whale;
    run(g, 3, () => ({ x: 1, y: 0 }));
    const edge = whale.x;
    assert(edge > 0.79 && edge < 1);
    assert.equal(whale.vx, 0);
    const drag = (x, y) => run(g, 0.5, () => ({ ...noInput, destination: { x, y } }));
    drag(edge, 0.34);
    assert.equal(whale.y, 0.34);
    drag(edge, 0.71);
    assert.equal(whale.y, 0.71);
    assert.equal(whale.x, edge);
    const events = drag(0.49, 0.53);
    assert.equal(whale.x, 0.49);
    assert(!events.some(({ kind }) => kind === 'laser'));
    const firing = run(g, 0.45, () => ({
      ...noInput,
      destination: { x: 0.35, y: 0.41 },
      aim: { x: 0.8, y: 0.7 },
      fire: true,
    }));
    assert.equal(whale.x, 0.35);
    assert.equal(whale.y, 0.41);
    assert(firing.some(({ kind }) => kind === 'laser'));
  });
}
test('opening src/page.html leads to the playable game locally and on GitHub Pages', () => {
  const launcher = source('src/page.html');
  const redirect = launcher.match(/http-equiv="refresh" content="0; url=([^"]+)"/);
  assert(redirect);
  assert(launcher.includes(`href="${redirect[1]}"`));
  for (const root of [new URL('.', import.meta.url), new URL('https://monomyth.github.io/deepsong/')]) {
    assert.equal(new URL(redirect[1], new URL('src/page.html', root)).href, new URL('index.html', root).href);
  }
});
test('the standalone file embeds the recording and uses no external script', () => {
  const html = source('index.html');
  assert(html.includes(readFileSync(new URL('src/humpback.mp3', import.meta.url)).toString('base64')));
  assert(!/<script[^>]+src=/i.test(html));
});
test('link previews have a public image and text before the embedded game assets', () => {
  const head = source('index.html').split('<style>')[0];
  const meta = Object.fromEntries(
    [...head.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g)].map(([, key, value]) => [key, value]),
  );
  assert.equal(meta['og:type'], 'website');
  assert.equal(meta['og:url'], 'https://monomyth.github.io/deepsong/');
  assert.equal(meta['twitter:card'], 'summary_large_image');
  for (const field of ['title', 'description', 'image', 'image:alt']) {
    assert(meta['og:' + field]);
    assert.equal(meta['twitter:' + field], meta['og:' + field]);
  }
  assert.equal(meta['og:description'], meta.description);
  assert.equal(meta['og:image'], meta['og:url'] + 'deepsong-social.jpg');
  const jpg = readFileSync(new URL('deepsong-social.jpg', import.meta.url));
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  assert(jpg.length < 1_000_000);
  assert.equal(meta['og:image:type'], 'image/jpeg');
  const frame = jpg.indexOf(Buffer.from([0xff, 0xc0]));
  assert(frame > 0);
  assert.equal(jpg.readUInt16BE(frame + 5), Number(meta['og:image:height']));
  assert.equal(jpg.readUInt16BE(frame + 7), Number(meta['og:image:width']));
});
