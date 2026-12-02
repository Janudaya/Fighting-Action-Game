// FPS Weapon Viewmodels, Shooting, ADS, Tracers & Recoil
window.Game = window.Game || {};

window.Game.Weapons = class WeaponManager {
  constructor(camera, scene, audio) {
    this.camera = camera;
    this.scene = scene;
    this.audio = audio;

    this.pivot = new THREE.Group();
    this.camera.add(this.pivot);

    // Muzzle flash light
    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 7);
    this.muzzleLight.position.set(0.22, -0.14, -0.9);
    this.camera.add(this.muzzleLight);
    this.muzzleTimer = 0;

    this.specs = [
      {
        id: 'rifle',
        name: 'M4-X TACTICAL',
        auto: true,
        rpm: 680,
        damage: 28,
        headMult: 1.9,
        pellets: 1,
        hipSpread: 0.022,
        adsSpread: 0.004,
        magSize: 30,
        reserveMax: 210,
        reloadTime: 1.35,
        recoilPitch: 0.018,
        recoilYaw: 0.007,
        hipPos: new THREE.Vector3(0.24, -0.22, -0.42),
        adsPos: new THREE.Vector3(0.0, -0.155, -0.34),
        adsFov: 54
      },
      {
        id: 'shotgun',
        name: 'KSG-12 BREACHER',
        auto: false,
        rpm: 82,
        damage: 19,
        headMult: 1.5,
        pellets: 8,
        hipSpread: 0.068,
        adsSpread: 0.042,
        magSize: 8,
        reserveMax: 48,
        reloadTime: 1.65,
        recoilPitch: 0.055,
        recoilYaw: 0.014,
        hipPos: new THREE.Vector3(0.25, -0.24, -0.45),
        adsPos: new THREE.Vector3(0.0, -0.175, -0.36),
        adsFov: 60
      },
      {
        id: 'pistol',
        name: 'X-9 TACTICAL',
        auto: false,
        rpm: 380,
        damage: 34,
        headMult: 2.3,
        pellets: 1,
        hipSpread: 0.014,
        adsSpread: 0.002,
        magSize: 15,
        reserveMax: 90,
        reloadTime: 0.95,
        recoilPitch: 0.022,
        recoilYaw: 0.005,
        hipPos: new THREE.Vector3(0.22, -0.22, -0.38),
        adsPos: new THREE.Vector3(0.0, -0.145, -0.32),
        adsFov: 58
      },
      {
        id: 'smg',
        name: 'VORTEX-9 SMG',
        auto: true,
        rpm: 940,
        damage: 21,
        headMult: 1.75,
        pellets: 1,
        hipSpread: 0.028,
        adsSpread: 0.008,
        magSize: 38,
        reserveMax: 266,
        reloadTime: 1.05,
        recoilPitch: 0.013,
        recoilYaw: 0.009,
        hipPos: new THREE.Vector3(0.23, -0.21, -0.39),
        adsPos: new THREE.Vector3(0.0, -0.15, -0.32),
        adsFov: 60
      },
      {
        id: 'sniper',
        name: 'LONGBOW .50 SNIPER',
        auto: false,
        rpm: 52,
        damage: 118,
        headMult: 2.4,
        pellets: 1,
        hipSpread: 0.055,
        adsSpread: 0.0005,
        magSize: 5,
        reserveMax: 35,
        reloadTime: 1.85,
        recoilPitch: 0.072,
        recoilYaw: 0.012,
        hipPos: new THREE.Vector3(0.26, -0.23, -0.48),
        adsPos: new THREE.Vector3(0.0, -0.15, -0.35),
        adsFov: 28
      }
    ];

    this.damageMult = 1.0;
    this.reloadMult = 1.0;

    this.state = this.specs.map((s) => ({
      mag: s.magSize,
      reserve: s.reserveMax
    }));

    this.currentIdx = 0;
    this.fireTimer = 0;
    this.reloadTimer = 0;
    this.isReloading = false;
    this.isADS = false;
    this.recoilZ = 0;
    this.recoilRotX = 0;
    this.bobTime = 0;
    this.tracers = [];
    this.tracerMat = new THREE.LineBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.8
    });
    this.models = [];

    this._buildModels();
    this.equip(0);
  }

  _buildModels() {
    const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const gunBody = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const accentGlow = new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7 });
    const gripMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    // 0: M4-X Tactical Rifle
    const rifle = new THREE.Group();
    const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.46), gunBody);
    const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 10), darkMetal);
    rBarrel.rotation.x = Math.PI / 2;
    rBarrel.position.set(0, 0.015, -0.38);
    const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.075), darkMetal);
    rMag.position.set(0, -0.11, -0.05);
    rMag.rotation.x = 0.2;
    const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.055), gripMat);
    rGrip.position.set(0, -0.09, 0.12);
    rGrip.rotation.x = -0.25;
    const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.045, 0.08), darkMetal);
    rSight.position.set(0, 0.072, 0.02);
    const rDot = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), accentGlow);
    rDot.position.set(0, 0.074, 0.02);
    rifle.add(rBody, rBarrel, rMag, rGrip, rSight, rDot);

    // 1: KSG-12 Breacher Shotgun
    const sg = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.48), darkMetal);
    const sBarrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 10), gunBody);
    sBarrel1.rotation.x = Math.PI / 2;
    sBarrel1.position.set(0, 0.025, -0.4);
    const sTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 10), gunBody);
    sTube.rotation.x = Math.PI / 2;
    sTube.position.set(0, -0.02, -0.36);
    const sPump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.18), gripMat);
    sPump.position.set(0, -0.03, -0.26);
    const sSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.025, 0.02), accentGlow);
    sSight.position.set(0, 0.068, -0.18);
    sg.add(sBody, sBarrel1, sTube, sPump, sSight);

    // 2: X-9 Sidearm
    const pistol = new THREE.Group();
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.065, 0.25), darkMetal);
    pSlide.position.set(0, 0.02, -0.04);
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.04, 0.21), gunBody);
    pFrame.position.set(0, -0.02, -0.02);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.06), gripMat);
    pGrip.position.set(0, -0.08, 0.06);
    pGrip.rotation.x = -0.24;
    const pSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.014), accentGlow);
    pSight.position.set(0, 0.058, -0.14);
    pistol.add(pSlide, pFrame, pGrip, pSight);

    // 3: VORTEX-9 SMG
    const smg = new THREE.Group();
    const smgBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.36), gunBody);
    const smgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), darkMetal);
    smgBarrel.rotation.x = Math.PI / 2;
    smgBarrel.position.set(0, 0.01, -0.26);
    const smgMag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.19, 0.05), darkMetal);
    smgMag.position.set(0, -0.12, -0.06);
    smgMag.rotation.x = 0.15;
    const smgDot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), accentGlow);
    smgDot.position.set(0, 0.062, -0.04);
    smg.add(smgBody, smgBarrel, smgMag, smgDot);

    // 4: LONGBOW .50 Sniper Rifle
    const sniper = new THREE.Group();
    const snBody = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.1, 0.56), darkMetal);
    const snBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.52, 8), gunBody);
    snBarrel.rotation.x = Math.PI / 2;
    snBarrel.position.set(0, 0.015, -0.5);
    const snScope = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 10), darkMetal);
    snScope.rotation.x = Math.PI / 2;
    snScope.position.set(0, 0.08, -0.06);
    const snLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.01), accentGlow);
    snLens.position.set(0, 0.08, 0.07);
    sniper.add(snBody, snBarrel, snScope, snLens);

    this.models = [rifle, sg, pistol, smg, sniper];
    for (const m of this.models) {
      m.visible = false;
      this.pivot.add(m);
    }
  }

  get currentSpec() {
    return this.specs[this.currentIdx];
  }

  get currentState() {
    return this.state[this.currentIdx];
  }

  equip(idx) {
    if (idx < 0 || idx >= this.specs.length) return;
    if (this.isReloading) {
      this.isReloading = false;
      this.reloadTimer = 0;
    }
    this.currentIdx = idx;
    this.models.forEach((m, i) => { m.visible = i === idx; });
    this.recoilZ = 0.08;
    this.recoilRotX = -0.15;
  }

  startReload() {
    const st = this.currentState;
    const spec = this.currentSpec;
    if (this.isReloading || st.mag >= spec.magSize || st.reserve <= 0) return false;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime * this.reloadMult;
    this.isADS = false;
    this.audio.playReload();
    return true;
  }

  refillAmmo(fraction = 0.5) {
    this.specs.forEach((spec, i) => {
      const addReserve = Math.ceil(spec.reserveMax * fraction);
      this.state[i].reserve = Math.min(spec.reserveMax, this.state[i].reserve + addReserve);
    });
  }

  topUpCurrentMag(fraction = 0.2) {
    const spec = this.currentSpec;
    const st = this.currentState;
    st.mag = Math.min(spec.magSize, st.mag + Math.ceil(spec.magSize * fraction));
  }

  tryFire(triggerDown, justPressed, moveSpeed, cqcBusy, onHitCallback) {
    if (cqcBusy || this.isReloading || this.fireTimer > 0) return null;
    const spec = this.currentSpec;
    const st = this.currentState;
    if (!spec.auto && !justPressed) return null;
    if (spec.auto && !triggerDown) return null;

    if (st.mag <= 0) {
      this.startReload();
      return null;
    }

    st.mag--;
    this.fireTimer = 60 / spec.rpm;
    this.recoilZ = spec.id === 'shotgun' ? 0.14 : 0.065;
    this.recoilRotX = spec.id === 'shotgun' ? 0.24 : 0.11;
    this.muzzleLight.intensity = 3.2;
    this.muzzleTimer = 0.045;

    this.audio.playShot(spec.id);

    const spreadBase = this.isADS ? spec.adsSpread : spec.hipSpread;
    const movePenalty = Math.min(0.025, moveSpeed * 0.0018);
    const totalSpread = spreadBase + (this.isADS ? movePenalty * 0.35 : movePenalty);

    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);

    // Muzzle world position for visual tracer
    const muzzleWorld = new THREE.Vector3(
      this.isADS ? 0.0 : 0.2,
      -0.15,
      -0.75
    ).applyMatrix4(this.camera.matrixWorld);

    for (let p = 0; p < spec.pellets; p++) {
      const dir = forward.clone();
      dir.x += (Math.random() - 0.5) * totalSpread * 2;
      dir.y += (Math.random() - 0.5) * totalSpread * 2;
      dir.z += (Math.random() - 0.5) * totalSpread * 2;
      dir.normalize();

      const endPoint = onHitCallback(origin, dir, spec);
      this._spawnTracer(muzzleWorld, endPoint);
    }

    if (st.mag === 0 && st.reserve > 0) {
      setTimeout(() => this.startReload(), 140);
    }

    return {
      pitchKick: spec.recoilPitch * (this.isADS ? 0.68 : 1.0),
      yawKick: (Math.random() - 0.5) * 2 * spec.recoilYaw
    };
  }

  _spawnTracer(start, end) {
    const geom = new THREE.BufferGeometry().setFromPoints([start, end]);
    const line = new THREE.Line(geom, this.tracerMat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.05 });
  }

  update(dt, isMoving, speedRatio, cqcHidden) {
    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleLight.intensity = 0;
    }

    // Update Reload
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = this.currentSpec;
        const st = this.currentState;
        const needed = spec.magSize - st.mag;
        const load = Math.min(needed, st.reserve);
        st.mag += load;
        st.reserve -= load;
        this.isReloading = false;
      }
    }

    // Update tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Viewmodel Positioning (ADS + Bob + Recoil + Reload)
    const spec = this.currentSpec;
    const targetPos = this.isADS ? spec.adsPos : spec.hipPos;

    if (isMoving) {
      this.bobTime += dt * (7 + speedRatio * 5);
    } else {
      this.bobTime += dt * 1.5;
    }

    const bobScale = this.isADS ? 0.0025 : (isMoving ? 0.011 : 0.002);
    const bobX = Math.cos(this.bobTime) * bobScale;
    const bobY = Math.abs(Math.sin(this.bobTime)) * bobScale;

    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 16));
    this.recoilRotX = THREE.MathUtils.lerp(this.recoilRotX, 0, Math.min(1, dt * 15));

    const reloadDrop = this.isReloading ? -0.18 : (cqcHidden ? -0.24 : 0);
    const reloadTilt = this.isReloading ? -0.65 : (cqcHidden ? -0.45 : 0);
    const hideForScope = this.isADS && spec.id === 'sniper';
    this.pivot.visible = !hideForScope && !cqcHidden;

    this.pivot.position.x = THREE.MathUtils.lerp(this.pivot.position.x, targetPos.x + bobX, Math.min(1, dt * 16));
    this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, targetPos.y + bobY + reloadDrop, Math.min(1, dt * 14));
    this.pivot.position.z = THREE.MathUtils.lerp(this.pivot.position.z, targetPos.z + this.recoilZ, Math.min(1, dt * 20));
    this.pivot.rotation.x = THREE.MathUtils.lerp(this.pivot.rotation.x, this.recoilRotX + reloadTilt, Math.min(1, dt * 16));

    // Smooth camera FOV for ADS
    const targetFov = this.isADS ? spec.adsFov : 76;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      this.camera.updateProjectionMatrix();
    }
  }
};
