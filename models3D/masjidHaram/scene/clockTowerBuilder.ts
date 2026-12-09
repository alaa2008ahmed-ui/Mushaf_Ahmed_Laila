import * as THREE from 'three';
import type { LightingPreset } from './typesAndPaths';

export interface ClockTowerBuildParams {
  own: <T extends { dispose: () => void }>(res: T) => T;
  maxAniso: number;
  centerX: number;
  centerZ: number;
  foundBaseY: number;
  clockHandPivots: Array<{ hourPivot: THREE.Group; minutePivot: THREE.Group }>;
  sidewalkMat: THREE.Material;
  baseGraniteMat: THREE.Material;
  initialPreset: LightingPreset;
}

export interface ClockTowerBuildOutput {
  group: THREE.Group;
  applyLighting: (preset: LightingPreset) => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  wrapRepeat = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  if (wrapRepeat || repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so warm hotel windows stay consistent across sessions */
function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/** Draw subtle limestone ashlar masonry texture */
function createLimestoneTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d9c4a8';
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(4011);
  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = Math.floor((rand() - 0.5) * 14);
      const red = Math.min(255, Math.max(0, 217 + shade));
      const grn = Math.min(255, Math.max(0, 196 + shade));
      const blu = Math.min(255, Math.max(0, 168 + shade - 2));
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(col * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
    }
    ctx.fillStyle = 'rgba(130, 108, 82, 0.24)';
    ctx.fillRect(0, r * rh, 512, 1.4);
  }
  return makeTex(c, maxAniso, 2, 4, true);
}

/** Seafoam/teal-emerald reflective hotel curtain-wall glass with limestone mullions */
function createCurtainWallTexture(
  maxAniso: number,
  isNight: boolean,
  cols = 8,
  rows = 18,
  seed = 7711
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  // Warm sandy limestone frame backing
  ctx.fillStyle = isNight ? '#5c4f41' : '#d7c1a4';
  ctx.fillRect(0, 0, 512, 1024);

  const rand = seededRand(seed);
  const padX = 12;
  const cellW = (512 - padX * 2) / cols;
  const cellH = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * cellH;
    // Spandrel limestone/bronze horizontal slab band
    ctx.fillStyle = isNight ? '#443a31' : '#cbb293';
    ctx.fillRect(0, y, 512, cellH * 0.24);
    ctx.fillStyle = isNight ? '#7c6540' : '#bfa065';
    ctx.fillRect(0, y + cellH * 0.22, 512, 2.2);

    const wy = y + cellH * 0.26;
    const wh = cellH * 0.70;

    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 4;
      const ww = cellW - 8;
      const litRoll = rand();

      if (isNight && litRoll < 0.34) {
        const warmGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (litRoll < 0.14) {
          warmGrad.addColorStop(0, '#fff3c4');
          warmGrad.addColorStop(1, '#f3c168');
        } else {
          warmGrad.addColorStop(0, '#f7d996');
          warmGrad.addColorStop(1, '#c89242');
        }
        ctx.fillStyle = warmGrad;
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        const gGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (isNight) {
          gGrad.addColorStop(0, '#17363a');
          gGrad.addColorStop(0.55, '#1f494d');
          gGrad.addColorStop(1, '#10282c');
        } else {
          const shift = Math.floor((rand() - 0.5) * 16);
          gGrad.addColorStop(0, `rgb(${64 + shift}, ${126 + shift}, ${124 + shift})`);
          gGrad.addColorStop(0.5, `rgb(${84 + shift}, ${148 + shift}, ${144 + shift})`);
          gGrad.addColorStop(1, `rgb(${54 + shift}, ${108 + shift}, ${108 + shift})`);
        }
        ctx.fillStyle = gGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Diagonal sky specular sheen across daytime teal glass
        if (!isNight && (r + col) % 3 === 0) {
          ctx.fillStyle = 'rgba(218, 245, 240, 0.20)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.15);
          ctx.lineTo(wx + ww * 0.65, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.58);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Fine dark bronze vertical center mullion inside each hotel bay
      ctx.fillStyle = isNight ? 'rgba(20, 26, 28, 0.75)' : 'rgba(62, 56, 48, 0.45)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      // Subtle pointed-arch Islamic transom silhouette on every 6th floor
      if (r % 6 === 0) {
        ctx.strokeStyle = isNight ? '#c9a34e' : '#b79144';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.4);
        ctx.quadraticCurveTo(wx + ww * 0.5, wy - wh * 0.08, wx + ww, wy + wh * 0.4);
        ctx.stroke();
      }
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/** Grand tiered limestone podium arcade texture (repeating classical Islamic arches) */
function createPodiumArcadeTexture(
  maxAniso: number,
  isNight: boolean,
  repeatX = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = isNight ? '#5f5141' : '#dcc7ab';
  ctx.fillRect(0, 0, 1024, 512);

  // Horizontal stepped stone bands
  const bands = [0, 148, 304, 466];
  bands.forEach((by) => {
    ctx.fillStyle = isNight ? '#463b2f' : '#c8b090';
    ctx.fillRect(0, by, 1024, 18);
    ctx.fillStyle = isNight ? '#b59042' : '#c9a34c';
    ctx.fillRect(0, by + 18, 1024, 4);
  });

  const rand = seededRand(9021);
  const tiers = [
    { y: 36, h: 100, cols: 12 },
    { y: 184, h: 108, cols: 10 },
    { y: 340, h: 114, cols: 8 },
  ];

  tiers.forEach((tier, tIdx) => {
    const cw = 1024 / tier.cols;
    for (let i = 0; i < tier.cols; i++) {
      const cx = i * cw + cw * 0.5;
      const aw = cw * 0.64;
      const ax = cx - aw * 0.5;
      const ay = tier.y;
      const ah = tier.h;

      // Ablaq alternating stone arch surround
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax - 5, ay + ah);
      ctx.lineTo(ax - 5, ay + ah * 0.36);
      ctx.quadraticCurveTo(cx, ay - ah * 0.12, ax + aw + 5, ay + ah * 0.36);
      ctx.lineTo(ax + aw + 5, ay + ah);
      ctx.closePath();
      ctx.fillStyle = isNight ? '#3d332a' : '#b79d7c';
      ctx.fill();
      ctx.restore();

      // Inner pointed arch glazing
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + ah * 0.38);
      ctx.quadraticCurveTo(cx, ay - ah * 0.06, ax + aw, ay + ah * 0.38);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();
      const lit = isNight && (tIdx === 2 || rand() < 0.65);
      const grad = ctx.createLinearGradient(cx, ay, cx, ay + ah);
      if (lit) {
        grad.addColorStop(0, '#ffe8a3');
        grad.addColorStop(0.65, '#eab354');
        grad.addColorStop(1, '#b87c2c');
      } else if (isNight) {
        grad.addColorStop(0, '#1c3235');
        grad.addColorStop(1, '#0f1e21');
      } else {
        grad.addColorStop(0, '#2a4a4c');
        grad.addColorStop(0.55, '#3b6465');
        grad.addColorStop(1, '#1d3336');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#c8a146';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Decorative vertical mullions inside arch
      ctx.strokeStyle = isNight ? 'rgba(65,45,20,0.45)' : 'rgba(218,195,158,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, ay + ah * 0.14);
      ctx.lineTo(cx, ay + ah);
      ctx.moveTo(ax, ay + ah * 0.56);
      ctx.lineTo(ax + aw, ay + ah * 0.56);
      ctx.stroke();
      ctx.restore();

      // Pier vertical relief flutes
      ctx.fillStyle = isNight ? '#4f4337' : '#e8d7be';
      ctx.fillRect(i * cw + 2, ay, 5, ah);
    }
  });

  // Top crenellation/gold cornice frieze
  ctx.fillStyle = isNight ? '#2b241e' : '#584440';
  ctx.fillRect(0, 0, 1024, 16);
  for (let x = 8; x < 1024; x += 24) {
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(x, 3, 12, 10);
  }
  return makeTex(c, maxAniso, repeatX, 1, true);
}

/** Dark charcoal-slate Royal Entrance Portal emerald banner */
function createRoyalPortalBannerTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 192);
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  if (isNight) {
    bg.addColorStop(0, '#044d38');
    bg.addColorStop(0.5, '#076f52');
    bg.addColorStop(1, '#044230');
  } else {
    bg.addColorStop(0, '#0b4736');
    bg.addColorStop(0.5, '#115e48');
    bg.addColorStop(1, '#0a3d2e');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Double gold ornate frame
  ctx.strokeStyle = '#e5c158';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 172);
  ctx.strokeStyle = '#9c7822';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 980, 148);

  // Corner gold rosettes
  [
    [42, 42],
    [982, 42],
    [42, 150],
    [982, 150],
  ].forEach(([rx, ry]) => {
    ctx.fillStyle = '#f2d16b';
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
  ctx.shadowColor = isNight ? 'rgba(255, 240, 170, 0.85)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = isNight ? 18 : 6;
  ctx.fillStyle = isNight ? '#fff3c4' : '#f3d26b';
  ctx.fillText('وقف الملك عبدالعزيز للحرمين الشريفين', 512, 98);
  return makeTex(c, maxAniso);
}

/** Dark bronze-taupe gilded pointed-arch transition crown texture (below cantilevered deck) */
function createBronzeArchCrownTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  // Iconic dark plum-taupe/bronze mosaic background (#554242 day)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    bg.addColorStop(0, '#2a2224');
    bg.addColorStop(0.5, '#3b2f32');
    bg.addColorStop(1, '#231c1e');
  } else {
    bg.addColorStop(0, '#4d3b3b');
    bg.addColorStop(0.5, '#5e4948');
    bg.addColorStop(1, '#463636');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Horizontal gilded lattice belts
  [0, 232, 482].forEach((by) => {
    ctx.fillStyle = '#c89e3c';
    ctx.fillRect(0, by, 1024, 28);
    ctx.fillStyle = '#6f5420';
    for (let x = 8; x < 1024; x += 28) {
      ctx.fillRect(x, by + 6, 14, 16);
    }
  });

  // Two tiers of golden pointed Islamic arches (upper 9 arches, lower 7 arches)
  const rows = [
    { y: 40, h: 180, count: 9 },
    { y: 274, h: 196, count: 7 },
  ];
  rows.forEach((row) => {
    const cw = 1024 / row.count;
    for (let i = 0; i < row.count; i++) {
      const cx = i * cw + cw * 0.5;
      const aw = cw * 0.72;
      const ax = cx - aw * 0.5;
      const ay = row.y;
      const ah = row.h;

      // Golden spandrel floral medallions above arch haunches
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(ax + 8, ay + 18, 6, 0, Math.PI * 2);
      ctx.arc(ax + aw - 8, ay + 18, 6, 0, Math.PI * 2);
      ctx.fill();

      // Recessed dark-emerald / warm-gold backlit pointed arch niche
      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + ah * 0.42);
      ctx.bezierCurveTo(ax, ay + ah * 0.14, cx - aw * 0.18, ay + 4, cx, ay);
      ctx.bezierCurveTo(cx + aw * 0.18, ay + 4, ax + aw, ay + ah * 0.14, ax + aw, ay + ah * 0.42);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();

      const nicheGrad = ctx.createLinearGradient(cx, ay, cx, ay + ah);
      if (isNight) {
        nicheGrad.addColorStop(0, '#0d6b52');
        nicheGrad.addColorStop(0.55, '#074535');
        nicheGrad.addColorStop(1, '#1f292b');
      } else {
        nicheGrad.addColorStop(0, '#272022');
        nicheGrad.addColorStop(0.55, '#342c2e');
        nicheGrad.addColorStop(1, '#1d1719');
      }
      ctx.fillStyle = nicheGrad;
      ctx.fill();

      ctx.strokeStyle = isNight ? '#f0cf65' : '#dbb247';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Inner twin lancet tracery
      ctx.strokeStyle = 'rgba(219, 178, 71, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, ay + ah * 0.25);
      ctx.lineTo(cx, ay + ah);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, ay + ah * 0.28, aw * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  return makeTex(c, maxAniso);
}

/** 4-sided Illuminated Arabic Calligraphy Frieze below the Clock Housing */
function createCalligraphyFriezeTexture(
  text: string,
  maxAniso: number,
  isNight: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  if (isNight) {
    bg.addColorStop(0, '#059669');
    bg.addColorStop(0.5, '#10b981');
    bg.addColorStop(1, '#047857');
  } else {
    bg.addColorStop(0, '#3e2f2f');
    bg.addColorStop(0.5, '#523f3e');
    bg.addColorStop(1, '#382a2a');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 160);

  // Subtle geometric diamond mosaic grid inside panel
  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(218, 179, 78, 0.12)';
  ctx.lineWidth = 1.5;
  for (let x = -160; x < 1184; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 160, 160);
    ctx.moveTo(x + 160, 0);
    ctx.lineTo(x, 160);
    ctx.stroke();
  }

  // Ornate upper & lower 24k gold borders
  ctx.fillStyle = isNight ? '#a7f3d0' : '#deb84a';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 146, 1024, 14);
  ctx.strokeStyle = isNight ? '#064e3b' : '#7a5c18';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 988, 124);

  // Flanking gold ornamental diamond cartouches
  [54, 970].forEach((dx) => {
    ctx.save();
    ctx.translate(dx, 80);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = isNight ? '#ecfdf5' : '#e6c155';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.fillStyle = isNight ? '#047857' : '#3c2d2d';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
  });

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
  ctx.shadowColor = isNight ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = isNight ? 16 : 5;
  ctx.fillStyle = isNight ? '#ffffff' : '#f3d26c';
  ctx.fillText(text, 512, 82);
  return makeTex(c, maxAniso);
}

