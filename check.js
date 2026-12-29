
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// ============================================================
// RENDERER
// ============================================================
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.info.autoReset = true;

// ============================================================
// SCENE + CAMERA
// ============================================================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa8c0d8, 0.0022);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 10000);
camera.position.set(0, 1.75, 0);
camera.rotation.order = 'YXZ';
scene.add(camera);

// ============================================================
// SKY + SUN
// ============================================================
const sky = new Sky();
sky.scale.setScalar(10000);
const skyU = sky.material.uniforms;
skyU.turbidity.value = 6;
skyU.rayleigh.value = 2.0;
skyU.mieCoefficient.value = 0.003;
skyU.mieDirectionalG.value = 0.85;
const sunDir = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(86);
const theta = THREE.MathUtils.degToRad(135);
sunDir.setFromSphericalCoords(1, phi, theta);
skyU.sunPosition.value.copy(sunDir);
sky.material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '0.999956676946448443553574619906976478926848692873900859324',
    '0.99999'
  );
};
const pmrem = new THREE.PMREMGenerator(renderer);
const tempScene = new THREE.Scene();
tempScene.add(sky);
const envMap = pmrem.fromScene(tempScene).texture;
scene.add(sky);
scene.environment = envMap;

// ============================================================
// LIGHTING
// ============================================================
const sunLight = new THREE.DirectionalLight(0xffe0b0, 2.0);
sunLight.position.copy(sunDir).multiplyScalar(200);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(3072, 3072);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 400;
sunLight.shadow.camera.left = -100;
sunLight.shadow.camera.right = 100;
sunLight.shadow.camera.top = 100;
sunLight.shadow.camera.bottom = -100;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.02;
scene.add(sunLight);
scene.add(sunLight.target);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0x2a3020, 0.55));
const fillLight = new THREE.DirectionalLight(0x4060a0, 0.5);
fillLight.position.set(-100, 50, -100);
scene.add(fillLight);

// ============================================================
// POST-PROCESSING
// ============================================================
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.25, 0.32, 1.05
);
composer.addPass(bloom);
const cinematicPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uStrength: { value: 0.72 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uResolution; uniform float uStrength; varying vec2 vUv;
    void main(){
      vec2 uv=vUv; vec2 centered=uv-0.5;
      float edge=dot(centered,centered);
      vec2 ca=normalize(centered+vec2(0.00001))*0.00085*uStrength;
      vec3 col; col.r=texture2D(tDiffuse,uv+ca).r; col.g=texture2D(tDiffuse,uv).g; col.b=texture2D(tDiffuse,uv-ca).b;
      vec2 px=1.0/uResolution;
      vec3 north=texture2D(tDiffuse,uv+vec2(0.0,px.y)).rgb;
      vec3 south=texture2D(tDiffuse,uv-vec2(0.0,px.y)).rgb;
      vec3 east=texture2D(tDiffuse,uv+vec2(px.x,0.0)).rgb;
      vec3 west=texture2D(tDiffuse,uv-vec2(px.x,0.0)).rgb;
      vec3 sharp=col*1.12-(north+south+east+west)*0.03;
      col=mix(col,sharp,0.28*uStrength);
      col=mix(col,col*(1.0-0.24*edge),0.72*uStrength);
      float grain=fract(sin(dot(gl_FragCoord.xy+uTime*17.0,vec2(12.9898,78.233)))*43758.5453)-0.5;
      col+=(grain/255.0)*(0.55*uStrength);
      col=pow(max(col,vec3(0.0)),vec3(0.96,0.985,1.02));
      gl_FragColor=vec4(col,1.0);
    }`
});
composer.addPass(cinematicPass);
composer.addPass(new OutputPass());

// ============================================================
// CONFIG
// ============================================================
const WORLD_SIZE = 160;
const TAU = Math.PI * 2;

const SKINS = [
  { name: 'CYAN',    primary: 0x00ffff, emissive: 0x00aaff },
  { name: 'MAGENTA', primary: 0xff00ff, emissive: 0xff00aa },
  { name: 'GOLD',    primary: 0xffaa00, emissive: 0xff6600 },
  { name: 'GREEN',   primary: 0x00ff88, emissive: 0x00ff44 },
  { name: 'CRIMSON', primary: 0xff0044, emissive: 0xff0000 },
  { name: 'VIOLET',  primary: 0x8800ff, emissive: 0xaa00ff }
];

const WEAPONS = {
  rifle: {
    name: 'VK-7 SPECTER', damage: 22, fireRate: 0.09, spread: 0.02,
    pellets: 1, magSize: 30, reloadTime: 1.8, recoil: 0.008,
    color: 0x00ffff, range: 200,
    aimFov: 60, aimSpread: 0.4, canAim: true, headMult: 2.0,
    alt: { name: 'BURST', damage: 18, count: 3, delay: 0.05, spread: 0.015 }
  },
  shotgun: {
    name: 'BR-12 BREACHER', damage: 11, fireRate: 0.55, spread: 0.15,
    pellets: 8, magSize: 6, reloadTime: 2.2, recoil: 0.03,
    color: 0xff8800, range: 40,
    aimFov: 68, aimSpread: 0.7, canAim: true, headMult: 1.5,
    alt: { name: 'SLUG', damage: 90, count: 1, spread: 0.01, range: 150 }
  },
  smg: {
    name: 'SMG-9 WASP', damage: 14, fireRate: 0.055, spread: 0.035,
    pellets: 1, magSize: 35, reloadTime: 1.6, recoil: 0.005,
    color: 0x00ff88, range: 120,
    aimFov: 62, aimSpread: 0.5, canAim: true, headMult: 1.8,
    alt: { name: 'FAN', damage: 12, count: 5, spread: 0.15 }
  },
  sniper: {
    name: 'LR-50 LONGSHOT', damage: 110, fireRate: 0.85, spread: 0.001,
    pellets: 1, magSize: 4, reloadTime: 2.4, recoil: 0.04,
    color: 0xff00ff, range: 500, piercing: true,
    aimFov: 22, aimSpread: 0.05, canAim: true, scope: true, headMult: 2.5,
    alt: { name: 'RAIL', damage: 180, count: 1, spread: 0.001, range: 500, piercing: true }
  },
  katana: {
    name: 'NEON EDGE', damage: 75, fireRate: 0.35, spread: 0,
    pellets: 0, magSize: 1, reloadTime: 0, recoil: 0,
    color: 0xff0088, range: 3, melee: true, canAim: false,
    alt: { name: 'HEAVY', damage: 150, range: 4, melee: true }
  },
  rpg: {
    name: 'COMET', damage: 120, fireRate: 2.2, spread: 0.005,
    pellets: 1, magSize: 1, reloadTime: 2.4, recoil: 0.06,
    color: 0xffaa00, range: 200, explodeRadius: 6,
    aimFov: 55, aimSpread: 0.5, canAim: true, headMult: 1,
    alt: { name: 'CLUSTER', damage: 60, count: 3, spread: 0.1, explodeRadius: 3 }
  },
  pulse: { name:'PULSE-AR', damage:26, fireRate:.13, spread:.018, pellets:1, magSize:24, reloadTime:1.7, recoil:.009, color:0x55ddff, range:180, aimFov:62, aimSpread:.35, canAim:true, headMult:2 },
  burst: { name:'TRI-BURST', damage:19, fireRate:.24, spread:.014, pellets:3, magSize:27, reloadTime:1.9, recoil:.012, color:0xff5577, range:150, aimFov:64, aimSpread:.4, canAim:true, headMult:1.8 },
  revolver: { name:'NOVA-6', damage:58, fireRate:.42, spread:.008, pellets:1, magSize:6, reloadTime:2.1, recoil:.025, color:0xffcc55, range:160, aimFov:58, aimSpread:.25, canAim:true, headMult:2.2 },
  beam: { name:'ARC BEAM', damage:16, fireRate:.045, spread:.012, pellets:1, magSize:50, reloadTime:2.5, recoil:.002, color:0x9b70ff, range:130, aimFov:66, aimSpread:.45, canAim:true, headMult:1.6 }
};
const WEAPON_ORDER = ['katana', 'rifle', 'shotgun', 'smg', 'sniper', 'rpg'];

const CLASSES = {
  assault: {
    name: 'ШТУРМОВИК', hp: 150, speed: 6.5,
    abilities: {
      q: { name: 'РЫВОК', cd: 4, dur: 0.15 },
      e: { name: 'АДРЕНАЛИН', cd: 14, dur: 5 },
      f: { name: 'РЕМОНТ', cd: 10, dur: 0.05 }
    }
  },
  tank: {
    name: 'ТАНК', hp: 260, speed: 4.5,
    abilities: {
      q: { name: 'ЩИТ', cd: 10, dur: 5 },
      e: { name: 'СЛЭМ', cd: 8, dur: 0.3 },
      f: { name: 'РЕМОНТ', cd: 10, dur: 0.05 }
    }
  },
  assassin: {
    name: 'АССАСИН', hp: 120, speed: 8,
    abilities: {
      q: { name: 'НЕВИДИМОСТЬ', cd: 12, dur: 4 },
      e: { name: 'ТЕЛЕПОРТ', cd: 6, dur: 0.1 },
      f: { name: 'РЕМОНТ', cd: 10, dur: 0.05 }
    }
  },
  sniper: {
    name: 'СНАЙПЕР', hp: 130, speed: 5.5,
    abilities: {
      q: { name: 'ФОКУС', cd: 12, dur: 4 },
      e: { name: 'КРЮК', cd: 8, dur: 0.1 },
      f: { name: 'РЕМОНТ', cd: 10, dur: 0.05 }
    }
  }
};
const CLASS_ORDER = ['assault', 'tank', 'assassin', 'sniper'];

// ============================================================
// AUDIO
// ============================================================
const Audio = {
  ctx: null, master: null,
  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  },
  playShot(wk) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const P = {
      rifle:   { low: 140, high: 950,  lowD: 0.08, highD: 0.04, lv: 0.13, hv: 0.05 },
      shotgun: { low: 85,  high: 620,  lowD: 0.16, highD: 0.08, lv: 0.22, hv: 0.12 },
      sniper:  { low: 58,  high: 1500, lowD: 0.38, highD: 0.16, lv: 0.30, hv: 0.16 },
      smg:     { low: 170, high: 1050, lowD: 0.04, highD: 0.02, lv: 0.09, hv: 0.04 },
      katana:  { low: 190, high: 1700, lowD: 0.12, highD: 0.10, lv: 0.09, hv: 0.14 },
      rpg:     { low: 44,  high: 380,  lowD: 0.5,  highD: 0.22, lv: 0.36, hv: 0.13 }
    };
    const p = P[wk] || P.rifle;
    const low = ctx.createOscillator();
    low.type = 'sine';
    low.frequency.setValueAtTime(p.low, now);
    low.frequency.exponentialRampToValueAtTime(p.low * 0.3, now + p.lowD);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(p.lv, now);
    lg.gain.exponentialRampToValueAtTime(0.001, now + p.lowD);
    low.connect(lg).connect(this.master);
    low.start(now); low.stop(now + p.lowD + 0.05);
    const high = ctx.createOscillator();
    high.type = 'square';
    high.frequency.setValueAtTime(p.high + Math.random() * 80, now);
    high.frequency.exponentialRampToValueAtTime(p.high * 0.4, now + p.highD);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(p.hv, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + p.highD);
    high.connect(hg).connect(this.master);
    high.start(now); high.stop(now + p.highD + 0.05);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.5);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const ng = ctx.createGain();
    ng.gain.value = p.hv * 0.7;
    src.connect(ng).connect(this.master);
    src.start(now);
  },
  playHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1200 + Math.random() * 300, now);
    o.frequency.exponentialRampToValueAtTime(550, now + 0.04);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.07);
  },
  playHeadshot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [1400, 1800, 2200, 2600].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.02);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.02 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.02 + 0.14);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.02); o.stop(now + i * 0.02 + 0.16);
    });
  },
  playKill() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [180, 240, 320].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, now + i * 0.05);
      o.frequency.exponentialRampToValueAtTime(f * 0.5, now + i * 0.05 + 0.3);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.4);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.05); o.stop(now + i * 0.05 + 0.45);
    });
  },
  playBone() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500 + Math.random() * 700, now);
    o.frequency.exponentialRampToValueAtTime(800, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.1);
  },
  playExplode() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(65, now);
    o.frequency.exponentialRampToValueAtTime(22, now + 0.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.7);
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.4, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.35;
    src.connect(ng).connect(this.master);
    src.start(now);
  },
  playHurt() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(70, now + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.25);
  },
  playAbility() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [420, 620, 820].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.04);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.04 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.22);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.04); o.stop(now + i * 0.04 + 0.25);
    });
  },
  playReload() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [320, 480, 380].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      const t = now + i * 0.14;
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 0.11);
    });
  },
  playDash() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(850, now);
    o.frequency.exponentialRampToValueAtTime(320, now + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.2);
  },
  playFootstep() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90 + Math.random() * 40, now);
    o.frequency.exponentialRampToValueAtTime(50, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.15);
  },
  playJump() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    o.connect(g).connect(this.master);
    o.start(now); o.stop(now + 0.18);
  },
  playCoin() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [1800, 2200, 2600].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.03);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.03 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.15);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.03); o.stop(now + i * 0.03 + 0.18);
    });
  },
  playDeposit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.3);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.08); o.stop(now + i * 0.08 + 0.35);
    });
  }
};

const Music = {
  ctx: null, gain: null, playing: true, started: false,
  start(ctx) {
    if (this.started) return;
    this.started = true;
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = this.playing ? 0.05 : 0;
    this.gain.connect(ctx.destination);
    [220, 261.63, 329.63, 392].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.08;
      osc.connect(g).connect(this.gain);
      osc.start();
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.08 + i * 0.03;
      const lg = ctx.createGain();
      lg.gain.value = 0.04;
      lfo.connect(lg).connect(g.gain);
      lfo.start();
    });
    const bass = ctx.createOscillator();
    bass.type = 'sine';
    bass.frequency.value = 55;
    const bg = ctx.createGain();
    bg.gain.value = 0.2;
    bass.connect(bg).connect(this.gain);
    bass.start();
  },
  toggle() {
    this.playing = !this.playing;
    if (this.gain) this.gain.gain.value = this.playing ? 0.05 : 0;
    return this.playing;
  }
};

// ============================================================
// INPUT
// ============================================================
const keys = {};
const mouse = { left: false, right: false };
let pointerLocked = false;

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Tab') e.preventDefault();
  if (e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  document.getElementById('pause-hint').style.display =
    (game.running && !pointerLocked) ? 'block' : 'none';
});

document.addEventListener('mousemove', e => {
  if (!pointerLocked) return;
  const sens = player.aiming ? 0.0013 : 0.0024;
  player.yaw -= e.movementX * sens;
  player.basePitch -= e.movementY * sens;
  player.basePitch = Math.max(-Math.PI/2 + 0.05, Math.min(Math.PI/2 - 0.05, player.basePitch));
});

canvas.addEventListener('mousedown', e => {
  if (!pointerLocked) { canvas.requestPointerLock(); return; }
  Audio.init();
  if (Audio.ctx && Audio.ctx.state === 'suspended') Audio.ctx.resume();
  Music.start(Audio.ctx);
  if (e.button === 0) mouse.left = true;
  if (e.button === 2) mouse.right = true;
});
canvas.addEventListener('mouseup', e => {
  if (e.button === 0) mouse.left = false;
  if (e.button === 2) mouse.right = false;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloom.resolution.set(window.innerWidth, window.innerHeight);
  cinematicPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

// ============================================================
// MATERIALS
// ============================================================
const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x3a3a45, roughness: 0.9, metalness: 0.1 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x263344, roughness: 0.78, metalness: 0.16 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x687b82, roughness: 0.58, metalness: 0.38 }),
  neonCyan: new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.5 }),
  neonMagenta: new THREE.MeshStandardMaterial({ color: 0xff00ff, emissive: 0xff00ff, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.5 }),
  neonGold: new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 2.5, roughness: 0.3, metalness: 0.5 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x3a2515, roughness: 0.95, metalness: 0 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x9bd66b, roughness: 0.92, metalness: 0 }),
  foliage2: new THREE.MeshStandardMaterial({ color: 0xc0e982, roughness: 0.94, metalness: 0 }),
  foliage3: new THREE.MeshStandardMaterial({ color: 0x659f43, roughness: 0.96, metalness: 0 }),
  cloud: new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, metalness: 0, transparent: true, opacity: 0.72,
    emissive: 0xfff0e0, emissiveIntensity: 0.15
  }),
  window: new THREE.MeshStandardMaterial({ color: 0x27465a, roughness: 0.34, metalness: 0.22, emissive: 0x062536, emissiveIntensity: 0.24 }),
  puddle: new THREE.MeshStandardMaterial({
    color: 0x345d68, roughness: 0.24, metalness: 0.28,
    envMapIntensity: 0.55, transparent: true, opacity: 0.62
  }),
  coin: new THREE.MeshStandardMaterial({
    color: 0xffcc00, emissive: 0xff9900, emissiveIntensity: 0.5,
    metalness: 0.62, roughness: 0.32
  }),
  terminal: new THREE.MeshStandardMaterial({
    color: 0x243b3d, metalness: 0.28, roughness: 0.62
  }),
  terminalScreen: new THREE.MeshStandardMaterial({
    color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 1.6,
    metalness: 0.2, roughness: 0.3
  })
};

// ============================================================
// ULTRA PBR MATERIAL LIBRARY (local 4K albedo + 2K normal/roughness)
// ============================================================
const pbrLoader = new THREE.TextureLoader();
const pbrTextures = {};
function loadPBRSet(name, repeatX, repeatY) {
  const base = `assets/textures/${name}_`;
  const map = pbrLoader.load(base + 'albedo_4k.jpg');
  const normalMap = pbrLoader.load(base + 'normal_2k.jpg');
  const roughnessMap = pbrLoader.load(base + 'roughness_2k.jpg');
  map.colorSpace = THREE.SRGBColorSpace;
  for (const tex of [map, normalMap, roughnessMap]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy());
    tex.repeat.set(repeatX, repeatY);
  }
  normalMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  return { map, normalMap, roughnessMap };
}
pbrTextures.grass = loadPBRSet('grass', 14, 14);
pbrTextures.concrete = loadPBRSet('concrete', 3, 3);
pbrTextures.bark = loadPBRSet('bark', 1.5, 2.5);
pbrTextures.foliage = loadPBRSet('foliage', 2, 2);
for (const [mat, tex, normalScale] of [
  [MAT.concrete, pbrTextures.concrete, 0.72],
  [MAT.trunk, pbrTextures.bark, 1.15],
  [MAT.foliage, pbrTextures.foliage, 0.55],
  [MAT.foliage2, pbrTextures.foliage, 0.55],
  [MAT.foliage3, pbrTextures.foliage, 0.55]
]) {
  mat.map = tex.map; mat.normalMap = tex.normalMap; mat.roughnessMap = tex.roughnessMap;
  mat.normalScale.set(normalScale, normalScale); mat.needsUpdate = true;
}

// ============================================================
// GROUND (grassy texture)
// ============================================================
function createGrassTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#2e5218';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 18 + 4;
    const gr = 70 + Math.random() * 55;
    const rc = 30 + Math.random() * 30;
    const bc = 15 + Math.random() * 20;
    g.fillStyle = `rgba(${rc}, ${gr}, ${bc}, 0.28)`;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function buildGround() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE * 2, WORLD_SIZE * 2),
    new THREE.MeshStandardMaterial({
      map: pbrTextures.grass.map, normalMap: pbrTextures.grass.normalMap, roughnessMap: pbrTextures.grass.roughnessMap, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.96, metalness: 0
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  
  // Border
  const B = WORLD_SIZE;
  addBox(-B - 1, 0, 0, 2, 20, B * 2, MAT.darkMetal);
  addBox(B + 1, 0, 0, 2, 20, B * 2, MAT.darkMetal);
  addBox(0, 0, -B - 1, B * 2, 20, 2, MAT.darkMetal);
  addBox(0, 0, B + 1, B * 2, 20, 2, MAT.darkMetal);
  
  for (const [x, z, w, d] of [
    [-B, 0, 0.5, B * 2], [B, 0, 0.5, B * 2],
    [0, -B, B * 2, 0.5], [0, B, B * 2, 0.5]
  ]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), MAT.neonCyan);
    s.position.set(x, 15, z);
    scene.add(s);
  }
}

function addBox(x, y, z, w, h, d, mat, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  scene.add(mesh);
  return mesh;
}

// ============================================================
// GRASS (cross-plane 3D + wind shader)
// ============================================================
let grassShaderRef = null;

function buildGrass() {
  const grassCount = 48000;
  const W = 0.072; // width
  const H = 0.92; // height
  
  // Create cross-plane geometry (2 quads perpendicular)
  const geo1 = new THREE.PlaneGeometry(W, H);
  geo1.translate(0, H / 2, 0);
  const geo2 = new THREE.PlaneGeometry(W, H);
  geo2.rotateY(Math.PI / 2);
  geo2.translate(0, H / 2, 0);
  
  // Merge
  const merged = new THREE.BufferGeometry();
  const pos = [], uv = [], idx = [];
  const g1pos = geo1.attributes.position.array;
  const g1uv = geo1.attributes.uv.array;
  const g1idx = geo1.index.array;
  for (let i = 0; i < g1pos.length; i++) pos.push(g1pos[i]);
  for (let i = 0; i < g1uv.length; i++) uv.push(g1uv[i]);
  for (let i = 0; i < g1idx.length; i++) idx.push(g1idx[i]);
  const off = g1pos.length / 3;
  const g2pos = geo2.attributes.position.array;
  const g2uv = geo2.attributes.uv.array;
  const g2idx = geo2.index.array;
  for (let i = 0; i < g2pos.length; i++) pos.push(g2pos[i]);
  for (let i = 0; i < g2uv.length; i++) uv.push(g2uv[i]);
  for (let i = 0; i < g2idx.length; i++) idx.push(g2idx[i] + off);
  merged.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  merged.setIndex(idx);
  merged.computeVertexNormals();
  
  // Material with wind + slight color variation per instance
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85, metalness: 0.05,
    side: THREE.DoubleSide,
    vertexColors: false
  });
  
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uPlayer = { value: new THREE.Vector3(9999,0,9999) };
    shader.vertexShader = 'uniform float uTime; uniform vec3 uPlayer;\nattribute vec3 instanceColor;\nvarying vec3 vInstColor;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vInstColor = instanceColor;
       vec3 instPos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
       float wind = sin(instPos.x * 0.3 + uTime * 1.8) * 0.22 + sin(instPos.z * 0.22 + uTime * 1.3) * 0.15;
       float nearPlayer = 1.0 - smoothstep(0.35, 2.4, distance(instPos.xz, uPlayer.xz));
       float bend = nearPlayer * 1.15;
       transformed.x += wind * position.y * 2.2 + bend * (instPos.x - uPlayer.x) * position.y * 0.65;
       transformed.z += wind * position.y * 1.4 + bend * (instPos.z - uPlayer.z) * position.y * 0.65;
       transformed.y -= bend * position.y * 0.72;
       transformed.x += sin(uTime * 5.0 + instPos.x * 2.0) * nearPlayer * position.y * 0.12;`
    );
    shader.fragmentShader = 'varying vec3 vInstColor;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       diffuseColor.rgb *= vInstColor;`
    );
    grassShaderRef = shader;
  };
  
  const instanced = new THREE.InstancedMesh(merged, mat, grassCount);
  instanced.castShadow = false;
  instanced.receiveShadow = false;
  instanced.frustumCulled = false;
  
  // Per-instance color
  const colors = new Float32Array(grassCount * 3);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    const x = (Math.random() - 0.5) * WORLD_SIZE * 2 * 0.92;
    const z = (Math.random() - 0.5) * WORLD_SIZE * 2 * 0.92;
    dummy.position.set(x, 0, z);
    dummy.rotation.y = Math.random() * TAU;
    dummy.rotation.z = (Math.random() - 0.5) * 0.35;
    const sc = 0.6 + Math.random() * 1.1;
    dummy.scale.set(sc, sc * (0.8 + Math.random() * 0.5), sc);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
    
    // color variation
    const base = 0.55 + Math.random() * 0.5;
    const r = 0.42 * base + Math.random() * 0.08;
    const g = 0.82 * base + Math.random() * 0.16;
    const b = 0.28 * base + Math.random() * 0.07;
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  instanced.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  instanced.instanceMatrix.needsUpdate = true;
  scene.add(instanced);
}

