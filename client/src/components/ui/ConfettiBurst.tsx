import { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  triggerKey: number | string | null;
  intensity?: 'four' | 'six' | 'victory';
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
}

const COLORS = ['#eab73f', '#4c9f7a', '#e94169', '#2ec4b6', '#ffffff', '#c81e32'];

export function ConfettiBurst({
  triggerKey,
  intensity = 'four',
  className = '',
}: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!triggerKey) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();

    const count = intensity === 'victory' ? 140 : intensity === 'six' ? 75 : 40;
    const particles: Particle[] = [];

    const spawnBurst = (cx: number, cy: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
        const speed =
          (intensity === 'victory' ? 6 : intensity === 'six' ? 5 : 3.8) +
          Math.random() * 5;
        particles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 4 + Math.random() * 5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          life: 0,
          maxLife: intensity === 'victory' ? 160 + Math.random() * 80 : 75 + Math.random() * 30,
        });
      }
    };

    if (intensity === 'victory') {
      spawnBurst(canvas.width * 0.25, canvas.height * 0.55, count / 2);
      spawnBurst(canvas.width * 0.75, canvas.height * 0.55, count / 2);
    } else {
      spawnBurst(canvas.width * 0.5, canvas.height * 0.65, count);
    }

    let rafId = 0;
    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;

      for (const p of particles) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        alive += 1;

        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16; // gravity
        p.vx *= 0.985;
        p.rotation += p.vRot;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [triggerKey, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full z-20 ${className}`}
    />
  );
}
