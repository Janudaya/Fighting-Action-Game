// Frag Grenades, CoD Killstreaks (UAV, Airstrike, Exosuit) & Rage Shockwave
window.Game = window.Game || {};

window.Game.Tactical = class TacticalAbilities {
  constructor(scene, arena, audio) {
    this.scene = scene;
    this.arena = arena;
    this.audio = audio;

    this.grenades = [];
    this.missiles = [];
    this.shockwaves = [];

    this.fragCount = 2;
    this.killStreak = 0;
    this.uavReady = false;
    this.airstrikeReady = false;
    this.exoReady = false;

    this.uavTimer = 0;
    this.exoTimer = 0;
    this.rageMeter = 0; // 0 to 100

    this.grenadeGeom = new THREE.SphereGeometry(0.14, 8, 8);
    this.grenadeMat = new THREE.MeshLambertMaterial({ color: 0x22c55e, emissive: 0x15803d });
    this.missileGeom = new THREE.CylinderGeometry(0.14, 0.22, 1.2, 6);
    this.missileMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this.ringGeom = new THREE.RingGeometry(0.5, 6.5, 24);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
  }

  reset() {
    for (const g of this.grenades) this.scene.remove(g.mesh);
    for (const m of this.missiles) {
      this.scene.remove(m.mesh);
      if (m.ring) this.scene.remove(m.ring);
    }
    for (const s of this.shockwaves) this.scene.remove(s.mesh);
    this.grenades = [];
    this.missiles = [];
    this.shockwaves = [];
    this.fragCount = 2;
    this.killStreak = 0;
    this.uavReady = false;
    this.airstrikeReady = false;
    this.exoReady = false;
    this.uavTimer = 0;
    this.exoTimer = 0;
    this.rageMeter = 0;
  }

  onKill(isCqc) {
    this.killStreak++;
    this.rageMeter = Math.min(100, this.rageMeter + (isCqc ? 24 : 13));
    const unlocked = [];
    if (this.killStreak === 3 && !this.uavReady) {
      this.uavReady = true;
      unlocked.push('UAV READY [6]');
    }
    if (this.killStreak === 5 && !this.airstrikeReady) {
      this.airstrikeReady = true;
      unlocked.push('AIRSTRIKE READY [7]');
    }
    if (this.killStreak === 7 && !this.exoReady) {
      this.exoReady = true;
      unlocked.push('EXOSUIT READY [8]');
    }
    if (this.killStreak >= 7) {
      this.killStreak = 0; // Loop streaks on big runs!
    }
    return unlocked;
  }

  addRage(amount) {
    this.rageMeter = Math.min(100, this.rageMeter + amount);
  }

  throwGrenade(origin, dir) {
    if (this.fragCount <= 0) return false;
    this.fragCount--;
    this.audio.playGrenadeThrow();

    const mesh = new THREE.Mesh(this.grenadeGeom, this.grenadeMat);
    mesh.position.copy(origin).addScaledVector(dir, 0.6);
    this.scene.add(mesh);

    const vel = dir.clone().multiplyScalar(17.5);
    vel.y += 4.2;

    this.grenades.push({ mesh, vel, fuse: 1.45 });
    return true;
  }

  activateUAV() {
    if (!this.uavReady) return false;
    this.uavReady = false;
    this.uavTimer = 16.0;
    this.audio.playUavPing();
    return true;
  }

  activateAirstrike(targetPoint) {
    if (!this.airstrikeReady) return false;
    this.airstrikeReady = false;
    this.audio.playUavPing();

    for (let i = 0; i < 4; i++) {
      const tx = targetPoint.x + (Math.random() - 0.5) * 8;
      const tz = targetPoint.z + (Math.random() - 0.5) * 8;
      const ty = this.arena.getSupportHeight(tx, tz, 4);

      const mesh = new THREE.Mesh(this.missileGeom, this.missileMat);
      mesh.position.set(tx, 34 + i * 7, tz);
      this.scene.add(mesh);

      const ring = new THREE.Mesh(this.ringGeom, this.ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tx, ty + 0.08, tz);
      this.scene.add(ring);

      this.missiles.push({ mesh, ring, tx, ty, tz, speed: 30 });
    }
    return true;
  }

  activateExosuit() {
    if (!this.exoReady) return false;
    this.exoReady = false;
    this.exoTimer = 12.0;
    this.audio.playRage();
    return true;
  }

  activateRage(playerPos, enemiesMgr, callbacks) {
    if (this.rageMeter < 100) return false;
    this.rageMeter = 0;
    this.audio.playRage();

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 1.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(playerPos.x, playerPos.y + 0.25, playerPos.z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0.45 });

    for (const e of enemiesMgr.enemies) {
      if (!e.alive) continue;
      const d = e.root.position.distanceTo(playerPos);
      if (d < 8.5) {
        const dir = e.root.position.clone().sub(playerPos).setY(0).normalize();
        const killed = enemiesMgr.damageEnemy(e, 130, dir, 18, true, true);
        if (callbacks.onDmgPopup) callbacks.onDmgPopup(e.root.position, 130, true, true);
        if (killed && callbacks.onKillEnemy) callbacks.onKillEnemy(e, 'RAGE SHOCKWAVE', true);
      }
    }
    return true;
  }

  _explodeAt(pos, radius, maxDmg, enemiesMgr, callbacks) {
    this.audio.playExplosion();
    enemiesMgr.spawnSparks(pos, 0xff6b00, 22);
    enemiesMgr.spawnSparks(pos, 0xfef08a, 12);
    if (callbacks.onShake) callbacks.onShake(0.42);

    for (const e of enemiesMgr.enemies) {
      if (!e.alive) continue;
      const d = e.root.position.distanceTo(pos);
      if (d < radius) {
        const falloff = 1 - d / radius;
        const dmg = Math.round(maxDmg * (0.4 + 0.6 * falloff));
        const dir = e.root.position.clone().sub(pos).setY(0).normalize();
        const killed = enemiesMgr.damageEnemy(e, dmg, dir, 16 * falloff, true, true);
        if (callbacks.onDmgPopup) callbacks.onDmgPopup(e.root.position, dmg, true, false);
        if (killed && callbacks.onKillEnemy) callbacks.onKillEnemy(e, 'EXPLOSIVE', false);
      }
    }

    // Chain-detonate nearby explosive barrels
    for (const b of this.arena.barrels) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - pos.x, b.z - pos.z) < radius * 0.85) {
        enemiesMgr.detonateBarrel(b, callbacks.onExplosionPlayer, callbacks.onKillEnemy, callbacks.onShake);
      }
    }
  }

  update(dt, enemiesMgr, callbacks) {
    if (this.uavTimer > 0) this.uavTimer = Math.max(0, this.uavTimer - dt);
    if (this.exoTimer > 0) this.exoTimer = Math.max(0, this.exoTimer - dt);

    // Update Frag Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);

      const floorY = this.arena.getSupportHeight(g.mesh.position.x, g.mesh.position.z, g.mesh.position.y) + 0.14;
      if (g.mesh.position.y < floorY) {
        g.mesh.position.y = floorY;
        g.vel.y = Math.abs(g.vel.y) * 0.45;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }

      if (g.fuse <= 0) {
        const p = g.mesh.position.clone();
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
        this._explodeAt(p, 7.2, 165, enemiesMgr, callbacks);
      }
    }

    // Update Airstrike Missiles
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.mesh.position.y -= m.speed * dt;
      if (m.mesh.position.y <= m.ty + 0.3) {
        const p = new THREE.Vector3(m.tx, m.ty + 0.4, m.tz);
        this.scene.remove(m.mesh);
        if (m.ring) this.scene.remove(m.ring);
        this.missiles.splice(i, 1);
        this._explodeAt(p, 8.0, 210, enemiesMgr, callbacks);
      }
    }

    // Update Rage Shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const scale = 1 + (0.45 - s.life) * 20;
      s.mesh.scale.setScalar(scale);
      s.mesh.material.opacity = Math.max(0, s.life / 0.45);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }
};
