// Game world - simulation logic, fish, casting, reeling, catches
import { FIELD, STEP, ROD, LINE, FISH, REEL, PLAYER: PLAYER_CFG, SHOP, WATER, PALETTE, SAVE_KEY, SCREEN } from './config.js';
import { createRandom } from './random.js';

export const EVENT_CAST = 1;
export const EVENT_BITE = 2;
export const EVENT_HOOK = 4;
export const EVENT_CAUGHT = 8;
export const EVENT_LOST = 16;
export const EVENT_LEVEL_UP = 32;

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function dist2(x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }

function createLineSegments(count, length) {
  const segs = [];
  for (let i = 0; i < count; i++) {
    segs.push({ x: ROD.x, y: ROD.y, vx: 0, vy: 0, locked: i === 0 });
  }
  return segs;
}

function createFish(species, random, waterRect) {
  const depthRange = species.depth;
  const waterTop = WATER.surfaceY;
  const waterBottom = waterTop + WATER.depth;
  const targetY = lerp(waterTop + (waterBottom - waterTop) * depthRange.min,
                       waterTop + (waterBottom - waterTop) * depthRange.max,
                       random.next());
  
  const side = random.next() < 0.5 ? -1 : 1;
  const startX = side < 0 ? FIELD.width + 50 : -50;
  
  return {
    id: `${species.id}_${Date.now()}_${random.nextInt(1000, 9999)}`,
    species,
    x: startX,
    y: targetY,
    vx: 0,
    vy: 0,
    targetX: startX + side * random.nextFloat(200, 400),
    targetY,
    state: 'swim', // swim, approach, bite, hooked, caught, escaped
    biteTimer: 0,
    fightTimer: 0,
    fightIntensity: 0,
    direction: side,
    animationPhase: random.next() * Math.PI * 2,
    size: lerp(20, 60, Math.sqrt(species.baseWeight / 10)),
    weight: species.baseWeight * random.nextFloat(0.7, 1.4),
    hooked: false,
    hookSegment: -1,
  };
}

function createSaveData() {
  return {
    money: PLAYER_CFG.money,
    xp: 0,
    level: 1,
    upgrades: { drag: 0, speed: 0, capacity: 0 },
    lures: { lure_basic: false, lure_adv: false, lure_pro: false },
    activeLure: null,
    log: [],
    stats: { totalCaught: 0, totalValue: 0, biggestFish: 0, speciesCaught: {} },
    settings: { sound: true, particles: true, screenShake: true },
  };
}

