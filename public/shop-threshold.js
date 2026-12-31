import * as T from "three";
import {batch} from "./home-scene.js";

const iron=0x24353e,slate=0x50646b,brass=0xd3a060,oak=0xa46139,light=0xffdd99;

// Set the display behind a pair of sliding doors. All the fittings stay inside
// the existing awning and the far side of the accessible counter stays solid.
export function lobby(b,shop,depth){
  const back=depth+.032,track=.797;
  b.box(0x554135,0,1.27,back,1.43,2.54,.039);
  for(const x of [-.682,.682]){
    b.box(0xd5ae7e,x,1.26,.454,.092,2.495,.738);
    b.box(iron,x,1.25,track,.078,2.493,.12);
    b.box(brass,x,1.25,track+.062,.018,2.493,.009);
  }
  b.box(oak,0,.042,.5,1.36,.082,.837);
  b.box(iron,0,.085,.812,1.3,.015,.05);
  b.box(iron,0,2.4,track,1.32,.148,.112);
  b.box(0x10191e,0,2.394,track+.085,.218,.071,.075);
  b.box(light,0,2.39,track+.129,.047,.019,.019);
  b.box(0xbf9162,0,.454,.374,1.244,.742,.223);
  for(let i=-6;i<=6;i++)b.box(oak,i*.093,.455,.491,.019,.734,.024);
  b.box(0xf0d8af,0,.858,.385,1.278,.076,.325);
  // A menu terminal, a brass pendant and the shop's stock on the back wall.
  b.box(iron,-.377,1.004,.391,.034,.214,.035);
  b.box(slate,-.377,1.132,.418,.318,.217,.051,0,-.23);
  b.box(0xe1f3e4,-.377,1.139,.448,.292,.169,.012,0,-.23);
  for(const y of [1.253,1.695]){
    b.box(oak,.047,y,back+.09,1.069,.039,.167);
    for(let i=-2;i<=2;i++){
      const x=i*.186+.042,h=.174+((i+2)%3)*.046;
      const tint=[0xf1d693,0xc37a64,0x81a7a0,0xd5b484,0xeac8b2][i+2];
      if(shop.kind==="hair"){
        b.cyl(tint,x,y+.02+h*.5,back+.103,.044,.054,h,8);
        b.cyl(iron,x,y+h+.045,back+.103,.024,.024,.05,8);
      }else if(shop.kind==="furniture"){
        b.cyl(tint,x,y+.02+h*.44,back+.103,.036,.076,h*.87,8);
        b.cyl(tint,x,y+.02+h*.94,back+.103,.042,.036,h*.14,8);
      }else{
        for(let j=0;j<3;j++)b.box(tint,x,y+.053+j*.069,back+.107,.159,.063,.147);
      }
    }
  }
  b.cyl(iron,.34,2.236,.57,.009,.009,.439,6);
  b.cyl(brass,.34,2.058,.57,.056,.148,.129,12);
}

// Both leaves move in one draw. Morphing 2 rigid panels avoids per-frame
// geometry rewrites or a shader for each shop.
export function slidingDoor(root){
  const pair=batch(root);
  for(const s of [-1,1]){
    const x=s*.318;
    pair.box(0x446474,x,1.215,.798,.627,2.22,.027);
    for(const u of [.026,.611])pair.box(iron,s*u,1.215,.8,.045,2.22,.06);
    for(const y of [.165,.995,2.269])pair.box(iron,x,y,.803,.628,y===.995?.052:.116,.062);
    pair.box(0xc7d7d8,x,1.168,.818,.536,.056,.011);
    pair.box(0x719399,x,1.766,.819,.08,.67,.009,0,0,0,-.37);
    pair.box(brass,s*.077,1.076,.874,.032,.377,.047);
    for(const y of [.921,1.231])pair.box(brass,s*.077,y,.847,.03,.031,.072);
  }
  const mesh=pair.finish(),g=mesh.geometry,pos=g.attributes.position;
  // A single transparent pass; opaque trims are drawn after each pane.
  // Glass fades without erasing the stock behind the sliding doors.
  const colors=g.attributes.color,rgba=new Float32Array(pos.count*4);
  const glass=new T.Color(0x446474),glint=new T.Color(0x719399);
  for(let i=0;i<pos.count;i++){
    const r=colors.getX(i);
    rgba[i*4]=r;rgba[i*4+1]=colors.getY(i);rgba[i*4+2]=colors.getZ(i);
    rgba[i*4+3]=Math.abs(r-glass.r)<1e-5?.26:Math.abs(r-glint.r)<1e-5?.48:1;
  }
  g.setAttribute("color",new T.BufferAttribute(rgba,4));
  mesh.material.transparent=true;
  mesh.material.side=T.FrontSide;
  mesh.material.depthWrite=false;
  const offset=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++)offset[i*3]=Math.sign(pos.getX(i))*.594;
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[new T.BufferAttribute(offset,3)];
  mesh.updateMorphTargets();
  mesh.name="shop-sliders";
  mesh.receiveShadow=true;
  let open=0;
  return (nearest,dt)=>{
    const goal=nearest?1:0;
    if(goal===open)return;
    open=nearest?Math.min(1,open+dt*2.85):Math.max(0,open-dt*2.15);
    mesh.morphTargetInfluences[0]=open*open*(3-2*open);
  };
}

