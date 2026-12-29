// main-page.js: background particles and the interactive character
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const clamp = function (v, min, max) { return Math.max(min, Math.min(max, v)); };

  /* ===== 1. Background particles: slow glowing dots that spread out from the left ===== */
  const canvas = document.getElementById("dots");
  const ctx = canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let particles = [];

  function spawn(p, initial) {
    p.x = rand(0, W);
    p.y = rand(0, H);
    // Drift away from a point on the left, plus a little random wobble
    const dx = p.x - W * 0.25;
    const dy = p.y - H * 0.55;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = rand(3, 9);
    p.vx = (dx / dist) * speed + rand(-2, 2);
    p.vy = (dy / dist) * speed + rand(-2, 2);
    p.r = rand(0.5, 1.7);
    p.alpha = rand(0.25, 0.85);
    p.maxLife = rand(10, 22);
    p.life = initial ? rand(0, p.maxLife) : 0;
    p.wobble = rand(0, Math.PI * 2);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = clamp(Math.round((W * H) / 14000), 30, 90);
    particles = [];
    for (let i = 0; i < count; i += 1) {
      const p = {};
      spawn(p, true);
      particles.push(p);
    }
  }

  function drawParticles(dt, t) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";

    particles.forEach(function (p) {
      p.life += dt;
      p.x += (p.vx + Math.sin(t * 0.4 + p.wobble) * 1.5) * dt;
      p.y += (p.vy + Math.cos(t * 0.35 + p.wobble) * 1.5) * dt;

      if (p.life >= p.maxLife || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) {
        spawn(p, false);
      }

      // Fade in and out over the life of each dot
      const fade = Math.sin(Math.PI * (p.life / p.maxLife));
      const a = p.alpha * fade;

      ctx.globalAlpha = a * 0.16;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  /* ===== 2. Character: spring-driven head, eye saccades, typing, breathing ===== */
  const svg = document.getElementById("character");
  const head = document.getElementById("head");
  const eyes = document.getElementById("eyes");
  const eyeL = document.getElementById("eyeL");
  const eyeR = document.getElementById("eyeR");
  const pupilL = document.getElementById("pupilL");
  const pupilR = document.getElementById("pupilR");
  const mouth = document.getElementById("mouth");
  const torso = document.getElementById("torso");
  const armNear = document.getElementById("armNear");
  const handNear = document.getElementById("handNear");
  const handFar = document.getElementById("handFar");
  const fingers = Array.prototype.slice.call(document.querySelectorAll(".finger"));

  let targetX = 0.8; // starts by looking at the monitor
  let targetY = 0.15;
  let targetProx = 0;
  let eyeX = 0;
  let eyeY = 0;
  let headX = 0;
  let headY = 0;
  let headVX = 0;
  let headVY = 0;
  let prox = 0;
  let saccadeX = 0;
  let saccadeY = 0;
  let nextSaccade = 1;
  let lastPointer = -Infinity;
  let nextBlink = 2;

  window.addEventListener("pointermove", function (event) {
    const box = svg.getBoundingClientRect();
    if (!box.width) {
      return;
    }
    const scale = box.width / 500;
    const cx = box.left + 182 * scale;
    const cy = box.top + 116 * scale;
    targetX = clamp((event.clientX - cx) / 300, -1, 1);
    targetY = clamp((event.clientY - cy) / 300, -1, 1);

    // The closer the cursor is to him, the bigger his grin
    const dist = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
    targetProx = clamp(1 - dist / (box.height * 0.9), 0, 1);
    lastPointer = performance.now();
  }, { passive: true });

  function drawCharacter(dt, t, now) {
    // With no mouse movement he glances between the screen and the keyboard
    if (now - lastPointer > 3000) {
      targetX = 0.8;
      targetY = 0.15 + 0.25 * Math.sin(t * 0.7);
      targetProx = 0;
    }

    // Tiny eye jumps (saccades) make the gaze feel alive
    if (!reduceMotion && t >= nextSaccade) {
      saccadeX = rand(-0.08, 0.08);
      saccadeY = rand(-0.06, 0.06);
      nextSaccade = t + rand(0.8, 2.4);
    }

    // Eyes react fast, the head follows with a soft spring (slight overshoot)
    const fast = Math.min(1, dt * 14);
    eyeX += (clamp(targetX + saccadeX, -1, 1) - eyeX) * fast;
    eyeY += (clamp(targetY + saccadeY, -1, 1) - eyeY) * fast;

    const stiffness = 70;
    const damping = 11;
    headVX += ((targetX - headX) * stiffness - headVX * damping) * dt;
    headVY += ((targetY - headY) * stiffness - headVY * damping) * dt;
    headX += headVX * dt;
    headY += headVY * dt;

    prox += (targetProx - prox) * Math.min(1, dt * 4);

    const bob = reduceMotion ? 0 : Math.sin(t * 1.6) * 1;

    head.setAttribute(
      "transform",
      "translate(" + (headX * 3).toFixed(2) + " " + (headY * 2 + bob).toFixed(2) + ") rotate(" + (headX * 3.5).toFixed(2) + " 170 160)"
    );
    eyes.setAttribute("transform", "translate(" + (headX * 0.8).toFixed(2) + " " + (headY * 0.5).toFixed(2) + ")");

    const pupil = "translate(" + (eyeX * 3.4).toFixed(2) + " " + (eyeY * 2.6).toFixed(2) + ")";
    pupilL.setAttribute("transform", pupil);
    pupilR.setAttribute("transform", pupil);

    // Blink every few seconds
    let lid = 1;
    if (!reduceMotion && t >= nextBlink) {
      const phase = (t - nextBlink) / 0.14;
      if (phase >= 1) {
        nextBlink = t + rand(2.5, 5.5);
      } else {
        lid = 1 - 0.9 * Math.sin(Math.PI * phase);
      }
    }
    eyeL.setAttribute("transform", "translate(194 118) scale(1 " + lid.toFixed(3) + ")");
    eyeR.setAttribute("transform", "translate(220 118) scale(1 " + lid.toFixed(3) + ")");

    // Mouth: a smirk that widens as the cursor comes closer
    mouth.setAttribute(
      "d",
      "M194 144 Q208 142 222 141 Q208 " + (151 + prox * 10).toFixed(1) + " 194 144 Z"
    );

    // Breathing, shoulder movement and typing
    const breath = 1 + (reduceMotion ? 0 : Math.sin(t * 1.6) * 0.006);
    torso.setAttribute("transform", "translate(154 344) scale(1 " + breath.toFixed(4) + ") translate(-154 -344)");

    if (!reduceMotion) {
      armNear.setAttribute("transform", "rotate(" + (Math.sin(t * 6) * 0.5).toFixed(2) + " 170 198)");
      fingers.forEach(function (finger, i) {
        const press = Math.max(0, Math.sin(t * 14 + i * 1.7)) * 2.2;
        finger.setAttribute("transform", "translate(0 " + (-press).toFixed(2) + ")");
      });
      handNear.setAttribute("transform", "translate(0 " + (Math.sin(t * 5) * 0.7).toFixed(2) + ")");
      handFar.setAttribute("transform", "translate(0 " + (Math.sin(t * 4.2 + 1) * 0.7).toFixed(2) + ")");
    }
  }

  /* ===== 3. One animation loop for both ===== */
  let rafId = 0;
  let startTime = 0;
  let lastTime = 0;

  function frame(now) {
    if (!startTime) {
      startTime = now;
      lastTime = now;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    const t = (now - startTime) / 1000;
    lastTime = now;

    drawParticles(dt, t);
    drawCharacter(dt, t, now);
    rafId = window.requestAnimationFrame(frame);
  }

  resizeCanvas();

  if (reduceMotion) {
    // One still frame: dots in place and the character looking at the screen
    drawParticles(0, 0);
    eyeX = headX = targetX;
    eyeY = headY = targetY;
    drawCharacter(0.016, 0, 0);
  } else {
    rafId = window.requestAnimationFrame(frame);
  }

  let resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resizeCanvas();
      if (reduceMotion) { drawParticles(0, 0); }
    }, 200);
  });

  // Stop animating while the tab is in the background
  document.addEventListener("visibilitychange", function () {
    if (reduceMotion) {
      return;
    }
    if (document.hidden) {
      window.cancelAnimationFrame(rafId);
    } else {
      startTime = 0;
      nextBlink = 2;
      nextSaccade = 1;
      rafId = window.requestAnimationFrame(frame);
    }
  });
})();

