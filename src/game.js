// All simulation positions are viewport fractions. Distances are measured
// in units of the shorter side, so collision circles stay round on rotation.
const waveNames = ['First contact', 'The red tide', 'Into the trench', 'Cthulhu rises'];
const cooldown = 10;
// The model extends further behind its centre than in front of it.
// Keep the head and tail in reach, including on narrow screens.
function swimBounds(g) {
  const unit = min(1, 1 / g.aspect);
  return {
    left: max(0.093, 0.215 * unit),
    right: g.boss ? 0.69 : min(0.92, 1 - 0.18 * unit),
    top: 0.126,
    bottom: 0.873,
  };
}

function steerWhale(g, input, dt) {
  const p = g.whale;
  const { left, right, top, bottom } = swimBounds(g);
  if (input.destination) {
    // Follow the grabbed point without overshooting it. Limit large jumps
    // so a fast swipe still passes through collisions and pickups.
    const dx = input.destination.x - p.x,
      dy = input.destination.y - p.y;
    const travel = hypot(dx * min(1, g.aspect), dy * min(1, 1 / g.aspect));
    const rate = 1 / max(dt, travel, 0.0001);
    p.vx = dx * rate;
    p.vy = dy * rate;
  } else {
    const speed = 0.47 / max(1, hypot(input.x, input.y));
    const response = 1 - Math.exp(-dt * 12);
    p.vx = mix(p.vx, input.x * speed * min(1, 1 / g.aspect), response);
    p.vy = mix(p.vy, input.y * speed * min(1, g.aspect), response);
  }
  p.x = clamp(p.x + p.vx * dt, left, right);
  p.y = clamp(p.y + p.vy * dt, top, bottom);
  // Don't build up momentum against a wall. The other axis stays free.
  if ((p.x === left && p.vx < 0) || (p.x === right && p.vx > 0)) p.vx = 0;
  if ((p.y === top && p.vy < 0) || (p.y === bottom && p.vy > 0)) p.vy = 0;
}