export function createWorld(random) {
  const waterRect = { x: 0, y: WATER.surfaceY, width: FIELD.width, height: WATER.depth };
  const lineSegments = createLineSegments(LINE.segments, LINE.segmentLength);
  
  let saveData = loadSave();
  let fish = [];
  let fishSpawnTimer = 0;
  let castState = 'idle'; // idle, charging, casting, flying, settled, retrieving, fighting
  let castPower = 0;
  let castAngle = ROD.castAngleMin;
  let castDirection = 1;
  let bobber = null; // { x, y, segmentIndex, underwater }
  let hook = null; // { x, y, segmentIndex }
  let tension = 0;
  let fightFish = null;
  let fightPhase = 0; // 0: fish runs, 1: player reels, 2: fish rests
  let fightTimer = 0;
  let screenShake = 0;
  let particles = [];
  let notifications = [];
  let dayTime = 0.3; // 0-1, 0.25=dawn, 0.5=noon, 0.75=dusk
  let daySpeed = 1 / (20 * 60); // 20 minutes per day cycle

  function loadSave() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (data && data.version === 1) return data;
    } catch {}
    return createSaveData();
  }

  function save() {
    saveData.version = 1;
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  }

  function addNotification(text, duration = 3, color = PALETTE.text) {
    notifications.push({ text, timer: duration, color, y: 0 });
    if (notifications.length > 5) notifications.shift();
  }

  function addXP(amount) {
    saveData.xp += amount;
    const needed = saveData.level * PLAYER_CFG.xpPerLevel;
    if (saveData.xp >= needed) {
      saveData.level++;
      saveData.xp -= needed;
      addNotification(`Level Up! Now Level ${saveData.level}`, 4, PALETTE.accent);
      return true;
    }
    return false;
  }

  function addMoney(amount) {
    saveData.money += amount;
  }

  function getDragForce() {
    return REEL.dragMax + saveData.upgrades.drag * REEL.dragUpgrade;
  }

  function getRetrieveSpeed() {
    return REEL.retrieveSpeed + saveData.upgrades.speed * REEL.speedUpgrade;
  }

  function getLineCapacity() {
    return REEL.lineCapacity + saveData.upgrades.capacity * REEL.capacityUpgrade;
  }

  function getLureMultiplier() {
    if (saveData.activeLure === 'lure_pro') return 2.5;
    if (saveData.activeLure === 'lure_adv') return 1.8;
    if (saveData.activeLure === 'lure_basic') return 1.4;
    return 1.0;
  }

  function recordCatch(fish) {
    const entry = {
      id: fish.id,
      species: fish.species.id,
      name: fish.species.name,
      weight: Math.round(fish.weight * 100) / 100,
      value: Math.round(fish.species.value * (fish.weight / fish.species.baseWeight)),
      timestamp: Date.now(),
      location: 'Lake Serenity',
    };
    saveData.log.unshift(entry);
    if (saveData.log.length > 50) saveData.log.pop();
    
    saveData.stats.totalCaught++;
    saveData.stats.totalValue += entry.value;
    if (fish.weight > saveData.stats.biggestFish) saveData.stats.biggestFish = fish.weight;
    saveData.stats.speciesCaught[fish.species.id] = (saveData.stats.speciesCaught[fish.species.id] || 0) + 1;
    
    addXP(10 + Math.floor(fish.species.value / 5));
    addMoney(entry.value);
    
    if (fish.species.rarity < 0.05) {
      addNotification(`🏆 TROPHY: ${fish.species.name} (${entry.weight}kg)!`, 6, PALETTE.accent);
    }
  }

  function spawnFish() {
    if (fish.length >= FISH.maxActive) return;
    
    const available = FISH.species.filter(s => random.next() < s.rarity * 2);
    if (available.length === 0) return;
    
    const species = random.weightedPick(available, s => s.rarity);
    fish.push(createFish(species, random, waterRect));
  }

  function updateFish(dt) {
    fishSpawnTimer -= dt;
    if (fishSpawnTimer <= 0) {
      spawnFish();
      fishSpawnTimer = FISH.spawnInterval * random.nextFloat(0.7, 1.3);
    }

    for (let i = fish.length - 1; i >= 0; i--) {
      const f = fish[i];
      const waterTop = WATER.surfaceY;
      const waterBottom = waterTop + WATER.depth;
      
      f.animationPhase += dt * 3 * f.species.speed;
      
      switch (f.state) {
        case 'swim':
          // Swim toward target
          const dx = f.targetX - f.x;
          const dy = f.targetY - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 30) {
            // Pick new target
            f.targetX = clamp(f.x + random.nextFloat(-150, 150), 50, FIELD.width - 50);
            f.targetY = clamp(f.y + random.nextFloat(-80, 80), waterTop + 20, waterBottom - 20);
            f.direction = f.targetX > f.x ? 1 : -1;
          } else {
            f.vx += (dx / dist) * 0.8 * f.species.speed;
            f.vy += (dy / dist) * 0.5 * f.species.speed;
          }
          
          // Check for lure/bobber nearby
          if (bobber && bobber.underwater) {
            const lureDist = Math.hypot(f.x - bobber.x, f.y - bobber.y);
            const lureRadius = 80 * getLureMultiplier();
            if (lureDist < lureRadius && random.next() < FISH.biteChanceBase * getLureMultiplier() * dt * 60) {
              f.state = 'approach';
              f.targetX = bobber.x;
              f.targetY = bobber.y;
            }
          }
          break;
          
        case 'approach':
          const adx = f.targetX - f.x;
          const ady = f.targetY - f.y;
          const adist = Math.hypot(adx, ady);
          if (adist < 20) {
            f.state = 'bite';
            f.biteTimer = random.nextFloat(0.5, 1.5);
            screenShake = 0.3;
          } else {
            f.vx += (adx / adist) * 2.0 * f.species.speed;
            f.vy += (ady / adist) * 1.5 * f.species.speed;
          }
          break;
          
        case 'bite':
          f.biteTimer -= dt;
          f.vx *= 0.95;
          f.vy *= 0.95;
          // Visual bite indication
          if (Math.sin(f.animationPhase * 10) > 0.5) {
            particles.push({ x: f.x, y: f.y, vx: 0, vy: -1, life: 0.3, maxLife: 0.3, color: PALETTE.accent, size: 4 });
          }
          if (f.biteTimer <= 0) {
            // Auto-hook if player is reeling, otherwise fish escapes
            if (castState === 'retrieving' || castState === 'settled') {
              f.state = 'hooked';
              f.hooked = true;
              f.hookSegment = findNearestLineSegment(f.x, f.y);
              fightFish = f;
              castState = 'fighting';
              fightPhase = 0;
              fightTimer = 0;
              tension = 0;
              addNotification(`🎣 BITE! ${f.species.name} hooked!`, 3, PALETTE.success);
              screenShake = 0.8;
            } else {
              f.state = 'escaped';
              addNotification(`${f.species.name} got away...`, 2, PALETTE.danger);
            }
          }
          break;
          
        case 'hooked':
          // Fish fights - handled in fight logic
          break;
          
        case 'caught':
        case 'escaped':
          fish.splice(i, 1);
          break;
      }
      
      // Apply velocity
      f.x += f.vx * dt * 60;
      f.y += f.vy * dt * 60;
      
      // Keep in water bounds
      f.x = clamp(f.x, -100, FIELD.width + 100);
      f.y = clamp(f.y, waterTop + 10, waterBottom - 10);
      
      // Remove fish that swim too far off screen
      if (f.x < -150 || f.x > FIELD.width + 150) {
        if (f.state === 'swim' || f.state === 'approach') {
          fish.splice(i, 1);
        }
      }
    }
  }

  function findNearestLineSegment(x, y) {
    let nearest = 0;
    let minDist = Infinity;
    for (let i = 1; i < lineSegments.length; i++) {
      const d = dist2(x, y, lineSegments[i].x, lineSegments[i].y);
      if (d < minDist) {
        minDist = d;
        nearest = i;
      }
    }
    return nearest;
  }

  function updateLine(dt) {
    // First segment follows rod tip
    const rodTipX = ROD.x + Math.cos(castAngle) * ROD.length;
    const rodTipY = ROD.y + Math.sin(castAngle) * ROD.length;
    lineSegments[0].x = rodTipX;
    lineSegments[0].y = rodTipY;
    
    // Verlet integration for line physics
    for (let i = 1; i < lineSegments.length; i++) {
      const seg = lineSegments[i];
      const prev = lineSegments[i - 1];
      
      if (seg.locked) continue;
      
      // Apply forces
      let fx = 0, fy = 0;
      
      // Gravity
      fy += LINE.gravity;
      
      // Spring to previous segment
      const dx = prev.x - seg.x;
      const dy = prev.y - seg.y;
      const dist = Math.hypot(dx, dy);
      const targetLen = LINE.segmentLength;
      
      if (dist > 0) {
        const force = (dist - targetLen) * LINE.stiffness;
        fx += (dx / dist) * force;
        fy += (dy / dist) * force;
      }
      
      // Drag
      const inWater = seg.y > WATER.surfaceY;
      const drag = inWater ? LINE.waterDrag : LINE.airDrag;
      seg.vx *= drag;
      seg.vy *= drag;
      
      // Fish pulling
      if (fightFish && fightFish.hookSegment === i) {
        const pullX = fightFish.x - seg.x;
        const pullY = fightFish.y - seg.y;
        const pullDist = Math.hypot(pullX, pullY);
        if (pullDist > 0) {
          const fightForce = fightFish.species.fight * fightFish.fightIntensity * 2;
          fx += (pullX / pullDist) * fightForce;
          fy += (pullY / pullDist) * fightForce;
        }
      }
      
      seg.vx += fx * dt * 60;
      seg.vy += fy * dt * 60;
      
      // Update position
      seg.x += seg.vx * dt * 60;
      seg.y += seg.vy * dt * 60;
      
      // Constraint to previous segment
      const cdx = seg.x - prev.x;
      const cdy = seg.y - prev.y;
      const cdist = Math.hypot(cdx, cdy);
      if (cdist > targetLen * 1.2) {
        seg.x = prev.x + (cdx / cdist) * targetLen;
        seg.y = prev.y + (cdy / cdist) * targetLen;
      }
    }
    
    // Update bobber position (last segment if in water, or segment at water surface)
    if (castState !== 'idle' && castState !== 'charging') {
      let lastUnderwater = -1;
      for (let i = 1; i < lineSegments.length; i++) {
        if (lineSegments[i].y > WATER.surfaceY) {
          lastUnderwater = i;
        }
      }
      
      if (lastUnderwater >= 0) {
        bobber = {
          x: lineSegments[lastUnderwater].x,
          y: lineSegments[lastUnderwater].y,
          segmentIndex: lastUnderwater,
          underwater: true,
        };
        hook = { x: bobber.x, y: bobber.y, segmentIndex: lastUnderwater };
      } else if (castState === 'flying' || castState === 'settled') {
        // Bobber at line end
        const end = lineSegments[lineSegments.length - 1];
        bobber = { x: end.x, y: end.y, segmentIndex: lineSegments.length - 1, underwater: end.y > WATER.surfaceY };
        hook = { x: end.x, y: end.y, segmentIndex: lineSegments.length - 1 };
      }
    } else {
      bobber = null;
      hook = null;
    }
  }

  function updateCast(dt, input) {
    const maxLineLen = getLineCapacity();
    
    switch (castState) {
      case 'idle':
        if (input.isDown(1)) { // CAST
          castState = 'charging';
          castPower = 0;
        }
        break;
        
      case 'charging':
        if (input.isDown(1)) {
          castPower = Math.min(1, castPower + dt * 1.5);
          // Aim with mouse
          const mouse = input.getMousePos();
          const dx = mouse.x - ROD.x;
          const dy = mouse.y - ROD.y;
          castAngle = Math.atan2(dy, dx);
          castAngle = clamp(castAngle, ROD.castAngleMin, ROD.castAngleMax);
          castDirection = dx > 0 ? 1 : -1;
        } else if (input.isPointerJustUp()) {
          // Release cast
          const velocity = castPower * ROD.castPower * 20;
          const vx = Math.cos(castAngle) * velocity;
          const vy = Math.sin(castAngle) * velocity;
          
          // Apply to line segments
          for (let i = 1; i < lineSegments.length; i++) {
            lineSegments[i].vx = vx * (1 - i / lineSegments.length * 0.5);
            lineSegments[i].vy = vy * (1 - i / lineSegments.length * 0.5);
            lineSegments[i].locked = false;
          }
          
          castState = 'flying';
          addNotification(`Cast! Power: ${Math.round(castPower * 100)}%`, 2, PALETTE.accent);
        }
        break;
        
      case 'flying':
        // Check if line settled in water
        let allSlow = true;
        for (let i = 1; i < lineSegments.length; i++) {
          if (Math.hypot(lineSegments[i].vx, lineSegments[i].vy) > 5) {
            allSlow = false;
            break;
          }
        }
        if (allSlow && bobber && bobber.underwater) {
          castState = 'settled';
          addNotification('Waiting for a bite...', 3, PALETTE.textMuted);
        }
        break;
        
      case 'settled':
        if (input.isDown(2)) { // REEL
          castState = 'retrieving';
        } else if (input.isPointerJustDown()) {
          // Recast
          castState = 'idle';
          resetLine();
        }
        break;
        
      case 'retrieving':
        if (!input.isDown(2)) {
          castState = 'settled';
        } else {
          // Pull line in
          const retrieveSpeed = getRetrieveSpeed() * dt * 60;
          for (let i = lineSegments.length - 1; i > 0; i--) {
            const prev = lineSegments[i - 1];
            const dx = prev.x - lineSegments[i].x;
            const dy = prev.y - lineSegments[i].y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1) {
              lineSegments[i].x += (dx / dist) * retrieveSpeed;
              lineSegments[i].y += (dy / dist) * retrieveSpeed;
            }
          }
          
          // Check if retrieved to rod
          const end = lineSegments[lineSegments.length - 1];
          const distToRod = Math.hypot(end.x - ROD.x, end.y - ROD.y);
          if (distToRod < 50) {
            castState = 'idle';
            resetLine();
            addNotification('Line retrieved', 1.5, PALETTE.textMuted);
          }
        }
        break;
        
      case 'fighting':
        updateFight(dt, input);
        break;
    }
  }

  function resetLine() {
    for (let i = 0; i < lineSegments.length; i++) {
      lineSegments[i].x = ROD.x;
      lineSegments[i].y = ROD.y;
      lineSegments[i].vx = 0;
      lineSegments[i].vy = 0;
      lineSegments[i].locked = i === 0;
    }
    bobber = null;
    hook = null;
    tension = 0;
  }

  function updateFight(dt, input) {
    if (!fightFish || fightFish.state !== 'hooked') {
      endFight(false);
      return;
    }
    
    fightTimer += dt;
    const dragForce = getDragForce();
    
    // Fight phases
    if (fightPhase === 0) {
      // Fish runs
      fightFish.fightIntensity = Math.min(1, fightFish.fightIntensity + dt * 0.5);
      fightFish.fightTimer += dt;
      
      // Player reels to gain line
      if (input.isDown(2)) {
        const reelPower = getRetrieveSpeed() * dt * 60 * 0.5;
        const seg = lineSegments[fightFish.hookSegment];
        if (seg) {
          const dx = ROD.x - seg.x;
          const dy = ROD.y - seg.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0) {
            seg.x += (dx / dist) * reelPower;
            seg.y += (dy / dist) * reelPower;
          }
        }
        tension = Math.min(1, tension + dt * 0.3);
      } else {
        tension = Math.max(0, tension - dt * 0.2);
      }
      
      // Tension too high = line break
      if (tension > 1 - dragForce) {
        endFight(false, 'Line snapped!');
        return;
      }
      
      // Fish tires
      if (fightFish.fightTimer > 5 + fightFish.species.fight * 10) {
        fightPhase = 1;
        fightFish.fightTimer = 0;
        fightFish.fightIntensity *= 0.5;
      }
    } else if (fightPhase === 1) {
      // Player reels in
      if (input.isDown(2)) {
        const reelPower = getRetrieveSpeed() * dt * 60;
        const seg = lineSegments[fightFish.hookSegment];
        if (seg) {
          const dx = ROD.x - seg.x;
          const dy = ROD.y - seg.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0) {
            seg.x += (dx / dist) * reelPower;
            seg.y += (dy / dist) * reelPower;
            fightFish.x = seg.x;
            fightFish.y = seg.y;
          }
        }
        tension = Math.min(1, tension + dt * 0.15);
      } else {
        tension = Math.max(0, tension - dt * 0.1);
      }
      
      // Check if fish at rod
      const seg = lineSegments[fightFish.hookSegment];
      if (seg && Math.hypot(seg.x - ROD.x, seg.y - ROD.y) < 40) {
        endFight(true);
        return;
      }
      
      // Fish might surge again
      if (random.next() < dt * 0.3 * fightFish.species.fight) {
        fightPhase = 0;
        fightFish.fightIntensity = 0.7;
        fightFish.fightTimer = 0;
        tension = 0.5;
        screenShake = 0.5;
        addNotification(`${fightFish.species.name} surges!`, 2, PALETTE.danger);
      }
    }
    
    // Visual tension indicator
    if (tension > 0.7) {
      screenShake = Math.max(screenShake, tension * 0.4);
      particles.push({
        x: lineSegments[fightFish.hookSegment]?.x || fightFish.x,
        y: lineSegments[fightFish.hookSegment]?.y || fightFish.y,
        vx: random.nextFloat(-1, 1),
        vy: random.nextFloat(-2, 0),
        life: 0.2,
        maxLife: 0.2,
        color: tension > 0.9 ? PALETTE.danger : PALETTE.accent,
        size: 3,
      });
    }
  }

  function endFight(success, message) {
    if (success && fightFish) {
      fightFish.state = 'caught';
      recordCatch(fightFish);
      addNotification(`🎉 Caught ${fightFish.species.name} (${fightFish.weight.toFixed(2)}kg) - $${Math.round(fightFish.species.value * (fightFish.weight / fightFish.species.baseWeight))}`, 4, PALETTE.success);
      screenShake = 1.0;
      for (let i = 0; i < 15; i++) {
        particles.push({
          x: fightFish.x, y: fightFish.y,
          vx: random.nextFloat(-3, 3), vy: random.nextFloat(-5, -1),
          life: 1, maxLife: 1, color: PALETTE.accent, size: random.nextFloat(3, 6),
        });
      }
    } else {
      if (fightFish) {
        fightFish.state = 'escaped';
        addNotification(message || `${fightFish.species.name} broke free!`, 3, PALETTE.danger);
      }
    }
    fightFish = null;
    castState = 'idle';
    resetLine();
    tension = 0;
    fightPhase = 0;
    fightTimer = 0;
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      p.vy += 0.5 * dt * 60; // gravity
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function updateNotifications(dt) {
    for (const n of notifications) {
      n.timer -= dt;
      n.y -= dt * 30;
    }
    while (notifications.length > 0 && notifications[0].timer <= 0) {
      notifications.shift();
    }
  }

  function updateDayCycle(dt) {
    dayTime += daySpeed * dt;
    if (dayTime >= 1) dayTime -= 1;
  }

  function getState() {
    return {
      fish: fish.map(f => ({ ...f })),
      lineSegments: lineSegments.map(s => ({ ...s })),
      bobber: bobber ? { ...bobber } : null,
      hook: hook ? { ...hook } : null,
      castState,
      castPower,
      castAngle,
      tension,
      fightFish: fightFish ? { ...fightFish } : null,
      fightPhase,
      fightTimer,
      screenShake,
      particles: [...particles],
      notifications: [...notifications],
      dayTime,
      saveData: { ...saveData },
      rodTipX: ROD.x + Math.cos(castAngle) * ROD.length,
      rodTipY: ROD.y + Math.sin(castAngle) * ROD.length,
    };
  }

  function reset(seed) {
    // Full reset for new game
    random = createRandom(seed);
    fish = [];
    fishSpawnTimer = 0;
    castState = 'idle';
    castPower = 0;
    castAngle = ROD.castAngleMin;
    resetLine();
    tension = 0;
    fightFish = null;
    fightPhase = 0;
    fightTimer = 0;
    screenShake = 0;
    particles = [];
    notifications = [];
    dayTime = 0.3;
    saveData = loadSave();
    addNotification('Welcome to Hook & Line!', 3, PALETTE.accent);
  }

  return {
    step(dt, input) {
      updateDayCycle(dt);
      updateFish(dt);
      updateLine(dt);
      updateCast(dt, input);
      updateParticles(dt);
      updateNotifications(dt);
      
      if (screenShake > 0) screenShake *= 0.9;
      
      save();
      
      return getState();
    },
    getState,
    reset,
    saveData: () => ({ ...saveData }),
    getDragForce,
    getRetrieveSpeed,
    getLineCapacity,
    getLureMultiplier,
    addMoney,
    addXP,
  };
}