// ============================================================
// PUDDLES (reflective)
// ============================================================
function buildPuddles() {
  const puddles = [
    { x: 30, z: 20, r: 6 },
    { x: -40, z: -15, r: 5 },
    { x: 45, z: -35, r: 7 },
    { x: -25, z: 50, r: 4.5 },
    { x: 0, z: 70, r: 8 },
    { x: -60, z: 25, r: 5.5 },
    { x: 60, z: 55, r: 6 },
    { x: -45, z: -55, r: 7.5 }
  ];
  for (const p of puddles) {
    const geo = new THREE.CircleGeometry(p.r, 24);
    const mesh = new THREE.Mesh(geo, MAT.puddle);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(p.x, 0.02, p.z);
    mesh.renderOrder = 1;
    scene.add(mesh);
    // Slight border
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(p.r * 0.85, p.r, 24),
      new THREE.MeshBasicMaterial({ color: 0x223344, transparent: true, opacity: 0.4 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.03, p.z);
    scene.add(ring);
  }
}

// ============================================================
// TREES
// ============================================================
const trees = [];
function buildTrees() {
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 3.4, 8);
  const foliageGeo = new THREE.IcosahedronGeometry(1, 1);
  
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * TAU + Math.random() * 0.3;
    const dist = 62 + Math.random() * 40;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, MAT.trunk);
    trunk.position.y = 1.7;
    trunk.castShadow = true;
    tree.add(trunk);
    // Raised bark ridges add readable trunk detail without expensive textures.
    for (let band = 0; band < 5; band++) {
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.205 + band * 0.012, 0.018, 5, 10), MAT.trunk);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.y = 0.55 + band * 0.48;
      ridge.castShadow = true;
      tree.add(ridge);
    }
    // Branching limbs
    for (let b = 0; b < 4; b++) {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.2, 6), MAT.trunk);
      const a = Math.random() * TAU;
      limb.position.set(Math.cos(a) * (0.25 + (b % 2) * 0.18), 2.15 + b * 0.38, Math.sin(a) * (0.25 + (b % 2) * 0.18));
      limb.rotation.z = Math.cos(a) * 0.4;
      limb.rotation.x = Math.sin(a) * 0.4;
      limb.castShadow = true;
      tree.add(limb);
    }
    
    // Multi-puff crown
    const puffs = 4 + Math.floor(Math.random() * 3);
    const foliageMats = [MAT.foliage, MAT.foliage2, MAT.foliage3];
    for (let p = 0; p < puffs; p++) {
      const f = new THREE.Mesh(foliageGeo, foliageMats[Math.floor(Math.random() * 3)]);
      const a = (p / puffs) * TAU;
      const r = 0.9 + Math.random() * 0.9;
      f.position.set(Math.cos(a) * r, 3.8 + Math.random() * 1.4, Math.sin(a) * r);
      const sc = 0.9 + Math.random() * 0.8;
      f.scale.setScalar(sc);
      f.castShadow = true;
      tree.add(f);
    }
    const top = new THREE.Mesh(foliageGeo, MAT.foliage2);
    top.position.y = 5.4;
    top.scale.setScalar(1.5);
    top.castShadow = true;
    tree.add(top);
    
    tree.position.set(x, 0, z);
    tree.rotation.y = Math.random() * TAU;
    tree.userData.phase = Math.random() * TAU;
    scene.add(tree);
    trees.push(tree);
  }
}

// ============================================================
// FLOWERS
// ============================================================
const flowers = [];
function buildFlowers() {
  const colors = [0xff2266, 0xffaa00, 0xff00ff, 0xffff00, 0xff4422, 0xaa44ff, 0x22ff88];
  const stemGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.32, 5);
  const headGeo = new THREE.SphereGeometry(0.08, 6, 6);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.9 });
  
  for (let i = 0; i < 250; i++) {
    const x = (Math.random() - 0.5) * WORLD_SIZE * 2 * 0.88;
    const z = (Math.random() - 0.5) * WORLD_SIZE * 2 * 0.88;
    const col = colors[Math.floor(Math.random() * colors.length)];
    const headMat = new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.08, roughness: 0.78, metalness: 0
    });
    const flower = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.16;
    flower.add(stem);
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 0.34;
    flower.add(head);
    const petalGeo = new THREE.SphereGeometry(0.055, 7, 5);
    for (let petal = 0; petal < 5; petal++) {
      const a = petal / 5 * Math.PI * 2;
      const bloom = new THREE.Mesh(petalGeo, headMat);
      bloom.position.set(Math.cos(a) * 0.105, 0.34, Math.sin(a) * 0.105);
      bloom.scale.set(1.0, 0.75, 1.35);
      bloom.rotation.y = -a;
      flower.add(bloom);
    }
    flower.position.set(x, 0, z);
    const sc = 0.85 + Math.random() * 0.7;
    flower.scale.setScalar(sc);
    scene.add(flower);
    flower.userData.phase = Math.random() * Math.PI * 2;
    flowers.push(flower);
  }
}

// ============================================================
// CARS
// ============================================================
function buildCar(x, z, rotation, color) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.22, roughness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.5, roughness: 0.5 });
  
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 4.2), bodyMat);
  body.position.y = 0.65;
  body.castShadow = true;
  car.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.0), bodyMat);
  cabin.position.set(0, 1.25, 0.3);
  cabin.castShadow = true;
  car.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.1), MAT.window);
  windshield.position.set(0, 1.25, -0.72);
  car.add(windshield);
  const rearWin = windshield.clone();
  rearWin.position.z = 1.32;
  car.add(rearWin);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 1.4), MAT.window);
  sideWin.position.set(0.85, 1.25, 0.3);
  car.add(sideWin);
  const sideWin2 = sideWin.clone();
  sideWin2.position.x = -0.85;
  car.add(sideWin2);
  
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
  for (const [wx, wy, wz] of [[-1.0, 0.36, -1.4], [1.0, 0.36, -1.4], [-1.0, 0.36, 1.4], [1.0, 0.36, 1.4]]) {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, wy, wz);
    wheel.castShadow = true;
    car.add(wheel);
  }
  
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffcc, toneMapped: false });
  const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), hlMat);
  hl1.position.set(-0.7, 0.75, -2.1);
  car.add(hl1);
  const hl2 = hl1.clone(); hl2.position.x = 0.7; car.add(hl2);
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff0000, toneMapped: false });
  const tl1 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), tlMat);
  tl1.position.set(-0.7, 0.75, 2.1);
  car.add(tl1);
  const tl2 = tl1.clone(); tl2.position.x = 0.7; car.add(tl2);
  
  car.position.set(x, 0, z);
  car.rotation.y = rotation;
  scene.add(car);
}

function buildCars() {
  const carColors = [0xcc2222, 0x2244cc, 0x22cc44, 0xffaa00, 0xffffff, 0x8844cc, 0x111111, 0xff6600];
  const positions = [
    [-120, -80, 0], [120, -80, Math.PI],
    [-120, 80, 0], [120, 80, Math.PI],
    [-80, -130, Math.PI / 2], [80, 130, -Math.PI / 2],
    [130, -30, 0], [-130, 30, Math.PI]
  ];
  for (let i = 0; i < positions.length; i++) {
    buildCar(positions[i][0], positions[i][1], positions[i][2], carColors[i % carColors.length]);
  }
}

// ============================================================
// CLOUDS
// ============================================================
function buildClouds() {
  const clusterCount = 35;
  const puffsPer = 7;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const instanced = new THREE.InstancedMesh(geo, MAT.cloud, clusterCount * puffsPer);
  instanced.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let c = 0; c < clusterCount; c++) {
    const cx = (Math.random() - 0.5) * 800;
    const cz = (Math.random() - 0.5) * 800;
    const cy = 90 + Math.random() * 50;
    const baseScale = 6 + Math.random() * 10;
    for (let p = 0; p < puffsPer; p++) {
      dummy.position.set(
        cx + (Math.random() - 0.5) * baseScale * 2.5,
        cy + (Math.random() - 0.5) * baseScale * 0.4,
        cz + (Math.random() - 0.5) * baseScale * 2.5
      );
      dummy.scale.set(
        baseScale * (0.6 + Math.random() * 0.5),
        baseScale * (0.4 + Math.random() * 0.4),
        baseScale * (0.6 + Math.random() * 0.5)
      );
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      dummy.updateMatrix();
      instanced.setMatrixAt(idx++, dummy.matrix);
    }
  }
  instanced.instanceMatrix.needsUpdate = true;
  scene.add(instanced);
}

