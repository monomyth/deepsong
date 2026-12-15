let game = null,
  mode = 'title',
  effects = [],
  banner = null,
  shake = 0;
const shotColor = '#6cffff',
  flame = '#ff7845';
const svgShip = '<svg viewBox="0 0 40 19"><path d="M1 10h30l8-3-6 10H6zM8 9V5h4V2h3v3h7V1h2v5h4v3z"/></svg>';
const svgSub =
  '<svg viewBox="0 0 40 19"><path d="M1 6l5 4q4-3 10-3V4h3V1h4v2h-2v1h3v3q15 0 15 5t-19 5q-11 0-14-3l-5 4z"/></svg>';
const shipIcons = boats.map((_, i) => {
  const wrap = document.createElement('span');
  wrap.innerHTML = (i < 2 ? svgShip : svgSub) + '<i><em></em></i>';
  $('#ships').appendChild(wrap);
  return wrap;
});
$('#health').innerHTML = '<i></i>'.repeat(6);
$('#marks').innerHTML = '<i></i>'.repeat(4);
const hud = $('#hud'),
  announcer = $('#announcer');
function announce(small, big, duration = 2) {
  banner = { start: time, duration };
  $('#announcer small').textContent = small;
  $('#announcer strong').textContent = big;
  announcer.hidden = false;
}
function waveTitle(idx) {
  announce(idx === 3 ? 'Final encounter' : 'Wave 0' + (idx + 1), waveNames[idx], 1.86);
  sound.sonar();
}
function writeLabel(sel, text) {
  const el = $(sel);
  if (el.textContent !== text) el.textContent = text;
}
function updateHUD(g) {
  const p = g.whale,
    idx = g.wave;
  writeLabel('#phase', idx === 3 ? 'Boss' : 'Wave 0' + (idx + 1));
  [...$('#marks').children].forEach((a, i) => a.classList.toggle('active', i <= idx));
  [...$('#health').children].forEach((a, i) => a.classList.toggle('active', i < p.hp));
  shipIcons.forEach((node, i) => {
    const ship = g.ships[i];
    node.classList.toggle('sunk', ship.hp === 0);
    node.querySelector('em').style.width = (ship.hp / 3) * 100 + '%';
    node.title = (ship.sub ? 'Submarine ' : 'Boat ') + (1 + (i % 2)) + ' · ' + ship.hp + '/3';
  });
  writeLabel('#points strong', String(g.score).padStart(6, '0'));
  $('#sing').classList.toggle('ready', !p.charge);
  $('#sing i').style.width = (1 - p.charge / cooldown) * 100 + '%';
  writeLabel('#sing span', p.charge ? Math.ceil(p.charge) + ' s' : 'Whale song');
  $('#bossbar').hidden = !g.boss;
  if (g.boss) $('#bossbar i').style.width = (100 * g.boss.hp) / g.boss.maxHp + '%';
  let hint = '';
  if (g.elapsed < 9)
    hint = touchUI
      ? 'Drag the whale to swim  ·  Hold on the right to fire'
      : 'Drag the whale or use WASD   ·   Hold Space to fire   ·   E to sing';
  else if (g.waveTime < 5.5 && idx)
    hint = [
      '',
      'Shoot the glowing orbs before they hit.',
      'Sing to drive back the swarm.',
      'Dodge the red beam or sing to interrupt it.',
    ][idx];
  else if (p.boost) hint = 'Rapid fire  ·  ' + Math.ceil(p.boost) + ' s';
  else if (g.pearls.length && g.kills <= 14) hint = 'Collect blue pearls for health and rapid fire.';
  writeLabel('#hint', hint);
  if (banner) {
    const age = time - banner.start;
    announcer.style.opacity = min(1, age * 6, (banner.duration - age) * 3);
    if (age >= banner.duration) {
      banner = null;
      announcer.hidden = true;
    }
  }
}
function effect(kind, data, life) {
  effects.push({ ...data, kind, life, start: time });
}
function spray(a, count, color, scale) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * tau,
      m = (0.2 + rng() * 0.8) * scale;
    effect(
      'spark',
      { x: a.x, y: a.y, vx: cos(angle) * m, vy: sin(angle) * m, color, size: 0.8 + rng() * 2 },
      0.18 + rng() * 0.48,
    );
  }
}
function onEvent(kind, a) {
  switch (kind) {
    case 'song':
      sound.song();
      effect('song', a, 1.62);
      spray(a, 48, shotColor, 0.19);
      break;
    case 'laser':
      sound.fire();
      effect('laser', a, 0.115);
      break;
    case 'spark':
      spray(a, a.n, '#ffcd82', 0.083);
      break;
    case 'burst':
      sound.hit();
      spray(a, a.n > 500 ? 90 : 18, flame, 0.152);
      effect('burst', a, 0.51);
      effect('value', { ...a, text: '+' + a.n }, 0.85);
      break;
    case 'beam':
      sound.damage();
      shake = 0.23;
      effect('beam', a, 0.38);
      break;
    case 'launch':
      effect('burst', a, 0.3);
      break;
    case 'damage':
      sound.damage();
      shake = 0.25;
      effect('damage', a, 0.5);
      spray(a, 24, flame, 0.114);
      break;
    case 'sunk':
      sound.roar();
      effect('value', { ...a, text: 'Lost', color: flame }, 1.5);
      break;
    case 'collect':
      sound.sonar();
      spray(a, 22, shotColor, 0.109);
      effect('value', { ...a, text: 'Rapid fire' }, 0.9);
      break;
    case 'clear':
      announce('Convoy repaired', a + ' of 4 afloat', 1.9);
      sound.chord(true);
      break;
    case 'wave':
      waveTitle(a);
      break;
    case 'roar':
      sound.roar();
      break;
    case 'end':
      sound.chord(a === 'won');
      break;
  }
}
function drawTitle() {
  const shadow = pool[3][0].root;
  shadow.visible = !portrait;
  place(
    shadow,
    0.829 + 0.014 * sin(time * 0.29),
    0.842 + 0.016 * sin(time * 0.52),
    -14,
    min(1.35, W * 0.043),
  );
  shadow.rotation.set(0.04, -0.29, 0);
  boats.forEach((boat, i) => {
    boat.visible = !portrait && i === 2;
    place(boat, 0.472 + 0.016 * sin(time * 0.38), 0.733 + 0.017 * cos(time * 0.52), -4, 0.738);
    boat.rotation.set(0.09, -0.14, 0.06 + 0.028 * cos(time * 0.5));
  });
  const yaw = -2.515 + 0.045 * sin(time * 0.47),
    pitch = -0.287 + 0.055 * cos(time * 0.45);
  place(
    whale.root,
    portrait ? 0.5 : 0.711,
    portrait ? 0.283 + 0.013 * sin(time * 0.65) : 0.468 + 0.017 * sin(time * 0.65),
    0,
    min(W * (portrait ? 0.071 : 0.0385), 1.61),
  );
  whale.root.rotation.set(0.184 + 0.076 * sin(time * 0.81), yaw, pitch, 'ZYX');
  whale.gun.rotation.z = 0.06;
  whale.gun.position.z = 0;
  whale.arm.visible = false;
  whale.glow.scale.setScalar(1.66 + 0.19 * sin(time * 3));
  waveTime.value = time * 1.45;
  pain.value = 0;
}
function project(node, offset = vec()) {
  const v = node.localToWorld(offset).project(camera);
  return { x: (v.x * 0.5 + 0.5) * w, y: (0.5 - v.y * 0.5) * h };
}

