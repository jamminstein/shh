/* SHH-1 on a page. The sounds are the machine's own (sound/sounds.json says where each is); this only does what
   the machine does with them: a loop of noise one breath long, a mobile that swings at the machine's paces and
   chimes at the far end of a swing, a bar struck when it is touched. Nothing sounds before the first tap. */
(() => {
  'use strict';

  const all = (sel) => [...document.querySelectorAll(sel)];
  const power = document.getElementById('power');
  const hush = document.getElementById('hush');
  const status = document.getElementById('status');
  const shh = document.querySelector('.shh');
  const pendants = all('.pendant');
  const bars = all('.bar');
  const xylo = document.querySelector('.xylo');
  const tones = all('input[name="tone"]');
  const afloat = document.querySelector('.float');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SWING = [3.9, 2.9, 3.6, 2.5, 4.3];      // degrees: 3 of the screen's pixels at the end of each string

  let about;                   // sounds.json
  let ctx, out, bus;           // the audio: everything -> out; the noise -> bus -> out
  let loop = null;             // the noise now playing: { src, gain }
  let breath0 = null;          // when the breath began (ctx time)
  let on = false;
  let tone = 'soft';
  const fetched = {}, decoded = {};

  const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); });
  // fetched while the page is read (silently), decoded at the first tap
  const ready = fetch('sound/sounds.json').then((r) => r.json()).then((m) => {
    about = m;
    fetched.notes = get(m.notes.file);
    fetched.soft = get(m.tones.soft);
  });
  ready.catch(failed);

  function failed() {
    status.textContent = 'The sound did not load. Check the connection and reload the page.';
  }

  function audio() {
    if (!ctx) {
      // a phone with its ringer switched off still plays what its owner has just asked for
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* it was worth asking */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain();
      out.gain.value = 1.6;    // (the machine's sound with its volume most of the way up: still quiet)
      // sixteen bars rung in one sweep add up: past 0.6 of full scale the sum is rounded off, not cut off.
      // Below that (the noise, a bell, a few bars) this changes nothing
      const half = ctx.createGain(), round = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6;
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1) * 2 - 1) * 2, a = Math.abs(x);
        curve[i] = Math.sign(x) * (a <= knee ? a : knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)));
      }
      half.gain.value = 0.5;   // (the curve is drawn for sums up to twice full scale)
      round.curve = curve;
      out.connect(half).connect(round).connect(ctx.destination);
      bus = ctx.createGain();
      bus.gain.value = 0;
      bus.connect(out);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function sound(name) {
    if (!decoded[name]) {
      decoded[name] = ready
        .then(() => fetched[name] || (fetched[name] = get(name === 'notes' ? about.notes.file : about.tones[name])))
        .then((bytes) => new Promise((yes, no) => ctx.decodeAudioData(bytes, yes, no)));
    }
    return decoded[name];
  }

  /* ---- the noise ---- */

  function play(name) {        // this tone's loop, in step with the breath already going; the last one fades under it
    return sound(name).then((buffer) => {
      if (!on || tone !== name) return;
      const now = ctx.currentTime, L = about.loop;
      if (breath0 === null) breath0 = now;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = L.start;
      src.loopEnd = L.start + L.length;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.3);
      src.connect(gain).connect(bus);
      src.start(now, L.start + ((now - breath0) % L.length));
      if (loop) quieten(loop, 0.3);
      loop = { src, gain };
    });
  }

  function quieten(l, s) {
    const now = ctx.currentTime;
    l.gain.gain.cancelScheduledValues(now);
    l.gain.gain.setValueAtTime(l.gain.gain.value, now);
    l.gain.gain.linearRampToValueAtTime(0, now + s);
    l.src.stop(now + s + 0.05);
  }

  function turnOn() {
    audio();
    on = true;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8);       // it comes in gently
    play(tone).catch(failed);
    shown();
    status.textContent = 'On. Every seven seconds it breathes, and now and then a pendant chimes.';
  }

  function turnOff() {
    if (!on) return;
    on = false;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    if (loop) { quieten(loop, 2); loop = null; }
    breath0 = null;
    shh.style.removeProperty('--breath');
    shown();
    status.textContent = 'Hushed.';
  }

  function shown() {
    power.setAttribute('aria-pressed', String(on));
    power.textContent = on ? 'Hush' : 'Turn it on';
    hush.hidden = !on || powerInView;
  }

  let powerInView = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { powerInView = e.isIntersecting; hush.hidden = !on || powerInView; }).observe(power);
  }
  power.addEventListener('click', () => (on ? turnOff() : turnOn()));
  hush.addEventListener('click', turnOff);

  tones.forEach((radio) => radio.addEventListener('change', () => {
    tone = radio.value;
    if (on) play(tone).catch(failed);
    else turnOn();
  }));

  /* ---- the doctor's video: nothing of YouTube's is fetched until it is asked for, and the machine hushes for it.
     Without this script the door is a plain link to the video ---- */

  const video = document.querySelector('.video');
  video.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;       // (to a new tab, as asked)
    e.preventDefault();
    turnOff();
    const box = document.createElement('div'), player = document.createElement('iframe');
    box.className = 'video playing';
    player.src = 'https://www.youtube-nocookie.com/embed/' + video.dataset.video + '?autoplay=1&rel=0&playsinline=1';
    player.title = video.dataset.title;
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';        // (YouTube plays nowhere that does not say where it is)
    box.appendChild(player);
    video.replaceWith(box);
    player.focus();
  });

  /* ---- bells and bars ---- */

  function note(kind, i, pan) {
    audio();
    sound('notes').then((buffer) => {
      const n = about.notes[kind][i], src = ctx.createBufferSource();
      let last = src;
      src.buffer = buffer;
      if (pan && ctx.createStereoPanner) {
        last = ctx.createStereoPanner();
        last.pan.value = pan;
        src.connect(last);
      }
      last.connect(out);
      src.start(0, n.at, n.dur);
    }).catch(failed);
  }

  function again(el, cls) {    // restart a one-shot animation
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function ring(k) {
    note('bells', k, about ? about.pendants[k].pan * 0.7 : 0);
    again(pendants[k], 'ring');
  }
  pendants.forEach((p, k) => p.addEventListener('click', () => ring(k)));

  function strike(i) {
    note('bars', i, 0);
    again(bars[i], 'hit');
  }

  // a finger run across the bars strikes each as it reaches it
  let held = false, under = -1;
  const barAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el ? bars.indexOf(el.closest('.bar')) : -1; };
  function reach(i) {         // the keyboard is on the bar last struck, however it was struck
    bars.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1; });
    bars[i].focus({ preventScroll: true });
  }
  xylo.addEventListener('pointerdown', (e) => {
    const i = barAt(e);
    if (i < 0) return;
    held = true;
    under = i;
    strike(i);
    reach(i);
    if (xylo.setPointerCapture) xylo.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  xylo.addEventListener('pointermove', (e) => {
    if (!held) return;
    const i = barAt(e);
    if (i >= 0 && i !== under) { under = i; strike(i); reach(i); }
  });
  ['pointerup', 'pointercancel'].forEach((type) => xylo.addEventListener(type, () => { held = false; under = -1; }));
  // by keyboard the arrows walk along, striking as they go; Enter or Space strikes the bar they are on. Those two
  // arrive as a click that no pointer made (so does a screen reader's "activate"), which is what detail 0 says
  const STEP = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  xylo.addEventListener('keydown', (e) => {
    const i = bars.indexOf(document.activeElement), step = STEP[e.key];
    if (i < 0 || !step) return;
    e.preventDefault();
    const to = i + step;
    if (to < 0 || to >= bars.length) return;
    reach(to);
    strike(to);
  });
  xylo.addEventListener('click', (e) => {
    const i = bars.indexOf(e.target.closest('.bar'));
    if (i >= 0 && e.detail === 0) strike(i);
  });

  // a touch only counts as "the person asked for sound" when the finger lifts: wake the audio then too
  ['pointerup', 'keyup'].forEach((type) => document.addEventListener(type, () => { if (ctx && ctx.state === 'suspended') ctx.resume(); }));

  /* ---- the mobile swings whatever happens; it chimes only while the machine is on ---- */

  const began = performance.now();
  const turns = [];
  let lift = 0.5;              // how high the machine floats, 0 to 1
  function frame(ms) {
    if (about) {
      const t = (ms - began) / 1000;
      about.pendants.forEach((p, k) => {
        const phase = p.phase + t / p.period;
        if (!still.matches) pendants[k].style.setProperty('--a', (-SWING[k] * Math.sin(2 * Math.PI * phase)).toFixed(2) + 'deg');
        const turn = Math.floor(phase - 0.25);           // the far end of its swing
        if (turns[k] !== undefined && turn !== turns[k] && on && Math.random() < about.chance) ring(k);
        turns[k] = turn;
      });
      const breathing = on && breath0 !== null;
      // the breath, 0 to 1: the noise's own while it is on, and one just as slow while it is not
      const b = 0.5 + 0.5 * (breathing
        ? Math.cos(2 * Math.PI * (ctx.currentTime - breath0 - about.loop.breath_peak) / about.loop.length)
        : -Math.cos(2 * Math.PI * t / about.loop.length));
      if (!still.matches) {
        if (breathing) shh.style.setProperty('--breath', (0.5 + 0.5 * b).toFixed(3));      // the long shh breathes with the noise
        lift += (b - lift) * 0.05;                         // (eased: turning it on does not make the machine jump)
        afloat.style.setProperty('--lift', lift.toFixed(3));                               // and the machine rises with it
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