// ============================================================
// COIN TERMINAL (center)
// ============================================================
const terminal = { x: 0, z: 0, radius: 2.6 };

function buildTerminal() {
  const group = new THREE.Group();
  
  // Base platform
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 3.2, 0.2, 24),
    MAT.terminal
  );
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  
  // Neon ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.08, 8, 32),
    MAT.neonGold
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  group.add(ring);
  
  // Column
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.8, 2.2, 12),
    MAT.terminal
  );
  col.position.y = 1.3;
  col.castShadow = true;
  group.add(col);
  
  // Screen housing
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.5), MAT.terminal);
  housing.position.set(0, 2.4, 0);
  housing.castShadow = true;
  group.add(housing);
  
  // Screen
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.05), MAT.terminalScreen);
  screen.position.set(0, 2.4, 0.28);
  group.add(screen);
  
  // Terminal light
  const light = new THREE.PointLight(0xffaa00, 4, 12);
  light.position.set(0, 2.5, 0);
  group.add(light);
  
  // Antenna
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), MAT.metal);
  antenna.position.set(0.4, 3.6, 0);
  group.add(antenna);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), MAT.neonGold);
  tip.position.set(0.4, 4.3, 0);
  group.add(tip);
  
  group.position.set(terminal.x, 0, terminal.z);
  scene.add(group);
  
  // Add wall collision (block player)
  game.walls.push({
    x: terminal.x - 3.2, z: terminal.z - 3.2, w: 6.4, d: 6.4, h: 2,
    mesh: base, destructible: false, hp: Infinity, isTerminal: true
  });
}

// ============================================================
// GAME STATE
// ============================================================
const game = {
  running: false,
  time: 0,
  score: 0,
  kills: 0,
  wave: 1,
  spawnTimer: 3,
  classIndex: 0,
  skinIndex: 0,
  killFeed: [],
  walls: [],
  enemies: [],
  bones: [],
  particles: [],
  tracers: [],
  bullets: [],
  pendingShots: [],
  coins: [],         // world coins from enemy drops
  coinParticles: [], // flying gold coins when depositing
  shake: 0,
  playerCoins: 0, depositedCoins: 0,
  nearTerminal: false
};

function addWallBox(x, z, w, d, h, mat, destructible = false) {
  const mesh = addBox(x + w / 2, 0, z + d / 2, w, h, d, mat);
  const wall = { x, z, w, d, h, mesh, destructible, hp: destructible ? 100 : Infinity };
  game.walls.push(wall);
  return wall;
}

function buildMap() {
  const bldgMat = MAT.concrete;
  const buildings = [
    { x: -70, z: -70, w: 20, h: 12, d: 20 },
    { x: -70, z: -70, w: 8, h: 15, d: 8, mat: MAT.darkMetal, neon: true },
    { x: 50, z: -70, w: 20, h: 12, d: 20 },
    { x: 62, z: -70, w: 8, h: 15, d: 8, mat: MAT.darkMetal, neon: true },
    { x: -70, z: 50, w: 20, h: 12, d: 20 },
    { x: -70, z: 62, w: 8, h: 15, d: 8, mat: MAT.darkMetal, neon: true },
    { x: 50, z: 50, w: 20, h: 12, d: 20 },
    { x: 62, z: 62, w: 8, h: 15, d: 8, mat: MAT.darkMetal, neon: true }
  ];
  for (const b of buildings) {
    addWallBox(b.x, b.z, b.w, b.d, b.h, b.mat || bldgMat);
    if (b.neon) {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.3, 0.3), MAT.neonCyan);
      t1.position.set(b.x + b.w / 2, b.h + 0.15, b.z);
      scene.add(t1);
      const t2 = t1.clone(); t2.position.z = b.z + b.d; scene.add(t2);
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, b.d), MAT.neonCyan);
      t3.position.set(b.x, b.h + 0.15, b.z + b.d / 2);
      scene.add(t3);
      const t4 = t3.clone(); t4.position.x = b.x + b.w; scene.add(t4);
    }
  }
  
  // Pillars around center (not on terminal)
  for (const p of [{ x: -20, z: -20 }, { x: 20, z: -20 }, { x: -20, z: 20 }, { x: 20, z: 20 }]) {
    addWallBox(p.x - 1, p.z - 1, 2, 2, 10, MAT.concrete);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, 2.6), MAT.neonCyan);
    cap.position.set(p.x, 10.2, p.z);
    scene.add(cap);
  }
  
  // Cover
  addWallBox(-40, -30, 30, 1, 4, MAT.concrete);
  addWallBox(10, -30, 30, 1, 4, MAT.concrete);
  addWallBox(-40, 30, 30, 1, 4, MAT.concrete);
  addWallBox(10, 30, 30, 1, 4, MAT.concrete);
  addWallBox(-30, -40, 1, 30, 4, MAT.concrete);
  addWallBox(30, -40, 1, 30, 4, MAT.concrete);
  addWallBox(-30, 10, 1, 30, 4, MAT.concrete);
  addWallBox(30, 10, 1, 30, 4, MAT.concrete);
  
  // Crates
  for (let i = 0; i < 12; i++) {
    const cx = -60 + Math.random() * 120;
    const cz = -60 + Math.random() * 120;
    if (Math.hypot(cx, cz) < 30) continue;
    let ok = true;
    for (const w of game.walls) {
      if (cx > w.x - 4 && cx < w.x + w.w + 4 && cz > w.z - 4 && cz < w.z + w.d + 4) { ok = false; break; }
    }
    if (!ok) continue;
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x2a1505, emissive: 0xff8800, emissiveIntensity: 0.15, roughness: 0.6, metalness: 0.4
    });
    addWallBox(cx - 1, cz - 1, 2, 2, 2, crateMat, true);
  }
  
  // Skyline
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * TAU;
    const dist = 140 + Math.random() * 60;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const w = 8 + Math.random() * 12;
    const h = 25 + Math.random() * 45;
    const d = 8 + Math.random() * 12;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0a0a18, roughness: 0.6, metalness: 0.7,
      emissive: 0x112244, emissiveIntensity: 0.3
    });
    addBox(x, 0, z, w, h, d, mat, false, false);
    for (let k = 0; k < 3; k++) {
      const col = Math.random() < 0.5 ? 0x00ffff : 0xff00ff;
      const light = new THREE.Mesh(
        new THREE.BoxGeometry(Math.random() * w * 0.7 + 1, 0.4, 0.2),
        new THREE.MeshBasicMaterial({ color: col, toneMapped: false })
      );
      light.position.set(
        x + (Math.random() - 0.5) * w * 0.4,
        h * (0.3 + Math.random() * 0.6),
        z + d / 2 + 0.15
      );
      scene.add(light);
    }
  }
}

// ============================================================
// PLAYER
// ============================================================
const player = {
  pos: new THREE.Vector3(0, 1.75, 30),
  vel: new THREE.Vector3(),
  yaw: 0, basePitch: 0,
  recoilOffset: 0, recoilYaw: 0,
  hp: 150, maxHp: 150,
  speed: 6.5, baseSpeed: 6.5,
  dead: false, onGround: true,
  classKey: 'assault', weaponKey: 'katana',
  unlockedWeapons: new Set(['katana']),
  mag: 1, reloading: false, reloadTimer: 0,
  fireTimer: 0, hitMarker: 0, damageFlash: 0,
  invulnerable: 0, shield: 0,
  cloaked: false, focus: false, aiming: false,
  dashTimer: 0, dashDir: new THREE.Vector3(),
  footstepTimer: 0,
  abilities: {
    q: { cd: 0, active: 0 },
    e: { cd: 0, active: 0 },
    f: { cd: 0, active: 0 }
  },
  skin: SKINS[0],
  weaponGroup: null, muzzleFlash: null,
  bobT: 0
};

// ============================================================
// WEAPON VIEW
// ============================================================
function mkBox(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function createWeaponModel(type) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x263746, metalness: 0.24, roughness: 0.58 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: player.skin.emissive, emissive: player.skin.emissive,
    emissiveIntensity: 1.8, metalness: 0.5, roughness: 0.3
  });
  
  if (type === 'rifle') {
    group.add(mkBox(new THREE.BoxGeometry(0.06, 0.09, 0.55), bodyMat, 0, 0, -0.05));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.35, 8), bodyMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.42;
    group.add(barrel);
    group.add(mkBox(new THREE.BoxGeometry(0.05, 0.07, 0.2), bodyMat, 0, 0, 0.3));
    group.add(mkBox(new THREE.BoxGeometry(0.05, 0.15, 0.1), bodyMat, 0, -0.12, 0.02));
    group.add(mkBox(new THREE.BoxGeometry(0.04, 0.04, 0.16), accentMat, 0, 0.075, -0.05));
    group.userData.muzzleZ = -0.62;
  } else if (type === 'shotgun') {
    group.add(mkBox(new THREE.BoxGeometry(0.08, 0.11, 0.4), bodyMat, 0, 0, 0));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.45, 8), bodyMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.42;
    group.add(barrel);
    group.add(mkBox(new THREE.BoxGeometry(0.06, 0.1, 0.22), bodyMat, 0, 0, 0.28));
    group.add(mkBox(new THREE.BoxGeometry(0.07, 0.07, 0.18), accentMat, 0, -0.07, -0.15));
    group.userData.muzzleZ = -0.7;
  } else if (type === 'smg') {
    group.add(mkBox(new THREE.BoxGeometry(0.055, 0.08, 0.35), bodyMat, 0, 0, 0));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8), bodyMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.3;
    group.add(barrel);
    group.add(mkBox(new THREE.BoxGeometry(0.04, 0.2, 0.09), bodyMat, 0, -0.15, 0.05));
    group.add(mkBox(new THREE.BoxGeometry(0.06, 0.01, 0.3), accentMat, 0, 0.045, 0));
    group.userData.muzzleZ = -0.5;
  } else if (type === 'sniper') {
    group.add(mkBox(new THREE.BoxGeometry(0.05, 0.08, 0.6), bodyMat, 0, 0, 0));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), bodyMat);
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.58;
    group.add(barrel);
    group.add(mkBox(new THREE.BoxGeometry(0.05, 0.09, 0.25), bodyMat, 0, 0, 0.35));
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12), accentMat);
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.08, 0.05);
    group.add(scope);
    group.userData.muzzleZ = -0.88;
  } else if (type === 'pulse') {
    // PULSE-AR: compact energy rifle with emitter, cooling fins and illuminated cell.
    group.add(mkBox(new THREE.BoxGeometry(.075,.12,.58),bodyMat,0,0,-.04));
    group.add(mkBox(new THREE.BoxGeometry(.045,.055,.34),accentMat,0,.085,-.18));
    group.add(mkBox(new THREE.BoxGeometry(.055,.19,.12),bodyMat,0,-.13,.12));
    group.add(mkBox(new THREE.BoxGeometry(.11,.07,.16),bodyMat,0,-.02,.29));
    const pe=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.28,12),accentMat);pe.rotation.x=Math.PI/2;pe.position.z=-.43;group.add(pe);
    for(let i=0;i<3;i++)group.add(mkBox(new THREE.BoxGeometry(.012,.13,.18),accentMat,.052+i*.012,.015,-.12));
    group.userData.muzzleZ=-.59;
  } else if (type === 'burst') {
    group.add(mkBox(new THREE.BoxGeometry(.075,.115,.48),bodyMat,0,0,-.02));
    const bmat=new THREE.MeshStandardMaterial({color:0x121e2a,metalness:.8,roughness:.25});
    for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.34,8),bmat);b.rotation.x=Math.PI/2;b.position.set((i-1)*.035,.015,-.39);group.add(b);}
    group.add(mkBox(new THREE.BoxGeometry(.05,.18,.12),bodyMat,0,-.13,.12));
    group.add(mkBox(new THREE.BoxGeometry(.11,.035,.2),accentMat,0,.085,-.1));
    group.add(mkBox(new THREE.BoxGeometry(.07,.08,.2),bodyMat,0,-.015,.29));
    group.userData.muzzleZ=-.58;
  } else if (type === 'revolver') {
    group.add(mkBox(new THREE.BoxGeometry(.075,.11,.29),bodyMat,0,.015,-.06));
    const cyl=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.16,12),accentMat);cyl.rotation.x=Math.PI/2;cyl.position.z=-.03;group.add(cyl);
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.022,.026,.32,10),bodyMat);barrel.rotation.x=Math.PI/2;barrel.position.z=-.31;group.add(barrel);
    group.add(mkBox(new THREE.BoxGeometry(.06,.17,.1),bodyMat,0,-.12,.09));
    group.add(mkBox(new THREE.BoxGeometry(.09,.025,.09),accentMat,0,.09,-.12));
    group.userData.muzzleZ=-.49;
  } else if (type === 'beam') {
    group.add(mkBox(new THREE.BoxGeometry(.085,.12,.52),bodyMat,0,0,-.02));
    group.add(mkBox(new THREE.BoxGeometry(.12,.1,.2),bodyMat,0,0,-.31));
    const emitter=new THREE.Mesh(new THREE.CylinderGeometry(.055,.04,.22,12),accentMat);emitter.rotation.x=Math.PI/2;emitter.position.z=-.43;group.add(emitter);
    group.add(mkBox(new THREE.BoxGeometry(.055,.2,.13),bodyMat,0,-.13,.13));
    group.add(mkBox(new THREE.BoxGeometry(.12,.035,.28),accentMat,0,.09,-.05));
    for(let i=0;i<4;i++){const fin=mkBox(new THREE.BoxGeometry(.018,.11,.16),accentMat,(i-1.5)*.025,.01,-.16);group.add(fin);}
    group.userData.muzzleZ=-.57;
  } else if (type === 'katana') {
    // Full neon katana: wrapped grip, guard, metallic blade core and glowing edge.
    const gripMat=new THREE.MeshStandardMaterial({color:0x101722,metalness:.45,roughness:.5});
    const bladeMat=new THREE.MeshStandardMaterial({color:0xb8faff,metalness:.9,roughness:.16,emissive:0x087d99,emissiveIntensity:.65});
    group.add(mkBox(new THREE.BoxGeometry(.045,.045,.30),gripMat,0,0,.31));
    for(let i=0;i<5;i++){const wrap=mkBox(new THREE.BoxGeometry(.052,.012,.045),accentMat,0,.026,.20+i*.047);wrap.rotation.z=(i%2?-.35:.35);group.add(wrap);}
    group.add(mkBox(new THREE.BoxGeometry(.16,.035,.055),bodyMat,0,0,.105));
    group.add(mkBox(new THREE.BoxGeometry(.07,.055,.07),accentMat,0,0,.48));
    group.add(mkBox(new THREE.BoxGeometry(.035,.018,.82),bladeMat,0,0,-.34));
    group.add(mkBox(new THREE.BoxGeometry(.012,.012,.78),accentMat,.024,.006,-.34));
    const tip=new THREE.Mesh(new THREE.ConeGeometry(.018,.12,4),bladeMat);tip.rotation.x=-Math.PI/2;tip.position.set(0,0,-.79);group.add(tip);
    group.userData.muzzleZ=-.85;
  } else if (type === 'rpg') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 12), bodyMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.15, 12), accentMat);
    muzzle.rotation.x = Math.PI / 2; muzzle.position.z = -0.5;
    group.add(muzzle);
    group.add(mkBox(new THREE.BoxGeometry(0.05, 0.15, 0.2), bodyMat, 0, 0, 0.42));
    group.userData.muzzleZ = -0.65;
  }
  
  group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return group;
}

function rebuildWeaponView() {
  if (player.weaponGroup) camera.remove(player.weaponGroup);
  player.weaponGroup = createWeaponModel(player.weaponKey);
  player.weaponGroup.position.set(0.28, -0.25, -0.5);
  player.weaponGroup.rotation.set(0, -0.05, 0);
  camera.add(player.weaponGroup);
  
  const mz = player.weaponGroup.userData.muzzleZ || -0.6;
  const fc = document.createElement('canvas');
  fc.width = 64; fc.height = 64;
  const fctx = fc.getContext('2d');
  const grad = fctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,220,150,0.8)');
  grad.addColorStop(1, 'rgba(255,150,50,0)');
  fctx.fillStyle = grad;
  fctx.fillRect(0, 0, 64, 64);
  const flashTex = new THREE.CanvasTexture(fc);
  player.muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  player.muzzleFlash.position.set(0, 0, mz);
  player.muzzleFlash.scale.setScalar(0.4);
  player.muzzleFlash.visible = false;
  player.weaponGroup.add(player.muzzleFlash);
  player.weaponGroup.userData.muzzlePos = new THREE.Vector3(0, 0, mz);
}

