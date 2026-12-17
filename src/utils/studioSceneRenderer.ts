import { StudioSceneKind } from '../data/studioAssets';

export function renderRichStudioScene(
  ctx: CanvasRenderingContext2D,
  kind: StudioSceneKind,
  gradColors: [string, string, string],
  particleColor: string,
  goldColor: string,
  W: number,
  H: number,
  t: number,
) {
  // Base 3-stop rich sky/atmosphere gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, gradColors[0]);
  sky.addColorStop(0.55, gradColors[1]);
  sky.addColorStop(1, gradColors[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.save();

  switch (kind) {
    case 'mosque-twilight': {
      // Twinkling night stars in upper sky
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 193.7) % W);
        const sy = ((i * 97.3) % (H * 0.55));
        const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.1 + i));
        ctx.fillStyle = i % 4 === 0 ? goldColor : '#FFFDF5';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + (i % 3) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      // Radiant Crescent Moon top-right
      const mx = W * 0.78;
      const my = H * 0.19;
      const mR = Math.min(W, H) * 0.065;
      const halo = ctx.createRadialGradient(mx, my, mR * 0.2, mx, my, mR * 3);
      halo.addColorStop(0, 'rgba(253, 230, 138, 0.35)');
      halo.addColorStop(1, 'transparent');
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, mR * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(mx, my, mR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gradColors[0];
      ctx.beginPath();
      ctx.arc(mx - mR * 0.36, my - mR * 0.16, mR * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Mosque Silhouette Skyline at bottom
      const baseH = H * 0.84;
      ctx.fillStyle = '#070C1F';
      ctx.fillRect(0, baseH, W, H - baseH);
      // Central Grand Dome
      ctx.beginPath();
      ctx.arc(W * 0.5, baseH, W * 0.18, Math.PI, 0);
      ctx.fill();
      // Spire
      ctx.fillRect(W * 0.5 - 2, baseH - W * 0.18 - 32, 4, 34);
      // Side Domes
      ctx.beginPath();
      ctx.arc(W * 0.27, baseH + 8, W * 0.09, Math.PI, 0);
      ctx.arc(W * 0.73, baseH + 8, W * 0.09, Math.PI, 0);
      ctx.fill();
      // Twin Minarets
      [W * 0.14, W * 0.84].forEach((minX) => {
        ctx.fillRect(minX - 10, baseH - H * 0.24, 20, H * 0.25);
        ctx.beginPath();
        ctx.moveTo(minX - 14, baseH - H * 0.24);
        ctx.lineTo(minX, baseH - H * 0.31);
        ctx.lineTo(minX + 14, baseH - H * 0.24);
        ctx.closePath();
        ctx.fill();
      });
      // Warm glowing arch windows
      ctx.fillStyle = goldColor;
      ctx.globalAlpha = 0.65 + 0.2 * Math.sin(t * 2);
      for (let w = -2; w <= 2; w++) {
        const wx = W * 0.5 + w * (W * 0.07);
        ctx.beginPath();
        ctx.roundRect(wx - 7, baseH + 16, 14, 28, [8, 8, 2, 2]);
        ctx.fill();
      }
      // Rising soft light motes
      for (let p = 0; p < 18; p++) {
        const px = ((p * 173 + Math.sin(t + p) * 28) % W + W) % W;
        const py = H - ((p * 91 + t * (28 + (p % 4) * 8)) % (H * 0.65));
        ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + p);
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + (p % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'aurora-mountains': {
      // Stars
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.4 + i));
        ctx.beginPath();
        ctx.arc((i * 211) % W, (i * 89) % (H * 0.5), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Undulating Aurora Curtains
      const auroraColors = ['#34D399', '#22D3EE', '#A78BFA'];
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const y0 = H * (0.22 + band * 0.09);
        ctx.moveTo(0, y0);
        for (let x = 0; x <= W; x += 24) {
          const y =
            y0 +
            Math.sin(x * 0.005 + t * (0.8 + band * 0.25) + band) * 52 +
            Math.cos(x * 0.012 - t * 0.5) * 22;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, y0 - 150);
        ctx.lineTo(0, y0 - 150);
        ctx.closePath();
        const ag = ctx.createLinearGradient(0, y0 - 140, 0, y0 + 40);
        ag.addColorStop(0, 'transparent');
        ag.addColorStop(0.55, auroraColors[band]);
        ag.addColorStop(1, 'transparent');
        ctx.fillStyle = ag;
        ctx.globalAlpha = 0.26;
        ctx.fill();
      }
      // Layered Mountain Ridges
      ctx.globalAlpha = 1;
      const drawRidge = (baseY: number, amp: number, color: string, seed: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, baseY);
        for (let x = 0; x <= W; x += W / 10) {
          const peak =
            Math.abs(Math.sin(x * 0.006 + seed)) * amp +
            Math.abs(Math.cos(x * 0.014 + seed * 2)) * (amp * 0.4);
          ctx.lineTo(x, baseY - peak);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      };
      drawRidge(H * 0.72, H * 0.14, '#091E2C', 1.2);
      drawRidge(H * 0.79, H * 0.1, '#05121B', 3.4);
      // Shimmering lake reflection at very bottom
      ctx.fillStyle = '#071D2B';
      ctx.fillRect(0, H * 0.82, W, H * 0.18);
      for (let r = 0; r < 14; r++) {
        ctx.fillStyle = r % 2 === 0 ? '#34D399' : '#22D3EE';
        ctx.globalAlpha = 0.18;
        const rw = 80 + (r % 4) * 50;
        const rx = ((r * 197 + Math.sin(t + r) * 35) % W + W) % W;
        ctx.fillRect(rx - rw / 2, H * 0.84 + (r * 9) % (H * 0.13), rw, 3);
      }
      break;
    }

    case 'moonlit-ocean': {
      // Stars
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = '#E0F2FE';
        ctx.globalAlpha = 0.3 + 0.55 * Math.sin(t * 1.8 + i);
        ctx.beginPath();
        ctx.arc((i * 227) % W, (i * 79) % (H * 0.45), 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Full Luminous Moon
      const moonX = W * 0.5;
      const moonY = H * 0.28;
      const moonR = Math.min(W, H) * 0.085;
      const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.8);
      glow.addColorStop(0, 'rgba(254, 243, 199, 0.45)');
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();

      // Horizon Ocean Waves
      const horizonY = H * 0.52;
      const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      seaGrad.addColorStop(0, '#0B284D');
      seaGrad.addColorStop(1, '#040F21');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // Moon Shimmer Column Across Water
      for (let y = horizonY + 8; y < H; y += 11) {
        const progress = (y - horizonY) / (H - horizonY);
        const shimmerW = 28 + progress * 170 + Math.sin(t * 2.6 + y * 0.09) * 24;
        const offsetX = Math.sin(t * 1.9 + y * 0.07) * 14;
        ctx.fillStyle = '#FEF3C7';
        ctx.globalAlpha = 0.22 + (1 - progress) * 0.28;
        ctx.beginPath();
        ctx.roundRect(moonX + offsetX - shimmerW / 2, y, shimmerW, 4, 2);
        ctx.fill();
      }
      // Rolling wave swells
      for (let w = 0; w < 5; w++) {
        ctx.beginPath();
        const wy = horizonY + (w + 1) * ((H - horizonY) / 5.5);
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) {
          ctx.lineTo(x, wy + Math.sin(x * 0.007 + t * (1 + w * 0.2) + w) * 12);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = w % 2 === 0 ? '#0E335E' : '#08203E';
        ctx.globalAlpha = 0.38;
        ctx.fill();
      }
      break;
    }

    case 'golden-sunrise': {
      // Rising glowing sun near horizon
      const sunX = W * 0.5;
      const sunY = H * 0.58;
      const sunR = Math.min(W, H) * 0.11;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 4.5);
      sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      sunHalo.addColorStop(0.45, 'rgba(251, 146, 60, 0.28)');
      sunHalo.addColorStop(1, 'transparent');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Sunbeams
      for (let r = 0; r < 10; r++) {
        const ang = -Math.PI + (r / 9) * Math.PI + Math.sin(t * 0.4 + r) * 0.05;
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        ctx.lineTo(sunX + Math.cos(ang - 0.05) * W, sunY + Math.sin(ang - 0.05) * W);
        ctx.lineTo(sunX + Math.cos(ang + 0.05) * W, sunY + Math.sin(ang + 0.05) * W);
        ctx.closePath();
        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = 0.09;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Drifting clouds
      for (let c = 0; c < 5; c++) {
        const cx = ((c * 320 + t * (16 + c * 4)) % (W + 300)) - 150;
        const cy = H * (0.18 + (c % 3) * 0.12);
        ctx.fillStyle = 'rgba(254, 215, 170, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 130, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layered misty mountain valleys
      const drawValley = (yBase: number, color: string, offset: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) {
          const y = yBase + Math.sin(x * 0.005 + offset) * 42 + Math.cos(x * 0.011) * 18;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      };
      drawValley(H * 0.65, '#4A252B', 0.4);
      drawValley(H * 0.74, '#2E161E', 2.1);
      drawValley(H * 0.84, '#180B10', 4.3);
      break;
    }

    case 'kaaba-aura': {
      // Radiant Sanctuary Golden Ambient Aura
      const cx = W * 0.5;
      const cy = H * 0.46;
      const pulse = 1 + 0.08 * Math.sin(t * 1.4);
      const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.min(W, H) * 0.55 * pulse);
      aura.addColorStop(0, 'rgba(248, 212, 121, 0.34)');
      aura.addColorStop(0.5, 'rgba(180, 130, 40, 0.14)');
      aura.addColorStop(1, 'transparent');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      // Subtle Kiswah Gold Diagonal Chevron Lattice
      ctx.strokeStyle = goldColor;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.12;
      const step = 80;
      for (let x = -H; x < W + H; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + H, H);
        ctx.moveTo(x + H, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      // Subtle Kaaba Silhouette & Golden Hizam Belt at lower center
      const kSize = Math.min(W, H) * 0.22;
      const kx = cx - kSize / 2;
      const ky = H * 0.66;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#0D0D10';
      ctx.fillRect(kx, ky, kSize, kSize);
      ctx.strokeStyle = goldColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(kx, ky, kSize, kSize);
      // Hizam golden embroidered band
      ctx.fillStyle = goldColor;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(kx + 2, ky + kSize * 0.22, kSize - 4, kSize * 0.14);

      // Gently drifting golden sparks
      for (let i = 0; i < 24; i++) {
        const px = ((i * 181 + Math.sin(t * 0.9 + i) * 35) % W + W) % W;
        const py = H - ((i * 97 + t * (26 + (i % 4) * 7)) % H);
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * 2.2 + i);
        ctx.beginPath();
        ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'desert-dunes': {
      // Starry upper night + Crescent
      for (let i = 0; i < 35; i++) {
        ctx.fillStyle = '#FEF3C7';
        ctx.globalAlpha = 0.25 + 0.55 * Math.sin(t * 1.7 + i);
        ctx.beginPath();
        ctx.arc((i * 197) % W, (i * 83) % (H * 0.52), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(W * 0.24, H * 0.2, Math.min(W, H) * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gradColors[0];
      ctx.beginPath();
      ctx.arc(W * 0.24 + Math.min(W, H) * 0.02, H * 0.2 - 5, Math.min(W, H) * 0.048, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted Rolling Sand Dunes
      const drawDune = (y0: number, amp: number, color: string, phase: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.004 + phase) * amp);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      };
      drawDune(H * 0.62, 55, '#8A4F2B', 0.2);
      drawDune(H * 0.72, 48, '#66381C', 2.4);
      drawDune(H * 0.82, 36, '#3D200E', 4.8);

      // Wind-blown golden sand shimmer
      for (let s = 0; s < 26; s++) {
        const sx = ((s * 149 + t * (55 + (s % 4) * 14)) % (W + 40)) - 20;
        const sy = H * 0.62 + ((s * 67) % (H * 0.35));
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'rain-lanterns': {
      // Soft glowing amber/gold bokeh orbs
      for (let b = 0; b < 14; b++) {
        const bx = (b * 239) % W;
        const by = (b * 163) % H;
        const br = 36 + (b % 4) * 26;
        const pulse = 0.85 + 0.15 * Math.sin(t * 1.3 + b);
        const og = ctx.createRadialGradient(bx, by, 2, bx, by, br * pulse);
        og.addColorStop(0, b % 2 === 0 ? 'rgba(251, 191, 36, 0.26)' : 'rgba(56, 189, 248, 0.2)');
        og.addColorStop(1, 'transparent');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(bx, by, br * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sharp angled rain streaks
      ctx.strokeStyle = particleColor;
      ctx.lineWidth = 2.2;
      for (let r = 0; r < 65; r++) {
        const speed = 520 + (r % 5) * 90;
        const rx = ((r * 131 + t * 48) % (W + 60)) - 30;
        const ry = ((r * 217 + t * speed) % (H + 80)) - 40;
        ctx.globalAlpha = 0.22 + (r % 3) * 0.1;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 10, ry + 34);
        ctx.stroke();
      }
      // Raindrop ripples at bottom surface
      for (let p = 0; p < 7; p++) {
        const phase = (t * 0.75 + p * 0.14) % 1;
        const px = ((p * 271 + 90) % (W - 140)) + 70;
        const py = H * 0.88 + (p % 3) * 18;
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 2;
        ctx.globalAlpha = (1 - phase) * 0.45;
        ctx.beginPath();
        ctx.ellipse(px, py, 12 + phase * 65, 4 + phase * 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'islamic-mandala': {
      // Rotating Multi-Ring 12-Pointed Islamic Geometric Mandala
      const cx = W / 2;
      const cy = H / 2;
      const maxR = Math.min(W, H) * 0.44;
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((ring % 2 === 0 ? 1 : -1) * t * (0.12 + ring * 0.05));
        const r = maxR * (0.45 + ring * 0.26);
        const points = 12;
        ctx.strokeStyle = goldColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.28 - ring * 0.05;
        ctx.beginPath();
        for (let i = 0; i <= points * 2; i++) {
          const rad = i % 2 === 0 ? r : r * 0.74;
          const a = (i * Math.PI) / points;
          const x = Math.cos(a) * rad;
          const y = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'galaxy-cosmos': {
      // Glowing Milky Way diagonal nebula band
      const neb = ctx.createLinearGradient(0, H * 0.2, W, H * 0.8);
      neb.addColorStop(0, 'transparent');
      neb.addColorStop(0.35, 'rgba(139, 92, 246, 0.22)');
      neb.addColorStop(0.65, 'rgba(56, 189, 248, 0.18)');
      neb.addColorStop(1, 'transparent');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, W, H);

      // Dense Parallax Twinkling Starfield
      for (let i = 0; i < 85; i++) {
        const sx = (i * 197.3 + t * (4 + (i % 3) * 3)) % W;
        const sy = (i * 149.7) % H;
        ctx.fillStyle = i % 6 === 0 ? goldColor : '#FFFFFF';
        ctx.globalAlpha = 0.2 + 0.75 * Math.abs(Math.sin(t * (1.2 + (i % 4) * 0.4) + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + (i % 3) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Periodic Shooting Star
      const meteorCycle = t % 4;
      if (meteorCycle < 1.1) {
        const mx = W * 0.85 - meteorCycle * W * 0.6;
        const my = H * 0.12 + meteorCycle * H * 0.28;
        const mg = ctx.createLinearGradient(mx, my, mx + 90, my - 45);
        mg.addColorStop(0, '#FFFFFF');
        mg.addColorStop(1, 'transparent');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + 90, my - 45);
        ctx.stroke();
      }
      break;
    }

    case 'forest-sunbeams': {
      // Sweeping diagonal sunlight beams
      for (let i = 0; i < 7; i++) {
        const bx = W * (0.1 + i * 0.14) + Math.sin(t * 0.6 + i) * 35;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 90, 0);
        ctx.lineTo(bx - 160, H);
        ctx.lineTo(bx - 270, H);
        ctx.closePath();
        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = 0.08 + 0.03 * Math.sin(t + i);
        ctx.fill();
      }
      // Tall Pine/Cypress Forest Silhouettes at bottom
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#06150B';
      for (let tIdx = 0; tIdx < 16; tIdx++) {
        const tx = (tIdx / 15) * W;
        const th = H * (0.24 + (tIdx % 4) * 0.06);
        const tw = W * 0.065;
        ctx.beginPath();
        ctx.moveTo(tx, H - th);
        ctx.lineTo(tx - tw, H);
        ctx.lineTo(tx + tw, H);
        ctx.closePath();
        ctx.fill();
      }
      // Soft floating forest dust motes
      for (let m = 0; m < 22; m++) {
        const mx = ((m * 167 + Math.sin(t + m) * 24) % W + W) % W;
        const my = ((m * 113 - t * 18) % H + H) % H;
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.38;
        ctx.beginPath();
        ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'turquoise-waves': {
      // Sunlit Horizon Glow
      const glow = ctx.createRadialGradient(W * 0.5, H * 0.25, 10, W * 0.5, H * 0.25, W * 0.7);
      glow.addColorStop(0, 'rgba(207, 250, 254, 0.35)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Multi-layered rolling turquoise ocean waves with foam highlights
      for (let w = 0; w < 6; w++) {
        const baseY = H * (0.42 + w * 0.1);
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) {
          const y = baseY + Math.sin(x * 0.0055 + t * (0.9 + w * 0.18) + w * 1.3) * 26;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = w % 2 === 0 ? '#0E7490' : '#084C61';
        ctx.globalAlpha = 0.45;
        ctx.fill();

        // Crisp sea-foam crest line
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 24) {
          const y = baseY + Math.sin(x * 0.0055 + t * (0.9 + w * 0.18) + w * 1.3) * 26;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }

    case 'hanging-fanoos': {
      // Twinkling background stars
      for (let s = 0; s < 30; s++) {
        ctx.fillStyle = '#FEF3C7';
        ctx.globalAlpha = 0.25 + 0.5 * Math.sin(t * 1.6 + s);
        ctx.beginPath();
        ctx.arc((s * 231) % W, (s * 127) % H, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Draw 5 Ornate Swaying Hanging Lanterns (Fanoos)
      const configs = [
        { x: 0.14, len: 0.19, scale: 0.9 },
        { x: 0.31, len: 0.12, scale: 0.72 },
        { x: 0.5, len: 0.09, scale: 0.65 },
        { x: 0.7, len: 0.14, scale: 0.78 },
        { x: 0.87, len: 0.21, scale: 0.95 },
      ];
      configs.forEach((cfg, idx) => {
        const lx = W * cfg.x + Math.sin(t * 1.1 + idx) * 10;
        const ly = H * cfg.len;
        const r = 24 * cfg.scale;

        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = goldColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W * cfg.x, 0);
        ctx.lineTo(lx, ly);
        ctx.stroke();

        const halo = ctx.createRadialGradient(lx, ly + r * 1.2, 4, lx, ly + r * 1.2, r * 3.8);
        halo.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
        halo.addColorStop(1, 'transparent');
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, ly + r * 1.2, r * 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Lantern Body
        ctx.fillStyle = goldColor;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + r, ly + r * 0.7);
        ctx.lineTo(lx + r * 0.7, ly + r * 2.1);
        ctx.lineTo(lx - r * 0.7, ly + r * 2.1);
        ctx.lineTo(lx - r, ly + r * 0.7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.roundRect(lx - r * 0.42, ly + r * 0.75, r * 0.84, r * 1.0, 4);
        ctx.fill();
      });
      break;
    }

    case 'waterfall-canyon': {
      // Canyon Cliffs left & right
      ctx.fillStyle = '#07181D';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.34, 0);
      ctx.lineTo(W * 0.25, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W, 0);
      ctx.lineTo(W * 0.66, 0);
      ctx.lineTo(W * 0.75, H);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Luminous Cascading Water Ribbons down center
      for (let s = 0; s < 14; s++) {
        const sx = W * 0.37 + (s / 13) * (W * 0.26);
        const phase = ((t * (220 + (s % 4) * 55) + s * 90) % H);
        ctx.strokeStyle = '#CCFBF1';
        ctx.lineWidth = 4 + (s % 3) * 2;
        ctx.globalAlpha = 0.24 + (s % 3) * 0.1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + Math.sin(t + s) * 8, H * 0.88);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(sx, phase, 4, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rising mist clouds at pool base
      for (let m = 0; m < 6; m++) {
        const mx = W * 0.25 + (m / 5) * (W * 0.5) + Math.sin(t + m) * 24;
        const my = H * 0.86;
        const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
        mg.addColorStop(0, 'rgba(204, 251, 241, 0.32)');
        mg.addColorStop(1, 'transparent');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, 130, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'mihrab-light': {
      // Ornate Architectural Mihrab Arch Backdrop
      const cx = W / 2;
      const archW = W * 0.72;
      const archTop = H * 0.14;
      const archBot = H * 0.88;
      const radial = ctx.createRadialGradient(cx, H * 0.42, 20, cx, H * 0.42, archW * 0.7);
      radial.addColorStop(0, 'rgba(253, 230, 138, 0.35)');
      radial.addColorStop(1, 'transparent');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = goldColor;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(cx - archW / 2, archBot);
      ctx.lineTo(cx - archW / 2, H * 0.42);
      ctx.quadraticCurveTo(cx - archW / 2, archTop + 40, cx, archTop);
      ctx.quadraticCurveTo(cx + archW / 2, archTop + 40, cx + archW / 2, H * 0.42);
      ctx.lineTo(cx + archW / 2, archBot);
      ctx.stroke();

      // Gentle ascending golden stars
      for (let i = 0; i < 20; i++) {
        const px = cx + Math.sin(i * 1.9 + t * 0.7) * (archW * 0.38);
        const py = H - ((i * 89 + t * 32) % (H * 0.78)) - H * 0.08;
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 2 + i);
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'clouds-sunset': {
      // Glowing sunset orb low near center
      const glow = ctx.createRadialGradient(W * 0.5, H * 0.68, 20, W * 0.5, H * 0.68, W * 0.75);
      glow.addColorStop(0, 'rgba(254, 215, 170, 0.48)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Sculpted drifting layered cloud puffs
      for (let c = 0; c < 8; c++) {
        const cx = ((c * 290 + t * (24 + (c % 3) * 10)) % (W + 420)) - 210;
        const cy = H * (0.18 + (c % 4) * 0.19);
        const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
        cg.addColorStop(0, c % 2 === 0 ? 'rgba(253, 230, 138, 0.25)' : 'rgba(244, 114, 182, 0.22)');
        cg.addColorStop(1, 'transparent');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 210, 75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'emerald-marble': {
      // Flowing Metallic Gold & Emerald Silk Ribbons
      for (let s = 0; s < 7; s++) {
        ctx.beginPath();
        const yBase = H * (0.15 + s * 0.12);
        ctx.moveTo(0, yBase);
        for (let x = 0; x <= W; x += 24) {
          const y =
            yBase +
            Math.sin(x * 0.0045 + t * 0.7 + s * 0.8) * 58 +
            Math.cos(x * 0.009 - t * 0.4) * 24;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = s % 2 === 0 ? goldColor : '#34D399';
        ctx.lineWidth = s % 2 === 0 ? 3 : 18;
        ctx.globalAlpha = s % 2 === 0 ? 0.34 : 0.12;
        ctx.stroke();
      }
      break;
    }

    case 'autumn-valley': {
      // Warm Valley Ridges
      ctx.fillStyle = '#3B180E';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) {
        ctx.lineTo(x, H * 0.72 + Math.sin(x * 0.006) * 44);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Golden Breeze Mist + Varied Gliding Leaves
      for (let i = 0; i < 20; i++) {
        const lx = ((i * 157 + t * 42 + Math.sin(t + i) * 40) % (W + 60)) - 30;
        const ly = ((i * 119 + t * (36 + (i % 4) * 10)) % (H + 60)) - 30;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(t * 1.2 + i);
        ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#EA580C';
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(14, 0, 0, 14);
        ctx.quadraticCurveTo(-14, 0, 0, -14);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'blossom-twilight': {
      // Soft twilight hills + floating glowing blossoms & warm light
      const glow = ctx.createRadialGradient(W * 0.5, H * 0.75, 20, W * 0.5, H * 0.75, W * 0.65);
      glow.addColorStop(0, 'rgba(244, 114, 182, 0.25)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      for (let p = 0; p < 22; p++) {
        const px = ((p * 179 + Math.sin(t * 1.1 + p) * 45) % W + W) % W;
        const py = ((p * 103 + t * (30 + (p % 4) * 9)) % (H + 50)) - 25;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 0.8 + p);
        ctx.fillStyle = p % 3 === 0 ? goldColor : '#FBCFE8';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }

  ctx.restore();
}
