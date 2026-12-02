// 3D Close-Quarters Fighting System: 3-Hit Martial Arts Combo, Heavy Kick, Parry & Finisher Executions
window.Game = window.Game || {};

window.Game.Combat = class CQCCombat {
  constructor(camera, audio) {
    this.camera = camera;
    this.audio = audio;

    this.pivot = new THREE.Group();
    this.camera.add(this.pivot);

    // State
    this.action = 'idle'; // 'idle' | 'melee' | 'kick' | 'parry' | 'execute'
    this.actionTimer = 0;
    this.actionDuration = 0;
    this.hasHitThisSwing = false;

    this.comboStep = 0;       // 0 -> 1 -> 2 -> 3
    this.comboResetTimer = 0;

    this.kickCooldown = 0;
    this.parryCooldown = 0;
    this.parryActiveTimer = 0;
    this.perfectParryTimer = 0;
    this.damageMult = 1.0;

    this._buildViewmodels();
  }

  _buildViewmodels() {
    const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const armorMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0, emissive: 0x334155 });
    const energyMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7 });
    const bootMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    // Right Arm + Tactical Combat Blade
    this.rightArm = new THREE.Group();
    const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.36), sleeveMat);
    const rGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.14), armorMat);
    rGauntlet.position.z = -0.15;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.045, 0.24), bladeMat);
    blade.position.set(0, 0.02, -0.32);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, 0.24), energyMat);
    edge.position.set(0, 0.045, -0.32);
    this.rightArm.add(rForearm, rGauntlet, blade, edge);
    this.rightArm.visible = false;

    // Left Arm + Parry Aegis Gauntlet
    this.leftArm = new THREE.Group();
    const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.34), sleeveMat);
    const lShield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.03), armorMat);
    lShield.position.set(0, 0.04, -0.18);
    const lGlow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.015), energyMat);
    lGlow.position.set(0, 0.04, -0.195);
    this.leftArm.add(lForearm, lShield, lGlow);
    this.leftArm.visible = false;

    // Combat Boot for Heavy Kick & Combo Finisher Kick
    this.boot = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), sleeveMat);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.24), bootMat);
    foot.position.set(0, 0.05, -0.22);
    const soleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.25), energyMat);
    soleGlow.position.set(0, -0.02, -0.22);
    this.boot.add(leg, foot, soleGlow);
    this.boot.visible = false;

    this.pivot.add(this.rightArm, this.leftArm, this.boot);
  }

  get isBusy() {
    return this.action !== 'idle';
  }

  get isParrying() {
    return this.parryActiveTimer > 0;
  }

  tryMeleeOrExecute(findExecuteTarget, onExecute, onMeleeHit) {
    if (this.action !== 'idle') return false;

    // Check contextual CoD-style Finisher first!
    const execTarget = findExecuteTarget();
    if (execTarget) {
      this.action = 'execute';
      this.actionDuration = 0.42;
      this.actionTimer = this.actionDuration;
      this.hasHitThisSwing = false;
      this.audio.playExecute();
      onExecute(execTarget);
      return true;
    }

    // Advance 3-Hit Martial Arts Combo
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.15;
    this.action = 'melee';
    this.actionDuration = this.comboStep === 3 ? 0.36 : 0.25;
    this.actionTimer = this.actionDuration;
    this.hasHitThisSwing = false;
    this._pendingHitCb = onMeleeHit;
    this.audio.playMeleeSwing(this.comboStep);
    return true;
  }

  tryHeavyKick(onKickHit) {
    if (this.action !== 'idle' || this.kickCooldown > 0) return false;
    this.action = 'kick';
    this.actionDuration = 0.36;
    this.actionTimer = this.actionDuration;
    this.kickCooldown = 1.6;
    this.hasHitThisSwing = false;
    this._pendingHitCb = onKickHit;
    this.audio.playMeleeSwing(3);
    return true;
  }

  tryParry() {
    if (this.action !== 'idle' || this.parryCooldown > 0) return false;
    this.action = 'parry';
    this.actionDuration = 0.44;
    this.actionTimer = this.actionDuration;
    this.parryActiveTimer = 0.42;
    this.parryCooldown = 0.9;
    this.audio.playParryRaise();
    return true;
  }

  triggerPerfectParry() {
    this.perfectParryTimer = 0.35;
    this.parryCooldown = 0.15; // Refund cooldown on perfect parry!
    this.audio.playParrySuccess();
  }

  update(dt) {
    if (this.kickCooldown > 0) this.kickCooldown = Math.max(0, this.kickCooldown - dt);
    if (this.parryCooldown > 0) this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    if (this.parryActiveTimer > 0) this.parryActiveTimer = Math.max(0, this.parryActiveTimer - dt);
    if (this.perfectParryTimer > 0) this.perfectParryTimer = Math.max(0, this.perfectParryTimer - dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    this.rightArm.visible = false;
    this.leftArm.visible = false;
    this.boot.visible = false;

    if (this.action === 'idle') return;

    this.actionTimer -= dt;
    const progress = 1 - Math.max(0, this.actionTimer / this.actionDuration);

    // Hit frame triggers at 38% of swing
    if (!this.hasHitThisSwing && progress >= 0.35 && this._pendingHitCb) {
      this.hasHitThisSwing = true;
      if (this.action === 'melee') {
        const base = this.comboStep === 1 ? 38 : (this.comboStep === 2 ? 48 : 74);
        const dmg = Math.round(base * this.damageMult);
        const knock = this.comboStep === 3 ? 13 : (this.comboStep === 2 ? 4.5 : 2.5);
        this._pendingHitCb({
          damage: dmg,
          knockback: knock,
          comboStep: this.comboStep,
          heavy: this.comboStep === 3
        });
      } else if (this.action === 'kick') {
        this._pendingHitCb({
          damage: Math.round(56 * this.damageMult),
          knockback: 18,
          comboStep: 3,
          heavy: true,
          isKick: true
        });
      }
    }

    // Animate 3D CQC Viewmodels
    if (this.action === 'melee') {
      if (this.comboStep === 3) {
        // Spinning Hook Kick
        this.boot.visible = true;
        const swing = Math.sin(progress * Math.PI);
        this.boot.position.set(0.18 - swing * 0.42, -0.35 + swing * 0.24, -0.45 - swing * 0.26);
        this.boot.rotation.set(0.25, -0.5 + swing * 1.1, 0.35);
      } else {
        this.rightArm.visible = true;
        const swing = Math.sin(progress * Math.PI);
        if (this.comboStep === 1) {
          // Fast diagonal slash right-to-left
          this.rightArm.position.set(0.32 - swing * 0.48, -0.18 - swing * 0.08, -0.32 - swing * 0.28);
          this.rightArm.rotation.set(-0.2, 0.6 - swing * 1.3, 0.6);
        } else {
          // Reverse cross slash left-to-right
          this.rightArm.position.set(-0.22 + swing * 0.52, -0.2 + swing * 0.06, -0.32 - swing * 0.3);
          this.rightArm.rotation.set(-0.15, -0.7 + swing * 1.3, -0.65);
        }
      }
    } else if (this.action === 'kick') {
      this.boot.visible = true;
      const thrust = Math.sin(progress * Math.PI);
      this.boot.position.set(0.02, -0.42 + thrust * 0.26, -0.35 - thrust * 0.42);
      this.boot.rotation.set(0.35 * thrust, 0, 0);
    } else if (this.action === 'parry') {
      this.leftArm.visible = true;
      const raise = Math.min(1, progress * 3);
      this.leftArm.position.set(-0.16 + raise * 0.14, -0.24 + raise * 0.14, -0.36);
      this.leftArm.rotation.set(0.1, 0.2, -0.15);
    } else if (this.action === 'execute') {
      this.rightArm.visible = true;
      this.leftArm.visible = true;
      const slash = Math.sin(progress * Math.PI);
      this.rightArm.position.set(0.2 - slash * 0.32, -0.15, -0.35 - slash * 0.28);
      this.rightArm.rotation.set(-0.3, 0.8 - slash * 1.6, 0.4);
      this.leftArm.position.set(-0.2 + slash * 0.25, -0.18, -0.36 - slash * 0.2);
    }

    if (this.actionTimer <= 0) {
      this.action = 'idle';
      this._pendingHitCb = null;
    }
  }
};