// ============================================================
// PLAYER UPDATE
// ============================================================
function updatePlayer(dt) {
  if (player.dead) return;
  
  const w = WEAPONS[player.weaponKey];
  player.aiming = mouse.right && w.canAim && !player.reloading;
  
  // Scope overlay
  const scopeEl = document.getElementById('scope');
  if (player.aiming && w.scope) scopeEl.classList.add('active');
  else scopeEl.classList.remove('active');
  
  // Cooldowns
  for (const k of ['q', 'e', 'f']) {
    const s = player.abilities[k];
    if (s.cd > 0) s.cd -= dt;
    if (s.active > 0) {
      s.active -= dt;
      if (s.active <= 0) {
        const id = player.classKey + '_' + k;
        if (id === 'assault_e') player.speed = player.baseSpeed;
        if (id === 'tank_q') player.shield = 0;
        if (id === 'assassin_q') player.cloaked = false;
        if (id === 'sniper_q') player.focus = false;
      }
    }
  }
  if (player.invulnerable > 0) player.invulnerable -= dt;
  if (player.damageFlash > 0) player.damageFlash -= dt;
  if (player.hitMarker > 0) player.hitMarker -= dt;
  if (player.fireTimer > 0) player.fireTimer -= dt;
  
  if (player.reloading) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      player.reloading = false;
      player.mag = w.magSize;
    }
  }
  
  // Movement
  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  let moveX = 0, moveZ = 0;
  if (keys['KeyW'] || keys['ArrowUp']) moveZ += 1;
  if (keys['KeyS'] || keys['ArrowDown']) moveZ -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
  
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vel.x = player.dashDir.x * 20;
    player.vel.z = player.dashDir.z * 20;
  } else {
    const sprinting = keys['ShiftLeft'] || keys['ShiftRight'];
    const spd = player.baseSpeed * (sprinting ? 1.55 : 1) * (player.aiming ? 0.55 : 1);
    player.vel.x = (forward.x * moveZ + right.x * moveX) * spd;
    player.vel.z = (forward.z * moveZ + right.z * moveX) * spd;
  }
  
  if (keys['Space'] && player.onGround) {
    player.vel.y = 8;
    player.onGround = false;
    Audio.playJump();
  }
  player.vel.y -= 25 * dt;
  
  const nx = player.pos.x + player.vel.x * dt;
  const nz = player.pos.z + player.vel.z * dt;
  const ny = player.pos.y + player.vel.y * dt;
  
  if (ny <= 1.75) {
    player.pos.y = 1.75; player.vel.y = 0; player.onGround = true;
  } else {
    player.pos.y = ny;
  }
  
  if (!collides(nx, player.pos.z, player.pos.y - 0.85, 0.4)) player.pos.x = nx;
  if (!collides(player.pos.x, nz, player.pos.y - 0.85, 0.4)) player.pos.z = nz;
  
  player.pos.x = Math.max(-WORLD_SIZE + 2, Math.min(WORLD_SIZE - 2, player.pos.x));
  player.pos.z = Math.max(-WORLD_SIZE + 2, Math.min(WORLD_SIZE - 2, player.pos.z));
  
  // Footsteps
  const speed = Math.hypot(player.vel.x, player.vel.z);
  if (speed > 2 && player.onGround) {
    player.footstepTimer -= dt;
    if (player.footstepTimer <= 0) {
      Audio.playFootstep();
      player.footstepTimer = 0.42;
    }
  }
  
  // Recoil decay
  player.recoilOffset *= Math.pow(0.15, dt);
  player.recoilYaw *= Math.pow(0.15, dt);
  
  // Camera
  camera.position.copy(player.pos);
  camera.rotation.y = player.yaw + player.recoilYaw;
  camera.rotation.x = player.basePitch + player.recoilOffset;
  
  // FOV
  const baseFov = 75;
  const targetFov = player.aiming
    ? (w.scope ? 22 : (w.aimFov || baseFov))
    : (player.focus ? 45 : baseFov);
  camera.fov += (targetFov - camera.fov) * Math.min(1, 10 * dt);
  camera.updateProjectionMatrix();
  
  // Weapon view
  if (player.weaponGroup) {
    const hipPos = new THREE.Vector3(0.28, -0.25, -0.5);
    const adsPos = new THREE.Vector3(0.0, -0.16, -0.32);
    // Hide weapon when scoped
    player.weaponGroup.visible = !(player.aiming && w.scope);
    if (player.weaponGroup.visible) {
      player.weaponGroup.position.lerp(player.aiming ? adsPos : hipPos, Math.min(1, 12 * dt));
      player.bobT += dt * speed * 0.3;
      if (!player.aiming) {
        player.weaponGroup.position.y += Math.cos(player.bobT * 3) * 0.004;
        player.weaponGroup.position.x += Math.sin(player.bobT * 2) * 0.006;
      }
    }
  }
  
  // Firing
  if (mouse.left && !player.reloading) shoot(false);
  if (keys['KeyV'] && !player.reloading && player.fireTimer <= 0 && player.mag > 0) {
    shoot(true);
    keys['KeyV'] = false;
  }
  
  if (keys['KeyR'] && !player.reloading && player.mag < w.magSize) reload();
  if (keys['KeyQ']) { useAbility('q'); keys['KeyQ'] = false; }
  if (keys['KeyE']) { useAbility('e'); keys['KeyE'] = false; }
  if (keys['KeyF']) {
    if (game.nearTerminal && game.playerCoins > 0) depositCoins();
    else { useAbility('f'); keys['KeyF'] = false; }
  }
  
  // SHIFT is continuous sprint; dash remains available through class abilities.
  
  for (let i = 0; i < WEAPON_ORDER.length; i++) {
    if (keys['Digit' + (i + 1)]) {
      if (player.unlockedWeapons && player.unlockedWeapons.has(WEAPON_ORDER[i])) switchWeapon(WEAPON_ORDER[i]);
      keys['Digit' + (i + 1)] = false;
    }
  }
  
  if (keys['Tab']) {
    game.classIndex = (game.classIndex + 1) % CLASS_ORDER.length;
    switchClass(CLASS_ORDER[game.classIndex]);
    keys['Tab'] = false;
  }
  
  if (keys['KeyC']) {
    game.skinIndex = (game.skinIndex + 1) % SKINS.length;
    player.skin = SKINS[game.skinIndex];
    rebuildWeaponView();
    game.killFeed.push({ text: 'СКИН: ' + player.skin.name, life: 3, color: '#00ffff' });
    keys['KeyC'] = false;
  }
  
  if (keys['KeyM']) {
    const on = Music.toggle();
    game.killFeed.push({ text: on ? '♪ МУЗЫКА ВКЛ' : '♪ МУЗЫКА ВЫКЛ', life: 2, color: '#0ff' });
    keys['KeyM'] = false;
  }
  
  if (player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 8 * dt);
  
  // Terminal proximity
  const dTerm = Math.hypot(player.pos.x - terminal.x, player.pos.z - terminal.z);
  game.nearTerminal = dTerm < 4.5;
  
  // Auto-collect coins
  for (let i = game.coins.length - 1; i >= 0; i--) {
    const c = game.coins[i];
    const d = Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z);
    if (d < 2.2) {
      game.playerCoins++;
      Audio.playCoin();
      scene.remove(c.mesh);
      c.mesh.geometry.dispose();
      game.coins.splice(i, 1);
    }
  }
}

function collides(x, z, y, r) {
  for (const w of game.walls) {
    if (w.destructible && w.hp <= 0) continue;
    if (x + r > w.x && x - r < w.x + w.w && z + r > w.z && z - r < w.z + w.d) {
      if (y < w.h) return true;
    }
  }
  return false;
}

function switchWeapon(key, fromCrate = false) {
  if (!WEAPONS[key]) return;
  if (!fromCrate && player.unlockedWeapons && !player.unlockedWeapons.has(key)) return;
  player.weaponKey = key;
  player.mag = WEAPONS[key].magSize;
  player.reloading = false;
  player.fireTimer = 0.15;
  rebuildWeaponView();
}

function switchClass(key) {
  const cls = CLASSES[key];
  player.classKey = key;
  player.maxHp = cls.hp;
  player.hp = Math.min(player.hp, cls.hp);
  player.baseSpeed = cls.speed;
  player.speed = cls.speed;
  game.killFeed.push({ text: 'КЛАСС: ' + cls.name, life: 3, color: '#00ffff' });
}

function reload() {
  const w = WEAPONS[player.weaponKey];
  if (player.reloading || player.mag === w.magSize) return;
  player.reloading = true;
  player.reloadTimer = w.reloadTime;
  Audio.playReload();
}

// ============================================================
// SHOOTING
// ============================================================
const _raycaster = new THREE.Raycaster();

function shoot(alt) {
  const w = WEAPONS[player.weaponKey];
  if (player.fireTimer > 0 || player.reloading) return;
  if (player.mag <= 0) { reload(); return; }
  
  player.fireTimer = w.fireRate;
  player.mag--;
  
  if (player.muzzleFlash) {
    player.muzzleFlash.visible = true;
    player.muzzleFlash.scale.setScalar(0.3 + Math.random() * 0.3);
    player.muzzleFlash.material.rotation = Math.random() * TAU;
    setTimeout(() => { if (player.muzzleFlash) player.muzzleFlash.visible = false; }, 40);
  }
  
  const recoilMult = player.aiming ? 0.6 : 1;
  player.recoilOffset += w.recoil * recoilMult;
  player.recoilYaw += (Math.random() - 0.5) * w.recoil * 0.5 * recoilMult;
  
  if (w.melee) {
    Audio.playShot('katana');
    const range = alt && w.alt ? w.alt.range : w.range;
    const damage = alt && w.alt ? w.alt.damage : w.damage;
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    for (const e of game.enemies) {
      if (e.dead) continue;
      const toE = new THREE.Vector3(e.pos.x - player.pos.x, e.pos.y + 1.2 - player.pos.y, e.pos.z - player.pos.z);
      const d = toE.length();
      if (d < range) {
        toE.normalize();
        if (toE.dot(forward) > 0.6) {
          e.takeDamage(damage, false);
          player.hitMarker = 0.15;
        }
      }
    }
    return;
  }
  
  let damage = w.damage;
  let spread = w.spread * (player.aiming ? (w.aimSpread || 0.5) : 1);
  let pellets = w.pellets;
  let range = w.range;
  let piercing = w.piercing || false;
  let explodeRadius = w.explodeRadius || 0;
  const headMult = w.headMult || 2;
  
  if (alt && w.alt) {
    if (w.alt.damage) damage = w.alt.damage;
    if (w.alt.spread !== undefined) spread = w.alt.spread;
    if (w.alt.count) pellets = w.alt.count;
    if (w.alt.range) range = w.alt.range;
    if (w.alt.piercing) piercing = true;
    if (w.alt.explodeRadius) explodeRadius = w.alt.explodeRadius;
    if (w.alt.delay) {
      for (let i = 1; i < pellets; i++) {
        game.pendingShots.push({ delay: i * w.alt.delay, damage, spread, range, headMult });
      }
      pellets = 1;
    }
  }
  
  Audio.playShot(player.weaponKey);
  
  for (let i = 0; i < pellets; i++) {
    fireRay(damage, spread, range, piercing, explodeRadius, headMult);
  }
}

function fireRay(damage, spread, range, piercing, explodeRadius, headMult) {
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  if (spread > 0) {
    dir.x += (Math.random() - 0.5) * spread * 2;
    dir.y += (Math.random() - 0.5) * spread * 2;
    dir.z += (Math.random() - 0.5) * spread * 2;
    dir.normalize();
  }
  
  const origin = camera.position.clone();
  _raycaster.set(origin, dir);
  _raycaster.far = range;
  
  let closestHit = null;
  let closestDist = range;
  
  // Enemy hit detection
  for (const e of game.enemies) {
    if (e.dead) continue;
    const spheres = [
      { pos: new THREE.Vector3(e.pos.x, 0.5, e.pos.z), r: 0.28, part: 'legs' },
      { pos: new THREE.Vector3(e.pos.x, 1.05, e.pos.z), r: 0.38, part: 'body' },
      { pos: new THREE.Vector3(e.pos.x, 1.35, e.pos.z), r: 0.35, part: 'body' },
      { pos: new THREE.Vector3(e.pos.x, 1.72, e.pos.z), r: 0.22, part: 'head' }
    ];
    for (const sp of spheres) {
      const oc = sp.pos.clone().sub(origin);
      const t = oc.dot(dir);
      if (t < 0 || t > closestDist) continue;
      const closest = origin.clone().add(dir.clone().multiplyScalar(t));
      const d = closest.distanceTo(sp.pos);
      if (d < sp.r && t < closestDist) {
        closestDist = t;
        closestHit = { enemy: e, point: closest, dist: t, part: sp.part, isHead: sp.part === 'head' };
      }
    }
  }
  
  // Online opponent hit test: same ray as local weapon, with body/head zones.
  if (currentMode === 'online' && remoteAvatar && onlineConn && onlineConn.open && remoteAvatar.userData.alive !== false) {
    const rx = remoteAvatar.position.x, rz = remoteAvatar.position.z;
    const remoteZones = [
      { y: 0.62, r: 0.34, head: false },
      { y: 1.18, r: 0.43, head: false },
      { y: 1.72, r: 0.24, head: true }
    ];
    for (const zone of remoteZones) {
      const center = new THREE.Vector3(rx, zone.y, rz);
      const oc = center.clone().sub(origin);
      const t = oc.dot(dir);
      if (t <= 0 || t >= closestDist || t > range) continue;
      const point = origin.clone().add(dir.clone().multiplyScalar(t));
      if (point.distanceTo(center) <= zone.r) {
        closestDist = t;
        closestHit = { remote: true, point, dist: t, isHead: zone.head };
      }
    }
  }

  const wallHits = _raycaster.intersectObjects(game.walls.map(w => w.mesh));
  if (wallHits.length > 0 && wallHits[0].distance < closestDist) {
    const wh = wallHits[0];
    closestDist = wh.distance;
    closestHit = { wall: wh.object, point: wh.point, dist: wh.distance };
  }
  
  if (dir.y < 0) {
    const t = -origin.y / dir.y;
    if (t > 0 && t < closestDist) {
      closestDist = t;
      closestHit = { ground: true, point: origin.clone().add(dir.clone().multiplyScalar(t)), dist: t };
    }
  }
  
  const muzzlePos = new THREE.Vector3(0, 0, player.weaponGroup.userData.muzzlePos?.z || -0.6);
  player.weaponGroup.localToWorld(muzzlePos);
  const hitPoint = closestHit ? closestHit.point : origin.clone().add(dir.clone().multiplyScalar(range));
  
  spawnTracer(muzzlePos, hitPoint);
  
  if (closestHit) {
    if (closestHit.remote) {
      const dmg = Math.round(damage * (closestHit.isHead ? headMult : 1));
      try { onlineConn.send({ type: 'damage', amount: dmg, headshot: !!closestHit.isHead }); } catch (e) {}
      player.hitMarker = 0.15;
      if (closestHit.isHead) Audio.playHeadshot();
      spawnHitParticles(hitPoint, closestHit.isHead ? 0xffff00 : 0xff3355);
      showDamageNumber(hitPoint, dmg, closestHit.isHead);
    } else if (closestHit.enemy) {
      const dmg = Math.round(damage * (closestHit.isHead ? headMult : 1));
      closestHit.enemy.takeDamage(dmg, closestHit.isHead);
      player.hitMarker = 0.15;
      if (closestHit.isHead) Audio.playHeadshot();
      spawnHitParticles(hitPoint, closestHit.isHead ? 0xffff00 : player.skin.primary);
      // Damage number
      showDamageNumber(hitPoint, dmg, closestHit.isHead);
    } else if (closestHit.wall) {
      const wall = game.walls.find(w => w.mesh === closestHit.wall);
      if (wall && wall.destructible) {
        wall.hp -= damage;
        if (wall.hp <= 0) {
          scene.remove(wall.mesh);
          wall.mesh.geometry.dispose();
          explode(hitPoint.x, hitPoint.y, hitPoint.z, 3, 30, true);
        }
      }
      spawnHitParticles(hitPoint, 0xffaa44);
    } else if (closestHit.ground) {
      spawnHitParticles(hitPoint, 0xffaa44);
    }
    if (explodeRadius > 0) explode(hitPoint.x, hitPoint.y, hitPoint.z, explodeRadius, damage, true);
  }
}

