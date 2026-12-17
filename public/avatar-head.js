// Hair fits the upper dome independently of the portrait's jaw and cheeks.
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const bump = (n, width) => Math.exp(-((n / width) ** 2));

// Where the features are painted, as heights on the unit head (1 crown, -1 chin).
// The skull above the eye line is taller than a ball; the hair is built to cover it.
export const CROWN = 1.14;
export const FACE_LINES = {brow: -.03, eye: -.201, nose: -.412, mouth: -.574, cheek: -.423};

// How much wider than a ball the head is at a given height: nothing above the eye line,
// then full, chubby cheeks and a broad jaw with a nearly flat underside.
export function fullness(y) {
  if (y >= 0) return 1;
  const low = Math.min(.965, -y);
  return Math.min(1.34, Math.pow(1 - Math.pow(low, 2.48), 1 / 2.48) / Math.sqrt(1 - low * low));
}

// Extra width high on the skull, so the top of the head is a round dome and not a point.
export function crownFullness(y) {
  if (y <= 0) return 1;
  const high = Math.min(.95, y);
  return Math.min(1.34, Math.pow(1 - Math.pow(high, 2.5), 1 / 2.5) / Math.sqrt(1 - high * high));
}

// Seen from above a ball comes to its furthest point only in the middle of the face. This
// pushes the front-left and front-right out too, so the forehead and cheeks are broad.
export function frontBreadth(across, forward, y) {
  if (forward <= 0) return 1;
  return 1 + .085 * (2 * across * forward) ** 2 * (.55 + .45 * smooth((.15 - y) / .5));
}

// Cross sections from crown to chin. Each defines the cheek span, front,
// back and vertical position. The low jaw travels forward under the mouth
// while the nape recedes, so the side silhouette is not a scaled sphere.
export function sculptedHead(T,distant=false) {
  const profile=[
    [0,0,0,1.10],[.35,.30,.37,1.05],[.67,.59,.70,.89],
    [.87,.78,.93,.64],[.99,.92,1.05,.34],[1.016,.986,1.06,.07],
    [.998,1,1,-.16],[1.016,1.009,.916,-.352],[.994,.988,.801,-.48],
    [.89,.94,.673,-.61],[.752,.866,.535,-.714],[.566,.765,.367,-.797],
    [.435,.63,.155,-.858],[.215,.488,-.06,-.892],[0,.286,-.286,-.902]
  ];
  const geom=new T.BufferGeometry(),p=[],uv=[],faces=[],cols=distant?32:64;
  const curves=[0,1].map(k=>new T.CatmullRomCurve3(profile.map(row=>
    new T.Vector3(row[0],row[3],row[1+k]))));
  const rows=(profile.length-1)*(distant?1:3);
  for(let j=0;j<=rows;j++){
    const {x:width,y,z:front}=curves[0].getPoint(j/rows),back=curves[1].getPoint(j/rows).z;
    const mid=(front-back)*.5, depth=(front+back)*.5;
    for(let i=0;i<=cols;i++){
      const angle=i/cols*Math.PI*2-Math.PI*.5;
      const across=Math.sin(angle), f=Math.cos(angle),side=Math.abs(across);
      const cheeks=bump(y+.415,.218)*bump(side-.56,.26);
      const relief=.038*cheeks-.046*bump(y+.201,.16)*bump(side-.37,.235)
        +.090*bump(y+.412,.078)*bump(across,.099)+.027*bump(y+.305,.145)*bump(across,.082)
        +.026*bump(y+.569,.104)*bump(across,.23);
      const x=width*across;
      // A broad, nearly flat portrait area keeps both eyes on one plane.
      const z=mid+depth*f+(f>0?(.17*across*across*f*depth+relief*f):0);
      p.push(x,y,z);
      const unwrapped=y>0?y/1.10:y<-.714?-.714+(y+.714)*.286/.188:y;
      uv.push(i/cols,1-Math.acos(clamp(unwrapped,-1,1))/Math.PI);
      if(j){
        const k=j*(cols+1)+i;
        if(i)faces.push(k-cols-2,k-1,k,k,k-cols-1,k-cols-2);
      }
    }
  }
  geom.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);geom.computeVertexNormals();
  const normal=geom.attributes.normal;
  const n=new T.Vector3(), soft=new T.Vector3();
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*(cols+1)+i;
    n.fromBufferAttribute(normal,k);
    if(i===0||i===cols)n.add(soft.fromBufferAttribute(normal,k+(i?-cols:cols))).normalize();
    soft.fromArray(p,3*k);soft.set(soft.x,soft.y*.70,soft.z-.04).normalize();
    n.lerp(soft,.62).normalize();normal.setXYZ(k,n.x,n.y,n.z);
  }
  return geom;
}
