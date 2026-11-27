/* ======================================================
   forlong music: snow globe glitter (art page)
   Glitter drifts down inside the box with class
   "glitter-box" and piles up at the bottom. Scrolling
   stirs the "water": it pops glitter off the pile and
   sets up swirling currents that keep it floating while
   you scroll, then it slowly settles again.

   Easy things to change:
     COLORS  - the glitter colors
     DENSITY - more or less glitter (bigger = less)
     FALL    - how fast it sinks
     SHAKE   - how hard scrolling stirs it up
     SWIRL   - how strong the currents are while stirred
   ====================================================== */
(function () {
  "use strict";

  const COLORS = ["#d9a84e", "#e8b923", "#1bbfe9", "#2f7fd3", "#e0569b", "#f4a6d7", "#6b5fb5", "#ffffff"];
  const DENSITY = 2500; // one flake per this many square pixels of box
  const FALL = 70; // gravity, pixels per second squared
  const SHAKE = 1; // scroll stir strength (2 = twice as much)
  const SWIRL = 140; // speed of the swirling water while stirred, pixels per second
  const CALM = 1.2; // how fast the stir fades after scrolling stops (bigger = sooner)
  const MAX_FLAKES = 800;
  const MIN_FLAKES = 150;

  const box = document.querySelector(".glitter-box");
  if (!box) return;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = "glitter-canvas";
  canvas.setAttribute("aria-hidden", "true");
  box.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1;
  let flakes = [];
  let settled = []; // settled flakes, in the order they landed
  let pile = []; // pile height per column along the bottom
  const COL = 4; // pile column width in pixels
  let stir = 0; // 0 = calm water, 1 = fully stirred
  let running = false;
  let last = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeFlake(x, y) {
    return {
      x: x, y: y,
      vx: rand(-15, 15), vy: rand(0, 20),
      size: rand(2.5, 5),
      color: COLORS[(Math.random() * COLORS.length) | 0],
      angle: rand(0, Math.PI * 2), spin: rand(-3, 3),
      flip: rand(0, Math.PI * 2), flipSpeed: rand(3, 8),
      sway: rand(0, Math.PI * 2),
      // every flake is a little different, so they spread out instead of moving as one
      drag: rand(1.4, 3.2), // thick or thin through the water: sets its sinking speed
      weight: rand(0.75, 1.25), // heavy flakes sink, light ones float when stirred
      lift: rand(0.3, 1), // how high a pop off the pile can throw it (share of the box)
      float: rand(0.6, 1.25), // above 1, it slowly rises while the water is stirred
      rest: false
    };
  }

  function resize() {
    const oldW = W, oldH = H;
    W = box.clientWidth; // inside the border, where the canvas sits
    H = box.clientHeight;
    if (!W || !H) return;
    // big boxes get a lower pixel density so phones don't run out of canvas memory
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 1500000 ? 1 : 1.5);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    const want = Math.max(MIN_FLAKES, Math.min(MAX_FLAKES, Math.round((W * H) / DENSITY)));
    if (!flakes.length) {
      // first load: glitter starts spread through the whole box, just shaken
      for (let i = 0; i < want; i++) flakes.push(makeFlake(rand(0, W), rand(0, H)));
    } else if (oldW && oldH) {
      flakes.forEach((f) => { f.x *= W / oldW; f.y *= H / oldH; });
    }
    while (flakes.length < want) flakes.push(makeFlake(rand(0, W), rand(0, H * 0.3)));
    if (flakes.length > want) {
      flakes.length = want;
      settled = settled.filter((f) => flakes.indexOf(f) !== -1);
    }
    rebuildPile();
    if (still) settleAll();
    start();
  }

  // re-stack the settled flakes along the bottom
  function rebuildPile() {
    pile = new Array(Math.ceil(W / COL) + 1).fill(0);
    settled.forEach(placeOnPile);
  }

  function placeOnPile(f) {
    const c = Math.max(0, Math.min(pile.length - 1, (f.x / COL) | 0));
    f.y = H - 2 - pile[c];
    pile[c] += f.size * 0.45;
  }

  function land(f) {
    f.rest = true;
    f.vx = f.vy = 0;
    f.flip = rand(0, Math.PI * 2); // lands at a random tilt, so some catch the light
    settled.push(f);
    placeOnPile(f);
  }

  function settleAll() {
    settled = [];
    flakes.forEach((f) => { f.x = rand(0, W); land(f); });
  }

  /* ---------- stirring ---------- */
  // Scrolling doesn't push the flakes directly. It stirs the water: flakes
  // resting on the pile pop up once, and the swirling currents in frame()
  // carry everything around until the stir fades.
  let lastScroll = window.scrollY;
  function shake() {
    const y = window.scrollY;
    const d = Math.abs(y - lastScroll);
    lastScroll = y;
    if (still || d < 1) return;

    const push = Math.min(1, d / 60) * SHAKE;
    stir = Math.min(1, stir + push * 0.35);

    // pop some resting flakes off the pile, each to its own height
    const freeChance = Math.min(1, (d / 30) * SHAKE);
    let freed = false;
    settled.forEach((f) => {
      if (Math.random() > freeChance) return;
      f.rest = false;
      freed = true;
      // speed needed to rise about lift * box height through the water
      f.vy = -f.lift * rand(0.6, 1) * H * f.drag * Math.min(1, push + 0.3);
      f.vx = rand(-1, 1) * 120;
      f.spin = rand(-6, 6);
    });
    if (freed) {
      settled = settled.filter((f) => f.rest);
      rebuildPile();
    }
    start();
  }
  window.addEventListener("scroll", shake, { passive: true });

  /* ---------- animation ---------- */
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    stir *= Math.exp(-CALM * dt);
    if (stir < 0.002) stir = 0;
    let moving = 0;

    // the water moves in slowly drifting eddies: rotating cells that carry
    // flakes around in loops without pushing them into the walls
    const U = stir * SWIRL;
    const kx = (2 * Math.PI) / Math.max(200, W * 0.6);
    const ky = (2 * Math.PI) / 320;
    const p1 = t * 0.35, p2 = -t * 0.25;

    flakes.forEach((f) => {
      if (f.rest) return;
      moving++;

      // where the water wants to carry this flake
      const a = kx * f.x + p1, b = ky * f.y + p2;
      let tx = U * Math.sin(a) * Math.cos(b);
      let ty = -U * (kx / ky) * Math.cos(a) * Math.sin(b);
      // a second, smaller set of eddies so the loops aren't too regular
      const a2 = kx * 2.3 * f.x - p2 * 1.7, b2 = ky * 1.9 * f.y + p1 * 1.3;
      tx += 0.45 * U * Math.sin(a2) * Math.cos(b2);
      ty -= 0.45 * U * (kx / ky) * 1.2 * Math.cos(a2) * Math.sin(b2);

      // sinking: each flake has its own speed, and stirred water holds it up
      ty += (FALL * f.weight / f.drag) * (1 - f.float * stir);
      // a gentle sway even in calm water
      tx += Math.sin(t * 1.1 + f.sway) * 10;
      // soft walls and ceiling: the water near the edges eases flakes away
      if (f.x < 30) tx += (30 - f.x) * 4;
      if (f.x > W - 30) tx -= (f.x - (W - 30)) * 4;
      if (f.y < 40) ty += (40 - f.y) * 4;

      // the flake eases toward the water's motion (light flakes follow it sooner)
      const k = Math.exp(-f.drag * dt);
      f.vx = f.vx * k + tx * (1 - k);
      f.vy = f.vy * k + ty * (1 - k);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.angle += f.spin * dt;
      f.flip += f.flipSpeed * dt;

      // bounce off the walls at scattered spots, so nothing lines up
      if (f.x < 0) { f.x = rand(0, 6); f.vx = Math.abs(f.vx) * rand(0.2, 0.6); }
      if (f.x > W) { f.x = W - rand(0, 6); f.vx = -Math.abs(f.vx) * rand(0.2, 0.6); }
      if (f.y < 0) { f.y = rand(0, 20); f.vy = Math.abs(f.vy) * rand(0.1, 0.5) + rand(0, 30); }

      const c = Math.max(0, Math.min(pile.length - 1, (f.x / COL) | 0));
      if (f.vy > 0 && f.y >= H - 2 - pile[c]) land(f);
    });

    draw();
    if (moving || stir) requestAnimationFrame(frame);
    else running = false; // everything has settled; stop until the next stir
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    flakes.forEach((f) => {
      // a flat flake turning in the light: thin when edge-on, bright when facing you
      const face = Math.cos(f.flip);
      const s = f.size;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.scale(Math.max(0.15, Math.abs(face)), 1);
      ctx.globalAlpha = 0.75 + 0.25 * Math.abs(face);
      ctx.fillStyle = Math.abs(face) > 0.97 ? "#ffffff" : f.color;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    });
  }

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(box);
  else window.addEventListener("resize", resize);
  resize();
})();
