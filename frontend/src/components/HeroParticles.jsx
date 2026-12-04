import { useEffect, useRef } from "react";

const TAU = Math.PI * 2;

const BLUE_TONES = [
  [224, 242, 254],
  [186, 230, 253],
  [147, 197, 253],
  [125, 211, 252],
  [191, 219, 254],
  [255, 255, 255],
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createSprite([r, g, b]) {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  const center = size / 2;

  const glow = ctx.createRadialGradient(center, center, 0, center, center, center);
  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.08, `rgba(${r}, ${g}, ${b}, 0.95)`);
  glow.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.34)`);
  glow.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.08)`);
  glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  return canvas;
}

function makeParticle(width, height, toneCount) {
  const anchorX = Math.random() * width;
  const anchorY = Math.random() * height;

  return {
    anchorX,
    anchorY,
    x: anchorX,
    y: anchorY,
    vx: 0,
    vy: 0,
    size: 0.7 + Math.random() * 3.1,
    alpha: 0.35 + Math.random() * 0.5,
    phase: Math.random() * TAU,
    twinkle: 0.6 + Math.random() * 1.9,
    drift: 5 + Math.random() * 16,
    driftSpeed: 0.08 + Math.random() * 0.18,
    driftPhase: Math.random() * TAU,
    sprite: Math.floor(Math.random() * toneCount),
    renderAlpha: 0,
    renderSize: 0,
  };
}

function HeroParticles() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const host = canvas.parentElement;
    if (!host) return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const sprites = BLUE_TONES.map(createSprite);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const dprLimit = 2;
    const idleDelay = 650;

    let width = 0;
    let height = 0;
    let particles = [];
    let rafId = 0;
    let running = true;
    let lastTime = 0;
    let resizeTimer = 0;

    const pointer = {
      x: 0,
      y: 0,
      active: false,
      movedAt: 0,
    };

    function buildParticles() {
      const density = coarsePointer ? 17000 : 10500;
      const count = clamp(
        Math.round((width * height) / density),
        coarsePointer ? 34 : 55,
        coarsePointer ? 80 : 115
      );
      particles = Array.from({ length: count }, () =>
        makeParticle(width, height, sprites.length)
      );
    }

    function resize() {
      const rect = host.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));

      if (nextWidth === width && nextHeight === height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, dprLimit);
      width = nextWidth;
      height = nextHeight;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      buildParticles();
    }

    function scheduleResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 140);
    }

    function localPoint(event) {
      const rect = host.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    }

    function activatePointer(event) {
      if (event.pointerType === "touch") return;

      const point = localPoint(event);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.active = true;
      pointer.movedAt = performance.now();
    }

    function handlePointerLeave() {
      pointer.active = false;
    }

    function drawFrame(now) {
      if (!running) return;

      const delta = lastTime
        ? Math.min(2.4, (now - lastTime) / 16.6667)
        : 1;
      lastTime = now;

      const t = now * 0.001;
      const attractRadius = clamp(Math.min(width, height) * 0.24, 120, 220);
      const pointerActive =
        pointer.active && !reduceMotion && now - pointer.movedAt < idleDelay;
      const linkDistance = 105;
      const linkDistanceSq = linkDistance * linkDistance;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i];
        const driftX =
          particle.anchorX +
          Math.cos(t * particle.driftSpeed + particle.driftPhase) *
            particle.drift;
        const driftY =
          particle.anchorY +
          Math.sin(t * particle.driftSpeed * 1.3 + particle.driftPhase) *
            particle.drift;

        let boost = 0;

        if (pointerActive) {
          const dx = pointer.x - particle.x;
          const dy = pointer.y - particle.y;
          const distance = Math.hypot(dx, dy) || 1;

          if (distance < attractRadius) {
            const influence = 1 - distance / attractRadius;
            boost = influence;

            const pull = influence * influence * 0.055;
            particle.vx += (dx / distance) * pull * delta;
            particle.vy += (dy / distance) * pull * delta;
          }
        }

        particle.vx += (driftX - particle.x) * 0.0022 * delta;
        particle.vy += (driftY - particle.y) * 0.0022 * delta;

        const damping = Math.pow(0.9, delta);
        particle.vx *= damping;
        particle.vy *= damping;

        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;

        if (particle.x < 0) {
          particle.x = 0;
          particle.vx *= -0.2;
        } else if (particle.x > width) {
          particle.x = width;
          particle.vx *= -0.2;
        }

        if (particle.y < 0) {
          particle.y = 0;
          particle.vy *= -0.2;
        } else if (particle.y > height) {
          particle.y = height;
          particle.vy *= -0.2;
        }

        const flicker = 0.5 + 0.5 * Math.sin(t * particle.twinkle + particle.phase);
        particle.renderAlpha = clamp(
          particle.alpha * (0.4 + 0.6 * flicker) + boost * 0.35,
          0,
          1
        );
        particle.renderSize = particle.size * (1 + boost * 0.55) * 7;
      }

      ctx.strokeStyle = "rgba(186, 230, 253, 1)";
      ctx.lineWidth = 0.6;

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];

        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distanceSq = dx * dx + dy * dy;

          if (distanceSq > linkDistanceSq) continue;

          const opacity =
            (1 - Math.sqrt(distanceSq) / linkDistance) * 0.16;

          ctx.globalAlpha = opacity;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i];
        const size = particle.renderSize;

        ctx.globalAlpha = particle.renderAlpha;
        ctx.drawImage(
          sprites[particle.sprite],
          particle.x - size / 2,
          particle.y - size / 2,
          size,
          size
        );
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      rafId = window.requestAnimationFrame(drawFrame);
    }

    function handleVisibility() {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        lastTime = 0;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleResize);
      observer.observe(host);
    }

    resize();
    rafId = window.requestAnimationFrame(drawFrame);

    host.addEventListener("pointerenter", activatePointer, {
      passive: true,
    });
    host.addEventListener("pointermove", activatePointer, {
      passive: true,
    });
    host.addEventListener("pointerleave", handlePointerLeave, {
      passive: true,
    });
    host.addEventListener("pointercancel", handlePointerLeave, {
      passive: true,
    });
    window.addEventListener("resize", scheduleResize);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      running = false;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      if (observer) observer.disconnect();
      host.removeEventListener("pointerenter", activatePointer);
      host.removeEventListener("pointermove", activatePointer);
      host.removeEventListener("pointerleave", handlePointerLeave);
      host.removeEventListener("pointercancel", handlePointerLeave);
      window.removeEventListener("resize", scheduleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="hero-particles"
      aria-hidden="true"
    />
  );
}

export default HeroParticles;
