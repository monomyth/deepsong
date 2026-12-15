const held = new Set(),
  sheet = $('#sheet'),
  menu = $('#menu'),
  play = $('#play'),
  listen = $('#listen'),
  gameEl = $('#game');
let touchUI = matchMedia('(pointer:coarse)').matches,
  mouse = null,
  trigger = null,
  stick = null,
  drag = null,
  singNow = false;
let last = 0,
  finishAt = 0,
  modal = '',
  beforeHelp = '',
  seed = 0;
function dropWhale() {
  if (drag && game) game.whale.vx = game.whale.vy = 0;
  drag = null;
  screen3.style.cursor = '';
}
function clearInput() {
  dropWhale();
  held.clear();
  trigger = stick = mouse = null;
  singNow = false;
}
function readInput() {
  const key = (a, b) => Number(held.has(a) || held.has(b));
  const x = stick ? stick.dx : key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
  const y = stick ? stick.dy : key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp');
  return {
    x,
    y,
    destination: drag,
    aim: mouse,
    fire: trigger !== null,
    auto: held.has('Space') || !!trigger?.assist,
    song: singNow,
    touch: touchUI,
  };
}
function drawInput(k) {
  if (drag) {
    circle(drag.lastX, drag.lastY, 14, '#0c3d503b', '#adffff', 1.4, 0.82);
  }
  if (stick) {
    const r = stick.r;
    circle(stick.x, stick.y, r, '#08253380', '#b9ffff77');
    circle(stick.x + stick.dx * r, stick.y + stick.dy * r, r * 0.39, '#9bfbff65', '#acffff');
  }
  if ((!touchUI && mouse) || held.has('Space') || trigger) {
    const aim = held.has('Space') || trigger?.assist ? game.aim : mouse;
    if (!aim) return;
    const x = aim.x * w,
      y = aim.y * h,
      r = clamp(0.019 * k, 10, 19);
    ctx.shadowColor = '#001927';
    ctx.shadowBlur = 4;
    circle(x, y, r, null, '#ceffff', 1.3, 0.93);
    circle(x, y, 1.7, '#fff');
    for (let j = 0; j < 4; j++) {
      const a = (j * tau) / 4;
      line(
        x + cos(a) * r * 0.68,
        y + sin(a) * r * 0.68,
        x + cos(a) * r * 1.31,
        y + sin(a) * r * 1.31,
        '#cfffff',
        1.5,
      );
    }
    ctx.shadowBlur = 0;
  }
}
function closeModal() {
  if (sheet.open) sheet.close();
  modal = '';
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function show(which) {
  modal = which;
  const help = which === 'help',
    pause = which === 'pause',
    won = which === 'won';
  const atTitle = beforeHelp === 'title';
  $('#guide').hidden = !help;
  $('#home').hidden = !pause;
  $('#secondary').hidden = false;
  $('#secondary').textContent = help
    ? atTitle
      ? 'Back'
      : 'Back to pause'
    : pause
      ? 'How to play'
      : 'Return to title';
  $('#confirm').textContent = help
    ? atTitle
      ? 'Begin dive'
      : 'Resume dive'
    : pause
      ? 'Resume dive'
      : 'Dive again';
  $('#eyebrow').textContent = help
    ? 'Field guide'
    : pause
      ? 'Deepsong'
      : won
        ? 'Cthulhu banished'
        : 'Dive ended';
  $('h2').textContent = help
    ? 'How to play'
    : pause
      ? 'Paused'
      : won
        ? 'Convoy saved'
        : which === 'lost'
          ? 'Convoy lost'
          : 'The deep falls silent';
  if (help) {
    $('#desc').textContent =
      'Defend two boats and two submarines through three waves. Defeat Cthulhu with at least one vessel afloat.';
    $('#detail').textContent =
      'Sing to stun monsters, clear orbs and stop Cthulhu’s beam. Collect blue pearls for health and rapid fire.';
  } else if (pause) {
    $('#desc').textContent =
      'Wave ' + (game.wave + 1) + ' of 4  ·  ' + game.score.toLocaleString() + ' points';
    $('#detail').textContent =
      'Whale song recharges in ten seconds. Surviving vessels repair one hit between waves.';
  } else {
    const count = game.ships.filter((s) => s.hp).length;
    $('#desc').textContent =
      (won
        ? count + ' of 4 vessels reached safe water.'
        : which === 'lost'
          ? 'The last vessel went down.'
          : 'Your whale fell defending the convoy.') +
      '  ' +
      game.kills +
      ' monsters defeated.';
    let best = game.score;
    try {
      best = max(game.score, Number(localStorage.getItem('deepsong.best')) || 0);
      localStorage.setItem('deepsong.best', String(best));
    } catch {}
    $('#detail').textContent = game.score.toLocaleString() + ' points  ·  Best ' + best.toLocaleString();
  }
  if (!sheet.open) sheet.showModal();
  $('#confirm').focus({ preventScroll: true });
}
function changeMode(next) {
  mode = next;
  const title = mode === 'title';
  gameEl.classList.toggle('playing', mode === 'play');
  menu.hidden = listen.hidden = !title;
  hud.hidden = title || mode === 'result';
  $('#pause').hidden = mode !== 'play';
  titleMode.value = title ? 1 : 0;
  if (title) wrath.value = 0;
  clearInput();
  closeModal();
}
function title() {
  game = null;
  resetScene();
  changeMode('title');
  sound.stop();
}
function begin() {
  game = expedition(113 + seed++ * 217);
  resetScene();
  changeMode('play');
  sound.start();
  waveTitle(0);
  game.aspect = w / h;
  updateGame(game, readInput(), 0, onEvent);
  updateHUD(game);
  last = performance.now();
}
function pause() {
  if (mode !== 'play') return;
  changeMode('pause');
  sound.pause(true);
  show('pause');
}
function resume() {
  changeMode('play');
  sound.start();
  last = performance.now();
}
function back() {
  if (modal === 'help') {
    if (beforeHelp === 'title') closeModal();
    else show('pause');
  } else if (modal === 'pause') resume();
  else if (modal) title();
}
function help() {
  beforeHelp = mode;
  show('help');
}
sheet.addEventListener('cancel', (e) => {
  e.preventDefault();
  back();
});
$('#confirm').onclick = () => (mode === 'pause' ? resume() : begin());
$('#secondary').onclick = () => (modal === 'pause' ? help() : back());
$('#home').onclick = title;
play.onclick = begin;
$('#help').onclick = help;
$('#pause').onclick = pause;
$('#sound').onclick = () => {
  sound.mute();
  $('#sound').blur();
};
listen.onclick = () => sound.preview();
const fs = $('#full');
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (gameEl.requestFullscreen)
    gameEl.requestFullscreen().catch(() => {
      fs.hidden = true;
    });
  fs.blur();
}
fs.onclick = fullscreen;
fs.hidden = !document.fullscreenEnabled;
$('#sing').onclick = () => {
  if (mode === 'play') singNow = true;
  $('#sing').blur();
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const c = e.code;
  if (c === 'KeyM' && !e.repeat) {
    sound.mute();
    return;
  }
  if (c === 'KeyF' && !e.repeat) {
    fullscreen();
    return;
  }
  if (sheet.open) {
    if (c === 'KeyP' && mode === 'pause' && !e.repeat) resume();
    return;
  }
  if (
    mode === 'title' &&
    (c === 'Enter' || c === 'Space') &&
    !e.repeat &&
    document.activeElement.tagName !== 'BUTTON'
  ) {
    e.preventDefault();
    begin();
    return;
  }
  if (mode !== 'play') return;
  if (c === 'Escape' || c === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) pause();
    return;
  }
  if (c === 'KeyE' && !e.repeat) singNow = true;
  if (c.startsWith('Arrow') || c === 'Space') e.preventDefault();
  held.add(c);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => {
  if (mode === 'play') pause();
  else clearInput();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', () => {
  resize();
  clearInput();
  if (game) game.aspect = w / h;
});
screen3.oncontextmenu = (e) => e.preventDefault();
function track(e) {
  if (mode !== 'play') return;
  if (e.pointerId === drag?.id) {
    const bounds = swimBounds(game);
    // Keep the grab offset. Discard excess travel beyond the edge so even
    // a tiny movement back into the playfield immediately reverses course.
    drag.x = clamp(drag.x + (e.clientX - drag.lastX) / w, bounds.left, bounds.right);
    drag.y = clamp(drag.y + (e.clientY - drag.lastY) / h, bounds.top, bounds.bottom);
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  } else if (e.pointerId === stick?.id) {
    const dx = e.clientX - stick.x,
      dy = e.clientY - stick.y,
      len = max(stick.r, hypot(dx, dy));
    stick.dx = dx / len;
    stick.dy = dy / len;
    // Let the thumbstick follow long swipes instead of pinning its centre
    // to the original touch all the way across the display.
    stick.x = e.clientX - stick.dx * stick.r;
    stick.y = e.clientY - stick.dy * stick.r;
  } else if (e.pointerId === trigger?.id || (!trigger && !drag && e.pointerType !== 'touch')) {
    const hover = !trigger && overWhale(e.clientX, e.clientY, false);
    mouse = hover ? null : { x: e.clientX / w, y: e.clientY / h };
    if (trigger?.assist && hypot(e.clientX - trigger.x, e.clientY - trigger.y) > 16) trigger.assist = false;
    if (!trigger) screen3.style.cursor = hover ? 'grab' : '';
  }
}
screen3.onpointermove = track;
screen3.onpointerdown = (e) => {
  if (mode !== 'play') return;
  e.preventDefault();
  if (e.button === 2) {
    singNow = true;
    return;
  }
  if (e.button !== 0) return;
  touchUI = e.pointerType === 'touch';
  screen3.setPointerCapture(e.pointerId);
  // Assign a pointer once, where the press started. Movement takes priority
  // anywhere on the whale. A second pointer can still aim independently.
  if (!drag && !stick && overWhale(e.clientX, e.clientY, touchUI)) {
    drag = { id: e.pointerId, x: game.whale.x, y: game.whale.y, lastX: e.clientX, lastY: e.clientY };
    if (!trigger) mouse = null;
    screen3.style.cursor = 'grabbing';
  } else if (touchUI && e.clientX < w * 0.39 && !stick && !drag) {
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, r: min(60, w * 0.12) };
  } else if (!trigger) {
    if (!drag) screen3.style.cursor = '';
    const near = game.enemies
      .concat(game.orbs)
      .some((a) => hypot(a.x * w - e.clientX, a.y * h - e.clientY) < min(w, h) * 0.114);
    trigger = { id: e.pointerId, x: e.clientX, y: e.clientY, assist: touchUI && !near };
    track(e);
    if (!game.whale.fire) {
      updateGame(game, readInput(), 0, onEvent);
      singNow = false;
    }
  }
};
function release(e) {
  if (e.pointerId === drag?.id) dropWhale();
  if (e.pointerId === stick?.id) stick = null;
  if (e.pointerId === trigger?.id) {
    trigger = null;
    if (e.pointerType === 'touch') mouse = null;
  }
}
screen3.onpointerup = screen3.onpointercancel = screen3.onlostpointercapture = release;
screen3.onpointerleave = () => {
  if (!trigger && !drag) {
    mouse = null;
    screen3.style.cursor = '';
  }
};

