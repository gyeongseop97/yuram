// The everyday cuts have one continuous swept crown, fringe and nape.
// Tied and curled styles layer individual locks over the scalp.
// Vertex colours hold only light and shade; the material supplies the hair colour.
import {CROWN,crownFullness,frontBreadth,fullness} from "./avatar-head.js";

const TAU = Math.PI * 2, SIDE = [-1, 1];
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const mix = (a, b, t) => a + (b - a) * t;
const ease = (from, to, n) => smooth((n - from) / (to - from));

export const HAIR_STYLES = ["short", "crop", "parted", "curly", "bob", "long", "wavy", "ponytail", "twintails",
  "braids", "bun", "topknot", "curtain", "layered", "doublebun"];
// Styles that stand above the crown, so name labels and hats know to make room.
export const TALL_HAIR = new Set(["bun", "topknot", "ponytail"]);

// A point on a shell around the skull. turn: 0 is the face, positive toward +x, π the back.
// drop: angle down from the crown. lift: shell size, 1 being the skin.
function on(turn, drop, lift = 1.07) {
  const depth = Math.cos(turn), height = Math.cos(drop), full = fullness(height) - 1, round = crownFullness(height) - 1;
  // Below the eye line the head is fuller than a ball, and its underside flatter.
  const ring = Math.sin(drop), y = height < -.72 ? -.72 + (height + .72) * .80 : height > 0 ? height * CROWN : height;
  const broad = frontBreadth(Math.sin(turn), depth, height);
  return [Math.sin(turn) * ring * (.352 + .338 * (full + round)) * lift * broad, y * .324 * lift + .004,
    depth * ring * ((depth > 0 ? .324 - .016 * smooth((height - .05) / .55) : .348) + .314 * (full * (depth > 0 ? 1.0 : .50) + round * (depth > 0 ? .35 : .6))) * lift * broad - .004];
}

