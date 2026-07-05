/**
 * ForgeSparks (vanilla) — the "Digital Blacksmith / Forge" particle system,
 * ported from ForgeSparks.jsx so it runs directly on the vanilla Vite site.
 *
 *   1. Ambient Embers  — glowing neon-green particles drift up from the bottom of
 *                        the Hero, with wind, varying opacity, a shadowBlur glow,
 *                        and a fade-out before they reach the top.
 *   2. The Hammer Strike — a 30–50 spark explosion fired from a CTA button, with
 *                        simulated gravity + friction so sparks shoot out hard,
 *                        arc over, fall, and fade — like a hammer on an anvil.
 *
 * Bound automatically to the primary CTAs on the page (see CTA_SELECTOR).
 */

// Brand "ember" lime — matches --ember / --ember-bright in styles.css.
const EMBER_COLORS = ['#ccf24d', '#d8ff5c'];
// Primary Call-to-Action buttons that should throw sparks when clicked.
const CTA_SELECTOR =
  '.btn-primary, .nav-cta, .btn-card-ember, .btn-card, .form-submit';

const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export function initForgeSparks({
  colors = EMBER_COLORS,
  emberDensity = 14, // ambient embers per 1000px of hero width ("a few")
  sparkCount = [30, 50], // [min, max] per hammer strike
} = {}) {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // --- Canvases -------------------------------------------------------------
  // Ambient embers live inside the Hero (which is position:relative; overflow:hidden),
  // so they're clipped to the hero and sit behind the content.
  const emberCanvas = document.createElement('canvas');
  emberCanvas.setAttribute('aria-hidden', 'true');
  Object.assign(emberCanvas.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '0',
  });
  hero.insertBefore(emberCanvas, hero.firstChild);

  // Hammer sparks draw on a full-viewport fixed overlay above everything.
  const strikeCanvas = document.createElement('canvas');
  strikeCanvas.setAttribute('aria-hidden', 'true');
  Object.assign(strikeCanvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9998',
  });
  document.body.appendChild(strikeCanvas);

  const emberCtx = emberCanvas.getContext('2d');
  const strikeCtx = strikeCanvas.getContext('2d');

  let embers = [];
  const sparks = [];
  let rafId = null;

  function fit(canvas, w, h) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }

  function resize() {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    fit(emberCanvas, w, h);
    fit(strikeCanvas, window.innerWidth, window.innerHeight);

    const count = Math.max(6, Math.round((w / 1000) * emberDensity));
    embers = [];
    for (let i = 0; i < count; i++) embers.push(makeEmber(w, h, true));
  }

  // --- Ambient Embers -------------------------------------------------------
  function makeEmber(w, h, scatter) {
    return {
      x: Math.random() * w,
      y: scatter ? Math.random() * h : h + rand(0, 40),
      vy: -rand(0.25, 0.8),
      drift: rand(-0.4, 0.4),
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: rand(0.005, 0.02),
      radius: rand(1, 3),
      baseAlpha: rand(0.25, 0.9),
      color: pick(colors),
    };
  }

  function stepEmbers(w, h) {
    emberCtx.clearRect(0, 0, emberCanvas.width, emberCanvas.height);
    emberCtx.save();
    emberCtx.scale(dpr, dpr);
    emberCtx.globalCompositeOperation = 'lighter';

    const wind = Math.sin(Date.now() * 0.0002) * 0.35;

    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      p.wobble += p.wobbleSpeed;
      p.y += p.vy;
      p.x += p.drift + wind + Math.sin(p.wobble) * 0.3;

      const topFade = Math.min(1, p.y / (h * 0.3));
      const alpha = p.baseAlpha * topFade;

      if (p.y + p.radius < 0 || alpha <= 0.01) {
        embers[i] = makeEmber(w, h, false);
        continue;
      }

      emberCtx.beginPath();
      emberCtx.globalAlpha = alpha;
      emberCtx.fillStyle = p.color;
      emberCtx.shadowColor = p.color;
      emberCtx.shadowBlur = 12;
      emberCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      emberCtx.fill();
    }
    emberCtx.restore();
  }

  // --- The Hammer Strike ----------------------------------------------------
  function strike(x, y) {
    const [min, max] = sparkCount;
    const n = Math.round(rand(min, max));
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(4, 11);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(1, 3),
        radius: rand(1.5, 3.5),
        life: 1,
        decay: rand(0.012, 0.03),
        color: pick(colors),
      });
    }
    if (!rafId) loop();
  }

  function stepSparks() {
    strikeCtx.clearRect(0, 0, strikeCanvas.width, strikeCanvas.height);
    strikeCtx.save();
    strikeCtx.scale(dpr, dpr);
    strikeCtx.globalCompositeOperation = 'lighter';

    const GRAVITY = 0.22;
    const FRICTION = 0.9;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vx *= FRICTION;
      s.vy *= FRICTION;
      s.vy += GRAVITY;
      s.x += s.vx;
      s.y += s.vy;
      s.life -= s.decay;

      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      strikeCtx.beginPath();
      strikeCtx.globalAlpha = Math.max(0, s.life);
      strikeCtx.fillStyle = s.color;
      strikeCtx.shadowColor = s.color;
      strikeCtx.shadowBlur = 10;
      strikeCtx.arc(s.x, s.y, s.radius * s.life, 0, Math.PI * 2);
      strikeCtx.fill();
    }
    strikeCtx.restore();
  }

  // --- Shared loop ----------------------------------------------------------
  function loop() {
    if (!prefersReducedMotion) stepEmbers(hero.clientWidth, hero.clientHeight);
    stepSparks();
    if (!prefersReducedMotion || sparks.length) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  // --- Wiring ---------------------------------------------------------------
  resize();
  window.addEventListener('resize', resize);

  // Fire a strike from the center of any primary CTA (works for click or hover).
  document.querySelectorAll(CTA_SELECTOR).forEach((btn) => {
    btn.addEventListener('click', () => {
      if (prefersReducedMotion) return;
      const rect = btn.getBoundingClientRect();
      strike(rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
  });

  if (!prefersReducedMotion) loop();
}

initForgeSparks();
