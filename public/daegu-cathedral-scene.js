import * as T from "three";
import {parts} from "./travel-parts.js";
import {places} from "./daegu-sites.js";

const pi=Math.PI,rows=Array.from({length:14},(_,i)=>-7.6+i*1.72);
const columns=[-10,-5,0,5,10,15],sides=[-1,1];
const brass=0xc99651,walnut=0x70391f,oak=0xa45d31,shadow=0x4d3027;
const pier=0x89736b,stone=0xbda998,plaster=0xeee3d1;

function paint(w,h,draw){
  const sheet=document.createElement("canvas");
  sheet.width=w;sheet.height=h;
  draw(sheet.getContext("2d"));
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// Bake the paving joints, pew shadows and coloured light in one floor map.
// +Z on the horizontal plane points down the canvas.
function paving(){
  return paint(864,1344,c=>{
    c.scale(32,32);c.translate(13.5,21);
    const grey=["#baa99c","#baa89b","#b3a599","#bbaca0","#b6a698"];
    c.fillStyle="#8c817a";c.fillRect(-14,-21,28,42);
    for(let i=-14;i<14;i++)for(let j=-21;j<21;j++){
      c.fillStyle=grey[Math.abs(3*i+7*j+i*j)%5];
      c.fillRect(i+.01,j+.01,.978,.978);
    }
    for(const s of sides){
      c.fillStyle="#776158";
      c.fillRect(s*7.3-.09,-21,.18,42);
      for(const z of rows){
        c.shadowColor="#351e14b0";c.shadowBlur=9;
        c.fillStyle="#57413196";c.fillRect(s*3.85-2.39,z-.35,4.78,.81);
      }
      for(const z of columns)c.fillRect(s*7.3-.52,z-.49,1.04,1);
      c.shadowBlur=0;
      for(let z=-12;z<=18;z+=6){
        c.save();c.translate(s*10.15,z+.4);c.transform(1,-.24*s,.07,1,0,0);
        const g=c.createRadialGradient(0,0,.1,0,0,3.25);
        g.addColorStop(0,"#ffedbbbd");g.addColorStop(.5,"#f8d9a25c");g.addColorStop(1,"#a9dbff00");
        c.fillStyle=g;c.fillRect(-3.25,-3.25,6.5,6.5);
        for(let i=0;i<7;i++)for(let j=0;j<4;j++){
          c.fillStyle=["#89c9fa45","#ffda804a","#ff806932"][(j*3+j+i)%3];
          c.fillRect(i*.73-2.6,j*.51-1,.68,.45);
        }
        c.restore();
      }
    }
    c.fillStyle="#723039";c.fillRect(-1.19,-15,2.38,36);
    c.fillStyle="#994248";c.fillRect(-1.04,-15,2.08,36);
    c.fillStyle="#cb985f";
    for(const s of sides)for(const offset of [1.09,1.14])c.fillRect(s*offset-.015,-15,.03,36);
  });
}

// Original leadwork. The two lancets and the entrance rose share an atlas.
function stainedGlass(){
  return paint(1024,512,c=>{
    const lead="#362b31",gold="#ffcf72",milk="#fff2cc";
    const circle=(x,y,r,fill,border=4)=>{
      c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=fill;c.fill();
      c.lineWidth=border;c.strokeStyle=lead;c.stroke();
    };
    function flower(x,y,r,n){
      c.save();c.translate(x,y);
      circle(0,0,r,"#7d3443");circle(0,0,r*.93,"#184472");
      for(let i=0;i<n;i++){
        c.rotate(2*pi/n);
        c.beginPath();c.moveTo(0,-r*.1);
        const w=r*2.25/n;
        c.bezierCurveTo(-w,-r*.37,-w,-r*.71,0,-r*.88);
        c.bezierCurveTo(w,-r*.71,w,-r*.37,0,-r*.1);
        c.fillStyle=i%2?"#a6e5e8":"#ef7968";c.fill();c.stroke();
        circle(0,-r*.61,r*.077,gold,2);
      }
      circle(0,0,r*.23,gold);circle(0,0,r*.14,milk,2);
      c.restore();
    }
    for(let i=0;i<2;i++){
      c.save();c.translate(128+i*256,0);
      c.beginPath();c.moveTo(-119,504);c.lineTo(-119,168);
      c.quadraticCurveTo(-112,73,0,10);c.quadraticCurveTo(112,73,119,168);
      c.lineTo(119,504);c.closePath();
      c.strokeStyle=lead;c.lineWidth=14;c.stroke();c.clip();
      c.fillStyle=lead;c.fillRect(-128,0,256,512);
      const colors=i?["#327792",milk,"#cb4850",gold,"#64c1ce"]:["#497ac0","#99d4e3",milk,"#38a692","#cf6552"];
      for(let a=-4;a<=4;a++)for(let b=0;b<=15;b++){
        const x=36*a,y=b*36;
        if((a+b)%2===0)continue;
        c.beginPath();c.moveTo(x-33,y);c.lineTo(x,y-33);c.lineTo(x+33,y);c.lineTo(x,y+33);
        c.closePath();c.fillStyle=colors[Math.abs(2*a+b+b*a)%5];c.fill();
      }
      c.fillStyle=gold;
      for(const s of sides)c.fillRect(s*106-4,125,8,380);
      flower(0,124,66,8);flower(0,329,94,i?10:8);
      c.fillRect(-96,467,192,6);c.fillRect(-96,493,192,5);
      c.restore();
    }
    flower(768,256,250,12);
  });
}

function glazing(room){
  const positions=[],uv=[],indices=[];
  function pane(x,y,z,yaw,w,h,id){
    const first=positions.length/3;
    for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]){
      const u=(dx-.5)*w;
      positions.push(x+Math.cos(yaw)*u,y+dy*h,z-Math.sin(yaw)*u);
      uv.push(id*.25+dx*(id===2?.5:.25),dy);
    }
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  for(const s of sides){
    for(let z=-12;z<=18;z+=6)pane(s*13.266,1.29,z,-s*pi/2,2.97,5.55,(z/6+3)%2);
    pane(s*10.38,3.18,-20.755,0,3.89,3.89,2);
    pane(s*4.4,1.49,20.75,pi,1.92,4.31,0);
  }
  for(let i=-2;i<=2;i++)pane(i*2.66,2.35,-20.755,0,2.22,7.8-Math.abs(i)*.94,Math.abs(i)%2);
  pane(0,6.25,20.755,pi,4.93,4.93,2);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  room.add(new T.Mesh(g,new T.MeshBasicMaterial({map:stainedGlass(),alphaTest:.32,toneMapped:false})));
}

