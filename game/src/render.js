// Renderer - all drawing logic
import { FIELD, WATER, SKY, PALETTE, FONT, SCREEN, ROD, LINE } from './config.js';

export const SCREEN_TITLE = SCREEN.TITLE;
export const SCREEN_PLAY = SCREEN.PLAY;
export const SCREEN_PAUSED = SCREEN.PAUSED;
export const SCREEN_SHOP = SCREEN.SHOP;
export const SCREEN_LOG = SCREEN.LOG;
export const SCREEN_SETTINGS = SCREEN.SETTINGS;

export const ACTION_CONFIRM = 16;
export const ACTION_PAUSE = 4;
export const ACTION_CAST = 1;
export const ACTION_REEL = 2;

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function hsl(h, s, l) { return `hsl(${h}, ${s}%, ${l}%)`; }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let stars = [];
  let waterCache = null;
  let waterCacheTime = 0;
  
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    canvas.style.width = FIELD.width + 'px';
    canvas.style.height = FIELD.height + 'px';
    ctx.scale(dpr, dpr);
    initStars();
  }
  
  function initStars() {
    stars = [];
    for (let i = 0; i < SKY.starCount; i++) {
      stars.push({
        x: Math.random() * FIELD.width,
        y: Math.random() * FIELD.height * 0.6,
        size: Math.random() * 1.5 + 0.5,
        brightness: Math.random() * 0.5 + 0.5,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }
  
  resize();
  window.addEventListener('resize', resize);
  
  function getSkyColors(time) {
    // time: 0-1, 0.25=dawn, 0.5=noon, 0.75=dusk
    if (time < 0.2) { // Night to dawn
      const t = time / 0.2;
      return lerpColors(SKY.nightColors, SKY.dawnColors, t);
    } else if (time < 0.3) { // Dawn
      const t = (time - 0.2) / 0.1;
      return lerpColors(SKY.dawnColors, SKY.dayColors, t);
    } else if (time < 0.7) { // Day
      return SKY.dayColors;
    } else if (time < 0.8) { // Dusk
      const t = (time - 0.7) / 0.1;
      return lerpColors(SKY.dayColors, SKY.dawnColors, t);
    } else { // Night
      const t = (time - 0.8) / 0.2;
      return lerpColors(SKY.dawnColors, SKY.nightColors, t);
    }
  }
  
  function lerpColors(a, b, t) {
    return a.map((c, i) => lerpColor(c, b[i], t));
  }
  
  function lerpColor(a, b, t) {
    const ar = parseInt(a.slice(1, 3), 16), ag = parseInt(a.slice(3, 5), 16), ab = parseInt(a.slice(5, 7), 16);
    const br = parseInt(b.slice(1, 3), 16), bg = parseInt(b.slice(3, 5), 16), bb = parseInt(b.slice(5, 7), 16);
    const r = Math.round(lerp(ar, br, t));
    const g = Math.round(lerp(ag, bg, t));
    const bl = Math.round(lerp(ab, bb, t));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
  }
  
  function drawSky(time) {
    const colors = getSkyColors(time);
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(0.4, colors[1]);
    grad.addColorStop(1, colors[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    
    // Sun/Moon
    const sunY = lerp(FIELD.height * 0.8, FIELD.height * 0.15, Math.sin((time - 0.25) * Math.PI * 2));
    const sunX = lerp(FIELD.width * 0.2, FIELD.width * 0.8, time);
    const isDay = time > 0.25 && time < 0.75;
    
    if (isDay) {
      // Sun
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, SKY.sunRadius);
      sunGrad.addColorStop(0, '#fff8e1');
      sunGrad.addColorStop(0.5, '#ffd60a');
      sunGrad.addColorStop(1, 'rgba(255, 214, 10, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, SKY.sunRadius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Moon
      const moonGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, SKY.moonRadius);
      moonGrad.addColorStop(0, '#f5f5f0');
      moonGrad.addColorStop(0.7, '#e8e8d0');
      moonGrad.addColorStop(1, 'rgba(232, 232, 208, 0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, SKY.moonRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Stars at night
    if (!isDay || time < 0.3 || time > 0.7) {
      const starAlpha = isDay ? 0 : (time < 0.3 ? (0.3 - time) / 0.3 : (time - 0.7) / 0.3);
      for (const star of stars) {
        star.twinkle += 0.02;
        const alpha = star.brightness * starAlpha * (0.5 + 0.5 * Math.sin(star.twinkle));
        if (alpha > 0.05) {
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  
  function drawWater(time, shakeX = 0, shakeY = 0) {
    const waterTop = WATER.surfaceY;
    const waterBottom = waterTop + WATER.depth;
    
    // Water body gradient
    const waterGrad = ctx.createLinearGradient(0, waterTop, 0, waterBottom);
    waterGrad.addColorStop(0, WATER.surfaceColor);
    waterGrad.addColorStop(0.3, WATER.colorShallow);
    waterGrad.addColorStop(1, WATER.colorDeep);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterTop, FIELD.width, WATER.depth);
    
    // Animated waves
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    const waveTime = time * WATER.waveSpeed * 1000;
    const waveCount = 6;
    
    for (let w = 0; w < waveCount; w++) {
      const yOffset = waterTop + (WATER.depth / waveCount) * w;
      const amplitude = WATER.waveAmplitude * (1 - w / waveCount * 0.5);
      const freq = WATER.waveFrequency * (1 + w * 0.3);
      
      ctx.beginPath();
      ctx.moveTo(0, yOffset);
      
      for (let x = 0; x <= FIELD.width; x += 4) {
        const wave = Math.sin(x * freq + waveTime * 0.001 + w * 1.2) * amplitude;
        const wave2 = Math.sin(x * freq * 0.7 + waveTime * 0.0007 + w * 2.1) * amplitude * 0.4;
        ctx.lineTo(x, yOffset + wave + wave2);
      }
      
      ctx.lineTo(FIELD.width, waterBottom);
      ctx.lineTo(0, waterBottom);
      ctx.closePath();
      
      const alpha = 0.08 * (1 - w / waveCount * 0.7);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fill();
    }
    
    // Caustics (light patterns on bottom)
    const causticTime = time * WATER.causticSpeed * 1000;
    for (let i = 0; i < 12; i++) {
      const cx = (i * FIELD.width / 12 + Math.sin(causticTime * 0.0003 + i) * 40) % FIELD.width;
      const cy = waterTop + 50 + (i % 3) * 60 + Math.cos(causticTime * 0.0005 + i) * 20;
      const cgrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80);
      cgrad.addColorStop(0, 'rgba(255, 255, 200, 0.15)');
      cgrad.addColorStop(1, 'rgba(255, 255, 200, 0)');
      ctx.fillStyle = cgrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 80, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Surface foam line
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 3) {
      const foam = Math.sin(x * 0.02 + waveTime * 0.002) * 2 + Math.sin(x * 0.05 + waveTime * 0.001) * 1;
      ctx.lineTo(x, waterTop + foam);
    }
    ctx.strokeStyle = `rgba(224, 232, 240, 0.4)`;
    ctx.lineWidth = 2;
    ctx.stroke();
    
    ctx.restore();
  }
  
  function drawShore(shakeX = 0, shakeY = 0) {
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    // Ground/grass
    const groundGrad = ctx.createLinearGradient(0, WATER.surfaceY, 0, FIELD.height);
    groundGrad.addColorStop(0, '#1a3a2a');
    groundGrad.addColorStop(0.5, '#142818');
    groundGrad.addColorStop(1, '#0d1a0f');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, WATER.surfaceY, FIELD.width, FIELD.height - WATER.surfaceY);
    
    // Grass blades
    ctx.strokeStyle = '#2a5a2a';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < FIELD.width; x += 8) {
      const h = 15 + Math.sin(x * 0.1) * 5;
      ctx.beginPath();
      ctx.moveTo(x, WATER.surfaceY);
      ctx.lineTo(x + 2, WATER.surfaceY - h);
      ctx.stroke();
    }
    
    // Rocks
    for (let i = 0; i < 8; i++) {
      const rx = 50 + i * 140 + Math.sin(i) * 20;
      const ry = WATER.surfaceY - 5 + Math.cos(i * 1.5) * 10;
      const r = 15 + Math.sin(i * 2) * 8;
      ctx.fillStyle = '#2a2a3a';
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
      // Highlight
      ctx.fillStyle = '#3a3a4a';
      ctx.beginPath();
      ctx.arc(rx - r * 0.3, ry - r * 0.3, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.restore();
  }
  
  function drawRod(state, shakeX = 0, shakeY = 0) {
    const { castAngle, castState } = state;
    const tipX = ROD.x + Math.cos(castAngle) * ROD.length;
    const tipY = ROD.y + Math.sin(castAngle) * ROD.length;
    
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    // Rod blank
    ctx.strokeStyle = PALETTE.rodBlank;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ROD.x, ROD.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    
    // Rod taper (thicker at base)
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ROD.x, ROD.y);
    ctx.lineTo(lerp(ROD.x, tipX, 0.3), lerp(ROD.y, tipY, 0.3));
    ctx.stroke();
    
    // Guides
    ctx.fillStyle = PALETTE.rodGuide;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const gx = lerp(ROD.x, tipX, t);
      const gy = lerp(ROD.y, tipY, t);
      ctx.beginPath();
      ctx.arc(gx, gy, 4 - t * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Handle
    const handleLen = 60;
    const hx = ROD.x - Math.cos(castAngle) * handleLen;
    const hy = ROD.y - Math.sin(castAngle) * handleLen;
    ctx.fillStyle = PALETTE.handle;
    ctx.beginPath();
    ctx.moveTo(ROD.x, ROD.y);
    ctx.lineTo(hx, hy);
    ctx.lineTo(hx - Math.sin(castAngle) * 8, hy + Math.cos(castAngle) * 8);
    ctx.lineTo(ROD.x - Math.sin(castAngle) * 8, ROD.y + Math.cos(castAngle) * 8);
    ctx.closePath();
    ctx.fill();
    
    // Reel
    const reelX = ROD.x - Math.cos(castAngle) * 20 - Math.sin(castAngle) * 12;
    const reelY = ROD.y - Math.sin(castAngle) * 20 + Math.cos(castAngle) * 12;
    ctx.fillStyle = '#5a5a5a';
    ctx.beginPath();
    ctx.arc(reelX, reelY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Reel handle
    const handleAngle = Date.now() * 0.005 * (castState === 'retrieving' ? 5 : 1);
    const rhx = reelX + Math.cos(handleAngle) * 14;
    const rhy = reelY + Math.sin(handleAngle) * 14;
    ctx.strokeStyle = '#7a7a7a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(reelX, reelY);
    ctx.lineTo(rhx, rhy);
    ctx.stroke();
    ctx.fillStyle = '#4a4a4a';
    ctx.beginPath();
    ctx.arc(rhx, rhy, 4, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
    
    return { tipX, tipY };
  }
  
  function drawLine(state, shakeX = 0, shakeY = 0) {
    const { lineSegments, bobber, castState, tension } = state;
    if (castState === 'idle' || castState === 'charging') return;
    
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.beginPath();
    ctx.moveTo(lineSegments[0].x, lineSegments[0].y);
    
    for (let i = 1; i < lineSegments.length; i++) {
      const inWater = lineSegments[i].y > WATER.surfaceY;
      ctx.strokeStyle = inWater ? PALETTE.lineWet : PALETTE.lineColor;
      const alpha = inWater ? 0.6 : 0.9;
      ctx.globalAlpha = alpha;
      ctx.lineTo(lineSegments[i].x, lineSegments[i].y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineSegments[i].x, lineSegments[i].y);
    }
    
    // Bobber
    if (bobber && bobber.underwater) {
      const bx = bobber.x;
      const by = bobber.y;
      const floatOffset = Math.sin(Date.now() * 0.003) * 3;
      
      // Bobber body
      ctx.globalAlpha = 1;
      const bobberGrad = ctx.createRadialGradient(bx, by + floatOffset - 4, 0, bx, by + floatOffset, 10);
      bobberGrad.addColorStop(0, '#ff6666');
      bobberGrad.addColorStop(0.5, PALETTE.bobber);
      bobberGrad.addColorStop(1, '#aa0000');
      ctx.fillStyle = bobberGrad;
      ctx.beginPath();
      ctx.arc(bx, by + floatOffset, 10, 0, Math.PI * 2);
      ctx.fill();
      
      // Bobber top
      ctx.fillStyle = '#ff0000';
      ctx.beginPath();
      ctx.arc(bx, by + floatOffset - 8, 5, 0, Math.PI * 2);
      ctx.fill();
      
      // Tension indicator
      if (tension > 0.3) {
        ctx.strokeStyle = tension > 0.7 ? PALETTE.danger : PALETTE.accent;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(bx, by + floatOffset, 18 + tension * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    
    ctx.restore();
  }
  
  function drawFish(state, shakeX = 0, shakeY = 0) {
    const { fish } = state;
    
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    for (const f of fish) {
      if (f.state === 'caught' || f.state === 'escaped') continue;
      
      const isHooked = f.state === 'hooked';
      const swimPhase = f.animationPhase;
      const bodyWave = Math.sin(swimPhase * 2) * (isHooked ? 0.5 : 1) * f.size * 0.15;
      const tailWave = Math.sin(swimPhase * 4 + 1) * f.size * 0.25;
      const dir = f.direction > 0 ? 1 : -1;
      
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(dir, 1);
      
      // Body
      const bodyGrad = ctx.createLinearGradient(-f.size, 0, f.size * 1.5, 0);
      bodyGrad.addColorStop(0, f.species.color);
      bodyGrad.addColorStop(0.5, lightenColor(f.species.color, 20));
      bodyGrad.addColorStop(1, f.species.color);
      ctx.fillStyle = bodyGrad;
      
      ctx.beginPath();
      ctx.ellipse(0, bodyWave, f.size * 1.8, f.size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Tail
      ctx.fillStyle = f.species.color;
      ctx.beginPath();
      ctx.moveTo(f.size * 1.6, 0);
      ctx.lineTo(f.size * 2.5, -f.size * 0.6 + tailWave);
      ctx.lineTo(f.size * 2.5, f.size * 0.6 - tailWave);
      ctx.closePath();
      ctx.fill();
      
      // Dorsal fin
      ctx.fillStyle = darkenColor(f.species.color, 20);
      ctx.beginPath();
      ctx.moveTo(-f.size * 0.3, -f.size * 0.6);
      ctx.lineTo(-f.size * 0.1, -f.size * 1.2);
      ctx.lineTo(f.size * 0.5, -f.size * 0.6);
      ctx.closePath();
      ctx.fill();
      
      // Pectoral fin
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = lightenColor(f.species.color, 15);
      ctx.beginPath();
      ctx.ellipse(-f.size * 0.2, f.size * 0.3, f.size * 0.5, f.size * 0.25, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      
      // Eye
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(-f.size * 1.2, -f.size * 0.15, Math.max(2, f.size * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-f.size * 1.25, -f.size * 0.2, Math.max(1, f.size * 0.04), 0, Math.PI * 2);
      ctx.fill();
      
      // Mouth (open if biting)
      if (f.state === 'bite' || f.state === 'approach') {
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-f.size * 1.7, f.size * 0.1);
        ctx.lineTo(-f.size * 2.0, f.size * 0.3);
        ctx.stroke();
      }
      
      // Hooked indicator
      if (isHooked) {
        ctx.strokeStyle = PALETTE.hook;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(-f.size * 1.8, -f.size * 0.2);
        ctx.lineTo(-f.size * 2.5, -f.size * 0.8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      
      ctx.restore();
    }
    
    ctx.restore();
  }
  
  function lightenColor(hex, percent) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const nr = Math.min(255, r + Math.round(255 * percent / 100));
    const ng = Math.min(255, g + Math.round(255 * percent / 100));
    const nb = Math.min(255, b + Math.round(255 * percent / 100));
    return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
  }
  
  function darkenColor(hex, percent) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const nr = Math.max(0, r - Math.round(255 * percent / 100));
    const ng = Math.max(0, g - Math.round(255 * percent / 100));
    const nb = Math.max(0, b - Math.round(255 * percent / 100));
    return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
  }
  
  function drawParticles(state, shakeX = 0, shakeY = 0) {
    const { particles } = state;
    
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    for (const p of particles) {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.restore();
  }
  
  function drawUI(state, screen, best) {
    const { saveData, castState, castPower, tension, fightFish, fightPhase, notifications, dayTime } = state;
    
    // Top bar
    const barGrad = ctx.createLinearGradient(0, 0, 0, 60);
    barGrad.addColorStop(0, 'rgba(20, 29, 46, 0.95)');
    barGrad.addColorStop(1, 'rgba(20, 29, 46, 0)');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, FIELD.width, 60);
    
    // Money
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'left';
    ctx.fillText(`$${saveData.money}`, 20, 35);
    
    // Level/XP
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(`Lv.${saveData.level}`, 20, 55);
    
    const xpNeeded = saveData.level * PLAYER_CFG.xpPerLevel;
    const xpPct = saveData.xp / xpNeeded;
    ctx.fillStyle = PALETTE.panelBorder;
    ctx.fillRect(60, 50, 120, 8);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(60, 50, 120 * xpPct, 8);
    
    // Active lure
    if (saveData.activeLure) {
      const lure = SHOP.items.find(i => i.id === saveData.activeLure);
      if (lure) {
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = PALETTE.accent;
        ctx.textAlign = 'right';
        ctx.fillText(`🎣 ${lure.name}`, FIELD.width - 20, 30);
      }
    }
    
    // Time of day
    const timeNames = ['Night', 'Dawn', 'Morning', 'Noon', 'Afternoon', 'Dusk', 'Evening', 'Night'];
    const timeIdx = Math.floor(dayTime * 8) % 8;
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(timeNames[timeIdx], FIELD.width / 2, 30);
    
    // Cast power meter
    if (castState === 'charging') {
      ctx.fillStyle = PALETTE.panelBorder;
      ctx.fillRect(FIELD.width / 2 - 100, 50, 200, 12);
      ctx.fillStyle = castPower > 0.9 ? PALETTE.danger : (castPower > 0.6 ? PALETTE.accent : PALETTE.success);
      ctx.fillRect(FIELD.width / 2 - 100, 50, 200 * castPower, 12);
      ctx.font = 'bold 11px ' + FONT;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(`POWER: ${Math.round(castPower * 100)}%`, FIELD.width / 2, 59);
    }
    
    // Tension meter during fight
    if (castState === 'fighting' && fightFish) {
      const meterW = 300;
      const meterX = FIELD.width / 2 - meterW / 2;
      const meterY = 100;
      
      ctx.fillStyle = 'rgba(20, 29, 46, 0.9)';
      ctx.fillRect(meterX - 10, meterY - 10, meterW + 20, 50);
      ctx.strokeStyle = PALETTE.panelBorder;
      ctx.lineWidth = 2;
      ctx.strokeRect(meterX - 10, meterY - 10, meterW + 20, 50);
      
      // Tension bar
      ctx.fillStyle = PALETTE.panelBorder;
      ctx.fillRect(meterX, meterY, meterW, 20);
      
      const tensionColor = tension > 0.9 ? PALETTE.danger : (tension > 0.6 ? PALETTE.accent : PALETTE.success);
      ctx.fillStyle = tensionColor;
      ctx.fillRect(meterX, meterY, meterW * tension, 20);
      
      // Safe zone
      const dragForce = 0.15 + saveData.upgrades.drag * 0.03;
      const safeX = meterX + meterW * (1 - dragForce);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(safeX, meterY - 2);
      ctx.lineTo(safeX, meterY + 22);
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Labels
      ctx.font = 'bold 14px ' + FONT;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(`FIGHTING: ${fightFish.species.name}`, FIELD.width / 2, meterY - 15);
      
      ctx.font = '12px ' + FONT;
      ctx.fillStyle = fightPhase === 0 ? PALETTE.danger : PALETTE.success;
      ctx.fillText(fightPhase === 0 ? '🐟 FISH RUNNING - Hold to reel!' : '🎣 REEL IT IN!', FIELD.width / 2, meterY + 45);
      
      // Tension text
      ctx.fillStyle = tension > 0.8 ? PALETTE.danger : PALETTE.text;
      ctx.fillText(`TENSION: ${Math.round(tension * 100)}%`, FIELD.width / 2, meterY + 30);
    }
    
    // Instructions
    if (castState === 'idle') {
      ctx.font = '14px ' + FONT;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.textAlign = 'center';
      ctx.fillText('Click and drag to cast • Click to reel • M for menu', FIELD.width / 2, FIELD.height - 20);
    } else if (castState === 'settled') {
      ctx.font = '14px ' + FONT;
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.fillText('Waiting for bite... • Click to reel in • Click again to recast', FIELD.width / 2, FIELD.height - 20);
    } else if (castState === 'retrieving') {
      ctx.font = '14px ' + FONT;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.textAlign = 'center';
      ctx.fillText('Reeling in... • Release to stop', FIELD.width / 2, FIELD.height - 20);
    }
    
    // Notifications
    let notifY = 80;
    for (const n of notifications) {
      ctx.font = '16px ' + FONT;
      ctx.fillStyle = n.color;
      ctx.globalAlpha = Math.min(1, n.timer);
      ctx.textAlign = 'center';
      // Background
      const metrics = ctx.measureText(n.text);
      ctx.fillStyle = 'rgba(20, 29, 46, 0.9)';
      ctx.fillRect(FIELD.width / 2 - metrics.width / 2 - 12, notifY - 22, metrics.width + 24, 32);
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(FIELD.width / 2 - metrics.width / 2 - 12, notifY - 22, metrics.width + 24, 32);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, FIELD.width / 2, notifY);
      notifY += 40;
    }
    ctx.globalAlpha = 1;
  }
  
  function drawScreenOverlay(screen, saveData, best) {
    ctx.fillStyle = 'rgba(10, 15, 26, 0.95)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    
    ctx.font = 'bold 36px ' + FONT;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    
    switch (screen) {
      case SCREEN_TITLE:
        ctx.fillText('HOOK & LINE', FIELD.width / 2, 180);
        ctx.font = '18px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText('A Fishing Tale', FIELD.width / 2, 220);
        
        // Animated fisherman silhouette
        const t = Date.now() * 0.001;
        drawSilhouette(FIELD.width / 2, 320, t);
        
        ctx.font = '20px ' + FONT;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText('Click or Press SPACE to Start', FIELD.width / 2, 420);
        ctx.font = '14px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText('Click and drag to cast • Reel in your catch • Build your legacy', FIELD.width / 2, 460);
        
        // Stats preview
        ctx.font = '14px ' + FONT;
        ctx.fillStyle = PALETTE.text;
        ctx.textAlign = 'left';
        const statsX = FIELD.width / 2 - 150;
        ctx.fillText(`💰 $${saveData.money}`, statsX, 520);
        ctx.fillText(`🎣 ${saveData.stats.totalCaught} fish caught`, statsX, 550);
        ctx.fillText(`🏆 Best: ${saveData.stats.biggestFish.toFixed(1)}kg`, statsX, 580);
        ctx.fillText(`📖 ${Object.keys(saveData.stats.speciesCaught).length}/${6} species discovered`, statsX, 610);
        break;
        
      case SCREEN_PAUSED:
        ctx.fillText('PAUSED', FIELD.width / 2, 200);
        ctx.font = '18px ' + FONT;
        ctx.fillStyle = PALETLE.textMuted;
        ctx.fillText('Press ESC or P to resume', FIELD.width / 2, 250);
        
        drawMenuOptions(['Resume', 'Shop', 'Catch Log', 'Settings', 'Quit to Title'], 300);
        break;
        
      case SCREEN_SHOP:
        drawShop(saveData);
        break;
        
      case SCREEN_LOG:
        drawLog(saveData);
        break;
        
      case SCREEN_SETTINGS:
        drawSettings(saveData);
        break;
    }
  }
  
  function drawSilhouette(cx, cy, t) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#0a0f1a';
    
    // Body sway
    const sway = Math.sin(t) * 5;
    
    // Rod
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sway, 0);
    ctx.lineTo(sway + 120, -180);
    ctx.stroke();
    
    // Line
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sway + 120, -180);
    ctx.lineTo(sway + 180, 20);
    ctx.stroke();
    
    // Fisherman
    ctx.fillStyle = '#0a0f1a';
    ctx.beginPath();
    ctx.ellipse(sway, 20, 20, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sway, -20, 18, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
  }
  
  function drawMenuOptions(options, startY) {
    ctx.font = '20px ' + FONT;
    ctx.textAlign = 'center';
    for (let i = 0; i < options.length; i++) {
      const y = startY + i * 60;
      // Highlight first option (simplified)
      ctx.fillStyle = i === 0 ? PALETTE.accent : PALETTE.text;
      ctx.fillText(options[i], FIELD.width / 2, y);
    }
  }
  
  function drawShop(saveData) {
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText('TACKLE SHOP', FIELD.width / 2, 100);
    
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Balance: $${saveData.money}`, FIELD.width / 2, 135);
    
    const items = SHOP.items;
    const startY = 170;
    const itemHeight = 75;
    
    ctx.textAlign = 'left';
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const y = startY + i * itemHeight;
      const owned = item.id.startsWith('lure_') ? saveData.lures[item.id] : saveData.upgrades[item.id] >= item.maxLevel;
      const currentLevel = item.id.startsWith('lure_') ? (saveData.lures[item.id] ? 1 : 0) : saveData.upgrades[item.id];
      const cost = Math.floor(item.baseCost * Math.pow(item.costScale, currentLevel));
      const canAfford = saveData.money >= cost && !owned;
      
      // Background
      ctx.fillStyle = owned ? 'rgba(46, 204, 113, 0.15)' : (canAfford ? 'rgba(255, 214, 10, 0.1)' : 'rgba(255, 255, 255, 0.03)');
      ctx.fillRect(80, y, FIELD.width - 160, itemHeight - 10);
      
      // Border
      ctx.strokeStyle = owned ? PALETTE.success : (canAfford ? PALETTE.accent : PALETTE.panelBorder);
      ctx.lineWidth = 2;
      ctx.strokeRect(80, y, FIELD.width - 160, itemHeight - 10);
      
      // Name
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillStyle = owned ? PALETTE.success : PALETTE.text;
      ctx.fillText(item.name, 100, y + 25);
      
      // Description
      ctx.font = '13px ' + FONT;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.fillText(item.desc, 100, y + 45);
      
      // Status/Cost
      ctx.font = '14px ' + FONT;
      ctx.textAlign = 'right';
      if (owned) {
        ctx.fillStyle = PALETTE.success;
        ctx.fillText('OWNED', FIELD.width - 100, y + 30);
      } else if (item.id.startsWith('lure_')) {
        ctx.fillStyle = canAfford ? PALETTE.accent : PALETTE.danger;
        ctx.fillText(`$${cost}`, FIELD.width - 100, y + 30);
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText('Click to buy', FIELD.width - 100, y + 50);
      } else {
        ctx.fillStyle = canAfford ? PALETTE.accent : PALETTE.danger;
        ctx.fillText(`Level ${currentLevel}/${item.maxLevel}  •  $${cost}`, FIELD.width - 100, y + 30);
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText('Click to upgrade', FIELD.width - 100, y + 50);
      }
    }
    
    ctx.textAlign = 'center';
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('Press ESC or BACKSPACE to return', FIELD.width / 2, FIELD.height - 30);
  }
  
  function drawLog(saveData) {
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText('CATCH LOG', FIELD.width / 2, 80);
    
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Total Caught: ${saveData.stats.totalCaught}  •  Total Value: $${saveData.stats.totalValue}  •  Biggest: ${saveData.stats.biggestFish.toFixed(1)}kg`, FIELD.width / 2, 115);
    
    // Species checklist
    ctx.textAlign = 'left';
    const speciesList = [
      { id: 'minnow', name: 'Minnow', color: '#8ecae6' },
      { id: 'perch', name: 'Yellow Perch', color: '#ffd60a' },
      { id: 'bass', name: 'Largemouth Bass', color: '#2d6a4f' },
      { id: 'trout', name: 'Rainbow Trout', color: '#e63946' },
      { id: 'pike', name: 'Northern Pike', color: '#1b4332' },
      { id: 'salmon', name: 'Chinook Salmon', color: '#d4a373' },
    ];
    
    for (let i = 0; i < speciesList.length; i++) {
      const s = speciesList[i];
      const count = saveData.stats.speciesCaught[s.id] || 0;
      const y = 160 + i * 35;
      
      ctx.fillStyle = count > 0 ? s.color : PALETTE.panelBorder;
      ctx.beginPath();
      ctx.arc(100, y + 10, 8, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.font = '16px ' + FONT;
      ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.textMuted;
      ctx.fillText(`${s.name}  ${count > 0 ? `×${count}` : '???'}`, 125, y + 15);
      
      if (count > 0) {
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText(`Caught ${count} time${count > 1 ? 's' : ''}`, 125, y + 30);
      }
    }
    
    // Recent catches
    if (saveData.log.length > 0) {
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'left';
      ctx.fillText('Recent Catches', 350, 160);
      
      ctx.textAlign = 'left';
      for (let i = 0; i < Math.min(10, saveData.log.length); i++) {
        const entry = saveData.log[i];
        const y = 190 + i * 28;
        const date = new Date(entry.timestamp).toLocaleDateString();
        
        ctx.font = '13px ' + FONT;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(`${entry.name}  •  ${entry.weight}kg  •  $${entry.value}`, 350, y);
        ctx.font = '11px ' + FONT;
        ctx.fillStyle = PALETTE.textMuted;
        ctx.fillText(date, 350, y + 16);
      }
    }
    
    ctx.textAlign = 'center';
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('Press ESC or BACKSPACE to return', FIELD.width / 2, FIELD.height - 30);
  }
  
  function drawSettings(saveData) {
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText('SETTINGS', FIELD.width / 2, 100);
    
    const settings = [
      { key: 'sound', name: 'Sound Effects', desc: 'Enable sound effects and music' },
      { key: 'particles', name: 'Particles', desc: 'Show splash, sparkle, and fight particles' },
      { key: 'screenShake', name: 'Screen Shake', desc: 'Camera shake on bites and fights' },
    ];
    
    for (let i = 0; i < settings.length; i++) {
      const s = settings[i];
      const y = 160 + i * 70;
      const enabled = saveData.settings[s.key];
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(200, y, FIELD.width - 400, 55);
      ctx.strokeStyle = PALETTE.panelBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(200, y, FIELD.width - 400, 55);
      
      ctx.font = '16px ' + FONT;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(s.name, 220, y + 22);
      ctx.font = '12px ' + FONT;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.fillText(s.desc, 220, y + 40);
      
      // Toggle
      const tx = FIELD.width - 250;
      ctx.fillStyle = enabled ? PALETTE.success : PALETTE.panelBorder;
      ctx.beginPath();
      ctx.roundRect(tx, y + 10, 60, 30, 15);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(enabled ? tx + 45 : tx + 15, y + 25, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Reset button
    ctx.fillStyle = 'rgba(230, 57, 70, 0.15)';
    ctx.fillRect(200, 380, FIELD.width - 400, 50);
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2;
    ctx.strokeRect(200, 380, FIELD.width - 400, 50);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.danger;
    ctx.textAlign = 'center';
    ctx.fillText('RESET ALL PROGRESS', FIELD.width / 2, 412);
    
    ctx.textAlign = 'center';
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('Press ESC or BACKSPACE to return', FIELD.width / 2, FIELD.height - 30);
  }
  
  function drawCatchPopup(state) {
    // Could add a catch celebration popup here
  }
  
  return {
    draw(state, screen, best) {
      const shakeX = state.screenShake > 0.1 ? (Math.random() - 0.5) * state.screenShake * 15 : 0;
      const shakeY = state.screenShake > 0.1 ? (Math.random() - 0.5) * state.screenShake * 15 : 0;
      
      // Clear
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      
      // Layers: Sky -> Water -> Shore -> Fish -> Line -> Rod -> Particles -> UI
      drawSky(state.dayTime);
      drawWater(state.dayTime * 1000, shakeX, shakeY);
      drawShore(shakeX, shakeY);
      drawFish(state, shakeX, shakeY);
      drawLine(state, shakeX, shakeY);
      const rodTip = drawRod(state, shakeX, shakeY);
      drawParticles(state, shakeX, shakeY);
      drawUI(state, screen, best);
      
      // Screen overlays
      if (screen !== SCREEN_PLAY) {
        drawScreenOverlay(screen, state.saveData, best);
      }
    },
    
    resize,
  };
}