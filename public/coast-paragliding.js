import {hillFloor, inPark} from "./space-walk-layout.js";
import {ground, inWater, onHeadland, shore} from "./pohang-layout.js";

const forward = {x: -.8, z: .6};
const start = {x: 1124, z: -1082};
const length = 24;
const lip = {x: start.x + forward.x * length, z: start.z + forward.z * length};
export const paragliderSite = {
  rental: {x: 1128, z: -1085}, start, lip, forward, length, halfWidth: 3.2, deckY: 34.15
};
export const launchHeading = (Math.atan2(forward.x, -forward.z) * 180 / Math.PI + 360) % 360;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
export const recommendedBeach = {x: 79, z: -280};

// Pilots can circle inside a column or leave it at any height.
function currentAt(along, side, radius, strength) {
  return {x: start.x + along * forward.x + side * forward.z,
    z: start.z + along * forward.z - side * forward.x, radius, strength};
}
export const glideCurrents = [
  currentAt(105, 54, 50, 4.9), currentAt(145, -62, 50, -3.5),
  currentAt(380, -89, 75, 5.1), currentAt(465, 78, 64, -3.8),
  currentAt(772, 95, 87, 4.6), currentAt(885, -115, 72, -3.3),
  currentAt(1150, -73, 72, 4.3)
];

function runwayPoint(p) {
  const x = p.x - start.x, z = p.z - start.z;
  return {along: x * forward.x + z * forward.z, side: x * forward.z - z * forward.x};
}
export function launchDeckFloor(p) {
  if (Math.abs(p.x - start.x) > length || Math.abs(p.z - start.z) > length) return null;
  const {along, side} = runwayPoint(p);
  return along >= 0 && along <= length && Math.abs(side) <= paragliderSite.halfWidth ? paragliderSite.deckY : null;
}
export function atGliderRental(p) {
  return Math.hypot(p.x - paragliderSite.rental.x, p.z - paragliderSite.rental.z) < 3.5;
}

// The headland and the cove link the park to the existing playable beach and swimming area.
export function inLaunchCove(p) {
  return p.z >= -1175 && p.z <= -810 && p.x >= 380 && p.x <= 1350 &&
    (onHeadland(p) || inWater(p) || Math.abs(p.x - shore(p.z)) < 8);
}
export function flightSurface(p) {
  const deck = launchDeckFloor(p);
  if (deck != null) return deck;
  if (inPark(p)) return hillFloor(p);
  return inWater(p) ? 0 : ground(p);
}

export function createRunUp() {
  let meters = 0, lastStep = -Infinity;
  function clear() { meters = 0; lastStep = -Infinity; }
  return {
    clear,
    step(from, to, running, time) {
      const {along, side} = runwayPoint(to);
      const dx = to.x - from.x, dz = to.z - from.z;
      const advance = dx * forward.x + dz * forward.z;
      if (!running || along < -7 || along > length + 1 || Math.abs(side) > paragliderSite.halfWidth ||
          advance <= 0 || advance < Math.hypot(dx, dz) * .65 || advance > 1.5) {
        clear();
        return;
      }
      // Movement itself breaks the run on stopping. Allow a long rendered frame on mobile.
      if (time - lastStep > 2200) meters = 0;
      meters += advance;
      lastStep = time;
    },
    ready(p, time) {
      const {along, side} = runwayPoint(p);
      return meters >= 6 && time - lastStep <= 2200 && along >= length - 4.5 &&
        along <= length + .65 && Math.abs(side) <= paragliderSite.halfWidth;
    }
  };
}

// A band of rising sea air carries a straight launch out across Yeongil Bay.
export function glideWind(p, height) {
  const {along, side} = runwayPoint(p);
  let wind = 0;
  if (along > 85 && along < 810 && Math.abs(side) < 160) {
    const center = Math.sin(Math.PI * (along - 85) / 725);
    wind = 1.48 * center * center * (1 - (side / 160) ** 2) * clamp((65 - height) / 12, 0, 1);
  }
  for (const current of glideCurrents) {
    const dx = (p.x - current.x) / current.radius, dz = (p.z - current.z) / current.radius;
    const distance2 = dx * dx + dz * dz;
    if (distance2 >= 1) continue;
    const heightFactor = current.strength > 0 ? clamp((150 - height) / 25, 0, 1) : 1;
    wind += current.strength * (1 - distance2) ** 2 * heightFactor;
  }
  return wind;
}

export function launchGlider(p) {
  return {x: p.x, z: p.z, height: paragliderSite.deckY + .08, heading: launchHeading,
    speed: 7.8, bank: 0, pitch: 0, wind: 0, climb: 0, age: 0, approach:0, deployment:0};
}