// ============================================================
// DAMAGE NUMBERS (CSS)
// ============================================================
function showDamageNumber(pos, dmg, headshot) {
  const container = document.getElementById('dmg-nums-container');
  const el = document.createElement('div');
  el.className = 'dmg-num ' + (headshot ? 'head' : 'normal');
  el.textContent = headshot ? dmg + '!' : dmg;
  container.appendChild(el);
  game.dmgNums = game.dmgNums || [];
  game.dmgNums.push({
    el, pos: pos.clone(), life: 1.0, maxLife: 1.0, vy: 1.2,
    offsetX: (Math.random() - 0.5) * 30
  });
}

function updateDamageNumbers(dt) {
  if (!game.dmgNums) return;
  for (let i = game.dmgNums.length - 1; i >= 0; i--) {
    const d = game.dmgNums[i];
    d.life -= dt;
    d.pos.y += d.vy * dt;
    d.vy *= 0.92;
    const v = d.pos.clone().project(camera);
    if (v.z > 1 || v.z < -1) { d.el.style.opacity = '0'; }
    else {
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth + d.offsetX * (1 - d.life);
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      d.el.style.left = sx + 'px';
      d.el.style.top = sy + 'px';
      d.el.style.opacity = Math.max(0, Math.min(1, d.life * 1.4));
    }
    if (d.life <= 0) {
      d.el.remove();
      game.dmgNums.splice(i, 1);
    }
  }
}

// ============================================================
// ENEMY (human proportions + HP bar)
// ============================================================
function createHPBar() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.3, 0.24, 1);
  return { sprite, canvas: c, ctx: c.getContext('2d'), tex };
}

function updateHPBar(bar, pct, name) {
  const ctx = bar.ctx;
  ctx.clearRect(0, 0, 256, 48);
  // BG
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, 0, 256, 48);
  // Fill
  const grad = ctx.createLinearGradient(0, 0, 256 * pct, 0);
  if (pct > 0.6) { grad.addColorStop(0, '#00ff44'); grad.addColorStop(1, '#44ff88'); }
  else if (pct > 0.3) { grad.addColorStop(0, '#ffaa00'); grad.addColorStop(1, '#ffcc44'); }
  else { grad.addColorStop(0, '#ff0044'); grad.addColorStop(1, '#ff4466'); }
  ctx.fillStyle = grad;
  ctx.fillRect(8, 12, 240 * pct, 24);
  // Border
  ctx.strokeStyle = '#00ffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 8, 248, 32);
  // Name
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(name + ' · ' + Math.round(pct * 100) + '%', 128, 44);
  bar.tex.needsUpdate = true;
}

function createEnemyWeapon(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x34434a, metalness: 0.2, roughness: 0.68 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.45), mat);
  g.add(body);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), mat);
  barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.38;
  g.add(barrel);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.01, 0.28),
    new THREE.MeshBasicMaterial({ color, toneMapped: false })
  );
  glow.position.y = 0.05;
  g.add(glow);
  return g;
}

class Enemy {
  constructor(x, z, hp, color) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.hp = hp; this.maxHp = hp;
    this.color = color;
    this.dead = false;
    this.stunned = 0;
    this.speed = 3.5;
    this.fireTimer = 1 + Math.random() * 1.5;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 1 + Math.random() * 2;
    this.walkPhase = Math.random() * TAU;
    this.moving = false;
    this.enemyName = ['ГВАРДЕЕЦ', 'ОХОТНИК', 'СТРАЖ', 'БОЕЦ', 'ТЕНЬ'][Math.floor(Math.random() * 5)];
    this.buildBody();
  }
  
  buildBody() {
    this.group = new THREE.Group();
    // Human-like proportions: darker suit, colored accents
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a, metalness: 0.6, roughness: 0.45
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xa87755, metalness: 0.1, roughness: 0.75
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: this.color, emissive: this.color, emissiveIntensity: 2.0,
      metalness: 0.6, roughness: 0.3
    });
    
    // === TORSO (tapered: narrower waist, broader shoulders) ===
    const torsoGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.7, 8);
    const torso = new THREE.Mesh(torsoGeo, suitMat);
    torso.position.y = 1.15;
    torso.castShadow = true;
    this.group.add(torso);
    
    // Shoulder pads (small)
    for (const s of [-0.28, 0.28]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), suitMat);
      pad.position.set(s, 1.45, 0);
      pad.castShadow = true;
      this.group.add(pad);
    }
    
    // === HEAD (human-sized sphere) ===
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    this.group.add(head);
    
    // Helmet/cap
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 14, 14, 0, TAU, 0, Math.PI * 0.55),
      suitMat
    );
    helmet.position.y = 1.7;
    helmet.castShadow = true;
    this.group.add(helmet);
    
    // Glowing visor (enemy identity)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.04), accentMat);
    visor.position.set(0, 1.69, 0.15);
    this.group.add(visor);
    
    // Chest emblem
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), accentMat);
    emblem.position.set(0, 1.25, 0.24);
    this.group.add(emblem);
    
    // === ARMS ===
    // Left arm — swinging
    const armUpperGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.38, 8);
    armUpperGeo.translate(0, -0.19, 0);
    const armForeGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.36, 8);
    armForeGeo.translate(0, -0.18, 0);
    const handGeo = new THREE.SphereGeometry(0.075, 8, 8);
    
    this.leftUpperArm = new THREE.Mesh(armUpperGeo, suitMat);
    this.leftUpperArm.position.set(-0.4, 1.42, 0);
    this.leftUpperArm.castShadow = true;
    this.group.add(this.leftUpperArm);
    this.leftForearm = new THREE.Mesh(armForeGeo, suitMat);
    this.leftForearm.position.set(0, -0.38, 0);
    this.leftForearm.castShadow = true;
    this.leftUpperArm.add(this.leftForearm);
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(0, -0.36, 0);
    this.leftForearm.add(leftHand);
    
    // Right arm — aiming forward
    this.rightUpperArm = new THREE.Mesh(armUpperGeo, suitMat);
    this.rightUpperArm.position.set(0.4, 1.42, 0);
    this.rightUpperArm.rotation.x = -Math.PI / 2 - 0.15;
    this.rightUpperArm.castShadow = true;
    this.group.add(this.rightUpperArm);
    this.rightForearm = new THREE.Mesh(armForeGeo, suitMat);
    this.rightForearm.position.set(0, -0.38, 0);
    this.rightForearm.castShadow = true;
    this.rightUpperArm.add(this.rightForearm);
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.set(0, -0.36, 0);
    this.rightForearm.add(rightHand);
    
    // Weapon in right hand
    const weapon = createEnemyWeapon(this.color);
    weapon.position.set(0, -0.38, 0);
    weapon.rotation.x = Math.PI / 2;
    this.rightForearm.add(weapon);
    
    // === LEGS ===
    const thighGeo = new THREE.CylinderGeometry(0.1, 0.085, 0.48, 8);
    thighGeo.translate(0, -0.24, 0);
    const shinGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.46, 8);
    shinGeo.translate(0, -0.23, 0);
    const footGeo = new THREE.BoxGeometry(0.16, 0.09, 0.28);
    
    this.leftThigh = new THREE.Mesh(thighGeo, suitMat);
    this.leftThigh.position.set(-0.14, 0.83, 0);
    this.leftThigh.castShadow = true;
    this.group.add(this.leftThigh);
    this.leftShin = new THREE.Mesh(shinGeo, suitMat);
    this.leftShin.position.set(0, -0.48, 0);
    this.leftShin.castShadow = true;
    this.leftThigh.add(this.leftShin);
    const leftFoot = new THREE.Mesh(footGeo, suitMat);
    leftFoot.position.set(0, -0.48, 0.1);
    leftFoot.castShadow = true;
    this.leftShin.add(leftFoot);
    
    this.rightThigh = new THREE.Mesh(thighGeo, suitMat);
    this.rightThigh.position.set(0.14, 0.83, 0);
    this.rightThigh.castShadow = true;
    this.group.add(this.rightThigh);
    this.rightShin = new THREE.Mesh(shinGeo, suitMat);
    this.rightShin.position.set(0, -0.48, 0);
    this.rightShin.castShadow = true;
    this.rightThigh.add(this.rightShin);
    const rightFoot = new THREE.Mesh(footGeo, suitMat);
    rightFoot.position.set(0, -0.48, 0.1);
    rightFoot.castShadow = true;
    this.rightShin.add(rightFoot);
    
    // Belt
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 8, 16),
      accentMat
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.82;
    this.group.add(belt);
    
    // Subtle ground glow
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.025, 6, 20),
      new THREE.MeshBasicMaterial({ color: this.color, toneMapped: false, transparent: true, opacity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.group.add(ring);
    this.ringMesh = ring;
    
    // HP bar (sprite above head)
    this.hpBar = createHPBar();
    this.hpBar.sprite.position.y = 2.15;
    this.hpBar.sprite.renderOrder = 999;
    this.group.add(this.hpBar.sprite);
    updateHPBar(this.hpBar, 1, this.enemyName);
    
    this.group.position.copy(this.pos);
    scene.add(this.group);
  }
  
  takeDamage(amount, headshot) {
    if (this.dead) return;
    this.hp -= amount;
    Audio.playHit();
    const pct = Math.max(0, this.hp / this.maxHp);
    updateHPBar(this.hpBar, pct, this.enemyName);
    // Flash color
    if (this.ringMesh) this.ringMesh.material.opacity = 1.0;
    for (let i = 0; i < 5; i++) {
      spawnParticle(
        this.pos.x, 1.2 + Math.random() * 0.5, this.pos.z,
        (Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3,
        headshot ? 0xffff00 : this.color, 0.4, 0.06
      );
    }
    if (this.hp <= 0) { this.hp = 0; this.die(); }
  }
  
  die() {
    if (this.dead) return;
    this.dead = true;
    game.kills++;
    game.score += 100;
    game.wave = 1 + Math.floor(game.kills / 10);
    Audio.playKill();
    
    // Bone explosion
    const boneCount = 40 + Math.floor(Math.random() * 16);
    for (let i = 0; i < boneCount; i++) {
      spawnBone(
        this.pos.x + (Math.random() - 0.5) * 0.5,
        1 + Math.random() * 1.5,
        this.pos.z + (Math.random() - 0.5) * 0.5,
        this.color
      );
    }
    for (let i = 0; i < 25; i++) {
      spawnParticle(
        this.pos.x, 1.5, this.pos.z,
        (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6,
        this.color, 0.6, 0.08
      );
    }
    
    // Drop coins
    const numCoins = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < numCoins; i++) {
      spawnCoin(
        this.pos.x + (Math.random() - 0.5) * 0.6,
        1.3,
        this.pos.z + (Math.random() - 0.5) * 0.6
      );
    }
    
    game.shake = Math.max(game.shake, 0.5);
    game.killFeed.push({ text: 'УБИТ +100', life: 3, color: '#00ff00' });
    scene.remove(this.group);
  }
  
  update(dt) {
    if (this.dead) return;
    if (this.stunned > 0) { this.stunned -= dt; this.moving = false; return; }
    if (player.dead) { this.moving = false; return; }
    
    // Ring fade
    if (this.ringMesh && this.ringMesh.material.opacity > 0.6) {
      this.ringMesh.material.opacity -= dt * 2;
      if (this.ringMesh.material.opacity < 0.6) this.ringMesh.material.opacity = 0.6;
    }
    
    const toP = new THREE.Vector3(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z);
    const d = toP.length();
    toP.normalize();
    this.group.rotation.y = Math.atan2(toP.x, toP.z);
    
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir = -this.strafeDir;
      this.strafeTimer = 1.5 + Math.random() * 2;
    }
    
    let mvx = 0, mvz = 0;
    if (d > 12) { mvx = toP.x; mvz = toP.z; }
    else if (d < 6) { mvx = -toP.x * 0.5; mvz = -toP.z * 0.5; }
    const perpX = -toP.z * this.strafeDir;
    const perpZ = toP.x * this.strafeDir;
    mvx += perpX * 0.6; mvz += perpZ * 0.6;
    const l = Math.hypot(mvx, mvz) || 1;
    mvx /= l; mvz /= l;
    
    const nx = this.pos.x + mvx * this.speed * dt;
    const nz = this.pos.z + mvz * this.speed * dt;
    const ox = this.pos.x, oz = this.pos.z;
    if (!this.collidesAt(nx, this.pos.z)) this.pos.x = nx;
    if (!this.collidesAt(this.pos.x, nz)) this.pos.z = nz;
    this.pos.x = Math.max(-WORLD_SIZE + 2, Math.min(WORLD_SIZE - 2, this.pos.x));
    this.pos.z = Math.max(-WORLD_SIZE + 2, Math.min(WORLD_SIZE - 2, this.pos.z));
    this.group.position.copy(this.pos);
    
    this.moving = Math.hypot(this.pos.x - ox, this.pos.z - oz) > 0.001;
    
    if (this.moving) this.walkPhase += dt * 9;
    const swing = this.moving ? Math.sin(this.walkPhase) * 0.75 : 0;
    // Arms
    this.leftUpperArm.rotation.x = swing;
    this.leftForearm.rotation.x = Math.max(0, swing * 0.3) - 0.35;
    // Legs
    this.leftThigh.rotation.x = -swing * 0.9;
    this.rightThigh.rotation.x = swing * 0.9;
    this.leftShin.rotation.x = Math.max(0, swing) * 0.6;
    this.rightShin.rotation.x = Math.max(0, -swing) * 0.6;
    
    // Torso bob
    if (this.moving) {
      this.group.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.04;
    }
    
    // Shoot
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && d < 40 && !player.cloaked) {
      this.fireTimer = 1 + Math.random() * 1.2;
      const origin = new THREE.Vector3(this.pos.x, 1.4, this.pos.z);
      const target = new THREE.Vector3(player.pos.x, 1.5, player.pos.z);
      target.x += (Math.random() - 0.5) * 0.5;
      target.y += (Math.random() - 0.5) * 0.3;
      target.z += (Math.random() - 0.5) * 0.5;
      const dir = target.clone().sub(origin).normalize();
      
      const bullet = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshBasicMaterial({ color: this.color, toneMapped: false })
      );
      bullet.position.copy(origin);
      scene.add(bullet);
      game.bullets.push({
        mesh: bullet, pos: origin.clone(), dir,
        speed: 30, damage: 8, life: 3, owner: 'enemy'
      });
      Audio.playShot('smg');
    }
  }
  
  collidesAt(x, z) {
    for (const w of game.walls) {
      if (x + 0.4 > w.x && x - 0.4 < w.x + w.w && z + 0.4 > w.z && z - 0.4 < w.z + w.d) return true;
    }
    return false;
  }
}

// ============================================================
// COINS (dropped, then physics-fly when deposited)
// ============================================================
const COIN_GEO = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12);

function spawnCoin(x, y, z) {
  const mesh = new THREE.Mesh(COIN_GEO, MAT.coin);
  mesh.position.set(x, y, z);
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  scene.add(mesh);
  game.coins.push({
    mesh,
    pos: mesh.position.clone(),
    vx: (Math.random() - 0.5) * 3,
    vy: 2 + Math.random() * 2,
    vz: (Math.random() - 0.5) * 3,
    spin: Math.random() * TAU,
    life: 30
  });
}

function updateCoins(dt) {
  for (let i = game.coins.length - 1; i >= 0; i--) {
    const c = game.coins[i];
    c.pos.x += c.vx * dt;
    c.pos.y += c.vy * dt;
    c.pos.z += c.vz * dt;
    c.vy -= 12 * dt;
    if (c.pos.y < 0.1) {
      c.pos.y = 0.1;
      c.vy *= -0.35;
      c.vx *= 0.7;
      c.vz *= 0.7;
    }
    c.spin += dt * 3;
    c.mesh.position.copy(c.pos);
    c.mesh.rotation.y = c.spin;
    c.life -= dt;
    // Bob
    if (Math.abs(c.vy) < 0.5 && c.pos.y < 0.15) {
      c.mesh.position.y = 0.15 + Math.sin(game.time * 4 + c.spin) * 0.05;
    }
    if (c.life <= 0) {
      scene.remove(c.mesh);
      game.coins.splice(i, 1);
    }
  }
}

