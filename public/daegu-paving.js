import {roadProfile,roads as network} from "./daegu-layout.js";
const directions=new WeakMap();
// Follow the same surveyed one-way links as vehicle navigation.
for(const [i,r] of network.entries())if(r.name?.startsWith("동성로")&&r.kind==="alley"&&roadProfile(i)?.oneway)
  directions.set(r,roadProfile(i).oneway);
// Street-specific finishes, in metres. Join the two parallel footways at
// mitred corners, including where a street crosses the edge of a ground tile.
export function downtown(tile){
  return Math.abs(tile.x)<=504&&tile.z>=-792&&tile.z<=360;
}
function offsetAt(points,i,d){
  const p=points[i];
  function normal(a,b){
    const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)||1;
    return {x:z/len,z:-x/len};
  }
  const a=i?normal(points[i-1],p):normal(p,points[1]);
  const b=i<points.length-1?normal(p,points[i+1]):a;
  const r=d/Math.max(.67,1+a.x*b.x+a.z*b.z);
  return {x:p.x+(a.x+b.x)*r,z:p.z+(a.z+b.z)*r};
}
export function paintDistrict(g,tile,u,v,scale){
  if(!downtown(tile))return;
  const roads=new Set(tile.roads.map(l=>l.road));
  g.save();
  g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
  g.lineJoin="round";
  function ribbon(pts,w,color,d=0,dash=[]){
    g.beginPath();
    for(let i=0;i<pts.length;i++){
      const p=d?offsetAt(pts,i,d):pts[i];
      if(i)g.lineTo(p.x,p.z);else g.moveTo(p.x,p.z);
    }
    g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash);g.stroke();
  }
  const alley="#a48077",road="#a09ea0",curb="#77757a",brick="#a37264";
  const blocks=[...roads].filter(r=>r.name==="동성로"&&r.kind!=="trail");
  for(const r of roads){
    if(r.kind!=="alley"||r.name==="동성로"||!r.points.some(p=>Math.abs(p.x)<235&&p.z<227&&p.z> -680))continue;
    ribbon(r.points,r.width+2.2,alley);
    ribbon(r.points,r.width-.15,"#a2938c");
    for(const s of [-1,1])ribbon(r.points,.17,"#78716d",s*(r.width*.5-.3));
  }
  for(const r of blocks){
    const pts=r.points,walk=r.kind==="walk",wide=walk||r.width>=7;
    // OSM 32895730 is an asphalt pedestrian link. 32895616 and
    // 886369026 are the paved 8 m shared street towards Daegu station.
    if(pts[0].x===10.2&&pts.at(-1).z===-172.4){
      ribbon(pts,r.width+.56,"#b8afa2");ribbon(pts,r.width,"#646669");continue;
    }
    if(!walk&&r.width===8){
      ribbon(pts,10.6,"#b8afa2");ribbon(pts,8,"#747373");ribbon(pts,7.48,"#98938c");
      for(const side of [-1,1])ribbon(pts,.12,"#d5c6b6",side*3.28);
      continue;
    }
    ribbon(pts,wide?13:6.4,walk?brick:"#ad8877");
    if(!wide)continue;
    for(const s of [-1,1]){
      ribbon(pts,.18,"#906d60",s*3.35);
      ribbon(pts,.11,"#c69881",s*3.53);
    }
    if(walk&&pts[0].z>100){
      // The market takes the inner strip. Keep continuous stone walks
      // on both sides and a drainage channel along the shop edge.
      for(const s of [-1,1]){
        ribbon(pts,2.48,"#bcb1a1",s*4.88);
        ribbon(pts,.23,"#69615b",s*3.76);
        if(scale>3)ribbon(pts,.19,"#998f82",s*3.76,[.12,.1]);
        ribbon(pts,.32,"#d4ac58",s*4.37);
        ribbon(pts,.08,"#b58d49",s*4.37);
      }
      const side=-1;
      ribbon(pts,.91,"#8e7367",side*1.85);
      ribbon(pts,.718,"#b99b87",side*1.85);
      ribbon(pts,.102,"#94776a",side*1.85);
    }
  }
  for(const r of roads){
    const pts=r.points,p=pts[0];
    if(r.name==="동성로5길"&&p.z<130){
      ribbon(pts,10.5,alley);
      if(p.x< -50){
        ribbon(pts,6.2,"#b88272");
        for(const s of [-1,1])ribbon(pts,.16,"#8e6b66",s*2.85);
      }else{
        ribbon(pts,4.44,"#808289");
        ribbon(pts,4.05,"#b1a7a2");
        ribbon(pts,1.83,"#626367",.52);
        for(const s of [-1,1])ribbon(pts,.134,"#e1af46",s*1.89,[2,1]);
        for(const s of [-1,1])ribbon(pts,.33,"#dfb057",s*3.55);
      }
    }
    if(r.name!=="동성로6길"||p.x<0||p.x>2||pts[1].x<0)continue;
    ribbon(pts,9.8,"#b5a99c");ribbon(pts,5.05,curb);ribbon(pts,4.64,road);
    for(const s of [-1,1])ribbon(pts,.105,"#daaf53",s*2.26);
  }
  // The central 6-gil lane has a square stone carriageway, running bond
  // drainage channels, broken yellow paint and a tactile line on each side.
  for(const r of roads){
    const pts=r.points,p=pts[0];
    if(r.name!=="동성로6길"||p.x>=0||p.z<100)continue;
    g.lineCap="butt";
    ribbon(pts,10.25,"#b8afa2");
    ribbon(pts,7.25,"#a59d98");
    ribbon(pts,6.31,"#afb0b1");
    ribbon(pts,5.25,"#878c91");
    ribbon(pts,4.99,"#706f72");
    ribbon(pts,3.69,"#a3a4a9");
    for(const s of [-1,1]){
      ribbon(pts,.27,"#e8b045",s*3.52);
      if(scale<3)ribbon(pts,.13,"#ffbf47",s*1.822,[1.48,1.32]);
      ribbon(pts,.07,"#dad3ba",s*2.633);
    }
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
      const len=Math.hypot(dx,dz),yaw=Math.atan2(dx,-dz);
      g.save();g.translate(a.x,a.z);g.rotate(yaw);
      for(let t=4;t<len-3;t+=8.9){
        if(a.z+dz*t/len< -5)continue;
        for(const s of [-1,1]){
          ribbon([{x:s*1.73,z:-t+.64},{x:0,z:-t}],.51,s<0?"#b57c68":"#77777a");
        }
      }
      if(i===pts.length-1){
        g.translate(0,-len+7.98);
        g.fillStyle="#994d47";g.fillRect(-2.5,-2.25,5,4.5);
        g.fillStyle="#faf1db";
        for(let j=-3;j<=3;j++)g.fillRect(j*.685-.172,-1.43,.344,2.86);
        for(const s of [-1,1]){
          g.beginPath();g.moveTo(.83*s,2.4);g.lineTo(1.86*s,2.4);
          g.lineTo(1.35*s,3.55);g.fill();
        }
      }
      g.restore();
    }
  }
  for(const r of roads){
    const pts=r.points,p=pts[0];
    if(r.name==="동성로12길"&&p.x===18.9){
      ribbon(pts,r.width+.4,"#aca9a3");ribbon(pts,r.width,"#65676a");
    }
    if(r.name==="동성로"&&r.kind==="trail"&&p.x===-102)ribbon(pts,r.width,"#b9aa98");
    if(r.name==="동성로6길"&&p.x===1&&pts[1].x<0)ribbon(pts,r.width,"#bdaea1");
    const dir=directions.get(r);
    if(!dir||scale<2)continue;
    // Flush directional arrows, away from junctions and zebra landings.
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],dx=pts[i].x-a.x,dz=pts[i].z-a.z,len=Math.hypot(dx,dz);
      if(len<18)continue;
      const n=Math.ceil(len/53);
      for(let j=0;j<n;j++){
        const t=(j+.5)/n;
        g.save();g.translate(a.x+dx*t,a.z+dz*t);g.rotate(Math.atan2(dx*dir,-dz*dir));
        g.fillStyle="#eee9d9";g.beginPath();g.moveTo(0,-1.46);
        g.lineTo(.68,-.32);g.lineTo(.17,-.53);g.lineTo(.17,1.42);
        g.lineTo(-.17,1.42);g.lineTo(-.17,-.53);g.lineTo(-.68,-.32);g.fill();g.restore();
      }
    }
  }
  // Ground contact is baked only once. It follows every building recess
  // and does not introduce additional transparent planes or shadow lights.
  if(scale>=3)for(const {b,c,s} of tile.walls){
    const ring=b.points??[[-1,-1],[1,-1],[1,1],[-1,1]].map(([m,n])=>
      ({x:b.x+(m*b.w*c+n*b.d*s)/2,z:b.z+(n*b.d*c-m*b.w*s)/2}));
    g.beginPath();
    for(let i=0;i<ring.length;i++){
      const q=ring[i];if(i)g.lineTo(q.x,q.z);else g.moveTo(q.x,q.z);
    }
    g.closePath();g.setLineDash([]);
    for(const [w,a] of [[3.64,.055],[1.94,.083],[.88,.132],[.34,.22]]){
      g.strokeStyle="rgba(32,24,24,"+a+")";g.lineWidth=w;g.stroke();
    }
  }
  g.restore();
}

