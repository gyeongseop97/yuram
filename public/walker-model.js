import {softTissue,fibresFinish} from "./sky-probe.js";
import {cupGrip} from "./cup-handle.js";
import {deliveryParcel,parcelHand} from "./delivery-parcel.js";
import {FEED_MS, PET_MS, JUMP_HEIGHT, avatarHands} from "./activities.js";
import {absorbLanding,advanceGait,ankleHeight,lateralBeat,supportHeight} from "./foot-motion.js";
import {groundFeet} from "./walker-grounding.js";
import {swimwearOptions} from "./beach-swimming.js";
import {createPlush} from "./plush-model.js";
import {plushItems} from "./plush-items.js";
import {bicyclePose} from "./bike-controls.js";
import {bikeFit,bikePedal,bikeRearFit,makeRidingBike} from "./sejong-bike-model.js";
import {isBikeDriver,isBikePassenger,isCycling} from "./sejong-bike.js";
import {scooterFit} from "./coast-scooter-fit.js";
import {CLINK_DURATION_MS,HAND_SPACING} from "./social-events.js";
import {makeUmbrella,makeWearables} from "./wearables-models.js";
import {alcoholGait,alcoholGlasses,alcoholLevel,gestureBody,gestureHands,MAX_ALCOHOL_LEVEL} from "./avatar-gestures.js";
import {DINING_TRAY_WIDTH,diningGesture,makeDiningUtensil} from "./dining-dishes.js";
import {makeTavernDining,tavernGesture} from "./tavern-table-gesture.js";
import {FACE_LINES,sculptedHead} from "./avatar-head.js";
import {FACE_SCALE,makeFaceAccessories} from "./avatar-face-accessories.js";
import {HAIR_STYLES,TALL_HAIR,makeHairGeometry} from "./avatar-hair.js";
import {makeSecondaryMotion} from "./avatar-springs.js";
import {LOOK_OPTIONS,SKIN_TONES} from "./look-options.js";
import {sculptHand} from "./avatar-hands.js";
import {makeTravelWardrobe} from "./travel-wardrobe.js";
import {frontDrape,makeLimbSkin} from "./avatar-skin.js";

const TAU = Math.PI * 2;
// Feet soaking in the stream rest still. A kick, started at position.kick on the room clock,
// lasts FOOT_KICK_MS: each foot flicks up and forward in turn, once per FOOT_BATH_PERIOD. The
// splash drawn in the world and its sound read the same age, so they land together.
export const FOOT_BATH_PERIOD = 900, FOOT_KICK_MS = 3600;
export const footKickAge = (position, clock) => {
  const age = clock-(position?.kick ?? -Infinity);
  return age >= 0 && age < FOOT_KICK_MS ? age : null;
};
export const footBathSwing = (age, foot) => age == null ? 0
  : Math.sin((age/FOOT_BATH_PERIOD+foot*.5)*TAU)*Math.min(1,age/180,(FOOT_KICK_MS-age)/320);
// The sound of the local walker's steps follows its feet. The page names that walker by `id`
// and is told through `step(foot, sprint)` each time one of its feet (0 right, 1 left) comes
// down, with how far the gait is into a run (0 to 1).
export const footfalls = {id:null, step:null};
const HAIR = HAIR_STYLES;
const EYES = LOOK_OPTIONS.eyes;
const BROWS = LOOK_OPTIONS.brows, MOUTHS = LOOK_OPTIONS.mouth;
const OUTFITS = LOOK_OPTIONS.outfit;
const storeTops = ["sailor","anorak","baseball"];
const fabricColor = value => typeof value==="string"&&/^#[a-f0-9]{6}$/i.test(value)?value:null;
const SIDE = [-1, 1];
// 3.5 heads including shoes, excluding stray hair. The world-space hand
// targets and seat surface stay fixed when the limbs change length.
const LEG = [.361,.343], ARM = [.266,.250];
const BODY = .675, HEAD = .528, WIDE = .800;
const HIP = .091, SHOULDER = .189, STANCE = .107, REACH = .76, GESTURE_REACH = .84;
const LIMB = {leg:[.097,.082], roomy:[.112,.096], arm:[.077,.064], bare:[.064,.055], padded:[.085,.075]};
const FOOT = [.747,.785,.763], HAND = .964;
const SOLE = .099, STANDING_HIP = LEG[0]+LEG[1]+SOLE+.009;
// Keeps the hips at bench height (.57 m) whatever the body scale.
const SEATED_HIPS = .574, WAIST_Y = -.036, WAIST_RADIUS = .108;
const SEAT_LIFT = SEATED_HIPS-(STANDING_HIP-.180)*BODY;
// A waterside seat specifies the stone top. Put the bottom of the seated waist on it.
const FOOT_BATH_ROOT_DEPTH = SEATED_HIPS+(WAIST_Y-WAIST_RADIUS)*BODY-.007;
export const footBathSeatBase = surface => surface-FOOT_BATH_ROOT_DEPTH;
const CYCLING_HIP = STANDING_HIP+.069;
const CYCLING_LIFT = bikeFit.saddleY+.09-CYCLING_HIP*BODY;
const CHAT_BUBBLE_MS = 6000;
const FACE_TONES = [
  {top:"#f8d1ad", middle:"#f5c8a3", chin:"#edb892", light:"#fff1d55d", cheek:"#e88e897a", radius:14},
  {top:"#f8c1aa", middle:"#f4b198", chin:"#e39b86", light:"#ffe2ce50", cheek:"#e57678a6", radius:18},
  {top:"#f8ae9e", middle:"#f09788", chin:"#df887b", light:"#ffd4c148", cheek:"#df636bc2", radius:22},
  {top:"#f69e96", middle:"#ef8078", chin:"#d76d68", light:"#ffc3b842", cheek:"#d54d59d2", radius:26},
  {top:"#f69a91", middle:"#ee7a74", chin:"#d96a64", light:"#ffc3b838", cheek:"#d74c56d8", radius:27},
  {top:"#f5958d", middle:"#ee746e", chin:"#d6655e", light:"#ffc3b838", cheek:"#d34a54dc", radius:28},
  {top:"#f39189", middle:"#eb6e68", chin:"#d4615a", light:"#ffc3b835", cheek:"#d14a52df", radius:29},
  {top:"#f28d85", middle:"#ea6965", chin:"#d05b55", light:"#ffc3b832", cheek:"#cf474ee0", radius:30},
  {top:"#f08983", middle:"#e96561", chin:"#cd5752", light:"#ffc3b830", cheek:"#ca444ce3", radius:31}
];
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const mix = (a, b, t) => a + (b - a) * t;

function canvasTexture(T, width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function oval(ctx, x, y, width, height, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, angle, 0, TAU);
  ctx.fill();
}

function softTint(ctx, x, y, radius, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "#ffffff00");
  oval(ctx, x, y, radius, radius, glow);
}

function tinted(hex, tone) {
  const channel = i => Math.min(255, Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * tone[i]));
  const alpha = hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1;
  return `rgba(${channel(0)},${channel(1)},${channel(2)},${alpha.toFixed(3)})`;
}
const EYE_SHAPES = {
  round:{wide:14.4,tall:19.6,tilt:0}, bright:{wide:15.2,tall:20.6,tilt:0,sparkle:true},
  almond:{wide:16.2,tall:15.0,tilt:-.20,wing:1.5}, gentle:{wide:14.6,tall:18.2,tilt:.17},
  sleepy:{wide:15.0,tall:18.4,tilt:.05,lid:.42},
  // Narrower eyes under a firm, straight lid.
  sharp:{wide:15.6,tall:15.6,tilt:-.04,lid:.17,level:true}, fierce:{wide:15.8,tall:13.6,tilt:-.21,lid:.30,level:true}
};

function faceTexture(T, eyes, blink, blushLevel, brows = "soft", mouth = "smile", skin = "light") {
  const colors = FACE_TONES[blushLevel], tone = SKIN_TONES[skin] ?? SKIN_TONES.light;
  const liner = "#2f1f1d", angleOf = height => Math.acos(height) / Math.PI * 256;
  const eyeY = angleOf(FACE_LINES.eye), browY = eyeY - 26.8, mouthY = angleOf(FACE_LINES.mouth);
  const cheekY = angleOf(FACE_LINES.cheek), noseY = angleOf(FACE_LINES.nose) + 4.5, gap = 30.8;
  return canvasTexture(T, 1024, 512, ctx => {
    ctx.scale(2, 2);
    const complexion = ctx.createLinearGradient(0, 50, 0, 290);
    complexion.addColorStop(0, tinted(colors.top, tone));
    complexion.addColorStop(.5, tinted(colors.middle, tone));
    complexion.addColorStop(1, tinted(colors.chin, tone));
    ctx.fillStyle = complexion;
    ctx.fillRect(0, 0, 512, 256);
    softTint(ctx, 128, 108, 58, tinted(colors.light, tone));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const side of SIDE) {
      const x = 128 + side * gap;
      ctx.save();ctx.translate(128+side*46,cheekY+2);ctx.scale(1,.67);
      softTint(ctx,0,0,colors.radius+16,tinted(blushLevel?colors.cheek:"#ff75749f",[1,.93,.88]));
      oval(ctx,-side*1.4,-1.3,2,1.14,"#fff2dc8c");
      ctx.restore();
      ctx.strokeStyle = "#714233";
      ctx.lineWidth = brows === "straight" || brows === "raised" ? 3.2 : brows === "thick" || brows === "short" ? 5.4
        : brows === "thin" ? 1.5 : 2.5;
      ctx.beginPath();
      if (brows === "droopy") {
        // The outer ends fall away, for a gentle, worried look.
        ctx.moveTo(x - side * 10.5, browY - 2.5);
        ctx.quadraticCurveTo(x + side * 1, browY - 3.5, x + side * 11.5, browY + 4.5);
      } else if (brows === "raised") {
        // Low over the nose and swept up toward the temples.
        ctx.moveTo(x - side * 11, browY + 4);
        ctx.quadraticCurveTo(x + side * 1, browY - .5, x + side * 11.5, browY - 5);
      } else if (brows === "short") {
        ctx.moveTo(x - side * 6.5, browY + .8);
        ctx.lineTo(x + side * 1.5, browY - 1.2);
      } else if (brows === "thick") {
        ctx.moveTo(x - 10, browY + 1.5 + side * .8);
        ctx.quadraticCurveTo(x, browY - 2.5, x + 10, browY + 1.5 - side * .8);
      } else if (brows === "arched") {
        ctx.moveTo(x - side * 11, browY + 3);
        ctx.quadraticCurveTo(x + side * 1, browY - 8, x + side * 11.5, browY + 1.5);
      } else if (brows === "straight") {
        ctx.moveTo(x - 10.5, browY - side * 1.3);
        ctx.lineTo(x + 10.5, browY + side * 1.3);
      } else {
        ctx.moveTo(x - 10, browY + 2 + side * .6);
        ctx.quadraticCurveTo(x, browY - 4, x + 10, browY + 2 - side * .6);
      }
      ctx.stroke();
      if (eyes === "crossed") {
        ctx.lineCap="round";
        for(const [width,colour] of [[8,"#fff3dd"],[5.6,"#382439"]]){
          ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath();
          ctx.moveTo(x-9,eyeY-9);ctx.lineTo(x+9,eyeY+9);
          ctx.moveTo(x+9,eyeY-9);ctx.lineTo(x-9,eyeY+9);
          ctx.stroke();
        }
      } else if (eyes === "sick") {
        ctx.strokeStyle="#412723";ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(x-11,eyeY-3);ctx.quadraticCurveTo(x-3,eyeY+5,x+1,eyeY+3);
        ctx.quadraticCurveTo(x+6,eyeY+2,x+12,eyeY-2);ctx.stroke();
      } else if (eyes === "woozy") {
        const y=eyeY+side*3;
        oval(ctx,x,y,12,9.4,"#ffe9df",side*.15);
        oval(ctx,x-side*2,y+1,5.8,5.5,"#4d302c");
        oval(ctx,x-side*2-1.4,y-.6,1.7,1.5,"#fff0df");
        ctx.strokeStyle="#694033";ctx.lineWidth=2.8;
        ctx.beginPath();ctx.moveTo(x-12,y-1);ctx.quadraticCurveTo(x,y-10+side*2,x+12,y+1);ctx.stroke();
      } else if (blink || eyes === "soft") {
        ctx.strokeStyle = liner;
        ctx.lineWidth = blink ? 3.4 : 4.4;
        ctx.beginPath();
        ctx.moveTo(x - 13.5, eyeY + 3);
        ctx.quadraticCurveTo(x, blink ? eyeY + 11 : eyeY - 14, x + 13.5, eyeY + 3);
        ctx.stroke();
      } else if (eyes === "dot") {
        oval(ctx, x, eyeY + 1, 7.6, 10.2, "#2a1c1c");
        oval(ctx, x - 2.2, eyeY - 2.8, 2.5, 3.1, "#ffffff");
      } else if(eyes==="round"||eyes==="bright") {
        // Glazed amber iris and soft limbal ring.
        ctx.save();ctx.translate(x,eyeY);ctx.rotate(-side*.035);
        if(eyes==="bright")ctx.scale(1.12,1.10);
        ctx.scale(1.12,.876);
        oval(ctx,0,1,16.2,17.5,"#fffbef");
        const iris=ctx.createLinearGradient(0,-17,0,16);
        iris.addColorStop(0,"#161421");iris.addColorStop(.58,"#36232c");
        iris.addColorStop(.91,"#a85c36");iris.addColorStop(1,"#cd7d40");
        oval(ctx,0,0,12.1,17.1,"#3e2425");
        oval(ctx,0,-.5,11.7,16.1,iris);
        oval(ctx,0,-1,8.5,11.9,"#221a23");
        oval(ctx,-1,-9.6,9.8,5,"#54415177");
        oval(ctx,-4.8,-7.95,3.82,4.06,"#fffdf5");
        oval(ctx,5.1,7.8,1.74,1.97,"#ffe1a0");
        if(eyes==="bright")oval(ctx,2.9,-10.4,1.8,1.8,"#ffffff");
        ctx.scale(side,1);ctx.beginPath();ctx.moveTo(-16.5,-.8);
        ctx.bezierCurveTo(-12,-19,6,-26,15,-10);
        ctx.quadraticCurveTo(17,-9,19,-13);
        ctx.quadraticCurveTo(18,-6,14.2,-5);
        ctx.bezierCurveTo(7,-20,-10,-17,-16.5,-.8);
        ctx.fillStyle="#362027";ctx.fill();ctx.restore();
      } else {
        const {wide, tall, tilt, sparkle, lid, level, wing = 0} = EYE_SHAPES[eyes] ?? EYE_SHAPES.round;
        ctx.save();
        ctx.translate(x, eyeY);
        ctx.rotate(side * tilt);
        ctx.scale(1.115,1.085);
        oval(ctx, 0, 0, wide, tall, "#fffaf3");
        const iris = ctx.createLinearGradient(0, -tall, 0, tall);
        iris.addColorStop(0, "#2b1a17"); iris.addColorStop(.5, "#5b3827"); iris.addColorStop(1, sparkle ? "#e4a665" : "#bd7540");
        // Under a straight lid the iris is a smaller circle, partly covered.
        const [irisWide, irisTall] = level ? [tall * .80, tall * .88] : [wide * .80, tall * .86];
        oval(ctx, 0, level ? -.6 : 1.1, irisWide, irisTall, iris);
        oval(ctx, 0, level ? -.8 : .2, irisWide * .63, irisTall * .63, "#1d1213");
        oval(ctx, -wide * .30, -tall * .38, wide * .30, tall * .23, "#ffffff", -.3);
        oval(ctx, wide * .30, tall * .42, wide * .15, tall * .11, "#ffe6c8");
        if (sparkle) { oval(ctx, wide * .26, -tall * .14, wide * .12, tall * .09, "#ffffff"); oval(ctx, -wide * .10, tall * .50, wide * .22, tall * .10, "#ffd9a8"); }
        if (lid) {
          // A heavy upper lid covers the top of the eye.
          ctx.fillStyle = tinted(colors.middle, tone);
          ctx.fillRect(-wide - 3, -tall - 4, wide * 2 + 6, tall * 2 * lid + 4);
        }
        const top = lid ? -tall + tall * 2 * lid : -tall;
        ctx.strokeStyle = liner;
        ctx.lineWidth = 4.3;
        ctx.beginPath();
        if (level) { ctx.lineWidth = 5.2; ctx.moveTo(-side * (wide + 1.5), top + 2.2); ctx.lineTo(side * (wide + 4.2), top - 1.4); }
        else if (lid) { ctx.moveTo(-wide - 1.5, top + 2.5); ctx.quadraticCurveTo(0, top - 2.5, wide + 1.5, top + 2.5); }
        else { ctx.moveTo(-wide - 1.2, -tall * .20); ctx.bezierCurveTo(-wide * .82, -tall * 1.20, wide * .82, -tall * 1.20, wide + 1.2, -tall * .20); }
        ctx.stroke();
        // Lashes flick outward at the corner.
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        const cornerY = lid ? top + 2.5 : -tall * .20;
        if (level) {
          // No lashes: the lid simply turns down at the outer corner.
          ctx.moveTo(side * (wide + 4.0), top - 1.2);
          ctx.lineTo(side * (wide + 1.2), top + tall * .62);
        } else {
          ctx.moveTo(side * (wide + .8), cornerY);
          ctx.lineTo(side * (wide + 5.6 + wing), cornerY - 5.2 - wing);
          ctx.moveTo(side * (wide - .5), cornerY - tall * .26);
          ctx.lineTo(side * (wide + 3.6), cornerY - tall * .26 - 5);
        }
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#5a3a33";
        ctx.beginPath();
        ctx.moveTo(side * wide * .15, tall + .6);
        ctx.quadraticCurveTo(side * wide * .82, tall * .86, side * (wide + .4), tall * .34);
        ctx.stroke();
        ctx.restore();
      }
    }
    oval(ctx, 128,noseY-2.3,1.65,1,tinted("#c7786494",tone));
    if(eyes==="crossed"||eyes==="sick"){oval(ctx,128,mouthY,4.4,5.4,"#6e3a35");return;}
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#8a4a40";
    ctx.beginPath();
    if (mouth === "peace") {
      ctx.moveTo(115, mouthY - 5);
      ctx.quadraticCurveTo(128, mouthY + 18, 141, mouthY - 5);
      ctx.quadraticCurveTo(128, mouthY + 2, 115, mouthY - 5);
      ctx.closePath();
      ctx.fillStyle = "#742c2c";ctx.fill();
      ctx.save();ctx.clip();
      ctx.fillStyle = "#fff4de";ctx.fillRect(116, mouthY - 5, 24, 7);
      ctx.restore();
    } else if (mouth === "grin") {
      // An open smile showing a strip of teeth.
      ctx.moveTo(119, mouthY - 3.5);
      ctx.quadraticCurveTo(128, mouthY + 11, 137, mouthY - 3.5);
      ctx.closePath();
      ctx.fillStyle = "#8f4038";ctx.fill();
      ctx.fillStyle = "#fff6ea";ctx.fillRect(122.4, mouthY - 3.1, 11.2, 2.7);
    } else if (mouth === "calm") {
      ctx.moveTo(123, mouthY);
      ctx.quadraticCurveTo(128, mouthY + 1.8, 133, mouthY);
    } else if (mouth === "cat") {
      ctx.moveTo(120.5, mouthY - 1.5);
      ctx.quadraticCurveTo(124, mouthY + 4, 128, mouthY - .5);
      ctx.quadraticCurveTo(132, mouthY + 4, 135.5, mouthY - 1.5);
    } else if (mouth === "pout") {
      ctx.fillStyle = "#c9665f";
      ctx.ellipse(128, mouthY, 3.4, 2.6, 0, 0, TAU);ctx.fill();ctx.beginPath();
    } else {
      oval(ctx,128,mouthY+2,6.4,2.65,"#e07b758a");
      ctx.beginPath();ctx.moveTo(118.7, mouthY-1.6);
      ctx.bezierCurveTo(123.1,mouthY+4.6,132.7,mouthY+4.6,137.3,mouthY-1.6);
    }
    ctx.stroke();
  });
}