function depositCoins() {
  if (game.playerCoins <= 0) return;
  const count = game.playerCoins;
  const bonus = count * 50;
  game.depositedCoins = (game.depositedCoins || 0) + count;
  game.score += bonus;
  game.playerCoins = 0;
  Audio.playDeposit();
  
  // Gold coin fountain!
  for (let i = 0; i < Math.min(count * 3, 40); i++) {
    const mesh = new THREE.Mesh(COIN_GEO, MAT.coin);
    mesh.position.set(terminal.x, 3.0, terminal.z);
    mesh.castShadow = true;
    scene.add(mesh);
    const angle = Math.random() * TAU;
    const speed = 4 + Math.random() * 6;
    game.coinParticles.push({
      mesh,
      pos: new THREE.Vector3(terminal.x + (Math.random() - 0.5) * 0.5, 3.0, terminal.z + (Math.random() - 0.5) * 0.5),
      vx: Math.cos(angle) * speed,
      vy: 6 + Math.random() * 5,
      vz: Math.sin(angle) * speed,
      rx: (Math.random() - 0.5) * 20,
      ry: (Math.random() - 0.5) * 20,
      rz: (Math.random() - 0.5) * 20,
      life: 3,
      bounced: 0
    });
  }
  
  game.killFeed.push({ text: `+${bonus} ОЧКОВ (${count} МОНЕТ)`, life: 4, color: '#ffaa00' });
  if (game.depositedCoins >= 100) finishVictory();
  game.shake = Math.max(game.shake, 0.4);
}

function updateCoinParticles(dt) {
  for (let i = game.coinParticles.length - 1; i >= 0; i--) {
    const p = game.coinParticles[i];
    p.pos.x += p.vx * dt;
    p.pos.y += p.vy * dt;
    p.pos.z += p.vz * dt;
    p.vy -= 18 * dt;
    if (p.pos.y < 0.1) {
      p.pos.y = 0.1;
      p.vy *= -0.45;
      p.vx *= 0.7;
      p.vz *= 0.7;
      if (p.bounced < 2) {
        Audio.playCoin();
        p.bounced++;
      }
    }
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.x += p.rx * dt;
    p.mesh.rotation.y += p.ry * dt;
    p.mesh.rotation.z += p.rz * dt;
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      game.coinParticles.splice(i, 1);
    }
  }
}

// ============================================================
// BONES
// ============================================================
const BONE_GEOS = [
  new THREE.TetrahedronGeometry(0.07),
  new THREE.OctahedronGeometry(0.08),
  new THREE.BoxGeometry(0.14, 0.04, 0.04),
  new THREE.SphereGeometry(0.06, 6, 6),
  new THREE.BoxGeometry(0.05, 0.05, 0.14)
];

function spawnBone(x, y, z, color) {
  if (game.bones.length > 300) return;
  const geo = BONE_GEOS[Math.floor(Math.random() * BONE_GEOS.length)];
  const mat = new THREE.MeshStandardMaterial({
    color: 0x111111, emissive: color, emissiveIntensity: 2,
    metalness: 0.5, roughness: 0.3
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(0.7 + Math.random() * 0.8);
  mesh.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
  scene.add(mesh);
  game.bones.push({
    mesh,
    vx: (Math.random() - 0.5) * 8, vy: 4 + Math.random() * 6, vz: (Math.random() - 0.5) * 8,
    rx: (Math.random() - 0.5) * 12, ry: (Math.random() - 0.5) * 12, rz: (Math.random() - 0.5) * 12,
    life: 8 + Math.random() * 4, maxLife: 12,
    baseScale: mesh.scale.x, bounced: false
  });
}

function updateBones(dt) {
  for (let i = game.bones.length - 1; i >= 0; i--) {
    const b = game.bones[i];
    b.mesh.position.x += b.vx * dt;
    b.mesh.position.y += b.vy * dt;
    b.mesh.position.z += b.vz * dt;
    b.vy -= 15 * dt;
    if (b.mesh.position.y < 0.05) {
      b.mesh.position.y = 0.05;
      if (Math.abs(b.vy) > 1.5 && !b.bounced) { Audio.playBone(); b.bounced = true; }
      b.vy *= -0.4; b.vx *= 0.7; b.vz *= 0.7;
    }
    b.mesh.rotation.x += b.rx * dt;
    b.mesh.rotation.y += b.ry * dt;
    b.mesh.rotation.z += b.rz * dt;
    b.life -= dt;
    b.mesh.scale.setScalar(b.baseScale * Math.max(0, Math.min(1, b.life / 2)));
    if (Math.abs(b.mesh.position.x) > WORLD_SIZE - 2) b.vx *= -0.5;
    if (Math.abs(b.mesh.position.z) > WORLD_SIZE - 2) b.vz *= -0.5;
    if (b.life <= 0) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      game.bones.splice(i, 1);
    }
  }
}

// ============================================================
// PARTICLES + TRACERS
// ============================================================
const particleGeo = new THREE.SphereGeometry(0.08, 6, 6);

function spawnParticle(x, y, z, vx, vy, vz, color, life, size) {
  if (game.particles.length > 250) return;
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const mesh = new THREE.Mesh(particleGeo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(size);
  scene.add(mesh);
  game.particles.push({ mesh, vx, vy, vz, life, maxLife: life, size });
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.vy -= 10 * dt;
    if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy *= -0.4; }
    p.life -= dt;
    p.mesh.scale.setScalar(p.size * Math.max(0, p.life / p.maxLife));
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      game.particles.splice(i, 1);
    }
  }
}

function spawnHitParticles(point, color) {
  for (let i = 0; i < 6; i++) {
    spawnParticle(point.x, point.y, point.z,
      (Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5,
      color, 0.35, 0.05);
  }
}

const tracerGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);

function spawnTracer(from, to) {
  const dist = from.distanceTo(to);
  const mat = new THREE.MeshBasicMaterial({
    color: player.skin.primary, transparent: true, opacity: 0.85, toneMapped: false
  });
  const mesh = new THREE.Mesh(tracerGeo, mat);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.lookAt(to);
  mesh.rotateX(Math.PI / 2);
  mesh.scale.set(1, dist, 1);
  scene.add(mesh);
  game.tracers.push({ mesh, life: 0.08 });
}

function updateTracers(dt) {
  for (let i = game.tracers.length - 1; i >= 0; i--) {
    const t = game.tracers[i];
    t.life -= dt;
    t.mesh.material.opacity = Math.max(0, t.life / 0.08) * 0.85;
    if (t.life <= 0) {
      scene.remove(t.mesh);
      t.mesh.material.dispose();
      game.tracers.splice(i, 1);
    }
  }
}

function updateBullets(dt) {
  for (let i = game.bullets.length - 1; i >= 0; i--) {
    const b = game.bullets[i];
    b.pos.x += b.dir.x * b.speed * dt;
    b.pos.y += b.dir.y * b.speed * dt;
    b.pos.z += b.dir.z * b.speed * dt;
    b.mesh.position.copy(b.pos);
    b.life -= dt;
    let dead = b.life <= 0;
    if (!dead && b.owner === 'enemy' && !player.dead) {
      const d = Math.hypot(player.pos.x - b.pos.x, (player.pos.y - 0.25) - b.pos.y, player.pos.z - b.pos.z);
      if (d < 0.7) { playerTakeDamage(b.damage); dead = true; }
    }
    if (b.pos.y < 0) dead = true;
    if (!dead) {
      for (const w of game.walls) {
        if (b.pos.x > w.x && b.pos.x < w.x + w.w && b.pos.z > w.z && b.pos.z < w.z + w.d && b.pos.y < w.h) {
          dead = true; break;
        }
      }
    }
    if (dead) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      game.bullets.splice(i, 1);
    }
  }
}

function explode(x, y, z, radius, damage, hurtEnemies) {
  Audio.playExplode();
  game.shake = Math.max(game.shake, 1.5);
  for (let i = 0; i < 30; i++) {
    spawnParticle(x, y, z,
      (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8,
      0xffaa00, 0.6, 0.12);
  }
  if (hurtEnemies) {
    for (const e of game.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.pos.x - x, e.pos.z - z);
      if (d < radius) e.takeDamage(damage * (1 - d / radius), false);
    }
  }
}

// ============================================================
// ABILITIES
// ============================================================
function useAbility(key) {
  const cls = CLASSES[player.classKey];
  const ab = cls.abilities[key];
  const s = player.abilities[key];
  if (!ab || s.cd > 0 || s.active > 0) return;
  Audio.playAbility();
  s.cd = ab.cd;
  s.active = ab.dur;
  const id = player.classKey + '_' + key;
  
  // F: repair (heal all classes)
  if (key === 'f') {
    player.hp = Math.min(player.maxHp, player.hp + 50);
    for (let i = 0; i < 15; i++) {
      spawnParticle(player.pos.x + (Math.random() - 0.5) * 0.5,
        1.5 + Math.random(), player.pos.z + (Math.random() - 0.5) * 0.5,
        0, 2 + Math.random() * 2, 0, 0x00ff88, 0.6, 0.08);
    }
    game.killFeed.push({ text: 'РЕМОНТ +50 HP', life: 2, color: '#00ff88' });
    return;
  }
  
  if (id === 'assault_q') {
    player.dashTimer = 0.25;
    player.dashDir.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    Audio.playDash();
  } else if (id === 'assault_e') {
    player.speed = player.baseSpeed * 1.4;
  } else if (id === 'tank_q') {
    player.shield = 200;
  } else if (id === 'tank_e') {
    explode(player.pos.x, 0.5, player.pos.z, 5, 60, true);
    for (const e of game.enemies) {
      if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 5) e.stunned = 1.2;
    }
  } else if (id === 'assassin_q') {
    player.cloaked = true;
  } else if (id === 'assassin_e') {
    const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    let tx = player.pos.x, tz = player.pos.z;
    for (let s = 0; s < 20; s += 0.5) {
      const nx = player.pos.x + dir.x * s;
      const nz = player.pos.z + dir.z * s;
      if (collides(nx, nz, 0.5, 0.4)) break;
      tx = nx; tz = nz;
    }
    for (let i = 0; i < 15; i++) {
      spawnParticle(player.pos.x, 1.5, player.pos.z,
        (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4,
        player.skin.primary, 0.4, 0.08);
    }
    player.pos.x = tx; player.pos.z = tz;
  } else if (id === 'sniper_q') {
    player.focus = true;
  } else if (id === 'sniper_e') {
    const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    let tx = player.pos.x, tz = player.pos.z;
    for (let s = 0; s < 40; s += 0.5) {
      const nx = player.pos.x + dir.x * s;
      const nz = player.pos.z + dir.z * s;
      if (collides(nx, nz, 0.5, 0.4)) break;
      tx = nx; tz = nz;
    }
    player.pos.x = tx; player.pos.z = tz;
  }
}

// ============================================================
// PLAYER DAMAGE
// ============================================================
function playerTakeDamage(amount) {
  if (player.dead || player.invulnerable > 0) return;
  if (player.shield > 0) {
    player.shield -= amount;
    if (player.shield < 0) { amount = -player.shield; player.shield = 0; }
    else { player.damageFlash = 0.2; return; }
  }
  player.hp -= amount;
  player.damageFlash = 0.4;
  game.shake = Math.max(game.shake, 0.7);
  Audio.playHurt();
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    if (currentMode === 'online' && onlineConn && onlineConn.open) {
      try { onlineConn.send({type:'state',x:player.pos.x,y:player.pos.y,z:player.pos.z,yaw:player.yaw,hp:0,maxHp:player.maxHp,dead:true}); } catch(e) {}
    }
    for (let i = 0; i < 55; i++) {
      spawnBone(player.pos.x + (Math.random() - 0.5) * 0.5,
        1.5 + Math.random() * 1,
        player.pos.z + (Math.random() - 0.5) * 0.5,
        player.skin.primary);
    }
    Audio.playKill();
    game.running = false;
    document.exitPointerLock();
    document.getElementById('scope').classList.remove('active');
    document.getElementById('gameover').style.display = 'flex';
    document.getElementById('final-score').textContent = currentMode === 'online'
      ? 'ПОРАЖЕНИЕ · СОПЕРНИК ВЫИГРАЛ'
      : `УБИЙСТВ: ${game.kills} · ОЧКИ: ${game.score}`;
  }
}

// ============================================================
// SPAWNER
// ============================================================
function spawnEnemy() {
  let x, z;
  for (let t = 0; t < 30; t++) {
    const angle = Math.random() * TAU;
    const dist = 25 + Math.random() * 30;
    x = player.pos.x + Math.cos(angle) * dist;
    z = player.pos.z + Math.sin(angle) * dist;
    if (Math.abs(x) > WORLD_SIZE - 5 || Math.abs(z) > WORLD_SIZE - 5) continue;
    if (Math.hypot(x - terminal.x, z - terminal.z) < 6) continue;
    let ok = true;
    for (const w of game.walls) {
      if (x > w.x - 1 && x < w.x + w.w + 1 && z > w.z - 1 && z < w.z + w.d + 1) { ok = false; break; }
    }
    if (ok) break;
  }
  const hp = 70 + game.wave * 18;
  const color = Math.random() < 0.3 ? 0xff8800 : 0xff0044;
  game.enemies.push(new Enemy(x, z, hp, color));
}

// ============================================================
// HUD
// ============================================================
function updateHUD() {
  const hpPct = (player.hp / player.maxHp) * 100;
  document.getElementById('hp-text').textContent = Math.ceil(player.hp);
  const fill = document.getElementById('hp-fill');
  fill.style.width = hpPct + '%';
  const hpColor = hpPct > 50 ? '#0f0' : hpPct > 25 ? '#ff0' : '#f00';
  fill.style.background = hpColor;
  fill.style.color = hpColor;
  
  document.getElementById('class-skin').textContent =
    `${CLASSES[player.classKey].name} · ${player.skin.name}` +
    (player.shield > 0 ? ` · ЩИТ ${Math.ceil(player.shield)}` : '') +
    (player.aiming ? (WEAPONS[player.weaponKey].scope ? ' · СКОУП' : ' · ПРИЦЕЛ') : '');
  
  const w = WEAPONS[player.weaponKey];
  document.getElementById('weapon-name').textContent = w.name;
  const ammoEl = document.getElementById('ammo');
  if (player.reloading) {
    ammoEl.textContent = 'ПЕРЕЗАРЯДКА...';
    ammoEl.style.color = '#f80';
    ammoEl.className = '';
  } else {
    ammoEl.textContent = `${player.mag} / ${w.magSize}`;
    ammoEl.style.color = player.mag > 0 ? '#0f0' : '#f00';
    ammoEl.className = player.mag <= 5 ? 'low' : '';
  }
  document.getElementById('weapon-info').textContent = w.alt ? `V: ${w.alt.name}` : '';
  
  document.getElementById('score').textContent = game.score;
  document.getElementById('kills').textContent = game.kills;
  document.getElementById('wave').textContent = game.wave;
  document.getElementById('enemies').textContent = game.enemies.length;
  document.getElementById('coin-count').textContent = game.playerCoins;
  
  let kf = '';
  for (const k of game.killFeed.slice(-5)) {
    kf += `<div style="color:${k.color};opacity:${Math.min(1, k.life)}">${k.text}</div>`;
  }
  document.getElementById('killfeed').innerHTML = kf;
  
  const ab = CLASSES[player.classKey].abilities;
  ['q', 'e', 'f'].forEach(k => {
    const el = document.getElementById('ab-' + k);
    const s = player.abilities[k];
    const info = ab[k];
    if (s.active > 0) {
      el.className = 'ability active';
      el.querySelector('.k').textContent = k.toUpperCase() + ' ' + s.active.toFixed(1);
      el.querySelector('.n').textContent = info.name;
    } else if (s.cd > 0) {
      el.className = 'ability cd';
      el.querySelector('.k').textContent = k.toUpperCase() + ' ' + s.cd.toFixed(1);
      el.querySelector('.n').textContent = info.name;
    } else {
      el.className = 'ability';
      el.querySelector('.k').textContent = k.toUpperCase();
      el.querySelector('.n').textContent = info.name;
    }
  });
  
  const ch = document.getElementById('crosshair');
  const isScoped = player.aiming && WEAPONS[player.weaponKey].scope;
  ch.style.opacity = isScoped ? '0' : '1';
  ch.className = player.hitMarker > 0 ? 'hit' : (player.aiming ? 'aim' : '');
  
  // Terminal prompt
  const promptEl = document.getElementById('prompt');
  if (game.nearTerminal && game.playerCoins > 0) {
    promptEl.style.display = 'block';
    promptEl.textContent = `F · СДАТЬ ${game.playerCoins} МОНЕТ (+${game.playerCoins * 50})`;
  } else {
    promptEl.style.display = 'none';
  }
  
  const flashAlpha = player.damageFlash;
  document.getElementById('vignette').style.background = flashAlpha > 0
    ? `radial-gradient(circle, rgba(255,0,0,${flashAlpha * 0.4}) 0%, rgba(0,0,0,0.55) 100%)`
    : 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,0.55) 100%)';
}