// One short-range draw for the service side. No poles or fixtures project
// into the walking corridor. The grille is part of a raised stone sill.
export function serviceSide(root,city,shop){
  const b=batch(root),s=shop.kind==="hair"?-1:1;
  b.box(0x877e6b,0,.017,1.061,1.51,.036,.382);
  b.box(iron,0,.04,1.066,1.436,.018,.292);
  for(let i=-15;i<=15;i++)b.box(slate,.046*i,.054,1.068,.025,.016,.283);
  for(const y of [.923,1.211])b.box(0x8a9a98,0,.052,y,1.473,.022,.026);
  const u=s*3.15;
  b.cyl(slate,u,1.252,.644,.048,.048,2.412,10);
  for(const y of [.17,1.2,2.23])b.cyl(brass,u,y,.644,.058,.058,.044,10);
  // Keep the hanok eaves free of compressors. Copper downpipes on the
  // timber houses; modern buildings carry a compact condensing unit.
  if(city==="gyeongju"){
    b.cyl(0xad7345,-u,1.241,.86,.047,.047,2.281,10);
    for(const y of [.22,1.216,2.238])b.cyl(brass,-u,y,.86,.057,.057,.055,10);
    b.box(oak,-u,2.388,.832,.094,.05,.807);
  }else{
    const x=s*(city==="seoul"||shop.span>9.2?3.897:2.623);
    for(const du of [-.306,.306])b.box(iron,x+du,.047,.925,.054,.097,.503);
    b.box(0xddd8c4,x,.363,.921,.872,.541,.398);
    b.cyl(iron,x-s*.112,.366,1.128,.219,.219,.026,16,Math.PI/2);
    b.cyl(slate,x-s*.112,.366,1.149,.066,.066,.024,10,Math.PI/2);
    for(let i=-4;i<=4;i++){
      const v=i*.048;
      b.box(0xafb0a9,x-s*.112,.366+v,1.168,Math.sqrt(.047-v*v)*2,.012,.013);
      b.box(0xa4a195,x+s*.289,.366+v,1.127,.172,.017,.019);
    }
    b.line(iron,.018,[[u,1.61,.64],[u+.026*s,1.37,.67],[u+.022*s,.45,.717],[x,.22,.837]]);
    b.line(0xcdc7b3,.031,[[u,1.8,.64],[u-.067*s,1.472,.719],[u-.082*s,.551,.82],[x,.358,.851]]);
  }
  const fittings=b.finish();
  fittings.receiveShadow=true;
  fittings.name="shop-service";
  return fittings;
}

export function shopThreshold(root,shop,city,shell,stock,sign,glow){
  const door=slidingDoor(root);
  let fittings,wasNear=false;
  for(const mat of [shell.material,stock.material])mat.emissive.setHex(0xffc47a);
  return (anchor,d2,night,hour,dt,sparse)=>{
    // Use the same trigger as the shopping controls, excluding vehicles
    // and passers-by on the opposite side of a surveyed wall.
    const face=(anchor.x-shop.wall.x)*Math.sin(shop.yaw)+(anchor.y-shop.wall.y)*Math.cos(shop.yaw);
    wasNear=face>0&&!anchor.bus&&!anchor.daeguRide&&d2<=(wasNear?7.84:6.25);
    door(wasNear,dt);
    const close=d2<(sparse?12:24)**2;
    if(close&&!fittings)fittings=serviceSide(root,city,shop);
    if(fittings)fittings.visible=close;
    const peak=hour>=7&&hour<22;
    const lit=night*(peak||wasNear?1:.64);
    shell.material.emissiveIntensity=.086*lit;
    stock.material.emissiveIntensity=.224*lit;
    sign.material.color.setScalar(1-.28*night+.78*lit);
    glow.material.color.setScalar(.76-.09*night+.74*lit);
  };
}