function expedition(seed = 131) {
  return {
    rng: random(seed),
    elapsed: 0,
    wave: 0,
    waveTime: 0,
    remaining: 10,
    spawnIn: 1.36,
    clearIn: 0,
    score: 0,
    kills: 0,
    count: 0,
    ended: '',
    aspect: 1,
    whale: { x: 0.333, y: 0.524, vx: 0, vy: 0, hp: 6, immune: 0, charge: 0, fire: 0, boost: 0 },
    ships: [0, 1, 2, 3].map((i) => ({ id: i, x: 0, y: 0, hp: 3, hit: 0, sub: i > 1, lost: 0 })),
    enemies: [],
    orbs: [],
    pearls: [],
    boss: null,
    aim: { x: 0.8, y: 0.4 },
  };
}
function updateGame(g, input, dt, emit) {
  if (g.ended) return;
  const rnd = g.rng,
    p = g.whale,
    ar = g.aspect,
    uw = min(1, 1 / ar),
    uh = min(1, ar);
  const distance = (a, b) => hypot((b.x - a.x) / uw, (b.y - a.y) / uh);
  const living = () => g.ships.filter((s) => s.hp > 0);
  const choose = () => {
    const ships = living();
    return ships[Math.floor(rnd() * ships.length)];
  };
  const from = (e, kind, n = 1) => emit(kind, { x: e.x, y: e.y, n });
  const end = (result) => {
    g.ended = result;
    if (result === 'won') g.score += living().length * 1000 + p.hp * 100;
    emit('end', result);
  };
  function spawn(kind) {
    const boss = kind === 3;
    const hp = boss ? 100 : kind === 2 ? 5 : 3;
    const id = ++g.count;
    const target = id <= 4 ? g.ships[[2, 0, 3, 1][id - 1]] : choose();
    const e = {
      id,
      kind,
      x: boss ? 1.21 : 1.055,
      y: boss ? 0.51 : 0.16 + 0.66 * rnd(),
      hp,
      maxHp: hp,
      r: boss ? 0.124 : kind === 2 ? 0.057 : 0.046,
      target,
      age: 0,
      hit: 0,
      stun: 0,
      bite: 0.65,
      speed: kind === 2 ? 0.102 + 0.012 * g.wave : 0.084 + 0.014 * g.wave,
      attack: boss ? 2.9 : 1.2 + 0.6 * rnd(),
      nextBeam: 5.6,
      beam: null,
    };
    if (id === 1) {
      e.x = 0.93;
      e.y = 0.43;
    }
    g.enemies.push(e);
    if (boss) {
      g.boss = e;
      emit('roar');
    }
  }
  function strike(e, n) {
    if (e.hp <= 0) return;
    e.hp = max(0, e.hp - n);
    e.hit = 0.112;
    from(e, 'spark', e.kind === 3 ? 4 : 7);
    if (!e.hp) {
      const pts = [0, 100, 200, 3000][e.kind];
      g.score += pts;
      g.kills++;
      from(e, 'burst', pts);
      if (e.kind !== 3 && g.kills % 5 === 0) g.pearls.push({ x: e.x, y: e.y, age: 0 });
    }
  }
  function hurt(target) {
    if (target.hp <= 0) return;
    if (target === p) {
      if (p.immune > 0) return;
      p.immune = 1.4;
    } else target.hit = 0.66;
    target.hp--;
    from(target, 'damage', target === p ? 1 : 0);
    if (!target.hp && target !== p) from(target, 'sunk');
  }
  function volley(e) {
    const player = e.kind === 2 || rnd() < 0.48;
    const tar = player ? p : choose();
    if (!tar) return;
    const d = max(0.01, distance(e, tar)),
      speed = player ? 0.34 : 0.244;
    g.orbs.push({
      x: e.x,
      y: e.y,
      dx: ((tar.x - e.x) / d) * speed,
      dy: ((tar.y - e.y) / d) * speed,
      target: tar,
      life: 0,
      r: 0.027,
      hp: 1,
    });
    from(e, 'launch');
  }
  g.elapsed += dt;
  g.waveTime += dt;
  for (const s of g.ships) {
    const tight = ar < 1.23;
    s.x =
      (tight ? [0.117, 0.343, 0.135, 0.188] : [0.103, 0.285, 0.104, 0.191])[s.id] +
      0.012 * sin(g.elapsed * 0.76 + s.id);
    s.y =
      (tight ? [0.188, 0.175, 0.442, 0.738] : [0.187, 0.171, 0.467, 0.773])[s.id] +
      (s.sub ? 0.029 : 0.006) * sin(g.elapsed * (s.sub ? 0.87 : 2.1) + s.id * 2);
    if (!s.hp) s.lost += dt;
    s.hit = max(0, s.hit - dt);
  }
  for (const key of ['immune', 'charge', 'fire', 'boost']) p[key] = max(0, p[key] - dt);
  steerWhale(g, input, dt);

  if (g.remaining && g.wave < 3) {
    g.spawnIn -= dt;
    if (g.spawnIn <= 0) {
      const kind = g.wave === 0 ? (g.remaining === 3 ? 2 : 1) : rnd() < 0.45 ? 2 : 1;
      spawn(kind);
      g.remaining--;
      g.spawnIn = g.remaining % 5 === 4 ? 0.32 : (1.09 - g.wave * 0.235) * (0.79 + rnd() * 0.42);
    }
  } else if (g.wave === 3) {
    if (!g.boss && g.waveTime > 1.1) spawn(3);
    if (g.boss && (g.spawnIn -= dt) <= 0) {
      spawn(rnd() > 0.68 ? 2 : 1);
      g.spawnIn = g.boss.hp < 60 ? 1.45 : 2.39;
    }
  }
  const song = input.song && !p.charge;
  if (song) {
    p.charge = cooldown;
    p.immune = max(p.immune, 1.8);
    from(p, 'song');
    g.orbs.length = 0;
    for (const e of g.enemies) {
      const boss = e.kind === 3;
      if (!boss) {
        e.stun = 1.56;
        e.bite = 0.68;
        e.x = min(1.05, e.x + 0.19 * uw);
      }
      if (e.beam) {
        e.beam = null;
        e.nextBeam = 4;
      }
      strike(e, boss ? 12 : 3);
    }
  }
  for (const e of g.enemies) {
    if (!e.hp) continue;
    e.age += dt;
    e.hit = max(0, e.hit - dt);
    e.stun = max(0, e.stun - dt);
    if (e.stun) continue;
    if (e.kind === 3) {
      const rage = e.hp < 60;
      e.x = mix(e.x, 0.811 + 0.026 * cos(e.age), 1 - Math.exp(-dt * 1.7));
      e.y = 0.502 + 0.14 * sin(0.89 * e.age);
      if ((e.attack -= dt) <= 0) {
        volley(e);
        e.attack = rage ? 1.2 : 1.95;
      }
      if (e.beam) {
        e.beam.left -= dt;
        if (e.beam.left <= 0) {
          const a = e.beam;
          const dx = (p.x - a.x) / uw,
            dy = (p.y - a.y) / uh;
          if (abs(dx * a.dy - dy * a.dx) < 0.062 && dx * a.dx + dy * a.dy >= 0) hurt(p);
          emit('beam', a);
          for (let j = -2; j <= 2; j++) {
            const angle = Math.atan2(a.dy, a.dx) + j * 0.245;
            g.orbs.push({
              x: a.x,
              y: a.y,
              dx: cos(angle) * uw * 0.26,
              dy: sin(angle) * uh * 0.26,
              target: p,
              life: 0,
              r: 0.027,
              hp: 1,
            });
          }
          e.beam = null;
          e.nextBeam = rage ? 2.3 : 3.7;
        }
      } else if ((e.nextBeam -= dt) <= 0) {
        const d = max(0.01, distance(p, e));
        e.beam = { x: e.x, y: e.y, dx: (p.x - e.x) / uw / d, dy: (p.y - e.y) / uh / d, left: 1.39 };
        emit('roar');
      }
    } else {
      if (!e.target?.hp) {
        e.target = choose();
        e.bite = 0.65;
      }
      const t = e.target;
      if (!t) continue;
      const d = distance(e, t);
      if (d > 0.068) {
        const pace = ((e.speed * dt) / min(1, uw)) * (1 + 0.2 * sin(6 * e.age));
        e.x += ((t.x - e.x) / d) * pace;
        e.y += ((t.y - e.y) / d) * pace + 0.048 * dt * uh * cos(e.id + 4 * e.age);
        if (distance(e, p) < 0.069) hurt(p);
        if (e.kind === 2 && (e.attack -= dt) <= 0) {
          volley(e);
          e.attack = 3.5;
        }
      } else if ((e.bite -= dt) <= 0) {
        hurt(t);
        e.bite = 1.48;
      }
    }
  }
  for (const o of g.orbs) {
    o.x += o.dx * dt;
    o.y += o.dy * dt;
    o.life += dt;
    if (distance(o, p) < 0.056) {
      hurt(p);
      o.hp = 0;
    } else if (o.target !== p && distance(o, o.target) < 0.062) {
      hurt(o.target);
      o.hp = 0;
    }
    if (o.life > 7 || o.x < 0 || o.x > 1 || o.y < 0 || o.y > 1) o.hp = 0;
  }
  for (const orb of g.pearls) {
    orb.age += dt;
    if (orb.age > 0.6) {
      const d = max(0.01, distance(orb, p)),
        v = (dt * (d < 0.24 ? 0.46 : 0.062)) / d;
      orb.x += (p.x - orb.x) * v;
      orb.y += (p.y - orb.y) * v;
    }
    if (p.hp > 0 && distance(orb, p) < 0.066) {
      orb.age = 20;
      p.boost = 3;
      p.hp = min(6, p.hp + 1);
      p.charge = max(0, p.charge - 2);
      g.score += 50;
      from(p, 'collect');
    }
  }
  g.pearls = g.pearls.filter((a) => a.age < 7);
  const targets = g.enemies.concat(g.orbs).filter((e) => e.hp > 0 && e.x < 1.01);
  const origin = { x: p.x + 0.014 * uw, y: p.y - 0.041 * uh };
  let aim = input.aim || { x: p.x + 0.7, y: p.y - 0.04 * uh };
  if (input.auto) {
    let cost = Infinity;
    for (const e of targets) {
      const weight =
        e.kind === 3 ? 1.04 : e.kind ? distance(e, e.target || p) : 0.18 + distance(e, e.target) * 0.32;
      if (weight < cost) {
        aim = e;
        cost = weight;
      }
    }
  }
  g.aim = { x: aim.x, y: aim.y };
  if ((input.fire || input.auto) && p.fire <= 0) {
    const len = distance(origin, aim) || 0.001;
    let dx = (aim.x - origin.x) / uw / len,
      dy = (aim.y - origin.y) / uh / len;
    if (!dx && !dy) dx = 1;
    let hit = null,
      best = 99;
    for (const e of targets) {
      const x = (e.x - origin.x) / uw,
        y = (e.y - origin.y) / uh;
      const across = abs(x * dy - y * dx),
        along = x * dx + y * dy;
      const radius = e.r + (input.touch ? 0.03 : 0.009);
      if (along >= -radius && across < radius && along < best) {
        best = along;
        hit = e;
      }
    }
    p.fire = (input.auto ? 0.237 : 0.123) * (p.boost ? 0.64 : 1);
    const x = hit ? hit.x : origin.x + dx * uw * 4,
      y = hit ? hit.y : origin.y + dy * uh * 4;
    emit('laser', { x, y, hit: !!hit, boost: p.boost > 0 });
    if (hit) {
      if (hit.kind) strike(hit, 1);
      else {
        hit.hp = 0;
        g.score += 25;
        from(hit, 'spark', 9);
      }
    }
  }
  g.orbs = g.orbs.filter((o) => o.hp > 0);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  if (!p.hp || !living().length) return end(!p.hp ? 'fallen' : 'lost');
  if (g.boss && !g.boss.hp) return end('won');
  if (g.wave < 3 && !g.remaining && !g.enemies.length && !g.orbs.length) {
    if (!g.clearIn) {
      g.clearIn = 2.45;
      p.hp = min(6, p.hp + 1);
      p.charge = max(0, p.charge - 3);
      for (const s of living()) s.hp = min(3, s.hp + 1);
      g.score += living().length * 150;
      emit('clear', living().length);
    }
    if ((g.clearIn -= dt) <= 0) {
      g.clearIn = 0;
      g.wave++;
      g.waveTime = 0;
      g.spawnIn = g.wave === 3 ? 4 : 1.55;
      g.remaining = [10, 16, 22, 0][g.wave];
      emit('wave', g.wave);
    }
  }
}
