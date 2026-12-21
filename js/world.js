import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const SILENT_AUDIO_BANDS = { bass: 0, mid: 0, high: 0, peak: 0 };

/* Christmas Dreamscape — rebuilt scene.
   The tree is assembled from tapered boughs and instanced fir needles instead of stacked cones.
   Aurora, atmospheric layers, snow banks and distant silhouettes add depth without heavy post FX. */
export function createWorld(
  container,
  onGift,
  onMemory = () => {},
  onFinale = () => {},
  getAudioBands = () => SILENT_AUDIO_BANDS
) {  
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071426);
  scene.fog = new THREE.FogExp2(0x09182a, 0.0095);

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 260);
  camera.position.set(0, 7.8, 23.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.35 : 1.7));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  // Restrained cinematic bloom: only high-energy lights should glow.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.48, 0.84);
  composer.addPass(bloom);

  scene.add(new THREE.HemisphereLight(0x9bbce0, 0x172331, 1.45));
  const moon = new THREE.DirectionalLight(0xc4dcff, 2.35);
  moon.position.set(-13, 22, 12); moon.castShadow = true;
  moon.shadow.mapSize.set(1536, 1536);
  moon.shadow.camera.left = -22; moon.shadow.camera.right = 22;
  moon.shadow.camera.top = 22; moon.shadow.camera.bottom = -22;
  moon.shadow.bias = -0.00018;
  scene.add(moon);
  const warmFill = new THREE.PointLight(0xffbd72, 38, 25, 2);
  warmFill.position.set(0, 3.2, 1.5); scene.add(warmFill);

  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshPhysicalMaterial({
      color: 0xd9e4ed,
      roughness: .72,
      clearcoat: .18,
      clearcoatRoughness: .62
    })
  );
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.42; ground.receiveShadow = true; scene.add(ground);

  const snowReflectionMaterial = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uBass; void main(){ vec2 p=(vUv-.5)*2.; float glow=exp(-dot(p,p)*3.8); float shimmer=.92+.08*sin(uTime*1.4+p.x*5.); vec3 gold=vec3(.82,.61,.32); vec3 ice=vec3(.28,.55,.72); vec3 color=mix(gold,ice,.24+.12*sin(uTime*.35)); gl_FragColor=vec4(color,glow*(.08+uBass*.07)*shimmer); }`,
    uniforms: { uTime: { value: 0 }, uBass: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const snowReflection = new THREE.Mesh(new THREE.PlaneGeometry(15, 11), snowReflectionMaterial);
  snowReflection.rotation.x = -Math.PI / 2;
  snowReflection.position.set(0, -.405, -4.5);
  scene.add(snowReflection);

  // Soft rolling snow banks break the flat horizon.
  for (let i = 0; i < 8; i++) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat(i % 2 ? 0xdce8f0 : 0xe8eef2, .96));
    mound.scale.set(8 + (i % 3) * 3, .7 + (i % 2) * .35, 3.5 + (i % 4));
    mound.position.set((i - 3.5) * 7.2, -.35, -17 - (i % 3) * 5);
    mound.receiveShadow = true; scene.add(mound);
  }

  // Distant mountain silhouettes.
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x172b40, roughness: 1, flatShading: true });
  for (let i = 0; i < 13; i++) {
    const h = 7 + (i % 5) * 2.2;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(5 + (i % 3), h, 5), ridgeMat);
    peak.position.set(-43 + i * 7.3, h * .48 - .2, -43 - (i % 4) * 2);
    peak.rotation.y = i * .73; scene.add(peak);
  }

  // Aurora ribbons: shader-based color gradients and slow flowing waves.
  const auroraGroup = new THREE.Group(); scene.add(auroraGroup);
  const auroraVertex = `varying vec2 vUv; uniform float uTime; uniform float uBass; void main(){ vUv=uv; vec3 p=position; float energy=1.+uBass*.38; p.y += (sin(p.x*1.7+uTime*.22)*.42 + sin(p.x*3.1-uTime*.13)*.16)*energy; p.z += cos(p.x*1.2+uTime*.16)*.45; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
  const auroraFragment = `varying vec2 vUv; uniform float uTime; uniform float uMid; uniform vec3 uColor; void main(){ float edge=smoothstep(0.,.18,vUv.y)*(1.-smoothstep(.72,1.,vUv.y)); float wave=.72+.28*sin(vUv.x*15.+uTime*.45+vUv.y*5.); float bands=.72+.28*cos(vUv.x*27.-uTime*.28); vec3 c=mix(uColor,vec3(.35,.72,.83),vUv.x*.42); float a=edge*wave*bands*(.28+uMid*.11); gl_FragColor=vec4(c,a); }`;
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(46, 8 + i * 1.7, 90, 12);
    const material = new THREE.ShaderMaterial({
      vertexShader: auroraVertex, fragmentShader: auroraFragment,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uColor: { value: new THREE.Color([0x36b98b, 0x4b9fe8, 0x8c74c8][i]) }
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    const ribbon = new THREE.Mesh(geo, material);
    ribbon.position.set(-3 + i * 1.5, 15.5 + i * 1.35, -36 - i * 2.5);
    ribbon.rotation.x = -.12 - i * .025; ribbon.rotation.z = -.13 + i * .1;
    ribbon.userData.shader = material; auroraGroup.add(ribbon);
  }

  // Fine star field with a few larger glints.
  const starCount = 620, starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - .5) * 110;
    starPos[i * 3 + 1] = 8 + Math.random() * 30;
    starPos[i * 3 + 2] = -18 - Math.random() * 65;
  }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xddeaff, size: .095, transparent: true, opacity: .78, sizeAttenuation: true }));
  scene.add(starField);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shootingStars = [];
  const shootingStarCount = innerWidth < 700 ? 1 : 2;
  for (let index = 0; index < shootingStarCount; index += 1) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const material = new THREE.LineBasicMaterial({
      color: index ? 0xd6e8f6 : 0xffe6b7,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const line = new THREE.Line(geometry, material);
    line.visible = false;
    scene.add(line);
    shootingStars.push({
      line,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      elapsed: 0,
      duration: 0,
      active: false
    });
  }
  let shootingStarTimer = 2.5;

  function launchShootingStar(star) {
    star.start.set(
      (Math.random() - .5) * 70,
      16 + Math.random() * 20,
      -32 - Math.random() * 28
    );
    star.end.set(
      star.start.x - 8 - Math.random() * 12,
      star.start.y - 3 - Math.random() * 6,
      star.start.z
    );
    star.elapsed = 0;
    star.duration = .75 + Math.random() * .45;
    star.active = true;
    star.line.visible = true;
  }

  function updateShootingStars(dt) {
    if (reducedMotion) return;
    shootingStarTimer -= dt;
    if (shootingStarTimer <= 0) {
      const available = shootingStars.find((star) => !star.active);
      if (available) launchShootingStar(available);
      shootingStarTimer = 3.2 + Math.random() * 4.8;
    }

    shootingStars.forEach((star) => {
      if (!star.active) return;
      star.elapsed += dt;
      const progress = Math.min(star.elapsed / star.duration, 1);
      const tailProgress = Math.max(0, progress - .2);
      const positions = star.line.geometry.attributes.position.array;
      positions[0] = THREE.MathUtils.lerp(star.start.x, star.end.x, tailProgress);
      positions[1] = THREE.MathUtils.lerp(star.start.y, star.end.y, tailProgress);
      positions[2] = star.start.z;
      positions[3] = THREE.MathUtils.lerp(star.start.x, star.end.x, progress);
      positions[4] = THREE.MathUtils.lerp(star.start.y, star.end.y, progress);
      positions[5] = star.start.z;
      star.line.geometry.attributes.position.needsUpdate = true;
      star.line.material.opacity = Math.sin(progress * Math.PI) * .8;
      if (progress >= 1) {
        star.active = false;
        star.line.visible = false;
        star.line.material.opacity = 0;
      }
    });
  }

  // Main fir tree: tapered trunk, layered woody boughs, dense instanced needles and snow caps.
  const tree = new THREE.Group(); tree.position.set(0, 0, -8); scene.add(tree);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.23, .43, 8.5, 12), mat(0x493326, .95));
  trunk.position.y = 3.6; trunk.castShadow = true; tree.add(trunk);
  const barkRings = mat(0x71513a, .92);
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.27 + i * .018, .025, 5, 18), barkRings);
    ring.rotation.x = Math.PI / 2; ring.position.y = .55 + i * .92; tree.add(ring);
  }

  const branchMat = [mat(0x123d30, .9), mat(0x174a38, .88), mat(0x1b513d, .9)];
  const snowMat = mat(0xeaf1f4, .98);
  const needleGeo = new THREE.ConeGeometry(.035, .48, 5, 1);
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x245b43, roughness: .82, vertexColors: true });
  const needleCapacity = 24000;
  const needles = new THREE.InstancedMesh(needleGeo, needleMat, needleCapacity);
  needles.castShadow = false; needles.receiveShadow = true;
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  let needleIndex = 0;
  const branchTiers = 12;
  for (let tier = 0; tier < branchTiers; tier++) {
    const y = .72 + tier * .64;
    const radius = 3.72 * Math.pow(1 - tier / 13.2, 1.08) + .10;
    const branchCount = Math.max(7, 15 - Math.floor(tier * .55));
    for (let b = 0; b < branchCount; b++) {
      const angle = b / branchCount * Math.PI * 2 + tier * .39;
      const length = radius * (.88 + Math.random() * .12);
      const start = new THREE.Vector3(Math.cos(angle) * .12, y, Math.sin(angle) * .12);
      const mid = new THREE.Vector3(Math.cos(angle) * length * .58, y - .13, Math.sin(angle) * length * .58);
      const end = new THREE.Vector3(Math.cos(angle) * length, y - .48 - radius * .12, Math.sin(angle) * length);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 7, .075 * (1 - tier * .055), 5, false), branchMat[tier % 3]);
      branch.castShadow = true; tree.add(branch);
      // Secondary branchlets, each with small sprays of needles.
      for (let s = 0; s < 3; s++) {
        const t = .28 + s * .22;
        const p = curve.getPoint(t);
        const side = (s % 2 ? 1 : -1) * (.38 + radius * .08);
        const twigEnd = new THREE.Vector3(p.x + Math.cos(angle + side) * side, p.y - .12, p.z + Math.sin(angle + side) * side);
        const twigCurve = new THREE.QuadraticBezierCurve3(p, new THREE.Vector3((p.x + twigEnd.x) / 2, p.y + .05, (p.z + twigEnd.z) / 2), twigEnd);
        tree.add(new THREE.Mesh(new THREE.TubeGeometry(twigCurve, 4, .035, 4, false), branchMat[(tier + 1) % 3]));
      }
      // Needle sprays distributed along the bough, fanning around its axis.
      for (let n = 0; n < 150 && needleIndex < needleCapacity; n++) {
        const t = .12 + Math.random() * .88;
        const p = curve.getPoint(t);
        const spread = .16 + t * .48;
        const sideAngle = Math.random() * Math.PI * 2;
        const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
        const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
        p.addScaledVector(tangent, Math.cos(sideAngle) * spread * .34);
        p.addScaledVector(radial, Math.sin(sideAngle) * spread * .34);
        p.y += (Math.random() - .5) * spread * .7;
        dummy.position.copy(p);
        const dir = new THREE.Vector3(Math.cos(angle) * .8 + (Math.random() - .5) * .7, -.3 + Math.random() * .5, Math.sin(angle) * .8 + (Math.random() - .5) * .7).normalize();
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        dummy.rotateY(Math.random() * Math.PI * 2);
        const scale = .72 + Math.random() * .88;
        dummy.scale.set(.42 + Math.random() * .42, scale, .42 + Math.random() * .42);
        dummy.updateMatrix(); needles.setMatrixAt(needleIndex, dummy.matrix);
        color.setHSL(.345 + Math.random() * .055, .48 + Math.random() * .22, .14 + Math.random() * .16);
        needles.setColorAt(needleIndex, color); needleIndex++;
      }
      // Snow rests on the upper edge of each bough as broken, organic patches.
      if (b % 2 === 0) {
        for (let patch = 0; patch < 2; patch++) {
          const t = .48 + patch * .2, p = curve.getPoint(t);
          const snowCap = new THREE.Mesh(new THREE.SphereGeometry(.34 + radius * .035, 9, 6), snowMat);
          snowCap.scale.set(1.35, .18, .7); snowCap.position.copy(p); snowCap.position.y += .12;
          snowCap.position.x += Math.cos(angle) * .13; snowCap.position.z += Math.sin(angle) * .13;
          snowCap.rotation.y = angle; tree.add(snowCap);
        }
      }
    }
  }
  needles.count = needleIndex; tree.add(needles);

  // Tree tip and subtle warm star bloom.
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5; const r = i % 2 === 0 ? .58 : .25; const x = Math.cos(a) * r, y = Math.sin(a) * r; i === 0 ? starShape.moveTo(x, y) : starShape.lineTo(x, y); }
  starShape.closePath();
  const starGeo3D = new THREE.ExtrudeGeometry(starShape, { depth: .12, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .045, bevelThickness: .045 });
  starGeo3D.center();
  const star = new THREE.Mesh(starGeo3D, new THREE.MeshPhysicalMaterial({ color: 0xffe6ae, emissive: 0xffb83f, emissiveIntensity: 2.6, metalness: .68, roughness: .2, clearcoat: 1 }));
  star.position.y = 8.15; star.castShadow = true; tree.add(star);
  const starLight = new THREE.PointLight(0xffcf80, 32, 15, 2); starLight.position.copy(star.position); tree.add(starLight);

  // Delicate spiral light strand with restrained, jewel-like bulbs.
  const strandPoints = [];
  for (let i = 0; i <= 220; i++) {
    const t = i / 220, y = .8 + t * 6.95, r = 3.62 * (1 - t * .88);
    const a = t * Math.PI * 2 * 5.4;
    strandPoints.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const strand = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strandPoints), 260, .018, 5, false), mat(0x927d55, .5, .55));
  tree.add(strand);
  const bulbColors = [0xffd18a, 0xd95a54, 0x8fc9d8, 0xffe6b1];
  const lightPulses = [];
  for (let i = 0; i < 86; i++) {
    const t = i / 86, y = .85 + t * 6.8, r = 3.62 * (1 - t * .88), a = t * Math.PI * 2 * 5.4;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.065, 10, 8), new THREE.MeshBasicMaterial({ color: bulbColors[i % bulbColors.length] }));
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r); bulb.userData.phase = i * .37; tree.add(bulb);
    if (i % 8 === 0) { const glow = new THREE.PointLight(0xffc879, 2.8, 3.2, 2); glow.position.copy(bulb.position); tree.add(glow); lightPulses.push({ light: glow, phase: i * .51 }); }
  }

  // Ornaments are fewer, larger and placed deliberately at visible branch tips.
  const ornamentMats = [
    new THREE.MeshPhysicalMaterial({ color: 0x9f2935, metalness: .78, roughness: .2, clearcoat: 1 }),
    new THREE.MeshPhysicalMaterial({ color: 0xd5b16c, metalness: .82, roughness: .17, clearcoat: 1 }),
    new THREE.MeshPhysicalMaterial({ color: 0x9db8c2, metalness: .72, roughness: .18, clearcoat: 1 })
  ];
  for (let i = 0; i < 24; i++) {
    const y = 1.3 + (i % 8) * .78, r = 3.28 * (1 - (y - 1.3) / 9.2), a = i * 2.399;
    const ornament = new THREE.Mesh(new THREE.SphereGeometry(.16 + (i % 3) * .025, 18, 14), ornamentMats[i % 3]);
    ornament.position.set(Math.cos(a) * r, y, Math.sin(a) * r); ornament.castShadow = true; tree.add(ornament);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .08, 8), mat(0xd9bd80, .3, .8));
    cap.position.copy(ornament.position); cap.position.y += .17; tree.add(cap);
  }