// A pair of pointed arcades carry the ribbed nave. All fixed details are
// combined in local space, including the mouldings, capitals and furniture.
function masonry(kit,box,round,glow){
  const roof=x=>7.73+4.27*(1-(Math.abs(x)/7.3)**1.55);
  const vault=new T.PlaneGeometry(14.6,41.66,20,1);
  vault.rotateX(pi/2);
  const p=vault.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,roof(p.getX(i)));
  vault.computeVertexNormals();kit.add(vault,plaster);
  const spandrel=new T.Shape();
  spandrel.moveTo(-2.5,5.04);
  spandrel.quadraticCurveTo(-2.05,6.69,0,7.40);
  spandrel.quadraticCurveTo(2.05,6.69,2.5,5.04);
  spandrel.lineTo(2.5,7.94);spandrel.lineTo(-2.5,7.94);spandrel.closePath();
  const web=new T.ExtrudeGeometry(spandrel,{depth:.48,bevelEnabled:false,curveSegments:7});
  for(const s of sides){
    box(plaster,0,3.92,s*20.9,27,7.84,.2);
    box(plaster,0,9.95,s*20.9,14.8,4.34,.2);
    box(0xdec9b3,0,.55,s*20.756,26.65,1.1,.088);
    box(pier,0,1.14,s*20.723,26.65,.1,.115);
    box(plaster,s*13.4,3.93,0,.2,7.86,41.6);
    box(0xd5bfac,s*13.25,.55,0,.1,1.1,41.6);
    box(pier,s*13.19,1.14,0,.12,.10,41.6);
    box(0x927766,s*13.17,.12,0,.16,.24,41.6);
    box(0xe1d3c2,s*10.31,7.94,0,6.18,.23,41.6);
    const x=s*7.3;
    for(let z=-20;z<=20;z+=5){
      // Granite foot and alternating brick courses on each octagonal pier.
      box(stone,x,.17,z,.98,.34,.98);
      box(pier,x,.39,z,.91,.1,.91);
      round(0x77645d,x,2.74,z,.416,4.63);
      for(let j=0;j<21;j++)round([0x8d7369,0x796963,0x8a7169][j%3],x,.54+.219*j,z,.426,.205);
      for(const [y,r] of [[4.86,.47],[5.01,.515],[5.13,.57]])round(stone,x,y,z,r,.14);
      box(pier,x,5.21,z,1.11,.098,1.11);
      if(z<20){
        kit.add(web,0xd6c4ae,x-.24,0,z+2.5,1,1,1,0,pi/2);
        for(const dir of sides){
          const a=z+2.5,xa=x+dir*.24;
          for(const t of sides)kit.tube(pier,.119,[[xa,5.12,a+2.47*t],[xa,6.11,a+1.94*t],
            [xa,6.89,a+1.02*t],[xa,7.36,a]],6,5);
        }
      }
      if(z>-20&&z<20){
        box(brass,x-s*.55,3.58,z,.48,.061,.088);
        round(brass,x-s*.732,3.66,z,.154,.116);
        glow(x-s*.732,3.90,z,.173,.244);
      }
    }
    box(0xb19580,x,7.82,0,.76,.15,41.6);
    for(let z=-12;z<=18;z+=6)box(stone,s*13.126,1.239,z,.36,.111,3.18);
  }
  for(let z=-20;z<=20;z+=5){
    for(const s of sides){
      const rib=Array.from({length:8},(_,i)=>{
        const x=s*i*7.3/7;
        return [x,roof(x)-.054,z];
      });
      kit.tube(0xb19781,.123,rib,9,6);
      if(z<20)for(const d of sides){
        const diagonal=rib.map(([x,y],i)=>[x,y,z+2.5+d*2.5*i/7]);
        kit.tube(0xc3aa95,.078,diagonal,9,5);
      }
    }
    if(z<20){
      round(brass,0,11.807,z+2.5,.248,.17);
      round(shadow,0,10.4,z+2.5,.028,2.79);
      round(brass,0,9,z+2.5,.34,.1);
      glow(0,8.73,z+2.5,.318,.296);
    }
  }
}

