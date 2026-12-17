import * as T from "three";
import {profile,cushion} from "./model-profiles.js";
import {parts} from "./travel-parts.js";

// Local +Z is forward. The driver is on the left (+X facing forward).
// Positions are measured from the ground, not the centre of the body.
export const carSeat={x:.34,y:.58,z:.035};
export const carEye={x:.34,y:1.37,z:.115};
const tyreRadius=.296,axle=1.079,track=.702;
const ink=0x17232e,rubber=0x1a2127,alloy=0xc9d7dc,chrome=0x92adb8,
  grain=0x3e5263,ivory=0xf6f5e8,leather=0xae7552,trim=0x273643;
const sides=[-1,1],pi=Math.PI;

function strip(rows,loop=true){
  const n=rows[0].length,index=[],g=new T.BufferGeometry();
  for(let row=1;row<rows.length;row++)for(let i=0;i<(loop?n:n-1);i++){
    const a=(row-1)*n+i,b=(row-1)*n+(i+1)%n;
    index.push(a,b,a+n,b,b+n,a+n);
  }
  g.setAttribute("position",new T.Float32BufferAttribute(rows.flat(2),3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

// The bottom two rings rise over the wheel openings. A return lip curls
// inward to meet each wheel well instead of drawing a tyre through a slab.
function bodyShell(body,details){
  const flank=[[.631,1.751],[.71,1.713],[.766,1.65],[.798,1.544]];
  for(const end of [axle,-axle]){
    for(let j=0;j<=14;j++){
      const t=j*pi/14;
      flank.push([.812+.009*Math.sin(t),end+.353*Math.cos(t)]);
    }
  }
  flank.push([.80,-1.54],[.774,-1.638],[.711,-1.711],[.634,-1.75]);
  const rim=[[0,1.766],[.47,1.766],...flank,[.47,-1.766],[0,-1.766],[-.47,-1.766],
    ...flank.slice().reverse().map(([x,z])=>[-x,z]),[-.47,1.766]];
  function ring(xScale,zScale,height,weight=0){
    return rim.map(([x,z])=>{
      const u=Math.abs(Math.abs(z)-axle);
      const rise=u>.35301?0:.082+Math.sqrt(Math.max(0,.353**2-u*u));
      return [x*xScale,height+weight*rise,z*zScale];
    });
  }
  details.add(strip([ring(.70,.954,.174,1),ring(.967,.984,.174,1),
    ring(.996,1,.211,1),ring(1,1,.252,1),ring(1,1,.285,.979)]),trim);
  // Dark wheel-well liners close the sightline through the chassis above
  // the axles without obstructing the front wheels when steering.
  const liner=profile(T,[[-.54,.348,.376],[.54,.348,.376]],{axis:"x",sides:20});
  for(const end of sides)details.add(liner,ink,0,.497,end*axle);
  body.add(strip([ring(1,1,.285,.979),ring(.999,1,.336,.88),
    ring(.996,.995,.623,.30),ring(1,.991,.772,.08),
    ring(.995,.985,.847),ring(.979,.969,.889),ring(.955,.946,.929),
    ring(.929,.911,.941)]));
  // Coloured sill below each door and the lower brightwork.
  const w=profile(T,[[-.71,.012,.014],[-.634,.017,.03],[.643,.017,.03],[.71,.01,.016]],{axis:"z",sides:6});
  for(const s of sides)details.add(w,chrome,s*.816,.262,0);
}

function wheels(){
  const kit=parts(T);
  const tire=profile(T,[[-.099,.206],[-.097,.251],[-.082,.284],[-.063,tyreRadius],[.063,tyreRadius],
    [.082,.284],[.10,.245],[.104,.19]],{sides:24,axis:"x"});
  kit.add(tire,rubber);
  const rim=profile(T,[[.086,.18],[.104,.197],[.111,.19],[.1115,.172],[.114,.161]],
    {axis:"x",sides:24,paint:j=>j<3?chrome:ink});
  kit.add(rim);
  const spoke=new T.BoxGeometry();
  for(let i=0;i<6;i++){
    const t=i*pi/3;
    kit.add(spoke,alloy,.121,.111*Math.cos(t),.111*Math.sin(t),.017,.148,.045,t+.19);
    kit.add(spoke,chrome,.122,.12*Math.cos(t+.285),.12*Math.sin(t+.285),.015,.122,.015,t+.113);
  }
  kit.add(profile(T,[[.117,.063],[.132,.054],[.134,.034]],{axis:"x",sides:12,paint:j=>j<2?chrome:trim}));
  return kit.finish();
}

// A clear open cabin, side windows, raked windshield and hatch. The pillars
// follow the same section coordinates as the glass, including the roof inset.
function greenhouse(body,details,windows){
  const low=[[.58,.926,1.052],[.728,.933,.956],[.782,.947,.797],[.786,.938,-1.197],
    [.749,.933,-1.415],[.621,.931,-1.527]];
  const high=[[.558,1.678,.527],[.62,1.655,.503],[.67,1.629,.463],[.68,1.615,-1.124],
    [.654,1.618,-1.232],[.582,1.629,-1.295]];
  const reflect=points=>[...points,...points.slice().reverse().map(([x,y,z])=>[-x,y,z])];
  const ring=m=>reflect(low.map(([x,y,z],j)=>[
    x+(high[j][0]-x)*m+.018*Math.sin(pi*m),
    y+(high[j][1]-y)*m,z+(high[j][2]-z)*m]));
  windows.add(strip([ring(0),ring(.52),ring(1)]));
  const line=(c,r,p,n=4)=>details.tube(c,r,p,n,6);
  for(const s of sides){
    line(ink,.042,[[s*.729,.922,.965],[s*.704,1.27,.739],[s*.622,1.659,.507]]);
    line(ink,.049,[[s*.782,.927,-.253],[s*.747,1.26,-.287],[s*.68,1.646,-.365]]);
    line(ink,.037,[[s*.779,.92,-1.177],[s*.737,1.287,-1.102],[s*.681,1.634,-1.064]]);
    line(trim,.065,[[s*.708,.915,-1.451],[s*.684,1.34,-1.372],[s*.625,1.651,-1.245]]);
    line(ink,.031,[[s*.717,.936,1.019],[s*.779,.938,.782],[s*.79,.943,-.26],[s*.78,.943,-1.21],[s*.717,.925,-1.439]],10);
    line(alloy,.011,[[s*.799,.919,.762],[s*.801,.91,-.234],[s*.785,.91,-1.193]]);
    body.add(strip([[low[3],low[4],low[5]],[high[3],high[4],high[5]]],false),0xffffff,0,0,0,s,1,1);
  }
  // Ivory roof cap with a dark panoramic insert.
  const rim=(y,w,d)=>[[w-.089,y,d],[w,y-.024,d-.094],[w,y-.024,-d+.094],[w-.089,y,-d],
    [-w+.089,y,-d],[-w,y-.024,-d+.094],[-w,y-.024,d-.094],[-w+.089,y,d]];
  const border=strip([rim(1.62,.714,.949),rim(1.702,.723,.966),rim(1.755,.694,.948),
    rim(1.778,.62,.871),rim(1.789,.484,.626),rim(1.72,.475,.616)]);
  details.add(border,ivory,0,0,-.402);
  windows.add(strip([[[-.478,1.763,.211],[.478,1.763,.211]],[[-.478,1.763,-1.02],[.478,1.763,-1.02]]],false));
  const lip=profile(T,[[-.5,.395,.423],[-.32,.496,.487],[.29,.496,.49],[.5,.38,.41]],{sides:12,power:.28});
  details.add(lip,ink,0,1.624,-1.364,1.335,.071,.236);
}

function build(){
  const paint=parts(T),detail=parts(T),glass=parts(T),rear=parts(T),front=parts(T);
  const cube=new T.BoxGeometry();
  const tile=profile(T,[[-.5,.438,.415],[-.348,.5,.5],[.348,.5,.5],[.5,.438,.415]],{power:.269,sides:12});
  const box=(color,...v)=>detail.add(cube,color,...v);
  const slab=(kit,color,...v)=>kit.add(tile,color,...v);
  const round=(color,...v)=>slab(detail,color,...v);
  bodyShell(paint,detail);
  greenhouse(paint,detail,glass);

  // Bonnet and hatch curve down towards the fascia.
  const bonnet=profile(T,[[.80,.748,.387,0,1.293],[.87,.769,.376,0,1.297],
    [.932,.747,.37,0,1.278],[.959,.68,.325,0,1.255],[.975,.56,.292,0,1.225]],
    {power:.263,sides:24,shape:(x,z,y)=>[x,z,y-.118*(z-1.29)]});
  paint.add(bonnet);
  slab(paint,0xffffff,0,.908,-1.385,1.485,.097,.451);
  round(ink,0,.749,1.73,1.405,.194,.102);
  round(ink,0,.427,1.755,1.056,.202,.081);
  round(ink,0,.754,-1.729,1.412,.155,.113);
  round(chrome,0,.247,-1.748,1.23,.058,.08);
  for(let j=0;j<3;j++)box(grain,0,.366+j*.053,1.793,.881,.011,.021);
  for(const s of sides){
    // Narrow daytime running lamps wrap the corners.
    slab(front,0xffffff,s*.489,.779,1.788,.341,.049,.027);
    slab(front,0xeaffff,s*.646,.721,1.785,.046,.129,.025);
    slab(front,0xffebad,s*.594,.473,1.744,.146,.083,.059);
    slab(rear,0xffffff,s*.499,.766,-1.791,.332,.076,.035);
    slab(rear,0xfce4ad,s*.609,.413,-1.751,.15,.057,.035);
    slab(rear,0xffffff,s*.647,.683,-1.777,.055,.178,.038);
    round(alloy,0,.698,s*1.789,.109,.063,.023);
    round(ink,0,.521,s*1.767,.473,.143,.039);
    box(0xf2f0df,0,.521,s*1.789,.452,.114,.009);
    box(0x1f7f91,s*.204,.521,s*1.796,.037,.113,.006);
    for(let i=-3;i<=3;i++)box(0x293542,i*.041,.524,s*1.796,.012+(i%2?.007:0),.052,.006);
    // Mirrors and exterior handle recesses.
    detail.tube(ink,.03,[[s*.745,.957,.703],[s*.811,1.021,.679],[s*.869,1.046,.689]],4,6);
    round(ink,s*.873,1.081,.665,.153,.116,.173);
    round(chrome,s*.873,1.078,.588,.122,.089,.019);
    slab(paint,0xffffff,s*.875,1.104,.711,.157,.083,.128);
    for(const z of [-.927,-.112]){
      round(trim,s*.812,.799,z,.026,.06,.199);
      round(alloy,s*.827,.809,z,.025,.038,.164);
    }
    for(const [u,v] of [[-.256,-.289],[.763,.652],[-1.13,-.707]]){
      detail.tube(grain,.006,[[s*.795,.903,u],[s*.819,.774,u],[s*.818,.643,(u+v)*.5],[s*.811,.298,v]],6,4);
    }
  }
  slab(rear,0xfafafa,0,.792,-1.789,.709,.024,.029);
  slab(rear,0xffffff,0,1.623,-1.482,.546,.032,.021);
  box(ink,0,.317,0,1.518,.066,2.185);
  box(ink,0,.617,-1.303,1.47,.607,.246);
  round(trim,0,.788,.867,1.477,.379,.401);
  round(grain,0,.852,.657,1.418,.104,.157);
  const seat=cushion(T),back=cushion(T,"back");
  for(const s of sides){
    for(const z of [.035,-.733]){
      const x=s*carSeat.x;
      detail.add(seat,leather,x,.503,z,.533,.181,.462);
      detail.add(back,leather,x,.812,z-.257,.545,.649,.158,-.122);
      detail.add(back,0x694b3a,x,.827,z-.291,.559,.667,.177,-.122);
      round(leather,x,1.193,z-.346,.351,.216,.168);
    }
    box(grain,s*.753,.668,.086,.069,.54,1.71);
    round(trim,s*.696,.697,.114,.123,.075,.429);
  }
  // Digital dash, air vents and hand wheel at the driver's hand height.
  round(ink,.341,.983,.772,.362,.177,.15);
  box(0x69d5cb,.341,1.012,.69,.205,.027,.011);
  round(ink,0,.984,.681,.275,.186,.035);
  box(0x47829e,0,.984,.66,.242,.151,.009);
  for(const x of [-.289,.288])box(ink,x,.868,.574,.214,.04,.03);
  detail.add(new T.TorusGeometry(.153,.019,6,24),ink,carSeat.x,1.015,.535,1,1,1,.354);
  box(ink,carSeat.x,1.015,.535,.30,.037,.048,.354);
  round(grain,carSeat.x,1.015,.535,.117,.109,.083,.354);
  round(trim,0,.556,.113,.138,.241,.501);
  round(ink,0,1.55,.554,.238,.081,.051);
  return {paint:paint.finish(),details:detail.finish(),glass:glass.finish(),rear:rear.finish(),front:front.finish(),wheel:wheels()};
}

// One set of indexed buffers for the parked fleet and every live driver.
// Keep colours and lamp state per car. Distance is a signed frame delta.
let shared;
export function makeRentalCar(color=0x2984c9){
  const geom=shared??=build();
  const group=new T.Group();
  group.name="유람 렌터카";
  const standard=(roughness,metalness,extra)=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness,metalness,...extra
  });
  function mesh(geometry,material,shadow=true){
    const m=new T.Mesh(geometry,material);
    m.castShadow=shadow;
    m.receiveShadow=shadow;
    group.add(m);
    return m;
  }
  const palette=standard(.58,.21);
  mesh(geom.paint,standard(.325,.26,{color}));
  mesh(geom.details,palette);
  const glass=standard(.19,.14,{color:0x94c3d2,transparent:true,opacity:.245,depthWrite:false});
  glass.forceSinglePass=true;
  mesh(geom.glass,glass,false);
  const tail=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true,side:T.DoubleSide});
  const light=tail.clone();
  mesh(geom.front,light,false);
  mesh(geom.rear,tail,false);
  const tyres=[];
  for(const side of sides)for(const end of sides){
    const m=mesh(geom.wheel,palette);
    m.position.set(side*track,tyreRadius,end*axle);
    m.rotation.order="YXZ";
    tyres.push({m,side,front:end>0});
  }
  let spin=0;
  function update(distanceMetres=0,steerRadians=0,braking=false,night=0){
    spin=(spin+distanceMetres/tyreRadius)%(pi*2);
    for(const {m,side,front} of tyres){
      m.rotation.x=side*spin;
      m.rotation.y=(side===1?0:pi)+(front?steerRadians:0);
    }
    tail.color.setHex(braking?0xff2d18:night>.4?0xea151e:0xa80d21);
    light.color.setHex(night>.35?0xfff7dc:0xcadfea);
  }
  update();
  return {group,update};
}
