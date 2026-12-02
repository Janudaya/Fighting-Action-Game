// Multi-Map 3D Tactical Arena: Killhouse Yard, Neon Rooftop / Helipad & Underground Bunker
window.Game = window.Game || {};

window.Game.Arena = class TacticalArena {
  constructor(scene) {
    this.scene = scene;
    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);

    this.colliders = [];
    this.raycastMeshes = [];
    this.barrels = [];
    this.supplyCrates = [];
    this.spawnPoints = [];
    this.playerSpawn = new THREE.Vector3(0, 0, 26);
    this.halfSize = 36;
    this.currentMapId = 'killhouse';

    this._buildTextures();
    this._setupLights();
    this.loadMap('killhouse');
  }

  _buildTextures() {
    // Concrete Floor Grid
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const fctx = floorCanvas.getContext('2d');
    fctx.fillStyle = '#1e242d';
    fctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const shade = 26 + Math.floor(Math.random() * 20);
      fctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      fctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    fctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    fctx.lineWidth = 2;
    fctx.strokeRect(0, 0, 256, 256);
    fctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    fctx.beginPath();
    fctx.moveTo(128, 0); fctx.lineTo(128, 256);
    fctx.moveTo(0, 128); fctx.lineTo(256, 128);
    fctx.stroke();

    this.floorTex = new THREE.CanvasTexture(floorCanvas);
    this.floorTex.wrapS = THREE.RepeatWrapping;
    this.floorTex.wrapT = THREE.RepeatWrapping;
    this.floorTex.repeat.set(16, 16);

    // Corrugated Shipping Container Texture
    const contCanvas = document.createElement('canvas');
    contCanvas.width = 256;
    contCanvas.height = 256;
    const cctx = contCanvas.getContext('2d');
    cctx.fillStyle = '#293548';
    cctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      cctx.fillStyle = 'rgba(0,0,0,0.28)';
      cctx.fillRect(x, 0, 6, 256);
      cctx.fillStyle = 'rgba(255,255,255,0.06)';
      cctx.fillRect(x + 6, 0, 3, 256);
    }
    cctx.fillStyle = 'rgba(245, 158, 11, 0.75)';
    cctx.fillRect(0, 226, 256, 16);
    this.containerTex = new THREE.CanvasTexture(contCanvas);
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    this.scene.add(this.hemiLight);

    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    dirLight.position.set(22, 38, 16);
    dirLight.castShadow = false;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 90;
    const d = 38;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.dirLight = dirLight;
    this.scene.add(dirLight);
  }

  loadMap(mapId) {
    this.currentMapId = mapId || 'killhouse';
    while (this.mapGroup.children.length > 0) {
      this.mapGroup.remove(this.mapGroup.children[0]);
    }
    this.colliders = [];
    this.raycastMeshes = [];
    this.barrels = [];
    this.supplyCrates = [];
    this.spawnPoints = [];

    if (this.currentMapId === 'rooftop') {
      this._buildNeonRooftop();
    } else if (this.currentMapId === 'bunker') {
      this._buildUndergroundBunker();
    } else {
      this._buildKillhouse();
    }
  }

  _buildFloor(size, colorHex) {
    const floorMat = new THREE.MeshLambertMaterial({ map: this.floorTex, color: colorHex });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.mapGroup.add(floor);
    this.raycastMeshes.push(floor);
  }

  _buildKillhouse() {
    this.halfSize = 36;
    this.playerSpawn.set(0, 0, 26);
    this.scene.background = new THREE.Color(0x0b1019);
    this.scene.fog = new THREE.FogExp2(0x0b1019, 0.015);
    this.hemiLight.color.setHex(0x93c5fd);
    this.hemiLight.intensity = 0.85;
    this.dirLight.intensity = 0.9;

    this._buildFloor(76, 0xffffff);

    const wallMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b, emissive: 0x78350f });
    const S = this.halfSize;

    this._addBox(0, 4, -S, 74, 8, 2, wallMat);
    this._addBox(0, 4, S, 74, 8, 2, wallMat);
    this._addBox(-S, 4, 0, 2, 8, 74, wallMat);
    this._addBox(S, 4, 0, 2, 8, 74, wallMat);
    this._addDecorBox(0, 7.6, -S + 1.05, 70, 0.22, 0.1, trimMat);
    this._addDecorBox(0, 7.6, S - 1.05, 70, 0.22, 0.1, trimMat);

    const contBlueMat = new THREE.MeshLambertMaterial({ map: this.containerTex, color: 0x3b82f6 });
    const contRustMat = new THREE.MeshLambertMaterial({ map: this.containerTex, color: 0x9a3412 });
    const contSlateMat = new THREE.MeshLambertMaterial({ map: this.containerTex, color: 0x475569 });
    const concreteMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x334155 });

    // Central Platform & Ramps
    this._addBox(0, 1.0, 0, 10, 2.0, 10, steelMat);
    this._addBox(0, 0.5, -6.5, 4.4, 1.0, 3.0, concreteMat);
    this._addBox(0, 0.5, 6.5, 4.4, 1.0, 3.0, concreteMat);
    this._addBox(-3.6, 2.6, 0, 0.7, 1.2, 4.5, concreteMat);
    this._addBox(3.6, 2.6, 0, 0.7, 1.2, 4.5, concreteMat);

    // Containers
    this._addBox(-16, 1.8, -12, 8, 3.6, 3.2, contBlueMat);
    this._addBox(16, 1.8, 12, 8, 3.6, 3.2, contRustMat);
    this._addBox(-15, 1.8, 15, 3.2, 3.6, 8, contSlateMat);
    this._addBox(15, 1.8, -15, 3.2, 3.6, 8, contBlueMat);
    this._addBox(-24, 1.8, 0, 4, 3.6, 8, contRustMat);
    this._addBox(-20.8, 0.9, -2.5, 2.4, 1.8, 2.4, concreteMat);
    this._addBox(-20.8, 1.8, 0.2, 2.4, 3.6, 2.4, concreteMat);

    // Barriers
    const barriers = [
      [-8, -12, 4.2, 1.35, 0.9], [8, 12, 4.2, 1.35, 0.9],
      [-10, 6, 0.9, 1.35, 4.2], [10, -6, 0.9, 1.35, 4.2],
      [0, -22, 6.0, 1.45, 1.0], [0, 22, 6.0, 1.45, 1.0],
      [-23, -22, 2.4, 4.5, 2.4], [23, 22, 2.4, 4.5, 2.4],
      [23, -22, 2.4, 4.5, 2.4], [-23, 22, 2.4, 4.5, 2.4]
    ];
    for (const [x, z, w, h, d] of barriers) this._addBox(x, h / 2, z, w, h, d, concreteMat);
    for (let z = -20; z <= 20; z += 20) this._addDecorBox(0, 11.5, z, 68, 0.5, 0.7, steelMat);

    [[-11, -9], [11, 9], [-12, 13], [12, -13], [0, -16], [0, 16], [-20, -10], [20, 10]].forEach(([x, z], i) => this._spawnBarrel(x, z, i));
    this._spawnSupplyCrate(-22, 14);
    this._spawnSupplyCrate(22, -14);

    this.spawnPoints = [
      new THREE.Vector3(-28, 0, -28), new THREE.Vector3(28, 0, -28),
      new THREE.Vector3(-28, 0, 28), new THREE.Vector3(28, 0, 28),
      new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, 30),
      new THREE.Vector3(-30, 0, 0), new THREE.Vector3(30, 0, 0)
    ];
  }

  _buildNeonRooftop() {
    this.halfSize = 38;
    this.playerSpawn.set(0, 0, 28);
    this.scene.background = new THREE.Color(0x040712);
    this.scene.fog = new THREE.FogExp2(0x040712, 0.011);
    this.hemiLight.color.setHex(0x67e8f9);
    this.hemiLight.intensity = 0.9;
    this.dirLight.intensity = 0.85;

    this._buildFloor(80, 0x94a3b8);

    const parapetMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const deckMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const hvacMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const cyanNeon = new THREE.MeshLambertMaterial({ color: 0x22d3ee, emissive: 0x0891b2 });
    const pinkNeon = new THREE.MeshLambertMaterial({ color: 0xe879f9, emissive: 0xa21caf });
    const skyTowerMat = new THREE.MeshLambertMaterial({ color: 0x0b1324 });

    // Low Parapet Walls around Rooftop Edge
    const S = this.halfSize;
    this._addBox(0, 1.1, -S, 78, 2.2, 1.6, parapetMat);
    this._addBox(0, 1.1, S, 78, 2.2, 1.6, parapetMat);
    this._addBox(-S, 1.1, 0, 1.6, 2.2, 78, parapetMat);
    this._addBox(S, 1.1, 0, 1.6, 2.2, 78, parapetMat);

    // Neon Perimeter Strips
    this._addDecorBox(0, 2.25, -S + 0.7, 74, 0.14, 0.14, cyanNeon);
    this._addDecorBox(0, 2.25, S - 0.7, 74, 0.14, 0.14, pinkNeon);
    this._addDecorBox(-S + 0.7, 2.25, 0, 0.14, 0.14, 74, cyanNeon);
    this._addDecorBox(S - 0.7, 2.25, 0, 0.14, 0.14, 74, pinkNeon);

    // Distant Night Skyline Towers (atmospheric background)
    const towers = [
      [-62, -55, 14, 52, 14], [62, -52, 16, 60, 16], [0, -68, 20, 68, 16],
      [-66, 24, 15, 48, 15], [64, 30, 18, 56, 16], [-56, 62, 16, 44, 14], [55, 64, 15, 50, 15]
    ];
    for (const [x, z, w, h, d] of towers) {
      this._addDecorBox(x, h / 2 - 28, z, w, h, d, skyTowerMat);
      this._addDecorBox(x, h - 28, z, w * 0.8, 0.4, d * 0.8, (x + z) > 0 ? cyanNeon : pinkNeon);
    }

    // Central Raised Helipad + Neon "H"
    this._addBox(0, 0.45, 0, 14, 0.9, 14, deckMat);
    this._addBox(0, 0.22, -8.2, 5, 0.45, 2.6, hvacMat);
    this._addBox(0, 0.22, 8.2, 5, 0.45, 2.6, hvacMat);
    this._addDecorBox(-2.2, 0.93, 0, 0.55, 0.06, 5.2, cyanNeon);
    this._addDecorBox(2.2, 0.93, 0, 0.55, 0.06, 5.2, cyanNeon);
    this._addDecorBox(0, 0.93, 0, 4.4, 0.06, 0.55, cyanNeon);

    // Elevated Sniper Catwalks (West & East Flanks)
    this._addBox(-24, 1.6, 0, 4.5, 3.2, 26, deckMat);
    this._addBox(-24, 0.8, 15.2, 3.2, 1.6, 4.4, hvacMat);
    this._addBox(-24, 0.8, -15.2, 3.2, 1.6, 4.4, hvacMat);
    this._addBox(24, 1.6, 0, 4.5, 3.2, 26, deckMat);
    this._addBox(24, 0.8, 15.2, 3.2, 1.6, 4.4, hvacMat);
    this._addBox(24, 0.8, -15.2, 3.2, 1.6, 4.4, hvacMat);

    // Rooftop HVAC Cover Units along Sniper Lanes
    const hvacs = [
      [-12, -16, 4.2, 1.8, 3.2], [12, 16, 4.2, 1.8, 3.2],
      [-12, 16, 3.5, 1.5, 3.0], [12, -16, 3.5, 1.5, 3.0],
      [0, -24, 5.5, 1.5, 1.4], [0, 24, 5.5, 1.5, 1.4]
    ];
    for (const [x, z, w, h, d] of hvacs) this._addBox(x, h / 2, z, w, h, d, hvacMat);

    [[-8, -12], [8, 12], [-16, 0], [16, 0], [0, -18], [0, 18]].forEach(([x, z], i) => this._spawnBarrel(x, z, i));
    this._spawnSupplyCrate(-24, 0);
    this._spawnSupplyCrate(24, 0);

    this.spawnPoints = [
      new THREE.Vector3(-30, 0, -30), new THREE.Vector3(30, 0, -30),
      new THREE.Vector3(-30, 0, 30), new THREE.Vector3(30, 0, 30),
      new THREE.Vector3(0, 0, -32), new THREE.Vector3(0, 0, 32),
      new THREE.Vector3(-16, 0, -24), new THREE.Vector3(16, 0, 24)
    ];
  }

  _buildUndergroundBunker() {
    this.halfSize = 28;
    this.playerSpawn.set(0, 0, 22);
    this.scene.background = new THREE.Color(0x09070a);
    this.scene.fog = new THREE.FogExp2(0x09070a, 0.028);
    this.hemiLight.color.setHex(0xfdba74);
    this.hemiLight.intensity = 0.8;
    this.dirLight.intensity = 0.75;

    this._buildFloor(60, 0x6b7280);

    const bunkerWall = new THREE.MeshLambertMaterial({ color: 0x27272a });
    const concreteMat = new THREE.MeshLambertMaterial({ color: 0x3f3f46 });
    const ceilingMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
    const alertMat = new THREE.MeshLambertMaterial({ color: 0xf97316, emissive: 0xc2410c });

    const S = this.halfSize;
    this._addBox(0, 3.2, -S, 58, 6.4, 2, bunkerWall);
    this._addBox(0, 3.2, S, 58, 6.4, 2, bunkerWall);
    this._addBox(-S, 3.2, 0, 2, 6.4, 58, bunkerWall);
    this._addBox(S, 3.2, 0, 2, 6.4, 58, bunkerWall);

    // Enclosed Bunker Ceiling Slab + Emergency Light Strips
    this._addDecorBox(0, 6.3, 0, 56, 0.4, 56, ceilingMat);
    for (let z = -18; z <= 18; z += 12) {
      this._addDecorBox(0, 6.05, z, 42, 0.12, 0.4, alertMat);
    }

    // Tight CQC Corridors & Reinforced Pillars (low central entry cover for clear spawn sightline)
    const partitions = [
      [-10, -10, 1.4, 4.6, 11], [10, 10, 1.4, 4.6, 11],
      [10, -10, 1.4, 4.6, 11], [-10, 10, 1.4, 4.6, 11],
      [0, -17, 10, 1.35, 1.2], [0, 17, 10, 1.35, 1.2],
      [-19, 0, 7, 4.6, 1.4], [19, 0, 7, 4.6, 1.4],
      [0, 0, 3.2, 4.6, 3.2],
      [-5, 0, 1.8, 1.35, 1.2], [5, 0, 1.8, 1.35, 1.2]
    ];
    for (const [x, z, w, h, d] of partitions) this._addBox(x, h / 2, z, w, h, d, concreteMat);

    [[-6, -6], [6, 6], [-6, 6], [6, -6], [-16, -16], [16, 16]].forEach(([x, z], i) => this._spawnBarrel(x, z, i));
    this._spawnSupplyCrate(-21, -21);
    this._spawnSupplyCrate(21, 21);

    this.spawnPoints = [
      new THREE.Vector3(-22, 0, -22), new THREE.Vector3(22, 0, -22),
      new THREE.Vector3(-22, 0, 22), new THREE.Vector3(22, 0, 22),
      new THREE.Vector3(0, 0, -23), new THREE.Vector3(-22, 0, 0),
      new THREE.Vector3(22, 0, 0)
    ];
  }

  _addBox(x, y, z, w, h, d, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.mapGroup.add(mesh);
    this.raycastMeshes.push(mesh);
    this.colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2,
      mesh
    });
    return mesh;
  }

  _addDecorBox(x, y, z, w, h, d, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    this.mapGroup.add(mesh);
    return mesh;
  }

  _spawnBarrel(x, z, id) {
    const group = new THREE.Group();
    group.position.set(x, 0.7, z);

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const bandMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x422006 });

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 14), bodyMat);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.18, 14), bandMat);
    group.add(cyl, band);

    this.mapGroup.add(group);
    const barrel = {
      id,
      mesh: group,
      hitMesh: cyl,
      x, z,
      hp: 40,
      alive: true,
      respawnTimer: 0
    };
    cyl.userData.barrel = barrel;
    this.raycastMeshes.push(cyl);
    this.barrels.push(barrel);
  }

  _spawnSupplyCrate(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0.45, z);
    const crateMat = new THREE.MeshLambertMaterial({ color: 0x0f766e });
    const glowMat = new THREE.MeshLambertMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), crateMat);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.84), glowMat);
    strip.position.y = 0.2;
    group.add(box, strip);
    this.mapGroup.add(group);
    this.supplyCrates.push({ mesh: group, x, z, cooldown: 0 });
  }

  update(dt, time) {
    for (const b of this.barrels) {
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.alive = true;
          b.hp = 40;
          b.mesh.visible = true;
        }
      }
    }
    for (const c of this.supplyCrates) {
      if (c.cooldown > 0) c.cooldown -= dt;
      c.mesh.visible = c.cooldown <= 0;
      c.mesh.rotation.y = Math.sin(time * 1.4) * 0.15;
    }
  }

  getSupportHeight(x, z, currentFeetY) {
    let supportY = 0;
    const r = 0.42;
    for (const c of this.colliders) {
      if (
        x + r > c.minX && x - r < c.maxX &&
        z + r > c.minZ && z - r < c.maxZ
      ) {
        if (c.maxY <= currentFeetY + 0.65 && c.maxY > supportY) {
          supportY = c.maxY;
        }
      }
    }
    return supportY;
  }

  resolveHorizontal(pos, radius = 0.48, feetY = 0) {
    const limit = this.halfSize - 1.3;
    pos.x = Math.max(-limit, Math.min(limit, pos.x));
    pos.z = Math.max(-limit, Math.min(limit, pos.z));

    for (const c of this.colliders) {
      if (c.maxY <= feetY + 0.55 || c.minY >= feetY + 1.8) continue;
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - c.minX);
          const penRight = Math.abs(c.maxX - pos.x);
          const penFront = Math.abs(pos.z - c.minZ);
          const penBack = Math.abs(c.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = c.minX - radius;
          else if (minPen === penRight) pos.x = c.maxX + radius;
          else if (minPen === penFront) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }

    for (const b of this.barrels) {
      if (!b.alive) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const minD = radius + 0.48;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        pos.x += (dx / d) * (minD - d);
        pos.z += (dz / d) * (minD - d);
      }
    }
  }
};