// Pick the visible whale, including its fins and saddle, even while it banks.
// The tail bends in the vertex shader, so allow extra room around the flukes.
function overWhale(x, y, touch) {
  const unit = whale.root.scale.x * px;
  const padding = touch ? 14 : 5;
  function near(a, b, radius) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = sat(((x - a.x) * dx + (y - a.y) * dy) / max(1, dx * dx + dy * dy));
    return hypot(x - a.x - dx * t, y - a.y - dy * t) <= radius * unit + padding;
  }
  const at = (...xyz) => project(whale.root, vec(...xyz));
  return (
    near(at(-2, 0, 0), at(4.9, 0, 0), 1.56) ||
    near(at(-6.8, 0, 0), at(-2, 0, 0), 1.65) ||
    near(at(1.8, -0.4, 1), at(-1, -2.6, 3.7), 0.79) ||
    near(project(whale.gun), project(whale.muzzle), 0.56)
  );
}
const displayed = new Map();
let swimPitch = 0;
function resetScene() {
  for (const list of pool)
    for (const m of list) {
      m.root.visible = false;
      m.flash.value = 0;
    }
  displayed.clear();
  boats.forEach((b) => (b.visible = false));
  effects = [];
  banner = null;
  announcer.hidden = true;
  shake = 0;
  swimPitch = 0;
}
function drawArena(g, dt) {
  const u = min(W, H) / 18,
    p = g.whale;
  const intro = smooth(0, 1.3, g.elapsed);
  const yaw = mix(-2.515, -0.125 + 0.062 * cos(time), intro);
  swimPitch = mix(swimPitch, clamp(-0.71 * p.vy, -0.36, 0.36), 1 - Math.exp(-dt * 15));
  const pitch = mix(-0.24, swimPitch + 0.042 * cos(time * 2), intro);
  place(
    whale.root,
    mix(portrait ? 0.5 : 0.711, p.x, intro),
    mix(portrait ? 0.283 : 0.468, p.y, intro),
    0,
    mix(min(W * (portrait ? 0.071 : 0.0385), 1.61), 0.505 * u, intro),
  );
  whale.root.rotation.set(0.17 + 0.1 * sin(time * 1.8), yaw, pitch, 'ZYX');
  waveTime.value = 2.76 * g.elapsed;
  pain.value = p.immune > 0.05 ? 0.18 + 0.23 * sin(time * 26) : 0;
  whale.gun.position.z = 0;
  const hub = project(whale.gun);
  whale.gun.rotation.z = atan2(hub.y - g.aim.y * h, g.aim.x * w - hub.x) - pitch;
  const reach = 1.48 * smooth(0.08, 0.73, -sin(whale.gun.rotation.z)) * intro;
  whale.arm.visible = reach > 0.1;
  whale.arm.position.z = reach / 2;
  whale.arm.scale.y = reach;
  whale.gun.position.z = reach;
  whale.glow.scale.setScalar((p.fire > 0 ? 2.45 : 1.51) + 0.22 * sin(time * 6));
  for (let i = 0; i < 4; i++) {
    const boat = boats[i],
      s = g.ships[i];
    boat.visible = s.lost < 1.4;
    const size = (s.sub ? 0.81 : 0.85) * min(u, W / 25);
    place(boat, s.x, s.y + s.lost ** 2 * 0.49, -2.5, size);
    boat.rotation.set(0.12, -0.08, 0.05 * sin(time * 2 + i) + s.lost * 0.97);
  }
  for (const [enemy, m] of displayed)
    if (!enemy.hp) {
      m.root.visible = false;
      displayed.delete(enemy);
    }
  for (const e of g.enemies) {
    if (!displayed.has(e)) {
      const model = takeModel(e.kind);
      model.root.visible = true;
      displayed.set(e, model);
    }
    const m = displayed.get(e),
      boss = e.kind === 3;
    const scale = boss ? 1.52 : e.kind === 1 ? 0.995 : 0.92;
    place(m.root, e.x, e.y, boss ? -1.6 : 0, u * scale);
    const dir = e.target ? atan2((e.y - e.target.y) * h, (e.target.x - e.x) * w) : 0;
    const roll = boss
      ? 0.065 * sin(time)
      : e.kind === 1
        ? -0.46 + 0.22 * sin(e.age * 3)
        : 0.3 * sin(3 * e.age);
    m.root.rotation.set(
      boss ? 0.025 : 0.11,
      boss ? -0.295 : e.kind === 1 ? -0.35 : -0.74,
      e.kind === 2 ? roll + clamp(Math.sin(dir) * -0.65, -0.52, 0.52) : roll,
      'ZYX',
    );
    m.flash.value = e.hit * 3.4;
  }
}
function line(x, y, x1, y1, color, width, alpha = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x1, y1);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
function circle(x, y, r, fill, stroke, width = 1, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function light(x, y, r, color, alpha = 1) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color + '00');
  circle(x, y, r, grad, null, 1, alpha);
}
function ray(x, y, tx, ty, color, thick, a) {
  ctx.globalCompositeOperation = 'lighter';
  line(x, y, tx, ty, color, thick * 14, 0.066 * a);
  line(x, y, tx, ty, color, thick * 6, 0.16 * a);
  line(x, y, tx, ty, color, thick * 2.5, 0.58 * a);
  line(x, y, tx, ty, '#efffff', thick, a);
  light(x, y, thick * 15, color, 0.74 * a);
  light(tx, ty, thick * 19, color, 0.69 * a);
  ctx.globalCompositeOperation = 'source-over';
}
function drawOverlay(g) {
  const k = min(w, h),
    p = g.whale;
  const muzzle = project(whale.muzzle);
  for (const s of g.ships) {
    if (!s.hp) continue;
    const x = s.x * w,
      y = s.y * h,
      r = clamp(k * 0.03, 16, 34);
    if (s.sub) {
      const x0 = x + min(k / 18, w / 25) * 1.34;
      const lamp = ctx.createLinearGradient(x0, y, x0 + k * 0.23, y);
      lamp.addColorStop(0, '#ffdf9350');
      lamp.addColorStop(1, '#ffde9200');
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + k * 0.24, y - k * 0.059);
      ctx.lineTo(x0 + k * 0.24, y + k * 0.046);
      ctx.fill();
    } else {
      const span = min(k / 18, w / 25) * 1.56;
      ctx.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 64; n++) {
        const t = (time * 0.46 + n * 0.618) % 1,
          q = t * 2 - 1;
        const xx = x - span * q,
          yy =
            y +
            span * (0.081 + 0.038 * sin(15 * t + time * 4) + 0.025 * cos(17 * n + time * 2) - 0.07 * q * q);
        line(
          xx,
          yy,
          xx + span * (0.025 + 0.116 * abs(sin(n * 53))),
          yy,
          '#8cdfff',
          0.78 + 1.12 * sin(n) ** 2,
          0.34 + 0.29 * cos(n + time * 2),
        );
        if (n % 2 === 0) {
          const left = n % 4 === 0 ? -1 : 1;
          const f = (time * 1.46 + n * 0.735) % 1;
          const arc = sin(Math.PI * f) * span * (0.046 + 0.087 * abs(sin(n)));
          circle(
            x + left * span * (0.86 + f * 0.38),
            y + span * 0.06 - arc,
            0.51 + abs(cos(n)) * 1.28,
            '#bbffff',
            null,
            1,
            1 - f,
          );
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let j = 0; j < 18; j++) {
        const u = (time * 1.08 + j * 0.618) % 1;
        const xx = x - k * (u * 0.15 + 0.061),
          yy = y + sin(11 * j + time * 4) * u * 5;
        line(xx, yy, xx + k * 0.029 * (1 - u), yy, '#cafdff', 1.2, (1 - u) * 0.58);
      }
    }
    const b = y + k * (s.sub ? 0.037 : 0.048);
    for (let i = 0; i < 3; i++) {
      const start = x - r * 0.74 + i * r * 0.5;
      line(start, b, start + 0.42 * r, b, '#002134', 5, 0.78);
      line(start, b, start + 0.42 * r, b, s.hit ? '#ff7960' : '#ffda91', 2.7, i < s.hp ? 0.98 : 0.22);
    }
    if (s.hit > 0) circle(x, y, k * 0.084, null, flame, 2, s.hit);
  }
  for (const e of g.enemies) {
    const x = e.x * w,
      y = e.y * h;
    if (e.kind === 3 && e.beam) {
      const b = e.beam,
        bx = b.x * w,
        by = b.y * h,
        t = 1 - b.left / 1.39;
      ctx.setLineDash([7, 5]);
      line(bx, by, bx + b.dx * 3 * w, by + b.dy * 3 * w, '#ff9470', 2, 0.8);
      ctx.setLineDash([]);
      line(bx, by, bx + b.dx * 3 * w, by + b.dy * 3 * w, '#ff4629', k * 0.083, 0.085 + t * 0.13);
      light(bx, by, k * (0.05 + 0.13 * t), '#ff3919', 0.86);
      circle(bx, by, k * 0.11 * (1 - t), null, '#ffbe84', 2);
    }
    if (e.kind !== 3) {
      if (e.hp < e.maxHp) {
        const len = k * 0.047;
        line(x - len / 2, y - k * 0.069, x + len / 2, y - k * 0.069, '#00142d', 4, 0.82);
        line(
          x - len / 2,
          y - k * 0.069,
          x + len * (e.hp / e.maxHp - 0.5),
          y - k * 0.069,
          e.stun ? shotColor : flame,
          2.5,
        );
      }
      if (e.stun) circle(x, y, k * 0.062, null, shotColor, 1.4, 0.72);
      if (e.target && hypot(x - e.target.x * w, y - e.target.y * h) < k * 0.152) {
        circle(e.target.x * w, e.target.y * h, k * (0.097 + 0.008 * sin(12 * time)), null, flame, 2, 0.77);
      }
    }
  }
  for (const a of [...g.orbs, ...g.pearls]) {
    const x = a.x * w,
      y = a.y * h,
      pearl = a.age !== undefined,
      r = max(6, (pearl ? 0.012 : 0.014) * k);
    const color = pearl ? '#66fff8' : '#ff523a';
    if (!pearl) line(x, y, x - a.dx * w * 0.08, y - a.dy * h * 0.08, color, r * 0.87, 0.58);
    light(x, y, r * 3.35, color, 0.76);
    circle(x, y, r, '#063148', color, 2);
    circle(x, y, r * (0.64 + 0.11 * sin(time * 11)), color);
    circle(x - 1.6, y - 1.8, r * 0.29, '#fff8dc');
    if (pearl) circle(x, y, r * (1.62 + 0.25 * sin(time * 4)), null, color, 1, 0.68);
  }
  effects = effects.filter((a) => time - a.start < a.life);
  for (const a of effects) {
    const x = a.x * w,
      y = a.y * h,
      t = (time - a.start) / a.life,
      f = 1 - t;
    if (a.kind === 'laser') {
      ray(
        muzzle.x,
        muzzle.y,
        x,
        y,
        a.boost ? '#8ea2ff' : '#00eeff',
        max(1.35, k * 0.003) * (a.boost ? 1.5 : 1),
        f,
      );
    } else if (a.kind === 'beam') {
      ray(x, y, x + a.dx * w * 3, y + a.dy * w * 3, '#ff3a16', k * 0.023, f);
    } else if (a.kind === 'spark') {
      const d = k * (1 - f * f);
      line(
        x + d * a.vx,
        y + d * a.vy,
        x + (d + k * 0.092) * a.vx,
        y + (d + k * 0.092) * a.vy,
        a.color,
        a.size,
        f,
      );
    } else if (a.kind === 'burst') {
      light(x, y, k * 0.104, flame, f);
      circle(x, y, k * 0.094 * sqrt(t), null, '#ffce92', 3 * f, f);
    } else if (a.kind === 'value') {
      ctx.globalAlpha = sat(3 * f);
      ctx.fillStyle = a.color || '#ffe5ae';
      ctx.textAlign = 'center';
      ctx.font = '600 ' + clamp(k * 0.019, 13, 22) + 'px Geist';
      ctx.shadowBlur = 5;
      ctx.shadowColor = '#001023';
      ctx.fillText(a.text, clamp(x, 38, w - 38), max(26, y - k * (0.056 + 0.069 * t)));
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    } else if (a.kind === 'damage') {
      if (a.n) {
        ctx.fillStyle = 'rgba(255,58,37,' + 0.16 * f * f + ')';
        ctx.fillRect(0, 0, w, h);
      }
      circle(x, y, k * (0.054 + t * 0.072), null, flame, 2, f);
    } else if (a.kind === 'song') {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const u = t - i * 0.073;
        if (u <= 0) continue;
        const r = hypot(w, h) * (1 - (1 - u) ** 1.46);
        circle(x, y, r, null, shotColor, 1.66, (1 - u) * f);
        circle(x, y, r, null, shotColor, 8 + u * 12, 0.136 * f);
        if (!i || i === 3) {
          ctx.beginPath();
          for (let j = 0; j <= 280; j++) {
            const angle = (j / 280) * tau,
              rad = r + (0.004 * sin(angle * 66 + time * 5) + 0.007 * cos(angle * 17 - time * 9)) * k;
            ctx.lineTo(x + rad * cos(angle), y + rad * sin(angle));
          }
          ctx.strokeStyle = '#9dffff';
          ctx.lineWidth = 1;
          ctx.globalAlpha = f * 0.61;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      light(x, y, k * 0.32, shotColor, 0.37 * f * f);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  if (p.boost || p.immune > 0.15) {
    circle(
      p.x * w,
      p.y * h,
      k * (0.092 + 0.004 * cos(10 * time)),
      null,
      p.immune ? shotColor : '#a3b2ff',
      1.5,
      0.68,
    );
  }
  drawInput(k);
}