// ============================================
// PERSONAL MEMORY PHOTO ORNAMENTS
// Keep all gallery memories represented on the Christmas tree.
// ============================================

const PHOTO_COUNT = 12;
const photoLoader = new THREE.TextureLoader();
const photoTargets = [];
const photoTextures = [];

function createPhotoPlaceholder(index) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;

  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, 512, 640);
  gradient.addColorStop(0, '#173d32');
  gradient.addColorStop(1, '#071c19');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 640);

  ctx.strokeStyle = '#d6b778';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, 468, 596);

  ctx.fillStyle = '#f1d9a5';
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px Georgia';
  ctx.fillText('YOUR PHOTO', 256, 290);

  ctx.font = '30px Georgia';
  ctx.fillText(String(index + 1).padStart(2, '0'), 256, 355);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  photoTextures.push(texture);

  return texture;
}

function createPhotoMaterial(index, frameAspect) {
  const placeholder = createPhotoPlaceholder(index);

  const material = new THREE.MeshBasicMaterial({
    map: placeholder,
    side: THREE.DoubleSide,
    toneMapped: false
  });

  const filename =
    `./images/memory-${String(index + 1).padStart(2, '0')}.jpg`;

  photoLoader.load(
    filename,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

      // Crop image to fit its frame without stretching.
      const imageAspect =
        texture.image.width / texture.image.height;

      if (imageAspect > frameAspect) {
        texture.repeat.x = frameAspect / imageAspect;
      } else {
        texture.repeat.y = imageAspect / frameAspect;
      }

      texture.offset.x = (1 - texture.repeat.x) / 2;
      texture.offset.y = (1 - texture.repeat.y) / 2;

      texture.needsUpdate = true;

      material.map = texture;
      material.needsUpdate = true;

      photoTextures.push(texture);
    },
    undefined,
    () => {
      console.warn(`Không tìm thấy ảnh: ${filename}`);
    }
  );

  return material;
}

