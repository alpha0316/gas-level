import type React from 'react';
import { clamp } from './gas';

/**
 * One shared tilt value for every cylinder on screen: the phone's own tilt sensor when it is
 * available, plus a drag offset that springs back to level when the finger lifts.
 */
export const tilt = {
  device: 0,
  /** Forward/back lean in radians, measured from how the phone is normally being held. */
  pitch: 0,
  /** How hard the phone is being moved along the screen's x and y, in g. Throws the liquid the other way. */
  pushX: 0,
  pushY: 0,
  deviceLive: false,
  drag: 0,
  dragV: 0,
  dragging: false,
  get value() { return (this.deviceLive ? this.device : 0) + this.drag; },
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let restPitch: number | null = null, lastEvent = 0;

/** Works out which way gravity points on the screen, so tilt reads the same upright, reclined or flat. */
function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  const rad = Math.PI / 180, b = e.beta * rad, g = e.gamma * rad;
  const a = (screen.orientation?.angle ?? 0) * rad;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b), z = -Math.cos(b) * Math.cos(g);
  gDev = { x: dx, y: dy, z };
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  tilt.deviceLive = true;
  tilt.device = clamp(Math.atan2(x, Math.hypot(y, z)), -1.2, 1.2);
  // forward/back is relative to the resting hold, which follows slowly. It means nothing on its side, so skip it there
  if (Math.hypot(y, z) < 0.3) return;
  const pitch = Math.atan2(-z, -y), now = performance.now();
  if (restPitch === null) restPitch = pitch;
  const dt = Math.min(0.1, (now - lastEvent) / 1000);
  lastEvent = now;
  restPitch = wrap(restPitch + wrap(pitch - restPitch) * (1 - Math.exp(-dt / 5)));
  tilt.pitch = clamp(wrap(pitch - restPitch), -0.6, 0.6);
}

let lastMotion = 0;
/** Moving or shaking the phone. iOS and Android report opposite signs, so compare with known gravity to tell them apart. */
let gDev = { x: 0, y: -1, z: 0 };
function onMotion(e: DeviceMotionEvent) {
  const m = e.acceleration, r = e.accelerationIncludingGravity;
  if (!tilt.deviceLive || m?.x == null || m.y == null || r?.x == null || r.y == null) return;
  const rest = (r.x - m.x) * gDev.x + (r.y - m.y) * gDev.y + ((r.z ?? 0) - (m.z ?? 0)) * gDev.z;
  const sign = rest > 0 ? -1 : 1;   // per the spec, a still phone reads opposite to gravity
  const a = (screen.orientation?.angle ?? 0) * Math.PI / 180;
  const x = (sign * m.x) / 9.81, y = (sign * m.y) / 9.81;
  tilt.pushX += (clamp(x * Math.cos(a) - y * Math.sin(a), -1.5, 1.5) - tilt.pushX) * 0.4;
  tilt.pushY += (clamp(x * Math.sin(a) + y * Math.cos(a), -0.6, 0.6) - tilt.pushY) * 0.4;
  lastMotion = performance.now();
}

let started = false;
export function startTilt() {
  if (started) return;
  started = true;
  addEventListener('deviceorientation', onOrientation);
  addEventListener('devicemotion', onMotion);
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (now - lastMotion > 150) tilt.pushX = tilt.pushY = 0;   // the sensor went quiet
    if (!tilt.dragging) {
      const acc = -60 * tilt.drag - 7 * tilt.dragV;
      tilt.dragV += acc * dt;
      tilt.drag += tilt.dragV * dt;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

type IOSOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
/** iOS Safari only gives the tilt sensor after the person taps to allow it. */
// Only iOS Safari asks before sharing motion; some desktop browsers expose the method without needing it.
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const tiltNeedsPermission = () =>
  isIOS() && typeof DeviceOrientationEvent !== 'undefined' && typeof (DeviceOrientationEvent as IOSOrientation).requestPermission === 'function';
/** 'ask' means iOS refused because there was no tap yet, so nobody has been asked. */
export async function requestTiltPermission(): Promise<'granted' | 'denied' | 'ask'> {
  try {
    if ((await (DeviceOrientationEvent as IOSOrientation).requestPermission!()) !== 'granted') return 'denied';
    // Safari can ignore a listener added before permission, so attach it again
    removeEventListener('deviceorientation', onOrientation);
    addEventListener('deviceorientation', onOrientation);
    removeEventListener('devicemotion', onMotion);
    addEventListener('devicemotion', onMotion);
    return 'granted';
  }
  catch { return 'ask'; }
}

/** Sideways drag tilts the liquid. Returns pointer handlers to spread onto an element. */
export function tiltDragHandlers(onVertical?: (dyFraction: number, start: number) => void, getStart?: () => number) {
  let id = -1, x0 = 0, y0 = 0, a0 = 0, lock: '' | 'x' | 'y' = '', h = 1, l0 = 0;
  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; a0 = tilt.drag; lock = '';
      h = e.currentTarget.getBoundingClientRect().height; l0 = getStart ? getStart() : 0;
      if (onVertical) e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!lock && Math.hypot(dx, dy) > 6) lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (lock === 'x') { tilt.dragging = true; tilt.dragV = 0; tilt.drag = clamp(a0 + dx * 0.006, -1.05, 1.05); }
      if (lock === 'y' && onVertical) onVertical(-dy / (h * 0.62), l0);
    },
    onPointerUp(e: React.PointerEvent<HTMLElement>) { if (e.pointerId === id) { id = -1; tilt.dragging = false; } },
    onPointerCancel() { id = -1; tilt.dragging = false; },
  };
}
