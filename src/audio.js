// The field recording stays at natural speed. A separate, pitched answer
// and a low sweep mark the player's pulse so it cuts through the ambience.
const sound = (() => {
  let ac,
    master,
    wet,
    bed,
    buffer,
    source,
    decoding,
    muted = false,
    wanted = false,
    paused = false;
  function gain(level, to) {
    const g = ac.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  }
  function init() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ac = new Audio();
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.ratio.value = 5;
    limit.connect(ac.destination);
    master = gain(0, limit);
    const delay = ac.createDelay(1);
    delay.delayTime.value = 0.394;
    wet = gain(0.26, delay);
    const low = ac.createBiquadFilter();
    low.frequency.value = 950;
    delay.connect(low);
    low.connect(master);
    low.connect(gain(0.37, delay));
    bed = gain(0, master);
    const noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
    const a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    const sea = ac.createBufferSource();
    sea.buffer = noise;
    sea.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 270;
    sea.connect(filter);
    filter.connect(gain(0.28, bed));
    sea.start();
    for (const [j, f] of [49, 73.4, 98.15, 146.83, 220.2].entries()) {
      const osc = ac.createOscillator(),
        lfo = ac.createOscillator(),
        g = gain(0.018, bed);
      osc.frequency.value = f;
      lfo.frequency.value = 0.043 + 0.019 * j;
      lfo.connect(gain(0.013, g.gain));
      osc.connect(g);
      osc.start();
      lfo.start();
    }
    decoding = ac
      .decodeAudioData(Uint8Array.from(atob(songData), (c) => c.charCodeAt(0)).buffer)
      .then((data) => {
        buffer = data;
        sync();
      })
      .catch(() => {
        $('#listen span').textContent = 'Whale audio unavailable';
      });
    ac.resume().catch(() => {});
  }
  function sync() {
    $('#sound').classList.toggle('muted', muted);
    const label = muted ? 'Unmute' : 'Mute';
    $('#sound').title = label + ' (M)';
    $('#sound').setAttribute('aria-label', label);
    const listening = wanted && !muted;
    $('#listen').classList.toggle('live', listening);
    $('#listen span').textContent = listening ? 'Stop whale song' : 'Listen to whale song';
    if (!ac) return;
    master.gain.setTargetAtTime(muted || !wanted ? 0 : paused ? 0.18 : 0.81, ac.currentTime, 0.04);
    bed.gain.setTargetAtTime(wanted ? 1 : 0, ac.currentTime, 0.6);
    if (!wanted && source) {
      source.stop(ac.currentTime + 0.23);
      source = null;
    }
    if (wanted && buffer && !source) {
      source = ac.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain(0.49, master));
      source.connect(wet);
      source.start();
    }
  }
  function tone(a, b, d, g, kind = 'sine', delay = 0) {
    if (!ac || muted || !wanted) return;
    const when = ac.currentTime + delay,
      osc = ac.createOscillator(),
      env = gain(0.0001, master);
    osc.type = kind;
    osc.frequency.setValueAtTime(a, when);
    osc.frequency.exponentialRampToValueAtTime(b, when + d);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(g, when + min(0.12, d * 0.095));
    env.gain.exponentialRampToValueAtTime(0.0001, when + d);
    osc.connect(env);
    env.connect(wet);
    osc.start(when);
    osc.stop(when + d);
  }
  function song() {
    tone(115, 28, 2.4, 0.21);
    tone(184, 319, 2.3, 0.114);
    tone(319, 155, 2.1, 0.08, 'sine', 0.75);
    if (!buffer || muted) return;
    const call = ac.createBufferSource(),
      g = gain(0, master),
      t = ac.currentTime;
    call.buffer = buffer;
    call.playbackRate.value = 0.85;
    g.gain.linearRampToValueAtTime(0.84, t + 0.24);
    g.gain.setTargetAtTime(0.0001, t + 2.24, 0.25);
    call.connect(g);
    g.connect(wet);
    call.start(t, 4 + Math.random() * 41, 3.7);
  }
  return {
    start() {
      init();
      wanted = true;
      paused = false;
      sync();
    },
    preview() {
      init();
      wanted = !wanted || muted;
      muted = false;
      sync();
    },
    mute() {
      muted = !muted;
      if (!muted) init();
      sync();
    },
    pause(value) {
      paused = value;
      sync();
    },
    stop() {
      wanted = false;
      paused = false;
      sync();
    },
    fire() {
      tone(780, 138, 0.153, 0.057);
      tone(347, 70, 0.18, 0.04, 'triangle');
    },
    hit() {
      tone(120, 38, 0.36, 0.095, 'triangle');
    },
    damage() {
      tone(195, 42, 0.62, 0.13, 'triangle');
      tone(132, 58, 0.6, 0.12, 'triangle', 0.08);
    },
    sonar() {
      tone(690, 674, 1.6, 0.072);
      tone(1354, 1324, 0.49, 0.021, 'sine', 0.052);
    },
    roar() {
      tone(71, 25, 3, 0.18, 'triangle');
      tone(93, 33, 3.75, 0.13, 'triangle', 0.15);
    },
    chord(win) {
      (win ? [196, 246.94, 293.66, 440, 587.33] : [196, 174.61, 130.81, 98]).forEach((v, i) =>
        tone(v, v * 0.998, 3.2, 0.1, 'sine', i * 0.21),
      );
    },
    song,
    ready: () => decoding,
    active: () => source && ac.state,
  };
})();
