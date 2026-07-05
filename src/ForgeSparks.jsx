import { useEffect, useRef } from 'react';

/**
 * ForgeSparks — a "Digital Blacksmith / Forge" particle system on an HTML5 canvas.
 *
 * Two effects:
 *   1. Ambient Embers — glowing neon-green particles drift slowly upward from the
 *      bottom of the container with a gentle horizontal "wind", varying opacity,
 *      a shadowBlur glow, and a fade-out before they reach the top.
 *   2. The Hammer Strike — an aggressive particle explosion (30–50 fast sparks)
 *      fired from an exact point, with simulated gravity + friction so the sparks
 *      shoot out hard, arc over, fall, and fade — like a hammer hitting an anvil.
 *
 * Usage:
 *   import ForgeSparks, { triggerHammerStrike } from './ForgeSparks';
 *
 *   // Mount once (e.g. as the first child of your Hero section, which should be
 *   // position: relative so the ambient embers fill it):
 *   <section className="hero" style={{ position: 'relative', overflow: 'hidden' }}>
 *     <ForgeSparks />
 *     ...hero content...
 *   </section>
 *
 *   // Fire a strike from any primary CTA button:
 *   <button className="btn-primary" onClick={triggerHammerStrike}>Start your project</button>
 *   // (also works on onMouseEnter — the handler reads the event's coordinates)
 */

// Brand "ember" lime — matches --ember / --ember-bright in the site's CSS.
const EMBER_COLORS = ['#ccf24d', '#d8ff5c'];
const STRIKE_EVENT = 'forgesparks:strike';

/**
 * Fire a hammer-strike explosion. Bind directly to onClick / onMouseEnter:
 *   <button onClick={triggerHammerStrike}>…</button>
 * or call imperatively with explicit page coordinates:
 *   triggerHammerStrike(x, y)
 */
export function triggerHammerStrike(xOrEvent, maybeY) {
  let x;
  let y;

  if (xOrEvent && typeof xOrEvent === 'object') {
    // A DOM/React event — explode from the middle of the target element so the
    // sparks always originate from the button itself, not the cursor's pixel.
    const target = xOrEvent.currentTarget || xOrEvent.target;
    if (target && target.getBoundingClientRect) {
      const rect = target.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    } else {
      x = xOrEvent.clientX ?? window.innerWidth / 2;
      y = xOrEvent.clientY ?? window.innerHeight / 2;
    }
  } else {
    x = xOrEvent;
    y = maybeY;
  }

  window.dispatchEvent(new CustomEvent(STRIKE_EVENT, { detail: { x, y } }));
}

export default function ForgeSparks({
  colors = EMBER_COLORS,
  // Roughly how many ambient embers to keep alive per 1000px of width. "A few".
  emberDensity = 14,
  sparkCount = [30, 50], // [min, max] sparks per hammer strike
}) {
  const emberCanvasRef = useRef(null);
  const strikeCanvasRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const emberCanvas = emberCanvasRef.current;
    const strikeCanvas = strikeCanvasRef.current;
    const emberCtx = emberCanvas.getContext('2d');
    const strikeCtx = strikeCanvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let embers = [];
    const sparks = [];
    let rafId = null;
    let wind = 0;

    const pick = (arr) => arr[(Math.random() * arr.length) | 0];
    const rand = (min, max) => min + Math.random() * (max - min);

    // Size the ambient-ember canvas to its parent (the Hero), the strike canvas
    // to the full viewport (strikes can fire from anywhere on screen).
    function fit(canvas, w, h) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    function resize() {
      const parent = emberCanvas.parentElement;
      const pw = parent ? parent.clientWidth : window.innerWidth;
      const ph = parent ? parent.clientHeight : window.innerHeight;
      fit(emberCanvas, pw, ph);
      fit(strikeCanvas, window.innerWidth, window.innerHeight);

      const targetCount = Math.max(6, Math.round((pw / 1000) * emberDensity));
      embers = [];
      for (let i = 0; i < targetCount; i++) {
        embers.push(makeEmber(pw, ph, true));
      }
    }

    // --- Ambient Embers -----------------------------------------------------
    function makeEmber(w, h, scatter) {
      return {
        x: Math.random() * w,
        // On first spawn scatter up the whole column; afterwards start at the
        // bottom edge and rise.
        y: scatter ? Math.random() * h : h + rand(0, 40),
        vy: -rand(0.25, 0.8), // drift upward
        drift: rand(-0.4, 0.4), // personal horizontal bias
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

      wind = Math.sin(Date.now() * 0.0002) * 0.35;

      for (let i = 0; i < embers.length; i++) {
        const p = embers[i];
        p.wobble += p.wobbleSpeed;
        p.y += p.vy;
        p.x += p.drift + wind + Math.sin(p.wobble) * 0.3;

        // Fade out over the top ~30% of the travel so embers never hard-cut at
        // the top edge.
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

    // --- The Hammer Strike --------------------------------------------------
    function strike(x, y) {
      const [min, max] = sparkCount;
      const n = Math.round(rand(min, max));
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rand(4, 11); // fast, aggressive burst
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(1, 3), // bias slightly upward on launch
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
        s.vx *= FRICTION; // air resistance
        s.vy *= FRICTION;
        s.vy += GRAVITY; // pulled down like debris off the anvil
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

    // --- Shared loop --------------------------------------------------------
    function loop() {
      const parent = emberCanvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;

      if (!prefersReducedMotion) stepEmbers(w, h);
      stepSparks();

      // Keep running while there's anything to animate.
      if (!prefersReducedMotion || sparks.length) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function onStrike(e) {
      if (prefersReducedMotion) return;
      strike(e.detail.x, e.detail.y);
    }

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener(STRIKE_EVENT, onStrike);
    if (!prefersReducedMotion) loop();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener(STRIKE_EVENT, onStrike);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [colors, emberDensity, sparkCount]);

  return (
    <>
      {/* Ambient embers — fills the positioned parent (your Hero), sits behind content. */}
      <canvas
        ref={emberCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />
      {/* Hammer-strike sparks — full-viewport overlay above everything. */}
      <canvas
        ref={strikeCanvasRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: 9998,
        }}
      />
    </>
  );
}