/** 1024×1024 Makkah Royal Clock Dial with Gold Arabesque Spandrels, Saw-tooth Ring, Fluted Bars & Saudi Emblem */
function createClockDialTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  const cx = 512;
  const cy = 512;
  const dialR = 428;

  // 1. Rich corner spandrel backing (ornate gold-arabesque filigree mosaic)
  const spGrad = ctx.createRadialGradient(cx, cy, 380, cx, cy, 720);
  if (isNight) {
    spGrad.addColorStop(0, '#074534');
    spGrad.addColorStop(0.55, '#0b382b');
    spGrad.addColorStop(1, '#1a2723');
  } else {
    spGrad.addColorStop(0, '#4f3d37');
    spGrad.addColorStop(0.55, '#685042');
    spGrad.addColorStop(1, '#3f302b');
  }
  ctx.fillStyle = spGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Diagonal gold filigree lattice in corners
  ctx.strokeStyle = isNight ? 'rgba(110, 231, 183, 0.25)' : 'rgba(224, 187, 86, 0.34)';
  ctx.lineWidth = 3;
  for (let i = -1024; i < 2048; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1024, 1024);
    ctx.moveTo(i + 1024, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
  }

  // Ornate corner rosette medallions + scrolling golden arabesque arcs
  [
    [104, 104],
    [920, 104],
    [104, 920],
    [920, 920],
  ].forEach(([rx, ry]) => {
    const rGrad = ctx.createRadialGradient(rx, ry, 8, rx, ry, 76);
    rGrad.addColorStop(0, isNight ? '#fef08a' : '#f7dd7c');
    rGrad.addColorStop(0.55, '#c99b32');
    rGrad.addColorStop(1, isNight ? '#065f46' : '#5a4120');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(rx, ry, 72, 0, Math.PI * 2);
    ctx.fill();

    // 8-pointed golden Islamic star inside each spandrel medallion
    ctx.fillStyle = isNight ? '#064e3b' : '#3d2e28';
    for (let s = 0; s < 2; s++) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate((s * Math.PI) / 4);
      ctx.fillRect(-34, -34, 68, 68);
      ctx.restore();
    }
    ctx.fillStyle = '#f4d46c';
    ctx.beginPath();
    ctx.arc(rx, ry, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  // Outer square double gold frame
  ctx.strokeStyle = isNight ? '#d4af37' : '#e5be52';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 1006, 1006);
  ctx.strokeStyle = '#7c5d19';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 976);

  // 2. Sculpted Outer Gold Bezel Ring & Saw-Tooth Scalloped Inner Border
  const bezGrad = ctx.createRadialGradient(cx, cy, dialR - 8, cx, cy, dialR + 46);
  bezGrad.addColorStop(0, '#f9e38a');
  bezGrad.addColorStop(0.45, '#cfa236');
  bezGrad.addColorStop(0.85, '#7e5d18');
  bezGrad.addColorStop(1, '#e8c456');
  ctx.beginPath();
  ctx.arc(cx, cy, dialR + 44, 0, Math.PI * 2);
  ctx.fillStyle = bezGrad;
  ctx.fill();

  // Dark recess ring with 48 saw-tooth gold mosaic triangles
  ctx.beginPath();
  ctx.arc(cx, cy, dialR + 18, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#043c2c' : '#3b2d26';
  ctx.fill();

  const teeth = 48;
  for (let t = 0; t < teeth; t++) {
    const a0 = (t / teeth) * Math.PI * 2;
    const a1 = ((t + 0.5) / teeth) * Math.PI * 2;
    const a2 = ((t + 1) / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * (dialR + 18), cy + Math.sin(a0) * (dialR + 18));
    ctx.lineTo(cx + Math.cos(a1) * (dialR - 1), cy + Math.sin(a1) * (dialR - 1));
    ctx.lineTo(cx + Math.cos(a2) * (dialR + 18), cy + Math.sin(a2) * (dialR + 18));
    ctx.closePath();
    ctx.fillStyle = t % 2 === 0 ? '#f0cf65' : '#c79b30';
    ctx.fill();
  }

  // 3. Circular Clock Dial (Day: luminous ivory glass mosaic / Night: vivid emerald-mint LED mosaic)
  const dialGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, dialR);
  if (isNight) {
    dialGrad.addColorStop(0, '#6ee7b7');
    dialGrad.addColorStop(0.55, '#34d399');
    dialGrad.addColorStop(1, '#10b981');
  } else {
    dialGrad.addColorStop(0, '#fcfbf7');
    dialGrad.addColorStop(0.7, '#f2efe7');
    dialGrad.addColorStop(1, '#e5e0d4');
  }
  ctx.beginPath();
  ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
  ctx.fillStyle = dialGrad;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = isNight ? '#065f46' : '#8a6b29';
  ctx.stroke();

  // Subtle concentric mosaic rings & inner arabesque star shimmer
  ctx.save();
  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.18)' : 'rgba(176, 154, 114, 0.28)';
  ctx.lineWidth = 2.5;
  [398, 250, 176].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Delicate 24-ray central medallion rosette
  ctx.strokeStyle = isNight ? 'rgba(236, 253, 245, 0.14)' : 'rgba(195, 165, 102, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Fine outer minute ticks (60 ticks)
  for (let m = 0; m < 60; m++) {
    if (m % 5 === 0) continue;
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = isNight ? 'rgba(240,253,244,0.82)' : '#44403c';
    ctx.fillRect(398, -3, 24, 6);
    ctx.restore();
  }

  // 5. 12 Authentic Fluted Radiating Hour Marker Bars
  for (let h = 0; h < 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = h % 3 === 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    const rInner = isCardinal ? 258 : 272;
    const rOuter = 412;
    const len = rOuter - rInner;

    if (isNight) {
      const wHalf = isCardinal ? 22 : 16;
      ctx.fillStyle = '#065f46';
      ctx.fillRect(rInner - 4, -wHalf - 3, len + 8, (wHalf + 3) * 2);
      ctx.fillStyle = '#f8fffc';
      ctx.fillRect(rInner, -wHalf, len, wHalf * 2);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(rInner + 6, -3.5, len - 12, 7);
    } else if (isCardinal) {
      ctx.fillStyle = '#1f2326';
      ctx.fillRect(rInner, -22, len, 13);
      ctx.fillRect(rInner, 9, len, 13);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(rInner + 14, -4.5, len - 24, 9);
      ctx.fillStyle = '#b9933c';
      ctx.fillRect(rInner, -24.5, len, 2.5);
      ctx.fillRect(rInner, 22, len, 2.5);
    } else {
      ctx.fillStyle = '#1f2326';
      ctx.fillRect(rInner, -16, len, 10);
      ctx.fillRect(rInner, 6, len, 10);
      ctx.fillStyle = '#6b7280';
      ctx.fillRect(rInner + 14, -2.5, len - 24, 5);
    }
    ctx.restore();
  }

  // 6. Iconic Golden Saudi National Emblem (Palm Tree + Two Crossed Curved Swords) at 12 o'clock center
  ctx.save();
  ctx.translate(cx, cy - 110);
  const embColor = isNight ? '#f0fdf4' : '#b78926';
  const embHi = isNight ? '#fef9c3' : '#e6be53';
  ctx.fillStyle = embColor;
  ctx.strokeStyle = embColor;

  // Palm trunk
  ctx.beginPath();
  ctx.moveTo(-7, 26);
  ctx.lineTo(-4, -34);
  ctx.lineTo(4, -34);
  ctx.lineTo(7, 26);
  ctx.closePath();
  ctx.fill();

  // Graceful symmetrical palm fronds (5 per side + top plume)
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  [-1, 1].forEach((dir) => {
    [
      [58, -54, 28, -58],
      [68, -28, 36, -42],
      [62, -4, 34, -22],
      [44, 10, 22, -10],
    ].forEach(([ex, ey, qx, qy]) => {
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(dir * qx, qy, dir * ex, ey);
      ctx.stroke();
    });
  });
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, -68);
  ctx.stroke();

  // Two crossed curved Arabian scimitars below the palm
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = embHi;
  ctx.beginPath();
  ctx.moveTo(-64, 58);
  ctx.quadraticCurveTo(0, 44, 56, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 58);
  ctx.quadraticCurveTo(0, 44, -56, 4);
  ctx.stroke();
  // Cross-guards / hilts
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58, 42);
  ctx.lineTo(-42, 62);
  ctx.moveTo(58, 42);
  ctx.lineTo(42, 62);
  ctx.stroke();
  ctx.restore();

  // Subtle decorative gold ring around center pivot
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#047857' : '#c89b34';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#ecfdf5' : '#f4d571';
  ctx.fill();

  return makeTex(c, maxAniso);
}

