import * as T from "three";
import {atWeir,tower,island,trees,spillway,plazas,islandRise,weirY} from "./daegu-weir.js";

// Nakdong fixed crest, projected OSM way 610069872 © OpenStreetMap
// contributors (ODbL). Piers 610069883, 610069879 and 610069885 lie
// oblique to the *curved* road. Do not mirror them across the centreline.
// K-water Gangjeong-Goryeong / https://www.korea.kr/news/policyNewsView.do?newsId=148720722
// Two 45 m rising-sector gates and the twelve strings of Tanju-dae.
const crest=[[-12168.97,3187.85],[-12207.26,3232.56],[-12221.69,3248.56],[-12248.8,3278.65],[-12289.01,3315.07],[-12307.42,3331],[-12327.16,3347.16],[-12350.17,3364.05],[-12367.74,3376],[-12388.32,3389.03],[-12412.18,3403.39],[-12430.71,3413.03],[-12456.15,3425.82],[-12474.92,3434.02],[-12506.9,3447.29],[-12535.12,3457.67],[-12568.3,3468.04],[-12577.14,3470.57],[-12578.42,3470.93],[-12597.97,3476.24],[-12632.37,3483.97],[-12653.57,3487.95],[-12685.78,3492.65],[-12707.94,3494.83],[-12718.97,3496.03]];
const concrete=0xbcb9ad,shadow=0x7a8280,stone=0xd1cfc5,cap=0xe7e6dc,steel=0x6a787c,rail=0x475c5b,
  silver=0xa9b8b8,bronze=0x825941,wood=0xae8059,dark=0x2b4149,glass=0x476b76,blue=0x399ddb;
const pi=Math.PI,world=([x,z],h)=>[x,weirY+h,z];
function offset(a,x,z){return [a[0]+x,a[1]+z];}
function radial(p,r,a){return offset(p,Math.cos(a)*r,Math.sin(a)*r);}

