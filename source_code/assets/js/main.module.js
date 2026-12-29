/*
  Liquid-glass 3D bubbles for the dock.
  Adapted from the supplied "3D Liquid Bubbles" demo (GLSL wobble and thin-film rim shaders, per-letter spring physics).
  Needs Three.js r160. The brief requires instructor approval for libraries, so ask before submitting.
  If Three.js or WebGL is not available, the CSS glass bubbles keep working.
*/
(async function () {
  "use strict";

  const dock = document.querySelector(".dock");
  const canvas = document.getElementById("dock-gl");
  if (!dock || !canvas) { return; }

  const anchors = Array.prototype.slice.call(dock.querySelectorAll(".bubble"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let THREE;
  try {
    THREE = await import("https://unpkg.com/three@0.160.0/build/three.module.js");
  } catch (error) {
    return; // offline or blocked: keep the CSS bubbles
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (error) {
    return; // no WebGL: keep the CSS bubbles
  }
  renderer.setClearColor(0x000000, 0);

  try { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } } catch (error) { /* ignore */ }

  const PX = 60;                 // pixels per world unit
  const CAM_Z = 8;
  const BASE_W = 2.44 * PX;      // width in px of an unscaled droplet

  const tint = {
    core: new THREE.Color("#13151f"),
    topRim: new THREE.Color("#a5d8ff"),
    bottomRim: new THREE.Color("#d8b4fe"),
    accentRim: new THREE.Color("#fde68a")
  };

  const vertexShader = /* glsl */`
    uniform float uTime;
    uniform float uHover;
    uniform vec3 uCursorLocal;
    uniform float uSeed;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying float vRipple;
    void main() {
      vec3 pos = position;
      float w1 = sin(pos.x * 2.4 + uTime * 1.45 + uSeed) * cos(pos.y * 2.8 - uTime * 1.15);
      float w2 = sin(pos.y * 3.6 - uTime * 1.9 + uSeed * 1.7) * 0.6;
      float w3 = cos(pos.z * 2.5 + uTime * 1.3 - uSeed) * 0.5;
      float organic = (w1 + w2 + w3) * (0.042 + uHover * 0.025);
      float distToCursor = distance(pos.xy, uCursorLocal.xy);
      float cursorWave = sin(distToCursor * 9.0 - uTime * 7.5) * exp(-distToCursor * 1.8) * uHover * 0.065;
      vec3 displaced = pos + normal * (organic + cursorWave);
      vRipple = organic + cursorWave;
      vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
      vViewPos = -mvPosition.xyz;
      vNormalView = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const fragmentShader = /* glsl */`
    uniform vec3 uCoreColor;
    uniform vec3 uTopRimColor;
    uniform vec3 uBottomRimColor;
    uniform vec3 uAccentRimColor;
    uniform float uHover;
    uniform float uTime;
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying float vRipple;
    void main() {
      vec3 N = normalize(vNormalView);
      vec3 V = normalize(vViewPos);
      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.75);
      float crispRim = pow(1.0 - ndotv, 5.2);
      float verticalGrad = smoothstep(-0.65, 0.65, N.y);
      float sideWave = 0.5 + 0.5 * sin(N.x * 3.2 + uTime * 0.8 + vRipple * 8.0);
      vec3 bottomIridescence = mix(uBottomRimColor, uAccentRimColor, sideWave * 0.55);
      vec3 rimTint = mix(bottomIridescence, uTopRimColor, verticalGrad);
      vec3 lightDir = normalize(vec3(-0.35, 0.85, 0.55));
      float spec = pow(max(dot(reflect(-lightDir, N), V), 0.0), 26.0) * 0.24;
      vec3 col = uCoreColor * (0.85 + 0.25 * ndotv);
      col += rimTint * fresnel * (0.72 + uHover * 0.28);
      col += mix(rimTint, vec3(1.0), 0.35) * crispRim * (0.55 + uHover * 0.25);
      col += vec3(0.85, 0.92, 1.0) * spec;
      float alpha = mix(0.46, 0.94, fresnel) + uHover * 0.04;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
    }
  `;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, CAM_Z);
  const raycaster = new THREE.Raycaster();

  /* One crisp texture per letter so each letter can float on its own */
  function glyphTexture(char) {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 200;
    const g = c.getContext("2d");
    g.font = "500 108px Inter, Outfit, -apple-system, BlinkMacSystemFont, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(224, 231, 255, 0.35)";
    g.shadowBlur = 12;
    g.fillStyle = "#e5e7eb";
    g.fillText(char, c.width / 2, c.height / 2 + 4);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  const items = anchors.map(function (anchor, idx) {
    const word = anchor.getAttribute("data-word") || anchor.textContent.trim();
    const root = new THREE.Group();
    scene.add(root);

    const geometry = new THREE.SphereGeometry(1.0, 64, 48);
    geometry.scale(1.22, 0.68, 0.72);

    const uniforms = {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uCursorLocal: { value: new THREE.Vector3(99, 99, 0) },
      uSeed: { value: idx * 2.15 },
      uCoreColor: { value: tint.core.clone() },
      uTopRimColor: { value: tint.topRim.clone() },
      uBottomRimColor: { value: tint.bottomRim.clone() },
      uAccentRimColor: { value: tint.accentRim.clone() }
    };

    const droplet = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: vertexShader, fragmentShader: fragmentShader, uniforms: uniforms, transparent: true, depthWrite: false
    }));
    droplet.renderOrder = 2;
    root.add(droplet);

    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.55), new THREE.MeshBasicMaterial({ visible: false }));
    root.add(hit);

    const letterGroup = new THREE.Group();
    root.add(letterGroup);

    const chars = word.split("");
    const spacing = word.length > 6 ? 0.175 : 0.215;
    const total = (chars.length - 1) * spacing;
    const letters = chars.map(function (ch, i) {
      const material = new THREE.MeshBasicMaterial({ map: glyphTexture(ch), transparent: true, depthWrite: false, color: new THREE.Color("#dde3ee") });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), material);
      const homeX = -total / 2 + i * spacing;
      mesh.position.set(homeX, 0, 0.08);
      mesh.renderOrder = 1;
      letterGroup.add(mesh);
      return {
        mesh: mesh, material: material, homeX: homeX,
        pos: new THREE.Vector3(homeX, 0, 0.08), vel: new THREE.Vector3(),
        rot: new THREE.Vector3(), rotVel: new THREE.Vector3(), phase: i * 0.85 + idx * 1.7
      };
    });

    return { root: root, droplet: droplet, hit: hit, uniforms: uniforms, letters: letters, letterGroup: letterGroup, hover: 0, seed: idx * 2.15 };
  });

  /* Size and place everything from the real page layout, so it fits on every screen */
  let width = 0;
  let height = 0;
  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) { return; }
    width = box.width;
    height = box.height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = (2 * Math.atan((height / PX) / (2 * CAM_Z)) * 180) / Math.PI;
    camera.updateProjectionMatrix();

    anchors.forEach(function (anchor, i) {
      const r = anchor.getBoundingClientRect();
      const cx = r.left - box.left + r.width / 2;
      const cy = r.top - box.top + r.height / 2;
      const scale = r.width / BASE_W;
      items[i].root.position.set((cx - width / 2) / PX, -(cy - height / 2) / PX, 0);
      items[i].root.scale.setScalar(scale);
      items[i].letterGroup.scale.setScalar(scale < 0.8 ? 1.1 : 1);
    });
    scene.updateMatrixWorld(true);
    if (!running) { renderer.render(scene, camera); }
  }

  /* Cursor and physics */
  const mouse = new THREE.Vector2(99, 99);
  const worldCursor = new THREE.Vector3(99, 99, 0);
  const prevCursor = new THREE.Vector3(99, 99, 0);
  const cursorVelocity = new THREE.Vector3();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();
  const local = new THREE.Vector3();
  const white = new THREE.Color("#ffffff");
  const grey = new THREE.Color("#d8dee9");

  window.addEventListener("pointermove", function (event) {
    const box = canvas.getBoundingClientRect();
    if (!box.width) { return; }
    mouse.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    mouse.y = -(((event.clientY - box.top) / box.height) * 2 - 1);
  }, { passive: true });
  document.addEventListener("pointerleave", function () { mouse.set(99, 99); });

  function update(dt, t) {
    raycaster.setFromCamera(mouse, camera);
    if (raycaster.ray.intersectPlane(plane, hitPoint)) {
      prevCursor.copy(worldCursor);
      worldCursor.copy(hitPoint);
      cursorVelocity.subVectors(worldCursor, prevCursor).clampLength(0, 0.35);
    }

    const hits = raycaster.intersectObjects(items.map(function (it) { return it.hit; }), false);
    const hovered = hits.length ? items.findIndex(function (it) { return it.hit === hits[0].object; }) : -1;

    items.forEach(function (item, idx) {
      item.hover = THREE.MathUtils.lerp(item.hover, idx === hovered ? 1 : 0, 0.1);
      item.droplet.rotation.z = Math.sin(t * 0.7 + item.seed) * 0.045;
      item.droplet.rotation.y = Math.cos(t * 0.55 + item.seed) * 0.08;

      local.copy(worldCursor);
      item.root.worldToLocal(local);
      item.uniforms.uTime.value = t;
      item.uniforms.uHover.value = item.hover;
      item.uniforms.uCursorLocal.value.copy(local);

      item.letters.forEach(function (letter) {
        const idleX = Math.cos(t * 1.25 + letter.phase) * 0.012;
        const idleY = Math.sin(t * 1.65 + letter.phase) * 0.022;
        const idleRoll = Math.sin(t * 1.1 + letter.phase) * 0.035;
        const targetX = letter.homeX + idleX;
        const targetY = idleY;

        const dx = letter.pos.x - local.x;
        const dy = letter.pos.y - local.y;
        const dist = Math.hypot(dx, dy);
        const radius = 0.62;

        if (dist < radius) {
          const fall = Math.pow(1 - dist / radius, 2);
          const safe = Math.max(dist, 0.04);
          letter.vel.x += (dx / safe) * 0.018 * fall + cursorVelocity.x * 0.14 * fall;
          letter.vel.y += (dy / safe) * 0.018 * fall + cursorVelocity.y * 0.14 * fall;
          letter.vel.z += 0.014 * fall;
          letter.rotVel.y += (dx * 0.35 + cursorVelocity.x * 1.4) * fall * 0.18;
          letter.rotVel.x += (-dy * 0.35 - cursorVelocity.y * 1.4) * fall * 0.18;
          letter.rotVel.z += cursorVelocity.x * -0.9 * fall * 0.16;
          letter.material.color.lerp(white, 0.18);
        } else {
          letter.material.color.lerp(grey, 0.08);
        }

        letter.vel.x = (letter.vel.x + (targetX - letter.pos.x) * 0.085) * 0.84;
        letter.vel.y = (letter.vel.y + (targetY - letter.pos.y) * 0.085) * 0.84;
        letter.vel.z = (letter.vel.z + (0.08 - letter.pos.z) * 0.085) * 0.84;
        letter.pos.add(letter.vel);
        letter.pos.x = THREE.MathUtils.clamp(letter.pos.x, letter.homeX - 0.14, letter.homeX + 0.14);
        letter.pos.y = THREE.MathUtils.clamp(letter.pos.y, -0.22, 0.22);
        letter.pos.z = THREE.MathUtils.clamp(letter.pos.z, 0.02, 0.24);

        letter.rotVel.x = (letter.rotVel.x - letter.rot.x * 0.09) * 0.82;
        letter.rotVel.y = (letter.rotVel.y - letter.rot.y * 0.09) * 0.82;
        letter.rotVel.z = (letter.rotVel.z + (idleRoll - letter.rot.z) * 0.09) * 0.82;
        letter.rot.add(letter.rotVel);

        letter.mesh.position.copy(letter.pos);
        letter.mesh.rotation.set(letter.rot.x, letter.rot.y, letter.rot.z);
      });
    });

    cursorVelocity.multiplyScalar(0.8);
    renderer.render(scene, camera);
  }

  /* Run only while the dock is on screen and the tab is visible */
  let running = false;
  let rafId = 0;
  let last = 0;
  let onScreen = true;

  function loop(now) {
    if (!running) { return; }
    rafId = window.requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt, now / 1000);
  }
  function start() {
    if (running || reduceMotion || !onScreen || document.hidden) { return; }
    running = true;
    last = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    window.cancelAnimationFrame(rafId);
  }

  layout();
  renderer.render(scene, camera);
  dock.classList.add("gl"); // the 3D bubbles are ready: hide the CSS glass

  if ("ResizeObserver" in window) { new ResizeObserver(layout).observe(dock); }
  window.addEventListener("resize", layout);
  document.addEventListener("visibilitychange", function () { if (document.hidden) { stop(); } else { start(); } });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) { start(); } else { stop(); }
    }).observe(dock);
  }
  start();
})();