const goldPhotoMaterial = new THREE.MeshStandardMaterial({
  color: 0xd9b978,
  metalness: 0.82,
  roughness: 0.23
});

const darkPhotoMaterial = new THREE.MeshStandardMaterial({
  color: 0x15382e,
  metalness: 0.35,
  roughness: 0.38
});

for (let i = 0; i < PHOTO_COUNT; i++) {
  const photoRoot = new THREE.Group();

  const isRound = i % 2 === 0;

  // Distribute photos around different tree levels.
  const y = 1.45 + (i % 5) * 1.12;

  const treeRadius =
    3.72 * Math.pow(1 - y / 8.5, 1.08) + 0.1;

  const radius = treeRadius + 0.24;

  const angle =
    (i / PHOTO_COUNT) * Math.PI * 2 + 0.18;

  photoRoot.position.set(
    Math.sin(angle) * radius,
    y,
    Math.cos(angle) * radius
  );

  // Face each frame outward from the tree.
  photoRoot.rotation.y = angle;

  // Slight variation makes the arrangement less mechanical.
  photoRoot.rotation.z = Math.sin(i * 2.1) * 0.07;

  let imageMesh;

  if (isRound) {
    // Circular photo ornament.
    const backing = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 48),
      darkPhotoMaterial
    );

    backing.position.z = -0.035;
    photoRoot.add(backing);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.435, 0.045, 10, 64),
      goldPhotoMaterial
    );

    photoRoot.add(goldRing);

    const imageMaterial = createPhotoMaterial(i, 1);

    imageMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.385, 48),
      imageMaterial
    );

    imageMesh.position.z = 0.012;
    photoRoot.add(imageMesh);

  } else {
    // Rectangular photo ornament.
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(0.79, 1.02, 0.075),
      darkPhotoMaterial
    );

    backing.position.z = -0.025;
    photoRoot.add(backing);

    const imageMaterial = createPhotoMaterial(i, 0.72 / 0.9);

    imageMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.9),
      imageMaterial
    );

    imageMesh.position.z = 0.022;
    photoRoot.add(imageMesh);

    // Champagne-gold frame edges.
    const edges = [
      [0, 0.475, 0.79, 0.045],
      [0, -0.475, 0.79, 0.045],
      [-0.375, 0, 0.045, 1.0],
      [0.375, 0, 0.045, 1.0]
    ];

    edges.forEach(([x, y, w, h]) => {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 0.045),
        goldPhotoMaterial
      );

      edge.position.set(x, y, 0.025);
      photoRoot.add(edge);
    });
  }

  // Small hanging loop.
  const loop = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.018, 8, 24),
    goldPhotoMaterial
  );

  loop.position.y = isRound ? 0.49 : 0.56;
  photoRoot.add(loop);

  // Metadata used by raycasting.
  photoRoot.userData.memoryIndex = i;
  imageMesh.userData.memoryIndex = i;

  photoTargets.push(imageMesh);

  // Add to the existing tree, not directly to the scene.
  tree.add(photoRoot);
}

  // Floating warm motes create scale and a little magical depth around the tree.
  const moteCount = innerWidth < 700 ? 70 : 140;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = Math.random() * Math.PI * 2, r = 3.8 + Math.random() * 5.5;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = .5 + Math.random() * 8;
    motePositions[i * 3 + 2] = -8 + Math.sin(a) * r;
    motePhases[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xffd99b, size: .095, transparent: true, opacity: .72, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(motes);

  const particleLayers = [];
  const particleColor = new THREE.Color();

  function createParticleLayer(name, count, size, gravity = 0) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseColors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const starts = new Float32Array(count * 3);
    const targets = new Float32Array(count * 3);
    const life = new Float32Array(count);
    const lifetime = new Float32Array(count);
    const formation = new Uint8Array(count);

    for (let index = 0; index < count; index += 1) positions[index * 3 + 1] = -1000;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size,
      vertexColors: true,
      transparent: true,
      opacity: .92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    const points = new THREE.Points(geometry, material);
    points.name = name;
    scene.add(points);

    const layer = {
      count,
      cursor: 0,
      gravity,
      positions,
      colors,
      baseColors,
      velocities,
      starts,
      targets,
      life,
      lifetime,
      formation,
      geometry,
      material
    };
    particleLayers.push(layer);
    return layer;
  }

  function spawnParticle(layer, x, y, z, vx, vy, vz, duration, colorHex, target = null) {
    for (let offset = 0; offset < layer.count; offset += 1) {
      const index = (layer.cursor + offset) % layer.count;
      if (layer.life[index] > 0) continue;

      const point = index * 3;
      layer.cursor = (index + 1) % layer.count;
      layer.positions[point] = x;
      layer.positions[point + 1] = y;
      layer.positions[point + 2] = z;
      layer.velocities[point] = vx;
      layer.velocities[point + 1] = vy;
      layer.velocities[point + 2] = vz;
      layer.starts[point] = x;
      layer.starts[point + 1] = y;
      layer.starts[point + 2] = z;
      layer.life[index] = duration;
      layer.lifetime[index] = duration;
      layer.formation[index] = target ? 1 : 0;
      if (target) {
        layer.targets[point] = target.x;
        layer.targets[point + 1] = target.y;
        layer.targets[point + 2] = target.z;
      }

      particleColor.setHex(colorHex);
      layer.baseColors[point] = particleColor.r;
      layer.baseColors[point + 1] = particleColor.g;
      layer.baseColors[point + 2] = particleColor.b;
      layer.colors[point] = particleColor.r;
      layer.colors[point + 1] = particleColor.g;
      layer.colors[point + 2] = particleColor.b;
      return index;
    }

    return -1;
  }

  function updateParticleLayers(dt) {
    particleLayers.forEach((layer) => {
      const { positions, velocities, colors, baseColors, life, lifetime, formation, starts, targets } = layer;
      for (let index = 0; index < layer.count; index += 1) {
        if (life[index] <= 0) continue;
        const point = index * 3;
        life[index] = Math.max(0, life[index] - dt);
        if (life[index] === 0) {
          positions[point + 1] = -1000;
          colors[point] = 0;
          colors[point + 1] = 0;
          colors[point + 2] = 0;
          formation[index] = 0;
          continue;
        }

        const age = lifetime[index] - life[index];
        if (formation[index]) {
          const progress = Math.min(1, age / 1.15);
          positions[point] = THREE.MathUtils.lerp(starts[point], targets[point], progress);
          positions[point + 1] = THREE.MathUtils.lerp(starts[point + 1], targets[point + 1], progress);
          positions[point + 2] = THREE.MathUtils.lerp(starts[point + 2], targets[point + 2], progress);
          if (progress >= 1) formation[index] = 0;
        } else {
          velocities[point + 1] -= layer.gravity * dt;
          positions[point] += velocities[point] * dt;
          positions[point + 1] += velocities[point + 1] * dt;
          positions[point + 2] += velocities[point + 2] * dt;
        }

        const fade = Math.min(1, life[index] / Math.max(.01, lifetime[index] * .28));
        colors[point] = baseColors[point] * fade;
        colors[point + 1] = baseColors[point + 1] * fade;
        colors[point + 2] = baseColors[point + 2] * fade;
      }
      layer.geometry.attributes.position.needsUpdate = true;
      layer.geometry.attributes.color.needsUpdate = true;
    });
  }

  function clearParticleLayer(layer) {
    layer.life.fill(0);
    layer.formation.fill(0);
    for (let index = 0; index < layer.count; index += 1) {
      layer.positions[index * 3 + 1] = -1000;
      layer.colors[index * 3] = 0;
      layer.colors[index * 3 + 1] = 0;
      layer.colors[index * 3 + 2] = 0;
    }
    layer.geometry.attributes.position.needsUpdate = true;
    layer.geometry.attributes.color.needsUpdate = true;
  }

  const mobileQuality = innerWidth < 700;
  const ambientSparkles = createParticleLayer('Ambient sparkles', mobileQuality ? 56 : 120, .11);
  const fireworksParticles = createParticleLayer('Finale fireworks', mobileQuality ? 180 : 420, mobileQuality ? .11 : .14, 1.7);
  const heartParticles = createParticleLayer('Finale heart particles', mobileQuality ? 72 : 160, mobileQuality ? .13 : .17);
  let ambientSparkleTimer = .15;

  function emitSparkleBurst(position, colorHex, count = 18) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const vertical = Math.random() * 2 - 1;
      const spread = Math.sqrt(1 - vertical * vertical);
      const speed = .7 + Math.random() * 2.1;
      spawnParticle(
        ambientSparkles,
        position.x, position.y, position.z,
        Math.cos(angle) * spread * speed,
        vertical * speed,
        Math.sin(angle) * spread * speed,
        .55 + Math.random() * .65,
        colorHex
      );
    }
  }

  function emitFireworkTrail(x, y, z, colorHex) {
    for (let index = 0; index < 7; index += 1) {
      spawnParticle(
        fireworksParticles,
        x + (Math.random() - .5) * .14,
        y + index * .42,
        z + (Math.random() - .5) * .14,
        (Math.random() - .5) * .2,
        1.2 + Math.random() * .8,
        (Math.random() - .5) * .2,
        .65 + Math.random() * .25,
        colorHex
      );
    }
  }

  function emitFireworkBurst(x, y, z, colorHex) {
    const count = mobileQuality ? 42 : 92;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const vertical = Math.random() * 2 - 1;
      const spread = Math.sqrt(1 - vertical * vertical);
      const speed = 1.4 + Math.random() * 3.3;
      spawnParticle(
        fireworksParticles,
        x, y, z,
        Math.cos(angle) * spread * speed,
        vertical * speed,
        Math.sin(angle) * spread * speed,
        1.2 + Math.random() * .75,
        colorHex
      );
    }
  }

  function emitHeartFireworkBurst(x, y, z, colorHex) {
    const count = mobileQuality ? 52 : 112;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const sine = Math.sin(angle);
      const heartX = (16 * sine * sine * sine / 17) * 2.8;
      const heartY = ((13 * Math.cos(angle) - 5 * Math.cos(2 * angle) -
        2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 17) * 2.6;
      spawnParticle(
        fireworksParticles,
        x, y, z,
        heartX * (.75 + Math.random() * .28),
        heartY * (.75 + Math.random() * .28),
        (Math.random() - .5) * 1.1,
        1.5 + Math.random() * .4,
        colorHex
      );
    }
  }

  function formHeartParticles() {
    const count = heartParticles.count;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const fill = .42 + Math.random() * .58;
      const sine = Math.sin(angle);
      const targetX = (16 * sine * sine * sine / 17) * 2.7 * fill;
      const targetY = ((13 * Math.cos(angle) - 5 * Math.cos(2 * angle) -
        2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 17) * 2.45 * fill + 5.2;
      const targetZ = -7.5 + (Math.random() - .5) * .5;
      const particleIndex = spawnParticle(
        heartParticles,
        targetX + (Math.random() - .5) * 7,
        targetY + (Math.random() - .5) * 6,
        targetZ + (Math.random() - .5) * 2,
        0, 0, 0,
        2.3,
        index % 4 === 0 ? 0xfff0ce : 0xd6b477,
        { x: targetX, y: targetY, z: targetZ }
      );
      if (particleIndex >= 0) heartParticles.formation[particleIndex] = 1;
    }
  }

