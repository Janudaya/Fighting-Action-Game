// Main Game Controller: 1P/3P Camera, Dodge, Weapons, CQC, Killstreaks, Bosses & Armory Shop
(function () {
  const { Audio, Arena, Weapons, Combat, Tactical, Enemies, HUD } = window.Game;

  const container = document.getElementById('game-container');
  const menuOverlay = document.getElementById('menu-overlay');
  const shopOverlay = document.getElementById('shop-overlay');
  const menuTitle = document.getElementById('menu-title');
  const menuSub = document.getElementById('menu-subtitle');
  const gameoverStats = document.getElementById('gameover-stats');
  const playBtn = document.getElementById('play-btn');
  const restartBtn = document.getElementById('restart-btn');
  const quitBtn = document.getElementById('quit-btn');
  const shopNextBtn = document.getElementById('shop-next-btn');
  const sensSlider = document.getElementById('sens-slider');
  const sensVal = document.getElementById('sens-val');
  const qualitySelect = document.getElementById('quality-select');
  const difficultySelect = document.getElementById('difficulty-select');
  const difficultyLabel = document.getElementById('difficulty-label');
  const diffDescEl = document.getElementById('diff-desc');
  const recWaveEl = document.getElementById('rec-wave');
  const recScoreEl = document.getElementById('rec-score');
  const recKillsEl = document.getElementById('rec-kills');
  const resetRecordsBtn = document.getElementById('reset-records-btn');

  // Three.js Setup (tuned for smooth FPS)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.08, 135);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.style.outline = 'none';
  container.appendChild(renderer.domElement);

  const audio = new Audio();
  const arena = new Arena(scene);
  const weapons = new Weapons(camera, scene, audio);
  const combat = new Combat(camera, audio);
  const tactical = new Tactical(scene, arena, audio);
  const enemies = new Enemies(scene, arena, audio);
  const hud = new HUD();

  // 3rd-Person Player Operator Avatar (visible when TAB toggles 3P mode)
  const playerAvatar = new THREE.Group();
  (function buildAvatar() {
    const suit = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const armor = new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0369a1 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.3), suit);
    torso.position.y = 1.15;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.35, 0.34), armor);
    chest.position.y = 1.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), suit);
    head.position.y = 1.68;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.05), armor);
    visor.position.set(0, 1.7, -0.15);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), suit);
    legL.position.set(-0.14, 0.39, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), suit);
    legR.position.set(0.14, 0.39, 0);
    playerAvatar.add(torso, chest, head, visor, legL, legR);
    playerAvatar.visible = false;
    scene.add(playerAvatar);
  })();

  function applyQuality(mode) {
    let resScale = 0.7;
    if (mode === 'low') {
      resScale = 0.7;
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      if (arena.dirLight) arena.dirLight.castShadow = false;
    } else if (mode === 'med') {
      resScale = 0.85;
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.BasicShadowMap;
      if (arena.dirLight) arena.dirLight.castShadow = true;
    } else {
      resScale = 1.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      if (arena.dirLight) arena.dirLight.castShadow = true;
    }
    renderer.setSize(
      Math.max(320, Math.floor(window.innerWidth * resScale)),
      Math.max(200, Math.floor(window.innerHeight * resScale)),
      false
    );
    renderer.shadowMap.needsUpdate = true;
  }
  applyQuality(qualitySelect ? qualitySelect.value : 'low');
  if (qualitySelect) {
    qualitySelect.addEventListener('change', () => applyQuality(qualitySelect.value));
  }

  const raycaster = new THREE.Raycaster();

  let gameState = 'menu'; // 'menu' | 'playing' | 'paused' | 'shop' | 'gameover'
  let sensitivity = 1.0;

  const player = {
    pos: new THREE.Vector3(0, 0, 26),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    hp: 100,
    armor: 100,
    maxArmor: 100,
    plates: 2,
    stamina: 100,
    onGround: true,
    isSliding: false,
    slideTimer: 0,
    slideDir: new THREE.Vector3(),
    isDodging: false,
    dodgeTimer: 0,
    dodgeCd: 0,
    dodgeDir: new THREE.Vector3(),
    iFrames: 0,
    isThirdPerson: false,
    eyeHeight: 1.68,
    recoilPitch: 0,
    recoilYaw: 0,
    shake: 0,
    slowMoTimer: 0
  };

  const stats = {
    score: 0,
    credits: 0,
    kills: 0,
    cqcKills: 0,
    parries: 0,
    comboPoints: 0,
    comboDecayTimer: 0
  };

  const upgrades = {
    gun: { lvl: 0, cost: 800 },
    cqc: { lvl: 0, cost: 700 },
    armor: { lvl: 0, cost: 650 },
    handling: { lvl: 0, cost: 600 }
  };

  // Input State
  const keys = {};
  let mouseLeftDown = false;
  let mouseLeftJustPressed = false;
  let mouseRightDown = false;
  let wasPointerLocked = false;
  let lastMouseX = null;
  let lastMouseY = null;

  function tryRequestPointerLock() {
    try {
      renderer.domElement.focus();
      const res = renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_) {}
  }

  sensSlider.addEventListener('input', () => {
    sensitivity = parseFloat(sensSlider.value);
    sensVal.textContent = sensitivity.toFixed(1);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyQuality(qualitySelect ? qualitySelect.value : 'low');
  });

  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    mouseLeftDown = false;
    mouseRightDown = false;
    lastMouseX = null;
    lastMouseY = null;
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('pointerlockchange', () => {
    wasPointerLocked = document.pointerLockElement === renderer.domElement;
  });

  document.addEventListener('pointerlockerror', () => {
    wasPointerLocked = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (gameState !== 'playing') return;
    const scale = 0.0022 * sensitivity * (weapons.isADS ? 0.52 : 1.0);
    if (document.pointerLockElement === renderer.domElement) {
      player.yaw -= e.movementX * scale;
      player.pitch -= e.movementY * scale;
    } else {
      let dx = e.movementX;
      let dy = e.movementY;
      if (!dx && !dy && lastMouseX !== null) {
        dx = e.clientX - lastMouseX;
        dy = e.clientY - lastMouseY;
      }
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      dx = Math.max(-50, Math.min(50, dx || 0));
      dy = Math.max(-50, Math.min(50, dy || 0));
      player.yaw -= dx * scale * 1.15;
      player.pitch -= dy * scale * 1.15;
    }
    player.pitch = Math.max(-Math.PI / 2 + 0.06, Math.min(Math.PI / 2 - 0.06, player.pitch));
  });

  window.addEventListener('mousedown', (e) => {
    if (gameState !== 'playing') return;
    if (e.target && e.target.closest && (e.target.closest('#menu-overlay') || e.target.closest('#shop-overlay'))) return;
    if (document.pointerLockElement !== renderer.domElement) tryRequestPointerLock();
    if (e.button === 0) {
      mouseLeftDown = true;
      mouseLeftJustPressed = true;
    } else if (e.button === 2) {
      mouseRightDown = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseLeftDown = false;
    if (e.button === 2) mouseRightDown = false;
  });

  window.addEventListener('wheel', (e) => {
    if (gameState !== 'playing') return;
    const next = (weapons.currentIdx + (e.deltaY > 0 ? 1 : 4)) % 5;
    weapons.equip(next);
  });

  function getMoveInputDir() {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const dir = new THREE.Vector3();
    if (keys['KeyW'] || keys['w'] || keys['ArrowUp']) dir.add(forward);
    if (keys['KeyS'] || keys['s'] || keys['ArrowDown']) dir.sub(forward);
    if (keys['KeyD'] || keys['d']) dir.add(right);
    if (keys['KeyA'] || keys['a']) dir.sub(right);
    if (dir.lengthSq() > 0.01) dir.normalize();
    else dir.copy(right);
    return dir;
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    const key = (e.key || '').toLowerCase();

    if (code === 'KeyP' || (code === 'Escape' && document.pointerLockElement !== renderer.domElement)) {
      if (gameState === 'playing') { pauseGame(); return; }
      if (gameState === 'paused') { resumeOrStart(); return; }
    }

    const wasDown = !!(keys[code] || (key && keys[key]));
    keys[code] = true;
    if (key) keys[key] = true;

    if (gameState !== 'playing') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (wasDown) return;

    // 1-5 Weapons
    if (code === 'Digit1' || key === '1') weapons.equip(0);
    if (code === 'Digit2' || key === '2') weapons.equip(1);
    if (code === 'Digit3' || key === '3') weapons.equip(2);
    if (code === 'Digit4' || key === '4') weapons.equip(3);
    if (code === 'Digit5' || key === '5') weapons.equip(4);
    if (code === 'KeyR' || key === 'r') weapons.startReload();

    // 6-8 Killstreaks
    if ((code === 'Digit6' || key === '6') && tactical.activateUAV()) {
      hud.triggerCallout('UAV RECON ONLINE!');
    }
    if ((code === 'Digit7' || key === '7') && tactical.airstrikeReady) {
      const origin = camera.position.clone();
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      raycaster.set(origin, dir);
      raycaster.far = 70;
      const hits = raycaster.intersectObjects(arena.raycastMeshes, false);
      const targetPt = hits.length > 0 ? hits[0].point : origin.clone().addScaledVector(dir, 22);
      if (tactical.activateAirstrike(targetPt)) {
        hud.triggerCallout('AIRSTRIKE CALLED ON TARGET!');
      }
    }
    if ((code === 'Digit8' || key === '8') && tactical.activateExosuit()) {
      hud.triggerRageFlash();
      hud.triggerCallout('EXOSUIT OVERDRIVE ENGAGED!');
    }

    // Frag Grenade [G]
    if (code === 'KeyG' || key === 'g') {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      tactical.throwGrenade(camera.position, dir);
    }

    // Rage Shockwave [X]
    if ((code === 'KeyX' || key === 'x') && tactical.activateRage(player.pos, enemies, {
      onKillEnemy: (en, m, isCqc) => registerKill(en, m, isCqc),
      onDmgPopup: (pos, amt, crit, cqc) => hud.spawnDamagePopup(pos, camera, `-${amt}`, cqc ? 'cqc' : (crit ? 'crit' : ''))
    })) {
      player.armor = Math.min(player.maxArmor, player.armor + 25);
      player.slowMoTimer = 0.28;
      player.shake = 0.35;
      hud.triggerRageFlash();
      hud.triggerCallout('ADRENALINE RAGE SHOCKWAVE!');
    }

    // Toggle 1st / 3rd Person [TAB]
    if (code === 'Tab') {
      player.isThirdPerson = !player.isThirdPerson;
      hud.triggerCallout(player.isThirdPerson ? '3RD-PERSON ACTION CAM' : '1ST-PERSON TACTICAL CAM');
    }

    // Side-Step Dodge Dash [V / Alt]
    if ((code === 'KeyV' || code === 'AltLeft' || key === 'v') && player.dodgeCd <= 0 && !player.isDodging) {
      player.isDodging = true;
      player.dodgeTimer = 0.24;
      player.dodgeCd = 1.2;
      player.iFrames = 0.34;
      player.dodgeDir.copy(getMoveInputDir());
      audio.playDodge();
    }

    // Armor Plate Insert [T]
    if ((code === 'KeyT' || key === 't') && player.plates > 0 && player.armor < player.maxArmor) {
      player.plates--;
      player.armor = Math.min(player.maxArmor, player.armor + 50);
      audio.playPlateInsert();
      hud.triggerCallout('ARMOR PLATE INSERTED');
    }

    // Tactical Slide [C]
    if ((code === 'KeyC' || code === 'ControlLeft' || key === 'c') && player.onGround && !player.isSliding && player.stamina >= 22) {
      player.isSliding = true;
      player.slideTimer = 0.48;
      player.slideDir.copy(getMoveInputDir());
      if (tactical.exoTimer <= 0) player.stamina = Math.max(0, player.stamina - 22);
    }

    // CQC 3-Hit Combo / Finisher Execution [F]
    if (code === 'KeyF' || key === 'f') {
      combat.tryMeleeOrExecute(findExecuteTarget, executeEnemy, handleMeleeHit);
    }

    // Heavy Kick [E]
    if (code === 'KeyE' || key === 'e') {
      combat.tryHeavyKick(handleMeleeHit);
    }

    // Timed Tactical Parry [Q]
    if (code === 'KeyQ' || key === 'q') {
      combat.tryParry();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.key) keys[e.key.toLowerCase()] = false;
  });

  function addStylePoints(pts, label) {
    stats.comboPoints = Math.min(100, stats.comboPoints + pts);
    stats.comboDecayTimer = 4.2;
    const mult = getComboMultiplier() * getDifficultyScoreMult();
    const gained = Math.round(pts * 10 * mult);
    stats.score += gained;
    stats.credits += gained;
    if (label) hud.triggerCallout(label);
  }

  function getComboMultiplier() {
    if (stats.comboPoints >= 85) return 3.0;
    if (stats.comboPoints >= 65) return 2.5;
    if (stats.comboPoints >= 45) return 2.0;
    if (stats.comboPoints >= 25) return 1.5;
    if (stats.comboPoints >= 10) return 1.2;
    return 1.0;
  }

  function getStyleRank() {
    if (stats.comboPoints >= 85) return 'SS';
    if (stats.comboPoints >= 65) return 'S';
    if (stats.comboPoints >= 45) return 'A';
    if (stats.comboPoints >= 25) return 'B';
    if (stats.comboPoints >= 10) return 'C';
    return 'D';
  }

  function registerKill(enemy, method, isCqc = false) {
    stats.kills++;
    if (isCqc) stats.cqcKills++;
    const mult = getComboMultiplier() * getDifficultyScoreMult();
    const gained = Math.round(enemy.score * mult);
    stats.score += gained;
    stats.credits += gained;
    hud.pushKillFeed(`[${method}] ${enemy.name}`, isCqc);

    const unlocked = tactical.onKill(isCqc);
    if (unlocked.length > 0) {
      hud.triggerCallout(unlocked[0]);
    }
  }

  function findExecuteTarget() {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null;
    let bestDist = 3.5;
    for (const e of enemies.enemies) {
      if (!e.alive) continue;
      const canExec = e.staggerTimer > 0 || e.knockdownTimer > 0 || e.hp <= e.maxHp * 0.35;
      if (!canExec || (e.type === 'boss' && e.hp > e.maxHp * 0.18)) continue;
      const toE = e.root.position.clone().sub(player.pos);
      const dist = Math.hypot(toE.x, toE.z);
      if (dist < bestDist && Math.abs(toE.y) < 1.8) {
        toE.y = 0;
        toE.normalize();
        if (toE.dot(new THREE.Vector3(forward.x, 0, forward.z).normalize()) > 0.35) {
          best = e;
          bestDist = dist;
        }
      }
    }
    return best;
  }

  function executeEnemy(target) {
    const dir = target.root.position.clone().sub(player.pos).setY(0);
    if (dir.length() > 1.3) {
      dir.normalize();
      player.pos.addScaledVector(dir, 0.9);
      arena.resolveHorizontal(player.pos, 0.48, player.pos.y);
    }
    enemies.killEnemy(target);
    player.hp = Math.min(100, player.hp + 30);
    player.armor = Math.min(player.maxArmor, player.armor + 35);
    weapons.topUpCurrentMag(0.25);
    tactical.addRage(18);

    player.shake = 0.25;
    player.slowMoTimer = 0.22;
    hud.triggerExecuteFlash();
    hud.triggerHitmarker(true);
    addStylePoints(28, 'FINISHER EXECUTION! +30 HP / +35 ARMOR');
    registerKill(target, 'EXECUTION', true);
  }

  function handleMeleeHit(info) {
    const camPos = camera.position.clone();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const reach = info.isKick ? 3.5 : 3.0;
    const exoMult = tactical.exoTimer > 0 ? 1.8 : 1.0;

    let hitSomething = false;
    for (const e of enemies.enemies) {
      if (!e.alive) continue;
      const center = e.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      const toE = center.sub(camPos);
      if (toE.length() <= reach && toE.normalize().dot(forward) > 0.42) {
        hitSomething = true;
        const dmg = Math.round(info.damage * exoMult);
        const knockDir = new THREE.Vector3(forward.x, 0, forward.z).normalize();
        const killed = enemies.damageEnemy(e, dmg, knockDir, info.knockback, info.heavy, !!info.isKick);
        audio.playMeleeHit(info.heavy);
        hud.triggerHitmarker(info.heavy || killed);
        hud.spawnDamagePopup(e.root.position, camera, `-${dmg}`, 'cqc');
        tactical.addRage(info.heavy ? 12 : 7);
        player.shake = Math.max(player.shake, info.heavy ? 0.16 : 0.08);

        const label = info.isKick
          ? 'BREACHER KICK!'
          : (info.comboStep === 3 ? '3-HIT FINISHING KICK!' : `CQC COMBO x${info.comboStep}`);
        addStylePoints(info.heavy ? 16 : 9, label);
        if (killed) registerKill(e, info.isKick ? 'HEAVY KICK' : 'CQC COMBO', true);
      }
    }

    for (const b of arena.barrels) {
      if (!b.alive) continue;
      const toB = new THREE.Vector3(b.x, 0.8, b.z).sub(camPos);
      if (toB.length() <= reach && toB.normalize().dot(forward) > 0.5) {
        hitSomething = true;
        enemies.detonateBarrel(b, damagePlayerFromExplosion, (e, m) => registerKill(e, m, false), (s) => { player.shake = Math.max(player.shake, s); });
      }
    }

    if (hitSomething && info.heavy) player.slowMoTimer = 0.08;
  }

  function handleBulletHit(origin, dir, spec) {
    raycaster.set(origin, dir);
    raycaster.far = 115;
    const targets = enemies.getHitboxes().concat(arena.raycastMeshes);
    const hits = raycaster.intersectObjects(targets, false);

    if (hits.length === 0) return origin.clone().addScaledVector(dir, 80);

    const hit = hits[0];
    const obj = hit.object;

    if (obj.userData && obj.userData.enemy) {
      const enemy = obj.userData.enemy;
      const isHead = !!obj.userData.isHead;
      const exoMult = tactical.exoTimer > 0 ? 1.8 : 1.0;
      const dmg = Math.round(spec.damage * weapons.damageMult * exoMult * (isHead ? spec.headMult : 1.0));
      const killed = enemies.damageEnemy(enemy, dmg, dir, spec.id === 'shotgun' ? 5.0 : 1.5, false, false);

      audio.playHitmarker(isHead || killed);
      hud.triggerHitmarker(isHead || killed);
      hud.spawnDamagePopup(hit.point.clone().sub(new THREE.Vector3(0, 1.4, 0)), camera, isHead ? `HS -${dmg}` : `-${dmg}`, isHead ? 'crit' : '');

      if (isHead) addStylePoints(8, killed ? 'HEADSHOT KILL!' : 'HEADSHOT');
      else if (killed) addStylePoints(10);

      if (killed) registerKill(enemy, isHead ? `${spec.name} HS` : spec.name, false);
    } else if (obj.userData && obj.userData.barrel) {
      const barrel = obj.userData.barrel;
      barrel.hp -= spec.damage;
      enemies.spawnSparks(hit.point, 0xfacc15, 5);
      if (barrel.hp <= 0) {
        enemies.detonateBarrel(barrel, damagePlayerFromExplosion, (e, m) => registerKill(e, m, false), (s) => { player.shake = Math.max(player.shake, s); });
      }
    } else {
      enemies.spawnSparks(hit.point, 0x94a3b8, 3);
    }
    return hit.point;
  }

  function damagePlayer(amount, attackerPos) {
    if (gameState !== 'playing' || player.iFrames > 0) return;
    audio.playPlayerDamage();
    hud.triggerDamageFlash();
    hud.triggerDirectionalHit(player.pos, player.yaw, attackerPos);
    player.shake = Math.max(player.shake, 0.14);

    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, amount * 0.72);
      player.armor -= absorbed;
      amount -= absorbed;
    }
    player.hp -= amount;
    if (player.hp <= 0) {
      player.hp = 0;
      triggerGameOver();
    }
  }

  function damagePlayerFromExplosion(origin, radius) {
    const dist = player.pos.distanceTo(origin);
    if (dist < radius) {
      const dmg = Math.round(45 * (1 - dist / radius));
      if (dmg > 4) damagePlayer(dmg, origin);
    }
  }

  // Armory Shop Logic
  function openShop() {
    gameState = 'shop';
    mouseLeftDown = false;
    mouseRightDown = false;
    wasPointerLocked = false;
    if (document.pointerLockElement) document.exitPointerLock();
    refreshShopUI();
    shopOverlay.classList.remove('hidden');
  }

  function refreshShopUI() {
    document.getElementById('shop-credits').textContent = String(Math.floor(stats.credits));
    for (const k of ['gun', 'cqc', 'armor', 'handling']) {
      document.getElementById(`upg-${k}-lvl`).textContent = String(upgrades[k].lvl);
      document.getElementById(`upg-${k}-cost`).textContent = String(upgrades[k].cost);
    }
  }

  document.querySelectorAll('.shop-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-upgrade');
      const upg = upgrades[key];
      if (!upg || stats.credits < upg.cost) return;
      stats.credits -= upg.cost;
      upg.lvl++;
      upg.cost = Math.round(upg.cost * 1.45);
      audio.playPlateInsert();

      if (key === 'gun') weapons.damageMult += 0.2;
      if (key === 'cqc') combat.damageMult += 0.25;
      if (key === 'armor') {
        player.maxArmor += 35;
        player.armor = player.maxArmor;
        player.plates = Math.min(5, player.plates + 1);
      }
      if (key === 'handling') {
        weapons.reloadMult = Math.max(0.45, weapons.reloadMult * 0.82);
        tactical.fragCount += 2;
      }
      refreshShopUI();
    });
  });

  shopNextBtn.addEventListener('click', () => {
    shopOverlay.classList.add('hidden');
    gameState = 'playing';
    enemies.startNextWave((t, sub) => hud.showWaveBanner(t, sub));
    tryRequestPointerLock();
  });

  const RECORDS_KEY = 'iron_protocol_records_v1';
  let records = { bestWave: 0, bestScore: 0, totalKills: 0 };
  let savedKillsThisMatch = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(RECORDS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      records.bestWave = Number(saved.bestWave) || 0;
      records.bestScore = Number(saved.bestScore) || 0;
      records.totalKills = Number(saved.totalKills) || 0;
    }
  } catch (_) {}

  function syncRecordsUI() {
    if (recWaveEl) recWaveEl.textContent = String(records.bestWave);
    if (recScoreEl) recScoreEl.textContent = String(Math.floor(records.bestScore));
    if (recKillsEl) recKillsEl.textContent = String(records.totalKills);
  }

  function saveMatchToRecords() {
    if (gameState === 'menu') return false;
    const finalScore = Math.floor(stats.score);
    const isNewRecord = finalScore > records.bestScore && finalScore > 0;
    records.bestWave = Math.max(records.bestWave, enemies.wave || 0);
    records.bestScore = Math.max(records.bestScore, finalScore);
    const deltaKills = Math.max(0, stats.kills - savedKillsThisMatch);
    records.totalKills += deltaKills;
    savedKillsThisMatch = stats.kills;
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    } catch (_) {}
    syncRecordsUI();
    return isNewRecord;
  }
  syncRecordsUI();

  if (resetRecordsBtn) {
    resetRecordsBtn.addEventListener('click', () => {
      records = { bestWave: 0, bestScore: 0, totalKills: 0 };
      savedKillsThisMatch = stats.kills;
      try { localStorage.removeItem(RECORDS_KEY); } catch (_) {}
      syncRecordsUI();
    });
  }

  window.addEventListener('beforeunload', () => {
    saveMatchToRecords();
  });

  const DIFF_INFO = {
    recruit: 'RECRUIT: 75% Enemy HP • 70% Damage • 3 Armor Plates • 3 Frags • 0.85x Score',
    veteran: 'VETERAN: 100% Enemy HP • 100% Damage • 2 Armor Plates • 2 Frags • 1.0x Score',
    nightmare: 'NIGHTMARE: 135% Enemy HP • 145% Damage • +2 Hostiles/Wave • 1 Plate • 1.5x Score'
  };

  function updateDifficultyPreview() {
    const diff = difficultySelect ? difficultySelect.value : 'veteran';
    if (diffDescEl) {
      diffDescEl.textContent = DIFF_INFO[diff] || DIFF_INFO.veteran;
      diffDescEl.style.color = diff === 'nightmare' ? '#ef4444' : (diff === 'recruit' ? '#4ade80' : '#38bdf8');
    }
  }
  if (difficultySelect) {
    difficultySelect.addEventListener('change', updateDifficultyPreview);
    updateDifficultyPreview();
  }

  function getDifficultyScoreMult() {
    const diff = difficultySelect ? difficultySelect.value : 'veteran';
    if (diff === 'recruit') return 0.85;
    if (diff === 'nightmare') return 1.5;
    return 1.0;
  }

  const mapCards = Array.from(document.querySelectorAll('.map-card'));
  let selectedMapId = 'killhouse';

  function setMapCardsDisabled(disabled) {
    mapCards.forEach((c) => { c.disabled = disabled; });
  }

  mapCards.forEach((card) => {
    card.addEventListener('click', () => {
      if (card.disabled) return;
      selectedMapId = card.getAttribute('data-map') || 'killhouse';
      mapCards.forEach((c) => c.classList.toggle('active', c === card));
      arena.loadMap(selectedMapId);
      menuRendered = false;
    });
  });

  function startNewGame() {
    const diff = difficultySelect ? difficultySelect.value : 'veteran';
    enemies.setDifficulty(diff);
    arena.loadMap(selectedMapId);
    player.pos.copy(arena.playerSpawn);
    player.vel.set(0, 0, 0);
    player.yaw = 0;
    player.pitch = 0;
    player.hp = 100;
    player.maxArmor = 100;
    player.armor = 100;
    player.plates = diff === 'recruit' ? 3 : (diff === 'nightmare' ? 1 : 2);
    player.stamina = 100;
    player.isSliding = false;
    player.isDodging = false;
    player.dodgeCd = 0;
    player.iFrames = 0;
    player.recoilPitch = 0;
    player.recoilYaw = 0;
    player.shake = 0;
    player.slowMoTimer = 0;

    stats.score = 0;
    stats.credits = 0;
    stats.kills = 0;
    stats.cqcKills = 0;
    stats.parries = 0;
    stats.comboPoints = 0;
    savedKillsThisMatch = 0;

    upgrades.gun = { lvl: 0, cost: 800 };
    upgrades.cqc = { lvl: 0, cost: 700 };
    upgrades.armor = { lvl: 0, cost: 650 };
    upgrades.handling = { lvl: 0, cost: 600 };

    weapons.damageMult = 1.0;
    weapons.reloadMult = 1.0;
    combat.damageMult = 1.0;
    tactical.reset();
    if (diff === 'recruit') tactical.fragCount = 3;

    weapons.state.forEach((s, i) => {
      s.mag = weapons.specs[i].magSize;
      s.reserve = weapons.specs[i].reserveMax;
    });
    weapons.equip(0);
    enemies.reset();
    enemies.startNextWave((t, sub) => hud.showWaveBanner(t, sub));
  }

  function resumeOrStart() {
    audio.init();
    if (gameState === 'menu' || gameState === 'gameover') {
      startNewGame();
    }
    gameState = 'playing';
    lastMouseX = null;
    lastMouseY = null;
    if (restartBtn) restartBtn.classList.add('hidden');
    if (quitBtn) quitBtn.classList.add('hidden');
    menuOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    hud.show();
    tryRequestPointerLock();
  }

  function pauseGame() {
    gameState = 'paused';
    mouseLeftDown = false;
    mouseRightDown = false;
    if (document.pointerLockElement) document.exitPointerLock();
    menuTitle.textContent = 'OPERATION PAUSED';
    menuSub.textContent = 'Resume combat, restart the match, or return to the main menu.';
    gameoverStats.classList.add('hidden');
    playBtn.textContent = 'RESUME COMBAT';
    if (restartBtn) restartBtn.classList.remove('hidden');
    if (quitBtn) quitBtn.classList.remove('hidden');
    if (difficultySelect) difficultySelect.disabled = true;
    setMapCardsDisabled(true);
    menuOverlay.classList.remove('hidden');
  }

  function quitToMenu() {
    saveMatchToRecords();
    gameState = 'menu';
    mouseLeftDown = false;
    mouseRightDown = false;
    wasPointerLocked = false;
    if (document.pointerLockElement) document.exitPointerLock();
    enemies.reset();
    tactical.reset();
    hud.hide();
    shopOverlay.classList.add('hidden');
    gameoverStats.classList.add('hidden');
    menuTitle.textContent = 'IRON PROTOCOL';
    menuSub.textContent = 'Modern Call of Duty gunplay fused with 3D martial arts combos, parries, boss battles, killstreaks & upgrades.';
    playBtn.textContent = 'DEPLOY INTO ARENA';
    if (restartBtn) restartBtn.classList.add('hidden');
    if (quitBtn) quitBtn.classList.add('hidden');
    if (difficultySelect) difficultySelect.disabled = false;
    setMapCardsDisabled(false);
    menuRendered = false;
    menuOverlay.classList.remove('hidden');
  }

  function triggerGameOver() {
    const isNewRecord = saveMatchToRecords();
    gameState = 'gameover';
    wasPointerLocked = false;
    if (document.pointerLockElement) document.exitPointerLock();
    hud.hide();
    shopOverlay.classList.add('hidden');
    menuTitle.textContent = isNewRecord ? 'NEW HIGH SCORE!' : 'OPERATOR DOWN';
    menuSub.textContent = 'Your squad fell in the arena. Analyze your combat telemetry and redeploy.';
    document.getElementById('final-wave').textContent = String(enemies.wave);
    document.getElementById('final-score').textContent = String(Math.floor(stats.score));
    document.getElementById('final-kills').textContent = `${stats.kills} / ${stats.cqcKills}`;
    document.getElementById('final-parries').textContent = String(stats.parries);
    gameoverStats.classList.remove('hidden');
    playBtn.textContent = 'REDEPLOY';
    if (restartBtn) restartBtn.classList.add('hidden');
    if (quitBtn) quitBtn.classList.remove('hidden');
    if (difficultySelect) difficultySelect.disabled = false;
    setMapCardsDisabled(false);
    menuOverlay.classList.remove('hidden');
  }

  playBtn.addEventListener('click', resumeOrStart);
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      saveMatchToRecords();
      gameState = 'menu';
      if (restartBtn) restartBtn.classList.add('hidden');
      if (quitBtn) quitBtn.classList.add('hidden');
      if (difficultySelect) difficultySelect.disabled = false;
      setMapCardsDisabled(false);
      resumeOrStart();
    });
  }
  if (quitBtn) {
    quitBtn.addEventListener('click', quitToMenu);
  }

  // Main Animation Loop
  let lastTime = performance.now();
  let menuRendered = false;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    fpsAccum += rawDt;
    fpsFrames++;
    if (fpsAccum >= 0.5) {
      currentFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
    }

    if (gameState !== 'playing') {
      if (!menuRendered && gameState === 'menu') {
        if (arena.currentMapId === 'bunker') {
          camera.position.set(0, 4.2, 21);
          camera.lookAt(0, 1.8, 0);
        } else {
          camera.position.set(0, 12, 28);
          camera.lookAt(0, 2, 0);
        }
        renderer.render(scene, camera);
        menuRendered = true;
      }
      return;
    }
    menuRendered = false;

    let dt = rawDt;
    if (player.slowMoTimer > 0) {
      player.slowMoTimer -= rawDt;
      dt = rawDt * 0.35;
    }

    if (stats.comboDecayTimer > 0) {
      stats.comboDecayTimer -= rawDt;
    } else if (stats.comboPoints > 0) {
      stats.comboPoints = Math.max(0, stats.comboPoints - rawDt * 9);
    }

    if (player.dodgeCd > 0) player.dodgeCd = Math.max(0, player.dodgeCd - rawDt);
    if (player.iFrames > 0) player.iFrames = Math.max(0, player.iFrames - rawDt);

    const turnSpeed = 2.2;
    if (keys['ArrowLeft']) player.yaw += turnSpeed * rawDt;
    if (keys['ArrowRight']) player.yaw -= turnSpeed * rawDt;

    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const inputDir = new THREE.Vector3();
    if (keys['KeyW'] || keys['w'] || keys['ArrowUp']) inputDir.add(forward);
    if (keys['KeyS'] || keys['s'] || keys['ArrowDown']) inputDir.sub(forward);
    if (keys['KeyD'] || keys['d']) inputDir.add(right);
    if (keys['KeyA'] || keys['a']) inputDir.sub(right);
    if (inputDir.lengthSq() > 0) inputDir.normalize();

    const exoActive = tactical.exoTimer > 0;
    const wantsSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && (keys['KeyW'] || keys['w'] || keys['ArrowUp']) && !mouseRightDown && !player.isSliding && (exoActive || player.stamina > 2);
    let moveSpeed = exoActive ? 10.2 : 7.4;

    if (player.isDodging) {
      player.dodgeTimer -= dt;
      moveSpeed = 19.5;
      player.pos.addScaledVector(player.dodgeDir, moveSpeed * dt);
      if (player.dodgeTimer <= 0) player.isDodging = false;
    } else if (player.isSliding) {
      player.slideTimer -= dt;
      moveSpeed = 14.5;
      player.pos.addScaledVector(player.slideDir, moveSpeed * dt);
      if (player.slideTimer <= 0) player.isSliding = false;
    } else {
      if (wantsSprint) {
        moveSpeed = exoActive ? 14.5 : 11.2;
        if (!exoActive) player.stamina = Math.max(0, player.stamina - rawDt * 22);
      } else {
        player.stamina = Math.min(100, player.stamina + rawDt * 20);
      }
      if (mouseRightDown) moveSpeed *= 0.68;
      player.pos.addScaledVector(inputDir, moveSpeed * dt);
    }

    if ((keys['Space'] || keys[' ']) && player.onGround) {
      player.vel.y = 8.4;
      player.onGround = false;
    }
    player.vel.y -= 22.0 * dt;
    player.pos.y += player.vel.y * dt;

    arena.resolveHorizontal(player.pos, 0.48, player.pos.y);
    const supportY = arena.getSupportHeight(player.pos.x, player.pos.z, player.pos.y);
    if (player.pos.y <= supportY) {
      player.pos.y = supportY;
      player.vel.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    for (const c of arena.supplyCrates) {
      if (c.cooldown <= 0 && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 1.8) {
        c.cooldown = 18;
        weapons.refillAmmo(0.5);
        player.plates = Math.min(5, player.plates + 1);
        tactical.fragCount = Math.min(5, tactical.fragCount + 1);
        audio.playPlateInsert();
        hud.triggerCallout('RESUPPLY: +AMMO, +1 PLATE, +1 FRAG');
      }
    }

    // Camera Placement (1st-Person vs 3rd-Person Over-The-Shoulder)
    const targetEye = player.isSliding ? 0.95 : 1.68;
    player.eyeHeight = THREE.MathUtils.lerp(player.eyeHeight, targetEye, Math.min(1, rawDt * 14));
    player.shake = Math.max(0, player.shake - rawDt * 1.1);
    const shakeX = (Math.random() - 0.5) * player.shake * 0.16;
    const shakeY = (Math.random() - 0.5) * player.shake * 0.16;

    const headPos = new THREE.Vector3(player.pos.x + shakeX, player.pos.y + player.eyeHeight + shakeY, player.pos.z);

    if (player.isThirdPerson && !weapons.isADS) {
      playerAvatar.visible = true;
      playerAvatar.position.copy(player.pos);
      playerAvatar.rotation.y = player.yaw;

      const camBack = new THREE.Vector3(0, 0.55, 3.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
      const camRight = new THREE.Vector3(0.65, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
      const desiredCam = headPos.clone().add(camBack).add(camRight);
      const toCam = desiredCam.clone().sub(headPos);
      raycaster.set(headPos, toCam.clone().normalize());
      raycaster.far = toCam.length();
      const wallHit = raycaster.intersectObjects(arena.raycastMeshes, false);
      if (wallHit.length > 0) {
        camera.position.copy(headPos).addScaledVector(toCam.normalize(), Math.max(0.5, wallHit[0].distance - 0.25));
      } else {
        camera.position.copy(desiredCam);
      }
    } else {
      playerAvatar.visible = false;
      camera.position.copy(headPos);
    }

    player.recoilPitch = Math.max(0, player.recoilPitch - rawDt * 0.24);
    player.recoilYaw = THREE.MathUtils.lerp(player.recoilYaw, 0, Math.min(1, rawDt * 12));

    camera.rotation.y = player.yaw + player.recoilYaw;
    camera.rotation.x = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, player.pitch + player.recoilPitch));
    camera.rotation.z = player.isSliding ? 0.07 : (player.isDodging ? 0.11 : 0);

    // Weapons & CQC
    weapons.isADS = mouseRightDown && !combat.isBusy && !weapons.isReloading && !wantsSprint;
    const recoil = weapons.tryFire(mouseLeftDown, mouseLeftJustPressed, inputDir.length() * moveSpeed, combat.isBusy, handleBulletHit);
    mouseLeftJustPressed = false;
    if (recoil) {
      player.recoilPitch = Math.min(0.14, player.recoilPitch + recoil.pitchKick * 0.85);
      player.recoilYaw = Math.max(-0.06, Math.min(0.06, player.recoilYaw + recoil.yawKick * 0.65));
    }

    const isMoving = inputDir.lengthSq() > 0.01 && player.onGround;
    weapons.update(dt, isMoving, moveSpeed / 11.2, combat.isBusy || (player.isThirdPerson && !weapons.isADS));
    combat.update(dt);
    arena.update(dt, now * 0.001);

    // Tactical Abilities (Grenades, Missiles, Rage Shockwaves)
    tactical.update(dt, enemies, {
      onKillEnemy: (e, m, isCqc) => registerKill(e, m, isCqc),
      onExplosionPlayer: damagePlayerFromExplosion,
      onShake: (s) => { player.shake = Math.max(player.shake, s); },
      onDmgPopup: (pos, amt, crit, cqc) => hud.spawnDamagePopup(pos, camera, `-${amt}`, cqc ? 'cqc' : (crit ? 'crit' : ''))
    });

    // Enemies AI
    const aiInfo = enemies.update(dt, player.pos, headPos, combat, {
      uavActive: tactical.uavTimer > 0,
      onWaveBanner: (title, sub) => hud.showWaveBanner(title, sub),
      onWaveClear: (w) => {
        saveMatchToRecords();
        player.hp = Math.min(100, player.hp + 25);
        player.plates = Math.min(5, player.plates + 1);
        tactical.fragCount = Math.min(5, tactical.fragCount + 1);
        weapons.refillAmmo(0.35);
        hud.showWaveBanner(`WAVE ${String(w).padStart(2, '0')} CLEARED`, 'OPENING TACTICAL ARMORY SHOP...');
        setTimeout(() => {
          if (gameState === 'playing') openShop();
        }, 1200);
      },
      onPlayerHit: (dmg, origin) => damagePlayer(dmg, origin),
      onExplosionPlayer: damagePlayerFromExplosion,
      onKillEnemy: (e, method) => registerKill(e, method, false),
      onShake: (s) => { player.shake = Math.max(player.shake, s); },
      onParrySuccess: (enemy) => {
        stats.parries++;
        player.slowMoTimer = 0.25;
        tactical.addRage(20);
        hud.triggerParryFlash();
        addStylePoints(24, enemy ? 'PERFECT PARRY! [F] TO EXECUTE' : 'BULLET DEFLECT!');
      },
      onWallSlam: (enemy, killed) => {
        addStylePoints(18, 'WALL SLAM!');
        hud.spawnDamagePopup(enemy.root.position, camera, 'WALL SLAM -45', 'cqc');
        if (killed) registerKill(enemy, 'WALL SLAM', true);
      }
    });

    const spec = weapons.currentSpec;
    const wst = weapons.currentState;
    const remaining = enemies.enemies.filter((e) => e.alive).length + enemies.pendingSpawns.length;

    hud.update(rawDt, {
      difficultyLabel: (difficultySelect ? difficultySelect.value : 'veteran').toUpperCase(),
      fps: currentFps,
      wave: Math.max(1, enemies.wave),
      enemiesRemaining: remaining,
      score: stats.score,
      comboMult: getComboMultiplier(),
      comboMeter: stats.comboPoints / 100,
      styleRank: getStyleRank(),
      rageMeter: tactical.rageMeter,
      activeBoss: aiInfo.activeBoss,
      playerPos: player.pos,
      playerYaw: player.yaw,
      enemiesList: enemies.enemies,
      arena,
      uavActive: tactical.uavTimer > 0,
      uavReady: tactical.uavReady,
      airstrikeReady: tactical.airstrikeReady,
      airstrikeActive: tactical.missiles.length > 0,
      exoReady: tactical.exoReady,
      exoActive,
      fragCount: tactical.fragCount,
      isADS: weapons.isADS,
      weaponId: spec.id,
      moveSpeed: isMoving ? moveSpeed : 0,
      canExecute: !!findExecuteTarget(),
      incomingMeleeThreat: aiInfo.incomingMeleeThreat,
      isReloading: weapons.isReloading,
      hp: player.hp,
      armor: player.armor,
      maxArmor: player.maxArmor,
      stamina: player.stamina,
      plates: player.plates,
      weaponName: spec.name,
      weaponIdx: weapons.currentIdx,
      mag: wst.mag,
      reserve: wst.reserve,
      cqcAction: combat.action,
      isSliding: player.isSliding,
      isDodging: player.isDodging,
      dodgeCd: player.dodgeCd,
      isThirdPerson: player.isThirdPerson,
      kickCd: combat.kickCooldown,
      parryCd: combat.parryCooldown
    });

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