function frame(ms) {
  const dt = clamp((ms - last) * 0.001, 0, 0.08);
  last = ms;
  if (mode !== 'pause' && mode !== 'result') {
    time += dt;
    clock.value = time;
    ctx.clearRect(0, 0, w, h);
    if (mode === 'play') {
      const input = readInput(),
        steps = max(1, Math.ceil(dt * 120));
      for (let j = 0; j < steps; j++) {
        updateGame(game, input, dt / steps, onEvent);
        singNow = input.song = false;
      }
      if (game.ended) {
        changeMode('ending');
        finishAt = time + 1.24;
      }
    }
    if (mode === 'ending' && time >= finishAt) {
      changeMode('result');
      sound.pause(true);
      show(game.ended);
    }
    seaLife();
    shake = max(0, shake - dt);
    camera.position.x = shake * 0.72 * sin(134 * time);
    camera.position.y = shake * 0.49 * cos(94 * time);
    camera.updateMatrixWorld();
    if (mode === 'title') drawTitle();
    else {
      wrath.value = mix(wrath.value, game.wave === 3 ? 1 : game.wave * 0.16, 1 - Math.exp(-dt * 1.34));
      drawArena(game, dt);
      drawOverlay(game);
      updateHUD(game);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
title();
requestAnimationFrame(frame);