// Bake nonmoving shapes together. All dimensions are metres relative to
// the deck, also used by the character / vehicle height sampler.
function batch(){
  const pos=[],rgb=[],idx=[],color=new T.Color(),palette=new Map();
  function quad(a,b,c,d,tint){
    const n=pos.length/3;
    pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2]);
    if(!palette.has(tint)){
      color.setHex(tint);
      palette.set(tint,[Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255)]);
    }
    const rgb8=palette.get(tint);
    for(let i=0;i<4;i++)rgb.push(rgb8[0],rgb8[1],rgb8[2]);
    idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  function strip(a,b,c,d,y,h,tint){
    quad(world(a,y),world(b,y),world(c,h),world(d,h),tint);
  }
  function wall(a,b,y,h,tint){strip(a,b,b,a,y,h,tint);}
  function disc(p,y,r,h,tint,r2=r,n=12,close=true){
    let a=radial(p,r,0),b=radial(p,r2,0);
    for(let i=1;i<=n;i++){
      const angle=i*2*pi/n,c=radial(p,r,angle),d=radial(p,r2,angle);
      strip(a,c,d,b,y,y+h,tint);
      if(close&&r2>0)strip(b,d,p,p,y+h,y+h,tint);
      a=c;b=d;
    }
  }
  function band(a,b,y,w,h,tint,end=y,side=tint){
    const dx=b[0]-a[0],dz=b[1]-a[1],k=w*.5/(Math.hypot(dx,dz)||1);
    const l=offset(a,dz*k,-dx*k),r=offset(a,-dz*k,dx*k),s=offset(b,dz*k,-dx*k),t=offset(b,-dz*k,dx*k);
    strip(l,r,t,s,y+h,end+h,tint);
    if(h===0)return;
    quad(world(l,y),world(s,end),world(s,end+h),world(l,y+h),side);
    quad(world(r,y),world(t,end),world(t,end+h),world(r,y+h),side);
    wall(l,r,y,y+h,side);wall(s,t,end,end+h,side);
  }
  function fence(a,b,y,h=y,post=true){
    const dx=b[0]-a[0],dz=b[1]-a[1],size=Math.hypot(dx,dz),k=.047/(size||1);
    for(const [v,s] of [[.32,.044],[.62,.042],[1.04,.095]])
      quad(world(a,y+v),world(b,h+v),world(b,h+v+s),world(a,y+v+s),v===1.04?rail:steel);
    strip(offset(a,k*dz,-k*dx),offset(a,-k*dz,k*dx),offset(b,-k*dz,k*dx),offset(b,k*dz,-k*dx),y+1.135,h+1.135,silver);
    if(post){
      wall(offset(a,-.054,0),offset(a,.054,0),y,y+1.095,rail);
      wall(offset(a,0,-.054),offset(a,0,.054),y,y+1.095,rail);
    }
  }
  function mesh(name,material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new T.Uint8BufferAttribute(rgb,3,true));
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,material);
    m.name=name;m.matrixAutoUpdate=false;m.receiveShadow=true;
    return m;
  }
  return {quad,strip,wall,band,disc,fence,mesh};
}
function cross(deck,d,x=0){
  const r=deck.runs.find(r=>d<=r.start+r.len)??deck.runs.at(-1);
  return [r.a.x+(d-r.start)*r.dx-x*r.dz,r.a.z+(d-r.start)*r.dz+x*r.dx];
}
function road(b,lights,deck){
  const {half,total,runs}=deck;
  // Shared sections are perpendicular to the tangent bisector at bends.
  const first=runs[0],sections=[{d:0,at:s=>[first.a.x-first.dz*s,first.a.z+first.dx*s]}];
  for(let i=0;i<runs.length;i++){
    const r=runs[i],next=runs[i+1]??r,n=Math.ceil(r.len/2.95);
    for(let j=1;j<=n;j++){
      const t=r.len*j/n,s=j===n?next:r,den=1+r.dx*s.dx+r.dz*s.dz;
      const nx=-(r.dz+s.dz)/den,nz=(r.dx+s.dx)/den,px=r.a.x+t*r.dx,pz=r.a.z+t*r.dz;
      sections.push({d:r.start+t,at:x=>[px+x*nx,pz+x*nz]});
    }
  }
  for(let i=1;i<sections.length;i++){
    const {at:a,d:start}=sections[i-1],{at:c,d:end}=sections[i],d=(start+end)*.5;
    const lane=(from,to,y,tint)=>b.strip(a(from),a(to),c(to),c(from),y,y,tint);
    lane(-half,half,0,0x797d7c);
    lane(-half+.04,half-.04,-.54,shadow);
    lane(-.06,.06,.017,0xf1ba42);
    for(const side of [-1,1]){
      const outside=side*half,g=side*(half-.16);
      const plaza=side===1?tower:island;
      const opening=Math.abs(d-plaza.at)<plaza.neck+.7;
      b.wall(a(outside),c(outside),-.55,.04,stone);
      b.wall(a(side*4.55),c(side*4.55),-1.74,-.53,0x536a73);
      lane(side*4.35,side*4.73,-1.75,silver);
      lane(side*3.42,side*3.54,.02,cap);
      lane(side*3.93,g,.032,i%4===1?0xd6c4a6:0xd3c1a2);
      lane(side*3.8,side*3.93,.038,stone);
      if(!opening){
        lane(g,outside,.1,concrete);
        b.fence(a(g),c(g),.091);
        if(i%2===1)lights.wall(a(g),c(g),.12,.177,blue);
      }
    }
  }
  for(let d=19;d<total-7;d+=34){
    if(d>130&&d<297||Math.abs(d-345)<32)continue;
    const p=cross(deck,d);
    b.disc(p,-10,1.66,7.26,shadow,1.5,10,false);
    b.disc(p,-2.74,1.52,1.05,concrete,2.86,10,false);
    b.band(cross(deck,d,-5.12),cross(deck,d,5.12),-1.8,3.4,1.23,stone,-1.8,concrete);
  }
  for(const end of [0,total]){
    const f=end===0?1:-1;
    for(let i=-4;i<=4;i++)b.strip(cross(deck,end+f*2,i*.82-.215),cross(deck,end+f*2,i*.82+.215),
      cross(deck,end+f*5,i*.82+.215),cross(deck,end+f*5,i*.82-.215),.027,.027,cap);
    for(const side of [-1,1]){
      const p=cross(deck,end+f*6,side*3.71);
      b.disc(p,0,.1,1.12,silver,.1,8);
      b.disc(p,.84,.106,.1,0xf08b35,.106,8,false);
    }
  }
}

