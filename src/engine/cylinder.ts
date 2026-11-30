// @ts-nocheck -- ported as-is from the prototype; the public surface below is typed.
/**
 * The 3D cylinder: glass body, collar, brass valve and handwheel, a liquid whose surface
 * stays level with gravity and sloshes, and bubbles that rise, merge (a collision) and pop.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface CylinderEngine {
  /** Advance the simulation and draw one frame. level is 0..1, tilt (sideways) and pitch (forward/back) are in radians. */
  frame(dt: number, t: number, tilt: number, level: number, pitch?: number, pushX?: number, pushY?: number): void;
  resize(width: number, height: number, pixelRatio: number): void;
  /** Push the liquid sideways, e.g. when the view is picked up. */
  jolt(amount: number): void;
  stats(): { collisionsPerSecond: number; bubbles: number };
  dispose(): void;
}

export function createCylinder(canvas: HTMLCanvasElement, opts: { reducedMotion?: boolean } = {}): CylinderEngine | null {
const reduce = !!opts.reducedMotion;
/* ---------- the cylinder, built in three.js ---------- */
let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false}); } catch(e){ return null; }
const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffffff');
const camera = new THREE.PerspectiveCamera(20, 1, .1, 50);
{
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
}
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2.5, 4, 3); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9dce0, .6));
const LIGHT_DIR = sun.position.clone().normalize();

const V2 = (x, y)=> new THREE.Vector2(x, y);
const cyl = new THREE.Group(); scene.add(cyl);

/* glass: clear in the middle, grey at the edges, with a soft vertical highlight */
const glassMat = side => new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, side,
  uniforms:{ uEdge:{value:new THREE.Color('#b9bfc7')} },
  vertexShader:`varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform vec3 uEdge; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
      float nv = clamp(abs(dot(N, vV)), 0., 1.), fr = pow(1. - nv, 2.4);
      vec3 vn = normalize((viewMatrix*vec4(N,0.)).xyz);
      float streak = smoothstep(.62, .7, vn.x)*smoothstep(.86, .74, vn.x) + .6*smoothstep(-.5, -.42, vn.x)*smoothstep(-.3, -.38, vn.x);
      float a = .02 + fr*.46 + streak*.2;
      vec3 col = mix(uEdge, vec3(1.), streak);
      gl_FragColor = vec4(col, clamp(a, 0., .9));
    }`
});
const GLASS_BACK = glassMat(THREE.BackSide), GLASS_FRONT = glassMat(THREE.FrontSide);
function glass(geo){ const b = new THREE.Mesh(geo, GLASS_BACK), f = new THREE.Mesh(geo, GLASS_FRONT); b.renderOrder = 3; f.renderOrder = 4; cyl.add(b, f); }

/* outer body, measured from the design: ribbed foot band, straight wall, short broad shoulder with a flat top */
const W_R = .558, WALL_TOP = 1.5, SH_H = .335, TOP_R = .4, TOP = WALL_TOP + SH_H;
const body = [V2(0,0), V2(.42,0), V2(.49,.015), V2(.522,.05), V2(.532,.12), V2(.534,.17), V2(.512,.185), V2(.536,.2), V2(.538,.27), V2(.514,.285), V2(.54,.3),
  V2(.546,.4), V2(.552,.43), V2(.54,.445), V2(W_R,.47), V2(W_R, WALL_TOP)];
for (let i = 1; i <= 18; i++){ const a = i/18*Math.PI/2; body.push(V2(TOP_R + (W_R - TOP_R)*Math.cos(a), WALL_TOP + SH_H*Math.sin(a))); }
body.push(V2(.11, TOP + .004), V2(.1, TOP + .01));
glass(new THREE.LatheGeometry(body, 96));
/* the raised ring just above the middle of the body */
const seam = new THREE.TorusGeometry(W_R + .004, .016, 12, 96); seam.rotateX(Math.PI/2); seam.translate(0, 1.25, 0); glass(seam);
const seam2 = new THREE.TorusGeometry(W_R + .002, .007, 8, 96); seam2.rotateX(Math.PI/2); seam2.translate(0, 1.29, 0); glass(seam2);

