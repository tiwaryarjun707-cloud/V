import { useEffect, useRef } from 'react';
import type { AppTheme, ParticleDensity } from '../types/vplatform';
import { computeParticleCount } from '../utils/vlogic';

interface ParticleFieldProps {
  theme: AppTheme;
  density: ParticleDensity;
  reducedMotion: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  colorIndex: number;
}

export function ParticleField({ theme, density, reducedMotion }: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const effectiveReduced = reducedMotion || systemReduced;
    const isMobile = window.innerWidth < 768;
    const isRoyal = theme === 'royal';
    const count = computeParticleCount({
      density,
      isMobile,
      reducedMotion: effectiveReduced,
      isRoyal,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    if (count === 0) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      return;
    }

    const palette = isRoyal
      ? ['rgba(212, 175, 55, ', 'rgba(192, 198, 209, ', 'rgba(184, 138, 46, ']
      : ['rgba(59, 130, 246, ', 'rgba(139, 92, 246, ', 'rgba(226, 232, 240, '];

    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * (isRoyal ? 0.16 : 0.24),
      vy: (Math.random() - 0.5) * (isRoyal ? 0.18 : 0.22) - (isRoyal ? 0.08 : 0),
      r: isRoyal ? 1.1 + Math.random() * 2.1 : 0.9 + Math.random() * 1.9,
      alpha: 0.22 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      colorIndex: Math.floor(Math.random() * palette.length),
    }));

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.2);
      lastTime = now;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.phase += 0.015 * dt;

        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${palette[p.colorIndex]}${(p.alpha * twinkle).toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [theme, density, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