export function makeHairGeometry(T, style, distant=false) {
  const positions = [], colors = [], indices = [], uv=[];
  // Rest curves use the same scalp and tie coordinates as the visible
  // locks. Each braid/tail owns a continuous range of vertices.
  const chains=[];
  const tangent = new T.Vector3(), out = new T.Vector3(), across = new T.Vector3(), point = new T.Vector3();
  const vertex = (x, y, z, shade) => { uv.push(0,0);positions.push(x, y, z); colors.push(shade, shade, shade); return positions.length / 3 - 1; };

  // A lock of hair swept along a spine: rounded on the outside, flatter against the head,
  // swelling from the root and tapering to the tip.
  function clump(spine, width, thick, {tip = .10, root = .55, tint = 1, flat = .42, rings = 9, sides = 8, twist = 0, round = false} = {}) {
    if(distant){rings=Math.max(5,Math.ceil(rings*.5));sides=Math.max(5,Math.ceil(sides*.55));}
    const curve = new T.CatmullRomCurve3(spine.map(p => new T.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const base = positions.length / 3;
    for (let row = 0; row <= rings; row++) {
      const s = row / rings;
      curve.getPoint(s, point); curve.getTangent(s, tangent);
      out.set(point.x, point.y - clamp(point.y, -.10, .10), point.z + .01);
      out.addScaledVector(tangent, -out.dot(tangent));
      if (out.lengthSq() < 1e-8) out.set(0, 0, 1);
      out.normalize();
      across.crossVectors(tangent, out).normalize();
      const body = mix(root, 1, smooth(s / .28)) * mix(.025,1,smooth(s/.20));
      // Pointed locks taper all the way; rounded ones keep their width and close like a fingertip.
      const end = round ? mix(1, tip, smooth((s - .25) / .6)) * Math.sqrt(Math.max(.02, 1 - Math.max(0, (s - .84) / .16) ** 2))
        : 1 - (1 - tip) * smooth((s - .45) / .55) ** 1.25;
      const w = width * body * end, h = thick * (.5 + .5 * body) * end ** .7;
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * TAU + twist * s, c = Math.cos(angle), n = Math.sin(angle);
        const rise = n >= 0 ? n * h : n * h * flat;
        vertex(point.x + across.x * c * w + out.x * rise, point.y + across.y * c * w + out.y * rise,
          point.z + across.z * c * w + out.z * rise,
          tint * (.80 + .15 * Math.max(0, n) + .07 * Math.sin(Math.PI * Math.min(1, s * 1.15)) - .05 * Math.abs(c) ** 3));
        uv[uv.length-2]=side/sides;uv[uv.length-1]=s;
        if (row) {
          const a = base + (row - 1) * sides + side, b = base + (row - 1) * sides + (side + 1) % sides;
          indices.push(a, a + sides, b, b, a + sides, b + sides);
        }
      }
    }
    curve.getPoint(1, point); curve.getTangent(1, tangent);
    const reach = round ? .01 : width * tip * 1.4;
    const end = vertex(point.x + tangent.x * reach, point.y + tangent.y * reach, point.z + tangent.z * reach, tint * .78);
    for (let side = 0; side < sides; side++) indices.push(base + rings * sides + side, end, base + rings * sides + (side + 1) % sides);
  }

  // Sweep the cut as a single sheet. Start each ring with the same point
  // count, turn the fringe sideways as it falls and roll the edge underneath.
  function salon(long,wavy=false) {
    const around=distant?56:112, rows=distant?14:28, bob=style==="bob",curly=style==="curly",crop=style==="crop";
    const parted=["parted","braids","bun","wavy","curtain","layered"].includes(style);
    const profile=long
      ? [[-1.16,1.87],[-.85,1.54],[-.58,1.35],[-.22,1.15],[-.10,1.09],[.06,1.33],[.31,1.49],[.45,1.39],[.66,1.48],[.91,1.54],[1.15,1.87]]
      : [[-1.34,1.97],[-1.08,1.73],[-.82,1.54],[-.69,1.42],[-.61,1.51],[-.34,1.40],[-.14,1.27],[-.08,1.46],[.11,1.37],[.36,1.11],[.51,1.30],[.64,1.43],[.71,1.38],[.86,1.60],[1.09,1.67],[1.31,1.97]];
    const fringe=angle=>{
      const s=ease(.72,1.32,Math.abs(angle));
      if(style==="curtain")return mix(.98+.38*ease(.06,.52,Math.abs(angle))+.04*Math.cos(angle*11),1.91,s);
      if(style==="doublebun")return mix(1.40+.06*Math.sin(angle*8),1.91,s);
      if(parted)return mix(1.04+.47*ease(0,.87,Math.abs(angle+.08))+.06*Math.cos(angle*9),1.88,s);
      if(crop)return mix(.988-.08*Math.sin(angle*5+.3),1.64,s);
      if(curly)return mix(1.42+.102*Math.sin(angle*12-.4)+.042*Math.cos(angle*22),1.93,s);
      if(bob||style==="twintails")return mix(1.426+.057*Math.cos(angle*16),1.76,s);
      for(let i=1;i<profile.length;i++){
        const [a,h]=profile[i-1],[b,k]=profile[i];
        if(angle<=b)return mix(h,k,ease(a,b,angle));
      }
      return profile.at(-1)[1];
    };
    const start=positions.length/3;
    for(let i=0;i<around;i++){
      const turn=(i/around-.5)*TAU, away=Math.abs(turn), side=Math.sign(turn);
      const back=ease(1.52,2.30,away), fall=long?ease(.88,1.21,away):0;
      const cut=long?mix(fringe(turn),1.80,fall):
        mix(mix(fringe(turn),1.66,ease(1.25,1.47,away)),2.54+.052*Math.cos(13*turn),ease(1.47,2.00,away));
      for(let row=0;row<=rows+3;row++){
        const t=Math.min(1,row/rows), roll=Math.max(0,row-rows)/3;
        const wave=(wavy?.016:.007)*Math.sin(t*12+turn*5);
        const flow=parted?-.31*Math.tanh(turn*2.4):crop?-.52:curly?.14*Math.cos(7*t+turn*4):long?-.31:.42;
        const sweep=flow*Math.sin(t*Math.PI)*Math.exp(-((turn*.88)**2));
        const drop=mix(cut*t,1.66*Math.min(1,t/.57),fall);
        const strand=turn*17+Math.sin(turn*5)*.8-t*.7;
        const ridge=Math.sin(strand)*.67+Math.sin(strand*2)*.22+.28*Math.cos(turn*8+t);
        const theta=turn+sweep+Math.sin(turn)*fall*.41*ease(.6,1,t);
        const curls=.061*Math.cos(strand+t*11)+.042*Math.sin(20*t+turn*7);
        const body=curly?.103+curls:crop?-.043:wavy?.033*Math.sin(strand+t*8):0;
        const lift=1.088+(.027*ridge+body)*Math.sin(drop)+.063*Math.sin(t*Math.PI)-.13*roll**2;
        let [x,y,z]=on(theta,Math.min(drop,2.42),lift);
        if(fall>0&&t>.57){
          const u=(t-.57)/.43, length=style==="layered"?.335+.183*back+.046*ridge+.030*Math.cos(turn*7):bob?.287+.016*ridge:.493+.29*back+.024*Math.cos(turn*6)+.026*ridge;
          y-=length*u*fall;
          z-=.06*fall*ease(.25,1,u);
          const tuck=1+fall*(wave*3-(bob?.23:.13)*smooth(u)+.05*Math.sin(Math.PI*u));
          if(style==="layered")x+=.042*side*fall*ease(.65,1,u);
          x*=tuck;z*=tuck;
        }
        y-=.015*Math.sin(Math.PI*roll);
        const gloss=Math.exp(-(((y-.22-.026*Math.sin(turn*4))/.050)**2));
        vertex(x,y,z,(.92+.123*ridge+.41*gloss-.31*t**4)*(1-roll*.58));
        uv[uv.length-2]=i/around;uv[uv.length-1]=t;
        if(!row)continue;
        const m=start+i*(rows+4)+row,n=start+((i+1)%around)*(rows+4)+row;
        indices.push(m-1,m,n,n,n-1,m-1);
      }
    }
  }

  if (style === "short") {
    salon(false);
    // A loose parting sweeps into the crown with two tapered flyaways.
    clump([[.14,.34,-.12],[.075,.407,-.075],[-.041,.450,-.043],[-.146,.423,-.026]],.056,.022,{tip:.04,tint:1.04,root:.15,sides:12});
    clump([[.094,.361,-.12],[.10,.407,-.055],[.145,.437,-.031],[.209,.419,-.06]],.034,.016,{tip:.08,tint:.98,root:.25});
    for(const side of SIDE){
      clump([on(side*1.72,.94,1.04),on(side*1.64,1.26,1.18),on(side*1.67,1.54,1.16),on(side*1.85,1.78,1.21)],
        .074,.025,{tip:.055,tint:.95,root:.1,sides:12});
    }
  } else {
    salon(["bob","long","wavy","layered"].includes(style),style==="wavy"||style==="layered");
    // Grow secondary locks out of the scalp. Each tie follows a continuous
    // centreline with a widening fall, a curved taper and a swept tip.
    if(style==="curtain"){
      for(const s of SIDE)for(let i=0;i<4;i++){
        const offset=i*.11;
        clump([on(s*.09,.36,1.13),on(s*(.11+offset),.68,1.22),on(s*(.29+offset),.99,1.27),
          on(s*(.52+offset),1.22+.032*i,1.25),on(s*(.78+offset),1.33+.09*i,1.16)],
          .068,.033,{root:.20,tip:.045,rings:13,sides:10,tint:1.12-.053*i});
      }
    }else if(style==="layered"){
      for(const s of SIDE)for(let i=0;i<3;i++){
        const a=.54+i*.29;
        clump([on(s*a,.57,1.08),on(s*a,1.10,1.23),on(s*(a+.32),1.44,1.21),
          [s*(.359+.021*i),-.131-.044*i,.208-.116*i],
          [s*(.31+.044*i),-.271-.058*i,.204-.094*i],
          [s*(.355+.053*i),-.299-.062*i,.246-.112*i]],.065,.035,
          {root:.32,tip:.039,rings:17,sides:10,tint:.96+.061*i});
      }
    }else if(style==="doublebun"){
      // Low braided chignons over the nape, leaving the crown clear for hats.
      for(const s of SIDE){
        for(let i=0;i<3;i++){
          const path=[];
          for(let j=0;j<=30;j++){
            const t=j/30,a=TAU*t*1.52+i*TAU/3,r=.102*Math.sin(t*Math.PI)**.7;
            path.push([s*(.239+.195*t),-.106-.115*t+r*Math.cos(a),-.23+r*Math.sin(a)]);
          }
          clump(path,.068,.051,{root:.55,rings:31,sides:9,tip:.12,flat:.9,tint:.89+i*.096});
        }
        clump([on(s*.87,.84),on(s*1.04,1.34,1.16),[s*.335,-.052,.187],
          [s*.299,-.179,.165],[s*.32,-.236,.179]],.046,.021,{tip:.05,rings:15});
      }
    }else if(style==="ponytail"||style==="twintails"){
      const twin=style==="twintails";
      for(const side of twin?SIDE:[1]){
        const [x,y,z]=on(twin?side*1.98:Math.PI,twin?.99:.82,1.06);
        const first=positions.length/3;
        for(let j=-1;j<=1;j++){
          const dx=(twin?side*.14:0)+j*.037, dz=twin?-.054:-.18;
          clump([[x,y,z],[x+dx*.75,y+.046,z+dz*.73],
            [x+dx*1.14,y-.081,z+dz*1.31],[x+dx,y-.32,z+dz],
            [x+dx*.83,y-.55+j*.048,z+dz*.84],[x+dx*1.15,y-.68+j*.045,z+dz*.48]],
            twin?.060:.085,.054,{root:.24,rings:20,sides:10,tip:.08,round:true,tint:1+.08*j});
        }
        if(!distant){
          const dx=twin?side*.14:0,dz=twin?-.054:-.18;
          chains.push({first,end:positions.length/3,points:[
            [x+dx*1.1,y-.05,z+dz*1.27],[x+dx,y-.26,z+dz*1.11],
            [x+dx*.9,y-.47,z+dz*.9],[x+dx*1.15,y-.68,z+dz*.48]
          ]});
        }
      }
    }else if(style==="braids"){
      for(const side of SIDE){
        const [x,y,z]=on(side*1.54,1.58,1);
        const first=positions.length/3;
        for(let strand=0;strand<3;strand++){
          const line=[];
          for(let j=0;j<=32;j++){
            const t=j/32,theta=t*TAU*2.65+strand*TAU/3;
            const r=.032*Math.sin(Math.PI*t)**.45;
            line.push([x-side*.049*t+Math.sin(theta)*r,y-.681*t,z+.171*t+.56*r*Math.sin(2*theta)]);
          }
          clump(line,.032,.028,{root:.81,tip:.37,rings:36,sides:8,flat:.89,tint:.89+strand*.088});
        }
        if(!distant)chains.push({first,end:positions.length/3,
          points:[0,1/3,2/3,1].map(t=>[x-side*.049*t,y-.681*t,z+.171*t])});
      }
    }else if(style==="bun"||style==="topknot"){
      const double=style==="bun";
      for(const side of double?SIDE:[1]){
        const [x,y,z]=on(double?side*1.41:Math.PI,double?.63:.34,1.17);
        for(let strand=0;strand<3;strand++){
          const line=[];
          for(let j=0;j<=24;j++){
            const t=j/24,angle=TAU*t*1.41+strand*TAU/3,r=.111*Math.sin(Math.PI*t)**.60;
            line.push([x+r*Math.cos(angle),y-.078+.176*t,z+r*Math.sin(angle)]);
          }
          clump(line,.060,.044,{rings:25,sides:10,root:.37,tip:.22,flat:.90,tint:.88+strand*.093});
        }
      }
    }
  }

  // A soft band of light around the crown.
  for (let i = 0; i < positions.length; i += 3) {
    const height = positions[i + 1] / .37, turn = Math.atan2(positions[i], positions[i + 2]);
    const band = Math.exp(-(((height - .60) / .15) ** 2)) * (.55 + .45 * Math.cos(turn - .5));
    colors[i] += .17 * band; colors[i + 1] += .17 * band; colors[i + 2] += .17 * band;
  }
  const geometry = new T.BufferGeometry();
  if(!distant&&["long","layered","wavy","bob"].includes(style)){
    // The loose cut is a single sheet. Three overlapping chains bend its
    // sides and back without parting the surface or moving the fringe.
    const bob=style==="bob",layered=style==="layered";
    for(const side of [-1,0,1]){
      const tip=bob?-.32:layered?(side?-.385:-.55):(side?-.567:-.807);
      const root=bob?-.14:-.19;
      chains.push({points:(bob?[0,1]:[0,.5,1]).map(t=>[
        side*(.332-.035*t),mix(root,tip,t),side?-.141-.022*t:-.376-.017*t
      ])});
    }
  }
  if(chains.length)geometry.userData.hairChains=chains;
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