(function () {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* 1. Headline: each word rises into place (script words stay in one piece) */
  const title = document.getElementById("title");
  if (title && !reduce) {
    const nodes = Array.prototype.slice.call(title.childNodes);
    title.textContent = "";
    let index = 0;
    let lastInner = null;

    function addWord(content) {
      const outer = document.createElement("span");
      outer.className = "w";
      const inner = document.createElement("span");
      inner.style.setProperty("--i", String(index));
      index += 1;
      inner.appendChild(content);
      outer.appendChild(inner);
      title.appendChild(outer);
      lastInner = inner;
    }

    nodes.forEach(function (node) {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach(function (token) {
          if (!token) { return; }
          if (/^\s+$/.test(token)) {
            title.appendChild(document.createTextNode(" "));
          } else if (/^[.,;:!?]+$/.test(token) && lastInner) {
            lastInner.appendChild(document.createTextNode(token)); // keep punctuation with its word
          } else {
            addWord(document.createTextNode(token));
          }
        });
      } else {
        addWord(node);
      }
    });
  }

  /* 2. Cursor: soft spotlight in the card and a slight 3D lean of the scene */
  const card = document.querySelector(".card");
  const scene = document.getElementById("character");
  const dock = document.querySelector(".dock");
  const bubbles = Array.prototype.slice.call(document.querySelectorAll(".bubble"));
  let px = 0;
  let py = 0;
  let pending = false;

  function update() {
    pending = false;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--sx", (px - box.left) + "px");
    card.style.setProperty("--sy", (py - box.top) + "px");

    if (!reduce) {
      scene.style.setProperty("--ry", (((px / window.innerWidth) - 0.5) * 2 * 7).toFixed(2));
      scene.style.setProperty("--rx", (-((py / window.innerHeight) - 0.5) * 2 * 4).toFixed(2));
    }

    /* 3. Glass bubbles drift towards the cursor and catch the light */
    const dockBox = dock.getBoundingClientRect();
    const closeToDock = py > dockBox.top - 160 && py < dockBox.bottom + 120;
    bubbles.forEach(function (bubble) {
      const r = bubble.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      const pull = (closeToDock && !reduce) ? Math.max(0, 1 - dist / 190) : 0;
      bubble.style.setProperty("--tx", (dx * 0.14 * pull).toFixed(1) + "px");
      bubble.style.setProperty("--ty", (dy * 0.2 * pull).toFixed(1) + "px");
      if (closeToDock) {
        bubble.style.setProperty("--mx", clamp(((px - r.left) / r.width) * 100, 0, 100).toFixed(0) + "%");
        bubble.style.setProperty("--my", clamp(((py - r.top) / r.height) * 100, 0, 100).toFixed(0) + "%");
      }
      bubble.classList.toggle("near", closeToDock && dist < r.width * 0.55);
    });
  }

  window.addEventListener("pointermove", function (event) {
    px = event.clientX;
    py = event.clientY;
    if (!pending) {
      pending = true;
      window.requestAnimationFrame(update);
    }
  }, { passive: true });

  /* 4. Page change: the card fades out before the next page opens */
  bubbles.forEach(function (bubble) {
    bubble.addEventListener("click", function (event) {
      if (reduce || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
      const target = bubble.href;
      document.body.classList.add("leaving");
      window.setTimeout(function () { window.location.href = target; }, 350);
    });
  });

  // Coming back with the browser Back button should not show a faded page
  window.addEventListener("pageshow", function () {
    document.body.classList.remove("leaving");
  });
})();