/* the inside: what the liquid fills */
const IN_BOT = .06, IN_R = .53, IN_WALL = WALL_TOP - .02, IN_DOME = SH_H - .04, IN_TOP_R = TOP_R - .03;
const IN_TOP = IN_WALL + IN_DOME;
const inR = y => { if (y < IN_BOT || y > IN_TOP) return 0; if (y <= IN_WALL) return IN_R; const u = (y - IN_WALL)/IN_DOME; return IN_TOP_R + (IN_R - IN_TOP_R)*Math.sqrt(Math.max(0, 1 - u*u)); };
const inner = [V2(0, IN_BOT), V2(IN_R - .02, IN_BOT), V2(IN_R, IN_BOT + .02), V2(IN_R, IN_WALL)];
for (let i = 1; i <= 16; i++){ const a = i/16*Math.PI/2; inner.push(V2(IN_TOP_R + (IN_R - IN_TOP_R)*Math.cos(a), IN_WALL + IN_DOME*Math.sin(a))); }
inner.push(V2(0, IN_TOP));

/* liquid: drops everything above a tilting plane; back faces paint the surface */
const liquidMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, side:THREE.DoubleSide,
  uniforms:{ uN:{value:new THREE.Vector3(0,1,0)}, uNw:{value:new THREE.Vector3(0,1,0)}, uD:{value:.8}, uDeep:{value:new THREE.Color()}, uLight:{value:new THREE.Color()},
    uWave:{value:0}, uBend:{value:new THREE.Vector2()}, uTime:{value:0}, uLightDir:{value:LIGHT_DIR} },
  vertexShader:`varying vec3 vL; varying vec3 vW; varying vec3 vN;
    void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform vec3 uN, uNw, uDeep, uLight, uLightDir; uniform float uD, uWave, uTime; uniform vec2 uBend;
    varying vec3 vL; varying vec3 vW; varying vec3 vN;
    void main(){
      float wave = uWave*sin(vL.x*7. + uTime*4.2)*sin(vL.z*6. + uTime*3.4) + uWave*.35*sin(vL.x*13. - uTime*5.);
      wave -= dot(uBend, vL.xz)*(dot(vL.xz, vL.xz)/.28 - .6);
      float d = dot(vL, uN) - uD;
      if (d > wave) discard;
      vec3 V = normalize(cameraPosition - vW), col; float a;
      if (!gl_FrontFacing){
        vec3 Nw = normalize(uNw);
        float fr = pow(1. - max(dot(Nw, V), 0.), 3.);
        float ripple = .5 + .5*sin(vL.x*40. + uTime*5.)*sin(vL.z*37. - uTime*4.);
        col = mix(uLight*1.1, vec3(.75, .9, 1.), .2 + fr*.5 + ripple*.12) + pow(max(dot(reflect(-uLightDir, Nw), V), 0.), 60.)*.9;
        a = .9;
      } else {
        vec3 N = normalize(vN); float nv = max(dot(N, V), 0.), fr = pow(1. - nv, 1.6);
        float depth = clamp((uD - dot(vL, uN))/.9, 0., 1.);
        col = mix(uLight, uDeep, .25 + depth*.6);
        col = mix(col, uLight*1.25, fr*.55) * (.86 + .2*max(dot(N, uLightDir), 0.));
        float men = smoothstep(.03, 0., wave - d); col = mix(col, vec3(.72, .88, 1.), men*.65);
        a = .82 + fr*.12;
      }
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const liquidGeo = new THREE.LatheGeometry(inner, 72);
const liquidBackMat = liquidMat.clone(); liquidBackMat.side = THREE.BackSide; liquidBackMat.uniforms = liquidMat.uniforms;
liquidMat.side = THREE.FrontSide;
const liquidBack = new THREE.Mesh(liquidGeo, liquidBackMat); liquidBack.renderOrder = 1;
const liquid = new THREE.Mesh(liquidGeo, liquidMat); liquid.renderOrder = 2;
cyl.add(liquidBack, liquid);

/* the collar, valve and handwheel */
const plastic = new THREE.MeshPhysicalMaterial({color:'#D9DCE0', roughness:.5, clearcoat:.35, clearcoatRoughness:.5, side:THREE.DoubleSide});
const plasticIn = new THREE.MeshStandardMaterial({color:'#B9BEC4', roughness:.6, side:THREE.DoubleSide});
const brass = new THREE.MeshPhysicalMaterial({color:'#C9993F', metalness:1, roughness:.26, clearcoat:.3});
const copper = new THREE.MeshPhysicalMaterial({color:'#A4532E', metalness:1, roughness:.32});
const rubber = new THREE.MeshStandardMaterial({color:'#34373B', roughness:.62});
const clearPlastic = glassMat(THREE.FrontSide);
const ringProfile = (r0, r1, y0, y1, b = .014)=> [V2(r0, y0 + b), V2(r0 + b, y0), V2(r1 - b, y0), V2(r1, y0 + b), V2(r1, y1 - b), V2(r1 - b, y1), V2(r0 + b, y1), V2(r0, y1 - b), V2(r0, y0 + b)];
const lathe = (pts, mat, phiStart = 0, phiLen = Math.PI*2, seg = 72)=> { const m = new THREE.Mesh(new THREE.LatheGeometry(pts, seg, phiStart, phiLen), mat); cyl.add(m); return m; };
/* collar: sits on the flat top; wide front and back windows, slotted side handles, and a hand hole in the top ring */
const C0 = .33, C1 = .39, CB = TOP - .02, CT = 2.4, BAND = .075;
const WIN = Math.asin(.19/C1);
const SL0 = CB + .16, SL1 = CB + .38;   // the vertical slots in each handle
lathe(ringProfile(C0 - .01, C1, CB, CB + .06), plastic);
lathe([V2(TOP_R - .02, TOP + .002), V2(C0 - .01, TOP + .002)], plasticIn);
for (const side of [-1, 1]){
  const mid = side > 0 ? Math.PI/2 : Math.PI*1.5, half = Math.PI/2 - WIN, slotHalf = .07;
  let a0 = mid - half;
  for (const g of [-.38, .38]){
    const s0 = mid + g - slotHalf;
    lathe(ringProfile(C0, C1, CB + .04, CT - BAND + .01), plastic, a0, s0 - a0, 24);
    lathe(ringProfile(C0, C1, CB + .04, SL0), plastic, s0, slotHalf*2, 8);
    lathe(ringProfile(C0, C1, SL1, CT - BAND + .01), plastic, s0, slotHalf*2, 8);
    lathe([V2(C0 + .006, SL0), V2(C0 + .006, SL1)], plasticIn, s0, slotHalf*2, 8);
    a0 = s0 + slotHalf*2;
  }
  lathe(ringProfile(C0, C1, CB + .04, CT - BAND + .01), plastic, a0, mid + half - a0, 24);
}
const topRing = [V2(C0, CT - BAND), V2(C1, CT - BAND), V2(C1 + .004, CT - .025), V2(C1 - .022, CT), V2(C0 + .022, CT), V2(C0 - .004, CT - .025), V2(C0, CT - BAND)];
const HOLE = .26;
lathe(topRing, plastic, Math.PI + HOLE, Math.PI*2 - 2*HOLE, 72);
lathe(ringProfile(C0, C1, CT - BAND, CT - BAND + .018), plastic, Math.PI - HOLE, HOLE*2, 12);
lathe(ringProfile(C0, C1, CT - .018, CT), plastic, Math.PI - HOLE, HOLE*2, 12);

/* clear neck ring, then the brass valve, sized from the design */
const neck = new THREE.Mesh(new THREE.CylinderGeometry(.092, .104, .1, 48), clearPlastic); neck.position.y = TOP + .05; neck.renderOrder = 4; cyl.add(neck);
for (const y of [TOP + .025, TOP + .07]){ const t = new THREE.TorusGeometry(.1, .008, 8, 48); t.rotateX(Math.PI/2); t.translate(0, y, 0); const m = new THREE.Mesh(t, clearPlastic); m.renderOrder = 4; cyl.add(m); }
const pc = (r, h, mat, x, y, z, seg = 40, r2 = r)=> { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat); m.position.set(x, y, z); cyl.add(m); return m; };
const VB = TOP + .065;
pc(.055, .04, brass, 0, VB + .01, 0, 6);
pc(.072, .21, brass, 0, VB + .13, 0, 8).rotation.y = Math.PI/8;
pc(.082, .035, brass, 0, VB + .245, 0, 6);
const sideOut = pc(.05, .1, brass, -.105, VB + .13, 0, 24); sideOut.rotation.z = Math.PI/2;
const sideNut = pc(.058, .035, brass, -.15, VB + .13, 0, 6); sideNut.rotation.z = Math.PI/2;
const rightNub = pc(.04, .06, brass, .09, VB + .115, .01, 6); rightNub.rotation.z = Math.PI/2;
const port = pc(.045, .06, brass, .015, VB + .13, .07, 24); port.rotation.x = Math.PI/2;
const portIn = pc(.026, .062, copper, .015, VB + .13, .073, 24); portIn.rotation.x = Math.PI/2;
pc(.03, .05, brass, 0, VB + .285, 0);
/* handwheel: dark, ridged, slightly domed, just under the top ring */
const WY = VB + .33;
const wheelGeo = new THREE.CylinderGeometry(.095, .108, .075, 72, 3); const wp = wheelGeo.attributes.position;
for (let i = 0; i < wp.count; i++){ const x = wp.getX(i), z = wp.getZ(i), r = Math.hypot(x, z); if (r > .07){ const a = Math.atan2(z, x), k = 1 + .045*Math.max(0, Math.cos(a*9)); wp.setX(i, x*k); wp.setZ(i, z*k); } }
wheelGeo.computeVertexNormals();
const wheel = new THREE.Mesh(wheelGeo, rubber); wheel.position.y = WY; cyl.add(wheel);
const cap = new THREE.Mesh(new THREE.SphereGeometry(.097, 40, 12, 0, Math.PI*2, 0, Math.PI/2), rubber); cap.scale.y = .3; cap.position.y = WY + .037; cyl.add(cap);

/* soft shadow on the card */
const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sg = sc.getContext('2d');
const rg = sg.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(20,24,30,.28)'); rg.addColorStop(.6, 'rgba(20,24,30,.08)'); rg.addColorStop(1, 'rgba(20,24,30,0)');
sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc), transparent:true, depthWrite:false}));
shadow.rotation.x = -Math.PI/2; shadow.position.y = .001; shadow.renderOrder = 1; scene.add(shadow);

/* ---------- liquid physics: the surface stays level with real gravity and sloshes ---------- */
// points spread evenly through the inside, used to find where the surface sits for any tilt
const SAMPLES = (()=>{ const a = []; let s = 7; const r = ()=> (s = (s*16807) % 2147483647)/2147483647;
  while (a.length < 2400){ const x = (r()*2 - 1)*IN_R, z = (r()*2 - 1)*IN_R, y = IN_BOT + r()*(IN_TOP - IN_BOT); if (Math.hypot(x, z) < inR(y)) a.push(new THREE.Vector3(x, y, z)); } return a; })();
const proj = new Float32Array(SAMPLES.length);
const MAX_FILL = .82, MAX_SLOPE = 2.4;
const slosh = { nx:0, nz:0, vx:0, vz:0, bx:0, bz:0, d:.8, wave:0 };
const surfN = new THREE.Vector3(0, 1, 0), gCam = new THREE.Vector3(), gLoc = new THREE.Vector3(), qInv = new THREE.Quaternion();
function stepLiquid(dt, tilt, frac, pitch, pushX, pushY){
  // gravity in the cylinder's own frame
  tilt = clamp(tilt, -1.2, 1.2);
  gCam.set(Math.sin(tilt), -Math.cos(tilt)*Math.cos(pitch), -Math.cos(tilt)*Math.sin(pitch));
  gCam.x -= pushX; gCam.y -= pushY;   // a moving tank leaves its contents behind
  gCam.normalize();
  qInv.copy(cyl.quaternion).invert(); gLoc.copy(gCam).applyQuaternion(qInv);
  // the slope that makes the surface truly level (tangent, not sine), capped so it never turns over
  const gy = Math.max(.2, -gLoc.y), k = Math.min(1, MAX_SLOPE*gy/Math.max(1e-6, Math.hypot(gLoc.x, gLoc.z)));
  const tx = -gLoc.x/gy*k, tz = -gLoc.z/gy*k;
  // the first sloshing mode of a round tank: w^2 = k tanh(1.84 h/R), so a shallow fill rolls slowly and a deep one
  // swings as one heavy mass. Light damping carries the momentum; hard swings break and lose energy faster.
  const w = 6.4*Math.sqrt(Math.tanh(1.84*Math.max(.02, frac*(IN_TOP - IN_BOT))/IN_R));
  const n = Math.max(1, Math.ceil(dt*240)), h = dt/n, vx0 = slosh.vx, vz0 = slosh.vz;
  for (let i = 0; i < n; i++){
    const c = 2*w*(.085 + .022*Math.hypot(slosh.vx, slosh.vz));
    slosh.vx += (w*w*(tx - slosh.nx) - c*slosh.vx)*h; slosh.vz += (w*w*(tz - slosh.nz) - c*slosh.vz)*h;
    slosh.nx += slosh.vx*h; slosh.nz += slosh.vz*h;
    // running up against the walls takes most of the speed out of it
    const m = Math.hypot(slosh.nx, slosh.nz);
    if (m > MAX_SLOPE){
      const ux = slosh.nx/m, uz = slosh.nz/m, out = slosh.vx*ux + slosh.vz*uz;
      slosh.nx = ux*MAX_SLOPE; slosh.nz = uz*MAX_SLOPE;
      if (out > 0){ slosh.vx -= 1.25*out*ux; slosh.vz -= 1.25*out*uz; }
    }
  }
  const ax = dt ? clamp((slosh.vx - vx0)/dt, -60, 60) : 0, az = dt ? clamp((slosh.vz - vz0)/dt, -60, 60) : 0;
  // while the mass is still catching up the surface bends, piling against one wall first
  const bk = Math.min(1, dt*9);
  slosh.bx = lerp(slosh.bx, clamp(slosh.nx - tx, -.5, .5), bk); slosh.bz = lerp(slosh.bz, clamp(slosh.nz - tz, -.5, .5), bk);
  slosh.wave = lerp(slosh.wave, clamp(Math.hypot(slosh.vx, slosh.vz)*.009, 0, .03), Math.min(1, dt*5));
  surfN.set(clamp(slosh.nx, -MAX_SLOPE, MAX_SLOPE), 1, clamp(slosh.nz, -MAX_SLOPE, MAX_SLOPE)).normalize();
  if (frac <= .001){ slosh.d = -9; return {ax, az}; }
  for (let i = 0; i < SAMPLES.length; i++) proj[i] = SAMPLES[i].dot(surfN);
  proj.sort();
  slosh.d = proj[Math.min(SAMPLES.length - 1, Math.floor(frac*SAMPLES.length))];
  return {ax, az};
}

/* ---------- bubbles inside the liquid ---------- */
// gas boils off the bottom in a rising plume; bubbles swell as they climb, merge when they touch,
// gather briefly at the surface and pop. More liquid means more bubbles, so more of them collide.
const NB = 320, ND = 90;
const bubbleMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false,
  uniforms:{ uTint:{value:new THREE.Color('#9fd8ff')} },
  vertexShader:`varying vec3 vN; varying vec3 vV;
    void main(){
      vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.);
      vN = normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader:`uniform vec3 uTint; varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 N = normalize(vN); float nv = clamp(dot(N, vV), 0., 1.), rim = pow(1. - nv, 2.2);
      float spec = pow(max(dot(N, normalize(vec3(-.45, .6, .65))), 0.), 28.);
      float lower = smoothstep(.1, -.6, N.y)*smoothstep(.15, .6, 1. - nv);
      vec3 col = mix(uTint, vec3(1.), .35 + rim*.5) + spec;
      float a = .06 + rim*.8 + spec*.9 + lower*.25;
      gl_FragColor = vec4(col, clamp(a, 0., 1.));
    }`
});
const bubMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), bubbleMat, NB);
bubMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bubMesh.frustumCulled = false; bubMesh.renderOrder = 2.5; cyl.add(bubMesh);
const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubbleMat, ND);
dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dropMesh.frustumCulled = false; dropMesh.renderOrder = 3; cyl.add(dropMesh);