function garmentTexture(T, style) {
  return canvasTexture(T, 256, 256, ctx => {
    ctx.fillStyle = "#f3ece6";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 1; y < 256; y += 3) {
      ctx.fillStyle = y % 4 ? "#4535280a" : "#fffaf033";
      ctx.fillRect(0, y, 256, 1);
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (style === "puffer") {
      ctx.fillStyle = "#5a504e8a"; ctx.fillRect(124,0,8,256);
      ctx.fillStyle = "#c9bcb8"; ctx.fillRect(127,0,2,256);
      for (const x of [103,153]) {
        ctx.strokeStyle = "#64575685"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x-5,168); ctx.lineTo(x+5,190); ctx.stroke();
      }
    } else if (style === "hoodie") {
      // Kangaroo pocket and a ribbed hem.
      ctx.strokeStyle = "#5a504e66"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(97,200); ctx.lineTo(104,158); ctx.lineTo(152,158); ctx.lineTo(159,200); ctx.stroke();
      for (let x = 0; x < 256; x += 5) { ctx.fillStyle = "#45352822"; ctx.fillRect(x,224,2,32); }
    } else if (style === "knit") {
      for (let x = 0; x < 256; x += 6) {
        ctx.fillStyle = "#4535281c"; ctx.fillRect(x,0,2,256);
        ctx.fillStyle = "#fffaf038"; ctx.fillRect(x+3,0,1,256);
      }
      // A cable twisting down the front.
      ctx.strokeStyle = "#5a463a55"; ctx.lineWidth = 2.2;
      for (let y = 18; y < 214; y += 14) {
        ctx.beginPath(); ctx.moveTo(120,y); ctx.quadraticCurveTo(136,y+7,120,y+14);
        ctx.moveTo(136,y); ctx.quadraticCurveTo(120,y+7,136,y+14); ctx.stroke();
      }
      for (let x = 0; x < 256; x += 4) { ctx.fillStyle = "#45352826"; ctx.fillRect(x,222,2,34); }
    } else if (style === "shirt") {
      ctx.fillStyle = "#ffffff55"; ctx.fillRect(122,0,12,256);
      ctx.fillStyle = "#5a504e44"; ctx.fillRect(122,0,1,256); ctx.fillRect(133,0,1,256);
      for (let y = 44; y < 240; y += 44) {
        ctx.fillStyle = "#fbf7ee"; ctx.beginPath(); ctx.arc(128,y,3.4,0,TAU); ctx.fill();
        ctx.strokeStyle = "#6b5f5880"; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.strokeStyle = "#6b5f5870"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(146,72,19,23,2); ctx.stroke();
    } else if (style === "dress") {
      for (let row = 0; row < 12; row++) for (let column = 0; column < 12; column++) {
        ctx.fillStyle = "#fffaf0a8";
        ctx.beginPath(); ctx.arc(column*22+(row%2)*11+5,row*21+9,2.6,0,TAU); ctx.fill();
      }
    } else if (style === "stripes") {
      for (let y = 6; y < 256; y += 18) { ctx.fillStyle = "#3f587fcc"; ctx.fillRect(0,y,256,8); }
    } else if (style === "tee") {
      // Embroidered horizon badge, narrow seam and a double-stitched hem.
      ctx.fillStyle="#234150";
      ctx.beginPath();ctx.roundRect(141,65,17,23,4);ctx.fill();
      oval(ctx,152,71,2.8,3.5,"#ffcd70");
      ctx.fillStyle="#fffcf0";
      ctx.beginPath();ctx.moveTo(142,81);ctx.lineTo(147,72);ctx.lineTo(151,79);
      ctx.lineTo(154,76);ctx.lineTo(157,81);ctx.fill();
      ctx.strokeStyle="#ffffffb8";ctx.lineWidth=1.1;ctx.setLineDash([2,1.5]);
      for(const y of [232,235]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(256,y);ctx.stroke();}
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = "#82665d64";
      ctx.beginPath(); ctx.moveTo(143, 64); ctx.lineTo(111, 128); ctx.lineTo(114, 139); ctx.lineTo(153, 79); ctx.fill();
      ctx.strokeStyle = "#a891804d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(104, 0); ctx.lineTo(143, 112); ctx.lineTo(119, 147); ctx.stroke();
      for (let y = 189; y < 242; y += 9) { ctx.fillStyle = "#9b776c26"; ctx.fillRect(0, y, 256, 2); }
    }
    ctx.strokeStyle = "#65564d65";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(-4, 224, 264, 21);
  });
}

// Named hair colours; walkers who have not chosen one get a shade from their name.
const HAIR_COLORS = {black:0x2a2326, dark:0x46312e, brown:0x6a4733, chestnut:0x8b6340, plum:0x3b2d3d, honey:0xa77b4c,
  auburn:0x7d3d2b, blonde:0xd8b473, ash:0x8f8b88, pink:0xd88c9c};
const HAIR_SHADES = ["black","dark","brown","chestnut","plum","honey","dark"];

export function walkerSeed(name){
  let offset=0;
  for(const letter of String(name??""))offset=(offset*31+letter.charCodeAt(0))>>>0;
  return offset;
}
export function walkerHairTint(seed){
  return HAIR_COLORS[HAIR_SHADES[seed%HAIR_SHADES.length]];
}

function combineParts(T, parts) {
  const geometry = new T.BufferGeometry();
  const positions = [], colors = [], normals = [], indices = [];
  let offset = 0;
  for (const part of parts) {
    const attributes = part.attributes;
    positions.push(...attributes.position.array);
    normals.push(...attributes.normal.array);
    colors.push(...attributes.color.array);
    for (const index of part.index.array) indices.push(index + offset);
    offset += attributes.position.count;
    part.dispose();
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

function modeledDetails(T, sphere, specifications) {
  return combineParts(T,specifications.map(([color,x,y,z,sx,sy,sz,rotation=0]) => {
    const part = sphere.clone().scale(sx,sy,sz).rotateZ(rotation).translate(x,y,z);
    const tint = new T.Color(color), colors = new Float32Array(part.attributes.position.count*3);
    for (let i=0;i<colors.length;i+=3) {
      colors[i]=tint.r; colors[i+1]=tint.g; colors[i+2]=tint.b;
    }
    part.setAttribute("color",new T.BufferAttribute(colors,3));
    return part;
  }));
}

function roundedLathe(T, points, depth = 1, sides = 24, ease = 0) {
  const profile = points.map(([r,y]) => new T.Vector2(r,y));
  const geometry = new T.LatheGeometry(profile,sides);
  geometry.scale(1,1,depth);
  geometry.rotateY(Math.PI);
  if(ease){
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i);
      if(z<=0)continue;
      const forward=z/Math.hypot(z,p.getX(i)*depth);
      p.setZ(i,z+ease*frontDrape(p.getY(i),forward));
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

function collarPanels(T, outlines) {
  const faces = outlines.map(outline=>new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))));
  return new T.ExtrudeGeometry(faces,{depth:.012,bevelThickness:.006,bevelSize:.006,bevelSegments:1,steps:1});
}

function chimaGeometry(T) {
  const geometry = roundedLathe(T,[[.320,-.812],[.334,-.825],[.355,-.805],[.374,-.748],[.356,-.570],
    [.318,-.343],[.268,-.132],[.229,-.028],[.224,0],[0,0]],.88,64);
  const points=geometry.attributes.position, colors=[];
  for (let i=0;i<points.count;i++) {
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i),angle=Math.atan2(x,z);
    const fold=Math.cos(angle*18+y*2), fullness=clamp(-y/.825);
    const scale=1+fold*(.014+fullness*.051);
    points.setXYZ(i,x*scale,y,z*scale);
    const light=1+fold*(.028+fullness*.075);
    colors.push(light,light,light);
  }
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