function lookout(b,lights,deck,p){
  const high=p===tower,{r,y,neck}=p;
  const at=(u,v)=>atWeir(p,u,v),centre=at(0,0);
  const edge=(a,radius=r)=>at(radius*Math.cos(a),radius*Math.sin(a));

  const pathY=v=>high?0:islandRise(v);
  // Both plazas have a straight chord and an open neck at the carriageway.
  // Board seams on the upper deck and square pavers on the lower apron.
  for(let i=0;i<64;i++){
    const a=pi*i/64,h=pi*(i+1)/64,s=edge(a),t=edge(h);
    if(high){
      b.strip(s,t,centre,centre,y,y,i%2===0?0xb7845f:0xb37d59);
      b.strip(edge(a,r-3.8),edge(h,r-3.8),edge(h,r-4.1),edge(a,r-4.1),y+.012,y+.012,bronze);
    }
    b.wall(s,t,y-1.21,y,high?steel:concrete);
    b.wall(s,t,y-.4,y,stone);
    lights.wall(s,t,y-.365,y-.24,high?0x4fceec:0xffc66e);
    if(high||i<57||i>60)b.fence(s,t,y);
    if(!high&&i%4===0){
      const right=edge(a+.08,r+.79),left=edge(a,r+.79);
      b.wall(s,left,y-6,y-.17,concrete);b.wall(left,right,y-6,y-.17,concrete);
      b.wall(right,edge(a+.08),y-6,y-.17,concrete);b.strip(s,left,right,edge(a+.08),y-.17,y-.17,stone);
    }
  }
  for(const s of [-1,1]){
    const n=Math.ceil((r-neck)/2.1);
    for(let i=0;i<n;i++){
      const a=at(s*(neck+i*(r-neck)/n),0),c=at(s*(neck+(i+1)*(r-neck)/n),0);
      b.wall(a,c,y-1.21,y,concrete);b.fence(a,c,y);
    }
    const ramp=high?10:5.7;
    const from=cross(deck,p.at+s*neck,p.side*(deck.half-.2)),to=at(s*neck,-ramp);
    if(!high)b.fence(from,to,0);
    for(let i=0;i<4;i++){
      const v0=-ramp*i/4,v1=-ramp*(i+1)/4;
      const a=at(s*neck,v0),c=at(s*neck,v1);
      b.fence(a,c,pathY(v0),pathY(v1));
      b.quad(world(a,pathY(v0)),world(c,pathY(v1)),world(c,pathY(v1)-1.21),world(a,pathY(v0)-1.21),concrete);
    }
  }
  const m=high?10:5.7,n=high?32:16;
  b.strip(cross(deck,p.at-neck,p.side*(deck.half-.34)),cross(deck,p.at+neck,p.side*(deck.half-.34)),
    at(neck,-m),at(-neck,-m),.04,.04,stone);
  for(let i=0;i<n;i++){
    const v=-m*i/n,w=-m*(i+1)/n;
    b.strip(at(-neck,v),at(neck,v),at(neck,w),at(-neck,w),pathY(v)+.017,pathY(w)+.017,
      high?(i%2?wood:0xb58360):(i%2?0xc0bbae:0xd2cbbd));
  }
  // Curved plaza shells grow from the two opposite sides of the fixed weir.
  if(!high)b.disc(at(0,7),-10,19,7.2,shadow,19,28,false);
  b.disc(centre,-10,3.4,10+y,shadow,4.6,14,false);
  if(high){
    const foot=at(0,3.1);
    b.disc(foot,0,2.41,.46,stone,2.41,24);
    b.disc(foot,.46,2.1,6.2,cap,1.46,22,false);
    b.disc(foot,6.66,1.46,21.1,cap,1.42,22,false);
    b.disc(foot,27.76,1.42,4.72,stone,1.82,22,false);
    b.disc(foot,32.48,1.82,.52,cap,1.91,22);
    for(const h of [1,27.6,29.05,30.47,31.76])lights.disc(foot,h,1.57+(h>30?.26:0),.08,0x9bdeff,undefined,20,false);
    for(let i=0;i<12;i++){
      const a=(i+.5)*pi/12,c=edge(a,r-.85),v=edge(a,r-1.19);
      b.disc(c,0,.38,.55,steel,.31,8);
      b.disc(c,.55,.25,.52,cap,.19,8);
      const start=at(1.6*Math.cos(a),3.1+1.6*Math.sin(a));
      const tint=0xd6dbda;
      b.band(start,v,30.85,.145,.13,tint,.56);
      lights.band(start,v,31,.054,0,0xa6e3ff,.71);
    }
    for(let i=1;i<8;i++){
      const a=i*pi/8,p=edge(a,r-5.65),q=edge(a+.115,r-5.65);
      b.band(p,q,0,.55,.38,concrete);b.band(p,q,.38,.71,.092,0x84573b);
    }
  }else{
    const step=r/16;
    for(let i=-16;i<16;i++){
      const x=step*i,k=x+step,limit=t=>Math.sqrt(Math.max(0,r*r-t*t));
      for(let j=0;j<16;j++){
        const z=j*step;
        if(z>=Math.max(limit(x),limit(k)))break;
        b.strip(at(x,Math.min(z,limit(x))),at(k,Math.min(z,limit(k))),at(k,Math.min(z+step,limit(k))),at(x,Math.min(z+step,limit(x))),
          y,y,(i+j)%2===0?0x6c777b:0x768185);
      }
    }
    for(const [i,j] of trees){
      const p=at(i,j);
      b.disc(p,y,1.43,.54,stone,1.51,10);
      b.disc(p,y+.54,1.33,.18,0x7d9c4f,1.23,9);
      b.disc(p,y+.6,.125,2.73,0x6d5037,.09,6);
      b.disc(p,y+2.24,.67,.79,0x417947,1.63,7,false);
      b.disc(p,y+3.03,1.63,1.19,0x5c934d,1.33,7,false);
      b.disc(p,y+4.22,1.33,.74,0x80ac58,.53,7);
    }
    // Timber spur (way 610069869) between Naknak island and the end pier.
    const {len,half}=spillway;
    for(let i=0;i<18;i++){
      const a=i*(len+2)/18-2,c=(i+1)*(len+2)/18-2;
      const pt=(d,s)=>atWeir(spillway,d,s*half);
      b.strip(pt(a,1),pt(a,-1),pt(c,-1),pt(c,1),y+.035,y+.035,i%2?wood:0xaa734f);
      for(const s of [-1,1]){
        b.fence(pt(a,s),pt(c,s),y);
        b.wall(pt(a,s),pt(c,s),y-.6,y,bronze);
      }
      if(i%4===2)b.disc(atWeir(spillway,c,0),-9,.46,6.65,shadow,.52,8);
    }
    b.fence(atWeir(spillway,len,half),atWeir(spillway,len,-half),y);
  }
}