// ==========================================
// CINEMATIC FINALE - GOLDEN CELEBRATION
// ==========================================

const finaleCount = innerWidth < 700 ? 160 : 320;

const finaleGeometry = new THREE.BufferGeometry();
const finalePositions = new Float32Array(finaleCount * 3);
const finaleVelocities = [];

for (let i = 0; i < finaleCount; i++) {
  finalePositions[i * 3] = 0;
  finalePositions[i * 3 + 1] = 3.5;
  finalePositions[i * 3 + 2] = -8;

  const angle = Math.random() * Math.PI * 2;
  const elevation = (Math.random() - 0.5) * 1.5;
  const speed = 2.5 + Math.random() * 5;

  finaleVelocities.push(
    new THREE.Vector3(
      Math.cos(angle) * speed,
      elevation * speed + 2,
      Math.sin(angle) * speed
    )
  );
}

finaleGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(finalePositions, 3)
);

const finaleMaterial = new THREE.PointsMaterial({
  color: 0xffd58a,
  size: innerWidth < 700 ? 0.12 : 0.16,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true
});

const finaleParticles = new THREE.Points(
  finaleGeometry,
  finaleMaterial
);

scene.add(finaleParticles);

// Golden illumination
const finaleLight = new THREE.PointLight(
  0xffc878,
  0,
  32,
  2
);

