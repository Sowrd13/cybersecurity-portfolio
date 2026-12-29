    (() => {
      const canvas = document.getElementById("universe");
      const ctx = canvas.getContext("2d", { alpha: true });

      const message = {
        main: "السلام عليكم",
        sub: "Peace be upon you",
        direction: "rtl",
        font: '"Amiri", serif',
        isArabic: true
      };

      let width = 0;
      let height = 0;
      let dpr = 1;

      let particles = [];
      let targets = [];
      let bgStars = [];
      let auroras = [];
      let ripples = [];

      let pointer = { x: -2000, y: -2000, vx: 0, vy: 0, active: false };
      let lastTime = 0;
      let elapsed = 0;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const rand = (min, max) => Math.random() * (max - min) + min;

      /* =========================================================================
         1. PRE-RENDERED RETINA RADIAL GLOW SPRITES (60FPS ADDITIVE BLOOM)
         ========================================================================= */
      const SPRITE_SIZE = 64;
      const sprites = {};

      function createGlowSprite(coreHex, midHex, outerHex) {
        const c = document.createElement("canvas");
        c.width = SPRITE_SIZE;
        c.height = SPRITE_SIZE;
        const g = c.getContext("2d");
        const half = SPRITE_SIZE / 2;

        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0.0, "#ffffff");
        grad.addColorStop(0.16, coreHex);
        grad.addColorStop(0.42, midHex);
        grad.addColorStop(0.75, outerHex);
        grad.addColorStop(1.0, "rgba(0, 0, 0, 0)");

        g.fillStyle = grad;
        g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
        return c;
      }

      function initSprites() {
        sprites.cyan = createGlowSprite(
          "rgba(165, 255, 251, 0.95)",
          "rgba(98, 244, 237, 0.42)",
          "rgba(32, 178, 170, 0.06)"
        );
        sprites.mint = createGlowSprite(
          "rgba(195, 255, 224, 0.95)",
          "rgba(131, 255, 193, 0.42)",
          "rgba(45, 212, 191, 0.06)"
        );
        sprites.gold = createGlowSprite(
          "rgba(255, 244, 214, 0.98)",
          "rgba(247, 215, 148, 0.48)",
          "rgba(212, 163, 73, 0.07)"
        );
      }

      /* =========================================================================
         2. RETINA HD VIEWPORT, PARALLAX STARFIELD & AURORA NEBULA LAYERS
         ========================================================================= */
      function resize() {
        // Support full native retina resolution up to 3x DPR
        dpr = Math.min(window.devicePixelRatio || 1, 3);
        width = window.innerWidth;
        height = window.innerHeight;

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        createBackdropLayers();
        buildTextTargets();

        if (particles.length === 0) {
          particles = targets.map((t, i) => makeParticle(t.x, t.y, i, t.isSub));
        } else {
          reconcileParticles();
        }
      }

      function createBackdropLayers() {
        // Multi-depth parallax starfield
        const starCount = Math.min(260, Math.floor((width * height) / 4200));
        bgStars = Array.from({ length: starCount }, () => {
          const depth = rand(0.2, 1.0);
          return {
            x: rand(0, width),
            y: rand(0, height),
            depth,
            size: rand(0.6, 2.1) * depth,
            alpha: rand(0.14, 0.72) * depth,
            phase: rand(0, Math.PI * 2),
            speed: rand(0.4, 1.5),
            isGold: Math.random() < 0.14
          };
        });

        // Subtle drifting cosmic aurora clouds
        auroras = [
          { x: width * 0.35, y: height * 0.44, r: Math.max(width, height) * 0.34, color: "rgba(18, 128, 118, 0.055)", phase: 0 },
          { x: width * 0.65, y: height * 0.48, r: Math.max(width, height) * 0.32, color: "rgba(38, 166, 154, 0.045)", phase: 2.1 },
          { x: width * 0.50, y: height * 0.42, r: Math.max(width, height) * 0.24, color: "rgba(247, 215, 148, 0.025)", phase: 4.2 }
        ];
      }

      /* =========================================================================
         3. SUPERSAMPLED HD TYPOGRAPHY TARGET SAMPLING (RAZOR-SHARP CALLIGRAPHY)
         ========================================================================= */
      function buildTextTargets() {
        const msg = message;
        const sampleScale = 2; // 2x supersampled offscreen rasterization for crisp edges
        const off = document.createElement("canvas");
        off.width = Math.floor(width * sampleScale);
        off.height = Math.floor(height * sampleScale);
        const o = off.getContext("2d", { willReadFrequently: true });
        o.scale(sampleScale, sampleScale);

        const compact = width < 640;
        const mainSize = msg.isArabic
          ? Math.min(compact ? width * 0.145 : width * 0.105, compact ? 74 : 122)
          : Math.min(compact ? width * 0.095 : width * 0.068, compact ? 48 : 84);

        const subSize = msg.sub.includes("آپ")
          ? Math.min(compact ? width * 0.058 : width * 0.036, 34)
          : Math.min(compact ? width * 0.038 : width * 0.022, 23);

        const mainY = height * 0.42;
        const subY = mainY + (compact ? 76 : 108);

        o.clearRect(0, 0, width, height);
        o.textAlign = "center";
        o.textBaseline = "middle";
        o.direction = msg.direction;

        // Render Main Calligraphy in Red Channel (R=255) so we can distinguish main vs sub
        o.fillStyle = "rgb(255, 0, 0)";
        o.font = `700 ${mainSize}px ${msg.font}`;
        o.fillText(msg.main, width / 2, mainY);

        // Render Subtitle in Green Channel (G=255)
        o.fillStyle = "rgb(0, 255, 0)";
        o.font = msg.sub.includes("آپ")
          ? `700 ${subSize}px "Amiri", serif`
          : `400 ${subSize}px "Space Mono", monospace`;
        o.fillText(msg.sub, width / 2, subY);

        const rawW = off.width;
        const rawH = off.height;
        const image = o.getImageData(0, 0, rawW, rawH).data;

        // Fine sampling step in supersampled space
        const step = compact ? 5 : 4;
        const points = [];

        for (let y = 0; y < rawH; y += step) {
          for (let x = 0; x < rawW; x += step) {
            const idx = (y * rawW + x) * 4;
            const r = image[idx];
            const g = image[idx + 1];
            const alpha = image[idx + 3];

            if (alpha > 115) {
              points.push({
                x: x / sampleScale,
                y: y / sampleScale,
                isSub: g > r
              });
            }
          }
        }

        // High-density particle budget: 4,800 - 6,200 luminous particles on desktop
        const maxParticles = compact ? 3200 : 5800;
        if (points.length > maxParticles) {
          for (let i = points.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [points[i], points[j]] = [points[j], points[i]];
          }
          points.length = maxParticles;
        }

        targets = points;
      }

      function makeParticle(tx, ty, index, isSub = false) {
        // Spawn from an organic golden-angle cosmic spiral around the center
        const angle = index * 2.39996 + rand(-0.3, 0.3);
        const radius = rand(40, Math.max(width, height) * 0.55);
        const startX = width / 2 + Math.cos(angle) * radius;
        const startY = height * 0.45 + Math.sin(angle) * radius;

        // Assign luminous color palette: Cyan primary, Emerald Mint secondary, Champagne Gold accents
        const roll = Math.random();
        let spriteType = "cyan";
        if (isSub) {
          spriteType = roll < 0.35 ? "gold" : roll < 0.72 ? "mint" : "cyan";
        } else {
          spriteType = roll < 0.13 ? "gold" : roll < 0.42 ? "mint" : "cyan";
        }

        return {
          x: startX,
          y: startY,
          px: startX,
          py: startY,
          tx,
          ty,
          vx: 0,
          vy: 0,
          sprite: sprites[spriteType],
          spriteType,
          baseSize: isSub ? rand(3.2, 5.2) : rand(3.8, 6.8),
          phase: rand(0, Math.PI * 2),
          driftFreq: rand(0.0015, 0.0032),
          driftAmp: rand(0.45, 1.35),
          delay: rand(0, 0.75),
          isSub
        };
      }

      function reconcileParticles() {
        const needed = targets.length;
        if (needed > particles.length) {
          for (let i = particles.length; i < needed; i++) {
            const t = targets[i];
            particles.push(makeParticle(t.x, t.y, i, t.isSub));
          }
        } else if (needed < particles.length) {
          particles.length = needed;
        }

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const t = targets[i];
          p.tx = t.x;
          p.ty = t.y;
          p.isSub = t.isSub;
          p.delay = rand(0, 0.55);
        }
        elapsed = 0;
      }

      /* =========================================================================
         4. INTERACTIVE SHOCKWAVE RIPPLES & POINTER PHYSICS
         ========================================================================= */
      function spawnRipple(x, y, strong = false) {
        ripples.push({
          x,
          y,
          radius: 8,
          maxRadius: strong ? 240 : 140,
          alpha: strong ? 0.65 : 0.35,
          speed: strong ? 5.5 : 3.8,
          isGold: strong
        });
      }

      /* =========================================================================
         5. MAIN 60FPS RENDERING & HARMONIC SPRING PHYSICS LOOP
         ========================================================================= */
      function renderBackground(timeSec) {
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, width, height);

        // 1. Drifting Aurora Nebulae
        for (const a of auroras) {
          const ax = a.x + Math.sin(timeSec * 0.25 + a.phase) * 45;
          const ay = a.y + Math.cos(timeSec * 0.2 + a.phase) * 28;
          const grad = ctx.createRadialGradient(ax, ay, 0, ax, ay, a.r);
          grad.addColorStop(0, a.color);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }

        // 2. Multi-depth Parallax Starfield
        const offsetX = pointer.active ? (pointer.x - width / 2) * -0.025 : 0;
        const offsetY = pointer.active ? (pointer.y - height / 2) * -0.025 : 0;

        for (const s of bgStars) {
          const twinkle = 0.52 + Math.sin(timeSec * s.speed + s.phase) * 0.42;
          const sx = (s.x + offsetX * s.depth + width) % width;
          const sy = (s.y + offsetY * s.depth + height) % height;

          ctx.fillStyle = s.isGold
            ? `rgba(247, 215, 148, ${s.alpha * twinkle})`
            : `rgba(110, 244, 232, ${s.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function animate(timeMs) {
        if (!lastTime) lastTime = timeMs;
        const dt = Math.min((timeMs - lastTime) / 16.667, 2.2);
        lastTime = timeMs;
        elapsed += dt / 60;
        const timeSec = timeMs * 0.001;

        renderBackground(timeSec);

        // Switch to Additive Blending for Volumetric Optical Bloom
        ctx.globalCompositeOperation = "lighter";

        // 3. Draw & Update Shockwave Ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.radius += r.speed * dt;
          r.alpha *= Math.pow(0.955, dt);

          ctx.strokeStyle = r.isGold
            ? `rgba(247, 215, 148, ${r.alpha})`
            : `rgba(98, 244, 237, ${r.alpha})`;
          ctx.lineWidth = r.isGold ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.stroke();

          // Push particles gently along the expanding shockwave front
          for (let j = 0; j < particles.length; j += 2) {
            const p = particles[j];
            const dx = p.x - r.x;
            const dy = p.y - r.y;
            const dist = Math.hypot(dx, dy);
            if (Math.abs(dist - r.radius) < 22 && dist > 0.1) {
              const push = (r.isGold ? 1.45 : 0.65) * r.alpha * dt;
              p.vx += (dx / dist) * push;
              p.vy += (dy / dist) * push;
            }
          }

          if (r.radius >= r.maxRadius || r.alpha < 0.015) {
            ripples.splice(i, 1);
          }
        }

        // 4. Update & Render Luminous Stardust Particles
        const repulseRadius = width < 640 ? 85 : 125;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.px = p.x;
          p.py = p.y;

          // Subtle harmonic breathing drift once settled so calligraphy feels alive
          const driftX = Math.cos(timeMs * p.driftFreq + p.phase) * p.driftAmp;
          const driftY = Math.sin(timeMs * p.driftFreq * 1.15 + p.phase) * p.driftAmp;

          const targetX = p.tx + driftX;
          const targetY = p.ty + driftY;

          const dx = targetX - p.x;
          const dy = targetY - p.y;

          // Smooth staggered spring attraction
          const spring = elapsed < p.delay ? 0.007 : 0.046;
          p.vx += dx * spring * dt;
          p.vy += dy * spring * dt;

          // Interactive Pointer Repulsion + Magnetic Vortex Swirl
          if (pointer.active) {
            const px = p.x - pointer.x;
            const py = p.y - pointer.y;
            const dist = Math.hypot(px, py);

            if (dist < repulseRadius && dist > 0.1) {
              const norm = (repulseRadius - dist) / repulseRadius;
              const repelForce = norm * norm * 1.65 * dt;
              const swirlForce = norm * 0.42 * dt;

              // Radial repulsion + tangential orbital swirl
              p.vx += ((px / dist) * repelForce) - ((py / dist) * swirlForce);
              p.vy += ((py / dist) * repelForce) + ((px / dist) * swirlForce);
            }
          }

          // Viscous damping
          const damping = Math.pow(0.81, dt);
          p.vx *= damping;
          p.vy *= damping;

          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const speed = Math.hypot(p.vx, p.vy);
          const shimmer = 0.68 + Math.sin(timeMs * 0.0035 + p.phase) * 0.28;
          const drawSize = p.baseSize * (1 + Math.min(speed * 0.06, 0.55));

          // Delicate motion trail when particle is accelerating rapidly
          if (speed > 1.35) {
            ctx.strokeStyle =
              p.spriteType === "gold"
                ? `rgba(247, 215, 148, ${Math.min(0.32, speed * 0.04)})`
                : `rgba(98, 244, 237, ${Math.min(0.32, speed * 0.04)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }

          ctx.globalAlpha = Math.min(1, shimmer);
          ctx.drawImage(
            p.sprite,
            p.x - drawSize * 0.5,
            p.y - drawSize * 0.5,
            drawSize,
            drawSize
          );
        }

        // 5. Delicate Constellation Filaments between nearby stardust nodes
        ctx.lineWidth = 0.55;
        for (let i = 0; i < particles.length - 18; i += 14) {
          const a = particles[i];
          const b = particles[i + 11];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 26) {
            const lineAlpha = (1 - dist / 26) * 0.22;
            ctx.strokeStyle = `rgba(131, 255, 193, ${lineAlpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        ctx.globalAlpha = 1;
        if (!reducedMotion) {
          requestAnimationFrame(animate);
        }
      }

      /* =========================================================================
         6. POINTER & RESIZE INTERACTION HANDLERS
         ========================================================================= */
      let lastRippleTime = 0;
      canvas.addEventListener("pointermove", (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;

        const now = performance.now();
        if (now - lastRippleTime > 160) {
          spawnRipple(e.clientX, e.clientY, false);
          lastRippleTime = now;
        }
      });

      canvas.addEventListener("pointerdown", (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        spawnRipple(e.clientX, e.clientY, true);
      });

      canvas.addEventListener("pointerleave", () => {
        pointer.active = false;
      });

      window.addEventListener("resize", resize);

      // Boot sequence once Google Fonts (Amiri & Space Mono) are loaded
      initSprites();
      document.fonts.ready.then(() => {
        resize();
        if (reducedMotion) {
          renderBackground(0);
          ctx.globalCompositeOperation = "lighter";
          particles.forEach((p) => {
            p.x = p.tx;
            p.y = p.ty;
            ctx.drawImage(p.sprite, p.x - p.baseSize * 0.5, p.y - p.baseSize * 0.5, p.baseSize, p.baseSize);
          });
        } else {
          requestAnimationFrame(animate);
        }
      });
    })();
  

    (function () {
      "use strict";
      var NEXT = "main.html";
      var button = document.getElementById("enter");
      var done = false;
      var timers = [];

      function go() {
        if (done) { return; }
        done = true;
        timers.forEach(clearTimeout);
        try { sessionStorage.setItem("salaamSeen", "1"); } catch (e) {}
        document.body.classList.add("leaving");
        var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setTimeout(function () { window.location.href = NEXT; }, reduce ? 0 : 700);
      }

      // After the words have formed, the button invites the visitor in; the page also moves on by itself
      timers.push(setTimeout(function () {
        button.textContent = "Enter portfolio \u2192";
        button.classList.add("ready");
      }, 3600));
      timers.push(setTimeout(go, 8000));

      button.addEventListener("click", go);
      document.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === "Escape") { go(); }
      });
    })();
  