const gateFrame={x:-12082.6,z:3107.4,dx:-.6266,dz:.7793,side:-1};
function gates(b,lights,foam){
  const at=(u,v)=>atWeir(gateFrame,u,v);
  // Only the edge of the spillway is above the pool. The arc continues
  // towards Goryeong independently of the road which crosses it again.
  for(let i=1;i<crest.length;i++){
    const a=crest[i-1],c=crest[i];
    b.band(a,c,-8,12.2,1.36,concrete,-8,shadow);
    b.band(a,c,-6.64,5.2,.16,stone);
    if(i>6)for(let j=0;j<4;j++){
      const offset=(j+1)*1.25;
      const t=(c[0]-a[0])/Math.hypot(a[0]-c[0],a[1]-c[1]),k=(c[1]-a[1])/Math.hypot(a[0]-c[0],a[1]-c[1]);
      b.band([a[0]+k*offset,a[1]-t*offset],[c[0]+k*offset,c[1]-t*offset],-6.53-j*.12,1.35,.15,0xacc4c3);
    }
  }
  for(const u of [0,55,110]){
    // Elliptical nose, low circular lookout, louvred control house and
    // curved fascias. The gate piers are below and beside the road.
    b.band(at(u,-53),at(u,0),-9,10,6.94,stone,-9,concrete);
    for(const v of [-53,0]){
      b.disc(at(u,v),-9,5,6.94,concrete,5,18);
      b.disc(at(u,v),-2.23,5.16,.19,stone,5.16,18);
    }
    for(const side of [-1,1]){
      const t=u+side*4.87;
      b.band(at(t,-51),at(t,0),-2.24,.39,.32,stone);
      for(let v=-13;v<0;v+=2.6)b.fence(at(t,v),at(t,v+2.6),-1.94);
      b.band(at(t,-14),at(t,-5),-1.92,.45,2.91,cap);
      b.band(at(u+side*4.57,-14),at(u+side*4.57,-5),.91,.85,1,stone);
    }
    for(let i=0;i<14;i++){
      const p=j=>at(u+4.86*Math.cos(pi*j/14),4.86*Math.sin(pi*j/14));
      b.fence(p(i),p(i+1),-2);
    }
    b.disc(at(u,-4),-2.05,3.8,1.26,shadow,3.86,22);
    b.disc(at(u,-4),-.79,3.86,.29,stone,4.28,22);
    b.disc(at(u,-4),-.5,3.53,2.75,glass,3.53,22);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      b.disc(at(u+3.64*Math.cos(a),-4+3.64*Math.sin(a)),-.51,.125,2.84,stone,.125,5,false);
    }
    b.disc(at(u,-4),2.23,4.64,.4,steel,4.85,24);
    lights.disc(at(u,-4),2.57,4.86,.12,0xffcf87,4.86,24,false);
    b.disc(at(u,-4),2.68,4.85,.88,0x70878d,3.21,24);
    b.disc(at(u,-4),3.56,3.21,.22,silver,2.89,24);
    b.disc(at(u,-4),3.78,.68,.26,steel,.56,10);
  }
  // The two gate bodies sit between three piers. A curved face rolls
  // into a turbulent sheet of water with feathered, drifting edges.
  for(const u of [5,60]){
    for(let i=0;i<8;i++){
      const a=i/8,c=(i+1)/8,f=t=>-22+t*6.2,y=t=>-3.67-3.35*t*t;
      b.strip(at(u,f(a)),at(u+45,f(a)),at(u+45,f(c)),at(u,f(c)),y(a),y(c),0x708b92);
    }
    b.band(at(u,-22),at(u+45,-22),-4.5,1.3,.93,stone,-4.5,steel);
    for(let i=0;i<30;i++){
      const x=u+i*1.5;
      b.band(at(x,-22),at(x,-16),-3.72,.092,.21,steel,-6.55);
    }
    for(let i=0;i<22;i++){
      const a=i/22,d=(i+1)/22,y=t=>-3.51-Math.min(3.57,3.57*t*t*49);
      const v=t=>-21.4+48*t,w=t=>.3+3*t;
      const l=t=>at(u+w(t),v(t)),r=t=>at(u+45-w(t),v(t));
      foam.strip(l(a),r(a),r(d),l(d),y(a),y(d),0xffffff);
    }
  }
  // Powerhouse on the left bank (way 610069894).
  b.band(at(-35,-28),at(-6,-28),-9,24,7,stone,-9,concrete);
  b.band(at(-32,-10),at(-6,-10),-8.4,11.75,6.35,stone,-8.4,shadow);
  b.band(at(-32,-10),at(-6,-10),-2.05,12,.28,cap);
  for(let u=-31;u< -7;u+=3){
    b.band(at(u,-4.03),at(u+2.57,-4.03),-4.4,.29,2.05,glass);
    b.band(at(u,-4.03),at(u+2.57,-4.03),-7,.37,2.35,dark);
  }
}

