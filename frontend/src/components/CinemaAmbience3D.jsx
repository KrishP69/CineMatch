import React, { useEffect, useRef } from 'react';

/**
 * Bright daylight 60fps 3D-projected cinema ambience canvas (zero external libraries).
 * Renders delicate pastel-coral, indigo, and amber orbital cinema-lens rings +
 * floating iridescent bokeh prisms that steer smoothly with the cursor.
 */
export default function CinemaAmbience3D({ className = '', intensity = 1 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const PARTICLE_COUNT = Math.min(58, Math.max(30, Math.floor((width * height) / 28000)));
    const palette = [
      [244, 63, 94],   // coral rose
      [99, 102, 241],  // indigo
      [245, 158, 11],  // warm gold
      [14, 165, 233],  // bright sky
    ];

    const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const color = palette[i % palette.length];
      return {
        x: (Math.random() - 0.5) * 1500,
        y: (Math.random() - 0.5) * 1000,
        z: (Math.random() - 0.5) * 1100 + 300,
        r: Math.random() * 3.0 + 1.1,
        speedZ: Math.random() * 0.22 + 0.07,
        phase: Math.random() * Math.PI * 2,
        color,
      };
    });

    const buildRing = (radius, count, tiltX, tiltZ, color) => {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        pts.push({ bx: Math.cos(a) * radius, by: Math.sin(a) * radius, tiltX, tiltZ });
      }
      return { pts, color };
    };

    const rings = [
      buildRing(330, 64, 1.05, 0.22, 'rgba(244, 63, 94, 0.18)'),
      buildRing(440, 72, 1.18, -0.35, 'rgba(99, 102, 241, 0.16)'),
      buildRing(245, 48, 0.88, 0.6, 'rgba(245, 158, 11, 0.16)'),
    ];

    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;

    const handleMove = (e) => {
      targetMouseX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
      targetMouseY = (e.clientY / Math.max(height, 1) - 0.5) * 2;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handleMove, { passive: true });

    let rafId = 0;
    let t = 0;
    const fov = 680;

    const project = (x, y, z, rx, ry, cx, cy) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const depth = fov + z2;
      if (depth <= 40) return null;
      const scale = fov / depth;
      return { sx: cx + x1 * scale, sy: cy + y2 * scale, scale };
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;
      if (!prefersReduced) t += 0.0028;

      const cx = width * 0.74 + mouseX * -24;
      const cy = height * 0.28 + mouseY * -16;
      const rotX = mouseY * 0.18 + Math.sin(t * 0.9) * 0.08;
      const rotY = mouseX * 0.22 + t * 0.65;

      // 1. Pastel iridescent 3D orbital rings
      for (const ring of rings) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= ring.pts.length; i++) {
          const p = ring.pts[i % ring.pts.length];
          const ct = Math.cos(p.tiltX);
          const st = Math.sin(p.tiltX);
          const y1 = p.by * ct;
          const z1 = p.by * st;
          const cz = Math.cos(p.tiltZ);
          const sz = Math.sin(p.tiltZ);
          const proj = project(p.bx * cz - y1 * sz, p.bx * sz + y1 * cz, z1, rotX, rotY, cx, cy);
          if (!proj) continue;
          if (!started) {
            ctx.moveTo(proj.sx, proj.sy);
            started = true;
          } else {
            ctx.lineTo(proj.sx, proj.sy);
          }
        }
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Orbiting bright jewel nodes
        for (let j = 0; j < 4; j++) {
          const idx = Math.floor(((j / 4 + t * 0.35) % 1) * ring.pts.length);
          const p = ring.pts[idx];
          const ct = Math.cos(p.tiltX);
          const st = Math.sin(p.tiltX);
          const y1 = p.by * ct;
          const z1 = p.by * st;
          const cz = Math.cos(p.tiltZ);
          const sz = Math.sin(p.tiltZ);
          const proj = project(p.bx * cz - y1 * sz, p.bx * sz + y1 * cz, z1, rotX, rotY, cx, cy);
          if (!proj) continue;
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, Math.max(2, 3.6 * proj.scale), 0, Math.PI * 2);
          ctx.fillStyle = ring.color.replace(/0\.\d+\)/, '0.68)');
          ctx.fill();
        }
      }

      // 2. Floating translucent bokeh spheres
      const pcx = width * 0.5;
      const pcy = height * 0.5;
      for (const pt of particles) {
        if (!prefersReduced) {
          pt.z -= pt.speedZ;
          if (pt.z < -420) pt.z = 880;
        }
        const floatY = pt.y + Math.sin(t * 2 + pt.phase) * 14;
        const proj = project(pt.x, floatY, pt.z, mouseY * 0.08, mouseX * 0.1, pcx, pcy);
        if (!proj) continue;
        if (proj.sx < -40 || proj.sx > width + 40 || proj.sy < -40 || proj.sy > height + 40) continue;

        const alpha = Math.max(0.06, Math.min(0.34, (1 - (pt.z + 420) / 1300) * 0.32 * intensity));
        const rad = Math.max(1, pt.r * proj.scale * 1.15);
        const [r, g, b] = pt.color;

        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, rad, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handleMove);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-full h-full pointer-events-none select-none z-0 ${className}`}
    />
  );
}