finaleLight.position.set(0, 5, -7);
scene.add(finaleLight);
const fireworkFlash = new THREE.PointLight(0xd6b477, 0, 20, 2);
scene.add(fireworkFlash);

// Finale state
const finale = {
  active: false,
  elapsed: 0,
  duration: 5.5,
  phase: 'idle',
  startPosition: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  currentTarget: new THREE.Vector3(),
  endPosition: new THREE.Vector3(0, 7.5, 19),
  endTarget: new THREE.Vector3(0, 4, -8),
  lastPeakFireworkAt: 0,
  completed: false
};

const finaleFireworks = [
  { launchAt: .25, burstAt: .9, x: -7, y: 12, z: -13, color: 0xd6b477, launched: false, fired: false },
  { launchAt: 1.45, burstAt: 2.1, x: 0, y: 14, z: -16, color: 0x39a982, launched: false, fired: false },
  { launchAt: 2.65, burstAt: 3.3, x: 7, y: 12.5, z: -12, color: 0xa9d7f5, heart: true, launched: false, fired: false }
];
let heartFormationStarted = false;

function startFinale() {
  cinematicOrbit.active = false;

  finale.active = true;
  finale.elapsed = 0;
  finale.phase = 'golden-celebration';
  finale.lastPeakFireworkAt = 0;
  finale.completed = false;
  heartFormationStarted = false;
  finaleFireworks.forEach((firework) => {
    firework.launched = false;
    firework.fired = false;
  });
  clearParticleLayer(fireworksParticles);
  clearParticleLayer(heartParticles);

  finale.startPosition.copy(camera.position);
  finale.startTarget.copy(controls.target);

  controls.enabled = false;

  finaleLight.intensity = 0;
  fireworkFlash.intensity = 0;
  finaleMaterial.opacity = 0;

  for (let i = 0; i < finaleCount; i++) {
    finalePositions[i * 3] = 0;
    finalePositions[i * 3 + 1] = 3.5;
    finalePositions[i * 3 + 2] = -8;
  }

  finaleGeometry.attributes.position.needsUpdate = true;
}


  // Small background firs, built from overlapping soft silhouettes rather than toy-house props.
  const distantFirMat = [mat(0x102b2c, 1), mat(0x173a38, 1), mat(0x203d42, 1)];
  for (let i = 0; i < 22; i++) {
    const x = -24 + i * 2.3 + (Math.random() - .5) * 1.2;
    if (Math.abs(x) < 5) continue;
    const z = -16 - Math.random() * 11, h = 3.8 + Math.random() * 4.4;
    const fir = new THREE.Group(); fir.position.set(x, -.25, z);
    for (let tier = 0; tier < 4; tier++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * (.32 - tier * .045), h * .38, 8), distantFirMat[(i + tier) % 3]);
      cone.position.y = h * (.18 + tier * .2); cone.rotation.y = tier * .3; fir.add(cone);
    }
    scene.add(fir);
  }

  // Cozy cabins in the far midground, with warm window glow.
  for (let i = 0; i < 5; i++) {
    const cabin = new THREE.Group(); cabin.position.set((i - 2) * 8.2 + (i % 2 ? 1.5 : 0), -.2, -20 - (i % 3) * 2.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.25, 2.8), mat(0x4b3b34, .92)); body.position.y = 1.1; body.castShadow = true; cabin.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.8, 4), mat(0xdce6eb, .98)); roof.position.y = 3.05; roof.rotation.y = Math.PI / 4; roof.scale.set(1.12, 1, .86); roof.castShadow = true; cabin.add(roof);
    for (const side of [-1, 1]) {
      const window = new THREE.Mesh(new THREE.PlaneGeometry(.55, .72), new THREE.MeshBasicMaterial({ color: 0xffc477 }));
      window.position.set(side * .86, 1.38, 1.405); cabin.add(window);
      const glow = new THREE.PointLight(0xffb866, 2.3, 5, 2); glow.position.set(side * .86, 1.4, 1.8); cabin.add(glow);
    }
    scene.add(cabin);
  }

  // Gifts with cleaner proportions and metallic ribbon.
  const gifts = [], giftColors = [0x9d2637, 0x174c3c, 0xb18b4e];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.set((i - 1) * 1.55, .12, -4.35 + Math.abs(i - 1) * .12);
    const boxMat = new THREE.MeshPhysicalMaterial({ color: giftColors[i], roughness: .28, metalness: .18, clearcoat: .7 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, .82, .92), boxMat); box.castShadow = true; box.receiveShadow = true; g.add(box);
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xe6cb8c, metalness: .72, roughness: .24 });
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(.14, .84, .94), ribbonMat); g.add(bandA);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(1.07, .84, .13), ribbonMat); g.add(bandB);
    const pivot = new THREE.Group(); pivot.position.y = .43; g.add(pivot);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, .16, 1.01), boxMat); lid.position.y = .08; lid.castShadow = true; pivot.add(lid);
    const bow = new THREE.Group(); bow.position.y = .2; pivot.add(bow);
    for (const s of [-1, 1]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(.16, .045, 8, 16, Math.PI * 1.65), ribbonMat); loop.rotation.z = s * .45; loop.position.x = s * .13; bow.add(loop); }
    g.userData = { gift: true, index: i, lidPivot: pivot, opened: false }; scene.add(g); gifts.push(g);
  }

  // Snow globe, with miniature fir and drifting flakes inside.
  const globe = new THREE.Group(); globe.position.set(4.8, .02, -4.7);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.94, 40, 30), new THREE.MeshPhysicalMaterial({ color: 0xc7e7f2, transparent: true, opacity: .19, roughness: .06, metalness: .08, transmission: .45, thickness: .25, side: THREE.DoubleSide })); orb.position.y = 1.02; globe.add(orb);
  const globeBase = new THREE.Mesh(new THREE.CylinderGeometry(.78, .88, .38, 36), new THREE.MeshPhysicalMaterial({ color: 0x98713e, metalness: .75, roughness: .25 })); globeBase.position.y = .1; globe.add(globeBase);
  const miniTree = new THREE.Group(); miniTree.position.set(0, .45, 0); globe.add(miniTree);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.42 - i * .075, .62, 9), mat(0x1b5943, .9)); c.position.y = .2 + i * .32; miniTree.add(c); }
  const globeSnowPos = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * .68; globeSnowPos[i * 3] = Math.cos(a) * r; globeSnowPos[i * 3 + 1] = .45 + Math.random() * 1.1; globeSnowPos[i * 3 + 2] = Math.sin(a) * r; }
  const globeSnowGeo = new THREE.BufferGeometry(); globeSnowGeo.setAttribute('position', new THREE.BufferAttribute(globeSnowPos, 3));
  globe.add(new THREE.Points(globeSnowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .035, transparent: true, opacity: .9 })));
  scene.add(globe);

  // Layered snowfall: fine distant points and a smaller set of soft foreground flakes.
  const snowCount = innerWidth < 700 ? 850 : 1650;
  const snowGeo = new THREE.BufferGeometry(), snowPositions = new Float32Array(snowCount * 3), snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - .5) * 58;
    snowPositions[i * 3 + 1] = Math.random() * 24;
    snowPositions[i * 3 + 2] = (Math.random() - .5) * 54 - 8;
    snowSpeeds[i] = .45 + Math.random() * 1.15;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xf1f7ff, size: .105, transparent: true, opacity: .78, depthWrite: false, sizeAttenuation: true })); scene.add(snow);
  const farSnow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xcbd9eb, size: .055, transparent: true, opacity: .42, depthWrite: false, sizeAttenuation: true }));
  farSnow.scale.setScalar(1.35); farSnow.position.set(-7, 1.5, -13); scene.add(farSnow);

 
  
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .045; controls.enablePan = false;
  controls.minDistance = 13; controls.maxDistance = 39; controls.maxPolarAngle = Math.PI * .49;
  controls.target.set(0, 3.5, -8); controls.enabled = false;