export function makeWalkerModels(T, scene, {wx, wz}, createItemProp, hasSunShadow = () => false) {
  const secondary=makeSecondaryMotion(T);
  const makeUtensil=makeDiningUtensil(T);
  const tavernDining=makeTavernDining(T,{wx,wz},solve,BODY,HAND);
  const wearables=makeWearables(T),umbrellaTemplate=makeUmbrella(T);
  const sphere = new T.SphereGeometry(1,16,12);
  const head = sculptedHead(T);
  const faceAccessories = makeFaceAccessories(T,head);
  const shadowGeometry = new T.CircleGeometry(.30,24);
  const skinning=makeLimbSkin(T),wardrobe=makeTravelWardrobe(T,combineParts);
  // A tailored open shell. Its rolled edge is part of the neckline, not a
  // pair of flat patches. Only the hem gathers when sitting or kneeling.
  function outerLayer(long,ease=0,cut="") {
    const profile=long?[[.317,-.380,.88],[.342,-.367,.84],[.345,-.324,.76],
      [.320,-.19,.46],[.300,-.084,.24],[.287,.035,.155]]:
      [[.27,-.144,.58],[.292,-.135,.52],[.296,-.104,.48],[.286,.02,.48]];
    profile.push([.262,.118,long?.145:.48],[.286,.244,long?.20:.49],
      [.290,.33,long?.32:.52],[.277,.386,.54],[.235,.437,.62],[.184,.468,.64],
      [.144,.49,.45],[.109,.487,.38],[.098,.463,.34]);
    const bomber=cut==="bomber";
    if(bomber)profile.splice(0,5,[.265,-.137,.48],[.285,-.131,.48],[.29,-.087,.48],
      [.309,-.081,.48],[.324,-.056,.48],[.325,.018,.48],[.305,.116,.48]);
    const points=[],color=[],indices=[],fold=[],open=[],n=44;
    for(const [radius,y,gap] of profile)for(let i=0;i<=n;i++) {
      const j=points.length/3, edge=Math.min(i,n-i);
      const a=gap+(TAU-2*gap)*i/n, roll=smooth((y-.20)/.22);
      const gather=bomber&&y>-.078&&y<.386?.021+.005*Math.cos(a*9):cut==="cardigan"?.003*Math.cos(a*22):0;
      const r=radius+gather+(.007+roll*.024)*Math.exp(-((edge/1.5)**2))+(y<-.18?.004*Math.cos(a*9):0);
      // Ease only the two side seams around the upper thigh. The placket,
      // strap and back retain their original fit when the pelvis turns.
      const side=Math.sin(a);
      const clearance=!long&&!cut ? .027*smooth((.026-y)/.125)*side**5 : 0;
      const x=r*side+clearance,z=r*.823*Math.cos(a)+ease*frontDrape(y,Math.cos(a));
      points.push(x,y,z);fold.push(x*.085*Math.max(0,-y)*2,Math.max(0,-y-.01)*.74,z*.14*Math.max(0,-y));
      const spread=smooth((.025-y)/.263)*smooth((z+.06)/.21);
      open.push(Math.sign(x)*spread*.114,spread*.094,spread*.065);
      const trim=edge===0?.74:edge===1?1.075:cut&&y<-.082?.73:cut==="cardigan"?.97+.043*Math.sin(a*26):1;
      const shade=trim*(1-.16*smooth((y-.37)/.13))*(1-.22*smooth((-y-.345)/.04));
      color.push(shade,shade,shade);
      if(i&&j>n)indices.push(j-n-2,j-n-1,j,j,j-1,j-n-2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(points,3));
    g.setAttribute("color",new T.Float32BufferAttribute(color,3));
    g.setIndex(indices);g.computeVertexNormals();
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[new T.Float32BufferAttribute(fold,3),new T.Float32BufferAttribute(open,3)];
    return g;
  }
  const coatTop=outerLayer(true);
  const jeogoriCollar = collarPanels(T,[
    [[-.121,.461],[-.087,.473],[.069,.325],[.047,.301]],
    [[.114,.473],[.142,.455],[.069,.325],[.047,.301]]
  ]);
  const skirtGeometry = chimaGeometry(T);
  // A short jacket worn open over a tee, and the strap of a crossbody bag.
  const jacketShell=outerLayer(false);
  const strapGeometry=new T.TubeGeometry(new T.CatmullRomCurve3([
    [.141,.464,-.055],[.185,.458,.077],[.157,.401,.202],[.088,.323,.228],
    [-.061,.162,.212],[-.156,.067,.217],[-.223,.005,.182],[-.282,.025,.035],
    [-.218,.098,-.164],[.072,.363,-.199],[.141,.464,-.055]
  ].map(p=>new T.Vector3(...p)),true),48,.012,7,true);
  const torsoGeometry = {
    coat: roundedLathe(T,[[0,-.128],[.202,-.128],[.225,-.079],[.224,.160],[.237,.355],
      [.227,.42],[.155,.475],[.121,.48],[0,.48]],.74),
    puffer: roundedLathe(T,[[0,-.126],[.217,-.126],[.268,-.113],[.273,-.096],[.264,-.078],
      [.289,-.058],[.299,-.015],[.288,.036],[.270,.052],[.292,.072],[.305,.113],
      [.291,.162],[.269,.174],[.297,.202],[.305,.247],[.289,.285],[.265,.302],
      [.290,.327],[.295,.365],[.275,.402],[.246,.421],[.201,.466],[.142,.479],[0,.479]],.82,32),
    tee: roundedLathe(T,[[0,-.104],[.235,-.104],[.251,-.097],[.262,-.077],[.243,.113],
      [.249,.265],[.255,.369],[.225,.431],[.167,.471],[.120,.476],[0,.476]],.71),
    hanbok: roundedLathe(T,[[0,-.021],[.234,-.021],[.255,-.009],[.256,.035],[.246,.20],
      [.254,.32],[.262,.385],[.235,.443],[.163,.475],[.126,.476],[0,.476]],.75)
  };
  for (const style of ["jacket","knit","shirt","dress","overalls","suit","school","shorts"]) torsoGeometry[style] = torsoGeometry.tee;
  torsoGeometry.hoodie = roundedLathe(T,[[0,-.150],[.232,-.150],[.262,-.138],[.270,-.108],[.260,-.088],[.262,.06],
    [.270,.25],[.266,.365],[.232,.432],[.168,.474],[.122,.478],[0,.478]],.76,28);
  torsoGeometry.varsity = torsoGeometry.hoodie;
  // Cut the lining and the outer shell separately. Keep room for the
  // trouser waistband under the hem, and for the collar at the neckline.
  const upperCut=[[.221,.085],[.216,.122],[.222,.165],[.235,.209],
    [.249,.251],[.255,.292],[.257,.331],[.255,.369],[.244,.397],[.225,.431],
    [.167,.471],[.120,.476],[0,.476]];
  const fittedTop=roundedLathe(T,[[0,-.104],[.264,-.104],[.291,-.095],[.297,-.078],
    [.284,-.042],[.254,.006],...upperCut],.71,28,.048);
  const tuckedTop=roundedLathe(T,[[0,-.104],[.175,-.104],[.19,-.095],[.197,-.078],
    [.20,-.042],[.203,.006],...upperCut],.71,28,.048);
  const fittedHoodie=roundedLathe(T,[[0,-.150],[.257,-.15],[.288,-.138],[.293,-.108],
    [.289,-.088],[.267,.02],[.249,.119],[.257,.198],[.27,.25],[.272,.299],
    [.266,.365],[.232,.432],[.168,.474],[.122,.478],[0,.478]],.76,28,.026);
  const fittedLining=roundedLathe(T,[[0,-.128],[.220,-.128],[.256,-.079],[.223,.119],
    [.23,.2],[.237,.28],[.237,.355],[.227,.42],[.155,.475],[.121,.48],[0,.48]],.74,24,.037);
  const fittedTorso={...torsoGeometry,coat:fittedLining,hoodie:fittedHoodie,varsity:fittedHoodie,
    knit:fittedTop,shirt:fittedTop,dress:tuckedTop,school:tuckedTop,suit:fittedTop,jacket:fittedTop};
  const fittedCoat=outerLayer(true,.026),fittedJacket=outerLayer(false,.033);
  const extraShells=new Map();
  function shell(style,woman){
    const key=style+woman;
    if(!extraShells.has(key))extraShells.set(key,outerLayer(false,woman?.033:0,style));
    return extraShells.get(key);
  }
  const hoodRing = new T.TorusGeometry(.150,.050,10,26).rotateX(Math.PI/2);
  const neckRib = new T.TorusGeometry(.124,.034,8,24).rotateX(Math.PI/2);
  // Collars are drawn around their own base line so they can lean back against the chest.
  const shirtCollar = collarPanels(T,SIDE.map(side=>[[.014,.050],[.150,.040],[.138,-.044],[.026,-.014]].map(([x,y])=>[x*side,y])));
  const roundCollar = collarPanels(T,SIDE.map(side=>[[.010,.048],[.110,.050],[.150,.020],[.146,-.022],[.100,-.050],[.040,-.044],[.010,-.012]]
    .map(([x,y])=>[x*side,y])));
  const bibGeometry = new T.ExtrudeGeometry(new T.Shape([[-.100,.300],[.100,.300],[.112,.282],[.132,-.030],[-.132,-.030],[-.112,.282]]
    .map(([x,y])=>new T.Vector2(x,y))),{depth:.014,bevelThickness:.007,bevelSize:.007,bevelSegments:1,steps:1});
  // Hair is built the first time a style is worn.
  const hairGeometries = new Map(), hairMaterials = new Map();
  const hairGeometry = style => {
    if (!hairGeometries.has(style)) hairGeometries.set(style,makeHairGeometry(T,style));
    return hairGeometries.get(style);
  };
  // A single tiled strand map follows the swept UVs of each cut.
  const fibres=canvasTexture(T,768,256,ctx=>{
    ctx.fillStyle="#eee7de";ctx.fillRect(0,0,768,256);
    for(let j=-10;j<778;j++){
      ctx.beginPath();ctx.lineWidth=.45+.54*Math.abs(Math.sin(j*3.13));
      ctx.strokeStyle=j%5===0?"#39223a50":j%3?"#fffbdf64":"#6b453347";
      for(let y=0;y<=256;y+=8){
        const x=j+3.1*Math.sin(y*.024+j*.054)+.68*Math.sin(y*.019+j*3);
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  });
  fibres.wrapS=T.RepeatWrapping;
  const hairMaterial = name => {
    if (!hairMaterials.has(name)) hairMaterials.set(name,fibresFinish(new T.MeshStandardMaterial({
      color:HAIR_COLORS[name],map:fibres,vertexColors:true,roughness:.51,side:T.DoubleSide}),true));
    return hairMaterials.get(name);
  };
  const textileStyles = ["puffer","tee","hanbok","hoodie","knit","shirt","dress"];
  const garmentMaps = Object.fromEntries(textileStyles.map(style => [style,garmentTexture(T,style)]));
  const faces = new Map(), clothes = new Map();
  const matte = (color, roughness = .84) => new T.MeshStandardMaterial({color,roughness});
  const beachFabric=new Map();
  function swimFabric(color){if(!beachFabric.has(color))beachFabric.set(color,matte(color,.70));return beachFabric.get(color);}
  const details = new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  const shopTrim = new T.MeshStandardMaterial({vertexColors:true,roughness:.79,side:T.DoubleSide});
  // Each skin tone has a plain material, and a multiplier for parts whose colour is baked in.
  const skinBase = new T.Color(0xf0bc99), skinSets = new Map();
  function skinSet(name) {
    if (!skinSets.has(name)) {
      const tone = SKIN_TONES[name], srgb = skinBase.clone().convertLinearToSRGB();
      const colour = new T.Color().setRGB(Math.min(1,srgb.r*tone[0]),Math.min(1,srgb.g*tone[1]),Math.min(1,srgb.b*tone[2]),T.SRGBColorSpace);
      const factor = new T.Color(colour.r/skinBase.r,colour.g/skinBase.g,colour.b/skinBase.b);
      skinSets.set(name,{plain:softTissue(matte(colour)),baked:softTissue(new T.MeshStandardMaterial({color:factor,vertexColors:true,roughness:.86})),
        ears:Array.from({length:MAX_ALCOHOL_LEVEL+1},(_,level)=>softTissue(new T.MeshStandardMaterial({
          color:new T.Color(0xffffff).lerp(new T.Color(0xff8f9c),level/MAX_ALCOHOL_LEVEL).multiply(factor),vertexColors:true,roughness:.86
        }),true))});
    }
    return skinSets.get(name);
  }
  const skin = skinSet("light").plain, earMaterials = skinSet("light").ears;
  const hanbokPants = matte(0xb9b295);
  const trousers = {coat:matte(0x3f4452),puffer:matte(0x4d6787),tee:matte(0xc7b089),hanbok:hanbokPants,jacket:matte(0x5d7193),
    hoodie:matte(0x8d919b),knit:matte(0x6f5b4b),shirt:matte(0x353f58),dress:matte(0xf0e6d6),
    varsity:matte(0x5d7193),shorts:matte(0x6d7f99)};
  const whiteShirt = new T.MeshStandardMaterial({color:0xf7f3ea,map:garmentMaps.shirt,roughness:.9}), navySock = matte(0x2f3a55);
  const stripedTee = new T.MeshStandardMaterial({color:0xf6f0e4,map:garmentTexture(T,"stripes"),roughness:.92});
  const brass = matte(0xd9b25f,.5), beltLeather = matte(0x3a2c26,.6);
  const innerTee = matte(0xf3ede0), bagLeather = matte(0xb98a5a,.7), bagStrap = matte(0x8a6442,.7);
  const pants = trousers.coat;
  const legColors=new Map();
  const dyedPants=color=>{
    if(!legColors.has(color))legColors.set(color,matte(color));
    return legColors.get(color);
  };
  const ivory = matte(0xf0debd), scarfCloth = matte(0xe59636,.95);
  const earGeometry = modeledDetails(T,sphere,SIDE.flatMap(side => [
    [0xf0bc99,side*.355,-.108,.004,.054,.075,.045], [0xd8947e,side*.379,-.106,.035,.018,.039,.013]
  ]));
  // One contoured shoe from heel to toe, with a flat tread and a high ankle.
  const shoe = (sole,upper,toe) => {
    const g=roundedLathe(T,[[0,-.127],[.112,-.127],[.133,-.119],[.138,-.104],
      [.139,-.084],[.137,-.079],[.134,-.068],[.131,-.043],[.120,-.020],
      [.120,.012],[.117,.060],[.122,.066],[.122,.079],[.107,.086],[0,.083]],1,20);
    const p=g.attributes.position,colors=[];
    const rubber=new T.Color(sole),body=new T.Color(upper),trim=new T.Color(toe);
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),upperPart=smooth((h+.046)/.091);
      p.setZ(i,.043*(1-upperPart)+p.getZ(i)*(1.51-.46*upperPart));
      const tone=h<-.080?rubber:h>.061?trim:body,shade=h<-.111?.63:h<-.081?.91:1;
      colors.push(tone.r*shade,tone.g*shade,tone.b*shade);
    }
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const seam=new T.SphereGeometry(1,9,5);
    return combineParts(T,[g,modeledDetails(T,seam,[
      [sole,0,.040,.123,.055,.009,.011,.045],[sole,0,.009,.151,.065,.010,.014,-.03],
      [toe,0,.062,-.116,.029,.043,.011]
    ])]);
  };
  const footGeometries = {
    coat:shoe(0xffe8ba,0x954e32,0x4c302b), puffer:shoe(0xf2efe8,0xf7f4ee,0xd8dde4),
    tee:shoe(0xf2efe8,0xe9695b,0xf7f4ee), hanbok:shoe(0xe9e1cf,0xf6f1e6,0xc65a52),
    jacket:shoe(0xe5c0af,0xfff4e8,0xc55b56), hoodie:shoe(0xf2efe8,0xf7f4ee,0x9aa3b0), knit:shoe(0xcdbda2,0x6a4a38,0x86624c),
    shirt:shoe(0x2c2a2c,0x3a363b,0x4c484e), dress:shoe(0xf6f1e6,0xa33f43,0xf6f1e6), overalls:shoe(0xf2efe8,0xe2b23f,0xf7f4ee),
    varsity:shoe(0xf2efe8,0xf7f4ee,0xc24f45), suit:shoe(0x2c2a2c,0x3a363b,0x4c484e), school:shoe(0x2c2a2c,0x4a3a34,0x5a4a44),
    shorts:shoe(0xf2efe8,0x4f8fb0,0xf7f4ee)
  };
  const footGeometry = footGeometries.coat;
  // A bare foot for soaking in the stream: heel, arch and a row of toes, tinted by the skin tone.
  const skinHex = 0xf0bc99;
  const bareFootGeometry = modeledDetails(T,sphere,[
    [skinHex,0,-.062,.036,.098,.056,.168],[skinHex,0,-.050,-.046,.086,.062,.080],
    ...[-.064,-.032,0,.032,.064].map((x,i)=>[skinHex,x,-.076,.196-Math.abs(i-1.2)*.012,.026-i*.002,.026,.034])
  ]);
  const pinShape=modeledDetails(T,new T.SphereGeometry(1,10,7),[
    [0xffc657,0,0,0,.065,.010,.011],[0xfff0c0,-.008,-.03,.001,.047,.009,.009]
  ]);
  // Closed, draped scarf. A varying cross section makes the front fold
  // over the shoulders, with the end curling around the open placket.
  const scarfGeometry=new T.TorusGeometry(.184,.082,14,40);
  const cloth=scarfGeometry.attributes.position;
  for(let i=0;i<cloth.count;i++){
    const a=Math.atan2(cloth.getY(i),cloth.getX(i));
    const across=Math.cos(a),forward=Math.sin(a);
    cloth.setXYZ(i,1.065*cloth.getX(i),-cloth.getZ(i)*1.015-.043*forward+.018*across,
      cloth.getY(i)*.99+.033*forward);
  }
  scarfGeometry.computeVertexNormals();
  const scarfTip=roundedLathe(T,[[0,-.016],[.058,-.016],[.065,.001],[.068,.018],[.066,.034],
    [.066,.048],[.064,.059],[.068,.080],[.068,.103],[.061,.145],[.062,.22],[0,.233]],.38,16);
  const scarfTints=[],scarfPoints=scarfTip.attributes.position;
  for(let i=0;i<scarfPoints.count;i++){
    const y=scarfPoints.getY(i);
    scarfPoints.setX(i,scarfPoints.getX(i)+.049*Math.sin(y*6));
    scarfPoints.setZ(i,scarfPoints.getZ(i)+.022*Math.sin(y*18));
    const c=new T.Color(y<.012?0xb2582f:y>.022&&y<.054||y>.067&&y<.095?0xffe9bd:0xe59636);
    scarfTints.push(c.r,c.g,c.b);
  }
  scarfTip.computeVertexNormals();
  scarfTip.setAttribute("color",new T.Float32BufferAttribute(scarfTints,3));
  const handGeometry=SIDE.map(side=>sculptHand(T,side));
  const fistGeometry=SIDE.map(side=>sculptHand(T,side,"grip"));
  const handleHands=SIDE.map(side=>sculptHand(T,side,"bar"));
  const peaceGeometry=SIDE.map(side=>sculptHand(T,side,"peace"));
  const openHand=SIDE.map(side=>sculptHand(T,side,"open"));
  const closeHands=new WeakMap();
  // Distant visitors share a lighter version of the same cut, face and finger
  // poses. Re-evaluate after posing so gestures, grips and seat changes survive.
  const handShapes=new WeakMap(),distantCuts=new Map();
  for(const [pair,pose] of [[handGeometry,"rest"],[fistGeometry,"grip"],[peaceGeometry,"peace"],[handleHands,"bar"],[openHand,"open"]]){
    pair.forEach((full,i)=>handShapes.set(full,{full,pose,side:SIDE[i]}));
  }
  let distantHead;
  function setDistant(model,distant){
    if(!model.cut||!distant&&!model.distant)return;
    if(distant&&!model.distant)secondary.stop(model);
    model.distant=distant;
    if(distant&&!distantCuts.has(model.cut))distantCuts.set(model.cut,makeHairGeometry(T,model.cut,true));
    model.faceMesh.geometry=distant?(distantHead??=sculptedHead(T,true)):head;
    model.hairMesh.geometry=distant?distantCuts.get(model.cut):hairGeometry(model.cut);
    for(const {hand} of model.arms){
      const shape=handShapes.get(hand.geometry);
      if(!shape)continue;
      if(distant&&!shape.small){
        shape.small=sculptHand(T,shape.side,shape.pose,0);
        handShapes.set(shape.small,shape);
      }
      hand.geometry=distant?shape.small:shape.full;
    }
  }
  function nearHand(shape,i){
    if(!closeHands.has(shape)){
      const pose=shape===handleHands[i]?"bar":shape===fistGeometry[i]?"grip":shape===peaceGeometry[i]?"peace":shape===openHand[i]?"open":"rest";
      closeHands.set(shape,sculptHand(T,SIDE[i],pose,2));
    }
    return closeHands.get(shape);
  }
  const knotGeometry = modeledDetails(T,sphere,[
    [0xc97c66,0,0,0,.048,.036,.027],[0xc97c66,-.045,-.017,.007,.062,.023,.016,-.36],
    [0xc97c66,.048,.008,.004,.056,.023,.016,.26],[0xc97c66,.042,-.075,.011,.020,.072,.012,.27],
    [0xf0debd,.073,-.062,.007,.017,.059,.011,.53]
  ]);
  const coatButtons = ease=>modeledDetails(T,new T.SphereGeometry(1,10,6),
    [[.091,.25,.226],[.085,.132,.212],[.085,.011,.229]].flatMap(([x,y,z])=>[
      [0x724022,x,y,z+ease*frontDrape(y,.95),.051,.021,.009],
      [0xffcc76,x-.007,y,z+.011+ease*frontDrape(y,.95),.015,.015,.009]
    ]));
  const buttonsGeometry=coatButtons(0),fittedButtons=coatButtons(.026);

  function faceMaterial(eye, blink, blush, brows = "soft", mouth = "smile", tone = "light") {
    const key = `${eye}/${blink}/${blush}/${brows}/${mouth}/${tone}`;
    if (!faces.has(key)) faces.set(key,softTissue(new T.MeshStandardMaterial({
      color:0xffffff, map:faceTexture(T,eye,blink,blush,brows,mouth,tone), roughness:.84
    })));
    return faces.get(key);
  }

  function outfitMaterials(color) {
    if (!clothes.has(color)) {
      const base = new T.Color(color);
      const fabric = base.clone().lerp(new T.Color(0xffe0cb),.045);
      const accent = fabric.clone().multiplyScalar(.76);
      const outer = matte(fabric);
      outer.side = T.DoubleSide;
      const tailored=outer.clone();tailored.vertexColors=true;
      const palette = {
        tops:Object.fromEntries(textileStyles.map(style => [style,new T.MeshStandardMaterial({
          color:fabric,map:garmentMaps[style],roughness:style==="puffer" ? .62 : .92
        })])),
        sleeve:matte(fabric), trim:matte(accent), outer,tailored,
        jersey:new T.MeshStandardMaterial({map:garmentMaps.tee,color:fabric,vertexColors:true,roughness:.92,side:T.DoubleSide}),
        lining:matte(fabric.clone().lerp(new T.Color(0xeee3c8),.78)),
        padded:matte(fabric,.63), collar:matte(fabric.clone().lerp(new T.Color(0xe8d7bd),.13)),
        chima:new T.MeshStandardMaterial({color:fabric.clone().multiplyScalar(.80),vertexColors:true,roughness:.79,side:T.DoubleSide})
      };
      for(const m of [...Object.values(palette.tops),palette.outer,palette.tailored,palette.sleeve,
        palette.jersey,palette.padded,palette.chima,palette.trim,palette.collar])fibresFinish(m);
      clothes.set(color,palette);
    }
    return clothes.get(color);
  }

  // Rebind the original garment's fixed trim without tinting the shared
  // material itself. Each actor can change colour without affecting a peer.
  function rethread(model,color){
    const next=outfitMaterials(color??model.baseDye),old=model.palette;
    if(next===old)return;
    const swap=new Map(["outer","trim","sleeve","collar","chima"].map(k=>[old[k],next[k]]));
    model.garb.traverse(m=>{if(swap.has(m.material))m.material=swap.get(m.material);});
    model.dressSkirt.material=model.skirt.material=next.chima;
    model.jersey.material=next.jersey;
    model.palette=next;
  }
  function accessory(model,id,geometry,parent){
    let node=model[id];
    if(!geometry){if(node)node.visible=false;return;}
    if(!node){
      node=model[id]=part(parent,geometry,shopTrim,0,0,0,1,1,1);
      if(model.cabinCasters)model.cabinCasters.push(node);
      else node.castShadow=true;
    }
    node.geometry=geometry;node.visible=true;
  }

  function part(parent, geometry, material, x, y, z, sx, sy, sz) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    parent.add(mesh);
    return mesh;
  }

  function joint(parent, x=0, y=0, z=0) {
    const group = new T.Group();
    group.position.set(x,y,z);
    parent.add(group);
    return group;
  }

  function create(coat, nickname, labelSprite, seedName) {
    const group = joint(scene), body = joint(group);
    body.scale.setScalar(BODY);
    const pelvis = joint(body,0,STANDING_HIP), chest = joint(pelvis,0,.045);
    // Clothes are widened around the trunk; the limbs keep their own joints.
    const garb = joint(chest), lower = joint(pelvis);
    garb.scale.set(WIDE,1,WIDE);
    lower.scale.set(WIDE,1,WIDE);
    const palette = outfitMaterials(coat ?? 0xab5947);
    const torso = part(garb,torsoGeometry.coat,palette.lining,0,0,0,1,1,1);
    const waist = part(lower,sphere,pants,0,WAIST_Y+.022,0,.244,WAIST_RADIUS,.167);
    // Skin just inside the collar; kept flat so only the neck itself stands above the clothes.
    const collarbone = part(garb,sphere,skin,0,.46,0,.071,.019,.066);
    const overcoat = joint(garb);
    const hem=part(overcoat,coatTop,palette.tailored,0,0,0,1,1,1);
    const buttons=part(overcoat,buttonsGeometry,details,0,0,0,1,1,1);
    // A wool scarf for the autumn walk.
    part(overcoat,scarfGeometry,scarfCloth,0,.447,.022,1,1.11,1);
    const scarfJoint=joint(overcoat,-.151,.393,.235);
    part(scarfJoint,scarfTip,details,0,-.213,0,1,1,1);
    part(overcoat,neckRib,scarfCloth,0,.48,.011,1.14,1.24,1.2);
    const pufferCollar = part(garb,sphere,palette.collar,0,.452,-.042,.180,.093,.159);

    // Open jacket over a tee, with a small bag slung across the body.
    const jacket = joint(garb), bag = joint(garb);
    const jacketFabric=part(jacket,jacketShell,palette.tailored,0,0,0,1,1,1);
    part(jacket,neckRib,ivory,0,.455,.006,1.12,1.26,1.2);
    part(bag,strapGeometry,bagStrap,0,0,0,1,1,1);
    const pouchJoint=joint(bag,-.154,.067,.215);
    const pouch = part(pouchJoint,sphere,bagLeather,-.020,-.080,.002,.114,.086,.057);
    pouch.rotation.z=.23;
    part(pouchJoint,sphere,bagStrap,-.019,-.055,.035,.096,.044,.034).rotation.z=.23;
    part(pouchJoint,sphere,brass,-.015,-.079,.068,.018,.018,.009);
    // Hoodie: the hood bunched behind the neck and two drawstrings.
    const hoodie = joint(garb);
    part(hoodie,hoodRing,palette.sleeve,0,.458,-.016,1,1.2,1);
    part(hoodie,sphere,palette.sleeve,0,.420,-.176,.196,.150,.108).rotation.x = .42;
    for (const side of SIDE) {
      part(hoodie,sphere,ivory,side*.046,.350-side*.008,.236,.010,.074,.010);
      part(hoodie,sphere,brass,side*.046,.272-side*.008,.238,.013,.016,.012);
    }
    // Knit: a ribbed neck and hem in the trim colour.
    const knit = joint(garb);
    part(knit,neckRib,palette.trim,0,.466,.002,1,1.25,1);
    part(knit,sphere,palette.trim,0,-.088,0,.250,.050,.180);
    // Shirt: a pointed collar, tucked in under a belt.
    const shirt = joint(garb);
    const shirtWings = part(shirt,shirtCollar,palette.collar,0,.438,.128,1,1,1);
    shirtWings.rotation.x = -.62;
    const belt = joint(lower);
    part(belt,sphere,beltLeather,0,.050,0,.200,.028,.142);
    part(belt,sphere,brass,0,.050,.136,.026,.022,.010);
    // Dress: a round collar, a ribbon at the waist and a skirt to the knee.
    const dress = joint(garb);
    const dressCollar = part(dress,roundCollar,ivory,0,.440,.128,1,1,1);
    dressCollar.rotation.x = -.62;
    part(dress,sphere,palette.trim,0,-.074,0,.252,.030,.184);
    part(dress,knotGeometry,details,0,-.070,.176,1,1,1);
    const dressSkirt = part(lower,skirtGeometry,palette.chima,0,.094,0,.92,.50,.92);
    // Overalls: a bib and straps over a striped tee.
    const overalls = joint(garb);
    part(overalls,bibGeometry,palette.outer,0,0,.172,1,1,1);
    part(overalls,sphere,palette.outer,0,-.074,0,.254,.060,.186);
    part(overalls,sphere,palette.trim,0,.150,.196,.074,.052,.010);
    for (const side of SIDE) {
      const strap = part(overalls,sphere,palette.outer,side*.108,.392,.092,.030,.118,.020);
      strap.rotation.x = -.74;
      const back = part(overalls,sphere,palette.outer,side*.090,.300,-.176,.030,.200,.020);
      back.rotation.set(.16,0,side*.20);
      part(overalls,sphere,brass,side*.106,.290,.192,.018,.018,.010);
    }
    // Varsity jacket: ribbed neck and hem, snap buttons and a chest patch.
    const varsity = joint(garb);
    part(varsity,neckRib,palette.trim,0,.466,.002,1.04,1.2,1.04);
    part(varsity,sphere,palette.trim,0,-.132,0,.262,.044,.196);
    const snaps=Array.from({length:4},(_,i)=>part(varsity,sphere,ivory,0,.34-i*.115,.208,.014,.014,.010));
    const patch=part(varsity,sphere,ivory,-.110,.300,.176,.040,.046,.012);
    // Suit and school uniform share a tie; the uniform wears a ribbon-sized one.
    const tie = joint(garb);
    const tieKnot = part(tie,sphere,palette.trim,0,.418,.146,.026,.024,.018);
    const tieBlade = part(tie,sphere,palette.trim,0,.270,.182,.030,.150,.012);
    const hanbokDetails = joint(garb);
    part(hanbokDetails,jeogoriCollar,ivory,0,0,.186,1,1,1);
    part(hanbokDetails,knotGeometry,details,.066,.31,.190,1,1,1);
    const skirt = part(lower,skirtGeometry,palette.chima,0,.259,0,1,1,1);

    // A short neck shows between the collar and the chin.
    const neck = part(chest,sphere,skin,0,.500,.000,.066,.080,.064);
    const headJoint = joint(chest,0,.487,.011);
    headJoint.scale.setScalar(HEAD/BODY);
    const face = joint(headJoint,0,.328,.012);
    // The whole head is a touch narrower than it is deep; hair and hats follow.
    face.scale.set(.91,1.012,1);
    // Hats were shaped around a plain ball; this fits them to the taller, fuller skull.
    const headwear = joint(face);
    headwear.scale.set(1.14,1.14,1.06);
    const faceMesh = part(face,head,faceMaterial("round",false,0),0,0,0,...FACE_SCALE);
    const ears = part(face,earGeometry,earMaterials[0],0,0,0,1,1,1);
    const offset = walkerSeed(seedName??nickname);
    const hairMesh = part(face,hairGeometry("short"),hairMaterial(HAIR_SHADES[offset % HAIR_SHADES.length]),0,0,0,1,1,1);
    const pin = part(face,pinShape,details,-.337,.098,.243,.75,.82,1);
    pin.rotation.set(-.20,-.94,-.30);
    const accessories = faceAccessories.create(face);

    const legs = SIDE.map((side,i) => {
      const leg = skinning.chain(pelvis,side*HIP,-.014,LEG,i);
      leg.foot = part(leg.end,footGeometry,details,0,0,0,...FOOT);
      // Trousers rolled to the knee while the feet are in the water.
      leg.roll = part(leg.lower,sphere,pants,0,-.022,0,.128,.050,.124);
      leg.roll.visible = false;
      return leg;
    });
    const arms = SIDE.map((side,i) => {
      const arm = skinning.chain(chest,side*SHOULDER,.397,ARM,i+2);
      arm.cuff = part(arm.lower,sphere,palette.trim,0,-.235,0,.084,.034,.084);
      // A short sleeve and its exposed forearm share a wrist and elbow.
      arm.hand=part(arm.end,handGeometry[i],details,0,0,0,HAND,HAND,HAND);
      return arm;
    });
    const rig=skinning.bind([...legs,...arms],pants);
    const jersey=skinning.shirt(chest,rig,palette.jersey);
    const itemPivots=SIDE.map(()=>{
      const pivot=joint(chest);pivot.scale.setScalar(1/BODY);pivot.visible=false;
      return {pivot,show:createItemProp(pivot)};
    });
    const tray=joint(chest,0,.112,.408);
    tray.name="Two-handed meal tray";tray.scale.setScalar(.91/BODY);tray.visible=false;
    const showTray=createItemProp(tray);
    // The shoes wait on the paving beside a bather.
    const shoesAside = joint(group,.21,FOOT_BATH_ROOT_DEPTH+.128*FOOT[1]*BODY,-.43);
    SIDE.forEach((side,i) => {
      const shoe = part(shoesAside,footGeometry,details,side*.062,0,i*.012,FOOT[0]*BODY,FOOT[1]*BODY,FOOT[2]*BODY);
      shoe.rotation.y = side*.16-.5;
    });
    shoesAside.visible = false;
    const label = nickname && labelSprite ? labelSprite(nickname,coat) : null;
    if (label) group.add(label);
    const emote = new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,toneMapped:false}));
    emote.scale.set(.65,.65,1);
    emote.visible = false;
    group.add(emote);
    const shadow = new T.Mesh(shadowGeometry,new T.MeshBasicMaterial({color:0x27352d,transparent:true,opacity:.20,depthWrite:false}));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = .028;
    group.add(shadow);
    group.visible = false;
    group.traverse(mesh => { if (mesh.isMesh && mesh !== shadow) mesh.castShadow = true; });
    // Three updates world matrices even below invisible groups. Store each
    // alternative outfit's mount once and attach only worn layers.
    const layers=[overcoat,jacket,bag,hoodie,knit,shirt,belt,dress,overalls,varsity,tie,hanbokDetails,
      dressSkirt,pufferCollar,skirt,jersey].map(mesh=>({mesh,mount:mesh.parent}));
    return {group,body,rig,jersey,buttons,jacketFabric,layers,baseDye:coat??0xab5947,floorY:null,headwear,bag,varsity,snaps,patch,tie,tieBlade,hoodie,knit,shirt,belt,dress,dressSkirt,overalls,shoesAside,skinParts:[collarbone,neck],skin:skinSet("light"),pelvis,chest,torso,waist,face,garb,faceMesh,ears,headJoint,hairMesh,pin,overcoat,hem,pufferCollar,hanbokDetails,jacket,skirt,legs,arms,label,
      accessories,shadow,emote,chatSprite:null,chatMessage:null,itemPivots,tray,showTray,utensil:null,palette,offset,pouchJoint,scarfJoint,phase:(offset%100)/100,
      stride:0,sprint:0,seatBlend:0,groundBlend:0,petBlend:0,appearance:"",lastX:null,lastY:null,bike:null,hat:null,charm:null,umbrella:null};
  }

  const down = new T.Vector3(0,-1,0), forward = new T.Vector3(0,0,1);
  const target = new T.Vector3(), direction = new T.Vector3(), elbow = new T.Vector3(), bend = new T.Vector3();
  const pole = new T.Vector3(), clasp = new T.Vector3(), grip = new T.Vector3(), globalLower = new T.Quaternion();
  const emoteAnchor = new T.Vector3(), chatAnchor = new T.Vector3();
  const pitch = new T.Quaternion(), inverseChest = new T.Quaternion(), palm = new T.Quaternion();
  const scooterGrips=SIDE.map(side=>new T.Vector3(side*scooterFit.gripX,scooterFit.gripY-scooterFit.deckTop,scooterFit.gripZ));
  const xAxis = new T.Vector3(1,0,0),wheelAxis=new T.Vector3(0,-.24,.971).normalize(),wristRoll=new T.Quaternion();
  const peaceWrist = new T.Euler(),barAngle=new T.Euler(0,0,0,"YXZ");
  const barPose=new T.Quaternion();

  // Solve a two-segment limb from the end position and a preferred bend direction.
  function solve(limb, point, preferred) {
    const {upper,lower,lengths:[a,b]} = limb;
    target.copy(point).sub(upper.position);
    const length = clamp(target.length(),.095,a+b-(limb.index<2?.0001:.002));
    direction.copy(target).normalize();
    const along = (a*a-b*b+length*length)/(2*length);
    bend.copy(preferred).addScaledVector(direction,-preferred.dot(direction)).normalize();
    elbow.copy(direction).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    upper.quaternion.setFromUnitVectors(down,bend.copy(elbow).normalize());
    globalLower.setFromUnitVectors(down,bend.copy(direction).multiplyScalar(length).sub(elbow).normalize());
    lower.quaternion.copy(upper.quaternion).invert().multiply(globalLower);
  }

  function appearance(model, position, blink, blush, woozy, sick, mouthOverride, bathing = false) {
    const look = position.look;
    const hair = HAIR.includes(look?.hair) ? look.hair : position.character === "woman" ? "long" : "short";
    const eyes = EYES.includes(look?.eyes) ? look.eyes : "round";
    const brows = BROWS.includes(look?.brows) ? look.brows : "soft";
    const mouth = mouthOverride ?? (MOUTHS.includes(look?.mouth) ? look.mouth : "smile");
    const tone = LOOK_OPTIONS.skin.includes(look?.skin) ? look.skin : "light";
    const hairColor = Object.hasOwn(HAIR_COLORS,look?.hairColor) ? look.hairColor : HAIR_SHADES[model.offset % HAIR_SHADES.length];
    const woman = position.character === "woman";
    const suitKey=position.daeguRide?.kind==="pool"?(position.beachGear?.suit??"tide"):position.beachSuit??position.coast?.swimwear,suit=Object.hasOwn(swimwearOptions,suitKey)?swimwearOptions[suitKey]:null;
    const chosen=OUTFITS.includes(look?.outfit)?look.outfit:"coat";
    const outer=suit?"none":look?.outer&&look.outer!=="auto"&&LOOK_OPTIONS.outer.includes(look.outer)?
      look.outer:chosen==="coat"?"coat":"none";
    // A zipped puffer or varsity jacket covers the inner top. Keep the selected
    // shirt and trousers intact so taking the jacket off restores both.
    const closed=outer==="puffer"||outer==="varsity";
    const baseTop=suit?"shorts":chosen==="coat"&&outer!=="coat"?"tee":chosen;
    const outfit=closed?outer:baseTop;
    const layered=!closed&&outer!=="none",shopLayer=outer==="cardigan"||outer==="bomber";
    const extraTop=storeTops.includes(outfit);
    const fit=["wide","slim","jogger"].includes(look?.pants)?look.pants:"straight";
    const back=!(model.plushBack||suit||position.coast?.paraglider)&&["daypack","satchel"].includes(look?.back)?look.back:"none";
    const shoes=look?.shoes==="trainer"||look?.shoes==="boot"?look.shoes:"auto";
    const topColor=fabricColor(look?.topColor),pantsColor=fabricColor(look?.pantsColor),
      outerColor=fabricColor(look?.outerColor),shoesColor=fabricColor(look?.shoesColor);
    const chima = outfit === "hanbok" && position.character === "woman";
    const shopHat=look?.headwear==="cap"||look?.headwear==="bucket";
    const headwear=!model.plushHead&&!suit&&(shopHat||Object.hasOwn(wearables.headwear,look?.headwear))?look.headwear:"none";
    const keepsake=Object.hasOwn(wearables.keepsakes,look?.keepsake)?look.keepsake:"none";
    const glasses=look?.glasses??"none", beard=look?.beard??"none";
    const key = `${hair}/${eyes}/${baseTop}/${outfit}/${chima}/${headwear}/${keepsake}/${woman}/${tone}/${hairColor}/${glasses}/${beard}/${bathing}/${suitKey??""}/${outer}/${fit}/${back}/${shoes}/${topColor}/${pantsColor}/${outerColor}/${shoesColor}`;
    if (key !== model.appearance) {
      model.appearance = key;
      const dye=outfitMaterials(outerColor??(chosen==="coat"&&outer==="coat"?topColor:null)??model.baseDye);
      rethread(model,closed?outerColor:topColor);
      const capOn=shopHat&&headwear!=="none";
      model.cut=capOn&&TALL_HAIR.has(hair)?"crop":hair;
      model.hairMesh.geometry=hairGeometry(model.cut);
      model.hairMesh.scale.set(capOn?.954:1,capOn?.9:1,capOn?.956:1);
      model.ears.visible=!["long","wavy","bob","layered"].includes(hair);
      model.hairMesh.material = hairMaterial(hairColor);
      faceAccessories.apply(model.accessories,glasses,beard,HAIR_COLORS[hairColor]);
      model.tallHair = TALL_HAIR.has(hair);
      model.skin = skinSet(tone);
      for (const mesh of model.skinParts) mesh.material = model.skin.plain;
      for (const arm of model.arms) arm.hand.material = model.skin.baked;
      model.pin.visible = ["long","bob","wavy"].includes(hair)&&headwear==="none";
      model.hat?.removeFromParent();model.charm?.removeFromParent();
      model.hat=capOn?new T.Mesh(wardrobe.hat(headwear),shopTrim):wearables.headwear[headwear]?.clone()??null;
      model.charm=wearables.keepsakes[keepsake]?.clone()??null;
      if(model.hat){model.hat.name=headwear;model.headwear.add(model.hat);}
      if(model.charm){model.charm.name=keepsake;model.garb.add(model.charm);}
      accessory(model,"travelBag",back==="none"?null:wardrobe.bag(back),model.garb);
      accessory(model,"shirtDetail",extraTop&&!layered?wardrobe.bodice(outfit,woman):null,model.garb);
      accessory(model,"outerDetail",shopLayer?wardrobe.trim(outer,woman):null,model.garb);
      model.torso.geometry=(woman?fittedTorso:torsoGeometry)[layered?"coat":extraTop?"hoodie":outfit];
      model.hem.geometry=woman?fittedCoat:coatTop;
      model.hem.material=dye.tailored;
      model.jacketFabric.material=shopLayer||outer==="jacket"?dye.tailored:model.palette.tailored;
      model.buttons.geometry=woman?fittedButtons:buttonsGeometry;
      model.jacketFabric.geometry=shopLayer?shell(outer,woman):woman?fittedJacket:jacketShell;
      const uniform = outfit === "school", pleats = uniform && woman;
      model.torso.material = outfit === "coat" ? model.palette.lining : outfit === "jacket" ? innerTee
        : outfit === "overalls" ? stripedTee : outfit === "varsity" ? model.palette.sleeve
        : outfit === "suit" || uniform&&!topColor ? whiteShirt : extraTop||uniform?model.palette.sleeve
        : model.palette.tops[outfit === "shorts" ? "tee" : outfit];
      model.jacket.visible=shopLayer||outer==="jacket"||!layered&&(outfit==="jacket"||outfit==="suit");
      model.bag.visible=outfit==="jacket"&&!layered&&back==="none";
      model.varsity.visible=outfit==="varsity"&&!layered;
      if(model.varsity.visible){
        model.snaps.forEach((m,i)=>{m.position.z=woman?[.224,.221,.193,.212][i]:i===0?.196:.208;});
        model.patch.position.z=woman?.212:.176;
        model.patch.rotation.y=woman?-.44:0;
      }
      model.tie.visible = !layered&&(outfit === "suit" || uniform);
      model.tieBlade.scale.y = uniform ? .070 : .150;
      model.tieBlade.position.y = uniform ? .350 : .270;
      model.tieBlade.position.z = woman ? (uniform?.209:.225) : (uniform?.166:.182);
      model.tieBlade.rotation.x = woman ? (uniform?-.32:-.062) : 0;
      model.hoodie.visible=outfit==="hoodie"&&!layered;
      model.knit.visible=outfit==="knit"&&!layered;
      model.shirt.visible = !layered&&(outfit === "shirt" || outfit === "suit" || uniform);
      model.belt.visible = outfit === "shirt" || uniform && !woman;
      model.dress.visible = outfit === "dress";
      model.dressSkirt.visible = outfit === "dress" || pleats;
      model.overalls.visible = outfit === "overalls";
      // Men are a little broader across the shoulders, women narrower with slimmer arms.
      const build = woman ? .911 : 1.125;
      skinning.tailor(model.jersey,woman,model.legs,model.rig);
      model.stance=woman?.103:.122;
      model.waist.scale.set(woman?.251:.244,WAIST_RADIUS,woman?.171:.166);
      model.garb.scale.set(WIDE*(woman?.958:1.088),1,WIDE*(woman ? .965 : 1.048));
      model.arms.forEach((arm,i)=>{arm.upper.position.x=SIDE[i]*SHOULDER*build;});
      model.torso.scale.set(chima ? .94 : 1,1,chima ? .94 : 1);
      model.overcoat.visible=model.hem.visible=outer==="coat";
      model.pufferCollar.visible=outfit==="puffer"&&!layered;
      model.jersey.visible=!suit&&!layered&&(outfit==="tee"||outfit==="shorts");
      model.torso.visible=!model.jersey.visible;
      model.hanbokDetails.visible = outfit === "hanbok";
      model.skirt.visible = chima;
      const tailoredPants=!suit&&!chima&&!pleats&&!["shorts","dress","hanbok"].includes(outfit);
      model.waist.visible = !tailoredPants&&(outfit !== "shorts" || Boolean(suit));
      model.waist.material = pantsColor?dyedPants(pantsColor):outfit === "overalls" ? model.palette.sleeve : outfit === "suit" || uniform ? model.palette.trim
        : trousers[baseTop]??trousers.jacket;
      const footwear=shoes==="auto"&&!shoesColor?footGeometries[baseTop]??footGeometries.hoodie:wardrobe.shoe(shoes,shoesColor);
      const legCut=(fit==="slim"||bathing?"trousers":fit)+(shoes==="boot"&&fit!=="wide"&&!bathing?"-boot":"");
      for (const leg of model.legs) {
        const roomy = outfit === "hanbok" && !chima;
        const bareLegs = outfit === "dress" || pleats;
        const upperCloth = bareLegs ? model.skin.plain : model.waist.material;
        // Shorts leave the shins bare; a uniform skirt comes with knee socks.
        const bareShin = bareLegs && !pleats || outfit === "shorts";
        const lowerCloth = bathing || bareShin ? model.skin.plain : pleats ? navySock : model.waist.material;
        // Soaking feet are bare: shoes and socks come off and long trousers are rolled to the knee.
        leg.foot.geometry=bathing?bareFootGeometry:footwear;
        leg.foot.material = bathing ? model.skin.baked : details;
        leg.roll.visible = bathing && !bareLegs && !chima && outfit !== "shorts";
        leg.roll.material = model.waist.material;
        const [thigh,trouser] = roomy ? LIMB.roomy : outfit === "shorts" ? [LIMB.roomy[0],LIMB.leg[1]*.92] : LIMB.leg;
        const calf = bathing && !bareShin ? LIMB.leg[1]*.90 : trouser;
        leg.roll.scale.set(trouser*1.27,.050,trouser*1.23);
        skinning.fit(leg,thigh*(woman?.978:1.019),calf*(woman?.947:1.023),upperCloth,lowerCloth,outfit==="shorts"?"shorts":bareShin?"skin":tailoredPants?legCut:"plain",chima);
      }
      for(const shoe of model.shoesAside.children)shoe.geometry=footwear;
      for (const arm of model.arms) {
        const bare=!layered&&["tee","dress","shorts","sailor","baseball"].includes(outfit),padded=!layered&&outfit==="puffer";
        const roomy=padded||outer==="bomber"||!layered&&["hoodie","varsity","anorak"].includes(outfit);
        const textile = layered?dye.sleeve:bare ? model.skin.plain : padded ? model.palette.padded
          : outfit === "overalls" ? stripedTee : outfit === "varsity" || uniform ? innerTee : model.palette.sleeve;
        const slim = woman ? .946 : 1.063;
        const [upperRadius,lowerRadius] = (bare ? LIMB.bare : roomy ? LIMB.padded : LIMB.arm).map(radius=>radius*slim);
        skinning.fit(arm,bare?.081*slim:upperRadius,lowerRadius,bare?(outfit==="baseball"?navySock:model.palette.sleeve):textile,textile,
          bare?"short":padded?"padded":"plain");
        if(model.jersey.visible)skinning.fit(arm,woman?.056:.062,woman?.052:.056,textile,textile,"forearm");
        arm.cuff.scale.set(lowerRadius*1.089,.035,lowerRadius*1.089);
        arm.cuff.visible = !bare;
        arm.cuff.material=layered?dye.trim:outfit==="jacket"?ivory:model.palette.trim;
      }
      if(model.swimTrim)model.swimTrim.visible=Boolean(suit);
      if(suit){
        const top=swimFabric(suit.top),accent=swimFabric(suit.accent),shorts=swimFabric(suit.shorts);
        model.torso.material=top;model.waist.material=shorts;
        if(!model.swimTrim){
          model.swimTrim=joint(model.garb);
          part(model.swimTrim,neckRib,accent,0,.461,0,.94,.76,.96);
          part(model.swimTrim,sphere,accent,0,-.070,0,.242,.031,.180);
          for(const side of SIDE)part(model.swimTrim,sphere,accent,side*.167,.283,.124,.019,.133,.023).rotation.z=-side*.22;
        }
        model.swimTrim.visible=true;for(const mesh of model.swimTrim.children)mesh.material=accent;
        if(model.hat)model.hat.visible=false;if(model.charm)model.charm.visible=false;
        for(const leg of model.legs){
          leg.foot.geometry=bareFootGeometry;leg.foot.material=model.skin.baked;leg.roll.visible=false;
          const bare=suit.cut==="suit";
          skinning.fit(leg,LIMB.leg[0]*(bare?.88:1),.086,bare?model.skin.plain:shorts,model.skin.plain,"skin");
        }
        for(const arm of model.arms){
          arm.cuff.visible=false;
          const material=suit.cut==="rash"?top:model.skin.plain;
          skinning.fit(arm,.061,.053,material,material,"skin");
        }
      }
      for(const {mesh,mount} of model.layers){
        if(!mesh.visible)mesh.removeFromParent();
        else if(!mesh.parent)mount.add(mesh);
      }
    }
    const expression=position.tumble?.crossed?"crossed":sick?"sick":woozy?"woozy":eyes;
    model.faceMesh.material = faceMaterial(expression,expression===eyes&&blink,blush,brows,mouth,tone);
    model.ears.material = model.skin.ears[blush];
  }

  function clearChat(model) {
    if (!model.chatSprite) return;
    const {material} = model.chatSprite;
    model.chatSprite.removeFromParent();
    material.map.dispose();
    material.dispose();
    model.chatSprite = model.chatMessage = null;
  }

  function updateChat(model, chat, clock, chatTexture) {
    const age = clock-chat?.at;
    if (!chatTexture || !chat?.id || typeof chat.text !== "string" || !Number.isFinite(age) || age < -300 || age >= CHAT_BUBBLE_MS) {
      clearChat(model);
      return;
    }
    if (model.chatMessage?.id !== chat.id || model.chatMessage.text !== chat.text) {
      clearChat(model);
      const map = chatTexture(chat.text);
      if (!map) return;
      const sprite = new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
      sprite.center.set(.5,0);
      sprite.scale.set(map.image.width/148,map.image.height/148,1);
      model.group.add(sprite);
      model.chatSprite = sprite;
      model.chatMessage = chat;
    }
    model.chatSprite.visible = true;
    model.chatSprite.material.opacity = Math.min(1,(CHAT_BUBBLE_MS-age)/320);
  }

  function placeChat(model, cameraUp) {
    const {chatSprite,label,emote} = model;
    if (!chatSprite) return;
    const anchor = emote.visible ? emote : label;
    if (anchor) {
      anchor.getWorldPosition(chatAnchor).addScaledVector(cameraUp,anchor.scale.y/2+.085);
      chatSprite.position.copy(model.group.worldToLocal(chatAnchor));
    } else {
      chatSprite.position.set(0,2.15,0);
    }
  }

  function update(model, position, {now,clock,delta=1/60,seat,floor=0,jump=0,emojiTexture,chatTexture,turnEase=1,steeringGrips,detailHands=false,paving=null,terrain=null,secondaryMotion=detailHands||!!paving,look=0,slope=0,wind=0}) {
    const {group,body,pelvis,chest,headJoint,legs,arms,itemPivots,emote} = model;
    const wasVisible = group.visible;
    group.visible = true;
    // Begin from the neutral local rig. Never feed an interpolated swim,
    // glide or seat transform back into the next frame's IK solution.
    body.position.set(0,0,0);body.rotation.set(0,0,0,"XYZ");
    pelvis.rotation.set(0,0,0);
    const smoothPose = wasVisible ? 1 - Math.exp(-delta*15) : 1;
    const scooting=position.coast?.mode==="scooter"&&!seat;
    const riding = !scooting && !seat && isCycling(position);
    if(scooting)steeringGrips=scooterGrips;
    for(const slot of ["plushHead","plushBack"]){
      const kind=Object.hasOwn(plushItems,position[slot])?position[slot]:null;
      if((model[slot]?.name??null)===kind)continue;
      model[slot]?.removeFromParent();model[slot]=null;
      const spec=plushItems[kind];
      if(spec){
        const toy=createPlush(T,spec.type,spec.variant);
        toy.name=kind;model[slot]=toy;
        if(slot==="plushHead"){model.headwear.add(toy);toy.position.set(0,.32,-.025);toy.scale.setScalar(.88);}
        else{model.chest.add(toy);toy.position.set(0,.03,-.26);toy.rotation.y=Math.PI;toy.scale.setScalar(1.2);}
      }
    }
    const driving = riding && isBikeDriver(position),passenger = riding && isBikePassenger(position);
    const lift = riding||scooting ? 0 : jump;
    const airborne = Math.min(1,lift/JUMP_HEIGHT);
    const skating=position.sport==="skate",pushing=skating&&position.sportPush;
    const skateStroke=pushing?Math.sin(clock*.006):0;
    const walking = Boolean(position.stepping && !position.sport && !seat && !riding && !scooting && jump<.06);
    const running = walking && Boolean(position.running);
    const hands=avatarHands(position,clock,{riding:riding||scooting,seated:Boolean(seat),walking});
    const {claspSide,feedAge,feeding,petAge,petting:pet,petSide,umbrellaHand,itemFor,feedingSide,tray}=hands;
    const carryingTray=Boolean(tray&&!seat&&!riding);
    const eatingMeal=diningGesture(tray,seat);
    const tavern=tavernGesture(position,clock,seat),sashimi=tavern?.kind==="sashimi";
    model.tray.visible=carryingTray;model.showTray(carryingTray?tray.item.kind:null);
    if((eatingMeal||sashimi)&&!model.utensil){
      model.utensil=makeUtensil(chest);
      model.utensil.group.name="Eating utensil";
      model.utensil.group.scale.setScalar(1/BODY);
    }
    model.utensil?.show(sashimi?"chopsticks":eatingMeal?.utensil,sashimi&&tavern.slice);
    const feedPose = feeding ? smooth(Math.min(feedAge/320,(FEED_MS-feedAge)/360)) : 0;
    const petPose = pet ? smooth(Math.min(petAge/235,(PET_MS-petAge)/275)) : 0;
    const clinkEvent=position.clink,clinkAge=clock-clinkEvent?.startedAt;
    const clinkSide=clinkEvent?.slot==="secondItem"?-1:1;
    const clink=itemFor(clinkSide)?.spec.verb==="마시기"&&!seat&&!claspSide&&clinkAge>=0&&clinkAge<CLINK_DURATION_MS
      ? smooth(Math.min(clinkAge/600,(CLINK_DURATION_MS-clinkAge)/730)) : 0;
    const contact=clink?Math.max(0,1-Math.abs(clinkAge-900)/170)*.045:0;
    const performance=gestureHands(position,clock,hands,{riding:riding||scooting,busy:Boolean(clink||carryingTray||eatingMeal)});
    const {pose:acting,sick,fall,umbrellaOpen,umbrellaSide}=performance;
    model.worshipPose=acting?.worship?acting:null;
    const kneel=model.worshipPose?.kneel??0;
    model.surfboardCarrySide=position.coast?.board&&position.coast.mode==="walk"&&!seat&&!riding&&!position.bus&&
      position.photograph==null&&!tray?[-1,1].find(side=>!itemFor(side)&&side!==claspSide&&side!==petSide&&
        side!==umbrellaSide&&!performance.hand(side))??0:0;
    const parcelSide=parcelHand(position,hands,performance,seat||riding||scooting||steeringGrips||clink||tavern);
    if(parcelSide&&!model.parcel){
      model.parcel=deliveryParcel(T);model.parcel.scale.setScalar(1/BODY);chest.add(model.parcel);
    }
    if(model.parcel)model.parcel.visible=Boolean(parcelSide);
    const bodyPose=acting&&gestureBody(acting);
    const blushLevel=alcoholLevel(position,clock);
    const woozy=alcoholGlasses(position,clock)>=2;
    const gait=walking?alcoholGait(position,clock,running):null;

    const facing = Math.PI - ((scooting?position.heading:seat?.heading??position.clink?.heading??position.heading)??252) * Math.PI/180;
    const turn = facing - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(turn),Math.cos(turn)) * (wasVisible && !seat && !riding && !scooting && !claspSide ? turnEase : 1);
    // Stepping onto or off a ledge eases the floor so the body does not pop.
    const vaulting=position.vaultBase!=null&&lift>0;
    const jumpingFromBeachLip=position.coast?.beachJumpY!=null&&lift>0;
    const inFlight=lift>0&&Number.isFinite(position.jumpOriginY);
    model.floorY = !scooting && !vaulting && !jumpingFromBeachLip && !inFlight && wasVisible && model.floorY !== null && Math.abs(floor-model.floorY) < 1.6
      ? Math.max(floor,mix(model.floorY,floor,1-Math.exp(-delta*17))) : floor;
    model.seatBlend = mix(model.seatBlend,Number(Boolean(seat)),smoothPose);
    model.groundBlend = mix(model.groundBlend,Number(Boolean(seat?.ground)),smoothPose);
    const folded = scooting?0:model.groundBlend;
    // Follow the actual paving top even where it is above the collision plane.
    const px=wx(position.x),pz=wz(position.y);
    const ground=paving&&!lift?paving.height(px,pz,floor):floor;
    const contactPlane=Math.max(model.floorY,ground);
    const standingY=contactPlane+lift, seatBase=seat?.base??0;
    const groundedRig=!seat&&!riding&&!scooting&&!position.sport&&!position.bus&&
      (!position.coast||position.coast.mode==="walk"||position.coast.mode==="deck");
    const buddy=groundedRig&&position.buddy;
    const settle=wasVisible&&groundedRig?1-Math.exp(-delta*11):1;
    const rider=model.rider=mix(model.rider??0,Number(groundedRig&&Boolean(position.onBack)),settle);
    const carrier=model.carrier=mix(model.carrier??0,Number(groundedRig&&Boolean(position.carrying)),settle);
    if(model.plushBack)model.plushBack.visible=carrier<.15;
    model.impact=0;
    const landing=absorbLanding(model,standingY,lift,delta,groundedRig&&wasVisible);
    const bodyBase=seat?.footBath?mix(standingY,seatBase,model.seatBlend):seat&&!seat.ground?seatBase:standingY-folded*FOOT_BATH_ROOT_DEPTH;
    group.position.set(wx(seat?.x ?? position.x),bodyBase+.335*rider,wz(seat?.y ?? position.y));
    const travel = model.lastX === null ? 0 : Math.hypot(position.x-model.lastX,position.y-model.lastY);
    model.lastX = position.x;
    model.lastY = position.y;
    bicyclePose(model,turn,delta,travel/Math.max(.001,delta),riding&&model.wasCycling&&travel<1.8);
    model.wasCycling=riding;
    let pedalAngle = 0;
    if (driving) {
      const pedaling = wasVisible && model.bike?.group.visible && travel <= Math.max(.8,delta*22);
      if (!model.bike) {
        model.bike = makeRidingBike(T,{rearSeat:true});
        group.add(model.bike.group);
      }
      model.bike.group.visible = true;
      model.bike.group.rotation.z=model.bankAngle;
      pedalAngle = model.bike.update(pedaling ? travel : 0,model.handle);
    } else if (model.bike) {
      model.bike.group.visible = false;
    }
    model.sprint = mix(model.sprint,Number(running),smoothPose);
    model.petBlend = mix(model.petBlend,Math.max(petPose,feedPose),smoothPose);
    const sprint = riding||scooting ? 0 : model.sprint;
    const seated = riding ? 1 : scooting ? 0 : model.seatBlend, crouch = riding||scooting ? 0 : model.petBlend;
    // Fitting sets the hip spacing and stance used by supportHeight.
    // One-shot wardrobe previews never get a second frame to correct it.
    const blinkTick = (now + model.offset%4100) % 4120;
    const smiling = position.kiss>.2||acting?.kind==="peace"&&acting.weight>.26;
    const snack=position[position.itemUse==="secondItem"?"secondItem":"item"];
    const biteAge=clock-snack?.started;
    const taste=biteAge>=410&&biteAge<1250?{bungeoppang:"grin",bungeoppangCustard:"grin",bungeoppangBurnt:"pout",bungeoppangTorn:"cat"}[snack.kind]:null;
    const bathing = Boolean(seat?.footBath) && seated > .5, hemLift = bathing ? 1 : 0;
    const eyesClosed=!position.preview&&!position.shutter&&blinkTick>3970&&blinkTick<4100||acting?.kind==="churchPrayer"&&acting.weight>.65;
    appearance(model,position,eyesClosed,blushLevel,woozy,Boolean(sick?.weight>.38),smiling||buddy?.weight>.4?"peace":taste,bathing);
    const stance = mix(.535,.317,sprint);
    const reportedSpeed = Math.hypot(position.vx??0,position.vy??0);
    const nominal = mix(2.58,6.675,sprint)*(gait?.speedScale??1);
    const speed=reportedSpeed>0?reportedSpeed:nominal;
    advanceGait(model,Math.min(.18,delta),speed,sprint,walking,position.blocked);
    const stride = riding||scooting ? 0 : model.stride;
    const phase = model.phase;
    const breath = Math.sin(now*.0025 + (model.offset%37)*.16);
    const sway = stride * (1-seated);
    const lateral = lateralBeat(phase,sway,sprint);
    const flight = stance < .5 ? Math.sin(Math.PI*clamp((phase%.5-stance)/(.5-stance))) : 0;
    const armBeat=Math.cos(TAU*(phase+.02+sprint*.041));
    const bob = (.022*(1-sprint)*(1-Math.cos((phase-.008)*TAU*2))+.042*sprint*flight**2+.029*sprint*Math.cos((phase-.413)*TAU*2))*sway;
    const strideDip = (.008+.064*sprint)*sway;
    const targetBank=groundedRig&&walking?clamp(Math.sin(turn)*(.12+sprint*.25),-.17,.17):0;
    const pushOff=clamp((model.cadence??0)/2,0,1)*stride;
    const acceleration=clamp((pushOff-(model.pushOff??0))/Math.max(.01,delta),-4,4);
    model.pushOff=pushOff;
    // Compress briefly as the feet catch a running body, then settle even
    // when input goes directly from sprint to zero in one frame.
    if(!groundedRig||!wasVisible||lift)model.brake=0;
    else if(model.movingFast&&!walking)model.brake=1;
    model.movingFast=walking&&!position.blocked&&sprint>.64&&stride>.54;
    const brake=model.brake??0;
    model.brake=brake*Math.exp(-delta*6.6);
    const catchStep=4*brake*(1-brake);
    model.grade=mix(model.grade??0,groundedRig?slope:0,1-Math.exp(-delta*19));
    model.lean=mix(model.lean??0,acceleration*(.007+sprint*.018),1-Math.exp(-delta*14));
    model.bank=mix(model.bank??0,targetBank,1-Math.exp(-delta*12));
    const idleRise = .035*(1-stride)*(1-seated)*(1-crouch);
    if(scooting){
      // Stand over the two fixed foot placements. The motor provides all forward motion.
      body.position.set(0,0,0);body.rotation.set(0,0,0);
      pelvis.position.set(0,STANDING_HIP-.055,0);chest.rotation.set(.075,0,0);
      headJoint.rotation.set(-.075,0,breath*.008);
    }else if (riding) {
      body.position.y = CYCLING_LIFT+(passenger?bikeRearFit.saddleY-bikeFit.saddleY:0);
      pelvis.position.set(0,CYCLING_HIP,0);
      chest.rotation.set(passenger?.14:.28,0,0);
      headJoint.rotation.set(passenger?-.13:-.25,0,breath*.012);
      inverseChest.copy(chest.quaternion).invert();
    } else {
      body.position.y = seated*SEAT_LIFT+(fall?.weight??0)*.23;
      const idleGesture=seat||!walking?1:.40;
      const wobble=gait?gait.lean:woozy?Math.sin(clock*.0048+model.offset)*.062:0;
      pelvis.position.set(-.026*lateral+(bodyPose?.x??0)*(1-seated)+(gait?.lean??0)*.26,
        STANDING_HIP-.035+bob-strideDip+idleRise+breath*.004-seated*.145-crouch*.225+(bodyPose?.y??0)*idleGesture,0);
      chest.rotation.set(.003+breath*.004+sway*.013+sprint*.145+crouch*.34+seated*.03+clink*.22+(position.kiss||0)*.052+(eatingMeal?.dip??0)*.13+(bodyPose?.pitch??0)*idleGesture,
        -armBeat*sway*mix(.073,.175,sprint)+(bodyPose?.yaw??0)*idleGesture+(gait?.lean??0)*.48,lateral*.065+(bodyPose?.roll??0)*idleGesture+wobble*(gait?.92:.41));
      headJoint.rotation.set(-.004-sprint*.07+crouch*.16+(eatingMeal?.dip??0)*.18+(eatingMeal?.lift??0)*.078+(bodyPose?.headPitch??0)*idleGesture,
        armBeat*sway*mix(.059,.078,sprint)+wobble*.65+breath*.022*(1-stride),(position.kiss||0)*.105+breath*.020*(1-.8*sway*(1-sprint))-lateral*.045+(bodyPose?.headRoll??0)*idleGesture+wobble);
    }
    if(seat?.peg){
      // Let the torso reach the controls while keeping the eyes on the road.
      chest.rotation.x+=seat.lean*seated;
      headJoint.rotation.x-=seat.lean*.86*seated;
      headJoint.rotation.z-=seat.bank*.48;
    }
    if(groundedRig){
      // Keep the supporting leg long through mid-stance. The pelvis
      // follows the reach of the planted foot, easing over the heel strike.
      const upright=(1-sprint)*(1-seated)*(1-crouch)*(1-airborne);
      const support=supportHeight(LEG[0]+LEG[1],legs[0].upper.position,model.stance,phase,sway);
      const original=STANDING_HIP-.035+bob-strideDip+idleRise+breath*.004;
      pelvis.position.y+=(support-original)*Math.max(0,upright);
      pelvis.position.y-=landing+catchStep*.067+carrier*.055;
      chest.rotation.x+=model.grade*.29*stride-.11*catchStep+.19*carrier+.19*rider;
      headJoint.rotation.x-=model.grade*.16*stride-.065*catchStep+.14*carrier+.13*rider;
      if(buddy?.kind==="hug"){
        // Both lean to their own left so their cheeks pass each other.
        chest.rotation.z+=.148*buddy.weight;
        headJoint.rotation.z+=.135*buddy.weight;
        headJoint.rotation.y-=.35*buddy.weight;
      }else if(buddy?.kind==="shoulder"){
        chest.rotation.z-=buddy.side*.085*buddy.weight;
        headJoint.rotation.z+=buddy.side*.054*buddy.weight;
      }
      if(seat?.chair&&seat.driver){
        body.position.z=.04;chest.rotation.x+=.205;headJoint.rotation.x-=.19;
      }
      chest.rotation.x+=landing*1.48+model.lean+.22*catchStep;
      headJoint.rotation.x-=catchStep*.105;
      // Lag the carried load, without accumulating offsets when the pose switches.
      if(model.travelBag?.visible){
        const pack=model.travelBag;
        const weight=walking||landing||catchStep?1:0;
        pack.rotation.z=mix(pack.rotation.z,weight*(model.bank*.32+lateral*.61),1-Math.exp(-delta*9));
        pack.rotation.x=mix(pack.rotation.x,weight*(landing*.52+catchStep*.09+model.lean*.5),1-Math.exp(-delta*12));
      }
      headJoint.rotation.x-=model.lean*.56;
      headJoint.rotation.y+=model.bank*.55;
      chest.rotation.z-=model.bank;
      headJoint.rotation.x-=landing*.60;
      headJoint.rotation.z+=model.bank*.40;
    }
    model.glance=mix(model.glance??0,groundedRig&&!acting&&!airborne&&!crouch?look:0,1-Math.exp(-delta*6.6));
    headJoint.rotation.y+=model.glance;
    if(position.greetingLook)headJoint.rotation.y+=position.greetingLook;
    if(tavern)tavernDining.lean(model,seat,tavern);
    body.position.x=riding?-Math.sin(model.bankAngle)*body.position.y:0;
    if(riding){
      body.position.y*=Math.cos(model.bankAngle);
      headJoint.rotation.z-=model.bankAngle*.58;
      headJoint.rotation.y+=model.handle*.42;
    }
    body.rotation.z=riding?model.bankAngle:scooting?0:-(fall?.weight??0)*1.48;
    model.footContact=groundedRig&&rider<.1&&!position.daeguRide&&!fall&&!acting?
      Math.max(0,1-lift*2.8):0;
    model.shadow.visible = !seat&&!scooting&&rider<.1&&!hasSunShadow();
    // A driver or passenger left in the cached sun map would still flash
    // across the moving bodywork. Save only actual casters on boarding,
    // so leaving a car never turns a label or contact patch into a caster.
    if(seat?.chair&&!model.cabinCasters){
      const casters=model.cabinCasters=[];
      group.traverse(node=>{
        if(node.castShadow){casters.push(node);node.castShadow=false;}
      });
    }else if(!seat?.chair&&model.cabinCasters){
      for(const node of model.cabinCasters)node.castShadow=true;
      model.cabinCasters=null;
    }
    model.shadow.position.y = .012-lift-(contactPlane-ground);
    model.shadow.material.opacity = .25 - sprint*bob*1.12 - airborne*.09;
    model.shadow.scale.set(1+sprint*.05-airborne*.18,1+crouch*.13-airborne*.18,1);


    model.shoesAside.visible=bathing&&seated>.99;
    const gather = clamp(seated*.91+kneel*.87+crouch*.39+sprint*.15+rider*.73);
    const gust=groundedRig?wind*(.64+.19*Math.sin(clock*.006+model.offset)+.17*Math.sin(clock*.0123)):0;
    if(model.hem.visible){
      model.hem.morphTargetInfluences[0]=gather;
      model.hem.morphTargetInfluences[1]=clamp(sway*(.83+.17*armBeat**2)+airborne+gather*.55+Math.abs(gust)*.34);
    }
    if(model.jacket.visible){
      model.jacketFabric.morphTargetInfluences[0]=gather*.72;
      model.jacketFabric.morphTargetInfluences[1]=clamp(sway+gather+Math.abs(gust)*.22);
    }
    if (model.skirt.visible) {
      // At the water the hem is gathered up over the knees.
      model.skirt.scale.set(1+seated*.12+folded*.42,1.127-seated*.21-crouch*.24-hemLift*.30-kneel*.51,1+stride*.18+seated*.16+kneel*.22);
      model.skirt.rotation.set(-seated*.72-sprint*.085-rider*.68,lateral*.065,lateral*.059+gust*.093);
      for (const leg of legs) leg.bottom.visible = true;
    }
    if (model.dressSkirt.visible) {
      model.dressSkirt.scale.set(.92*(1+seated*.10+folded*.27),.50*(1-seated*.16-hemLift*.20-kneel*.44),.92*(1+stride*.14+seated*.20+kneel*.23));
      model.dressSkirt.rotation.set(-seated*.80-sprint*.085-rider*.78,lateral*.065,lateral*.059+gust*.12);
    }
    const planted=terrain&&groundedRig&&!position.daeguRide&&!position.preview&&!lift&&!acting&&!fall&&!rider&&!buddy&&seated<.01&&crouch<.01?
      groundFeet(model,position,{terrain,paving,now,delta,floor,contactPlane,wasVisible,phase,stance,stride,sprint,walking,scale:BODY,ankleHeight}):null;
    if(!planted)model.footPlan=null;
    if(position.id===footfalls.id&&!position.preview){
      // Each half of the gait cycle belongs to one foot. Its plant is reported once: on the
      // frame the foot solver pins that shoe, or else as the heel comes down in the cycle.
      const side=model.phase<.5?0:1;
      if(!(walking&&groundedRig&&!lift&&stride>.3&&rider<.5&&seated<.5))model.stepDue=false;
      else if(side!==model.stepSide)model.stepDue=model.stepSide!=null;
      model.stepSide=side;
      if(model.stepDue&&(!planted||planted[side].locked&&!planted[side].idle||model.phase%.5>stance*.5)){
        model.stepDue=false;footfalls.step?.(side,sprint);
      }
    }
    for (let i=0;i<2;i++) {
      const side = SIDE[i], leg = legs[i];
      if(scooting){
        const shoe=leg.foot;
        if(!shoe.geometry.boundingBox)shoe.geometry.computeBoundingBox();
        const ankle=-shoe.geometry.boundingBox.min.y*shoe.scale.y;
        const footZ=side<0?scooterFit.frontFootZ:scooterFit.rearFootZ;
        leg.target.set(side*scooterFit.footX/BODY,ankle-pelvis.position.y,footZ/BODY);
        solve(leg,leg.target,forward);
        leg.end.quaternion.copy(globalLower).invert();
        continue;
      }
      if(seat?.peg){
        const peg=seat.peg;
        leg.target.set(side*peg.x/BODY,(peg.y-body.position.y)/BODY+ankleHeight(0)-pelvis.position.y,peg.z/BODY-.027);
        pole.set(side*(seat.bar?.75:.18),.55,1);
        solve(leg,leg.target,pole);
        leg.end.quaternion.copy(globalLower).invert();
        continue;
      }
      if(seat?.pedal!=null){
        const angle=seat.pedal+Math.PI*i;
        leg.target.set(side*.167,(FOOT_BATH_ROOT_DEPTH-.49+.112*Math.cos(angle))/BODY+ankleHeight(0)-pelvis.position.y,.23+.157*Math.sin(angle));
        solve(leg,leg.target,forward);leg.end.quaternion.copy(globalLower).invert();
        continue;
      }
      if (riding) {
        const foot = passenger?{x:side*bikeRearFit.pegX,y:bikeRearFit.pegY,z:bikeRearFit.pegForward}:bikePedal(side,pedalAngle);
        leg.target.set(foot.x/BODY,(foot.y+.011-body.position.y)/BODY+ankleHeight(0)-pelvis.position.y,foot.z/BODY-.046);
        solve(leg,leg.target,forward);
        leg.end.quaternion.copy(globalLower).invert();
        continue;
      }
      if(skating){
        const push=Math.max(0,side*skateStroke);
        leg.target.set(side*(STANCE+.19*push)-pelvis.position.x,SOLE+.045+push*.025-pelvis.position.y,.10*side*skateStroke+.045);
        solve(leg,leg.target,forward);leg.end.quaternion.copy(globalLower).invert();continue;
      }
      if(planted){
        const foot=planted[i];
        leg.target.set(foot.x-pelvis.position.x,foot.y-pelvis.position.y,foot.z);
        solve(leg,leg.target,forward);
        leg.end.quaternion.copy(globalLower).invert();
        leg.end.rotateX(foot.pitch);leg.end.rotateZ(foot.bank);leg.end.rotateY(foot.yaw);
        continue;
      }
      const footPhase = (phase + i*.5)%1;
      const swing = clamp((footPhase-stance)/(1-stance));
      const stroke = footPhase < stance ? stance*.5-footPhase : stance*(smooth(swing)-.5);
      const step = stroke/stance*(.507+.317*sprint)*stride;
      // The heel meets the floor before the forefoot. At push-off the
      // heel leaves first, while the toes support the ankle.
      const contact=clamp(footPhase/stance);
      const heel=.138*(1-smooth(contact/.22));
      const toe=(.245+.175*sprint)*smooth((contact-.74)/.26);
      const roll=(footPhase<stance?toe-heel:
        (.245+.175*sprint)*(1-smooth(swing))-.138*smooth(swing)+
        Math.sin(Math.PI*swing)*(.20+.31*sprint+.24*Math.cos(swing*Math.PI)))*sway;
      let groundRoll=0;
      const lift = (.076+sprint*.184)*Math.sin(Math.PI*swing)*(.94+.32*Math.cos(swing*Math.PI))*stride;
      const dance=acting?.kind==="dance"&&!walking?acting.weight*(1-seated):0;
      const danceStep=dance?Math.sin(acting.time*TAU*1.36+side*Math.PI*.5):0;
      const paddle = seat?.footBath ? seated*footBathSwing(footKickAge(position,clock),i) : 0;
      let stepUp=0;
      if(paving&&!airborne&&lift===0){
        const sn=Math.sin(group.rotation.y),cs=Math.cos(group.rotation.y),x=side*model.stance*BODY;
        const ax=px+x*cs+step*BODY*sn,az=pz-x*sn+step*BODY*cs;
        const toeTop=paving.height(ax+.104*sn,az+.104*cs,floor);
        const heelTop=paving.height(ax-.056*sn,az-.056*cs,floor);
        // Don't pitch a planted foot across a vertical step edge.
        const incline=Math.abs(toeTop-heelTop)<.075?Math.atan2(heelTop-toeTop,.16):0;
        groundRoll=incline*(1-Math.sin(Math.PI*swing))*(1-seated);
        stepUp=(Math.max(toeTop,heelTop,paving.height(ax,az,floor))-contactPlane)/BODY;
      }
      leg.bankPitch=mix(leg.bankPitch??0,groundRoll,1-Math.exp(-delta*27));
      const solePitch=roll+(airborne||seat?0:leg.bankPitch);
      const pivotLift=ankleHeight(solePitch)-SOLE;
      const tread=model.grade*step;
      const clearance=Math.abs(model.grade)*Math.sin(Math.PI*swing)*stride*.22;
      const ankleY = Math.max(-.075,stepUp+tread)+clearance+SOLE+pivotLift+lift*(1-seated)+seated*(seat?.footBath?-.174:.10)+Math.max(0,paddle)*.085
        +airborne*(.17+i*.05)+Math.max(0,danceStep)*dance*.081;
      leg.target.set(side*(model.stance+crouch*.033+dance*.044+landing*.21)-pelvis.position.x,ankleY-pelvis.position.y,
        mix(step+crouch*.09,seat?.footBath?.22:.42,seated)+paddle*.085+airborne*(.10+i*.05)+danceStep*dance*.10);
      if(rider>.001)leg.target.lerp(target.set(side*.298,-.48,.242),rider);
      // Keep both knees facing the altar and tuck the shins back toward the heels.
      if(kneel){
        leg.target.lerp(target.set(side*.129,.10-pelvis.position.y,-.31),kneel);
        leg.target.y+=Math.sin(Math.PI*kneel)*.085;
      }
      // Knees open outward while each ankle tucks across the opposite shin.
      if(tavern)leg.target.z-=pelvis.position.z;
      if(folded>.0001){
        const ankle=(FOOT_BATH_ROOT_DEPTH-SEAT_LIFT)/BODY+SOLE+i*.043;
        leg.target.lerp(target.set(-side*.076,ankle-pelvis.position.y,.18+i*.106),folded);
      }
      pole.set(side*(folded*1.36+rider*.61),folded*.02,1-folded*.52);
      if(seat?.horse){
        leg.target.set(side*.32-pelvis.position.x,SOLE+.03-pelvis.position.y,.13);
        pole.set(side*.73,.05,1);
      }
      if(position.tumble){
        const {spread,air}=position.tumble;
        leg.target.lerp(target.set(side*.23,-.63+air*(side>0?.32:.14),.2+air*.12),spread);
      }
      solve(leg,leg.target,pole);
      pitch.setFromAxisAngle(xAxis,solePitch+seated*.06-Math.max(0,paddle)*.35+kneel*2.56);
      leg.end.quaternion.copy(globalLower).invert().multiply(pitch);
      leg.end.rotateY(side*(.102*(1-stride)*(1-seated)-folded*1.25));
    }

    for (let i=0;i<2;i++) {
      const side = SIDE[i], arm = arms[i];
      const {pivot,show}=itemPivots[i];
      const prop=itemFor(side),item=prop?.item,spec=prop?.spec,itemAge=prop?.itemAge;
      const carryingRod=item?.kind==="fishingRod";
      const spark=item?.kind==="sparkler";
      const eat=prop&&!spark&&item.kind!=="churu"&&itemAge<spec.duration
        ?smooth(Math.min(itemAge/255,(spec.duration-itemAge)/360)):0;
      const toasting=side===clinkSide?clink:0,serving=side===feedingSide?feedPose:0;
      pivot.visible=Boolean(prop)&&!(carryingRod&&position.fishing);
      if(carryingRod&&position.fishing){show(null);continue;}
      const performanceHand=performance.hand(side);
      const fist=performanceHand?.curl<-.8&&acting.weight>.4;
      const peace=smiling&&performanceHand&&!steeringGrips;
      arm.hand.geometry=peace?peaceGeometry[i]:fist||steeringGrips||carryingRod||prop||riding||side===umbrellaSide
        ?fistGeometry[i]:performanceHand||position.rideHands?openHand[i]:handGeometry[i];
      if(side===parcelSide){
        // A loaded hand swings less than the free arm. The bag's center of
        // mass trails the fist and stays upright as the chest leans.
        const beat=side*armBeat*sway;
        arm.hand.geometry=fistGeometry[i];
        arm.target.set(side*.403,-.020+.054*sprint+.024*beat*beat+.15*airborne,.115+.070*beat);
        pole.set(side*.55,-.48,-.86);
        solve(arm,arm.target,pole);
        pitch.setFromEuler(peaceWrist.set(.02,-side*1.10,-side*.08));
        arm.end.quaternion.copy(globalLower).invert().multiply(pitch);
        grip.set(0,-.044*HAND,.024*HAND);
        model.parcel.position.copy(chest.worldToLocal(arm.end.localToWorld(grip)));
        model.parcel.rotation.set(.14*beat-chest.rotation.x,-side*1.10,-chest.rotation.z,"XZY");
        show(null);
        continue;
      }
      if(side===model.surfboardCarrySide){
        arm.hand.geometry=fistGeometry[i];
        arm.target.set(arm.upper.position.x+side*.097,.437+strideDip,.127);
        pole.set(side*.72,-.54,-.62);
        solve(arm,arm.target,pole);
        // Keep the nose steady as the walker leans forward into a run.
        pitch.setFromAxisAngle(xAxis,-.76*chest.rotation.x);
        arm.end.quaternion.copy(globalLower).invert().multiply(pitch);
        show(null);
        continue;
      }
      if(tavern&&side===(tavern.side??1)){
        arm.hand.geometry=fistGeometry[i];tavernDining.hold(model,seat,tavern,i);continue;
      }
      if(steeringGrips){
        // Convert the grip from the rider's local frame into the chest joint's frame.
        inverseChest.copy(chest.quaternion).invert();
        if(seat?.bar){
          arm.hand.geometry=handleHands[i];
          pitch.setFromAxisAngle(xAxis,.24);
          target.set(0,-.048,.067).applyQuaternion(pitch).multiplyScalar(BODY*HAND);
        }else{
          pitch.setFromAxisAngle(xAxis,seat?.chair||seat?.peg?-1.12:-.25);
          if(seat?.driver)pitch.premultiply(wristRoll.setFromAxisAngle(wheelAxis,seat.wheelTurn??0));
          target.set(0,-.044,.024).applyQuaternion(pitch).multiplyScalar(scooting?BODY*HAND:BODY);
        }
        arm.target.copy(steeringGrips[i]).sub(target).multiplyScalar(1/BODY)
          .addScaledVector(body.position,-1/BODY).sub(pelvis.position).sub(chest.position).applyQuaternion(inverseChest);
        pole.set(side*.58,-.73,-.24);
        solve(arm,arm.target,pole);
        arm.end.quaternion.copy(globalLower).invert().multiply(inverseChest).multiply(pitch);
        show(null);
        continue;
      }
      if (riding) {
        // The driver holds the bars. The rear rider steadies themselves near the driver's waist.
        const turn=passenger?0:model.handle,sn=Math.sin(turn),cs=Math.cos(turn);
        const dx=side*bikeFit.gripX,dz=bikeFit.gripZ-bikeFit.steerZ;
        const gx=passenger?side*.165:dx*cs+dz*sn;
        const gz=passenger?.345:bikeFit.steerZ+dz*cs-dx*sn;
        if(passenger){
          arm.target.set(gx/BODY,(.84-body.position.y)/BODY+.046-pelvis.position.y-chest.position.y,gz/BODY-.012);
        }else{
          // Solve for the wrist from the contact line through the fingers.
          // Both the bike and the body already share the same roll.
          arm.hand.geometry=handleHands[i];
          barPose.setFromEuler(barAngle.set(.24,turn,0,"YXZ"));
          grip.set(0,-.048,.067).multiplyScalar(HAND).applyQuaternion(barPose);
          arm.target.set(gx/BODY,(bikeFit.gripY-CYCLING_LIFT)/BODY-pelvis.position.y-chest.position.y,
            gz/BODY).sub(grip);
        }
        arm.target.applyQuaternion(inverseChest);
        pole.set(side*.29,-.88,-.34);
        solve(arm,arm.target,pole);
        arm.end.quaternion.copy(globalLower).invert().multiply(inverseChest);
        if(!passenger)arm.end.quaternion.multiply(barPose);
        show(null);
        continue;
      }
      let x = side*(.395-.053*seated)*REACH, y = -.092+seated*.148, z = .065+seated*.18;
      if(skating){x=side*(.44+.065*side*skateStroke);y=.16+.06*side*skateStroke;z=.075-.14*side*skateStroke;}
      z += (side*armBeat*(.175+sprint*.203)+.043*sprint)*sway;
      y += sway*(.055*armBeat**2+sprint*(.116+Math.max(0,side*armBeat)*.215));
      x += side*airborne*.14; y += airborne*.30; z += airborne*.08;
      pole.set(side*.37,-.29,-1);
      const clasping = side === claspSide;
      if(position.photograph!=null){
        x=side*.14;y=.15+.22*position.photograph;z=.35;pole.set(side*.63,-.5,.04);
      }else if(carryingTray){
        x=side*(DINING_TRAY_WIDTH*.46*.91/BODY);y=.096;z=.37;
        pole.set(side*.67,-.8,-.26);
      } else if(eatingMeal){
        if(side===-1){
          const {lift,dip}=eatingMeal;
          x=side*mix(.150,.085,lift);
          y=mix(.360+(seat.tray.height-.843)/BODY-.039*dip,.500,lift);
          z=mix(.400,.330,lift);
        }else{
          x=.170;y=.215;z=.330;
        }
        pole.set(side*.70,-.74,-.28);
      } else if (clasping) {
        inverseChest.copy(chest.quaternion).invert();
        clasp.set(side*HAND_SPACING*.5/BODY-pelvis.position.x,.535/BODY-pelvis.position.y-chest.position.y,.078).applyQuaternion(inverseChest);
        x = clasp.x; y = clasp.y; z = clasp.z;
      } else if (side === umbrellaSide) {
        x=side*.288*REACH;y=.385+seated*.075;z=.205;
        if(umbrellaHand&&side!==position.sharedUmbrella){x=position.sharedUmbrella*.065;z=.34;}
        pole.set(side*.67,-.32,-.33);
      } else if (toasting) {
        x=mix(side*.370*REACH,side*.055,toasting);
        y=mix(.110,.375,toasting);
        z=mix(.330,.445,toasting)-contact;
        pole.set(side*.8,-.42,-.11);
      } else if (prop) {
        x = side*mix(.370,.170,eat)*REACH; y = mix(.110,.395,eat); z = mix(.330,.440,eat);
        if (spark) { x = side*.440*REACH; y = .150; z = .320; }
        if (serving) {
          x = side*mix(.370,.18,serving)*REACH;
          y = mix(.110,-.215,serving);
          z = mix(.330,.46,serving);
        }
        pole.set(side*.8,-.69,-.16);
      } else if (pet && side === petSide) {
        const pat = Math.sin(petAge*.018)*.041;
        x = mix(x,side*.290*REACH,crouch); y = mix(y,.030+pat,crouch); z = mix(z,.390+pat,crouch);
        pole.set(side*.42,-.48,-.76);
      } else if (performanceHand) {
        // Gestures were posed for a broader body and a larger head.
        x=mix(x,performanceHand.x*GESTURE_REACH,acting.weight);
        y=mix(y,performanceHand.y-(acting.kind==="heart"?.27:0),acting.weight);
        z=mix(z,performanceHand.z,acting.weight);pole.set(side*.96,-.39,-.28);
      }
      const partnerArm=buddy&&side===buddy.side;
      const five=partnerArm&&buddy.kind==="five"?buddy.weight:0;
      if(five){
        // Wind up, meet palm-to-palm on the shared beat, recoil and lower.
        const reach=smooth((buddy.age-585)/305)*(1-smooth((buddy.age-965)/240));
        arm.hand.geometry=openHand[i];
        x=mix(x,side*(.37-.085*reach),five);
        y=mix(y,.56-.051*reach,five);
        z=mix(z,.224+.221*reach,five);
        pole.set(side*.72,-.73,-.14);
      }else if(buddy?.kind==="hug"){
        const reach=buddy.weight,widen=1-reach;
        x=mix(x,side*(.179+widen*.31),reach);
        y=mix(y,side<0?.25:.065,reach);
        z=mix(z,.499,reach);
        pole.set(side*.91,side<0?.18:-.28,.14);
      }else if(partnerArm&&buddy.kind==="shoulder"){
        x=mix(x,side*.633,buddy.weight);
        y=mix(y,side<0?.37:.232,buddy.weight);
        z=mix(z,-.16,buddy.weight);
        pole.set(side*.5,side<0?.41:-.62,-.83);
      }else if((carrier>.001||rider>.001)&&!prop){
        const hold=Math.max(carrier,rider),up=rider>carrier;
        x=mix(x,side*(up?.24:.313),hold);
        y=mix(y,up?.017:.07,hold);z=mix(z,up?.296:-.247,hold);
        pole.set(side*.92,-.29,up?.6:-.18);
      }
      const armEase = wasVisible && !clasping ? 1 - Math.exp(-delta*(prop||performanceHand?29:23)) : 1;
      if(position.tumble){
        const {spread,air}=position.tumble;
        x=mix(x,side*.68,spread);y=mix(y,.12+air*.52,spread);z=mix(z,.13,spread);
        pole.set(side*.87,-.18,-.3);
      }
      if(position.rideHands){x=side*.34;y=.79;z=.11;pole.set(side*.80,.29,-.1);}
      arm.target.set(mix(arm.target.x,x,armEase),mix(arm.target.y,y,armEase),mix(arm.target.z,z,armEase));
      solve(arm,arm.target,pole);
      if(peace){
        // Hold the V upright while the elbow swivels into the pose.
        pitch.setFromEuler(peaceWrist.set(performanceHand.bend,0,performanceHand.roll));
        arm.end.quaternion.copy(globalLower).invert().multiply(pitch);
      }else arm.end.rotation.set((performanceHand?.bend??0)*(acting?.weight??0),0,(performanceHand?.roll??0)*(acting?.weight??0));
      if(!prop&&!performanceHand&&!clasping&&!carryingTray&&!eatingMeal&&side!==umbrellaSide){
        arm.end.rotation.y=-side*(.58-.24*sway);
        arm.end.rotation.z+=side*(.077+.095*armBeat*sway);
      }
      if(five){
        pitch.setFromEuler(peaceWrist.set(Math.PI,side*Math.PI/2,0,"YXZ"));
        arm.end.quaternion.slerp(palm.copy(globalLower).invert().multiply(pitch),five);
      }
      if(carryingTray)arm.end.rotation.set(-.26,side*.06,side*.28);
      if(eatingMeal&&side===-1){
        const {lift,dip}=eatingMeal,utensil=model.utensil.group;
        const hand=chest.worldToLocal(arm.end.getWorldPosition(grip));
        arm.end.rotation.set(-.31-.48*lift,.42,side*.31);
        utensil.position.set(hand.x+.013,hand.y+.013,hand.z+.014);
        utensil.rotation.set(mix(.17+dip*.26,-.39,lift),mix(.47,2.89,lift),-.16,"YXZ");
      }
      if(carryingRod){
        grip.set(0,-.044*HAND,.024*HAND);
        pivot.position.copy(chest.worldToLocal(arm.end.localToWorld(grip)));
        pivot.rotation.set(.78,-.25,0,"YXZ");
      }else if(prop){
        const hand=toasting||spec.snack?chest.worldToLocal(arm.end.getWorldPosition(grip)):arm.target;
        pivot.position.set(hand.x,hand.y+(spec.snack?.026:.015),hand.z+(spec.snack?.019:.039));
        if(clasping)pivot.position.x+=side*.13;
        pivot.rotation.set(toasting?-.12*toasting+contact*3:spark?.11:serving?1.81*serving:-.66*eat,0,toasting*.08);
      }
      show(item?.kind??null,serving?feedAge/1000:spark&&item.started?itemAge/1000:-1);
    }
    if(umbrellaOpen&&!model.umbrella){model.umbrella=umbrellaTemplate.clone();model.umbrella.name="umbrella";chest.add(model.umbrella);}
    if(model.umbrella){
      model.umbrella.visible=umbrellaOpen;
      if(umbrellaOpen){
        if(umbrellaSide)model.umbrella.position.copy(arms[umbrellaSide===1?1:0].target);
        else model.umbrella.position.set(0,.43+seated*.075,.15);
        const tilt=umbrellaHand?-position.sharedUmbrella*(umbrellaHand===position.sharedUmbrella?.13:.30):umbrellaSide*.20;
        model.umbrella.rotation.set(-.073,0,tilt+lateral*.035);
        const width=position.sharedUmbrella?1.35:1;
        model.umbrella.scale.set(width,1,width);
      }
    }

    if(detailHands)for(let i=0;i<2;i++){
      const hand=arms[i].hand;
      if([handGeometry[i],fistGeometry[i],peaceGeometry[i],openHand[i],handleHands[i]].includes(hand.geometry))
        hand.geometry=nearHand(hand.geometry,i);
    }
    if(position.tumble){
      // Roll around the hips while the feet and contact shadow stay
      // independent. Ease the head forward for the sit-up.
      const {tilt,lift,roll,air}=position.tumble;
      const pitch=-tilt*1.42;
      body.rotation.x=pitch;body.rotation.z=roll;
      body.position.y+=lift+.72*(1-Math.cos(pitch))-.39*tilt*tilt;
      body.position.z-=Math.sin(pitch)*.72;
      headJoint.rotation.x+=.39*tilt+.22*air;
      chest.rotation.x+=.20*tilt;
      model.shadow.material.opacity*=1-air*.66;
    }
    secondary.update(model,secondaryMotion&&!position.tumble&&!seat?.chair&&!position.preview&&!position.rideHands&&
      (!position.coast||position.coast.mode!=="swim")&&!["pool","car"].includes(position.daeguRide?.kind),
      delta,!wasVisible||delta>.15||travel>Math.max(.85,delta*15),gust);
    const reaction = position.emote, age = (clock-reaction?.at)/1000;
    emote.visible = age >= -.3 && age < 3.15 && Boolean(emojiTexture);
    const labelY = (model.hat ? 1.69 : model.tallHair ? 1.59 : 1.52)+
      (riding ? CYCLING_LIFT : seated*(SEAT_LIFT-.145*BODY)-crouch*.225*BODY)-.20*kneel-.39*(model.worshipPose?.bow??0);
    if (model.label) model.label.position.y = labelY+(model.labelLift??0);
    if (emote.visible) {
      const map = emojiTexture(reaction.emoji);
      if (emote.material.map !== map) { emote.material.map = map; emote.material.needsUpdate = true; }
      model.faceMesh.getWorldPosition(emoteAnchor);
      group.worldToLocal(emoteAnchor);
      emote.position.set(emoteAnchor.x,labelY+.49+.036*Math.sin(now*.009),emoteAnchor.z);
      emote.material.opacity = Math.min(1,(3.15-age)*4);
    }
    updateChat(model,position.chat,clock,chatTexture);
  }

  function dispose(model) {
    secondary.release(model);
    clearChat(model);
    model.group.removeFromParent();
    model.rig.dispose();
    model.shadow.material.dispose();
    model.emote.material.dispose();
    for(const {show} of model.itemPivots)show.dispose();
    model.showTray.dispose();
    if (model.label) {
      model.label.material.map.dispose();
      model.label.material.dispose();
    }
  }

  const cupContact=new T.Vector3(),palmOffset=new T.Vector3();
  function poseCupGrip(model,angle){
    const {group,chest,arms}=model;
    // Use the finished seated skeleton, including clothing build, lean and seat orientation.
    for(const [i,arm] of arms.entries()){
      cupGrip(angle,i,cupContact);
      chest.worldToLocal(group.localToWorld(cupContact));
      pitch.setFromAxisAngle(xAxis,-.55);
      palmOffset.set(0,-.044,.024).multiplyScalar(HAND).applyQuaternion(pitch);
      arm.target.copy(cupContact).sub(palmOffset);
      pole.set(SIDE[i]*.8,-.6,-.28);
      solve(arm,arm.target,pole);
      arm.end.quaternion.copy(globalLower).invert().multiply(pitch);
      arm.hand.geometry=fistGeometry[i];
      model.itemPivots[i].pivot.visible=false;
    }
  }
  function gripTool(model,index,palm){
    const arm=model.arms[index];
    arm.target.copy(palm);
    arm.target.y+=.044*HAND;arm.target.z-=.024*HAND;
    pole.set(SIDE[index]*.8,-.6,-.28);solve(arm,arm.target,pole);
    arm.end.quaternion.copy(globalLower).invert();arm.hand.geometry=fistGeometry[index];
    model.itemPivots[index].pivot.visible=false;
  }
  return {create,update,placeChat,clearChat,dispose,poseCupGrip,gripTool,setDistant};
}
