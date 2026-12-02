// Tactical AI Enemies (Trooper, CQC Striker, Juggernaut), Knockback/Wall-Slam & Enemy Projectiles
window.Game = window.Game || {};

window.Game.Enemies = class EnemyManager {
  constructor(scene, arena, audio) {
    this.scene = scene;
    this.arena = arena;
    this.audio = audio;

    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.raycaster = new THREE.Raycaster();

    // Shared geometries & materials to prevent GC stalls / GPU leaks
    this.sparkGeom = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    this.sparkMats = new Map();
    this.boltGeom = new THREE.SphereGeometry(0.08, 5, 5);
    this.boltMats = {
      trooper: new THREE.MeshBasicMaterial({ color: 0xf87171 }),
      juggernaut: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      deflected: new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    };

    this.wave = 0;
    this.waveActive = false;
    this.waveIntermission = 0;
    this.pendingSpawns = [];
    this.spawnTimer = 0;
    this.difficulty = { hpMult: 1.0, dmgMult: 1.0, speedMult: 1.0 };
  }

  setDifficulty(mode) {
    if (mode === 'recruit') {
      this.difficulty = { mode: 'recruit', hpMult: 0.75, dmgMult: 0.7, speedMult: 0.9, extraSpawns: 0 };
    } else if (mode === 'nightmare') {
      this.difficulty = { mode: 'nightmare', hpMult: 1.35, dmgMult: 1.45, speedMult: 1.15, extraSpawns: 2 };
    } else {
      this.difficulty = { mode: 'veteran', hpMult: 1.0, dmgMult: 1.0, speedMult: 1.0, extraSpawns: 0 };
    }
  }

  reset() {
    for (const e of this.enemies) this.scene.remove(e.root);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.wave = 0;
    this.waveActive = false;
    this.waveIntermission = 0.5;
    this.pendingSpawns = [];
  }

  startNextWave(onWaveBanner) {
    this.wave++;
    this.waveActive = true;
    this.pendingSpawns = [];

    const total = 4 + this.wave * 2 + (this.difficulty.extraSpawns || 0);
    const isBossWave = this.wave % 3 === 0;
    for (let i = 0; i < total; i++) {
      let type = 'trooper';
      if (i % 3 === 1) type = 'striker';
      if (this.wave >= 2 && i > 0 && i % 5 === 0) type = 'juggernaut';
      this.pendingSpawns.push(type);
    }
    if (isBossWave) {
      this.pendingSpawns.unshift('boss');
    }

    this.spawnTimer = 0.2;
    this.audio.playWaveStart();
    if (onWaveBanner) {
      const sub = isBossWave
        ? 'WARNING: CYBER-WARDEN BOSS DEPLOYED — PARRY [Q] TO SHATTER SHIELD'
        : (this.wave >= 2 ? 'HOSTILE JUGGERNAUTS & CQC STRIKERS DETECTED' : 'ELIMINATE ALL HOSTILES — MIX GUNPLAY & CQC');
      onWaveBanner(isBossWave ? `BOSS WAVE ${String(this.wave).padStart(2, '0')}` : `WAVE ${String(this.wave).padStart(2, '0')} INCOMING`, sub);
    }
  }

  _pickSpawnPoint(playerPos) {
    const candidates = (this.arena.spawnPoints && this.arena.spawnPoints.length > 0)
      ? this.arena.spawnPoints
      : [new THREE.Vector3(-24, 0, -24), new THREE.Vector3(24, 0, -24)];
    let best = candidates[0];
    let bestDist = -1;
    for (const c of candidates) {
      const d = c.distanceToSquared(playerPos);
      if (d > bestDist && d > 150) {
        bestDist = d;
        best = c;
      }
    }
    const offset = best.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0, (Math.random() - 0.5) * 2.4));
    this.arena.resolveHorizontal(offset, 0.6, 0);
    return offset;
  }

  spawnEnemy(type, pos) {
    const cfg = {
      trooper: {
        name: 'TROOPER',
        hp: 85 + this.wave * 8,
        speed: 4.5,
        scale: 1.0,
        bodyColor: 0x334155,
        visorColor: 0x38bdf8,
        score: 120
      },
      striker: {
        name: 'CQC STRIKER',
        hp: 95 + this.wave * 10,
        speed: 6.7,
        scale: 1.02,
        bodyColor: 0x7f1d1d,
        visorColor: 0xef4444,
        score: 160
      },
      juggernaut: {
        name: 'JUGGERNAUT',
        hp: 210 + this.wave * 22,
        shield: 0,
        speed: 3.1,
        scale: 1.24,
        bodyColor: 0x451a03,
        visorColor: 0xf59e0b,
        score: 300
      },
      boss: {
        name: 'CYBER-WARDEN',
        hp: 620 + this.wave * 85,
        shield: 260 + this.wave * 40,
        speed: 4.8,
        scale: 1.48,
        bodyColor: 0x31102f,
        visorColor: 0xe879f9,
        score: 1200
      }
    }[type];
    if (!cfg.shield) cfg.shield = 0;
    cfg.hp = Math.round(cfg.hp * this.difficulty.hpMult);
    cfg.shield = Math.round(cfg.shield * this.difficulty.hpMult);
    cfg.speed = cfg.speed * this.difficulty.speedMult;

    const root = new THREE.Group();
    root.position.copy(pos);
    root.scale.setScalar(cfg.scale);

    const armorMat = new THREE.MeshLambertMaterial({ color: cfg.bodyColor });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const visorMat = new THREE.MeshLambertMaterial({ color: cfg.visorColor, emissive: cfg.visorColor });

    // Legs
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.26), darkMat);
    legL.position.set(-0.16, 0.39, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.26), darkMat);
    legR.position.set(0.16, 0.39, 0);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.34), armorMat);
    torso.position.y = 1.14;
    torso.castShadow = true;

    // Head + Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), armorMat);
    head.position.y = 1.68;
    head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.05), visorMat);
    visor.position.set(0, 1.7, 0.16);

    // Arms + Weapon
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.2), darkMat);
    armL.position.set(-0.4, 1.14, 0.08);
    const armR = new THREE.Group();
    armR.position.set(0.4, 1.22, 0.05);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.2), darkMat);
    rArmMesh.position.set(0, -0.18, 0.1);
    rArmMesh.rotation.x = -0.8;
    armR.add(rArmMesh);

    if (type === 'striker' || type === 'boss') {
      const baton = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, type === 'boss' ? 0.95 : 0.65), visorMat);
      baton.position.set(0, -0.22, 0.45);
      armR.add(baton);
    } else {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.52), darkMat);
      gun.position.set(0, -0.22, 0.36);
      armR.add(gun);
    }

    let shieldAura = null;
    if (cfg.shield > 0) {
      shieldAura = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.95, 0.72),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.45 })
      );
      shieldAura.position.y = 1.02;
      root.add(shieldAura);
    }

    // Overhead HP Bar
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    hpBg.position.set(0, 2.08, 0);
    const hpFillMat = new THREE.MeshBasicMaterial({ color: cfg.visorColor, side: THREE.DoubleSide });
    const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.06), hpFillMat);
    hpFill.position.set(0, 2.08, 0.01);

    root.add(legL, legR, torso, head, visor, armL, armR, hpBg, hpFill);
    this.scene.add(root);

    const enemy = {
      id: Math.random().toString(36).slice(2),
      type,
      name: cfg.name,
      score: cfg.score,
      root,
      head,
      torso,
      visor,
      visorMat,
      legL,
      legR,
      armR,
      hpBg,
      hpFill,
      hpFillMat,
      hp: cfg.hp,
      maxHp: cfg.hp,
      shield: cfg.shield,
      maxShield: cfg.shield,
      shieldAura,
      speed: cfg.speed,
      scale: cfg.scale,
      vel: new THREE.Vector3(),
      attackCooldown: 0.7 + Math.random() * 0.6,
      windupTimer: 0,
      isWindingUp: false,
      staggerTimer: 0,
      knockdownTimer: 0,
      hitFlashTimer: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5,
      losTimer: Math.random() * 0.2,
      canSeePlayer: true,
      stridePhase: Math.random() * Math.PI * 2,
      alive: true
    };

    head.userData.enemy = enemy;
    head.userData.isHead = true;
    visor.userData.enemy = enemy;
    visor.userData.isHead = true;
    torso.userData.enemy = enemy;
    legL.userData.enemy = enemy;
    legR.userData.enemy = enemy;

    this.enemies.push(enemy);
    return enemy;
  }

  getHitboxes() {
    const boxes = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      boxes.push(e.head, e.visor, e.torso, e.legL, e.legR);
    }
    return boxes;
  }

  hasLineOfSight(fromPos, toPos) {
    const start = fromPos.clone();
    start.y += 1.45;
    const end = toPos.clone();
    const dir = end.clone().sub(start);
    const dist = dir.length();
    if (dist < 0.1) return true;
    dir.normalize();
    this.raycaster.set(start, dir);
    this.raycaster.far = dist - 0.35;
    const hits = this.raycaster.intersectObjects(this.arena.raycastMeshes, false);
    return hits.length === 0;
  }

  damageEnemy(enemy, dmg, impulseDir, knockbackForce = 0, isStaggerHit = false, isHeavyKnockdown = false) {
    if (!enemy || !enemy.alive) return false;

    let remDmg = dmg;
    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, remDmg);
      enemy.shield -= absorbed;
      remDmg -= absorbed * 0.85;
      if (enemy.shield <= 0 && enemy.shieldAura) {
        enemy.shieldAura.visible = false;
        enemy.staggerTimer = Math.max(enemy.staggerTimer, 2.8);
      }
    }

    enemy.hp -= remDmg;
    enemy.hitFlashTimer = 0.1;

    if (impulseDir && knockbackForce > 0) {
      const resist = enemy.type === 'boss' ? 0.25 : (enemy.type === 'juggernaut' ? 0.48 : 1.0);
      enemy.vel.x += impulseDir.x * knockbackForce * resist;
      enemy.vel.z += impulseDir.z * knockbackForce * resist;
    }

    if (isHeavyKnockdown && enemy.type !== 'boss' && enemy.type !== 'juggernaut') {
      enemy.knockdownTimer = Math.max(enemy.knockdownTimer, 1.35);
      enemy.staggerTimer = Math.max(enemy.staggerTimer, 2.2);
      enemy.isWindingUp = false;
    } else if (isStaggerHit || enemy.hp <= enemy.maxHp * 0.32) {
      enemy.staggerTimer = Math.max(enemy.staggerTimer, isStaggerHit ? 2.6 : 1.8);
      enemy.isWindingUp = false;
      enemy.windupTimer = 0;
    }

    this.spawnSparks(
      enemy.root.position.clone().add(new THREE.Vector3(0, 1.25, 0)),
      enemy.shield > 0 ? 0x38bdf8 : (enemy.staggerTimer > 0 ? 0xfacc15 : 0xef4444),
      7
    );

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
      return true;
    }
    return false;
  }

  killEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
    this.spawnSparks(enemy.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xf59e0b, 14);
    this.scene.remove(enemy.root);
  }

  spawnSparks(pos, color, count = 8) {
    if (this.particles.length > 55) return;
    let mat = this.sparkMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.sparkMats.set(color, mat);
    }
    const n = Math.min(count, 60 - this.particles.length);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.sparkGeom, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          Math.random() * 6 + 1.5,
          (Math.random() - 0.5) * 9
        ),
        life: 0.32 + Math.random() * 0.2
      });
    }
  }

  detonateBarrel(barrel, onDamagePlayer, onKillEnemy, onShake) {
    if (!barrel.alive) return;
    barrel.alive = false;
    barrel.mesh.visible = false;
    barrel.respawnTimer = 22;

    const origin = new THREE.Vector3(barrel.x, 0.8, barrel.z);
    this.audio.playExplosion();
    this.spawnSparks(origin, 0xff6b00, 28);
    this.spawnSparks(origin, 0xfef08a, 14);
    if (onShake) onShake(0.45);

    const radius = 6.8;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dist = e.root.position.distanceTo(origin);
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        const dir = e.root.position.clone().sub(origin).setY(0).normalize();
        const killed = this.damageEnemy(e, Math.round(145 * falloff + 35), dir, 15 * falloff, true);
        if (killed && onKillEnemy) onKillEnemy(e, 'EXPLOSION');
      }
    }

    if (onDamagePlayer) {
      onDamagePlayer(origin, radius);
    }
  }

  update(dt, playerPos, playerCamPos, playerCombat, callbacks) {
    // Handle wave progression & staggered spawns
    if (this.waveActive) {
      if (this.pendingSpawns.length > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.filter((e) => e.alive).length < 10) {
          const type = this.pendingSpawns.shift();
          const sp = this._pickSpawnPoint(playerPos);
          this.spawnEnemy(type, sp);
          this.spawnTimer = 1.1;
        }
      } else if (this.enemies.every((e) => !e.alive)) {
        this.waveActive = false;
        this.waveIntermission = 3.2;
        if (callbacks.onWaveClear) callbacks.onWaveClear(this.wave);
      }
    } else {
      this.waveIntermission -= dt;
      if (this.waveIntermission <= 0) {
        this.startNextWave(callbacks.onWaveBanner);
      }
    }

    let incomingMeleeThreat = false;
    let activeBoss = null;

    // Update Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.type === 'boss') activeBoss = e;

      const toPlayer = playerPos.clone().sub(e.root.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      const dirToPlayer = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      // Face player + billboard HP bar
      e.root.rotation.y = Math.atan2(dirToPlayer.x, dirToPlayer.z);
      e.hpBg.lookAt(playerCamPos);
      e.hpFill.lookAt(playerCamPos);

      const hpRatio = Math.max(0, e.hp / e.maxHp);
      e.hpFill.scale.x = Math.max(0.001, hpRatio);
      e.hpFill.position.x = -0.38 * (1 - hpRatio);

      // Visual state (hit flash, knockdown, stagger, windup, UAV highlight)
      if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
      if (e.knockdownTimer > 0) {
        e.knockdownTimer -= dt;
        e.root.rotation.x = THREE.MathUtils.lerp(e.root.rotation.x, -1.25, Math.min(1, dt * 12));
      } else {
        e.root.rotation.x = THREE.MathUtils.lerp(e.root.rotation.x, 0, Math.min(1, dt * 10));
      }

      if (e.staggerTimer > 0) {
        e.staggerTimer -= dt;
        e.torso.rotation.x = 0.28;
        e.hpFillMat.color.setHex(0xfacc15);
        e.visorMat.color.setHex(0xfacc15);
      } else {
        e.torso.rotation.x = 0;
        const baseCol = e.type === 'boss' ? 0xe879f9 : (e.type === 'striker' ? 0xef4444 : (e.type === 'juggernaut' ? 0xf59e0b : 0x38bdf8));
        e.hpFillMat.color.setHex(baseCol);
        e.visorMat.color.setHex(e.isWindingUp ? 0xffffff : (callbacks.uavActive ? 0xfef08a : baseCol));
      }

      // Knockback velocity + Wall-Slam / Barrel Impact!
      const speedVel = Math.hypot(e.vel.x, e.vel.z);
      if (speedVel > 0.2) {
        const prevX = e.root.position.x;
        const prevZ = e.root.position.z;
        e.root.position.x += e.vel.x * dt;
        e.root.position.z += e.vel.z * dt;
        const preResolveX = e.root.position.x;
        const preResolveZ = e.root.position.z;

        this.arena.resolveHorizontal(e.root.position, 0.45 * e.scale, e.root.position.y);

        // Wall-slam check if knocked hard into cover/wall
        const pushedDist = Math.hypot(e.root.position.x - preResolveX, e.root.position.z - preResolveZ);
        if (speedVel > 8.5 && pushedDist > 0.02) {
          e.vel.set(0, 0, 0);
          const killed = this.damageEnemy(e, 45, null, 0, true);
          if (callbacks.onWallSlam) callbacks.onWallSlam(e, killed);
          if (killed) continue;
        }

        // Check knockback into explosive barrel
        for (const b of this.arena.barrels) {
          if (!b.alive) continue;
          const bd = Math.hypot(e.root.position.x - b.x, e.root.position.z - b.z);
          if (bd < 1.1 && speedVel > 6.5) {
            this.detonateBarrel(b, callbacks.onExplosionPlayer, callbacks.onKillEnemy, callbacks.onShake);
            break;
          }
        }

        e.vel.multiplyScalar(Math.pow(0.06, dt));
        if (Math.hypot(e.root.position.x - prevX, e.root.position.z - prevZ) < 0.001) {
          e.vel.multiplyScalar(0.5);
        }
      }

      // AI Movement & Attack (skip if staggered or knocked down)
      if (e.staggerTimer <= 0 && e.knockdownTimer <= 0) {
        e.losTimer -= dt;
        if (e.losTimer <= 0) {
          e.canSeePlayer = this.hasLineOfSight(e.root.position, playerCamPos);
          e.losTimer = 0.22;
        }
        const canSee = e.canSeePlayer;
        let moveVec = new THREE.Vector3();

        if (e.type === 'striker' || e.type === 'boss') {
          if (dist > 2.2) {
            moveVec.copy(dirToPlayer);
          }
          if (e.isWindingUp) {
            incomingMeleeThreat = true;
            e.windupTimer -= dt;
            e.armR.rotation.x = -1.35;
            if (e.windupTimer <= 0) {
              e.isWindingUp = false;
              e.armR.rotation.x = 0.5;
              const hitReach = e.type === 'boss' ? 3.8 : 2.95;
              if (dist <= hitReach) {
                if (playerCombat.isParrying) {
                  playerCombat.triggerPerfectParry();
                  if (e.type === 'boss' && e.shield > 0) {
                    e.shield = Math.max(0, e.shield - e.maxShield * 0.55);
                    if (e.shield <= 0 && e.shieldAura) e.shieldAura.visible = false;
                  }
                  this.damageEnemy(e, e.type === 'boss' ? 90 : 28, dirToPlayer.clone().negate(), 6.5, true);
                  if (callbacks.onParrySuccess) callbacks.onParrySuccess(e);
                } else {
                  const meleeDmg = Math.round((e.type === 'boss' ? 28 : 15) * this.difficulty.dmgMult);
                  if (callbacks.onPlayerHit) callbacks.onPlayerHit(meleeDmg, e.root.position);
                }
              }
              e.attackCooldown = e.type === 'boss' ? 1.5 : 1.35;
            }
          } else {
            e.attackCooldown -= dt;
            const slashDist = e.type === 'boss' ? 3.5 : 2.7;
            if (dist <= slashDist && e.attackCooldown <= 0) {
              e.isWindingUp = true;
              e.windupTimer = e.type === 'boss' ? 0.56 : 0.44;
            } else if (e.type === 'boss' && canSee && dist > 6.5 && e.attackCooldown <= 0) {
              this._fireEnemyProjectile(e, playerCamPos);
              e.attackCooldown = 1.35;
            }
          }
        } else {
          // Trooper & Juggernaut ranged AI
          e.strafeTimer -= dt;
          if (e.strafeTimer <= 0) {
            e.strafeDir *= -1;
            e.strafeTimer = 1.2 + Math.random() * 1.4;
          }
          const idealRange = e.type === 'juggernaut' ? 9.5 : 13.5;
          if (!canSee || dist > idealRange) {
            moveVec.copy(dirToPlayer);
          } else if (dist < 6.0) {
            moveVec.copy(dirToPlayer).negate();
          }
          const right = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x);
          moveVec.addScaledVector(right, e.strafeDir * 0.65);

          e.attackCooldown -= dt;
          if (canSee && e.attackCooldown <= 0 && dist < 34) {
            this._fireEnemyProjectile(e, playerCamPos);
            e.attackCooldown = e.type === 'juggernaut' ? 1.75 : (1.45 + Math.random() * 0.6);
          }
        }

        if (moveVec.lengthSq() > 0.001) {
          moveVec.normalize();
          e.root.position.x += moveVec.x * e.speed * dt;
          e.root.position.z += moveVec.z * e.speed * dt;
          this.arena.resolveHorizontal(e.root.position, 0.45 * e.scale, e.root.position.y);

          e.stridePhase += dt * e.speed * 2.2;
          e.legL.rotation.x = Math.sin(e.stridePhase) * 0.55;
          e.legR.rotation.x = -Math.sin(e.stridePhase) * 0.55;
        }
      }

      // Snap Y to arena floor/platform
      e.root.position.y = this.arena.getSupportHeight(e.root.position.x, e.root.position.z, e.root.position.y);
    }

    // Update Enemy Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const step = p.vel.clone().multiplyScalar(dt);
      const nextPos = p.mesh.position.clone().add(step);

      // Check player hit
      if (nextPos.distanceTo(playerCamPos) < 0.72) {
        if (playerCombat.isParrying) {
          // Deflect projectile!
          playerCombat.triggerPerfectParry();
          p.vel.negate().multiplyScalar(1.3);
          p.mesh.material = this.boltMats.deflected;
          p.deflected = true;
          if (callbacks.onParrySuccess) callbacks.onParrySuccess(null);
          continue;
        } else if (!p.deflected) {
          if (callbacks.onPlayerHit) callbacks.onPlayerHit(p.damage, p.origin);
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Deflected bullet hits enemies!
      if (p.deflected) {
        let hitEnemy = false;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const center = e.root.position.clone().add(new THREE.Vector3(0, 1.15, 0));
          if (nextPos.distanceTo(center) < 0.8) {
            const killed = this.damageEnemy(e, 70, p.vel.clone().normalize(), 6, true);
            if (killed && callbacks.onKillEnemy) callbacks.onKillEnemy(e, 'DEFLECT');
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Wall check
      this.raycaster.set(p.mesh.position, p.vel.clone().normalize());
      this.raycaster.far = step.length() + 0.1;
      const wallHits = this.raycaster.intersectObjects(this.arena.raycastMeshes, false);
      if (wallHits.length > 0 || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      p.mesh.position.copy(nextPos);
    }

    // Update Sparks/Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= 15 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.scale.setScalar(Math.max(0.05, pt.life * 2.2));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    return { incomingMeleeThreat, activeBoss };
  }

  _fireEnemyProjectile(enemy, targetPos) {
    this.audio.playEnemyShot();
    const muzzle = enemy.root.position.clone().add(new THREE.Vector3(0, 1.35 * enemy.scale, 0));
    const aimTarget = targetPos.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.7,
      (Math.random() - 0.5) * 0.45 - 0.15,
      (Math.random() - 0.5) * 0.7
    ));
    const dir = aimTarget.sub(muzzle).normalize();
    const speed = enemy.type === 'juggernaut' ? 28 : 34;

    const mat = enemy.type === 'juggernaut' ? this.boltMats.juggernaut : this.boltMats.trooper;
    const bolt = new THREE.Mesh(this.boltGeom, mat);
    bolt.position.copy(muzzle);
    this.scene.add(bolt);

    this.projectiles.push({
      mesh: bolt,
      vel: dir.multiplyScalar(speed),
      origin: muzzle.clone(),
      damage: Math.round((enemy.type === 'juggernaut' ? 12 : 6) * this.difficulty.dmgMult),
      life: 1.8,
      deflected: false
    });
  }
};