const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactionPoint = new THREE.Vector3();

renderer.domElement.addEventListener('click', (event) => {
  if (!controls.enabled) return;

  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x =
    ((event.clientX - rect.left) / rect.width) * 2 - 1;

  pointer.y =
    -((event.clientY - rect.top) / rect.height) * 2 + 1;

  ray.setFromCamera(pointer, camera);

  const hits = ray.intersectObjects(
    [...gifts, ...photoTargets],
    true
  );

  if (!hits.length) return;

  let object = hits[0].object;

  while (
    object &&
    object.userData.memoryIndex === undefined &&
    !object.userData.gift
  ) {
    object = object.parent;
  }

  if (!object) return;

  if (object.userData.memoryIndex !== undefined) {
    object.getWorldPosition(interactionPoint);
    emitSparkleBurst(interactionPoint, 0xa9d7f5, 14);
    onMemory(object.userData.memoryIndex);
    return;
  }

  if (object.userData.gift) {
    object.getWorldPosition(interactionPoint);
    emitSparkleBurst(interactionPoint, 0xd6b477, 20);
    onGift(object);
  }
});


  let elapsed = 0, frame = 0, disposed = false;
  const clock = new THREE.Clock();
  // ==========================================
// CINEMATIC CAMERA ORBIT
// ==========================================