/** Stepped Curved-Ogee Gable Calligraphy Texture ("الله أكبر" N/S, Shahada E/W) */
function createGableCalligraphyTexture(
  variant: 'takbir' | 'shahada',
  maxAniso: number,
  isNight: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    bg.addColorStop(0, '#059669');
    bg.addColorStop(0.5, '#10b981');
    bg.addColorStop(1, '#047857');
  } else {
    bg.addColorStop(0, '#f8f5ec');
    bg.addColorStop(0.55, '#eee9dc');
    bg.addColorStop(1, '#e1d9c6');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle geometric diamond mosaic sheen
  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(182, 152, 92, 0.22)';
  ctx.lineWidth = 2;
  for (let x = -512; x < 1536; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 512, 512);
    ctx.moveTo(x + 512, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Ornate inner gold border frame
  ctx.strokeStyle = isNight ? '#a7f3d0' : '#cfa236';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 984, 472);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (variant === 'takbir') {
    // Authentic monumental "الله أكبر" arrangement matching real North/South faces
    ctx.shadowColor = isNight ? 'rgba(255,255,255,0.95)' : 'rgba(120,90,30,0.32)';
    ctx.shadowBlur = isNight ? 24 : 6;
    ctx.fillStyle = isNight ? '#ffffff' : '#1b4738';
    ctx.strokeStyle = isNight ? '#d1fae5' : '#c99b32';
    ctx.lineWidth = 5;

    ctx.font = 'bold 215px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('الله', 680, 272);
    ctx.fillText('الله', 680, 272);

    ctx.save();
    ctx.translate(310, 286);
    ctx.rotate(-0.07);
    ctx.font = 'bold 165px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('أكبر', 0, 0);
    ctx.fillText('أكبر', 0, 0);
    ctx.restore();

    // Subtle decorative gold floral accent dot near apex
    ctx.shadowBlur = 0;
    ctx.fillStyle = isNight ? '#fef08a' : '#d4af37';
    ctx.beginPath();
    ctx.arc(512, 92, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Authentic East/West Shahada gable ("لا إله إلا الله محمد رسول الله")
    ctx.shadowColor = isNight ? 'rgba(255,255,255,0.95)' : 'rgba(120,90,30,0.32)';
    ctx.shadowBlur = isNight ? 20 : 5;
    ctx.fillStyle = isNight ? '#ffffff' : '#1b4738';
    ctx.strokeStyle = isNight ? '#d1fae5' : '#c99b32';
    ctx.lineWidth = 3.5;

    ctx.font = 'bold 98px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('لا إله إلا الله', 512, 206);
    ctx.fillText('لا إله إلا الله', 512, 206);

    ctx.font = 'bold 90px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('محمد رسول الله', 512, 344);
    ctx.fillText('محمد رسول الله', 512, 344);
  }

  return makeTex(c, maxAniso);
}

/** Corner turret oval gold calligraphy plaque ("سبحان الله") */
function createTurretOvalTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.clearRect(0, 0, 256, 384);

  ctx.beginPath();
  ctx.ellipse(128, 192, 114, 174, 0, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#059669' : '#3d2e2e';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = isNight ? '#fef08a' : '#e0b84b';
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isNight ? '#ffffff' : '#f5d674';
  ctx.font = 'bold 54px "Amiri", "Noto Naskh Arabic", serif';
  ctx.fillText('سبحان', 128, 152);
  ctx.fillText('الله', 128, 232);
  return makeTex(c, maxAniso);
}

/** Faceted sapphire-teal / emerald glass diamond-diagrid texture for the bulbous jewel dome */
function createJewelDomeTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const cols = 16;
  const rows = 8;
  const cw = 1024 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.5) * cw;
      const cy = (r + 0.5) * ch;
      const shade = ((r + col) % 2 === 0 ? 1 : -1) * 14;
      const grad = ctx.createLinearGradient(cx - cw * 0.5, cy - ch * 0.5, cx + cw * 0.5, cy + ch * 0.5);
      if (isNight) {
        grad.addColorStop(0, `rgb(${24 + shade}, ${196 + shade}, ${154 + shade})`);
        grad.addColorStop(0.5, `rgb(${16 + shade}, ${156 + shade}, ${134 + shade})`);
        grad.addColorStop(1, `rgb(${10}, ${104 + shade}, ${96 + shade})`);
      } else {
        grad.addColorStop(0, `rgb(${44 + shade}, ${148 + shade}, ${160 + shade})`);
        grad.addColorStop(0.5, `rgb(${26 + shade}, ${112 + shade}, ${126 + shade})`);
        grad.addColorStop(1, `rgb(${18}, ${82 + shade}, ${96 + shade})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(col * cw, r * ch, cw, ch);

      // Diamond facet highlight
      ctx.beginPath();
      ctx.moveTo(cx, r * ch);
      ctx.lineTo((col + 1) * cw, cy);
      ctx.lineTo(cx, (r + 1) * ch);
      ctx.lineTo(col * cw, cy);
      ctx.closePath();
      ctx.fillStyle = isNight ? 'rgba(167, 243, 208, 0.28)' : 'rgba(165, 232, 242, 0.24)';
      ctx.fill();
      ctx.strokeStyle = isNight ? '#fde68a' : '#e0b748';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/** Build the stepped curved-ogee gable shape (centered in X, bottom at Y = 0) */
function createOgeeGableShape(halfW: number, shoulderH: number, peakH: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.lineTo(-halfW, shoulderH * 0.65);
  s.lineTo(-halfW * 0.86, shoulderH * 0.65);
  s.lineTo(-halfW * 0.86, shoulderH);
  s.bezierCurveTo(
    -halfW * 0.56,
    shoulderH * 1.04,
    -halfW * 0.24,
    peakH * 0.72,
    0,
    peakH
  );
  s.bezierCurveTo(
    halfW * 0.24,
    peakH * 0.72,
    halfW * 0.56,
    shoulderH * 1.04,
    halfW * 0.86,
    shoulderH
  );
  s.lineTo(halfW * 0.86, shoulderH * 0.65);
  s.lineTo(halfW, shoulderH * 0.65);
  s.lineTo(halfW, 0);
  s.closePath();
  return s;
}

/**
 * Builds the photorealistic 360° Makkah Royal Clock Tower (Abraj Al-Bait /
 * وقف الملك عبدالعزيز للحرمين الشريفين) with flanking wing towers, skybridges,
 * royal dark-slate entrance portal, double-tier gilded bronze arch crown,
 * illuminated Arabic calligraphy frieze, 4 fluted corner turrets, authentic
 * gold-filigree clock dials with Saudi palm-and-swords emblem & real-time hands,
 * stepped "الله أكبر" / Shahada ogee gables, sapphire-teal glass diamond-diagrid
 * jewel dome with 16 3D helical gold ribs, fluted golden minaret spire, colossal
 * symmetrical upward-opening 24k gold crescent (Al-Hilal), and live Day/Sunset/Night switching.
 */
export function buildMakkahClockTower(params: ClockTowerBuildParams): ClockTowerBuildOutput {
  const {
    own,
    maxAniso,
    centerX: clkX,
    centerZ: clkZ,
    foundBaseY,
    clockHandPivots,
    sidewalkMat,
    baseGraniteMat,
    initialPreset,
  } = params;

  const group = new THREE.Group();
  group.name = 'clock-tower';

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, bottomY + h * 0.5, z);
    parent.add(mesh);
    return mesh;
  };

  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  // =========================================================================
  // 1. PROCEDURAL TEXTURES (DAY & NIGHT VARIANTS) & PBR MATERIALS
  // =========================================================================
  const limestoneTex = own(createLimestoneTexture(maxAniso));
  const shaftDayTex = own(createCurtainWallTexture(maxAniso, false, 11, 18, 7711));
  const shaftNightTex = own(createCurtainWallTexture(maxAniso, true, 11, 18, 7711));
  const wingDayTex = own(createCurtainWallTexture(maxAniso, false, 9, 17, 4423));
  const wingNightTex = own(createCurtainWallTexture(maxAniso, true, 9, 17, 4423));
  const podiumDayTex = own(createPodiumArcadeTexture(maxAniso, false, 2.5));
  const podiumNightTex = own(createPodiumArcadeTexture(maxAniso, true, 2.5));
  const portalBannerDayTex = own(createRoyalPortalBannerTexture(maxAniso, false));
  const portalBannerNightTex = own(createRoyalPortalBannerTexture(maxAniso, true));
  const bronzeArchDayTex = own(createBronzeArchCrownTexture(maxAniso, false));
  const bronzeArchNightTex = own(createBronzeArchCrownTexture(maxAniso, true));

  const friezeNSDayTex = own(
    createCalligraphyFriezeTexture('ربنا تقبل منا إنك أنت السميع العليم', maxAniso, false)
  );
  const friezeNSNightTex = own(
    createCalligraphyFriezeTexture('ربنا تقبل منا إنك أنت السميع العليم', maxAniso, true)
  );
  const friezeEWDayTex = own(
    createCalligraphyFriezeTexture('وقف الملك عبدالعزيز للحرمين الشريفين', maxAniso, false)
  );
  const friezeEWNightTex = own(
    createCalligraphyFriezeTexture('وقف الملك عبدالعزيز للحرمين الشريفين', maxAniso, true)
  );

  const dialDayTex = own(createClockDialTexture(maxAniso, false));
  const dialNightTex = own(createClockDialTexture(maxAniso, true));
  const gableTakbirDayTex = own(createGableCalligraphyTexture('takbir', maxAniso, false));
  const gableTakbirNightTex = own(createGableCalligraphyTexture('takbir', maxAniso, true));
  const gableShahadaDayTex = own(createGableCalligraphyTexture('shahada', maxAniso, false));
  const gableShahadaNightTex = own(createGableCalligraphyTexture('shahada', maxAniso, true));
  const turretOvalDayTex = own(createTurretOvalTexture(maxAniso, false));
  const turretOvalNightTex = own(createTurretOvalTexture(maxAniso, true));
  const jewelDomeDayTex = own(createJewelDomeTexture(maxAniso, false));
  const jewelDomeNightTex = own(createJewelDomeTexture(maxAniso, true));

  const sandStoneMat = own(
    new THREE.MeshStandardMaterial({
      map: limestoneTex,
      color: 0xe6d4ba,
      roughness: 0.62,
      metalness: 0.05,
    })
  );
  const creamTrimMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf2eadb,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const whiteTentMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const royalSlateMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x2d3237,
      roughness: 0.46,
      metalness: 0.24,
    })
  );
  const ablaqCreamMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xeadcc4,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const bronzeTaupeMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x544141,
      roughness: 0.42,
      metalness: 0.28,
    })
  );
  const royalGoldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe1ba4c,
      roughness: 0.26,
      metalness: 0.72,
      emissive: new THREE.Color(0x523c0a),
      emissiveIntensity: 0.2,
    })
  );
  const crescentGoldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf58,
      roughness: 0.2,
      metalness: 0.78,
      emissive: new THREE.Color(0xd9a726),
      emissiveIntensity: 0.32,
    })
  );
  const warmVestibuleMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: new THREE.Color(0xf5b841),
      emissiveIntensity: 0.85,
      roughness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const emeraldGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x1d6864,
      roughness: 0.16,
      metalness: 0.48,
      emissive: new THREE.Color(0x0b4a3a),
      emissiveIntensity: 0.18,
    })
  );
  const shaftCurtainMat = own(
    new THREE.MeshStandardMaterial({
      map: shaftDayTex,
      roughness: 0.28,
      metalness: 0.36,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const wingCurtainMat = own(
    new THREE.MeshStandardMaterial({
      map: wingDayTex,
      roughness: 0.3,
      metalness: 0.34,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const podiumArcadeMat = own(
    new THREE.MeshStandardMaterial({
      map: podiumDayTex,
      roughness: 0.52,
      metalness: 0.12,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const portalBannerMat = own(
    new THREE.MeshStandardMaterial({
      map: portalBannerDayTex,
      roughness: 0.32,
      metalness: 0.16,
      emissive: new THREE.Color(0x14532d),
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const bronzeArchCrownMat = own(
    new THREE.MeshStandardMaterial({
      map: bronzeArchDayTex,
      roughness: 0.38,
      metalness: 0.26,
      emissive: new THREE.Color(0x064e3b),
      emissiveIntensity: 0.08,
    })
  );
  const housingBackingMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x4b3a39,
      roughness: 0.4,
      metalness: 0.26,
      emissive: new THREE.Color(0x06382b),
      emissiveIntensity: 0.05,
    })
  );
  const friezeNSMat = own(
    new THREE.MeshStandardMaterial({
      map: friezeNSDayTex,
      roughness: 0.3,
      metalness: 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: friezeNSDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const friezeEWMat = own(
    new THREE.MeshStandardMaterial({
      map: friezeEWDayTex,
      roughness: 0.3,
      metalness: 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: friezeEWDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const clockDialMat = own(
    new THREE.MeshStandardMaterial({
      map: dialDayTex,
      roughness: 0.24,
      metalness: 0.08,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: dialDayTex,
      emissiveIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const clockHandMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x181c20,
      roughness: 0.28,
      metalness: 0.45,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const gableTakbirMat = own(
    new THREE.MeshStandardMaterial({
      map: gableTakbirDayTex,
      roughness: 0.3,
      metalness: 0.1,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: gableTakbirDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const gableShahadaMat = own(
    new THREE.MeshStandardMaterial({
      map: gableShahadaDayTex,
      roughness: 0.3,
      metalness: 0.1,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: gableShahadaDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const turretOvalMat = own(
    new THREE.MeshStandardMaterial({
      map: turretOvalDayTex,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.32,
      metalness: 0.25,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: turretOvalDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const jewelDomeMat = own(
    new THREE.MeshStandardMaterial({
      map: jewelDomeDayTex,
      roughness: 0.14,
      metalness: 0.56,
      emissive: new THREE.Color(0x0d9488),
      emissiveIntensity: 0.14,
    })
  );
  const spireBeaconMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      roughness: 0.18,
      metalness: 0.15,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 0.22,
    })
  );

  // =========================================================================
  // 2. GRAND TIERED PODIUM & ROYAL ENTRANCE PORTAL (y = -1.65 .. 38.0m)
  // =========================================================================
  const podH = 38.0;
  // Sidewalk terrace & dark granite dado plinth spanning full Abraj frontage (168m wide!)
  addBox(group, 168.0, 1.8, 54.0, clkX, foundBaseY, clkZ, sidewalkMat);
  addBox(group, 164.0, 4.6, 50.6, clkX, foundBaseY + 0.4, clkZ, baseGraniteMat);
  // Main arched limestone podium mass (162m wide × 48m deep)
  addBox(group, 162.0, podH - 3.0, 48.0, clkX, 3.0, clkZ, podiumArcadeMat);
  // Corner anchoring limestone piers & projecting cornice belts
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 4.8, podH + 1.2, 4.8, clkX + sx * 79.0, 0.2, clkZ + sz * 22.8, sandStoneMat);
    addBox(group, 5.4, 0.95, 5.4, clkX + sx * 79.0, podH + 1.2, clkZ + sz * 22.8, royalGoldMat);
  });
  addBox(group, 163.4, 1.0, 49.4, clkX, 14.8, clkZ, creamTrimMat);
  addBox(group, 163.6, 1.1, 49.6, clkX, 26.8, clkZ, creamTrimMat);
  addBox(group, 164.4, 1.8, 50.2, clkX, podH - 0.6, clkZ, creamTrimMat);
  addBox(group, 165.0, 0.7, 50.8, clkX, podH - 1.8, clkZ, royalGoldMat);
  addBox(group, 163.0, 2.2, 49.0, clkX, podH + 1.2, clkZ, bronzeTaupeMat);
  addBox(group, 163.6, 0.55, 49.6, clkX, podH + 3.4, clkZ, royalGoldMat);

  // Monumental North Royal Entrance Portal facing King Abdulaziz Gate (-Z face at z ≈ 159.3)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(clkX, 0, clkZ - 25.0);
  // Dark charcoal-slate projecting frontispiece (local z ∈ [-1.70, +1.70])
  addBox(portalGroup, 26.0, 40.0, 3.4, 0, 0, 0, royalSlateMat);
  addBox(portalGroup, 27.4, 1.4, 4.2, 0, 40.0, 0, creamTrimMat);
  addBox(portalGroup, 28.0, 0.7, 4.5, 0, 41.4, 0, royalGoldMat);
  // Flanking golden corner pilasters & stepped stone shoulders (non-coplanar back & front)
  [-1, 1].forEach((sx) => {
    addBox(portalGroup, 2.3, 40.2, 3.85, sx * 12.6, 0, -0.15, sandStoneMat);
    addBox(portalGroup, 0.65, 40.2, 4.08, sx * 11.1, 0, -0.24, royalGoldMat); // z_front = -2.28
    addBox(portalGroup, 0.55, 24.5, 3.94, sx * 5.9, 0, -0.22, royalGoldMat); // z_front = -2.19
  });
  // Emerald gold-lettered overhead banner: "وقف الملك عبدالعزيز للحرمين الشريفين" (fits strictly inside ±10.775 pilasters)
  const bannerPlane = new THREE.Mesh(own(new THREE.PlaneGeometry(21.0, 3.32)), portalBannerMat);
  bannerPlane.position.set(0, 26.24, -1.92);
  bannerPlane.rotation.y = Math.PI;
  portalGroup.add(bannerPlane);
  addBox(portalGroup, 21.3, 0.4, 0.38, 0, 28.02, -1.94, royalGoldMat);
  addBox(portalGroup, 21.3, 0.4, 0.38, 0, 24.08, -1.94, royalGoldMat);

  // Pointed-arch glowing vestibule cleanly offset in front of royalSlateMat (-1.70) to eliminate Z-fighting!
  const doorArchShape = new THREE.Shape();
  doorArchShape.moveTo(-4.1, 0.35);
  doorArchShape.lineTo(-4.1, 12.0);
  doorArchShape.quadraticCurveTo(-4.0, 16.4, 0, 18.2);
  doorArchShape.quadraticCurveTo(4.0, 16.4, 4.1, 12.0);
  doorArchShape.lineTo(4.1, 0.35);
  doorArchShape.closePath();
  const doorArchGeo = own(
    new THREE.ExtrudeGeometry(doorArchShape, { depth: 0.16, bevelEnabled: false, curveSegments: 14 })
  );
  doorArchGeo.translate(0, 0, -0.08);
  const doorArchMesh = new THREE.Mesh(doorArchGeo, warmVestibuleMat);
  doorArchMesh.position.set(0, 0, -1.82); // z ∈ [-1.90, -1.74], cleanly clear of -1.70 and mullions!
  portalGroup.add(doorArchMesh);
  // Dark bronze threshold sill & vertical portal mullions (distinct Z layers, zero coplanar overlaps)
  addBox(portalGroup, 9.6, 0.4, 0.6, 0, 0.18, -1.98, baseGraniteMat);
  [-1.9, 0, 1.9].forEach((mx) => {
    addBox(portalGroup, 0.24, 11.38, 0.14, mx, 0.6, -1.98, royalSlateMat);
  });
  addBox(portalGroup, 8.1, 0.28, 0.2, 0, 12.0, -2.01, royalGoldMat);

  // Hanging golden mosque lantern in entrance arch
  const lanternChain = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 6)),
    royalGoldMat
  );
  lanternChain.position.set(0, 14.8, -2.22);
  const lanternBody = new THREE.Mesh(
    own(new THREE.SphereGeometry(0.76, 10, 8)),
    crescentGoldMat
  );
  lanternBody.scale.set(0.85, 1.3, 0.85);
  lanternBody.position.set(0, 12.5, -2.22);
  portalGroup.add(lanternChain, lanternBody);

  // Ablaq (alternating cream limestone & charcoal-slate) pointed arch voussoirs (staggered in Z so adjacent stones never Z-fight)
  const voussoirCreamGeo = own(new THREE.BoxGeometry(1.02, 1.04, 0.46));
  const voussoirSlateGeo = own(new THREE.BoxGeometry(1.02, 1.04, 0.38));
  for (let vi = 0; vi <= 14; vi++) {
    const t = vi / 14;
    const ang = Math.PI * t;
    const vx = Math.cos(ang) * 4.8;
    const peakLift = Math.sin(ang) * 1.25;
    const vy = 12.2 + Math.sin(ang) * 5.6 + (1 - Math.abs(t - 0.5) * 2) * peakLift;
    const isCream = vi % 2 === 0;
    const vMesh = new THREE.Mesh(
      isCream ? voussoirCreamGeo : voussoirSlateGeo,
      isCream ? ablaqCreamMat : royalSlateMat
    );
    vMesh.position.set(vx, vy, isCream ? -2.08 : -2.02);
    vMesh.rotation.z = ang - Math.PI * 0.5;
    portalGroup.add(vMesh);
  }
  // Ablaq vertical arch jambs (staggered in Z and stopped cleanly below arch springline vi=0/14)
  for (let ji = 0; ji < 10; ji++) {
    const isCream = ji % 2 === 0;
    const jMat = isCream ? ablaqCreamMat : royalSlateMat;
    const jDepth = isCream ? 0.46 : 0.38;
    const jZ = isCream ? -2.08 : -2.02;
    [-1, 1].forEach((sx) => {
      addBox(portalGroup, 1.05, 1.1, jDepth, sx * 4.8, 0.4 + ji * 1.12, jZ, jMat);
    });
  }
  // Flanking double arched doorways (strictly bounded inside ±6.175..±10.775 pilasters with staggered Z & Y clear gaps)
  [-8.5, 8.5].forEach((dx) => {
    addBox(portalGroup, 3.1, 10.14, 0.22, dx, 0.42, -1.84, warmVestibuleMat);
    addBox(portalGroup, 3.5, 0.55, 0.36, dx, 10.58, -1.98, royalGoldMat);
    addBox(portalGroup, 3.1, 7.36, 0.22, dx, 13.6, -1.84, emeraldGlassMat);
    addBox(portalGroup, 3.5, 0.46, 0.36, dx, 20.98, -1.98, royalGoldMat);
  });
  // Upper 5-bay arched loggia balcony above the royal banner (strictly clear of ±10.775 pilasters)
  addBox(portalGroup, 21.3, 0.65, 1.15, 0, 29.8, -2.08, creamTrimMat);
  addBox(portalGroup, 21.4, 0.28, 1.22, 0, 30.46, -2.08, royalGoldMat);
  for (let bi = -2; bi <= 2; bi++) {
    addBox(portalGroup, 3.1, 6.76, 0.22, bi * 4.1, 30.76, -1.84, emeraldGlassMat);
    addBox(portalGroup, 0.62, 6.96, 0.44, bi * 4.1 + 2.05, 30.76, -1.96, ablaqCreamMat);
  }
  addBox(portalGroup, 0.62, 6.96, 0.44, -2 * 4.1 - 2.05, 30.76, -1.96, ablaqCreamMat);
  group.add(portalGroup);

  // Secondary arched entrance porticos on South, East, West sides (full 360° polish, zero coplanar faces)
  [
    { x: clkX, z: clkZ + 24.4, rotY: 0, w: 21.0 },
    { x: clkX + 81.2, z: clkZ, rotY: Math.PI * 0.5, w: 16.0 },
    { x: clkX - 81.2, z: clkZ, rotY: -Math.PI * 0.5, w: 16.0 },
  ].forEach(({ x, z, rotY, w }) => {
    const sp = new THREE.Group();
    sp.position.set(x, 0, z);
    sp.rotation.y = rotY;
    addBox(sp, w, 31.0, 1.8, 0, 0, 0, royalSlateMat);
    addBox(sp, w + 1.2, 1.2, 2.3, 0, 31.0, 0, creamTrimMat);
    addBox(sp, w + 1.6, 0.52, 2.5, 0, 32.2, 0, royalGoldMat);
    addBox(sp, w * 0.44, 12.6, 0.24, 0, 0.4, 1.08, warmVestibuleMat);
    addBox(sp, w * 0.52, 0.58, 0.48, 0, 13.0, 1.16, royalGoldMat);
    addBox(sp, w * 0.72, 2.6, 0.24, 0, 20.6, 1.08, emeraldGlassMat);
    group.add(sp);
  });

  // =========================================================================
  // 3. WIDE SYMMETRICAL ABRAJ AL-BAIT WING TOWERS & OPEN-AIR SKYBRIDGES
  // =========================================================================
  const ridgeGeo = own(new THREE.BoxGeometry(0.45, 0.45, 1.0));
  const finialConeGeo = own(new THREE.ConeGeometry(0.65, 4.4, 6));

  /** Builds a scalloped white concave tensile tent-peak crown atop an inner Abraj wing */
  const addScallopedTentCrown = (
    parent: THREE.Object3D,
    w: number,
    d: number,
    topY: number
  ) => {
    const hw = w * 0.52;
    const hd = d * 0.52;
    // Crown base cornice & bronze attic frieze
    addBox(parent, w + 1.2, 1.7, d + 1.2, 0, topY, 0, bronzeTaupeMat);
    addBox(parent, w + 1.8, 0.65, d + 1.8, 0, topY + 1.7, 0, royalGoldMat);

    // 4-sided scalloped decorative gable fins along roof parapet
    const addEdgeScallops = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      count: number
    ) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const edgeLen = Math.hypot(dx, dz);
      const segW = edgeLen / count;
      const rotY = Math.atan2(dx, dz) - Math.PI * 0.5;
      const archGeo = own(new THREE.ConeGeometry(segW * 0.48, 2.5, 4));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const m = new THREE.Mesh(archGeo, whiteTentMat);
        m.position.set(x0 + dx * t, topY + 3.25, z0 + dz * t);
        m.rotation.y = rotY + Math.PI * 0.25;
        m.scale.set(1, 1, 0.34);
        parent.add(m);
      }
    };
    addEdgeScallops(-hw, -hd, hw, -hd, 4);
    addEdgeScallops(hw, -hd, hw, hd, 4);
    addEdgeScallops(hw, hd, -hw, hd, 4);
    addEdgeScallops(-hw, hd, -hw, -hd, 4);

    // Central pitched tensile canopy peak
    const minHalf = Math.min(hw, hd);
    const tentPeak = new THREE.Mesh(
      own(new THREE.ConeGeometry(minHalf * 1.15, 7.0, 4)),
      whiteTentMat
    );
    tentPeak.rotation.y = Math.PI * 0.25;
    tentPeak.scale.set(hw / minHalf, 1, hd / minHalf);
    tentPeak.position.set(0, topY + 4.9, 0);
    parent.add(tentPeak);

    // Thin diagonal golden ridge spines (deterministic local-space quaternion!)
    const zAxis = new THREE.Vector3(0, 0, 1);
    const ridgeDir = new THREE.Vector3();
    const dyRidge = 6.2;
    cornerSigns.forEach(([sx, sz]) => {
      const rLen = Math.hypot(hw, hd, dyRidge);
      const ridge = new THREE.Mesh(ridgeGeo, royalGoldMat);
      ridge.scale.set(1, 1, rLen);
      ridge.position.set(sx * hw * 0.5, topY + 2.1 + dyRidge * 0.5, sz * hd * 0.5);
      ridgeDir.set(-sx * hw, dyRidge, -sz * hd).normalize();
      ridge.quaternion.setFromUnitVectors(zAxis, ridgeDir);
      parent.add(ridge);
    });

    // Slender gold apex finial
    const fin = new THREE.Mesh(finialConeGeo, royalGoldMat);
    fin.position.set(0, topY + 10.2, 0);
    parent.add(fin);
  };

  // (3A) Wide Inner Twin Angled Wing Towers + Front Nose Bays + Clear Open Sky Gap & 3 Skybridges
  [-1, 1].forEach((side) => {
    const innerWing = new THREE.Group();
    innerWing.position.set(clkX + side * 35.5, podH, clkZ - 3.0);
    innerWing.rotation.y = -side * 0.24;

    const wH = 88.0; // rises y = 38 .. 126m (tent crown peaks ~136m)
    addBox(innerWing, 22.0, wH, 26.0, 0, 0, 0, wingCurtainMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(innerWing, 2.8, wH + 0.4, 2.8, sx * 9.9, 0, sz * 11.9, sandStoneMat);
    });
    addBox(innerWing, 1.9, wH, 26.8, 0, 0, 0, sandStoneMat);
    addBox(innerWing, 22.8, wH, 1.9, 0, 0, 0, sandStoneMat);
    [26, 52, 75].forEach((by) => {
      addBox(innerWing, 23.2, 1.3, 27.2, 0, by, 0, creamTrimMat);
      addBox(innerWing, 23.6, 0.45, 27.6, 0, by + 1.3, 0, royalGoldMat);
    });
    addScallopedTentCrown(innerWing, 22.0, 26.0, wH);

    // Front projecting nose setback bay facing Masjid al-Haram (-Z local)
    const noseBay = new THREE.Group();
    noseBay.position.set(0, 0, -14.8);
    const nH = 68.0; // rises y = 38 .. 106m
    addBox(noseBay, 13.6, nH, 9.6, 0, 0, 0, wingCurtainMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(noseBay, 1.8, nH + 0.3, 1.8, sx * 6.1, 0, sz * 4.1, sandStoneMat);
    });
    [26, 52].forEach((by) => {
      addBox(noseBay, 14.4, 1.1, 10.4, 0, by, 0, creamTrimMat);
    });
    addScallopedTentCrown(noseBay, 13.6, 9.6, nH);
    innerWing.add(noseBay);
    group.add(innerWing);

    // 3 multi-level glazed skybridges spanning the open sky gap to central shaft
    [66, 90, 112].forEach((sy) => {
      addBox(group, 8.6, 3.8, 5.4, clkX + side * 22.0, sy, clkZ - 2.2, emeraldGlassMat);
      addBox(group, 8.8, 0.7, 5.8, clkX + side * 22.0, sy - 0.7, clkZ - 2.2, creamTrimMat);
      addBox(group, 8.8, 0.58, 5.8, clkX + side * 22.0, sy + 3.8, clkZ - 2.2, royalGoldMat);
    });

    // (3B) Wide Outer Twin Chamfered Flat-Cornice Flanking Towers (broad massing matching real Abraj Al-Bait)
    const outerWing = new THREE.Group();
    outerWing.position.set(clkX + side * 64.5, podH, clkZ + 2.5);
    outerWing.rotation.y = -side * 0.08;
    const oH = 68.0; // rises y = 38 .. 106m (crown ~111m)
    addBox(outerWing, 29.0, oH, 27.0, 0, 0, 0, wingCurtainMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(outerWing, 3.2, oH + 0.4, 3.2, sx * 13.1, 0, sz * 12.1, sandStoneMat);
      addBox(outerWing, 1.1, 3.0, 1.1, sx * 13.5, oH + 3.0, sz * 12.5, royalGoldMat);
    });
    addBox(outerWing, 2.2, oH, 27.8, 0, 0, 0, sandStoneMat);
    addBox(outerWing, 29.8, oH, 2.2, 0, 0, 0, sandStoneMat);
    [22, 44, 60].forEach((by) => {
      addBox(outerWing, 30.2, 1.2, 28.2, 0, by, 0, creamTrimMat);
      addBox(outerWing, 30.6, 0.42, 28.6, 0, by + 1.2, 0, royalGoldMat);
    });
    // Flat stepped cornice crown & bronze attic loggia (projected proudly past 29.8 × 27.8 vertical ribs)
    addBox(outerWing, 30.3, 4.04, 28.3, 0, oH - 4.0, 0, bronzeArchCrownMat);
    addBox(outerWing, 31.1, 1.7, 29.1, 0, oH, 0, creamTrimMat);
    addBox(outerWing, 31.7, 0.65, 29.7, 0, oH + 1.7, 0, royalGoldMat);
    addBox(outerWing, 26.8, 1.6, 24.8, 0, oH + 2.35, 0, sandStoneMat);
    addBox(outerWing, 19.0, 3.4, 17.5, 0, oH + 3.95, 0, bronzeTaupeMat);
    group.add(outerWing);

    // 2 skybridges linking outer flanking tower to inner wing
    [62, 84].forEach((sy) => {
      addBox(group, 7.6, 3.4, 4.8, clkX + side * 49.0, sy, clkZ - 0.5, emeraldGlassMat);
      addBox(group, 7.8, 0.6, 5.2, clkX + side * 49.0, sy - 0.6, clkZ - 0.5, creamTrimMat);
      addBox(group, 7.8, 0.5, 5.2, clkX + side * 49.0, sy + 3.4, clkZ - 0.5, royalGoldMat);
    });

    // (3C) Rear Twin Setback Shoulders (for full 360° authenticity from South/East/West)
    const rearWing = new THREE.Group();
    rearWing.position.set(clkX + side * 32.0, podH, clkZ + 17.5);
    const rH = 78.0; // rises y = 38 .. 116m
    addBox(rearWing, 22.0, rH, 14.5, 0, 0, 0, wingCurtainMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(rearWing, 2.5, rH + 0.4, 2.5, sx * 9.8, 0, sz * 6.2, sandStoneMat);
    });
    [26, 52].forEach((by) => {
      addBox(rearWing, 22.8, 1.1, 15.3, 0, by, 0, creamTrimMat);
    });
    addBox(rearWing, 23.6, 1.6, 16.0, 0, rH, 0, creamTrimMat);
    addBox(rearWing, 24.0, 0.6, 16.4, 0, rH + 1.6, 0, royalGoldMat);
    addBox(rearWing, 16.5, 3.6, 11.0, 0, rH + 2.2, 0, bronzeTaupeMat);
    group.add(rearWing);
  });

  // =========================================================================
  // 4. CENTRAL CRUCIFORM LIMESTONE & TEAL-GLASS TOWER SHAFT (y = 38 .. 152m)
  // =========================================================================
  // Lower main shaft (y = 38 .. 122m, 38.0m wide × 36.0m deep)
  const lowShaftH = 84.0;
  addBox(group, 38.0, lowShaftH, 36.0, clkX, podH, clkZ, shaftCurtainMat);
  // 4 massive stepped sandy-beige limestone corner piers
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 6.8, lowShaftH + 0.6, 6.8, clkX + sx * 16.2, podH, clkZ + sz * 15.2, sandStoneMat);
    addBox(group, 2.8, lowShaftH + 0.6, 2.8, clkX + sx * 18.6, podH, clkZ + sz * 17.6, creamTrimMat);
  });
  // Triple vertical limestone ribs + projecting central bay ribs on all 4 faces
  [-6.6, 0, 6.6].forEach((off) => {
    const rw = off === 0 ? 2.6 : 1.45;
    addBox(group, rw, lowShaftH, 37.8, clkX + off, podH, clkZ, sandStoneMat);
    addBox(group, 39.8, lowShaftH, rw, clkX, podH, clkZ + off * 0.94, sandStoneMat);
  });
  // Sky-gallery limestone & gold belt courses (projected cleanly proud beyond 40.0 × 38.0 ribs/piers)
  [72, 102, 121.6].forEach((by, i) => {
    const bw = i === 2 ? 41.0 : 41.4;
    const bd = i === 2 ? 39.0 : 39.4;
    addBox(group, bw - 0.5, 2.84, bd - 0.5, clkX, by - 2.8, clkZ, bronzeArchCrownMat);
    addBox(group, bw, 1.8, bd, clkX, by, clkZ, creamTrimMat);
    addBox(group, bw + 0.7, 0.62, bd + 0.7, clkX, by + 1.8, clkZ, royalGoldMat);
  });

  // Mid setback shaft (y = 123.8 .. 152.0m — muscular wide exposed shaft above inner wings)
  const midStart = 123.8;
  const midH = 28.2;
  addBox(group, 34.6, midH, 32.8, clkX, midStart, clkZ, shaftCurtainMat);
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 5.8, midH + 0.4, 5.8, clkX + sx * 14.8, midStart, clkZ + sz * 13.9, sandStoneMat);
    addBox(group, 0.75, midH, 0.75, clkX + sx * 17.6, midStart, clkZ + sz * 16.7, royalGoldMat);
  });
  [-5.8, 0, 5.8].forEach((off) => {
    addBox(group, 1.5, midH, 34.2, clkX + off, midStart, clkZ, sandStoneMat);
    addBox(group, 36.0, midH, 1.5, clkX, midStart, clkZ + off * 0.94, sandStoneMat);
  });
  // Setback top cornice
  addBox(group, 37.2, 1.4, 35.4, clkX, 150.6, clkZ, creamTrimMat);
  addBox(group, 38.0, 0.6, 36.2, clkX, 152.0, clkZ, royalGoldMat);

  // =========================================================================
  // 5. DOUBLE-TIER DARK BRONZE-TAUPE GILDED ARCH TRANSITION CROWN (y = 152.6 .. 166.4m)
  // =========================================================================
  const crownStart = 152.6;
  const crownH = 11.4;
  addBox(group, 34.4, crownH, 32.8, clkX, crownStart, clkZ, bronzeArchCrownMat);
  // 3D golden vertical bracket pilasters & corner ribs
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 4.2, crownH + 0.8, 4.2, clkX + sx * 15.6, crownStart, clkZ + sz * 14.8, bronzeTaupeMat);
    addBox(group, 0.95, crownH + 0.8, 0.95, clkX + sx * 17.7, crownStart, clkZ + sz * 16.9, royalGoldMat);
  });
  [-10.2, -5.1, 0, 5.1, 10.2].forEach((off) => {
    addBox(group, 0.72, crownH, 34.0, clkX + off, crownStart, clkZ, royalGoldMat);
    addBox(group, 35.6, crownH, 0.72, clkX, crownStart, clkZ + off * 0.95, royalGoldMat);
  });
  addBox(group, 36.6, 0.7, 35.0, clkX, crownStart + 5.5, clkZ, royalGoldMat);

  // Flared muqarnas corbel teeth supporting the cantilevered viewing deck (y = 164.0 .. 167.0m)
  const corbelFlare = new THREE.Mesh(
    own(new THREE.CylinderGeometry(28.0, 24.0, 2.8, 4)),
    bronzeTaupeMat
  );
  corbelFlare.rotation.y = Math.PI * 0.25;
  corbelFlare.position.set(clkX, 165.4, clkZ);
  group.add(corbelFlare);

  const corbelToothGeo = own(new THREE.BoxGeometry(1.1, 2.4, 1.6));
  for (let ti = -10; ti <= 10; ti++) {
    const off = ti * 1.8;
    [-1, 1].forEach((sgn) => {
      const tz = new THREE.Mesh(corbelToothGeo, royalGoldMat);
      tz.position.set(clkX + off, 165.3, clkZ + sgn * 18.8);
      tz.rotation.x = -sgn * 0.28;
      group.add(tz);

      const tx = new THREE.Mesh(corbelToothGeo, royalGoldMat);
      tx.position.set(clkX + sgn * 18.8, 165.3, clkZ + off);
      tx.rotation.y = Math.PI * 0.5;
      tx.rotation.x = -sgn * 0.28;
      group.add(tx);
    });
  }

  // =========================================================================
  // 6. CANTILEVERED VIEWING DECK & 4-SIDED CALLIGRAPHY FRIEZE (y = 166.4 .. 172.0m)
  // =========================================================================
  addBox(group, 42.2, 0.85, 42.2, clkX, 166.4, clkZ, royalGoldMat);
  addBox(group, 41.6, 3.8, 41.6, clkX, 167.25, clkZ, bronzeTaupeMat);

  const friezePlaneGeo = own(new THREE.PlaneGeometry(38.4, 3.55));
  [
    { rotY: Math.PI, dx: 0, dz: -21.02, mat: friezeNSMat },
    { rotY: 0, dx: 0, dz: 21.02, mat: friezeNSMat },
    { rotY: Math.PI * 0.5, dx: 21.02, dz: 0, mat: friezeEWMat },
    { rotY: -Math.PI * 0.5, dx: -21.02, dz: 0, mat: friezeEWMat },
  ].forEach(({ rotY, dx, dz, mat }) => {
    const fp = new THREE.Mesh(friezePlaneGeo, mat);
    fp.position.set(clkX + dx, 169.15, clkZ + dz);
    fp.rotation.y = rotY;
    group.add(fp);
  });

  // Corner 24k gold diamond medallions on frieze corners + 4 mini golden-domed viewing kiosks
  const diamondGeo = own(new THREE.OctahedronGeometry(1.45, 0));
  const kioskColGeo = own(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 6));
  const kioskDomeGeo = own(new THREE.SphereGeometry(1.75, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const kioskSpireGeo = own(new THREE.ConeGeometry(0.24, 2.2, 6));
  cornerSigns.forEach(([sx, sz]) => {
    const dm = new THREE.Mesh(diamondGeo, crescentGoldMat);
    dm.position.set(clkX + sx * 21.05, 169.15, clkZ + sz * 21.05);
    dm.scale.set(0.7, 1.25, 0.7);
    group.add(dm);

    // Mini corner kiosk pavilion atop cantilevered deck
    const kx = clkX + sx * 19.6;
    const kz = clkZ + sz * 19.6;
    addBox(group, 3.5, 1.6, 3.5, kx, 171.6, kz, creamTrimMat);
    cornerSigns.forEach(([cxS, czS]) => {
      const kc = new THREE.Mesh(kioskColGeo, royalGoldMat);
      kc.position.set(kx + cxS * 1.25, 175.0, kz + czS * 1.25);
      group.add(kc);
    });
    const kd = new THREE.Mesh(kioskDomeGeo, crescentGoldMat);
    kd.scale.set(1, 1.28, 1);
    kd.position.set(kx, 177.0, kz);
    const ks = new THREE.Mesh(kioskSpireGeo, royalGoldMat);
    ks.position.set(kx, 179.8, kz);
    group.add(kd, ks);
  });

  // Cantilevered deck floor slab & arched viewing balustrade
  addBox(group, 43.4, 1.0, 43.4, clkX, 171.0, clkZ, creamTrimMat);
  addBox(group, 44.0, 0.48, 44.0, clkX, 172.0, clkZ, royalGoldMat);
  const railPostGeo = own(new THREE.BoxGeometry(0.4, 2.0, 0.4));
  for (let ri = -10; ri <= 10; ri++) {
    const off = ri * 1.75;
    [-1, 1].forEach((sgn) => {
      const pz = new THREE.Mesh(railPostGeo, creamTrimMat);
      pz.position.set(clkX + off, 173.4, clkZ + sgn * 21.2);
      group.add(pz);
      const px = new THREE.Mesh(railPostGeo, creamTrimMat);
      px.position.set(clkX + sgn * 21.2, 173.4, clkZ + off);
      group.add(px);
    });
  }
  addBox(group, 42.8, 0.42, 0.62, clkX, 174.4, clkZ - 21.2, royalGoldMat);
  addBox(group, 42.8, 0.42, 0.62, clkX, 174.4, clkZ + 21.2, royalGoldMat);
  addBox(group, 0.62, 0.42, 42.8, clkX - 21.2, 174.4, clkZ, royalGoldMat);
  addBox(group, 0.62, 0.42, 42.8, clkX + 21.2, 174.4, clkZ, royalGoldMat);

  // =========================================================================
  // 7. MONUMENTAL WIDE 4-SIDED CLOCK HOUSING & 4 FLUTED CORNER TURRETS (y = 172.0 .. 201.5m)
  // =========================================================================
  // Wide compact proportions matching real tower: 34.0m wide × 29.0m tall!
  addBox(group, 34.0, 29.0, 34.0, clkX, 172.0, clkZ, housingBackingMat);
  addBox(group, 35.6, 1.4, 35.6, clkX, 199.6, clkZ, creamTrimMat);
  addBox(group, 36.4, 0.65, 36.4, clkX, 201.0, clkZ, royalGoldMat);

  // 4 Fluted Dark-Bronze Corner Turrets with Gold Calligraphy Ovals ("سبحان الله") & Ribbed Gold Cupolas
  const turretShaftGeo = own(new THREE.CylinderGeometry(2.35, 2.6, 29.2, 8));
  const turretFluteGeo = own(new THREE.BoxGeometry(0.36, 28.8, 0.36));
  const turretRingGeo = own(new THREE.CylinderGeometry(2.85, 2.85, 0.78, 8));
  const turretCapFlareGeo = own(new THREE.CylinderGeometry(3.25, 2.4, 2.2, 8));
  const turretCupolaGeo = own(new THREE.SphereGeometry(2.55, 16, 12));
  const turretCupolaRibGeo = own(new THREE.TorusGeometry(2.58, 0.12, 6, 16, Math.PI));
  const turretNeedleGeo = own(new THREE.CylinderGeometry(0.1, 0.34, 6.4, 8));
  const turretOvalGeo = own(new THREE.PlaneGeometry(2.2, 3.3));

  cornerSigns.forEach(([sx, sz]) => {
    const tx = clkX + sx * 17.2;
    const tz = clkZ + sz * 17.2;
    const turret = new THREE.Group();
    turret.position.set(tx, 172.2, tz);

    const shaft = new THREE.Mesh(turretShaftGeo, bronzeTaupeMat);
    shaft.position.y = 14.6;
    shaft.rotation.y = Math.PI / 8;
    turret.add(shaft);

    // 8 raised golden vertical flutes
    for (let fi = 0; fi < 8; fi++) {
      const fa = (fi / 8) * Math.PI * 2;
      const fl = new THREE.Mesh(turretFluteGeo, royalGoldMat);
      fl.position.set(Math.cos(fa) * 2.42, 14.6, Math.sin(fa) * 2.42);
      fl.rotation.y = -fa;
      turret.add(fl);
    }

    // Golden decorative collar rings
    [5.0, 12.5, 20.0, 27.8].forEach((ry) => {
      const ring = new THREE.Mesh(turretRingGeo, royalGoldMat);
      ring.position.y = ry;
      ring.rotation.y = Math.PI / 8;
      turret.add(ring);
    });

    // Gold calligraphy ovals ("سبحان الله") on the 2 outward cardinal sides of each turret
    const ovZ = new THREE.Mesh(turretOvalGeo, turretOvalMat);
    ovZ.position.set(0, 15.8, sz * 2.66);
    ovZ.rotation.y = sz > 0 ? 0 : Math.PI;
    const ovX = new THREE.Mesh(turretOvalGeo, turretOvalMat);
    ovX.position.set(sx * 2.66, 15.8, 0);
    ovX.rotation.y = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    turret.add(ovZ, ovX);

    // Flared muqarnas capital, bulbous ribbed gold cupola & needle finial
    const flare = new THREE.Mesh(turretCapFlareGeo, bronzeTaupeMat);
    flare.position.y = 30.2;
    flare.rotation.y = Math.PI / 8;
    const capRing = new THREE.Mesh(turretRingGeo, crescentGoldMat);
    capRing.scale.set(1.18, 1, 1.18);
    capRing.position.y = 31.4;
    const cupola = new THREE.Mesh(turretCupolaGeo, crescentGoldMat);
    cupola.scale.set(1, 1.38, 1);
    cupola.position.y = 34.0;
    for (let ri = 0; ri < 4; ri++) {
      const rib = new THREE.Mesh(turretCupolaRibGeo, royalGoldMat);
      rib.position.y = 34.0;
      rib.scale.set(1, 1.38, 1);
      rib.rotation.y = (ri / 4) * Math.PI;
      turret.add(rib);
    }
    const needle = new THREE.Mesh(turretNeedleGeo, crescentGoldMat);
    needle.position.y = 39.8;
    turret.add(flare, capRing, cupola, needle);
    group.add(turret);
  });

  // 4 Flush 25.0×25.0m Clock Dials + Sculpted Double-Rail Animated Hands + Stepped Curved-Ogee Gables
  const dialPlaneGeo = own(new THREE.PlaneGeometry(25.0, 25.0));
  const dialRimGeo = own(new THREE.TorusGeometry(10.65, 0.45, 10, 44));
  const dialInnerRimGeo = own(new THREE.TorusGeometry(10.1, 0.2, 8, 40));

  // Sculpted double-rail clock hands (local +Y = 12 o'clock; outward face = +Z -> -rotZ is clockwise)
  const buildSculptedHand = (length: number, width: number, tail: number): THREE.Group => {
    const g = new THREE.Group();
    const railW = width * 0.34;
    const railOff = width * 0.33;
    const railGeo = own(new THREE.BoxGeometry(railW, length * 0.82, 0.18));
    const railL = new THREE.Mesh(railGeo, clockHandMat);
    railL.position.set(-railOff, length * 0.41, 0);
    const railR = new THREE.Mesh(railGeo, clockHandMat);
    railR.position.set(railOff, length * 0.41, 0);

    // Tapered diamond pointer tip
    const tipShape = new THREE.Shape();
    tipShape.moveTo(-width * 0.62, 0);
    tipShape.lineTo(0, length * 0.24);
    tipShape.lineTo(width * 0.62, 0);
    tipShape.lineTo(0, -length * 0.08);
    tipShape.closePath();
    const tipGeo = own(new THREE.ExtrudeGeometry(tipShape, { depth: 0.2, bevelEnabled: false }));
    tipGeo.translate(0, 0, -0.1);
    const tip = new THREE.Mesh(tipGeo, clockHandMat);
    tip.position.y = length * 0.78;

    // Gold accent spine inside double-rail hand
    const spine = new THREE.Mesh(
      own(new THREE.BoxGeometry(width * 0.18, length * 0.72, 0.22)),
      royalGoldMat
    );
    spine.position.y = length * 0.38;

    // Counterweight tail with circular ornament
    const cw = new THREE.Mesh(
      own(new THREE.BoxGeometry(width * 0.85, tail, 0.18)),
      clockHandMat
    );
    cw.position.y = -tail * 0.5;
    const cwRing = new THREE.Mesh(
      own(new THREE.CylinderGeometry(width * 0.7, width * 0.7, 0.22, 12)),
      royalGoldMat
    );
    cwRing.rotation.x = Math.PI * 0.5;
    cwRing.position.y = -tail * 0.82;

    g.add(railL, railR, tip, spine, cw, cwRing);
    return g;
  };

  const hubOuterGeo = own(new THREE.CylinderGeometry(1.05, 1.18, 0.4, 16));
  hubOuterGeo.rotateX(Math.PI * 0.5);
  const hubCapGeo = own(new THREE.SphereGeometry(0.74, 14, 10));

  // Stepped Curved-Ogee Gable geometry (outer gold border shell + recessed calligraphy face)
  const gableOuterShape = createOgeeGableShape(14.0, 6.8, 14.2);
  const gableOuterGeo = own(
    new THREE.ExtrudeGeometry(gableOuterShape, {
      depth: 1.6,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.2,
      bevelSegments: 2,
      curveSegments: 20,
    })
  );
  gableOuterGeo.translate(0, 0, -0.8);

  const gableFaceShape = createOgeeGableShape(12.9, 6.1, 12.8);
  const gableFaceGeo = own(new THREE.ShapeGeometry(gableFaceShape, 20));
  // Normalize UVs cleanly onto [0,1]×[0,1] for crisp Arabic calligraphy mapping
  const gfPos = gableFaceGeo.attributes.position;
  const gfUv = gableFaceGeo.attributes.uv;
  for (let i = 0; i < gfPos.count; i++) {
    const px = gfPos.getX(i);
    const py = gfPos.getY(i);
    gfUv.setXY(i, (px + 12.9) / 25.8, py / 12.8);
  }
  gfUv.needsUpdate = true;

  const gableFinialGeo = own(new THREE.ConeGeometry(0.54, 2.8, 8));
  const dialArchGeo = own(new THREE.BoxGeometry(0.65, 2.2, 0.42));

  [
    { rotY: Math.PI, dx: 0, dz: -17.16, isNS: true },        // North face (facing Kaaba!)
    { rotY: 0, dx: 0, dz: 17.16, isNS: true },               // South face
    { rotY: Math.PI * 0.5, dx: 17.16, dz: 0, isNS: false },  // East face
    { rotY: -Math.PI * 0.5, dx: -17.16, dz: 0, isNS: false }, // West face
  ].forEach(({ rotY, dx, dz, isNS }) => {
    const face = new THREE.Group();
    face.position.set(clkX + dx, 186.2, clkZ + dz);
    face.rotation.y = rotY;

    // 25.0×25.0m gold-arabesque filigree clock dial
    const dial = new THREE.Mesh(dialPlaneGeo, clockDialMat);
    dial.position.z = 0.14;
    const rim = new THREE.Mesh(dialRimGeo, royalGoldMat);
    rim.position.z = 0.3;
    const innerRim = new THREE.Mesh(dialInnerRimGeo, crescentGoldMat);
    innerRim.position.z = 0.32;
    face.add(dial, rim, innerRim);

    // Square framing gold border bars around dial
    addBox(face, 25.8, 0.72, 0.65, 0, -12.9, 0.24, royalGoldMat);
    addBox(face, 25.8, 0.72, 0.65, 0, 12.2, 0.24, royalGoldMat);
    addBox(face, 0.72, 25.8, 0.65, -12.6, -12.9, 0.24, royalGoldMat);
    addBox(face, 0.72, 25.8, 0.65, 12.6, -12.9, 0.24, royalGoldMat);

    // Repeating tiny gold arch colonnade directly between dial & stepped gable
    for (let ai = -7; ai <= 7; ai++) {
      const ap = new THREE.Mesh(dialArchGeo, royalGoldMat);
      ap.position.set(ai * 1.68, 13.8, 0.3);
      face.add(ap);
    }

    // Animated real-time Makkah double-rail hour & minute hands
    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.48;
    hourPivot.add(buildSculptedHand(6.6, 1.3, 1.9));

    const minutePivot = new THREE.Group();
    minutePivot.position.z = 0.72;
    minutePivot.add(buildSculptedHand(9.6, 0.94, 2.4));

    const hub = new THREE.Mesh(hubOuterGeo, royalGoldMat);
    hub.position.z = 0.86;
    const hubCap = new THREE.Mesh(hubCapGeo, crescentGoldMat);
    hubCap.position.z = 1.0;

    // Stepped curved-ogee gold-trimmed calligraphy gable (N/S: "الله أكبر", E/W: Shahada)
    const gableY = 14.4;
    const gableShell = new THREE.Mesh(gableOuterGeo, royalGoldMat);
    gableShell.position.set(0, gableY, -0.35);
    const gableFace = new THREE.Mesh(
      gableFaceGeo,
      isNS ? gableTakbirMat : gableShahadaMat
    );
    gableFace.position.set(0, gableY + 0.42, 0.78);
    const gableFin = new THREE.Mesh(gableFinialGeo, crescentGoldMat);
    gableFin.position.set(0, gableY + 15.6, 0.08);

    face.add(hourPivot, minutePivot, hub, hubCap, gableShell, gableFace, gableFin);
    group.add(face);
    clockHandPivots.push({ hourPivot, minutePivot });
  });

  // =========================================================================
  // 8. OCTAGONAL OBSERVATION PAVILION & JEWEL DOME (y = 201.5 .. 233.0m)
  // =========================================================================
  const obsBase = new THREE.Mesh(
    own(new THREE.CylinderGeometry(14.8, 16.8, 2.8, 8)),
    creamTrimMat
  );
  obsBase.rotation.y = Math.PI / 8;
  obsBase.position.set(clkX, 202.9, clkZ);
  const obsCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(12.2, 13.0, 8.2, 8)),
    emeraldGlassMat
  );
  obsCore.rotation.y = Math.PI / 8;
  obsCore.position.set(clkX, 208.2, clkZ);
  const obsBeaconBand = new THREE.Mesh(
    own(new THREE.CylinderGeometry(12.6, 12.6, 1.1, 8)),
    spireBeaconMat
  );
  obsBeaconBand.rotation.y = Math.PI / 8;
  obsBeaconBand.position.set(clkX, 211.5, clkZ);
  group.add(obsBase, obsCore, obsBeaconBand);

  const obsPierGeo = own(new THREE.CylinderGeometry(0.7, 0.85, 8.4, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pier = new THREE.Mesh(obsPierGeo, creamTrimMat);
    pier.position.set(clkX + Math.cos(a) * 13.6, 208.2, clkZ + Math.sin(a) * 13.6);
    const goldStrip = new THREE.Mesh(
      own(new THREE.BoxGeometry(0.36, 8.4, 0.36)),
      royalGoldMat
    );
    goldStrip.position.set(clkX + Math.cos(a) * 14.3, 208.2, clkZ + Math.sin(a) * 14.3);
    group.add(pier, goldStrip);
  }

  // Cantilevered Clock Museum observation deck & upper golden gallery drum
  const obsDeck = new THREE.Mesh(
    own(new THREE.CylinderGeometry(15.6, 13.6, 1.5, 8)),
    creamTrimMat
  );
  obsDeck.rotation.y = Math.PI / 8;
  obsDeck.position.set(clkX, 212.8, clkZ);
  const obsDeckGold = new THREE.Mesh(
    own(new THREE.CylinderGeometry(16.0, 16.0, 0.65, 8)),
    royalGoldMat
  );
  obsDeckGold.rotation.y = Math.PI / 8;
  obsDeckGold.position.set(clkX, 213.8, clkZ);
  const drumCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(8.8, 10.2, 5.4, 8)),
    bronzeArchCrownMat
  );
  drumCore.rotation.y = Math.PI / 8;
  drumCore.position.set(clkX, 216.8, clkZ);
  const drumRing = new THREE.Mesh(
    own(new THREE.CylinderGeometry(9.4, 9.4, 0.9, 16)),
    royalGoldMat
  );
  drumRing.position.set(clkX, 219.8, clkZ);
  group.add(obsDeck, obsDeckGold, drumCore, drumRing);

  // Iconic Faceted Sapphire-Teal / Emerald Glass Bulbous Jewel Dome (LatheGeometry, y = 220.0 .. 233.0m)
  const domeBaseY = 220.0;
  const domeH = 13.0;
  const domeRadiusAt = (t: number): number => {
    // Graceful bulbous ogee silhouette matching Makkah Clock Tower jewel dome
    const bulge = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const pinch = 1 - 0.16 * Math.exp(-Math.pow((t - 0.03) * 12, 2));
    return Math.max(2.2, (2.35 + 6.9 * bulge) * pinch * (1 - 0.18 * t * t));
  };
  const lathePts: THREE.Vector2[] = [];
  const domeSteps = 22;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    lathePts.push(new THREE.Vector2(domeRadiusAt(t), t * domeH));
  }
  const jewelDomeGeo = own(new THREE.LatheGeometry(lathePts, 32));
  const jewelDome = new THREE.Mesh(jewelDomeGeo, jewelDomeMat);
  jewelDome.position.set(clkX, domeBaseY, clkZ);
  group.add(jewelDome);

  // 16 Real 3D Helical Golden TubeGeometry Diagrid Ribs (8 CW + 8 CCW spirals!)
  for (let dir of [-1, 1]) {
    for (let si = 0; si < 8; si++) {
      const startAng = (si / 8) * Math.PI * 2;
      const curvePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const r = domeRadiusAt(t) + 0.15;
        const ang = startAng + dir * t * Math.PI * 0.75;
        curvePts.push(new THREE.Vector3(Math.cos(ang) * r, domeBaseY + t * domeH, Math.sin(ang) * r));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const ribMesh = new THREE.Mesh(
        own(new THREE.TubeGeometry(curve, 18, 0.18, 6, false)),
        royalGoldMat
      );
      ribMesh.position.set(clkX, 0, clkZ);
      group.add(ribMesh);
    }
  }

  // Upper golden collar & glowing beacon lantern atop the jewel dome
  const domeCrownCollar = new THREE.Mesh(
    own(new THREE.CylinderGeometry(3.0, 3.7, 1.3, 16)),
    crescentGoldMat
  );
  domeCrownCollar.position.set(clkX, 233.4, clkZ);
  const lanternBeacon = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.35, 2.7, 2.8, 12)),
    spireBeaconMat
  );
  lanternBeacon.position.set(clkX, 235.4, clkZ);
  const lanternTopRing = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.9, 2.4, 0.85, 12)),
    royalGoldMat
  );
  lanternTopRing.position.set(clkX, 237.1, clkZ);
  group.add(domeCrownCollar, lanternBeacon, lanternTopRing);

  // =========================================================================
  // 9. FLUTED GOLDEN MINARET SPIRE & SYMMETRICAL UPWARD-OPENING CRESCENT (peak y ≈ 259m)
  // =========================================================================
  const spireCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(1.1, 2.0, 10.6, 8)),
    emeraldGlassMat
  );
  spireCore.position.set(clkX, 242.6, clkZ);
  group.add(spireCore);

  // 8 raised golden vertical minaret fins along the spire
  const finGeo = own(new THREE.BoxGeometry(0.32, 10.8, 0.64));
  for (let fi = 0; fi < 8; fi++) {
    const a = (fi / 8) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, crescentGoldMat);
    fin.position.set(clkX + Math.cos(a) * 1.55, 242.6, clkZ + Math.sin(a) * 1.55);
    fin.rotation.y = -a + Math.PI * 0.5;
    fin.rotation.x = 0.05;
    group.add(fin);
  }

  // Flared muqarnas speaker crown collar, golden orb & turned pedestal neck
  const muqarnasCrown = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.35, 1.15, 1.8, 12)),
    crescentGoldMat
  );
  muqarnasCrown.position.set(clkX, 248.4, clkZ);
  const spireOrb = new THREE.Mesh(
    own(new THREE.SphereGeometry(1.6, 16, 12)),
    crescentGoldMat
  );
  spireOrb.position.set(clkX, 250.2, clkZ);
  const neckPedestal = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.78, 1.22, 1.4, 12)),
    royalGoldMat
  );
  neckPedestal.position.set(clkX, 251.5, clkZ);
  group.add(muqarnasCrown, spireOrb, neckPedestal);

  // Colossal Symmetrical Upward-Opening 24k Gold Crescent (Al-Hilal, rotation.z = 0!)
  const outerR = 4.8;
  const innerCy = 1.24;
  const outerAngL = Math.PI * 0.64; // ~115° (upper left horn)
  const outerAngR = Math.PI * 0.36; // ~65°  (upper right horn)
  const tipLx = Math.cos(outerAngL) * outerR;
  const tipLy = Math.sin(outerAngL) * outerR;
  const tipRx = Math.cos(outerAngR) * outerR;
  const tipRy = Math.sin(outerAngR) * outerR;
  const innerR = Math.hypot(tipRx, tipRy - innerCy);
  const innerAngL = Math.atan2(tipLy - innerCy, tipLx);
  const innerAngR = Math.atan2(tipRy - innerCy, tipRx);

  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, outerR, outerAngL, outerAngR + Math.PI * 2, false);
  crescentShape.absarc(0, innerCy, innerR, innerAngR + Math.PI * 2, innerAngL, true);
  crescentShape.closePath();

  const crescentGeo = own(
    new THREE.ExtrudeGeometry(crescentShape, {
      depth: 1.04,
      bevelEnabled: true,
      bevelThickness: 0.28,
      bevelSize: 0.22,
      bevelSegments: 3,
      curveSegments: 28,
    })
  );
  crescentGeo.translate(0, 0, -0.52);
  const crescentMesh = new THREE.Mesh(crescentGeo, crescentGoldMat);
  // Bottom of crescent outer arc at 255.8 - 4.8 = 251.0 (seated flush into neckPedestal!),
  // upper twin horns reach y ≈ 255.8 + 4.35 = 260.15m!
  crescentMesh.position.set(clkX, 255.8, clkZ);
  crescentMesh.rotation.z = 0; // Perfectly symmetrical upward-opening Al-Hilal
  group.add(crescentMesh);

  // =========================================================================
  // 10. DYNAMIC DAY / SUNSET / NIGHT LIGHTING SWITCH
  // =========================================================================
  const applyLighting = (preset: LightingPreset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';

    // Swap day/night procedural canvas textures cleanly
    shaftCurtainMat.map = isNight ? shaftNightTex : shaftDayTex;
    shaftCurtainMat.emissiveMap = isNight ? shaftNightTex : null;
    shaftCurtainMat.emissive.setHex(isNight ? 0xffe4b5 : 0x000000);
    shaftCurtainMat.emissiveIntensity = isNight ? 0.52 : 0;
    shaftCurtainMat.needsUpdate = true;

    wingCurtainMat.map = isNight ? wingNightTex : wingDayTex;
    wingCurtainMat.emissiveMap = isNight ? wingNightTex : null;
    wingCurtainMat.emissive.setHex(isNight ? 0xffe4b5 : 0x000000);
    wingCurtainMat.emissiveIntensity = isNight ? 0.48 : 0;
    wingCurtainMat.needsUpdate = true;

    podiumArcadeMat.map = isNight ? podiumNightTex : podiumDayTex;
    podiumArcadeMat.emissiveMap = isNight ? podiumNightTex : null;
    podiumArcadeMat.emissive.setHex(isNight ? 0xffd584 : 0x000000);
    podiumArcadeMat.emissiveIntensity = isNight ? 0.42 : 0;
    podiumArcadeMat.needsUpdate = true;

    portalBannerMat.map = isNight ? portalBannerNightTex : portalBannerDayTex;
    portalBannerMat.emissiveMap = isNight ? portalBannerNightTex : null;
    portalBannerMat.emissive.setHex(isNight ? 0x6ee7b7 : 0x14532d);
    portalBannerMat.emissiveIntensity = isNight ? 0.95 : isSunset ? 0.42 : 0.15;
    portalBannerMat.needsUpdate = true;

    bronzeArchCrownMat.map = isNight ? bronzeArchNightTex : bronzeArchDayTex;
    bronzeArchCrownMat.emissiveMap = isNight ? bronzeArchNightTex : null;
    bronzeArchCrownMat.emissive.setHex(isNight ? 0x34d399 : 0x064e3b);
    bronzeArchCrownMat.emissiveIntensity = isNight ? 0.46 : isSunset ? 0.2 : 0.06;
    bronzeArchCrownMat.needsUpdate = true;

    friezeNSMat.map = isNight ? friezeNSNightTex : friezeNSDayTex;
    friezeNSMat.emissiveMap = isNight ? friezeNSNightTex : friezeNSDayTex;
    friezeNSMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.55 : 0.1;
    friezeNSMat.needsUpdate = true;

    friezeEWMat.map = isNight ? friezeEWNightTex : friezeEWDayTex;
    friezeEWMat.emissiveMap = isNight ? friezeEWNightTex : friezeEWDayTex;
    friezeEWMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.55 : 0.1;
    friezeEWMat.needsUpdate = true;

    clockDialMat.map = isNight ? dialNightTex : dialDayTex;
    clockDialMat.emissiveMap = isNight ? dialNightTex : dialDayTex;
    clockDialMat.emissiveIntensity = isNight ? 1.42 : isSunset ? 0.62 : 0.12;
    clockDialMat.needsUpdate = true;

    clockHandMat.color.setHex(isNight ? 0xf8fffc : 0x181c20);
    clockHandMat.emissive.setHex(isNight ? 0xffffff : 0x000000);
    clockHandMat.emissiveIntensity = isNight ? 1.15 : 0;

    gableTakbirMat.map = isNight ? gableTakbirNightTex : gableTakbirDayTex;
    gableTakbirMat.emissiveMap = isNight ? gableTakbirNightTex : gableTakbirDayTex;
    gableTakbirMat.emissiveIntensity = isNight ? 1.38 : isSunset ? 0.56 : 0.1;
    gableTakbirMat.needsUpdate = true;

    gableShahadaMat.map = isNight ? gableShahadaNightTex : gableShahadaDayTex;
    gableShahadaMat.emissiveMap = isNight ? gableShahadaNightTex : gableShahadaDayTex;
    gableShahadaMat.emissiveIntensity = isNight ? 1.38 : isSunset ? 0.56 : 0.1;
    gableShahadaMat.needsUpdate = true;

    turretOvalMat.map = isNight ? turretOvalNightTex : turretOvalDayTex;
    turretOvalMat.emissiveMap = isNight ? turretOvalNightTex : turretOvalDayTex;
    turretOvalMat.emissiveIntensity = isNight ? 0.92 : isSunset ? 0.35 : 0.08;
    turretOvalMat.needsUpdate = true;

    jewelDomeMat.map = isNight ? jewelDomeNightTex : jewelDomeDayTex;
    jewelDomeMat.emissiveMap = isNight ? jewelDomeNightTex : null;
    jewelDomeMat.emissive.setHex(isNight ? 0x10b981 : 0x0d9488);
    jewelDomeMat.emissiveIntensity = isNight ? 0.92 : isSunset ? 0.38 : 0.12;
    jewelDomeMat.needsUpdate = true;

    spireBeaconMat.emissiveIntensity = isNight ? 2.1 : isSunset ? 0.85 : 0.22;
    emeraldGlassMat.emissive.setHex(isNight ? 0x10b981 : 0x0b4a3a);
    emeraldGlassMat.emissiveIntensity = isNight ? 0.72 : isSunset ? 0.32 : 0.16;
    warmVestibuleMat.emissiveIntensity = isNight ? 1.75 : isSunset ? 1.1 : 0.65;
    royalGoldMat.emissiveIntensity = isNight ? 0.58 : isSunset ? 0.38 : 0.2;
    crescentGoldMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.72 : 0.32;
    housingBackingMat.color.setHex(isNight ? 0x1c2e28 : 0x4b3a39);
    housingBackingMat.emissiveIntensity = isNight ? 0.35 : 0.05;
    whiteTentMat.color.setHex(isNight ? 0xdde5e0 : isSunset ? 0xfaebd2 : 0xf7f5ef);
    sandStoneMat.color.setHex(isSunset ? 0xf0cfa8 : isNight ? 0xb5a592 : 0xe6d4ba);
  };

  applyLighting(initialPreset);

  return { group, applyLighting };
}
