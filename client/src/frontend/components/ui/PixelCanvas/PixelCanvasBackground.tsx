import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../../context/ThemeContext';
import { useSettings } from '../../../context/SettingsContext';
import { PixelSquadEngine } from './pixelSquadEngine';

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  hue: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface PixelRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  color: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16) || 0;
    const g = parseInt(clean[1]! + clean[1]!, 16) || 245;
    const b = parseInt(clean[2]! + clean[2]!, 16) || 212;
    return { r, g, b };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 0, g: 245, b: 212 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerpRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

export const PixelCanvasBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isPixelWhite, pixelSkin } = useTheme();
  const { cursorTrail, pixelBuddy } = useSettings();

  const themeRef = useRef(isPixelWhite);
  const skinRef = useRef(pixelSkin);
  const trailConfigRef = useRef(cursorTrail);
  const buddyConfigRef = useRef(pixelBuddy);

  useEffect(() => {
    themeRef.current = isPixelWhite;
  }, [isPixelWhite]);

  useEffect(() => {
    skinRef.current = pixelSkin;
  }, [pixelSkin]);

  useEffect(() => {
    trailConfigRef.current = cursorTrail;
  }, [cursorTrail]);

  useEffect(() => {
    buddyConfigRef.current = pixelBuddy;
  }, [pixelBuddy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const engine = new PixelSquadEngine(width, height);
    const trail: TrailPoint[] = [];
    const dust: DustParticle[] = [];
    const ripples: PixelRipple[] = [];
    const pointer = { x: width * 0.5, y: height * 0.5, active: false };
    let rainbowHue = 170;
    let lastTime = performance.now();
    let typingCooldown = 0;
    let rafId = 0;

    const spawnBurst = (x: number, y: number, count = 8, colorOverride?: string) => {
      const cfg = trailConfigRef.current;
      const baseColor =
        colorOverride ||
        (cfg.mode === 'rainbow' ? `hsl(${rainbowHue}, 92%, 56%)` : skinRef.current.accent || cfg.color);

      ripples.push({
        x: Math.round(x / 4) * 4,
        y: Math.round(y / 4) * 4,
        age: 0,
        maxAge: 0.48,
        color: baseColor,
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        dust.push({
          x: Math.round(x / 4) * 4,
          y: Math.round(y / 4) * 4,
          vx: Math.cos(angle) * (46 + Math.random() * 28),
          vy: Math.sin(angle) * (46 + Math.random() * 28),
          life: 0,
          maxLife: 0.48 + Math.random() * 0.16,
          size: 4,
          color:
            cfg.mode === 'rainbow'
              ? `hsl(${(rainbowHue + i * 36) % 360}, 92%, 58%)`
              : baseColor,
        });
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      const cfg = trailConfigRef.current;
      if (!cfg.enabled) return;

      const last = trail[trail.length - 1];
      if (!last || Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 3) {
        rainbowHue = (rainbowHue + 6) % 360;
        trail.push({ x: e.clientX, y: e.clientY, age: 0, hue: rainbowHue });
        if (trail.length > Math.max(8, cfg.length)) {
          trail.shift();
        }

        if (cfg.style === 'spark' && Math.random() > 0.3) {
          dust.push({
            x: Math.round(e.clientX / 4) * 4,
            y: Math.round(e.clientY / 4) * 4,
            vx: (Math.random() - 0.5) * 34,
            vy: (Math.random() - 0.5) * 34,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.3,
            size: 4,
            color: cfg.mode === 'rainbow' ? `hsl(${rainbowHue}, 92%, 58%)` : cfg.color,
          });
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const cfg = buddyConfigRef.current;
      engine.onPointerDown(
        e.clientX,
        e.clientY,
        width,
        height,
        cfg.count || 3,
        cfg.activitiesEnabled !== false
      );
      if (trailConfigRef.current.enabled) {
        spawnBurst(e.clientX, e.clientY, 8);
      }
    };

    const handleDblClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('button') || target.closest('input') || target.closest('textarea'))) {
        return;
      }
      const bursts = engine.onDanceParty(width, height, buddyConfigRef.current.count || 3);
      for (const b of bursts) spawnBurst(b.x, b.y, b.count, b.color);
    };

    const handleKeyDown = () => {
      if (typingCooldown <= 0 && buddyConfigRef.current.activitiesEnabled !== false) {
        engine.onTypingPulse(buddyConfigRef.current.count || 3);
        typingCooldown = 1.8;
      }
    };

    const handleAgentActivity = () => {
      const bursts = engine.onAgentActivity(buddyConfigRef.current.count || 3);
      for (const b of bursts) spawnBurst(b.x, b.y, b.count, b.color);
    };

    const handleSquadParty = () => {
      const bursts = engine.onDanceParty(width, height, buddyConfigRef.current.count || 3);
      for (const b of bursts) spawnBurst(b.x, b.y, b.count, b.color);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('dblclick', handleDblClick, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    window.addEventListener('akasha:agent-activity', handleAgentActivity);
    window.addEventListener('akasha:squad-party', handleSquadParty);
    window.addEventListener('resize', resize);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (typingCooldown > 0) typingCooldown = Math.max(0, typingCooldown - dt);

      const light = themeRef.current;
      const trailCfg = trailConfigRef.current;
      const buddyCfg = buddyConfigRef.current;

      // 1. Base Backdrop (Pure Pixel Black or Eye-Friendly Cartridge Paper)
      ctx.fillStyle = light ? '#e5e4da' : '#08080a';
      ctx.fillRect(0, 0, width, height);

      // 2. Denser Pixel Texture Grid
      if (light) {
        const tile = 16;
        ctx.fillStyle = '#dcdbd0';
        for (let gx = 0; gx < width; gx += tile) {
          for (let gy = 0; gy < height; gy += tile) {
            if (((gx / tile + gy / tile) & 1) === 0) {
              ctx.fillRect(gx, gy, tile, tile);
            }
          }
        }

        ctx.strokeStyle = 'rgba(24, 24, 27, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = 0; gx < width; gx += tile) {
          ctx.moveTo(gx + 0.5, 0);
          ctx.lineTo(gx + 0.5, height);
        }
        for (let gy = 0; gy < height; gy += tile) {
          ctx.moveTo(0, gy + 0.5);
          ctx.lineTo(width, gy + 0.5);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(17, 17, 20, 0.36)';
        ctx.beginPath();
        for (let gx = 0; gx < width; gx += tile * 4) {
          ctx.moveTo(gx + 0.5, 0);
          ctx.lineTo(gx + 0.5, height);
        }
        for (let gy = 0; gy < height; gy += tile * 4) {
          ctx.moveTo(0, gy + 0.5);
          ctx.lineTo(width, gy + 0.5);
        }
        ctx.stroke();

        ctx.fillStyle = 'rgba(17, 17, 20, 0.48)';
        for (let gx = 0; gx < width; gx += tile * 4) {
          for (let gy = 0; gy < height; gy += tile * 4) {
            ctx.fillRect(gx - 1, gy - 1, 3, 3);
          }
        }
      } else {
        const gridStep = 16;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (let gx = 0; gx < width; gx += gridStep) {
          for (let gy = 0; gy < height; gy += gridStep) {
            ctx.fillRect(gx, gy, 2, 2);
          }
        }

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = 0; gx < width; gx += gridStep * 4) {
          ctx.moveTo(gx + 0.5, 0);
          ctx.lineTo(gx + 0.5, height);
        }
        for (let gy = 0; gy < height; gy += gridStep * 4) {
          ctx.moveTo(0, gy + 0.5);
          ctx.lineTo(width, gy + 0.5);
        }
        ctx.stroke();

        const skinRgb = hexToRgb(skinRef.current.accent || '#00f5d4');
        ctx.fillStyle = `rgba(${skinRgb.r}, ${skinRgb.g}, ${skinRgb.b}, 0.22)`;
        for (let gx = 0; gx < width; gx += gridStep * 4) {
          for (let gy = 0; gy < height; gy += gridStep * 4) {
            ctx.fillRect(gx - 1, gy - 1, 3, 3);
          }
        }
      }

      // 3. Pixel Click Ripple Rings
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]!;
        rp.age += dt;
        if (rp.age >= rp.maxAge) {
          ripples.splice(i, 1);
          continue;
        }
        const t = rp.age / rp.maxAge;
        const radius = Math.round((8 + t * 34) / 4) * 4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t) * (light ? 0.75 : 0.85);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(rp.x - radius, rp.y - radius, radius * 2, radius * 2);
        ctx.restore();
      }

      // 4. Living Multi-Character 8-Bit Squad Simulation & Track
      const primaryRgb = hexToRgb(trailCfg.color);
      const secondaryRgb = hexToRgb(trailCfg.secondaryColor || '#6366f1');

      const simResult = engine.update(
        dt,
        now,
        width,
        height,
        pointer,
        {
          enabled: buddyCfg.enabled,
          character: buddyCfg.character,
          path: buddyCfg.path,
          speed: buddyCfg.speed || 1,
          count: buddyCfg.count || 3,
          scale: buddyCfg.scale || 5,
          activitiesEnabled: buddyCfg.activitiesEnabled !== false,
          showGradientTrack: buddyCfg.showGradientTrack,
        },
        prefersReducedMotion
      );

      for (const b of simResult.bursts) {
        spawnBurst(b.x, b.y, b.count, b.color);
      }

      if (simResult.leadTrack.visible) {
        const [sx, sy] = simResult.leadTrack.start;
        const [ex, ey] = simResult.leadTrack.end;
        const grad = ctx.createLinearGradient(sx, sy, ex, ey);
        grad.addColorStop(0, `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, ${light ? 0.45 : 0.35})`);
        grad.addColorStop(0.55, `rgba(${secondaryRgb.r}, ${secondaryRgb.g}, ${secondaryRgb.b}, ${light ? 0.32 : 0.26})`);
        grad.addColorStop(1, `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.06)`);

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 10;
        ctx.lineCap = 'square';
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      engine.render(
        ctx,
        now,
        {
          enabled: buddyCfg.enabled,
          count: buddyCfg.count || 3,
          scale: buddyCfg.scale || 5,
        },
        light,
        prefersReducedMotion
      );

      // 5. Update & Render Pixel Dust Particles
      for (let i = dust.length - 1; i >= 0; i--) {
        const p = dust[i]!;
        p.life += dt;
        if (p.life >= p.maxLife) {
          dust.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = Math.max(0, 1 - p.life / p.maxLife) * (light ? 0.78 : 0.88);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.restore();
      }

      // 6. Cursor-Following Colored Line Effect
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i]!.age += dt;
        if (trail[i]!.age > 0.55) {
          trail.splice(i, 1);
        }
      }

      if (trailCfg.enabled && trail.length > 1) {
        ctx.save();
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1]!;
          const p1 = trail[i]!;
          const ratio = i / trail.length;
          const ageAlpha = Math.max(0, 1 - p1.age / 0.55);
          const alpha = ratio * ageAlpha * (light ? 0.92 : 0.95);

          let strokeColor: string;
          if (trailCfg.mode === 'rainbow') {
            strokeColor = `hsla(${p1.hue}, 92%, ${light ? 42 : 60}%, ${alpha})`;
          } else if (trailCfg.mode === 'gradient') {
            const mixed = lerpRgb(secondaryRgb, primaryRgb, ratio);
            strokeColor = `rgba(${mixed.r}, ${mixed.g}, ${mixed.b}, ${alpha})`;
          } else {
            strokeColor = `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, ${alpha})`;
          }

          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = trailCfg.style === 'ribbon' ? 2 + ratio * 5 : 2 + ratio * 2.5;
          ctx.lineCap = trailCfg.style === 'pixel-line' ? 'square' : 'round';

          ctx.beginPath();
          if (trailCfg.style === 'pixel-line') {
            const sx0 = Math.round(p0.x / 3) * 3;
            const sy0 = Math.round(p0.y / 3) * 3;
            const sx1 = Math.round(p1.x / 3) * 3;
            const sy1 = Math.round(p1.y / 3) * 3;
            ctx.moveTo(sx0, sy0);
            ctx.lineTo(sx1, sy0);
            ctx.lineTo(sx1, sy1);
          } else {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
          }
          ctx.stroke();

          if (trailCfg.style === 'pixel-line' && i % 2 === 0) {
            const pxSize = Math.max(2, Math.round(ratio * 5));
            ctx.fillStyle = strokeColor;
            ctx.fillRect(
              Math.round(p1.x - pxSize / 2),
              Math.round(p1.y - pxSize / 2),
              pxSize,
              pxSize
            );
          }
        }

        const head = trail[trail.length - 1];
        if (head) {
          ctx.fillStyle =
            trailCfg.mode === 'rainbow'
              ? `hsl(${head.hue}, 92%, ${light ? 42 : 62}%)`
              : trailCfg.color;
          ctx.fillRect(Math.round(head.x - 3), Math.round(head.y - 3), 6, 6);
        }
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('dblclick', handleDblClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('akasha:agent-activity', handleAgentActivity);
      window.removeEventListener('akasha:squad-party', handleSquadParty);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 pixel-art"
    />
  );
};

export default PixelCanvasBackground;
