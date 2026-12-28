import React, { useEffect, useRef } from 'react';

/**
 * Lightweight 60fps 3D-projected cinema ambience canvas (zero external libraries).
 * Uses real 3D rotation matrices (Rx, Ry) + perspective projection for drifting
 * volumetric bokeh dust and subtle orbital cinema-lens rings that steer with the cursor.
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

    // Generate 3D starfield / cinema dust particles in cube [-700, 700]
    const PARTICLE_COUNT = Math.min(68, Math.max(36, Math.floor((width * height) / 26000)));
    const palette = [
      [244, 63, 94],   // crimson rose
      [245, 158, 11],  // cinema gold
      [139, 92, 246],  // ultraviolet accent
      [226, 232, 240], // crisp silver-white
    ];

    const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const color = palette[i % 5 === 0 ? 0 : i % 7 === 0 ? 1 : i % 9 === 0 ? 2 : 3];
      return {
        x: (Math.random() - 0.5) * 1500,
        y: (Math.random() - 0.5) * 1000,
        z: (Math.random() - 0.5) * 1100 + 300,
        r: Math.random() * 1.9 + 0.7,
        speedZ: Math.random() * 0.25 + 0.08,
        phase: Math.random() * Math.PI * 2,
        color,
      };
    });

    // Generate 3D orbital aperture ring points (tilted film-lens geometry)
    const buildRing = (radius, count, tiltX, tiltZ, color) => {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        pts.push({
          bx: Math.cos(a) * radius,
          by: Math.sin(a) * radius,
          bz: 0,
          tiltX,
          tiltZ,
        });
      }
      return { pts, color, radius };
    };

    const rings = [
      buildRing(320, 64, 1.05, 0.22, 'rgba(244, 63, 94, 0.14)'),
      buildRing(430, 72, 1.18, -0.35, 'rgba(124, 58, 237, 0.10)'),
      buildRing(240, 48, 0.88, 0.6, 'rgba(245, 158, 11, 0.10)'),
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
      // Rotate Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      // Rotate X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const depth = fov + z2;
      if (depth <= 40) return null;
      const scale = fov / depth;
      return {
        sx: cx + x1 * scale,
        sy: cy + y2 * scale,
        scale,
        z: z2,
      };
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;
      if (!prefersReduced) t += 0.0028;

      const cx = width * 0.72 + mouseX * -24;
      const cy = height * 0.28 + mouseY * -16;
      const rotX = mouseY * 0.18 + Math.sin(t * 0.9) * 0.08;
      const rotY = mouseX * 0.22 + t * 0.65;

      // 1. Subtle 3D orbital cinema aperture rings (upper-right hero focal zone)
      for (const ring of rings) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= ring.pts.length; i++) {
          const p = ring.pts[i % ring.pts.length];
          // Local ring tilt
          const ct = Math.cos(ring.pts[0].tiltX);
          const st = Math.sin(ring.pts[0].tiltX);
          const y1 = p.by * ct;
          const z1 = p.by * st;

          const cz = Math.cos(ring.pts[0].tiltZ);
          const sz = Math.sin(ring.pts[0].tiltZ);
          const rx = p.bx * cz - y1 * sz;
          const ry = p.bx * sz + y1 * cz;

          const proj = project(rx, ry, z1, rotX, rotY, cx, cy);
          if (!proj) continue;
          if (!started) {
            ctx.moveTo(proj.sx, proj.sy);
            started = true;
          } else {
            ctx.lineTo(proj.sx, proj.sy);
          }
        }
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Highlight node markers orbiting along each ring
        for (let j = 0; j < 4; j++) {
          const idx = Math.floor(((j / 4 + t * 0.35) % 1) * ring.pts.length);
          const p = ring.pts[idx];
          const ct = Math.cos(ring.pts[0].tiltX);
          const st = Math.sin(ring.pts[0].tiltX);
          const y1 = p.by * ct;
          const z1 = p.by * st;
          const cz = Math.cos(ring.pts[0].tiltZ);
          const sz = Math.sin(ring.pts[0].tiltZ);
          const proj = project(p.bx * cz - y1 * sz, p.bx * sz + y1 * cz, z1, rotX, rotY, cx, cy);
          if (!proj) continue;
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, Math.max(1.5, 2.8 * proj.scale), 0, Math.PI * 2);
          ctx.fillStyle = ring.color.replace(/0\.\d+\)/, '0.6)');
          ctx.fill();
        }
      }

      // 2. Drifting 3D cinema bokeh particles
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

        const alpha = Math.max(0.04, Math.min(0.45, (1 - (pt.z + 420) / 1300) * 0.42 * intensity));
        const rad = Math.max(0.6, pt.r * proj.scale * 1.15);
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