const treeFocus = new THREE.Vector3(0, 3.5, -8);

const openingCamera = {
  position: camera.position.clone(),
  target: controls.target.clone()
};

const cinematicOrbit = {
  active: false,
  elapsed: 0,
  duration: 10,
  turns: 3,
  startAngle: 0,
  startRadius: 0,
  startHeight: 0
};

function startCinematicOrbit({
  turns = 3,
  duration = 10
} = {}) {
  const dx = camera.position.x - treeFocus.x;
  const dz = camera.position.z - treeFocus.z;

  cinematicOrbit.active = true;
  cinematicOrbit.elapsed = 0;
  cinematicOrbit.duration = duration;
  cinematicOrbit.turns = turns;

  cinematicOrbit.startAngle = Math.atan2(dx, dz);
  cinematicOrbit.startRadius = Math.hypot(dx, dz);
  cinematicOrbit.startHeight = camera.position.y - treeFocus.y;

  controls.target.copy(treeFocus);
  controls.enabled = false;
}
  function animate() {
    if (disposed || document.hidden) return;
    frame = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .04); elapsed += dt;
    const audioBands = getAudioBands() || SILENT_AUDIO_BANDS;
    const bass = THREE.MathUtils.clamp(audioBands.bass || 0, 0, 1);
    const mid = THREE.MathUtils.clamp(audioBands.mid || 0, 0, 1);
    const high = THREE.MathUtils.clamp(audioBands.high || 0, 0, 1);
    const peak = THREE.MathUtils.clamp(audioBands.peak || 0, 0, 1);
    // ==========================================
// CINEMATIC ORBIT ANIMATION
// ==========================================

if (cinematicOrbit.active) {
  cinematicOrbit.elapsed = Math.min(
    cinematicOrbit.elapsed + dt,
    cinematicOrbit.duration
  );

  const progress =
    cinematicOrbit.elapsed / cinematicOrbit.duration;

  // Smooth ease-in-out
  const eased =
    progress * progress * (3 - 2 * progress);

  // Ba vòng xoay hoàn chỉnh
  const angle =
    cinematicOrbit.startAngle +
    eased * Math.PI * 2 * cinematicOrbit.turns;

  // Camera tiến gần nhẹ vào cây ở giữa chuyển động
  const radius =
    cinematicOrbit.startRadius -
    Math.sin(progress * Math.PI) * 3.2;

  // Chuyển động độ cao nhẹ nhàng
  const height =
    cinematicOrbit.startHeight +
    Math.sin(progress * Math.PI * 4) * 1.15;

  camera.position.set(
    treeFocus.x + Math.sin(angle) * radius,
    treeFocus.y + height,
    treeFocus.z + Math.cos(angle) * radius
  );

  camera.lookAt(treeFocus);

  // Kết thúc chuyển động
// Chuyển tiếp trực tiếp sang cinematic finale
if (progress >= 1) {
  startFinale();
}
}

// ==========================================
// CINEMATIC FINALE ANIMATION
// ==========================================

