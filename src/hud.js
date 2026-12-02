// Tactical HUD, Minimap Radar, Boss Bar, Floating Damage Popups & Directional Hit Arcs
window.Game = window.Game || {};

window.Game.HUD = class TacticalHUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      diffBadge: document.getElementById('diff-badge'),
      fps: document.getElementById('fps-display'),
      wave: document.getElementById('wave-display'),
      enemies: document.getElementById('enemies-display'),
      waveBanner: document.getElementById('wave-banner'),
      waveBannerTitle: document.getElementById('wave-banner-title'),
      waveBannerSub: document.getElementById('wave-banner-sub'),
      bossHud: document.getElementById('boss-hud'),
      bossName: document.getElementById('boss-name'),
      bossShieldFill: document.getElementById('boss-shield-fill'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      styleRank: document.getElementById('style-rank'),
      comboMult: document.getElementById('combo-mult'),
      score: document.getElementById('score-display'),
      comboBar: document.getElementById('combo-bar-fill'),
      ragePct: document.getElementById('rage-pct'),
      rageBar: document.getElementById('rage-bar-fill'),
      killFeed: document.getElementById('kill-feed'),
      crosshair: document.getElementById('crosshair-root'),
      hitmarker: document.getElementById('hitmarker'),
      comboCallouts: document.getElementById('combo-callouts'),
      executePrompt: document.getElementById('execute-prompt'),
      parryPrompt: document.getElementById('parry-prompt'),
      reloadPrompt: document.getElementById('reload-prompt'),
      airstrikePrompt: document.getElementById('airstrike-prompt'),
      armorFill: document.getElementById('armor-fill'),
      armorText: document.getElementById('armor-text'),
      healthFill: document.getElementById('health-fill'),
      healthText: document.getElementById('health-text'),
      staminaFill: document.getElementById('stamina-fill'),
      platesText: document.getElementById('plates-text'),
      weaponName: document.getElementById('weapon-name'),
      ammoMag: document.getElementById('ammo-mag'),
      ammoReserve: document.getElementById('ammo-reserve'),
      slots: Array.from(document.querySelectorAll('.weapon-slots .slot')),
      abMelee: document.getElementById('ab-melee'),
      abKick: document.getElementById('ab-kick'),
      abParry: document.getElementById('ab-parry'),
      abDodge: document.getElementById('ab-dodge'),
      abSlide: document.getElementById('ab-slide'),
      camLabel: document.getElementById('cam-mode-label'),
      cdKick: document.getElementById('cd-kick'),
      cdParry: document.getElementById('cd-parry'),
      cdDodge: document.getElementById('cd-dodge'),
      ksUav: document.getElementById('ks-uav'),
      ksAir: document.getElementById('ks-air'),
      ksExo: document.getElementById('ks-exo'),
      ksUavSt: document.getElementById('ks-uav-st'),
      ksAirSt: document.getElementById('ks-air-st'),
      ksExoSt: document.getElementById('ks-exo-st'),
      fragCount: document.getElementById('frag-count'),
      uavTag: document.getElementById('uav-tag'),
      minimap: document.getElementById('minimap'),
      dmgPopups: document.getElementById('damage-popups'),
      dirFront: document.getElementById('dir-front'),
      dirRight: document.getElementById('dir-right'),
      dirBack: document.getElementById('dir-back'),
      dirLeft: document.getElementById('dir-left'),
      damageVig: document.getElementById('damage-vignette'),
      parryFlash: document.getElementById('parry-flash'),
      execVig: document.getElementById('execute-vignette'),
      rageVig: document.getElementById('rage-vignette'),
      adsVig: document.getElementById('ads-vignette'),
      sniperScope: document.getElementById('sniper-scope')
    };

    this.radarCtx = this.el.minimap ? this.el.minimap.getContext('2d') : null;
    this.hitmarkerTimer = 0;
    this.calloutTimer = 0;
    this.bannerTimer = 0;
    this.damageFlash = 0;
    this.parryFlashTimer = 0;
    this.execFlashTimer = 0;
    this.rageFlashTimer = 0;
    this.dirTimers = { front: 0, right: 0, back: 0, left: 0 };
    this.popups = [];
  }

  show() { this.el.hud.classList.remove('hidden'); }
  hide() {
    this.el.hud.classList.add('hidden');
    this.clearPopups();
  }

  clearPopups() {
    for (const p of this.popups) {
      if (p.el && p.el.parentNode) p.el.remove();
    }
    this.popups = [];
    if (this.el.dmgPopups) this.el.dmgPopups.innerHTML = '';
    for (const k of ['front', 'right', 'back', 'left']) this.dirTimers[k] = 0;
    this.damageFlash = 0;
  }

  showWaveBanner(title, sub) {
    this.el.waveBannerTitle.textContent = title;
    this.el.waveBannerSub.textContent = sub;
    this.el.waveBanner.classList.remove('hidden');
    this.bannerTimer = 2.6;
  }

  triggerHitmarker(isCrit = false) {
    this.el.hitmarker.classList.remove('hidden');
    this.el.hitmarker.classList.toggle('crit', isCrit);
    this.hitmarkerTimer = 0.13;
  }

  triggerCallout(text) {
    this.el.comboCallouts.textContent = text;
    this.calloutTimer = 1.4;
  }

  triggerDamageFlash() { this.damageFlash = 0.55; }
  triggerParryFlash() { this.parryFlashTimer = 0.4; }
  triggerExecuteFlash() { this.execFlashTimer = 0.45; }
  triggerRageFlash() { this.rageFlashTimer = 0.65; }

  triggerDirectionalHit(playerPos, playerYaw, attackerPos) {
    if (!attackerPos) return;
    const dx = attackerPos.x - playerPos.x;
    const dz = attackerPos.z - playerPos.z;
    const worldAngle = Math.atan2(dx, dz);
    const forwardAngle = Math.atan2(-Math.sin(playerYaw), -Math.cos(playerYaw));
    let rel = worldAngle - forwardAngle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;

    if (Math.abs(rel) < Math.PI / 4) this.dirTimers.front = 0.65;
    else if (rel >= Math.PI / 4 && rel < 3 * Math.PI / 4) this.dirTimers.left = 0.65;
    else if (rel <= -Math.PI / 4 && rel > -3 * Math.PI / 4) this.dirTimers.right = 0.65;
    else this.dirTimers.back = 0.65;
  }

  spawnDamagePopup(worldPos, camera, text, kind = '') {
    if (!this.el.dmgPopups || this.popups.length > 14) return;
    const proj = worldPos.clone().add(new THREE.Vector3(0, 1.85, 0)).project(camera);
    if (proj.z > 1) return;
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;

    const div = document.createElement('div');
    div.className = `dmg-pop${kind ? ' ' + kind : ''}`;
    div.textContent = text;
    div.style.left = `${sx}px`;
    div.style.top = `${sy}px`;
    this.el.dmgPopups.appendChild(div);
    this.popups.push({ el: div, x: sx, y: sy, life: 0.65 });
  }

  pushKillFeed(text, isCqc = false) {
    const item = document.createElement('div');
    item.className = `kill-item${isCqc ? ' cqc' : ''}`;
    item.textContent = text;
    this.el.killFeed.prepend(item);
    while (this.el.killFeed.children.length > 5) {
      this.el.killFeed.lastChild.remove();
    }
    setTimeout(() => { if (item.parentNode) item.remove(); }, 4000);
  }

  _drawRadar(playerPos, playerYaw, enemies, arena, uavActive) {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const size = 132;
    const half = size / 2;
    const range = 30;
    const scale = (half - 6) / range;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = uavActive ? 'rgba(6, 30, 52, 0.92)' : 'rgba(8, 14, 24, 0.88)';
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.fill();

    // Radar rings
    ctx.strokeStyle = uavActive ? 'rgba(56, 189, 248, 0.35)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    const cosY = Math.cos(playerYaw);
    const sinY = Math.sin(playerYaw);
    const toRadar = (wx, wz) => {
      const dx = wx - playerPos.x;
      const dz = wz - playerPos.z;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      return [half + rx * scale, half + rz * scale];
    };

    // Supply crates (teal squares)
    ctx.fillStyle = '#2dd4bf';
    for (const c of arena.supplyCrates) {
      if (c.cooldown > 0) continue;
      const [px, py] = toRadar(c.x, c.z);
      if (Math.hypot(px - half, py - half) < half - 4) {
        ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
      }
    }

    // Explosive barrels (small orange dots)
    ctx.fillStyle = '#f97316';
    for (const b of arena.barrels) {
      if (!b.alive) continue;
      const [px, py] = toRadar(b.x, b.z);
      if (Math.hypot(px - half, py - half) < half - 4) {
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    }

    // Enemies
    for (const e of enemies) {
      if (!e.alive) continue;
      const [px, py] = toRadar(e.root.position.x, e.root.position.z);
      const distR = Math.hypot(px - half, py - half);
      const clamp = distR > half - 6 ? (half - 6) / distR : 1;
      const cx = half + (px - half) * clamp;
      const cy = half + (py - half) * clamp;

      ctx.fillStyle = e.type === 'boss' ? '#e879f9' : (uavActive ? '#fde047' : '#ef4444');
      ctx.beginPath();
      ctx.arc(cx, cy, e.type === 'boss' ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player cone in center
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(half, half - 5);
    ctx.lineTo(half - 4, half + 4);
    ctx.lineTo(half + 4, half + 4);
    ctx.closePath();
    ctx.fill();
  }

  update(dt, state) {
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.el.hitmarker.classList.add('hidden');
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.el.comboCallouts.textContent = '';
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.el.waveBanner.classList.add('hidden');
    }

    // Floating Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 42 * dt;
      p.el.style.top = `${p.y}px`;
      p.el.style.opacity = String(Math.max(0, p.life / 0.65));
      if (p.life <= 0) {
        p.el.remove();
        this.popups.splice(i, 1);
      }
    }

    // Directional Hit Arcs
    for (const k of ['front', 'right', 'back', 'left']) {
      this.dirTimers[k] = Math.max(0, this.dirTimers[k] - dt);
    }
    this.el.dirFront.style.opacity = String(this.dirTimers.front);
    this.el.dirRight.style.opacity = String(this.dirTimers.right);
    this.el.dirBack.style.opacity = String(this.dirTimers.back);
    this.el.dirLeft.style.opacity = String(this.dirTimers.left);

    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4);
    this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt * 2.2);
    this.execFlashTimer = Math.max(0, this.execFlashTimer - dt * 2.0);
    this.rageFlashTimer = Math.max(0, this.rageFlashTimer - dt * 1.6);

    this.el.damageVig.style.opacity = String(this.damageFlash);
    this.el.parryFlash.style.opacity = String(this.parryFlashTimer);
    this.el.execVig.style.opacity = String(this.execFlashTimer);
    this.el.rageVig.style.opacity = String(Math.max(this.rageFlashTimer, state.exoActive ? 0.35 : 0));

    const showScope = state.isADS && state.weaponId === 'sniper';
    this.el.sniperScope.classList.toggle('hidden', !showScope);
    this.el.adsVig.style.opacity = state.isADS && !showScope ? '0.8' : '0';
    this.el.crosshair.classList.toggle('hidden', showScope);

    // Top HUD
    if (this.el.diffBadge && state.difficultyLabel) {
      this.el.diffBadge.textContent = state.difficultyLabel;
    }
    if (this.el.fps) this.el.fps.textContent = `${state.fps} FPS`;
    this.el.wave.textContent = String(state.wave).padStart(2, '0');
    this.el.enemies.textContent = `HOSTILES: ${state.enemiesRemaining}`;
    this.el.score.textContent = String(Math.floor(state.score)).padStart(6, '0');
    this.el.comboMult.textContent = `x${state.comboMult.toFixed(1)}`;
    this.el.comboBar.style.width = `${Math.min(100, state.comboMeter * 100)}%`;
    this.el.ragePct.textContent = `${Math.floor(state.rageMeter)}%`;
    this.el.rageBar.style.width = `${Math.min(100, state.rageMeter)}%`;

    const rank = state.styleRank;
    this.el.styleRank.textContent = rank;
    this.el.styleRank.classList.toggle('rank-s', rank === 'S' || rank === 'SS');

    // Boss HUD
    if (state.activeBoss) {
      this.el.bossHud.classList.remove('hidden');
      this.el.bossName.textContent = `${state.activeBoss.name} // BOSS`;
      const sPct = state.activeBoss.maxShield > 0 ? (state.activeBoss.shield / state.activeBoss.maxShield) * 100 : 0;
      const hPct = (state.activeBoss.hp / state.activeBoss.maxHp) * 100;
      this.el.bossShieldFill.style.width = `${Math.max(0, sPct)}%`;
      this.el.bossHpFill.style.width = `${Math.max(0, hPct)}%`;
    } else {
      this.el.bossHud.classList.add('hidden');
    }

    // Radar
    this.el.uavTag.classList.toggle('hidden', !state.uavActive);
    this._drawRadar(state.playerPos, state.playerYaw, state.enemiesList, state.arena, state.uavActive);

    // Crosshair & Prompts
    const spreadPx = state.isADS ? 4 : Math.round(9 + state.moveSpeed * 1.1);
    this.el.crosshair.style.setProperty('--spread', `${spreadPx}px`);
    this.el.executePrompt.classList.toggle('hidden', !state.canExecute);
    this.el.parryPrompt.classList.toggle('hidden', !state.incomingMeleeThreat);
    this.el.reloadPrompt.classList.toggle('hidden', !state.isReloading);
    this.el.airstrikePrompt.classList.toggle('hidden', !state.airstrikeActive);

    // Vitals & Killstreaks
    this.el.healthFill.style.width = `${Math.max(0, state.hp)}%`;
    this.el.healthText.textContent = String(Math.ceil(state.hp));
    this.el.armorFill.style.width = `${Math.min(100, Math.max(0, (state.armor / state.maxArmor) * 100))}%`;
    this.el.armorText.textContent = String(Math.ceil(state.armor));
    this.el.staminaFill.style.width = `${Math.max(0, state.stamina)}%`;
    this.el.platesText.textContent = `PLATES: ${state.plates} [T]`;

    this.el.ksUav.classList.toggle('ready', state.uavReady);
    this.el.ksUav.classList.toggle('active', state.uavActive);
    this.el.ksUavSt.textContent = state.uavActive ? 'ON' : (state.uavReady ? 'RDY' : '3K');

    this.el.ksAir.classList.toggle('ready', state.airstrikeReady);
    this.el.ksAirSt.textContent = state.airstrikeReady ? 'RDY' : '5K';

    this.el.ksExo.classList.toggle('ready', state.exoReady);
    this.el.ksExo.classList.toggle('active', state.exoActive);
    this.el.ksExoSt.textContent = state.exoActive ? 'ON' : (state.exoReady ? 'RDY' : '7K');

    this.el.fragCount.textContent = String(state.fragCount);

    // Weapons & CQC
    this.el.weaponName.textContent = state.weaponName;
    this.el.ammoMag.textContent = String(state.mag);
    this.el.ammoReserve.textContent = String(state.reserve);
    this.el.slots.forEach((s, idx) => s.classList.toggle('active', idx === state.weaponIdx));

    this.el.abMelee.classList.toggle('active', state.cqcAction === 'melee' || state.cqcAction === 'execute');
    this.el.abKick.classList.toggle('active', state.cqcAction === 'kick');
    this.el.abParry.classList.toggle('active', state.cqcAction === 'parry');
    this.el.abDodge.classList.toggle('active', state.isDodging);
    this.el.abSlide.classList.toggle('active', state.isSliding);
    this.el.camLabel.textContent = state.isThirdPerson ? '3P' : '1P';

    this.el.cdKick.style.width = `${(state.kickCd / 1.6) * 100}%`;
    this.el.cdParry.style.width = `${(state.parryCd / 0.9) * 100}%`;
    this.el.cdDodge.style.width = `${(state.dodgeCd / 1.2) * 100}%`;
  }
};
