import {weatherFinish} from "./street-finish.js";
import * as T from "three";
import {sheen,glazing as glassFinish} from "./finish.js";
import {profile,cushion} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import {touringBody,touringSpokes,touringConsole,speedDisplay} from "./daegu-touring-model.js";
import {carSpecs,validCarModel,handwheel} from "./daegu-car.js";

// Local +Z is forward, +X driver's side. All hard points use the dimensions
// shared by vehicle physics, seated characters and the first-person camera.
export const carSeat={x:carSpecs.suv.seatX,y:carSpecs.suv.seatY,z:carSpecs.suv.frontZ};
export const carEye={x:carSeat.x,y:carSeat.y+.79,z:carSeat.z+.08};
const sides=[-1,1],pi=Math.PI;
const ink=0x18222a,rubber=0x1b1e22,trim=0x293540,grain=0x455763,alloy=0xcdd5dc,
  chrome=0x95acb9,ivory=0xf5efde,white=0xffffff,bronze=0xb98652,steel=0x697782;

// The axle centres and occupant hard points come from physics. The crease,
// window and roof lines are independent coachwork for each silhouette.
const bodyDesigns={
  evy:{line:"evy",suv:true,belt:.946,tyre:.354,front:1.254,rear:-2.118,roofY:1.68,roofFront:.204,roofRear:-.774,hide:0xe8e4dc,lip:.192,up:.706},
  peak:{line:"peak",suv:true,belt:1.025,tyre:.376,front:1.129,rear:-2.143,roofY:1.79,roofFront:.418,roofRear:-1.372,hide:0xad553b,lip:.21,up:.727},
  wagon:{line:"wagon",suv:true,belt:.902,tyre:.332,front:1.096,rear:-2.104,roofY:1.58,roofFront:.345,roofRear:-1.798,hide:0x986348,lip:.161,up:.713},
  retro:{line:"retro",belt:.849,tyre:.313,front:.765,rear:-1.549,roofY:1.48,roofFront:.161,roofRear:-.925,hide:0x773a24,lip:.164,up:.657},
  gt:{touring:true,gt:true,belt:.891,tyre:.353,front:1.052,rear:-1.99,roofY:1.491,
    roofFront:.266,roofRear:-.925,hide:0x8a3e36,lip:.127},
  cross:{touring:true,suv:true,belt:1.043,tyre:.359,front:1.035,rear:-1.974,roofY:1.706,
    roofFront:.526,roofRear:-1.739,hide:0xbb7740,lip:.198},
  box:{box:true,suv:true,belt:1.101,tyre:.372,front:1.169,rear:-2.066,roofY:1.968,
    roofFront:.932,roofRear:-2.016,hide:0x855039,up:.805,lip:.26,head:.823,tail:.583},
  coupe:{coupe:true,belt:.785,tyre:.326,front:.948,rear:-1.936,roofY:1.514,
    roofFront:.229,roofRear:-.758,hide:0x98362a,up:.691,lip:.146,head:.628,tail:.706},
  mini:{mini:true,belt:.922,tyre:.28,front:1.05,rear:-1.758,roofY:1.659,
    roofFront:.618,roofRear:-1.414,hide:0x205769,up:.692,lip:.183,head:.686,tail:.657}
};
function design(model){
  const v=carSpecs[model],sport=model==="sport",suv=model==="suv";
  const belt=v.seatY+(sport?.289:.382),tyre=suv?.305:sport?.314:.298;
  return {...v,sport,suv,axle:v.axle*.5,W:v.width*.5,L:v.length*.5,tyre,track:v.width*.5-.143,
    belt,front:suv?1.035:sport?.816:1.054,rear:suv?-1.53:sport?-.756:-1.643,
    roofY:v.seatY+(sport?.993:1.214),roofFront:suv?.532:sport?.286:.474,
    roofRear:suv?-1.295:-1.135,hide:suv?0xaa6943:sport?0x9d3735:0xd4b595,...bodyDesigns[model]};
}