// ============================================================
// FPS COUNTER
// ============================================================
let fpsFrameCount = 0;
let fpsLastTime = performance.now();
let fpsValue = 60;
const fpsEl = document.getElementById('fps');

function updateFPS() {
  fpsFrameCount++;
  const now = performance.now();
  const elapsed = now - fpsLastTime;
  if (elapsed >= 500) {
    fpsValue = Math.round((fpsFrameCount * 1000) / elapsed);
    fpsEl.textContent = `FPS: ${fpsValue}`;
    fpsEl.style.color = fpsValue > 50 ? '#0f0' : fpsValue > 30 ? '#ff0' : '#f00';
    fpsFrameCount = 0;
    fpsLastTime = now;
  }
}

// ============================================================
// LOOP
// ============================================================
let lastTime = performance.now();

function update(dt) {
  if (!game.running) return;
  game.time += dt;
  if (remoteAvatar && remoteAvatar.userData.targetPosition) {
    remoteAvatar.position.lerp(remoteAvatar.userData.targetPosition, 1 - Math.exp(-dt * 18));
    const yawDelta = Math.atan2(Math.sin((remoteAvatar.userData.targetYaw||0)-remoteAvatar.rotation.y), Math.cos((remoteAvatar.userData.targetYaw||0)-remoteAvatar.rotation.y));
    remoteAvatar.rotation.y += yawDelta * (1 - Math.exp(-dt * 18));
  }
  if (grassShaderRef) {
    grassShaderRef.uniforms.uTime.value = game.time;
    grassShaderRef.uniforms.uPlayer.value.set(player.pos.x, 0, player.pos.z);
  }
  
  for (const tree of trees) {
    tree.rotation.z = Math.sin(game.time * 0.8 + tree.userData.phase) * 0.035;
  }
  for (const flower of flowers) {
    flower.rotation.z = Math.sin(game.time * 1.8 + flower.userData.phase) * 0.075;
  }
  
  updatePlayer(dt);
  if (currentMode==='online' && onlineConn && onlineConn.open) {
    onlineTick -= dt;
    if (onlineTick<=0) {
      onlineTick=0.06;
      try { if(onlineConn.open) onlineConn.send({type:'state',x:player.pos.x,y:player.pos.y,z:player.pos.z,yaw:player.yaw,hp:player.hp,maxHp:player.maxHp,dead:player.dead,team:window.NF&&NF.team}); } catch(e) { console.warn('state sync failed',e); }
    }
  }

  for (let i = game.pendingShots.length - 1; i >= 0; i--) {
    const s = game.pendingShots[i];
    s.delay -= dt;
    if (s.delay <= 0) {
      fireRay(s.damage, s.spread, s.range, false, 0, s.headMult);
      Audio.playShot(player.weaponKey);
      game.pendingShots.splice(i, 1);
    }
  }
  
  for (const e of game.enemies) e.update(dt);
  game.enemies = game.enemies.filter(e => !e.dead);
  
  updateBones(dt);
  updateParticles(dt);
  updateBullets(dt);
  updateTracers(dt);
  updateCoins(dt);
  updateCoinParticles(dt);
  updateDamageNumbers(dt);
  
  for (const k of game.killFeed) k.life -= dt;
  game.killFeed = game.killFeed.filter(k => k.life > 0);
  
  game.spawnTimer -= dt;
  if (currentMode !== 'online' && game.spawnTimer <= 0 && game.enemies.length < 5 + game.wave) {
    game.spawnTimer = 2.5;
    spawnEnemy();
  }
  
  if (game.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * game.shake * 0.1;
    camera.position.y += (Math.random() - 0.5) * game.shake * 0.1;
    camera.position.z += (Math.random() - 0.5) * game.shake * 0.1;
    game.shake *= 0.85;
    if (game.shake < 0.05) game.shake = 0;
  }
  
  sunLight.target.position.copy(player.pos);
  sunLight.position.copy(player.pos).add(sunDir.clone().multiplyScalar(100));
  
  updateHUD();
  updateFPS();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.1) dt = 0.1;
  update(dt);
  cinematicPass.uniforms.uTime.value = now * 0.001;
  composer.render();
}

// ============================================================
// INIT
// ============================================================

// ============================================================
// CASHOUT UPDATE: LOBBY, VICTORY, TIME OF DAY, ONLINE INVITES
// ============================================================
let initialized = false;
let currentMode = 'solo';
let eveningMode = false;
let onlinePeer = null, onlineConn = null, remoteAvatar = null, onlineIsHost = false;
function showLobby() {
  game.running=false;
  for (const key of Object.keys(keys)) keys[key] = false;
  document.body.classList.remove('playing');
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('scope').classList.remove('active');
  document.getElementById('gameover').style.display='none';
  document.getElementById('pause-hint').style.display='none';
  document.getElementById('start-screen').style.display='flex';
  document.getElementById('hud').style.display='none';
  document.getElementById('crosshair').style.display='none';
  document.getElementById('fps').style.display='none';
  if (remoteAvatar) { scene.remove(remoteAvatar); remoteAvatar = null; }
  if (onlineConn && onlineConn.open) { try { onlineConn.send({type:'leave'}); } catch(e) {} }
}
function startSelectedMode(mode) {
  currentMode=mode;
  Audio.init(); if (Audio.ctx && Audio.ctx.state==='suspended') Audio.ctx.resume();
  Music.start(Audio.ctx);
  document.getElementById('start-screen').style.display='none';
  document.getElementById('hud').style.display='block';
  document.getElementById('crosshair').style.display='block';
  document.getElementById('fps').style.display='block';
  if (!initialized) { init(); initialized=true; }
  else {
    player.dead=false; player.hp=player.maxHp;
    player.pos.set(mode === 'online' ? (onlineIsHost ? -9 : 9) : 0,1.75,30);
    player.vel.set(0,0,0); game.running=true;
    game.playerCoins=0; game.depositedCoins=0; game.score=0; game.kills=0;
    for (const e of game.enemies) scene.remove(e.group);
    game.enemies=[];
    if (mode !== 'online') for(let i=0;i<3;i++) spawnEnemy();
  }
  if (mode !== 'online') player.pos.set(0, 1.75, 30);
  player.unlockedWeapons=new Set(['katana']); player.weaponKey='katana'; player.mag=1; player.reloading=false; rebuildWeaponView();
  game.victory=false; game.running=true;
  canvas.requestPointerLock();
}
function finishVictory() {
  if (game.victory) return;
  game.victory=true; game.running=false;
  if (document.pointerLockElement) document.exitPointerLock();
  const panel=document.getElementById('gameover');
  panel.style.display='flex';
  panel.innerHTML='<h1 style="color:#ffdc55;text-shadow:0 0 35px #ff9d00">ПОБЕДА!</h1><div style="font-size:20px;margin-top:16px;color:#0ff">100 МОНЕТ ДОСТАВЛЕНО · CASHOUT COMPLETE</div><div style="margin-top:12px;color:#fff">Награда: +5000 очков</div><button id="victory-lobby">В ЛОББИ</button>';
  document.getElementById('victory-lobby').onclick=()=>{game.victory=false;showLobby();};
}
function toggleEvening() {
  eveningMode=!eveningMode;
  sunLight.intensity=eveningMode?0.42:1.5;
  sunLight.color.setHex(eveningMode?0x7895ff:0xffffff);
  scene.background=new THREE.Color(eveningMode?0x101a3a:0x87b8df);
  scene.fog.color.setHex(eveningMode?0x18213d:0x8aa9bd);
  if(game.killFeed) game.killFeed.push({text:eveningMode?'РЕЖИМ: ВЕЧЕР':'РЕЖИМ: ДЕНЬ',life:2,color:'#8ff'});
}
let ultraQuality = true;
function toggleRenderQuality() {
  ultraQuality = !ultraQuality;
  const ratio = Math.min(window.devicePixelRatio || 1, ultraQuality ? 1.75 : 1.15);
  renderer.setPixelRatio(ratio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  composer.setSize(window.innerWidth, window.innerHeight);
  cinematicPass.uniforms.uStrength.value = ultraQuality ? 0.72 : 0.28;
  bloom.strength = ultraQuality ? 0.30 : 0.18;
  bloom.radius = ultraQuality ? 0.38 : 0.22;
  if(game.killFeed) game.killFeed.push({text:ultraQuality?'КАЧЕСТВО: ULTRA':'КАЧЕСТВО: PERFORMANCE',life:2,color:'#8ff'});
}
window.addEventListener('keydown', e=>{
  if(e.code==='Escape' && game.running) { e.preventDefault(); showLobby(); }
  if(e.code==='KeyN' && game.running) toggleEvening();
  if(e.code==='F9' && game.running) toggleRenderQuality();
});
// NEON FRACTURE online transport: WebSocket relay hosted on Render.
const NF_ONLINE_SERVER = 'wss://neon-fracture-online.onrender.com';
class NFEmitter {
  constructor(){ this.handlers={}; }
  on(name,fn){ (this.handlers[name] ||= []).push(fn); return this; }
  emit(name,value){ for(const fn of (this.handlers[name]||[])) { try{fn(value);}catch(e){console.error(e);} } }
}
class NFRoomConnection extends NFEmitter {
  constructor(peer){ super(); this.peer=peer; this.open=false; this.__cashoutBound=false; }
  send(data){ if(!this.open || !this.peer.ws || this.peer.ws.readyState!==WebSocket.OPEN) throw new Error('Онлайн-соединение не открыто'); this.peer.ws.send(JSON.stringify({type:'relay',data})); }
  _open(){ if(this.open)return; this.open=true; this.emit('open'); }
  _data(data){ this.emit('data',data); }
  _close(){ if(!this.open)return; this.open=false; this.emit('close'); }
  close(){ try{this.peer.ws.send(JSON.stringify({type:'leave'}));}catch(e){} this._close(); }
}
class NFOnlinePeer extends NFEmitter {
  constructor(create,roomCode){ super(); this.destroyed=false; this.ws=null; this.conn=null; this.create=create; this.roomCode=roomCode; this.id=null; this._connect(); }
  _connect(){
    const ws=new WebSocket(NF_ONLINE_SERVER); this.ws=ws;
    ws.addEventListener('open',()=>ws.send(JSON.stringify(this.create?{type:'create'}:{type:'join',room:this.roomCode})));
    ws.addEventListener('message',ev=>{ let m; try{m=JSON.parse(ev.data);}catch(e){return;}
      if(m.type==='created'){this.id=m.room; this.emit('open',m.room);}
      else if(m.type==='joined'){this.id=m.room; if(!this.conn)this.conn=new NFRoomConnection(this); this.emit('joined',m); this.conn._open();}
      else if(m.type==='peer-joined'){if(!this.conn)this.conn=new NFRoomConnection(this); this.emit('connection',this.conn); this.conn._open();}
      else if(m.type==='relay'){if(!this.conn){this.conn=new NFRoomConnection(this);this.emit('connection',this.conn);this.conn._open();} this.conn._data(m.data);}
      else if(m.type==='peer-left'){if(this.conn)this.conn._close(); onlineStatus('Соперник отключился от комнаты');}
      else if(m.type==='error'){this.emit('error',{type:m.code||'server',message:m.message||'Ошибка сервера'});}
    });
    ws.addEventListener('close',()=>{if(this.conn)this.conn._close();if(!this.destroyed)this.emit('disconnected');});
    ws.addEventListener('error',()=>this.emit('error',{type:'websocket',message:'Не удалось подключиться к Render'}));
  }
  connect(){this.conn=new NFRoomConnection(this); return this.conn;}
  destroy(){this.destroyed=true;try{if(this.ws&&this.ws.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify({type:'leave'}));this.ws.close();}catch(e){}if(this.conn)this.conn._close();}
}
function onlineStatus(msg) { const el=document.getElementById('online-status'); if(el) el.textContent=msg; }
async function setupOnline(create) {
  onlineIsHost=!!create;
  const room=document.getElementById('room-code'), code=(room.value||'').trim();
  if(!create&&!code){onlineStatus('Сначала введи код комнаты друга.');return;}
  if(onlinePeer){try{onlinePeer.destroy();}catch(e){} onlinePeer=null; onlineConn=null;}
  if(remoteAvatar){scene.remove(remoteAvatar);remoteAvatar=null;}
  onlineStatus('Подключение к онлайн-серверу Render…');
  try{
    onlinePeer=new NFOnlinePeer(!!create,code);
    onlinePeer.on('open',id=>{onlineStatus('КОМНАТА СОЗДАНА: '+id+' — отправь код другу');room.value=id;});
    onlinePeer.on('joined',()=>{onlineConn=onlinePeer.conn;bindOnline();onlineStatus('В комнате. Ожидание соперника…');});
    onlinePeer.on('connection',c=>{if(onlineConn&&onlineConn.open&&onlineConn!==c){c.close();return;}onlineConn=c;bindOnline();});
    onlinePeer.on('disconnected',()=>onlineStatus('Связь с Render потеряна. Попробуй подключиться снова.'));
    onlinePeer.on('error',e=>onlineStatus('Ошибка онлайн: '+(e.message||e.type||'network')));
  }catch(e){console.error('Online init failed',e);onlineStatus('Не удалось подключиться к онлайн-серверу Render.');}
}
function createRemoteAvatar() {
  if (remoteAvatar) return remoteAvatar;
  remoteAvatar = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0xff365e, roughness: 0.42, metalness: 0.25, emissive: 0x3a0715, emissiveIntensity: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18202d, roughness: 0.7, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.78, 5, 10), suit);
  body.position.y = 1.05; body.castShadow = true; remoteAvatar.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), dark);
  head.position.y = 1.72; head.castShadow = true; remoteAvatar.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.07, 0.08), new THREE.MeshBasicMaterial({ color: 0x00eaff }));
  visor.position.set(0, 1.75, -0.19); remoteAvatar.add(visor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff3355, toneMapped: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; remoteAvatar.add(ring);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.09), new THREE.MeshBasicMaterial({ color: 0x220810, side: THREE.DoubleSide }));
  hpBg.position.y = 2.18; remoteAvatar.add(hpBg);
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.055), new THREE.MeshBasicMaterial({ color: 0xff3355, side: THREE.DoubleSide }));
  hpFill.position.set(0, 2.18, 0.006); remoteAvatar.add(hpFill);
  remoteAvatar.userData.hpFill = hpFill;
  remoteAvatar.userData.alive = true;
  scene.add(remoteAvatar);
  return remoteAvatar;
}
function updateRemoteHealth(hp, maxHp) {
  if (!remoteAvatar) createRemoteAvatar();
  const ratio = Math.max(0, Math.min(1, (Number(hp) || 0) / Math.max(1, Number(maxHp) || 100)));
  remoteAvatar.userData.hpFill.scale.x = ratio;
  remoteAvatar.userData.hpFill.position.x = -0.43 * (1 - ratio);
  remoteAvatar.userData.alive = ratio > 0;
  remoteAvatar.visible = ratio > 0;
}
function bindOnline() {
  if (!onlineConn || onlineConn.__cashoutBound) return;
  onlineConn.__cashoutBound = true;
  onlineConn.on('open',()=>{
    onlineStatus('СОПЕРНИК ПОДКЛЮЧЁН · 1 НА 1');
    nfTeamPicker();
    try { onlineConn.send({type:'hello',name:'OPERATIVE'}); } catch(e) {}
  });
  onlineConn.on('data',d=>{
    if (!d || typeof d !== 'object' || typeof d.type !== 'string') return;
    if (d.type === 'state') {
      if(!Number.isFinite(Number(d.x))||!Number.isFinite(Number(d.z))) return;
      const avatar = createRemoteAvatar();
      avatar.userData.targetPosition = new THREE.Vector3(Number(d.x), 0, Number(d.z));
      avatar.userData.targetYaw = Number(d.yaw)||0;
      if (!avatar.userData.hasState) { avatar.position.copy(avatar.userData.targetPosition); avatar.rotation.y=avatar.userData.targetYaw; avatar.userData.hasState=true; }
      avatar.userData.remoteY = Number(d.y)||0;
      if (Number.isFinite(d.hp)) updateRemoteHealth(d.hp, d.maxHp);
      if (d.dead) {
        avatar.visible = false; avatar.userData.alive = false;
        if (game.running && currentMode === 'online') {
          game.running = false;
          if (document.pointerLockElement) document.exitPointerLock();
          const panel = document.getElementById('gameover');
          panel.style.display = 'flex';
          panel.innerHTML = '<h1 style="color:#ffdc55;text-shadow:0 0 35px #ff9d00">ПОБЕДА!</h1><div style="font-size:20px;margin-top:16px;color:#0ff">СОПЕРНИК ПОВЕРЖЕН · 1V1</div><button id="victory-lobby">В ЛОББИ</button>';
          document.getElementById('victory-lobby').onclick = showLobby;
        }
      }
    } else if (d.type === 'damage') {
      if (!player.dead && game.running) playerTakeDamage(Math.max(0, Math.min(180, Number(d.amount)||0)));
    } else if (d.type === 'nf-team') {
      // RED/BLUE team choice must be relayed before the match can start.
      if (d.team === 'red' || d.team === 'blue') {
        NF.remoteTeam = d.team;
        if (NF.teamReady) nfBeginMatch();
      }
    } else if (d.type === 'hello') {
      onlineStatus('СОПЕРНИК НА СВЯЗИ · 1 НА 1');
    } else if (d.type === 'leave') {
      onlineStatus('Соперник покинул матч');
    }
  });
  onlineConn.on('close',()=>onlineStatus('Соперник отключился'));
}