export function flyGlider(flight, dt, steer, pitch, canPass, surfaceAt=flightSurface) {
  // Small steps also catch narrow terrain edges on a slow frame.
  let remaining = clamp(dt, 0, .3);
  while (remaining > 1e-6) {
    const step = Math.min(remaining, 1 / 45);
    remaining -= step;
    flight.age += step;
    flight.bank += (clamp(steer, -1, 1) * .55 - flight.bank) * -Math.expm1(-step * 3.4);
    flight.heading = (flight.heading + flight.bank * 102 * step + 360) % 360;
    const stick = clamp(pitch, -1, 1);
    const desiredPitch = -stick * (stick < 0 ? .42 : .24);
    flight.pitch += (desiredPitch - flight.pitch) * -Math.expm1(-step * 3.1);
    const dive = Math.max(0, flight.pitch / .42), brake = Math.max(0, -flight.pitch / .24);
    const turnDrag = 3.8 * (flight.bank / .55) ** 2;
    const targetSpeed = Math.max(5,16 + dive * 10.5 - brake * 5.6 - turnDrag - 7.5 * (flight.approach??0));
    flight.speed += (targetSpeed - flight.speed) * -Math.expm1(-step * .95);
    const angle = flight.heading * Math.PI / 180, distance = flight.speed * step;
    const next = {x: flight.x + Math.sin(angle) * distance, z: flight.z - Math.cos(angle) * distance};
    if (!canPass || canPass(next, flight.height)) {
      flight.x = next.x;
      flight.z = next.z;
    } else {
      // Glide along an obstruction while leaving the heading under the pilot's control.
      if (canPass({x: next.x, z: flight.z}, flight.height)) flight.x = next.x;
      else if (canPass({x: flight.x, z: next.z}, flight.height)) flight.z = next.z;
      flight.speed = Math.max(5, flight.speed - 8 * step);
    }
    flight.wind = glideWind(flight, flight.height);
    const launchRise = Math.max(0, 1 - flight.age / .7) * 4.8;
    flight.climb = launchRise + flight.wind - .83 - dive * 5.8 + brake * .20 - Math.abs(flight.bank) * .85;
    flight.height += flight.climb * step;
    const floor=surfaceAt(flight), clearance=flight.height-floor;
    flight.deployment=clamp(flight.age/.60,0,1);
    const flare=flight.age>1&&flight.climb<0?clamp(1-clearance/(4.8-flight.climb*.72),0,1):0;
    flight.approach+=(flare-flight.approach)*-Math.expm1(-step*7);
    if (clearance<=0) {
      flight.height=floor;
      return true;
    }
  }
  return false;
}

// Keep moving along the last heading while the pilot takes weight on their feet or settles into the water.
export function settleGlider(f,dt,wetAt,surfaceAt,canPass){
  if(f.landing==null){
    f.landing=0;f.water=wetAt(f);f.impact=clamp((-f.climb+.09*f.speed)/9,0,1);
    f.touchSpeed=clamp(f.speed*(f.water ? .44 : .48),2,10);
    f.duration=f.water?1.65:1.30+.32*f.impact;
  }
  let remaining=clamp(dt,0,.3);
  while(remaining>1e-6&&f.landing<1){
    const step=Math.min(remaining,1/45,(1-f.landing)*f.duration);
    remaining-=step;
    const middle=f.landing+step/(2*f.duration);
    const speed=f.touchSpeed*(1-middle)**(f.water?3.3:1.85);
    const angle=f.heading*Math.PI/180;
    const next={x:f.x+Math.sin(angle)*speed*step,z:f.z-Math.cos(angle)*speed*step,height:f.height};
    const floor=surfaceAt(f);
    const accessible=point=>{
      const level=surfaceAt(point);
      return wetAt(point)===f.water&&Math.abs(level-floor)<.20&&canPass(point,level);
    };
    if(accessible(next)){f.x=next.x;f.z=next.z;}
    else if(accessible({...next,x:f.x}))f.z=next.z;
    else if(accessible({...next,z:f.z}))f.x=next.x;
    else f.touchSpeed=0;
    f.landing=Math.min(1,f.landing+step/f.duration);
    const sink=f.landing*f.landing*(3-2*f.landing);
    f.height=surfaceAt(f)-(f.water?1.035*sink:0);
    f.bank*=Math.exp(-step*7);f.pitch*=Math.exp(-step*7);
    f.approach=1;f.speed=speed;
    if(f.landing>1-1e-8)f.landing=1;
  }
  return f.landing===1;
}