const B = [], D = [];
const up = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpM4 = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();
const SITES = Array.from({length:7}, (_, i)=> { const a = i*2.4, r = i ? .05 + .26*((i*37) % 10)/10 : 0; return {x:Math.cos(a)*r, z:Math.sin(a)*r, w: i ? .35 : 1.6}; });
const siteTotal = SITES.reduce((s, x)=> s + x.w, 0);
let spawnAcc = 0, collCount = 0; const sim = { collRate:0, count:0 };
function pickSite(){ let k = Math.random()*siteTotal; for (const s of SITES){ if ((k -= s.w) <= 0) return s; } return SITES[0]; }
function spawnBubble(){
  if (B.length >= NB) return;
  const s = pickSite(), j = .035;
  const p = new THREE.Vector3(s.x + (Math.random() - .5)*j, IN_BOT + .015, s.z + (Math.random() - .5)*j);
  if (p.dot(surfN) > slosh.d - .03) return;
  B.push({p, r:.006 + Math.random()*.012, vy:0, ph:Math.random()*6.28, sw:.6 + Math.random()*.8, state:0, t:0, life:0});
}
function splash(p, r){
  const n = Math.min(4, 1 + Math.round(r*90));
  for (let k = 0; k < n && D.length < ND; k++){
    const a = Math.random()*6.28, sp = .25 + Math.random()*.45;
    D.push({p:p.clone(), v:new THREE.Vector3(Math.cos(a)*sp*.35, .5 + Math.random()*.6, Math.sin(a)*sp*.35).addScaledVector(up, .2), r:.004 + Math.random()*.008, life:.35 + Math.random()*.3});
  }
  slosh.wave = Math.max(slosh.wave, Math.min(.012, slosh.wave + r*.04));
}
function stepBubbles(dt, frac, acc, t){
  up.set(-gLoc.x, -gLoc.y, -gLoc.z).normalize();     // buoyancy points away from gravity
  const depthAll = Math.max(.001, slosh.d - IN_BOT);
  // how fast new bubbles appear follows how much liquid there is
  const rate = frac < .004 ? 0 : 22 + frac*260;
  spawnAcc += rate*dt;
  while (spawnAcc >= 1){ spawnBubble(); spawnAcc -= 1; }
  for (let i = B.length - 1; i >= 0; i--){
    const b = B[i]; b.t += dt;
    const h = b.p.dot(surfN), top = slosh.d - b.r*.6;
    if (b.state === 0){
      // terminal velocity grows with size; a small side-to-side wobble, and the slosh drags them along
      const vt = .25 + 5.2*b.r;
      b.vy += (vt - b.vy)*Math.min(1, dt*6);
      const wob = Math.sin(t*7*b.sw + b.ph)*b.r*1.4;
      b.p.addScaledVector(up, b.vy*dt);
      b.p.x += (Math.cos(b.ph + t*2.3)*wob - acc.ax*.006)*dt*6; b.p.z += (Math.sin(b.ph + t*1.9)*wob - acc.az*.006)*dt*6;
      // lower pressure higher up lets each bubble swell as it rises
      const rise = clamp((h - IN_BOT)/depthAll, 0, 1);
      b.r = Math.min(.05, b.r*(1 + dt*(.35 + .9*rise)));
      if (h >= top){ b.state = 1; b.life = .25 + Math.random()*.6; b.p.addScaledVector(surfN, top - h); }
    } else {
      // floating on the surface: drift a little, then pop with a splash
      b.p.addScaledVector(surfN, (slosh.d - b.r*.5) - b.p.dot(surfN));
      b.p.x += Math.cos(b.ph)*dt*.04; b.p.z += Math.sin(b.ph)*dt*.04;
      b.life -= dt;
      if (b.life <= 0){ splash(b.p, b.r); B.splice(i, 1); continue; }
    }
    // keep inside the walls
    const rr = Math.hypot(b.p.x, b.p.z), R = inR(clamp(b.p.y, IN_BOT, IN_TOP)) - b.r;
    if (rr > R && rr > 0){ b.p.x *= R/rr; b.p.z *= R/rr; }
    if (frac < .004 || b.p.dot(surfN) > slosh.d + .05){ B.splice(i, 1); }
  }
  // touching bubbles merge into one bigger bubble: a collision
  for (let i = 0; i < B.length; i++){
    const a = B[i]; if (a.state) continue;
    for (let j = i + 1; j < B.length; j++){
      const c = B[j]; if (c.state) continue;
      const dx = c.p.x - a.p.x, dy = c.p.y - a.p.y, dz = c.p.z - a.p.z, rs = a.r + c.r;
      if (dx*dx + dy*dy + dz*dz > rs*rs*.8) continue;
      const r3 = a.r**3 + c.r**3, w = c.r**3/r3;
      a.p.lerp(c.p, w); a.r = Math.min(.055, Math.cbrt(r3)); a.vy = Math.max(a.vy, c.vy);
      B.splice(j, 1); j--; collCount++;
    }
  }
  for (let i = D.length - 1; i >= 0; i--){
    const d = D[i]; d.life -= dt; d.v.addScaledVector(up, -3.2*dt); d.p.addScaledVector(d.v, dt);
    if (d.life <= 0 || (d.v.dot(up) < 0 && d.p.dot(surfN) < slosh.d)) D.splice(i, 1);
  }
  for (let i = 0; i < B.length; i++){ const b = B[i]; const sq = b.state ? .82 : 1 + Math.min(.12, b.vy*.15);
    tmpM4.compose(b.p, tmpQ, tmpS.set(b.r/Math.sqrt(sq), b.r*sq, b.r/Math.sqrt(sq))); bubMesh.setMatrixAt(i, tmpM4); }
  bubMesh.count = B.length; bubMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < D.length; i++){ tmpM4.compose(D[i].p, tmpQ, tmpS.setScalar(D[i].r)); dropMesh.setMatrixAt(i, tmpM4); }
  dropMesh.count = D.length; dropMesh.instanceMatrix.needsUpdate = true;
  sim.collRate = lerp(sim.collRate, collCount/Math.max(dt, 1e-4), 1 - Math.exp(-dt/.8)); collCount = 0;
  sim.count = B.length;
}