function init() {
  buildGround();
  buildMap();
  buildGrass();
  buildPuddles();
  buildTrees();
  buildFlowers();
  buildCars();
  buildClouds();
  buildTerminal();
  
  player.weaponKey='katana'; player.unlockedWeapons=new Set(['katana']); player.mag=1;
  player.hp = CLASSES[player.classKey].hp;
  player.maxHp = player.hp;
  player.speed = player.baseSpeed = CLASSES[player.classKey].speed;
  player.skin = SKINS[game.skinIndex];
  rebuildWeaponView();
  
  if (currentMode !== 'online') for (let i = 0; i < 3; i++) spawnEnemy();
  game.running = true;
}

document.getElementById('solo-btn').addEventListener('click',()=>startSelectedMode('solo'));
document.getElementById('online-btn').addEventListener('click',()=>{
  const p=document.getElementById('online-panel');p.style.display=p.style.display==='block'?'none':'block';
});
document.getElementById('evening-btn').addEventListener('click',toggleEvening);
document.getElementById('create-room').addEventListener('click',()=>setupOnline(true));
document.getElementById('join-room').addEventListener('click',()=>setupOnline(false));
document.getElementById('hud').style.display='none';
document.getElementById('crosshair').style.display='none';
document.getElementById('fps').style.display='none';

canvas.addEventListener('click', () => {
  if (game.running && !pointerLocked) canvas.requestPointerLock();
});

requestAnimationFrame(animate);

// RED vs BLUE expansion layer
const NF=window.NF={team:null,remoteTeam:null,teamReady:false,crates:[],airdrop:null,matchLeft:900,airdropLeft:0,red:0,blue:0,started:false};
function nfTeamPicker(){document.getElementById('team-select').style.display='flex';document.getElementById('team-msg').textContent='Выбери свободную команду';}
function nfSend(o){if(onlineConn&&onlineConn.open)try{onlineConn.send(o)}catch(e){}}
function nfChooseTeam(t){
 if(NF.teamReady)return;
 NF.team=t;NF.teamReady=true;
 document.getElementById('team-msg').textContent='Выбрана '+t.toUpperCase()+' TEAM · ожидаем соперника';
 nfSend({type:'nf-team',team:t});
 if(NF.remoteTeam)nfBeginMatch();
}
document.getElementById('pick-red').addEventListener('click',()=>nfChooseTeam('red'));
document.getElementById('pick-blue').addEventListener('click',()=>nfChooseTeam('blue'));
function nfBeginMatch(){
 if(NF.started||!NF.teamReady||!NF.remoteTeam)return;
 if(NF.team===NF.remoteTeam){NF.teamReady=false;NF.team=null;document.getElementById('team-msg').textContent='Эта команда уже занята. Выбери другую.';return;}
 NF.started=true;document.getElementById('team-select').style.display='none';
 NF.matchLeft=900;NF.red=0;NF.blue=0;NF.crates=[];NF.airdrop=null;NF.airdropLeft=0;
 startSelectedMode('online');
 player.unlockedWeapons=new Set(['katana']);player.weaponKey='katana';player.mag=1;player.reloading=false;rebuildWeaponView();
 // The old coordinates (-66,66) and (66,-66) were inside the corner buildings.
 // Use open ground beside each base, then validate against the actual collision map.
 const spawn=NF.findTeamSpawn(NF.team);
 player.pos.set(spawn.x,1.75,spawn.z);
 player.vel.set(0,0,0);player.onGround=true;player.dead=false;player.hp=player.maxHp;
 player.dashTimer=0;player.invulnerable=2;
 camera.position.copy(player.pos);
 NF.buildBases();NF.spawnCrates();
 document.getElementById('matchbar').style.display='flex';NF.updateBar();
}
NF.findTeamSpawn=function(team){
 const preferred=team==='red'
   ? [{x:-43,z:78},{x:-42,z:84},{x:-35,z:78},{x:-48,z:82}]
   : [{x:43,z:-78},{x:42,z:-84},{x:35,z:-78},{x:48,z:-82}];
 const valid=(x,z)=>{
   if(Math.abs(x)>WORLD_SIZE-5||Math.abs(z)>WORLD_SIZE-5)return false;
   if(typeof collides==='function'&&collides(x,z,0.9,0.65))return false;
   // Keep the spawn clear of the terminal and of any already spawned crate.
   if(Math.hypot(x-terminal.x,z-terminal.z)<9)return false;
   for(const c of NF.crates||[])if(c.alive&&Math.hypot(x-c.group.position.x,z-c.group.position.z)<4)return false;
   return true;
 };
 for(const q of preferred)if(valid(q.x,q.z))return q;
 // Deterministic fallback grid prevents ever spawning inside a wall.
 const sx=team==='red'?-1:1, sz=team==='red'?1:-1;
 for(let r=34;r<=100;r+=4)for(let side=0;side<2;side++){
   const q=side===0?{x:sx*r,z:sz*78}:{x:sx*48,z:sz*r};
   if(valid(q.x,q.z))return q;
 }
 return {x:team==='red'?-12:12,z:team==='red'?72:-72};
};
NF.buildBases=function(){
 if(NF.basesBuilt)return;NF.basesBuilt=true;
 for(const b of [{x:-66,z:66,c:0xff3158,label:'RED TEAM'},{x:66,z:-66,c:0x27aaff,label:'BLUE TEAM'}]){
  const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:b.c,emissive:b.c,emissiveIntensity:1.15,metalness:.55,roughness:.28});
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(8,9,.65,8),new THREE.MeshStandardMaterial({color:0x182331,metalness:.7,roughness:.3}));pad.position.y=.32;g.add(pad);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(7.5,.18,12,64),mat);ring.rotation.x=Math.PI/2;ring.position.y=.8;g.add(ring);
  for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(.35,5,.35),mat);const a=i*Math.PI/2;p.position.set(Math.cos(a)*6,2.8,Math.sin(a)*6);g.add(p);}
  const light=new THREE.PointLight(b.c,3,22);light.position.y=4;g.add(light);g.position.set(b.x,0,b.z);scene.add(g);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:(()=>{const c=document.createElement('canvas');c.width=512;c.height=96;const x=c.getContext('2d');x.font='bold 54px Arial';x.textAlign='center';x.fillStyle='#fff';x.shadowColor='#'+b.c.toString(16).padStart(6,'0');x.shadowBlur=22;x.fillText(b.label,256,65);return new THREE.CanvasTexture(c)})(),transparent:true}));
  sprite.scale.set(15,2.8,1);sprite.position.set(b.x,8,b.z);scene.add(sprite);
 }
};
NF.safeSpot=function(){
 for(let n=0;n<100;n++){let x=(Math.random()-.5)*125,z=(Math.random()-.5)*125;
  if(Math.abs(x)>WORLD_SIZE-8||Math.abs(z)>WORLD_SIZE-8)continue;
  if(Math.hypot(x-player.pos.x,z-player.pos.z)<13)continue;
  if(typeof collides==='function'&&collides(x,z,1.4,1.4))continue;
  let ok=true;for(const c of NF.crates)if(Math.hypot(x-c.position.x,z-c.position.z)<5)ok=false;
  if(ok)return{x,z};
 }return{x:0,z:0};
};
NF.makeCrate=function(air=false){
 const spot=NF.safeSpot(),g=new THREE.Group(),gold=air?0xffc43d:0x47eaff;
 const shell=new THREE.MeshStandardMaterial({color:air?0x765018:0x183947,metalness:.72,roughness:.32,emissive:gold,emissiveIntensity:.35});
 const box=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.8,2.1),shell);box.position.y=1;box.castShadow=true;box.receiveShadow=true;g.add(box);
 for(let i=0;i<4;i++){const rib=new THREE.Mesh(new THREE.BoxGeometry(.12,1.95,2.2),new THREE.MeshStandardMaterial({color:gold,emissive:gold,emissiveIntensity:1.5,metalness:.4}));rib.position.x=-1.05+i*.7;rib.position.y=1;g.add(rib);}
 const lid=new THREE.Mesh(new THREE.BoxGeometry(2.55,.18,2.25),shell);lid.position.y=1.96;g.add(lid);
 const glow=new THREE.PointLight(gold,air?3:1.6,air?18:11);glow.position.y=2.5;g.add(glow);
 if(air){const canopy=new THREE.Mesh(new THREE.SphereGeometry(3,12,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshBasicMaterial({color:gold,wireframe:true,transparent:true,opacity:.65}));canopy.position.y=7;g.add(canopy);for(let i=0;i<4;i++){const rope=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,5,5),new THREE.MeshBasicMaterial({color:gold}));rope.position.set((i%2?1:-1)*.9,4.4,(i<2?1:-1)*.8);g.add(rope);}}
 g.position.set(spot.x,0,spot.z);scene.add(g);const item={group:g,position:g.position.clone(),hp:air?420:100,air,alive:true};NF.crates.push(item);return item;
};
NF.spawnCrates=function(){for(let i=0;i<10;i++)NF.makeCrate(false);};
NF.damageCrate=function(c){if(!c||!c.alive)return;c.hp-=WEAPONS[player.weaponKey]?.damage||40;
 if(c.hp>0)return;c.alive=false;scene.remove(c.group);
 if(c.air){const abilities=['SPEED x2 · 5 СЕК','НЕВИДИМОСТЬ · 3 СЕК','ЭЛЕКТРОШАР · 100 DMG','ЭНЕРГОЩИТ','ВОССТАНОВЛЕНИЕ'];const a=abilities[Math.floor(Math.random()*abilities.length)];if(a.startsWith('SPEED')){player.speed*=2;setTimeout(()=>player.speed=player.baseSpeed,5000)}else if(a.startsWith('ЭНЕРГОЩИТ'))player.shield=Math.max(player.shield,100);else if(a.startsWith('ВОССТАНОВЛЕНИЕ'))player.hp=Math.min(player.maxHp,player.hp+100);else if(a.startsWith('ЭЛЕКТРОШАР'))nfSend({type:'nf-orb',amount:100});else player.invulnerable=3;alert('AIRDROP: '+a);}
 else {const keys=Object.keys(WEAPONS).filter(k=>k!=='katana');const k=keys[Math.floor(Math.random()*keys.length)];player.unlockedWeapons.add(k);switchWeapon(k,true);NF.airdropLeft=300;document.getElementById('crate-hint').style.display='block';document.getElementById('crate-hint').textContent='ПОЛУЧЕНО ОРУЖИЕ: '+WEAPONS[k].name+' · AIRDROP ЧЕРЕЗ 05:00';}
};
const nfOldShoot=shoot;
shoot=function(alt){
 if(currentMode==='online'&&NF.started&&NF.crates.length){
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const alive=NF.crates.filter(c=>c.alive);let hit=null,dist=Infinity;
  for(const c of alive){const meshes=[];c.group.traverse(o=>{if(o.isMesh)meshes.push(o)});const h=ray.intersectObjects(meshes,false);if(h.length&&h[0].distance<dist){dist=h[0].distance;hit=c;}}
  if(hit&&dist<12){NF.damageCrate(hit);return;}
 }
 nfOldShoot(alt);
};
NF.updateBar=function(){document.getElementById('red-score').textContent=NF.red;document.getElementById('blue-score').textContent=NF.blue;document.getElementById('match-clock').textContent=Math.floor(NF.matchLeft/60).toString().padStart(2,'0')+':'+Math.floor(NF.matchLeft%60).toString().padStart(2,'0');};
const nfOldUpdate=update;
update=function(dt){
 nfOldUpdate(dt);
 if(!game.running||currentMode!=='online'||!NF.started)return;
 NF.matchLeft=Math.max(0,NF.matchLeft-dt);
 if(NF.airdropLeft>0){NF.airdropLeft-=dt;document.getElementById('crate-hint').textContent='AIRDROP ЧЕРЕЗ '+Math.ceil(NF.airdropLeft/60).toString().padStart(2,'0')+':'+Math.ceil(NF.airdropLeft%60).toString().padStart(2,'0');if(NF.airdropLeft<=0){NF.airdrop=NF.makeCrate(true);document.getElementById('crate-hint').textContent='ЗОЛОТОЙ AIRDROP · РАЗРУШЬ ЕГО';}}
 NF.updateBar();
 if(NF.matchLeft<=0||NF.red>=20||NF.blue>=20)NF.finish();
};
NF.finish=function(){
 if(!NF.started)return;NF.started=false;game.running=false;if(document.pointerLockElement)document.exitPointerLock();
 const win=NF.red===NF.blue?'DRAW':(NF.red>NF.blue?'RED':'BLUE');
 const panel=document.getElementById('gameover');panel.style.display='flex';panel.innerHTML='<h1 style="font-size:52px;color:'+(win==='RED'?'#ff4569':win==='BLUE'?'#45baff':'#fff')+';text-shadow:0 0 30px currentColor">'+(win==='DRAW'?'НИЧЬЯ':win+' TEAM VICTORY')+'</h1><p style="font-size:22px;margin:18px">RED '+NF.red+' : '+NF.blue+' BLUE</p><button id="nf-lobby">В ЛОББИ</button>';document.getElementById('nf-lobby').onclick=()=>{NF.started=false;document.getElementById('matchbar').style.display='none';document.getElementById('crate-hint').style.display='none';showLobby();};
};
const nfOldBind=bindOnline;
bindOnline=function(){
 nfOldBind();
 if(!onlineConn||onlineConn.__nfBound)return;onlineConn.__nfBound=true;
 onlineConn.on('data',d=>{
  if(!d||!d.type)return;
  if(d.type==='nf-team'){NF.remoteTeam=d.team;if(NF.teamReady)nfBeginMatch();}
  if(d.type==='nf-orb'&&NF.started&&NF.team!==NF.remoteTeam)playerTakeDamage(Math.min(100,Number(d.amount)||100));
  if(d.type==='nf-kill'){if(d.team==='red')NF.red++;else if(d.team==='blue')NF.blue++;NF.updateBar();}
 });
 // host opens team picker after connection rather than starting immediately
};


// Team duel combat synchronization and score authority (room peer exchange).
const nfShootCrateAware=shoot;
shoot=function(alt){
 if(currentMode==='online'&&NF.started&&remoteAvatar&&remoteAvatar.visible&&NF.team!==NF.remoteTeam){
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const hits=ray.intersectObject(remoteAvatar,true);
  if(hits.length&&hits[0].distance<220){
   const w=WEAPONS[player.weaponKey]||WEAPONS.rifle;
   const amount=w.melee?0:(w.damage||20);
   if(amount>0){nfSend({type:'nf-hit',amount:Math.min(120,amount),from:NF.team});return;}
  }
 }
 nfShootCrateAware(alt);
};
if(typeof bindOnline==='function'){
 const nfBind2=bindOnline;
 bindOnline=function(){
  nfBind2();
  if(!onlineConn||onlineConn.__nfCombatBound)return;onlineConn.__nfCombatBound=true;
  onlineConn.on('data',d=>{
   if(!d||!d.type)return;
   if(d.type==='nf-hit'&&NF.started&&d.from!==NF.team){
    const wasAlive=!player.dead;playerTakeDamage(Math.max(1,Math.min(120,Number(d.amount)||20)));
    if(wasAlive&&player.dead){nfSend({type:'nf-kill',team:d.from});}
   }
   if(d.type==='nf-kill'){if(d.team==='red')NF.red++;else if(d.team==='blue')NF.blue++;NF.updateBar();if(NF.red>=20||NF.blue>=20)NF.finish();}
  });
 };
}