function strip(rows,loop=false){
  const n=rows[0].length,index=[],g=new T.BufferGeometry();
  for(let row=1;row<rows.length;row++)for(let i=0;i<(loop?n:n-1);i++){
    const a=(row-1)*n+i,b=(row-1)*n+(i+1)%n;
    index.push(a,b,a+n,b,b+n,a+n);
  }
  g.setAttribute("position",new T.Float32BufferAttribute(rows.flat(2),3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

// Underside exposed when a vehicle rolls. Bake just the road-facing
// surfaces into the existing trim, with a folded lip on the metalwork.
// Each section gives longitudinal position, lateral centre and half width.
export function addUnderbody(kit,halfWidth,axle,floor,electric=false){
  function panel(color,depth,rows,fold=0){
    const y=floor-depth;
    kit.add(strip(rows.map(([z,x,w])=>fold?
      [[x-w,y+fold,z],[x,y,z],[x+w,y+fold,z]]:
      [[x-w,y,z],[x+w,y,z]])),color);
  }
  // Box rails, axle crossmembers and a vented front skid plate.
  for(const s of sides){
    const x=s*halfWidth*.55,z=s*axle;
    panel(0x536575,.021,[[-axle,x,.068],[axle,x,.068]],.014);
    panel(0x7c8a92,.03,[[z-.072,0,halfWidth*.76],[z+.072,0,halfWidth*.76]]);
  }
  panel(0x647681,.016,[[axle-.5,0,.21],[axle-.34,0,.397],[axle+.21,0,.397],[axle+.32,0,.29]],.009);
  for(const d of [.07,.16,.25]){
    panel(ink,.021,[[axle-d-.022,0,.24],[axle-d+.022,0,.24]]);
  }
  if(electric){
    panel(trim,.036,[[-axle,.0,halfWidth*.65],[axle,0,halfWidth*.65]],.012);
    return;
  }
  // The exhaust bends out of the central tunnel into an offset silencer.
  panel(0xcab99c,.043,[[-axle-.46,.32,.04],[-axle+.57,.32,.04],
    [-.24,.054,.04],[axle-.41,.054,.04]],.01);
  panel(0xa2aeb4,.056,[[-axle-.21,.32,.105],[-axle-.14,.32,.172],
    [-axle+.36,.32,.172],[-axle+.43,.32,.105]],.01);
}

function shop(){
  const paint=parts(T),detail=parts(T),glass=parts(T),rear=parts(T),front=parts(T);
  const cube=new T.BoxGeometry();
  const pad=profile(T,[[-.5,.423,.42],[-.28,.5,.5],[.281,.5,.5],[.5,.425,.423]],{power:.288,sides:12});
  const box=(color,...v)=>detail.add(cube,color,...v);
  const soft=(color,...v)=>detail.add(pad,color,...v);
  const skin=(...v)=>paint.add(pad,white,...v);
  const lens=(kit,...v)=>kit.add(pad,white,...v);
  const tube=(color,r,knots,n=6)=>detail.tube(color,r,knots,n,6);
  return {paint,detail,glass,rear,front,box,soft,skin,lens,tube,windows:parts(T)};
}

// Each flank is a single loft. The arc samples describe both the rolled
// fender lip and the return into the dark wheel well. Bonnet, rear deck
// and the shorter belt sections use the same shoulder coordinates.
function bodyShell(k,v){
  const {W,L,axle,tyre,suv,sport,belt,rear,front}=v;
  const end=L-(v.box?.219:.084),arch=tyre+.058,base=v.lip??(suv?.206:sport?.124:.153);
  const zs=[-end,-end+.028,-end+.088,-end+.19,rear,front,end-.19,end-.088,end-.028,end,0];
  for(const s of sides){
    for(let j=0;j<=18;j++)zs.push(s*axle+arch*Math.cos(pi*j/18));
    for(const t of sides)zs.push(s*axle+t*(arch+.065));
  }
  zs.sort((a,b)=>a-b);
  const section=z=>{
    const gap=Math.abs(Math.abs(z)-axle);
    const rise=gap<=arch+.00001?tyre+Math.sqrt(Math.max(0,arch*arch-gap*gap))+.019:base;
    const bulge=Math.exp(-((gap/(v.coupe?.527:.348))**2)),tip=Math.max(0,1-(end-Math.abs(z))/.296)**3;
    const half=W*(v.box?.95-.053*tip:v.coupe?.933+.067*bulge-.207*tip:
      v.mini?.964+.034*bulge-.143*tip:.973+.021*bulge-(suv?.172:.234)*tip);
    const nose=Math.max(0,(z-front)/(end-front)),tail=Math.max(0,(rear-z)/(rear+end));
    const top=belt-(v.line==="evy"?.18:v.line==="peak"?.146:v.box?.041:v.coupe?.204:v.mini?.129:suv?.079:sport?.145:.107)*nose**2+
      (sport?.083:.03)*tail-(suv?.085:.069)*tail**3;
    const y=top+bulge*(v.line==="peak"?.082:v.coupe?.133:sport?.089:.024)-tip*.039;
    const r=half-.036;
    const shoulder=v.coupe?top+bulge*.109:top;
    const wall=[
      [half-.26,rise-.025,z],[half-.044,rise-.025,z],[half-.014,rise-.002,z],
      [half,rise+.023,z],[half-.014,rise+.046,z]
    ];
    const row=[
      wall[4],[half-.031,rise*.67+y*.33,z],[half-.015,rise*.371+y*.629,z],
      [half,rise*.157+y*.843,z],[half-.007,y-.043,z],[r,y-.009,z],
      [r-.039,shoulder,z]
    ];
    return {z,wall,row,top,tip};
  };
  const rows=zs.map(section);
  for(const s of sides){
    k.detail.add(strip(rows.map(p=>p.wall)),sport?ink:trim,0,0,0,s);
    k.paint.add(strip(rows.map(p=>p.row)),white,0,0,0,s);
    const seal=(z,c)=>k.tube(c,.0074,[[s*(W*.961),base+.107,z-.042],[s*(W*.955),belt*.597,z],[s*W*.973,belt-.106,z+.031],[s*W*.948,belt-.031,z+.061]],6);
    if(!v.box){
      seal(v.capacity===2?-.67:-.342,trim);seal(sport?.601:.641,trim);
      if(v.capacity===4)seal(-.826,trim);
    }
    k.tube(sport?ink:alloy,sport?.037:.012,[[s*W*.96,base+.063,-axle+arch],
      [s*W*.98,base+.043,0],[s*W*.96,base+.078,axle-arch]],9);
    for(const z of v.capacity===2?[-.407]:v.box?[-.231,-1.038]:[-.186,-.753]){
      const y=belt-(v.box?.234:.134);
      k.soft(ink,s*W*.973,y,z,.019,.051,.163);
      k.soft(sport?steel:chrome,s*W*.989,y+.008,z,.023,.029,.139);
    }
  }
  // Bonnet character lines and flush rear deck taper into curved end caps.
  for(const s of sides){
    const deck=rows.filter(p=>s>0?p.z>=front:p.z<=rear);
    k.paint.add(strip(deck.map(({z,row,top,tip})=>{
      const r=row.at(-1)[0],crown=.031-tip*.018;
      return [-1,-.872,-.774,-.694,-.593,0,.593,.694,.774,.872,1].map(a=>{
        const h=v.coupe?Math.abs(a)**3*(row.at(-1)[1]-top):Math.abs(a)===.774&&s>0?(sport?.031:.014):0;
        return [a*r,top+crown*(1-a*a)+h,z];
      });
    })));
    const {row,wall}=s>0?rows.at(-1):rows[0];
    k.paint.add(strip([...wall.slice(1,4),...row].map(([w,y,z])=>
      [[-w,y,z],[-.83*w,y,z+s*.025],[0,y,z+s*.039],[.83*w,y,z+s*.025],[w,y,z]])));
  }
  k.box(ink,0,base+.037,0,W*1.63,.102,L*1.79);
  addUnderbody(k.detail,W,axle,base-.014);
  // Tubs at the rear axle flank the bench, never a solid tube through it.
  const liner=profile(T,[[-.128,tyre+.022],[.128,tyre+.022]],{axis:"x",sides:24,
    shape:(u,z,y)=>[Math.min(u,tyre-base+.031),z,y]});
  for(const s of sides)for(const t of sides){
    k.detail.add(liner,ink,s*(v.track-.036),tyre,t*axle);
  }
}

// The closed cars share a continuous convex windscreen and a stitched roof
// opening. A roadster ends at the front header and two padded rollover hoops.
function glazing(k,v){
  const {W,L,suv,sport,belt,roofY,front,rear,roofFront,roofRear}=v;
  const w=W*(v.box?.907:.874),up=v.up??(suv?.697:sport?.745:.71);
  const y0=belt-.026,y1=roofY-.053;
  function glassPoint(a,t,back){
    const low=back?rear:front,high=back?roofRear:roofFront;
    const z=low+(high-low)*t+(back?-1:1)*(.054-.017*t)*(1-a*a);
    const bow=v.line==="evy"?(back?.102:.064):v.line==="peak"?.048:v.coupe?(back?.132:.069):v.mini?.038:0;
    const y=y0+t*(y1-y0)+.027*(1-a*a)+bow*4*t*(1-t);
    return [a*(w+(up-w)*t+.012*Math.sin(t*pi)),y,z];
  }
  for(const back of sport?[false]:[false,true]){
    const sections=[0,.33,.66,1].map(t=>Array.from({length:11},(_,i)=>glassPoint(i*.2-1,t,back)));
    if(back&&suv){
      k.hatchGlass=strip(sections);
      k.hatch=parts(T);
      k.hatch.tube(ink,.038,sections[0],14);
      const wy=belt+.088,wz=rear-.064;
      k.hatch.tube(trim,.017,[[.26,wy,wz],[0,wy+.015,wz-.018],[-.23,wy+.009,wz]],8);
      for(const s of sides)k.hatch.tube(ink,.024,[0,.33,.66,1].map(t=>glassPoint(s*.91,t,true)),8);
    }else{
      k.glass.add(strip(sections));
      k.tube(ink,.026,sections[0],12);
    }
    k.tube(ink,sport?.046:.035,sections[3],12);
    for(const s of sides){
      const arc=[0,.311,.68,1].map(t=>glassPoint(s,t,back));
      k.tube(ink,back?.059:.046,arc,9);
      if(!sport)k.paint.tube(white,back?.043:.021,arc.map(([x,y,z])=>[x+s*.038,y,z]),8,7);
    }
  }
  for(const s of sides){
    const seal=[[s*w,y0,front],[s*(W*.92),belt,.469],[s*W*.921,belt,-.451],[s*w,y0,rear]];
    k.tube(ink,.031,seal,12);
    k.tube(sport?steel:chrome,.009,seal.map(([x,y,z])=>[x+.017*s,y-.018,z]),12);
    if(sport){
      const x=v.seatX*s;
      k.windows.add(strip([seal,[glassPoint(s,1,false),[s*up,y1,.114],[s*up,y1,-.48],[s*up,y1-.033,rear]]]));
      const hoop=[[-.256,.467],[-.253,.756],[-.212,.87],[0,.93],[.212,.87],[.253,.756],[.256,.467]]
        .map(([a,y])=>[x+a,v.seatY+y,rear-.018]);
      k.tube(ink,.035,hoop,16);
      k.tube(alloy,.015,hoop.map(([x,y,z])=>[x,y,z-.028]),16);
      k.paint.add(profile(T,[[belt-.081,.304,.464,0,-1.18],[belt+.025,.285,.438,0,-1.177],
        [belt+.133,.223,.32,0,-1.074],[belt+.197,.157,.216,0,-.977],
        [belt+.216,.105,.128,0,-.932]],{sides:16}),white,x,0,0);
      k.detail.add(strip([[seal[1],glassPoint(s,0,false)],[ [s*(W*.91),belt+.107,.466],glassPoint(s,.39,false)] ]),0x5d7880);
    }else{
      const top=[[s*up,y1,roofFront],[s*(up+.013),y1,.193],[s*(up+.013),y1,-.695],[s*up,y1,roofRear]];
      if(v.coupe||v.line==="evy"||v.line==="peak"){
        const sideWindow=[0,.33,.66,1].map(t=>{
          const from=glassPoint(s,t,false),to=glassPoint(s,t,true);
          return [from,[s*W*(.92-.165*t),y0+t*(y1-y0),.333-.189*t],
            [s*W*(.92-.165*t),y0+t*(y1-y0),-.652+.109*t],to];
        });
        k.windows.add(strip(sideWindow));
      }else k.windows.add(strip([seal,top]));
      k.tube(ink,.036,top,10);
      if(!v.coupe)k.tube(ink,.042,[[s*W*.921,belt,-.338],[s*(up+.046),(belt+y1)*.5,-.35],[s*(up+.012),y1,-.391]]);
      if(v.box)k.tube(ink,.045,[[s*W*.918,belt,-1.24],[s*(up+.012),y1,-1.227]]);
      k.paint.add(strip([0,.33,.66,1].map(t=>{
        const [x,y,z]=glassPoint(s,t,true);
        return [[x,y,z],[x+s*.027,y-(v.coupe?.087:0),z+(v.coupe?.393:.237)-.105*t]];
      })));
      if(suv&&!v.box&&v.line!=="evy"&&v.line!=="peak"){
        k.tube(steel,.029,[[s*.569,roofY+.019,-1.13],[s*.568,roofY+.109,-.981],
          [s*.568,roofY+.119,-.401],[s*.568,roofY+.11,.153],[s*.568,roofY+.02,.334]],14);
      }
    }
    // Outboard mirror with a short stalk. The silver face looks aft.
    const z=front-.322;
    k.tube(trim,.024,[[s*W*.869,belt,z],[s*(W-.062),belt+.078,z-.058],[s*W,belt+.098,z-.035]]);
    k.soft(ink,s*(W+.009),belt+.125,z,.178,v.box?.172:.097,.123);
    k.skin(s*(W+.009),belt+.146,z+.019,.179,v.box?.149:.072,.111);
    k.soft(chrome,s*(W+.009),belt+.131,z-.059,.144,v.box?.132:.074,.015);
  }
  if(sport){
    for(let j=-2;j<=2;j++)k.soft(ink,0,belt+.093,-1.555+j*.059,.502,.018,.028);
    return;
  }
  const mid=(roofFront+roofRear)*.5,half=(roofFront-roofRear)*.5;
  const rim=(y,a,d)=>[[a-.094,y,d],[a,y-.023,d-.094],[a,y-.023,-d+.094],[a-.094,y,-d],
    [-a+.094,y,-d],[-a,y-.023,-d+.094],[-a,y-.023,d-.094],[-a+.094,y,d]];
  const roof=strip([rim(-.061,up+.036,half+.047),rim(.018,up+.035,half+.053),
    rim(.055,up+.009,half+.029),rim(.075,up-.082,half-.057),
    rim(.081,up-.174,half-.224),rim(.041,up-.174,half-.224)],true);
  if(v.coupe){
    const sections=[[-.102,-.282,.577],[-.037,-.082,.68],[.018,.048,.735],
      [.272,.27,.526],[.518,.377,.261],[.792,.342,.143],[1.006,.154,.086]];
    const cross=sections.map(([t,a,w])=>{
      const z=roofRear+(roofFront-roofRear)*t;
      return [-1,-.955,-.846,-.69,-.42,0,.42,.69,.846,.955,1].map(i=>
        [i*(up+.019+w*.028),roofY-.061+a*.205+.069*(1-i**4),z]);
    });
    k.paint.add(strip(cross),white);
    for(const s of sides)k.paint.tube(white,.041,cross.map(row=>row[s<0?0:10]),16);
  }else{
    const contrast=v.mini||suv&&!v.box&&!v.line;
    (contrast?k.detail:k.paint).add(roof,contrast?ivory:white,0,roofY,mid);
    if(v.line==="evy"||v.line==="peak"){
      const rows=Array.from({length:9},(_,i)=>[-1,-.92,-.65,0,.65,.92,1].map(a=>
        [a*(up-.048),roofY+.09-.023*a**4-.02*((i-4)/4)**4,mid+(i-4)*(half-.06)/4]));
      k.detail.add(strip(rows),0x142432);
    }else if(v.line==="retro")k.skin(0,roofY+.055,mid,up*1.77,.052,half*1.71);
    else k.soft(0x253942,0,roofY+.053,mid,(up-.15)*2,.045,(half-.19)*2);
    k.soft(ink,0,roofY-.067,roofRear-.042,1.264,.084,.149);
    k.lens(k.rear,0,roofY-.071,roofRear-.122,.512,.034,.021);
  }
  k.soft(ink,0,roofY-.146,roofFront+.04,.246,.091,.043);
  k.box(chrome,0,roofY-.146,roofFront+.017,.216,.065,.008);
}

// Broad radiused fenders, exposed door hinges, running boards, ladder bars,
// and a covered spare which follows the opening tailgate.
function expedition(k,v){
  const end=v.L-.177;
  const spare=profile(T,[[-.132,.284],[-.121,.33],[-.082,.353],[.059,.353],[.093,.324],[.096,.292]],{axis:"z",sides:32});
  k.hatch.add(spare,rubber,0,.989,-end-.046);
  k.hatch.add(new T.TorusGeometry(.31,.019,7,32),alloy,0,.989,-end-.168);
  k.hatch.add(profile(T,[[-.016,.201],[.003,.301],[.018,.307]],{axis:"z",sides:32}),
    grain,0,.989,-end-.181);
  k.hatch.add(new T.TorusGeometry(.204,.009,6,24),chrome,0,.989,-end-.191);
  for(const s of sides){
    const x=v.W*s;
    for(const side of sides){
      const z=side*v.axle;
      const edge=[[-.493,.286],[-.455,.61],[-.327,.799],[-.252,.832],
        [.252,.832],[.327,.799],[.455,.61],[.493,.286]];
      k.detail.add(strip(edge.map(([d,h])=>[[s*.785,h-.016,z+d],[x,h-.019,z+d],
        [x+s*.021,h,z+d],[x+s*.021,h+.054,z+d],[x,h+.069,z+d],[s*.798,h+.069,z+d]])),trim);
      k.paint.tube(white,.019,edge.map(([d,h])=>[x+s*.023,h+.042,z+d]),23,7);
      k.soft(ink,x-.055*s,.323,z-.411,.078,.31,.073);
    }
    k.box(trim,x,.31,0,.159,.071,1.827);
    for(let i=0;i<3;i++)k.box(alloy,x+s*(.051-i*.044),.349,0,.019,.013,1.797);
    k.soft(ink,x*.963,.974,0,.043,.064,4.226);
    k.box(chrome,x*.988,.979,0,.007,.011,4.085);
    for(const z of [-.373,.826]){
      k.box(ink,x*.957,.626,z,.017,.685,.011);
      for(const h of [.473,.85]){
        k.soft(steel,x*.976,h,z,.067,.071,.103);
        k.box(alloy,x*.998,h,z,.032,.09,.032);
      }
    }
    const rail=[[s*.671,2.002,-1.832],[s*.671,2.117,-1.693],[s*.671,2.124,-.512],
      [s*.671,2.118,.603],[s*.671,2.002,.73]];
    k.tube(trim,.036,rail,18);
    k.soft(trim,.67*s,2.053,-.512,.085,.134,.107);
    k.soft(ink,s*.764,1.052,1.688,.22,.065,.226);
    k.soft(0xffbe52,s*.764,1.095,1.688,.168,.047,.174);
    k.skin(s*.668,.834,end-.036,.461,.379,.105);
    k.soft(trim,s*.642,.54,-end,.299,.207,.062);
    k.lens(k.rear,s*.642,.583,-end-.035,.272,.086,.021);
    k.lens(k.rear,s*.642,.493,-end-.035,.184,.035,.025);
  }
  k.soft(ink,0,.807,end,1.031,.41,.071);
  for(let j=-6;j<=6;j++)k.soft(chrome,j*.069,.815,end+.041,.02,.331,.018);
  for(const y of [.622,1.003])k.soft(steel,0,y,end+.041,.981,.027,.022);
  k.soft(ink,0,.442,end+.009,1.87,.25,.158);
  k.soft(steel,0,.296,end+.036,.927,.121,.142);
  k.soft(trim,0,.307,-end+.01,1.889,.147,.163);
  for(let i=-3;i<=3;i++)k.soft(ink,.088*i,.289,end+.113,.049,.078,.021);
}

function fastback(k,v){
  const nose=v.L-.043;
  k.soft(ink,0,.269,nose-.051,1.379,.19,.145);
  k.soft(trim,0,.146,nose-.088,1.544,.058,.218);
  for(const s of sides){
    // Deliberate crests either side of a lower bonnet. Join the headlamp
    // buckets to the rolled wheel arches with a compound curved shoulder.
    const shoulder=[[1.235,.133,.88,.027,.676],[1.409,.177,.835,.081,.674],
      [1.693,.188,.763,.118,.643],[1.91,.173,.693,.146,.613],
      [2.065,.151,.621,.136,.581],[2.146,.136,.59,.101,.563]];
    k.paint.add(profile(T,shoulder.map(([z,w,y,d,x])=>[z,w,d,s*x,-y]),{axis:"z",sides:20}),white);
    k.soft(ink,.593*s,.307,nose-.008,.301,.19,.082,0,.107*s);
    for(let i=0;i<3;i++)k.soft(chrome,.591*s,.252+i*.043,nose+.038,.262,.008,.011,0,.107*s);
    k.tube(ink,.023,[[s*.88,.186,-.84],[s*.901,.197,-.404],[s*.903,.153,.287],[s*.883,.183,.844]],10);
    k.soft(ink,s*.537,.248,-nose,.317,.173,.063);
    const exhaust=new T.TorusGeometry(.064,.011,6,22);
    for(const t of [-1,1])k.detail.add(exhaust,alloy,s*.537+t*.071,.252,-nose-.038);
    exhaust.dispose();
    k.soft(0x7b1325,.647*s,.707,-nose+.004,.245,.104,.067,0,-s*.166);
    k.lens(k.rear,s*.636,.721,-nose-.029,.247,.041,.014,0,-s*.166);
  }
  k.soft(ink,0,.684,-nose+.014,1.424,.107,.07);
  k.lens(k.rear,0,.717,-nose-.027,1.313,.036,.018);
  k.lens(k.rear,0,.673,-nose-.029,1.114,.009,.017);
  k.soft(trim,0,.17,-nose+.056,1.447,.066,.167);
  for(let i=-3;i<=3;i++)k.box(ink,i*.097,.18,-nose+.029,.018,.099,.178);
  for(let i=0;i<4;i++)k.box(ink,0,.803+i*.002,-2.084+i*.035,.721,.022,.018);
}

function hatchback(k,v){
  const nose=v.L-.043;
  k.soft(trim,0,.396,nose-.047,1.35,.279,.153);
  for(let j=-4;j<=4;j++)k.soft(grain,j*.068,.369,nose+.033,.039,.122,.018);
  k.soft(chrome,0,.577,nose+.021,1.238,.023,.021);
  k.soft(ink,0,.336,-nose+.002,1.452,.192,.12);
  for(const s of sides){
    k.soft(ivory,s*(v.W+.009),v.belt+.149,v.front-.294,.19,.087,.117);
    k.tube(ivory,.018,[[s*.148,.96,1.109],[s*.153,.927,1.529],[s*.156,.824,1.859]]);
    k.soft(ink,s*.596,.663,-nose+.035,.215,.355,.125);
    k.lens(k.rear,s*.596,.687,-nose-.037,.171,.233,.022);
    k.box(ink,s*.596,.681,-nose-.051,.12,.172,.017);
    k.lens(k.rear,s*.597,.657,-nose-.065,.058,.094,.022);
    k.soft(ivory,s*.612,.349,-nose-.063,.104,.052,.021);
  }
  k.soft(ivory,0,v.roofY+.004,v.roofRear-.091,1.44,.056,.243,.052);
  k.tube(ink,.015,[[-.17,.99,-1.81],[0,1.014,-1.82],[.319,1.114,-1.77]]);
}

function customFascia(k,v){
  if(v.box)expedition(k,v);
  else if(v.coupe)fastback(k,v);
  else hatchback(k,v);
  const nose=v.L-(v.box?.177:.043);
  const lightX=v.box?.68:v.coupe?.56:.519,lightZ=v.coupe?nose-.026:nose+.014;
  const rx=v.coupe?-.612:v.box?0:-.138;
  const rim=new T.TorusGeometry(.13,.017,8,28);
  const pupil=profile(T,[[-.042,.145],[-.01,.151],[.008,.141],[.017,.119]],{axis:"z",sides:24});
  const bucket=v.coupe&&profile(T,[[-.177,.179],[-.091,.169],[-.045,.166],[-.024,.151]],
    {axis:"z",sides:24});
  for(const s of sides){
    const x=s*lightX,ry=s*(v.box?0:v.coupe?.159:.098);
    const y=v.head,scale=v.coupe?1.318:1;
    if(bucket)k.paint.add(bucket,white,x,y,lightZ,1,scale,1,rx,ry);
    k.detail.add(pupil,ink,x,y,lightZ-.013,1.17,1.17*scale,1,rx,ry);
    k.detail.add(rim,chrome,x,y,lightZ+.003,1.155,1.155*scale,.91,rx,ry);
    k.front.add(rim,white,x,y,lightZ+.011,.914,.914*scale,.92,rx,ry);
    if(v.coupe){
      for(const i of [-1,1])for(const j of [-1,1])
        k.lens(k.front,x+i*.044,y+j*.047,lightZ+.021-j*.031,.042,.023,.023,rx,ry);
    }else{
      k.front.add(pupil,white,x,y,lightZ+.011,.437,.437,.85,rx,ry);
      k.lens(k.front,x,y,lightZ+.021,.221,.018,.018,rx,ry);
    }
    const height=v.box?(s===1?.468:.323):v.coupe?.409:.471;
    const z=s*(nose+(v.box?.092:.051));
    k.soft(ink,0,height,z,.43,.126,.024);
    k.box(ivory,0,height,z+s*.015,.409,.105,.01);
    k.box(0x187f91,-.182*s,height,z+s*.022,.037,.098,.004);
    for(let j=-3;j<=3;j++)k.box(ink,j*.043+.016*s,height,z+s*.022,j%2?.027:.015,.047,.004);
  }
  rim.dispose();pupil.dispose();if(bucket)bucket.dispose();
}

// Lamp signatures and body trim share the same batches as the other
// rentals. The traffic builder samples these same surfaces at both LODs.
function roadSeries(k,v){
  const {W,L,lip,line,belt}=v,n=L-.043;
  const ev=line==="evy",turbo=line==="peak",classic=line==="retro",estate=line==="wagon";
  const tail=belt-.154;
  k.soft(classic?chrome:ink,0,lip+.044,n-.047,W*1.7,.113,.156);
  k.soft(classic?chrome:ink,0,lip+.05,-n+.046,W*1.7,.127,.166);
  if(ev){
    k.soft(ink,0,.689,n-.007,1.59,.063,.072);
    k.lens(k.front,0,.697,n+.033,1.514,.022,.012);
    k.soft(trim,0,.349,n-.009,1.345,.126,.097);
    k.soft(ink,0,tail,-n-.004,1.62,.129,.079);
    k.lens(k.rear,0,tail+.042,-n-.046,1.512,.028,.021);
  }else if(turbo){
    k.soft(ink,0,.473,n-.006,.953,.349,.102);
    for(let j=0;j<4;j++)k.soft(grain,0,.338+j*.081,n+.052,.932,.021,.023);
    k.soft(ink,0,tail,-n-.012,1.67,.124,.085);
    k.lens(k.rear,0,tail+.014,-n-.061,1.565,.023,.022);
    k.soft(trim,0,.352,-n+.015,1.545,.177,.098);
  }else{
    k.soft(classic?chrome:alloy,0,.607,n-.01,.936,.236,.084);
    k.soft(ink,0,.607,n+.028,.884,.192,.036);
    for(let j=-4;j<=4;j++)k.box(steel,j*.093,.608,n+.052,.019,.175,.017);
    if(estate)k.soft(ink,0,.326,n+.004,1.454,.118,.062);
  }
  // Carry the paint over the meeting line of the hood and front valance.
  k.skin(0,belt-(ev?.197:turbo?.161:estate?.096:.125),n-.027,W*1.415,.062,.086);
  const cup=(turbo||classic)&&profile(T,[[-.114,.14],[-.025,.153],[.011,.142],[.019,.125]],{axis:"z",sides:24});
  for(const s of sides){
    if(turbo||classic){
      const x=s*(turbo?.64:.585),y=turbo?.85:.602,z=turbo?n+.004:n+.036;
      const rx=turbo?-.46:0,ry=turbo?s*.176:0;
      k.detail.add(cup,classic?chrome:ink,x,y,z,1,turbo?1.205:1,1,rx,ry);
      if(turbo){
        for(const i of sides)for(const j of sides)
          k.lens(k.front,x+i*.058,y+j*.065,z+.042-j*.032-s*i*.011,.073,.033,.022,rx,ry);
        k.soft(ink,s*.691,.463,n-.038,.333,.307,.116,0,s*.23);
        for(const i of sides)k.soft(steel,s*.691,.464+i*.056,n+.028,.316,.025,.027,0,s*.23);
        for(const i of sides)k.soft(chrome,s*.602+i*.075,.301,-n-.044,.122,.086,.104);
      }else{
        k.front.add(cup,white,x,y,z+.024,.757,.757,.41);
        k.box(ivory,s*(W-.019),.738,0,.031,.032,3.73);
      }
    }else if(ev){
      k.soft(ink,s*.691,.529,n-.011,.239,.124,.082,0,s*.25);
      k.lens(k.front,s*.69,.549,n+.033,.175,.032,.026,0,s*.25);
    }else{
      k.soft(ink,s*.617,.667,n+.004,.382,.149,.081,0,s*.152);
      k.lens(k.front,s*.617,.686,n+.052,.342,.031,.019,0,s*.152);
      k.lens(k.front,s*.536,.65,n+.068,.032,.102,.023);
      k.soft(ink,s*.747,.956,-n+.194,.124,.419,.128,.453);
      k.lens(k.rear,s*.747,.952,-n+.133,.075,.41,.051,.453);
    }
    if(classic||estate)k.soft(trim,s*.587,tail,-n+.009,.333,.148,.115);
    k.lens(k.rear,s*.587,tail,-n-.046,.301,ev||turbo?.044:.093,.028);
    k.soft(classic?chrome:trim,s*(W-.054),lip+.053,0,.104,.101,v.axle-2*v.tyre-.064);

    const height=turbo?.481:.46;
    k.soft(ink,0,height,s*(n+.065),.456,.127,.026);
    k.box(ivory,0,height,s*(n+.081),.42,.102,.011);
    k.box(0x218698,-.18*s,height,s*(n+.089),.04,.102,.008);
    for(let j=-3;j<=3;j++)k.box(ink,j*.042+.019*s,height,s*(n+.09),j%2?.027:.014,.046,.005);
  }
}
function fascia(k,v){
  if(v.line)return roadSeries(k,v);
  if(v.head)return customFascia(k,v);
  const {W,L,sport,suv,belt}=v;
  const nose=L-.043,frontY=sport?.505:suv?.777:.626,rearY=sport?.632:suv?.793:.707;
  const lip=sport?.157:suv?.247:.183;
  k.soft(trim,0,lip,nose-.061,W*1.638,.119,.124);
  k.soft(ink,0,lip+.146,nose-.031,W*(sport?1.405:1.18),sport?.19:.218,.089);
  for(let j=0;j<3;j++)k.box(steel,0,lip+.087+j*.052,nose+.011,W*1.064,.013,.019);
  k.soft(ink,0,rearY,-nose+.036,W*1.68,.14,.093);
  k.soft(ink,0,lip+.028,-nose+.071,W*1.719,.162,.146);
  if(suv){
    k.soft(ink,0,frontY-.022,nose-.032,W*1.626,.209,.096);
    for(let j=-3;j<=3;j++)k.soft(steel,j*.074,frontY-.037,nose+.014,.029,.108,.014);
  }else if(sport){
    k.soft(ink,0,rearY+.178,-L+.164,1.582,.058,.157);
    for(const s of sides)k.soft(trim,s*.483,rearY+.127,-L+.152,.083,.122,.115);
    for(let j=-2;j<=2;j++)k.box(steel,j*.139,lip-.011,-nose+.076,.035,.153,.213,.114);
  }else{
    k.soft(ink,0,frontY-.037,nose-.029,1.316,.138,.089);
    k.soft(chrome,0,frontY+.036,nose-.009,1.202,.022,.031);
    k.lens(k.front,0,frontY+.016,nose+.015,.712,.016,.011);
  }
  for(const s of sides){
    const a=s*.56;
    if(sport){
      k.soft(ink,a,frontY,nose-.023,.312,.151,.065,0,s*.191,s*.147);
      for(let j=0;j<2;j++)k.lens(k.front,a,frontY-.022+j*.064,nose+.008,.268,.025,.018,0,s*.191,s*.147);
      k.soft(ink,s*.617,lip+.157,nose-.018,.267,.154,.061,0,s*.225);
      k.soft(steel,s*.543,lip+.049,-nose+.047,.146,.108,.136);
      k.soft(ink,s*.543,lip+.049,-nose-.017,.121,.083,.029);
    }else{
      k.lens(k.front,s*.499,frontY+.016,nose+.016,.293,.053,.021);
      k.lens(k.front,s*.646,frontY-.036,nose+.004,.046,suv?.158:.091,.026,0,-s*.276);
      k.soft(ink,s*.592,.41,nose-.036,.155,.117,.087);
      k.lens(k.front,s*.594,.421,nose+.014,.117,.041,.021);
    }
    k.lens(k.rear,s*.503,rearY,-nose-.011,.329,sport?.044:.067,.028);
    k.lens(k.rear,s*.651,rearY-.039,-nose,.041,suv?.17:.084,.039);
    k.lens(k.rear,s*.55,lip+.139,-nose+.004,.146,.025,.029);
    const y=sport?.391:.483;
    k.soft(ink,0,y,s*(nose+.004),.427,.127,.026);
    k.box(ivory,0,y,s*(nose+.019),.401,.103,.01);
    k.box(0x187f91,-.179*s,y,s*(nose+.025),.042,.103,.004);
    for(let j=-3;j<=3;j++)k.box(ink,j*.042+.019*s,y,s*(nose+.025),j%2?.027:.014,.046,.005);
  }
  k.lens(k.rear,0,rearY,-nose-.011,.697,.024,.019);
  k.soft(chrome,0,rearY-.042,-nose-.028,.114,.042,.016);
}

function wheel(v,rim=0){
  const kit=parts(T),r=v.tyre,face=v.gt?.76:v.touring?.683:v.sport?.721:v.suv?.608:.662,hub=face*r;
  const tire=profile(T,[[-.111,r*.616],[-.109,r*.805],[-.091,r*.951],[-.074,r],
    [-.044,r],[-.041,r-.006],[-.037,r],[-.004,r],[0,r-.006],[.004,r],[.037,r],[.041,r-.006],
    [.044,r],[.074,r],[.092,r*.951],[.106,r*.813],[.108,hub]],{sides:28,axis:"x"});
  kit.add(tire,rubber);
  kit.add(profile(T,[[.101,hub],[.114,hub+.007],[.123,hub-.004],[.119,hub-.015],[.111,hub-.023]],
    {axis:"x",sides:32,paint:j=>j<3?alloy:ink}));
  const spoke=new T.BoxGeometry(),count=rim===1?5:rim===2?12:v.sport?5:v.suv?6:9;
  const metal=rim===1?0x434857:rim===2?0xe6bd79:v.sport?bronze:alloy;
  if(v.touring&&!rim)touringSpokes(kit,v.gt,hub);
  else for(let j=0;j<count;j++){
    const a=j*2*pi/count;
    for(const side of sides){
      const t=a+side*(rim===1?.054:rim===2?.114:v.suv?.112:.143);
      kit.add(spoke,side===1?metal:rim===1?0x242934:rim===2?0xbe8e53:v.suv?chrome:steel,.124,.541*hub*Math.cos(t),.541*hub*Math.sin(t),
        .016,hub*.81,rim===1?.035:rim===2?.014:v.suv?.03:.018,t+side*(rim===2?.235:.176));
    }
    kit.add(spoke,alloy,.138,.038*Math.cos(a),.038*Math.sin(a),.008,.009,.009,a);
  }
  kit.add(profile(T,[[.113,.066],[.131,.059],[.136,.042],[.137,.028]],
    {axis:"x",sides:16,paint:j=>j<2?metal:trim}));
  return kit.finish();
}

function steering(sport){
  const kit=parts(T),block=new T.BoxGeometry();
  kit.add(new T.TorusGeometry(handwheel.radius,.018,8,32),ink);
  kit.add(new T.TorusGeometry(.131,.004,5,32),steel);
  for(const s of sides){
    kit.add(block,trim,s*.094,-.012,0,.125,.042,.029,0,0,s*.181);
    kit.add(block,sport?bronze:alloy,s*.041,-.098,0,.02,.102,.022,0,0,s*.372);
    for(let j=0;j<3;j++)kit.add(block,chrome,s*.099,-.015+.009*j,-.017,.02,.004,.006);
  }
  kit.add(cushion(T,"pad"),grain,0,0,-.009,.138,.118,.072);
  kit.add(block,alloy,0,.013,-.043,.046,.012,.006);
  kit.add(block,sport?0xf85731:chrome,0,.151,-.001,.026,.038,.038);
  return kit.finish();
}

function interior(k,v){
  const {seatX,seatY,frontZ,rearZ,W,belt,hide,sport,suv}=v;
  if(suv)k.bench=shop();
  const seat=cushion(T),back=cushion(T,"back"),accent=sport?0xd76042:ivory;
  for(const side of sides){
    const x=side*seatX;
    for(const z of v.capacity===2?[frontZ]:[frontZ,rearZ]){
      const row=suv&&z===rearZ?k.bench:k;
      row.detail.add(seat,hide,x,seatY-.081,z,.559,.178,.476);
      const backY=seatY+(sport?.168:.242);
      row.detail.add(back,ink,x,backY,z-.294,.577,sport?.528:.676,.156,-.122);
      row.detail.add(back,hide,x,backY,z-.241,.536,sport?.495:.643,.147,-.122);
      for(const s of sides){
        row.soft(sport?ink:hide,x+s*.208,backY+.045,z-.214,.106,sport?.391:.518,.124,-.163);
        row.soft(steel,x+.084*s,seatY+(sport?.456:.594),z-.325,.023,.148,.024);
        row.tube(accent,.0035,[[x+s*.176,seatY+.102,z-.129],[x+s*.189,seatY+.278,z-.15],
          [x+s*.162,seatY+(sport?.392:.473),z-.191]]);
      }
      const restY=seatY+(sport?.503:.657);
      row.soft(hide,x,restY,z-.348,.351,sport?.169:.207,.169);
      row.soft(sport?ink:hide,x,restY+.008,z-.295,.258,.105,.089);
      for(let j=0;j<4;j++)row.box(sport?trim:0x9f7b5e,x,seatY+.176+j*.056,z-.155-j*.008,.277,.008,.012,-.127);
    }
    k.soft(grain,side*(W-(v.touring?.182:v.coupe?.151:.106)),seatY+.074,frontZ-.065,.065,.552,v.capacity===2?1.12:1.72);
    k.soft(trim,side*(W-.156),seatY+.089,frontZ-.011,.124,.079,.393);
    k.soft(chrome,side*(W-.163),seatY+.209,frontZ+.121,.035,.03,.138);
  }
  const y=seatY+.435,z=frontZ+.5;
  k.soft(trim,0,y-.184,z+.329,1.62,.365,.376);
  k.soft(grain,0,y-.094,z+.195,1.53,.133,.169);
  k.soft(sport?bronze:chrome,0,y-.11,z+.102,1.453,.02,.026);
  if(v.touring)return touringConsole(k,v,y,z);
  k.soft(ink,seatX,y+.042,z+.207,.415,.184,.141);
  for(const s of sides){
    const x=seatX+s*.095;
    k.detail.add(new T.TorusGeometry(.053,.004,5,18),s>0?0x50c9ce:0xdbad65,x,y+.06,z+.131);
    k.box(ivory,x,y+.06,z+.128,.044,.005,.005,0,0,.52*s);
    k.soft(ink,s*.25,y-.084,z+.092,.206,.057,.041);
    for(let i=0;i<3;i++)k.box(chrome,s*.25,y-.095+.014*i,z+.069,.177,.004,.007);
  }
  k.soft(ink,-.033,y+.041,z+.16,.301,.199,.047);
  k.box(0x1d435e,-.033,y+.044,z+.135,.267,.163,.008);
  for(let i=0;i<4;i++)k.box(0x59bdca,-.117,y+.087-.022*i,z+.129,.063,.006,.005);
  k.tube(0x74e1d1,.006,[[.004,y-.018,z+.13],[.041,y+.038,z+.13],[.036,y+.09,z+.13],[.079,y+.102,z+.13]],7);
  k.soft(trim,0,seatY+.001,frontZ+.077,.171,.216,.636);
  k.soft(ink,0,seatY+.092,frontZ+.185,.119,.092,.171);
  k.soft(steel,0,seatY+.139,frontZ+.195,.071,.112,.062,-.244);
  k.soft(ink,0,seatY+.195,frontZ+.17,.086,.065,.088);
  k.soft(ink,seatX,y-.023,z+.041,.106,.104,.284,.16);
  k.soft(ink,0,belt-.247,v.rear+.037,1.392,.542,.147);
}

function signals(v){
  const kit=parts(T),pad=new T.BoxGeometry(),z=v.L-.043;
  if(v.head){
    const nose=v.L-(v.box?.177:.043);
    kit.add(pad,white,v.box?.754:.583,v.box?.529:v.coupe?.381:.478,nose+(v.box?.094:.056),.166,.03,.015);
    kit.add(pad,white,v.box?.636:.594,v.tail-.051,-nose-(v.mini?.079:.045),.164,.03,.015);
  }else{
    kit.add(pad,white,.573,v.sport?.508:v.suv?.8:.645,z+.035,.20,.046,.024);
    kit.add(pad,white,.561,(v.sport?.632:v.suv?.793:.707)-.055,-z-.027,.202,.047,.026);
  }
  kit.add(pad,white,v.W+.038,v.belt+.111,v.front-.26,.136,.018,.01);
  return kit.finish();
}

// The canvas top travels back along the side rails and folds behind the
// rollover hoops. Keep the header and the open rear window clear of heads.
function canopy(v){
  const kit=parts(T);
  const rows=[[.293,1.409,.756],[.177,1.466,.774],[-.165,1.51,.782],
    [-.439,1.517,.779],[-.74,1.494,.77],[-.849,1.452,.734],[-1.019,1.368,.66]];
  const cross=rows.map(([z,y,w])=>[-1,-.97,-.896,-.75,-.45,0,.45,.75,.896,.97,1]
    .map(s=>[s*w,y+.072*(1-Math.abs(s)**4),z]));
  kit.add(strip(cross),0x253442);
  for(const s of sides){
    kit.tube(trim,.027,rows.map(([z,y,w])=>[s*w,y,z]),13);
    kit.add(strip([[[s*.774,1.48,-.685],[s*.718,1.469,-.867],[s*.657,1.367,-1.019]],
      [[s*.78,.824,-.748],[s*.724,.878,-1.002],[s*.447,.872,-1.306]]]),0x2e3e4c);
  }
  kit.tube(ink,.031,[[-.459,.886,-1.296],[0,.893,-1.32],[.459,.886,-1.296]]);
  return kit.finish().translate(0,-.89,1.29);
}

function camper(v,k){
  // Rear bench folds flat below the deck. The padded tray slides past
  // the bumper, leaving a generous perch with room to swing both legs.
  const bed=shop(),y=v.roofY-.053,z=v.roofRear;
  bed.soft(trim,0,.917,-1.432,1.251,.113,1.887);
  bed.soft(0x367e87,0,.999,-1.433,1.196,.082,1.881);
  for(let i=-3;i<=3;i++)bed.soft(0x6fb4b2,i*.166,1.043,-1.432,.166,.051,1.84);
  bed.soft(0xfbe3b9,0,1.1,-.842,.73,.105,.437);
  for(const s of sides){
    bed.soft(steel,s*.531,.899,-2.063,.045,.061,.547);
    bed.soft(0xd78d4b,s*.541,1.073,-1.72,.102,.074,1.19);
  }
  const mat=bed.detail.finish().translate(0,0,.49);
  if(v.box)mat.scale(1,1,1.12);
  return {bed:mat,bench:k.bench.detail.finish(),
    gate:k.hatch.finish().translate(0,-y,-z),gateGlass:k.hatchGlass.translate(0,-y,-z),y,z};
}

function exterior(v,k){
  if(v.touring)touringBody(k,v,strip,addUnderbody);
  else{bodyShell(k,v);glazing(k,v);fascia(k,v);}
}

// Road cars share the rental bodywork. Replace only the dashboard,
// upholstery, folding bed and switches with a fixed cabin for instancing.
export function trafficCoachwork(model){
  const v=design(model),k=shop();
  exterior(v,k);
  if(v.suv){
    k.detail.add(k.hatch.finish());k.glass.add(k.hatchGlass);
  }
  if(!v.sport)k.glass.add(k.windows.finish());
  for(const sign of sides){
    const x=sign*v.seatX;
    for(const z of v.capacity===2?[v.frontZ]:[v.frontZ,v.rearZ]){
      k.box(v.hide,x,v.seatY+.204,z-.277,.51,.622,.162,-.12);
      k.box(v.hide,x,v.seatY+.558,z-.325,.296,.175,.146);
    }
  }
  k.box(ink,0,v.belt-.082,v.frontZ+.65,v.width*.82,.166,.302);
  k.detail.add(new T.TorusGeometry(handwheel.radius,.021,5,16),ink,v.seatX,v.seatY+handwheel.height,
    v.frontZ+handwheel.depth,1,1,1,handwheel.tilt);
  return {v,paint:k.paint.finish(),trim:k.detail.finish(),windows:k.glass.finish(),front:k.front.finish(),rear:k.rear.finish()};
}

function build(model){
  const v=design(model),k=shop();
  exterior(v,k);
  interior(k,v);
  return {v,paint:k.paint.finish(),details:k.detail.finish(),glass:k.glass.finish(),
    camper:v.suv?camper(v,k):null,
    windows:k.windows.finish().translate(0,-v.belt,0),signals:k.indicators??signals(v),canopy:v.sport?canopy(v):null,
    rear:k.rear.finish(),front:k.front.finish(),wheel:wheel(v),handWheel:steering(v.sport)};
}

// One set of indexed buffers per design. Materials and running lights are
// per vehicle; the cached geometries survive culling and rental returns.
const shared=new Map();
export function makeRentalCar(color=0x2984c9,model="suv",rim=0){
  if(!validCarModel(model))model="suv";
  if(!shared.has(model))shared.set(model,build(model));
  const geom=shared.get(model),{v}=geom;
  const group=new T.Group();group.name="유람 렌터카 "+v.name;
  // The city sun map is reused for several frames. While driving, only
  // receive it: a moving caster would shade the car from its old position.
  // Keep the road-following contact shadow independent of that map.
  const casters=[];
  let parked=false;
  function setParked(value){
    if(parked===value)return false;
    parked=value;
    for(const mesh of casters)mesh.castShadow=parked;
    return true;
  }
  const standard=(roughness,metalness,extra)=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness,metalness,...extra
  });
  function mesh(geometry,material,shadow=true){
    const m=new T.Mesh(geometry,material);
    if(shadow)casters.push(m);
    m.receiveShadow=shadow;group.add(m);
    return m;
  }
  // 도장과 유리에는 그날의 하늘이 비친다(finish.js).
  const palette=sheen(standard(.53,.19),{strength:.7,front:.05});
  const paint=sheen(standard(.225,.29,{color}),{strength:1.08,front:.115,coat:true});
  mesh(geom.paint,weatherFinish(paint));
  mesh(geom.details,palette);
  const glass=standard(.139,.085,{color:v.line?0x36556c:v.touring?0x48778b:0x94c3d2,transparent:true,
    opacity:v.line?.41:v.touring?.39:.207,depthWrite:false});
  glass.forceSinglePass=true;glassFinish(glass,{strength:1.07,front:.104,coat:true});
  mesh(geom.glass,glass,false);
  const tail=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true,side:T.DoubleSide});
  const light=tail.clone();
  mesh(geom.front,light,false);
  mesh(geom.rear,tail,false);
  const hand=mesh(geom.handWheel,palette);
  const readout=v.touring?mesh(speedDisplay(0),new T.MeshBasicMaterial({
    color:v.gt?0xafffff:0xffda85,toneMapped:false
  }),false):null;
  if(readout){
    readout.name="speed-kph";readout.visible=false;
    readout.position.set(v.seatX,v.seatY+.522,v.frontZ+.617);
  }
  hand.position.set(v.seatX,v.seatY+handwheel.height,v.frontZ+handwheel.depth);
  hand.rotation.x=handwheel.tilt;
  const windows=mesh(geom.windows,glass,false);
  windows.position.y=v.belt;windows.name="door-glass";
  const roof=geom.canopy?mesh(geom.canopy,palette):null;
  if(roof){roof.name="cabriolet";roof.position.set(0,.89,-1.29);}
  let extend;
  if(geom.camper){
    const c=geom.camper,bed=mesh(c.bed,palette),bench=mesh(c.bench,palette);
    const hatch=mesh(c.gate,palette),pane=mesh(c.gateGlass,glass,false);
    hatch.name="tailgate";bed.name="camp-mat";bench.name="rear-bench";
    pane.position.set(0,c.y,c.z);hatch.position.copy(pane.position);
    bed.position.z=-.49;
    let open=0;
    extend=(raised,dt)=>{
      open=move(open,raised?1:0,dt*1.07);
      const lift=Math.min(1,open*1.42),slide=Math.max(0,(open-.59)/.41);
      pane.rotation.x=hatch.rotation.x=1.97*lift*lift*(3-2*lift);
      bed.scale.z=Math.max(.001,slide);bed.visible=slide>0;
      bench.visible=!bed.visible;
    };
  }
  const amber=new T.MeshBasicMaterial({color:0xffaf29,toneMapped:false});
  const blink=sides.map(s=>{
    const lamp=mesh(geom.signals,amber,false);lamp.scale.x=s;
    lamp.name=s>0?"turn-left":"turn-right";return lamp;
  });
  const tyres=[];
  const wheelMesh=rim?((geom.rims??={})[rim]??=wheel(v,rim)):geom.wheel;
  for(const side of sides)for(const end of sides){
    const m=mesh(wheelMesh,palette);
    m.position.set(side*v.track,v.tyre,end*v.axle);
    m.rotation.order="YXZ";
    tyres.push({m,side,front:end>0});
  }
  let spin=0,raised=0,closed=0,dust=false;
  const move=(v,w,step)=>v+Math.max(-step,Math.min(step,w-v));
  function update(distanceMetres=0,steerRadians=0,braking=false,night=0,controls=v.sport?8:0,time=0,dt=1,axle=null,rise=0,flex=0,hatch=false){
    extend?.(hatch,dt);
    spin=(spin+distanceMetres/v.tyre)%(pi*2);
    // The tyre yaw uses local +Y. The top of the rim moves right on
    // positive local Z rotation, opposite the sign of that yaw.
    hand.rotation.z=-steerRadians*handwheel.ratio;
    for(const {m,side,front} of tyres){
      const contact=axle&&(front?(side>0?axle.fl:axle.fr):(side>0?axle.rl:axle.rr));
      m.position.y=v.tyre+(axle?contact-rise+flex*m.position.z-axle.bank*m.position.x:0);
      m.rotation.x=side*spin;
      m.rotation.y=(side===1?0:pi)+(front?steerRadians:0);
    }
    tail.color.setHex(braking?0xff371c:night>.4?0xe91b21:0x9f1222).multiplyScalar(1+night*(braking?4:2.2));
    light.color.setHex(controls&4?0xffffff:night>.35?0xfff7dc:0xdde8eb);
    const lit=time%790<414;
    blink[0].visible=lit&&!!(controls&2);
    blink[1].visible=lit&&!!(controls&1);
    raised=move(raised,controls&8?0:1,dt*1.72);
    windows.scale.y=Math.max(.001,raised);
    windows.visible=raised>.01;
    if(roof){
      closed=move(closed,controls&16?1:0,dt*.8);
      const k=closed*closed*(3-2*closed);
      roof.visible=k>.002;
      roof.scale.set(1,.07+.93*Math.min(1,k*3),.08+.92*k);
      roof.position.z=-1.29-.19*(1-k);
      roof.rotation.x=-.22*Math.sin(k*pi);
    }
    if(dust!==!!(controls&32)){
      dust=!!(controls&32);
      paint.color.setHex(color);
      if(dust)paint.color.lerp(new T.Color(0x9a8d75),.32);
      paint.roughness=dust?.72:.225;
    }
  }
  update();
  const meter=readout?speed=>{
    readout.visible=speed!=null;
    if(readout.visible)readout.geometry=speedDisplay(Math.min(v.kph,Math.round(Math.abs(speed)*3.6)));
  }:null;
  return {group,update,meter,setParked};
}