/* ---------- the liquid's colour: a deep, saturated blue ---------- */
const BLUE_LIGHT = new THREE.Color('#1F7BFF'), BLUE_DEEP = new THREE.Color('#0838A8');
function resize(w, h, pr){
  if (!w || !h) return;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w/h;
  // frame the whole cylinder with a little air, from slightly above
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov/2)), H = 2.62, W = 1.2;
  const dist = Math.max(H/(2*t), W/(2*t*camera.aspect))*1.04;
  camera.position.set(0, 1.18 + dist*.2, dist); camera.lookAt(0, 1.16, 0);
  camera.updateProjectionMatrix();
}
const lean = { x:0, z:0, vx:0, vz:0 }, nWorld = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
cyl.rotation.order = 'ZXY';
/* the shifting weight rocks the cylinder on its foot by a few degrees, slightly behind the liquid */
function stepLean(dt, frac){
  if (reduce) return;
  nWorld.set(slosh.nx, 0, slosh.nz).applyAxisAngle(yAxis, cyl.rotation.y);
  const k = .1*Math.sqrt(frac), zT = clamp(nWorld.x*k, -.06, .06), xT = clamp(-nWorld.z*k, -.04, .04);
  lean.vz += (70*(zT - lean.z) - 11*lean.vz)*dt; lean.z += lean.vz*dt;
  lean.vx += (70*(xT - lean.x) - 11*lean.vx)*dt; lean.x += lean.vx*dt;
  cyl.rotation.z = lean.z; cyl.rotation.x = lean.x;
}
function frame(dt, t, tilt, level, pitch = 0, pushX = 0, pushY = 0){
  cyl.rotation.y = reduce ? 0 : Math.sin(t*.35)*.2;
  const frac = level*MAX_FILL;
  stepLean(dt, frac);
  cyl.updateMatrixWorld();
  const acc = stepLiquid(dt, tilt, frac, pitch, pushX, pushY);
  stepBubbles(reduce ? 0 : dt, frac, acc, t);
  liquidMat.uniforms.uLight.value.copy(BLUE_LIGHT); liquidMat.uniforms.uDeep.value.copy(BLUE_DEEP);
  liquidMat.uniforms.uN.value.copy(surfN); liquidMat.uniforms.uNw.value.copy(surfN).applyQuaternion(cyl.quaternion); liquidMat.uniforms.uD.value = slosh.d;
  liquidMat.uniforms.uBend.value.set(slosh.bx, slosh.bz);
  liquidMat.uniforms.uWave.value = slosh.wave; liquidMat.uniforms.uTime.value = t;
  liquid.visible = liquidBack.visible = frac > .001;
  renderer.render(scene, camera);
}
return {
  frame, resize,
  jolt(a){ slosh.vx += a; },
  stats(){ return { collisionsPerSecond: sim.collRate, bubbles: sim.count }; },
  dispose(){ scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose?.()); }); renderer.dispose(); }
};
}