// Resolve individual joints at street level without increasing terrain atlas
// resolution. Fade below a pixel footprint to avoid shimmer while travelling.
export function pavingJoints(shader){
  shader.vertexShader="varying vec2 dsPosition;\n"+shader.vertexShader.replace(
    "#include <begin_vertex>","#include <begin_vertex>\n dsPosition=position.xz;");
  shader.fragmentShader="varying vec2 dsPosition;\n"+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
    vec2 pStreet=dsPosition;
    float widthStreet=max(fwidth(pStreet.x),fwidth(pStreet.y));
    float finePaving=1.-smoothstep(.043,.21,widthStreet);
    bool terra=diffuseColor.r>1.41*diffuseColor.g;
    // Cool dark asphalt shares neither sidewalk joints nor tile bevels.
    bool grayStone=abs(diffuseColor.g-diffuseColor.r)<.075&&diffuseColor.r>.195;
    float laneCoord=pStreet.x+min(pStreet.y,61.2)*.105464+max(0.,pStreet.y-61.2)*.083+.846;
    bool lane=pStreet.y> -18.&&pStreet.y<110.&&abs(laneCoord)<5.24;
    if(lane&&pStreet.y> -16.6&&pStreet.y<109.8){
      float lateral=abs(laneCoord);
      float tactile=1.-smoothstep(.112,.139+widthStreet,abs(lateral-3.52));
      float ribs=smoothstep(.68,1.,cos(laneCoord*83.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.775,.438,.066)*(1.+(ribs-.5)*.15*finePaving),tactile);
      float dash=1.-smoothstep(.047,.079+widthStreet,abs(lateral-1.823));
      float paint=1.-smoothstep(.69,.735+widthStreet,abs(mod(pStreet.y+.8,2.8)-1.4));
      if(pStreet.y> -5.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.929,.564,.069),dash*paint);
    }
    vec2 axis=lane?vec2(.9945,.105):pStreet.y< -64.?vec2(.999,.045):
      pStreet.y>85.&&abs(pStreet.y-113.-.26*pStreet.x)<6.?vec2(.966,.258):vec2(.866,.5);
    vec2 localStreet=vec2(dot(pStreet,axis),dot(pStreet,vec2(-axis.y,axis.x)));
    vec2 paver=localStreet/(terra?vec2(.236,.114):lane?vec2(.182):vec2(.335,.248));
    if(terra)paver.x+=mod(floor(paver.y),2.)*.5;
    vec2 block=floor(paver),f=fract(paver);
    vec3 noiseCell=fract(block.xyx*vec3(.1031,.103,.0973));
    noiseCell+=dot(noiseCell,noiseCell.yzx+33.33);
    float tintPaver=fract((noiseCell.x+noiseCell.y)*noiseCell.z);
    vec2 edge=min(f,1.-f);
    float joint=min(edge.x,edge.y);
    float aa=clamp(widthStreet*3.4,.009,.25);
    float mortar=1.-smoothstep(.008,.021+aa,joint);
    float bevel=1.-smoothstep(.01,.042+aa,min(f.x,f.y));
    float valuePaver=(tintPaver-.5)*(terra?.232:.165)-mortar*.31+bevel*.115;
    // 차도와 그 위의 도료(알파로 표시해 둔 자리)에는 보도블록 줄눈을 긋지 않는다. 차선은 칠한 선이지 블록이 아니다.
    if(diffuseColor.a>.9&&(terra||grayStone||lane||diffuseColor.r>.23&&diffuseColor.b>.136))diffuseColor.rgb*=1.+finePaving*valuePaver;
  `);
}
