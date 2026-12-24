import React, { useEffect, useRef } from 'react';

export default function SceneBackground({ scene = 'aurora', effectsEnabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = null;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.78,
      r: 0.6 + Math.random() * 1.4,
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 1.2,
    }));

    const drops = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 12 + Math.random() * 24,
      speed: 0.35 + Math.random() * 0.55,
      alpha: 0.08 + Math.random() * 0.16,
    }));

    const drawBranches = () => {
      ctx.save();
      ctx.strokeStyle = 'rgba(8, 6, 12, 0.78)';
      ctx.lineCap = 'round';
      const baseX = width * 1.01;
      const baseY = height * 0.72;

      const branch = (x, y, len, angle, depth, w) => {
        if (depth <= 0 || len < 8) return;
        const ex = x + Math.cos(angle) * len;
        const ey = y + Math.sin(angle) * len;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        branch(ex, ey, len * 0.72, angle - 0.38, depth - 1, w * 0.68);
        branch(ex, ey, len * 0.66, angle + 0.34, depth - 1, w * 0.66);
      };

      branch(baseX, baseY, 130, -2.55, 5, 5.5);
      branch(baseX - 30, baseY + 120, 105, -2.25, 4, 4.2);
      ctx.restore();
    };

    const drawFrame = (time) => {
      const t = effectsEnabled ? time * 0.00035 : 1.2;

      if (scene === 'minimal') {
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, '#0f0c14');
        g.addColorStop(0.55, '#14111b');
        g.addColorStop(1, '#09090d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        return;
      }

      if (scene === 'aurora') {
        // Deep twilight sky base matching the Bloom Dusk / Aurora Live mood
        const bg = ctx.createLinearGradient(0, 0, width * 0.25, height);
        bg.addColorStop(0, '#130c18');
        bg.addColorStop(0.32, '#241428');
        bg.addColorStop(0.66, '#1f1b16');
        bg.addColorStop(1, '#0d0b10');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Sweeping aurora ribbons (pure radial gradients — silky smooth, zero Chromium blur-layer glitches)
        const ribbons = [
          { colorA: 'rgba(196, 86, 168, 0.38)', colorB: 'rgba(108, 48, 138, 0.14)', yBase: 0.24, rx: 0.48, ry: 0.30, amp: 48, phase: 0 },
          { colorA: 'rgba(176, 188, 52, 0.28)', colorB: 'rgba(92, 118, 42, 0.08)', yBase: 0.44, rx: 0.46, ry: 0.28, amp: 42, phase: 1.6 },
          { colorA: 'rgba(148, 82, 184, 0.32)', colorB: 'rgba(65, 36, 98, 0.10)', yBase: 0.58, rx: 0.52, ry: 0.30, amp: 46, phase: 3.1 },
          { colorA: 'rgba(222, 120, 92, 0.18)', colorB: 'rgba(40, 22, 32, 0.0)', yBase: 0.34, rx: 0.42, ry: 0.26, amp: 32, phase: 4.5 },
        ];

        ctx.save();
        for (const r of ribbons) {
          const cx = width * (0.26 + 0.22 * Math.sin(t * 0.9 + r.phase));
          const cy = height * r.yBase + Math.cos(t * 1.1 + r.phase) * r.amp;
          const radius = width * r.rx;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, (height * r.ry) / Math.max(1, radius));
          const rg = ctx.createRadialGradient(0, 0, 8, 0, 0, radius);
          rg.addColorStop(0, r.colorA);
          rg.addColorStop(0.52, r.colorB);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const cx2 = width * (0.74 + 0.16 * Math.cos(t * 0.7 + r.phase));
          const cy2 = height * (r.yBase + 0.07) + Math.sin(t * 0.8 + r.phase) * 28;
          const radius2 = width * r.rx * 0.85;
          ctx.save();
          ctx.translate(cx2, cy2);
          ctx.scale(1, (height * r.ry * 0.9) / Math.max(1, radius2));
          const rg2 = ctx.createRadialGradient(0, 0, 8, 0, 0, radius2);
          rg2.addColorStop(0, r.colorA);
          rg2.addColorStop(0.55, r.colorB);
          rg2.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg2;
          ctx.beginPath();
          ctx.arc(0, 0, radius2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Subtle stars
        for (const s of stars) {
          const alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.0014 * s.speed + s.twinkle));
          ctx.fillStyle = `rgba(255, 248, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Delicate corner tree branch silhouette for atmospheric depth
        drawBranches();

        // Dark vignette so hero text stays crisp
        const vig = ctx.createRadialGradient(width * 0.5, height * 0.42, width * 0.08, width * 0.5, height * 0.5, width * 0.72);
        vig.addColorStop(0, 'rgba(12, 9, 16, 0.12)');
        vig.addColorStop(1, 'rgba(8, 6, 12, 0.68)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      } else if (scene === 'cosmic') {
        const bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, '#050814');
        bg.addColorStop(0.5, '#0b1026');
        bg.addColorStop(1, '#090714');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        const orbs = [
          { x: 0.25 + 0.1 * Math.sin(t), y: 0.35, r: 0.38, c: 'rgba(56, 189, 248, 0.26)' },
          { x: 0.75 + 0.1 * Math.cos(t * 0.8), y: 0.45, r: 0.4, c: 'rgba(139, 92, 246, 0.26)' },
          { x: 0.5, y: 0.72 + 0.06 * Math.sin(t * 1.2), r: 0.35, c: 'rgba(236, 72, 153, 0.16)' },
        ];
        for (const o of orbs) {
          const g = ctx.createRadialGradient(o.x * width, o.y * height, 10, o.x * width, o.y * height, o.r * width);
          g.addColorStop(0, o.c);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();

        for (const s of stars) {
          const driftX = (s.x + t * 0.01 * s.speed) % 1;
          const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.002 * s.speed + s.twinkle));
          ctx.fillStyle = `rgba(220, 236, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(driftX * width, s.y * height * 1.25, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (scene === 'rain') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#070b12');
        bg.addColorStop(0.6, '#0d1624');
        bg.addColorStop(1, '#080c12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        const bokeh = [
          { x: 0.18, y: 0.42, r: 0.22, c: 'rgba(45, 212, 191, 0.14)' },
          { x: 0.78, y: 0.36, r: 0.26, c: 'rgba(99, 102, 241, 0.18)' },
          { x: 0.52, y: 0.78, r: 0.28, c: 'rgba(199, 229, 56, 0.10)' },
        ];
        for (const b of bokeh) {
          const g = ctx.createRadialGradient(b.x * width, b.y * height, 5, b.x * width, b.y * height, b.r * width);
          g.addColorStop(0, b.c);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();

        ctx.lineWidth = 1;
        for (const d of drops) {
          const yPos = ((d.y + (effectsEnabled ? time * 0.00055 * d.speed : 0)) % 1.1) - 0.05;
          const xPos = ((d.x + yPos * 0.12) % 1.05) - 0.02;
          ctx.strokeStyle = `rgba(186, 220, 255, ${d.alpha})`;
          ctx.beginPath();
          ctx.moveTo(xPos * width, yPos * height);
          ctx.lineTo(xPos * width - 5, yPos * height + d.len);
          ctx.stroke();
        }
      } else if (scene === 'ember') {
        const bg = ctx.createLinearGradient(0, 0, width * 0.4, height);
        bg.addColorStop(0, '#140b12');
        bg.addColorStop(0.5, '#24121b');
        bg.addColorStop(1, '#110a0d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        const glow1 = ctx.createRadialGradient(width * 0.35 + Math.sin(t) * 60, height * 0.65, 20, width * 0.35, height * 0.65, width * 0.45);
        glow1.addColorStop(0, 'rgba(244, 114, 72, 0.28)');
        glow1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow1;
        ctx.fillRect(0, 0, width, height);

        const glow2 = ctx.createRadialGradient(width * 0.72 + Math.cos(t * 0.8) * 60, height * 0.28, 20, width * 0.72, height * 0.28, width * 0.42);
        glow2.addColorStop(0, 'rgba(192, 72, 136, 0.24)');
        glow2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow2;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else if (scene === 'emerald') {
        const bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, '#04120e');
        bg.addColorStop(0.55, '#07221b');
        bg.addColorStop(1, '#040d0a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const g1 = ctx.createRadialGradient(width * (0.3 + 0.15 * Math.sin(t)), height * 0.4, 15, width * 0.3, height * 0.4, width * 0.45);
        g1.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, width, height);

        const g2 = ctx.createRadialGradient(width * 0.72, height * (0.65 + 0.1 * Math.cos(t)), 15, width * 0.72, height * 0.65, width * 0.4);
        g2.addColorStop(0, 'rgba(199, 229, 56, 0.16)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, width, height);
      } else if (scene === 'matrix') {
        ctx.fillStyle = '#070a0d';
        ctx.fillRect(0, 0, width, height);
        ctx.font = '13px monospace';
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          const x = (i / drops.length) * width;
          const y = ((d.y + (effectsEnabled ? time * 0.00018 * d.speed : 0)) % 1.15) * height;
          ctx.fillStyle = `rgba(199, 229, 56, ${(d.alpha * 1.4).toFixed(2)})`;
          ctx.fillRect(x, y - 36, 1.5, 36);
          ctx.fillStyle = 'rgba(216, 246, 76, 0.55)';
          ctx.fillRect(x - 0.5, y, 2.5, 4);
        }
      }

      if (effectsEnabled) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(1200);
    if (effectsEnabled && scene !== 'minimal') {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [scene, effectsEnabled]);

  return <canvas ref={canvasRef} className="scene-canvas" aria-hidden="true" />;
}