function benches(box){
  for(const z of rows)for(const side of sides){
    const x=side*3.85;
    box(shadow,x,.316,z+.052,4.66,.16,.19);
    box(oak,x,.464,z-.039,4.76,.086,.51);
    box(walnut,x,.709,z+.255,4.67,.45,.08,-.136);
    box(oak,x,.949,z+.29,4.8,.078,.131,-.136);
    box(0xc47b47,x,.88,z+.317,4.6,.027,.024);
    box(shadow,x,.655,z+.351,4.42,.051,.073);
    for(const end of sides){
      const u=x+end*2.335;
      box(walnut,u,.058,z,.123,.116,.78);
      box(oak,u,.285,z,.11,.4,.48);
      box(walnut,u,.555,z+.16,.126,.77,.27,-.14);
      box(oak,u,.633,z-.01,.13,.132,.54,-.1);
      box(0xc47b47,u,.715,z-.01,.124,.032,.548,-.1);
    }
  }
}

function chancel(kit,box,round,glow){
  for(let i=0;i<3;i++){
    const edge=-13-i*.39;
    box(0xd9c3a6,0,.075+i*.15,(edge-20.8)/2,26.5,.15,edge+20.8);
    box(0x9b775c,0,.105+i*.15,edge,26.5,.023,.023);
  }
  // Freestanding cross, altar linen and tabernacle.
  const cross=(x,y,z,size,c)=>{
    box(c,x,y,z,.065*size,size,.048*size);
    box(c,x,y+size*.203,z,size*.56,.067*size,.048*size);
  };
  box(walnut,0,.81,-18.07,1.44,.72,.92);
  box(brass,0,1.48,-18.07,.81,.64,.78);
  cross(0,4.526,-18.07,5.68,shadow);
  cross(0,4.526,-17.914,5.214,brass);
  box(stone,0,.974,-15.43,2.69,1.048,.96);
  box(0xfff4dd,0,1.543,-15.43,3.35,.151,1.22);
  box(0xffedd0,0,1.175,-14.81,2.99,.73,.031);
  box(0x8d3033,0,1.148,-14.782,.79,.784,.025);
  cross(0,1.15,-14.76,.51,brass);
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=s*(2.16+i*.315),y=1.52+i*.19;
      round(brass,x,.53,-15.53,.12,.16);
      round(brass,x,y*.5+.29,-15.53,.036,y-.5);
      round(brass,x,y,-15.53,.108,.084);
      round(0xfff8de,x,y+.24,-15.53,.067,.442);
      glow(x,y+.567,-15.53,.051,.106);
    }
    for(let j=0;j<3;j++){
      const x=s*(3.67+j*.79),high=s>0&&j===1;
      box(walnut,x,.678,-18.43,.616,.465,.525);
      box(high?0x902436:0x9e4e3b,x,.971,-18.43,.634,.132,.61);
      box(walnut,x,high?1.68:1.29,-18.78,.728,high?1.75:1.06,.112);
      if(high){
        box(0x8c2232,x,1.74,-18.704,.575,1.4,.056);
        cross(x,2.12,-18.638,.48,brass);
      }
    }
    box(0x593626,s*.85,1.94,20.648,1.695,3.88,.16);
    for(let j=0;j<3;j++)box(walnut,s*.85,.69+1.24*j,20.549,1.443,1.072,.068);
    box(brass,s*.157,1.18,20.49,.054,.446,.084);
    box(pier,s*1.87,1.95,20.606,.307,3.9,.32);
    kit.tube(pier,.159,[[s*1.87,3.9,20.606],[s*1.5,4.87,20.606],[0,5.86,20.606]],8,7);
  }
  box(walnut,-4.29,1.036,-14.63,.72,1.173,.622);
  box(oak,-4.29,1.68,-14.63,.94,.125,.72,.218);
  cross(-4.29,1.21,-14.292,.487,brass);
}