function whitewater(){
  // Bounded, gate-local UVs keep the churn still relative to the piers,
  // even at the edge of the map. No dynamic textures or per-vertex updates.
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,fog:true,forceSinglePass:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0},night:{value:0}},
    vertexShader:`
      varying vec2 uvGate;
      #include <fog_pars_vertex>
      void main(){
        vec2 p=position.xz-vec2(-12082.6,3107.4);
        uvGate=vec2(dot(p,vec2(-.6266,.7793)),dot(p,vec2(.7793,.6266))+21.4);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec2 uvGate;
      uniform float clock,night;
      #include <fog_pars_fragment>
      void main(){
        float x=uvGate.x,y=uvGate.y,t=clock;
        float side=abs(mod(x,55.)-27.5);
        float a=sin(4.*x+.8*sin(y*.8-2.1*t));
        float b=sin(x*2.37+.4*y+sin(x*.77-y*.64+4.*t));
        float c=sin(y*3.4-8.2*t+2.*a+b)*sin(3.*x+sin(1.1*y-.85*t));
        float edge=(1.-smoothstep(14.+b,22.5-3.1*clamp(y/48.,0.,1.),side));
        float opacity=edge*(1.-smoothstep(9.,47.,y+b*3.+4.*a));
        float bubbles=clamp(.56+.2*a+.1*b+.28*c+.36*exp(-abs(y-7.)*.47),0.,1.);
        vec3 tint=mix(vec3(.08,.34,.42),vec3(.94,1.,1.),bubbles);
        gl_FragColor=vec4(tint*(1.-.79*night),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

export function gangjeongWeir(root,deck){
  const b=batch(),lights=batch(),foam=batch(),group=new T.Group();
  road(b,lights,deck);
  for(const p of plazas)lookout(b,lights,deck,p);
  gates(b,lights,foam);
  const scene=b.mesh("우륵교 · 강정고령보");
  const glow=lights.mesh("탄주대 경관등",new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const flow=foam.mesh("강정고령보 방류",whitewater());
  group.add(scene,glow,flow);root.add(group);
  return {group,tick(eye,seconds,night,quality){
    glow.visible=night>.07;
    if(glow.visible)glow.material.color.setScalar(.23+night*1.62);
    flow.visible=(eye.x+12118)**2+(eye.z-3150)**2<(quality==="low"?420:870)**2;
    if(flow.visible){
      flow.material.uniforms.clock.value=seconds;
      flow.material.uniforms.night.value=night;
    }
  }};
}
