import * as T from "three";
import {parts} from "./travel-parts.js";
import {localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {riverHire} from "./daegu-river.js";

function assemble(kind,material){
  const b=parts(T),block=new T.BoxGeometry(),tire=new T.TorusGeometry(.88,.12,7,28),plate=new T.CylinderGeometry(1,1,1,22);
  const box=(c,x,y,z,w,h,d)=>b.add(block,c,x,y,z,w,h,d);
  const rod=(c,r,...v)=>b.tube(c,r,v,Math.max(2,v.length*2),6);
  const dark=0x283746,ivory=0xfff4db,teal=0x17b5ae,brass=0xe5a442;
  function wheel(x,z,r){
    b.add(tire,0x192332,x,r,z,r,r,r,0,Math.PI/2);
    b.add(plate,0xb6c5cd,x,r,z,r*.22,.16,r*.22,0,0,Math.PI/2);
    if(kind==="cart")b.add(plate,steel,x,r,z,r*.77,.144,r*.77,0,0,Math.PI/2);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/8;
      b.add(block,ivory,x+Math.sign(x)*.077,r,z,.012,.012,r*1.58,a);
    }
  }
  const steel=0x718491;
  if(kind==="cart"){
    box(dark,0,.27,0,1.57,.16,2.82);
    box(teal,0,.386,0,1.54,.11,2.79);
    box(teal,0,.611,-1.21,1.58,.42,.52);
    box(ivory,0,.61,1.16,1.56,.52,.32);
    box(0x17505a,0,.522,-1.482,1.15,.145,.03);
    for(const z of [-.43,.55]){
      box(dark,0,.523,z,1.3,.247,.43);
      box(ivory,0,.696,z,1.43,.13,.436);
      box(ivory,0,.948,z+.233,1.46,.47,.101);
      rod(dark,.026,[-.7,1.104,z+.33],[-.7,1.226,z+.33],[.7,1.226,z+.33],[.7,1.104,z+.33]);
    }
    for(const s of [-1,1]){
      for(const z of [-1.025,1.01])wheel(.74*s,z,.24);
      rod(dark,.033,[s*.73,.69,1.2],[s*.73,2.067,1.2]);
      rod(dark,.033,[s*.73,2.067,-.85],[s*.73,.65,-1.22]);
      box(0xffefac,s*.557,.71,-1.49,.313,.12,.04);
      box(0xff6449,s*.644,.682,1.341,.14,.15,.05);
      box(dark,s*.81,1.37,-1.104,.209,.145,.12);
    }
    for(const s of [-1,1]){
      box(ivory,0,2.137,s*1.254,1.81,.096,.47);
      box(teal,.808*s,2.085,0,.19,.075,2.98);
      box(teal,0,2.085,1.448*s,1.81,.075,.092);
    }
    rod(dark,.041,[-.366,.61,-1.12],[-.366,1.11,-.842]);
    b.add(tire,dark,-.366,1.11,-.842,.181,.181,.181,-.7);
  }else{
    for(const z of [-1.01,1.026])wheel(0,z,.327);
    for(const z of [-.46,.498]){
      rod(teal,.038,[0,.76,z],[0,.34,z-.13],[0,.766,z-.385]);
      rod(teal,.038,[0,.69,z],[0,.71,z-.384]);
      rod(dark,.026,[0,.52,z],[0,.836,z]);
      box(dark,0,.843,z,.229,.08,.274);box(brass,0,.882,z,.217,.028,.232);
      rod(dark,.024,[0,.68,z-.392],[0,1.104,z-.407]);
      rod(steel,.018,[-.31,1.104,z-.36],[0,1.104,z-.41],[.31,1.104,z-.36]);
      for(const s of [-1,1])box(dark,s*.236,1.105,z-.36,.149,.044,.045);
    }
    for(const s of [-1,1]){
      rod(teal,.027,[.068*s,.32,1.026],[.068*s,.32,-.59]);
      rod(steel,.025,[.068*s,.326,1.026],[0,.753,.49]);
      rod(steel,.03,[.068*s,.326,-1.01],[0,.745,-.854]);
    }
    rod(teal,.037,[0,.706,-.46],[0,.69,.45]);
    box(brass,0,.817,-1.017,.26,.211,.232);
  }
  const mesh=new T.Mesh(b.finish(),material);
  block.dispose();plate.dispose();tire.dispose();mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
export function drawRiverRides(parent){
  let cart,tandem,mat;
  const active=[],stands=[];
  return (state,camera)=>{
    if(camera.position.x> -10900&&!cart)return;
    const near=(camera.position.x-riverHire.x)**2+(camera.position.z-riverHire.z)**2<182**2;
    let i=0;
    function load(){
      if(cart)return;
      mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.65});
      cart=assemble("cart",mat);tandem=assemble("tandem",mat);
      for(const [template,x,z] of [[cart,-6,1],[tandem,5,1],[tandem,6,1]]){
        const m=template.clone();m.position.set(riverHire.x+x,0,riverHire.z+z);
        m.position.y=surfaceAt(m.position.x,m.position.z);m.rotation.y=.44;parent.add(m);stands.push(m);
      }
    }
    function draw(p){
      const r=p.daeguRide;
      if((r?.kind!=="cart"&&r?.kind!=="tandem")||r.driver)return;
      const q=localDaegu(p);
      if((q.x-camera.position.x)**2+(q.z-camera.position.z)**2>160**2)return;
      load();
      const template=r.kind==="cart"?cart:tandem;
      if(!active[i]){active[i]=template.clone();parent.add(active[i]);}
      const m=active[i++];m.geometry=template.geometry;m.visible=true;
      m.position.set(q.x,r.h,q.z);m.rotation.y=-p.heading*Math.PI/180;
    }
    if(near)load();
    draw(state.me);for(const p of state.peers)draw(p);
    for(const m of stands)m.visible=near;
    for(;i<active.length;i++)active[i].visible=false;
  };
}