// Keep a little of the chapel's warm light even during the night cycle.
// Static surfaces use vertex lighting. Only the nave light follows visitors.
export function createCathedral(parent,groundY){
  const room=new T.Group();
  room.name="계산성당 내부";
  room.position.set(places.gyesan.x,groundY,places.gyesan.z-31);
  const kit=parts(T),lights=parts(T),cube=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,8);
  const orb=new T.SphereGeometry(1,10,7);
  const box=(c,x,y,z,w,h,d,pitch=0)=>kit.add(cube,c,x,y,z,w,h,d,pitch);
  const round=(c,x,y,z,r,h)=>kit.add(drum,c,x,y,z,r,h,r);
  const glow=(x,y,z,r,h)=>lights.add(orb,0xfff2c5,x,y,z,r,h,r);
  masonry(kit,box,round,glow);benches(box);chancel(kit,box,round,glow);
  const hall=kit.finish();
  const {position,normal,color}=hall.attributes;
  for(let i=0;i<position.count;i++){
    const z=position.getZ(i),x=position.getX(i),y=position.getY(i);
    const bounce=.72+.17*normal.getY(i)+.1*normal.getX(i)+.11*normal.getZ(i);
    const warm=.25*Math.exp(-.016*(x*x+(z+16)**2))+.08*Math.min(y,8);
    const t=bounce+warm;
    color.setXYZ(i,color.getX(i)*t,color.getY(i)*t,color.getZ(i)*t);
  }
  const finish=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  room.add(new T.Mesh(hall,finish),new T.Mesh(lights.finish(),finish));
  const floor=new T.Mesh(new T.PlaneGeometry(26.7,41.7),new T.MeshBasicMaterial({map:paving(),toneMapped:false}));
  floor.rotation.x=-pi/2;room.add(floor);
  glazing(room);
  const light=new T.PointLight(0xffe2b5,48,25,2);
  light.position.set(0,6,-6);room.add(light);
  parent.add(room);
  return room;
}