if (finale.active) {
  finale.elapsed += dt;

  const progress = Math.min(
    finale.elapsed / finale.duration,
    1
  );

  // Smooth cinematic camera transition
  const eased = progress * progress * (3 - 2 * progress);

  camera.position.lerpVectors(
    finale.startPosition,
    finale.endPosition,
    eased
  );

  finale.currentTarget.lerpVectors(
    finale.startTarget,
    finale.endTarget,
    eased
  );

  camera.lookAt(finale.currentTarget);

  controls.target.copy(finale.currentTarget);

  // Golden light crescendo
  const lightPulse = Math.sin(progress * Math.PI);

  finaleLight.intensity =
    12 + lightPulse * 45 + bass * 8;

  finaleFireworks.forEach((firework) => {
    if (!firework.launched && finale.elapsed >= firework.launchAt) {
      emitFireworkTrail(firework.x, firework.y - 4.2, firework.z, firework.color);
      firework.launched = true;
    }
    if (!firework.fired && finale.elapsed >= firework.burstAt) {
      if (firework.heart) {
        emitHeartFireworkBurst(firework.x, firework.y, firework.z, firework.color);
      } else {
        emitFireworkBurst(firework.x, firework.y, firework.z, firework.color);
      }
      fireworkFlash.position.set(firework.x, firework.y, firework.z);
      fireworkFlash.color.setHex(firework.color);
      fireworkFlash.intensity = 18;
      firework.fired = true;
      finale.phase = 'fireworks';
    }
  });
  if (peak > .72 && finale.elapsed - finale.lastPeakFireworkAt > 1.35) {
    const x = (Math.random() - .5) * 13;
    const y = 10 + Math.random() * 4;
    const z = -13 - Math.random() * 3;
    emitFireworkBurst(x, y, z, 0xd6b477);
    fireworkFlash.position.set(x, y, z);
    fireworkFlash.color.setHex(0xd6b477);
    fireworkFlash.intensity = 14;
    finale.lastPeakFireworkAt = finale.elapsed;
  }
  fireworkFlash.intensity = Math.max(0, fireworkFlash.intensity - dt * 28);

  if (!heartFormationStarted && finale.elapsed >= 3.45) {
    formHeartParticles();
    heartFormationStarted = true;
    finale.phase = 'heart';
  }

  // Golden particle burst
  finaleMaterial.opacity = Math.min(
    1,
    progress * 2
  ) * (progress > 0.85
    ? Math.max(0, (1 - progress) / 0.15)
    : 1
  );

  const positions = finaleGeometry.attributes.position;

  for (let i = 0; i < finaleCount; i++) {
    const k = i * 3;
    const velocity = finaleVelocities[i];

    positions.array[k] += velocity.x * dt;
    positions.array[k + 1] += velocity.y * dt;
    positions.array[k + 2] += velocity.z * dt;

    velocity.y -= 2.2 * dt;
  }

  positions.needsUpdate = true;

  // Finale complete
  if (progress >= 1 && !finale.completed) {
    finale.active = false;
    finale.completed = true;
    finale.phase = 'blooming-flowers';

    finaleMaterial.opacity = 0;
    finaleLight.intensity = 0;
    fireworkFlash.intensity = 0;

    camera.position.copy(finale.endPosition);
    controls.target.copy(finale.endTarget);

    camera.lookAt(controls.target);

    controls.enabled = true;
    controls.update();

    onFinale();
  }
}

    tree.rotation.y = Math.sin(elapsed * .12) * .035;
    tree.rotation.z = Math.sin(elapsed * .52) * .006;
    tree.rotation.x = Math.cos(elapsed * .43) * .003;
    star.rotation.y = elapsed * .38; star.scale.setScalar(1 + Math.sin(elapsed * 2) * .045);
    starLight.intensity = 20 + Math.sin(elapsed * 2.4) * 3 + bass * 9 + peak * 5;
    warmFill.intensity = 38 + bass * 8;
    bloom.strength = .58 + peak * .16;
    auroraGroup.children.forEach((ribbon, i) => {
      ribbon.userData.shader.uniforms.uTime.value = elapsed + i * 2.7;
      ribbon.userData.shader.uniforms.uBass.value = bass;
      ribbon.userData.shader.uniforms.uMid.value = mid;
    });
    snowReflectionMaterial.uniforms.uTime.value = elapsed;
    snowReflectionMaterial.uniforms.uBass.value = bass;
    tree.children.forEach((child) => {
      if (child.userData.phase !== undefined) {
        const pulse = .92 + .08 * Math.sin(elapsed * 2.2 + child.userData.phase) + high * .09;
        child.scale.setScalar(pulse);
      }
    });
    lightPulses.forEach(({ light, phase }) => {
      light.intensity = 2.1 + 1.0 * (.5 + .5 * Math.sin(elapsed * 2.4 + phase)) + high * 2.2;
    });
    updateShootingStars(dt);
    ambientSparkleTimer -= dt;
    if (!reducedMotion && ambientSparkleTimer <= 0) {
      const ambientColor = [0xd6b477, 0xa9d7f5, 0x7bc7a4][Math.floor(Math.random() * 3)];
      const spawnCount = high > .34 ? 2 : 1;
      for (let index = 0; index < spawnCount; index += 1) {
        spawnParticle(
          ambientSparkles,
          (Math.random() - .5) * 9,
          .6 + Math.random() * 8,
          -8 + (Math.random() - .5) * 7,
          (Math.random() - .5) * .16,
          .12 + Math.random() * (.24 + high * .24),
          (Math.random() - .5) * .16,
          .8 + Math.random() * 1.2,
          ambientColor
        );
      }
      ambientSparkleTimer = .08 + Math.random() * .16;
    }
    updateParticleLayers(dt);
    const mp = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) { const k = i * 3; mp.array[k + 1] += dt * (.12 + .08 * Math.sin(elapsed + motePhases[i])); mp.array[k] += Math.sin(elapsed * .45 + motePhases[i]) * dt * .12; if (mp.array[k + 1] > 9.2) mp.array[k + 1] = .4; }
    mp.needsUpdate = true;
    for (let i = 0; i < snowCount; i++) {
      const k = i * 3;
      snowPositions[k + 1] -= dt * snowSpeeds[i];
      snowPositions[k] += Math.sin(elapsed * .55 + i * .17) * dt * .12;
      snowPositions[k + 2] += Math.cos(elapsed * .3 + i) * dt * .035;
      if (snowPositions[k + 1] < -.3) { snowPositions[k + 1] = 23; snowPositions[k] = (Math.random() - .5) * 58; }
    }
    snowGeo.attributes.position.needsUpdate = true;
    const gp = globeSnowGeo.attributes.position;
    for (let i = 0; i < 90; i++) { const k = i * 3; gp.array[k + 1] = .45 + ((gp.array[k + 1] - .45 + dt * (.18 + (i % 5) * .035)) % 1.1); }
    gp.needsUpdate = true; globe.rotation.y = Math.sin(elapsed * .24) * .1;
    controls.update(); composer.render();
  }
  animate();
  function visibility() { if (document.hidden) cancelAnimationFrame(frame); else if (!disposed) { clock.getDelta(); animate(); } }
  document.addEventListener('visibilitychange', visibility);
  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.35 : 1.7));
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
    bloom.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', resize);
  renderer.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); console.warn('WebGL context lost; reload to restore scene'); });

return {
    enter() {
    startCinematicOrbit({
      turns: 3,
      duration: 10
    });
  },

  playOpeningOrbit(options) {
    startCinematicOrbit(options);
  },

  focusLetter() {
    cinematicOrbit.active = false;
    controls.enabled = false;
  },

  resume() {
    controls.enabled = true;
  },
    dispose() {
      disposed = true; cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility); removeEventListener('resize', resize);
      controls.dispose();
      photoTextures.forEach((texture) => texture.dispose());
      scene.traverse(object => { if (object.geometry) object.geometry.dispose(); if (object.material) { const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(material => material.dispose()); } });
      
      finaleGeometry.dispose();
      finaleMaterial.dispose();
      finaleParticles.removeFromParent();
      finaleLight.removeFromParent();
      fireworkFlash.removeFromParent();

      composer.dispose(); 
      renderer.dispose(); 
      renderer.domElement.remove();
    }
  };
}
