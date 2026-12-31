import {coachProfiles,signature} from "./daegu-coachwork.js";
import * as T from "three";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";

const ink=0x111a22,black=0x080e16,rubber=0x232c35,graphite=0x3c4952,
  silver=0xc5d1d4,pale=0xf7eedb,white=0xffffff,steel=0x8d9fa9,bronze=0xd5a569;
const sides=[-1,1],mix=(a,b,t)=>a+(b-a)*t;
const range=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const tiers=[-1,-.962,-.89,-.777,-.671,-.59,-.554,-.43,-.22,0,.22,.43,.554,.59,.671,.777,.89,.962,1];

// All three surfaces use the same datum at the shoulder. z is measured
// along the centreline. At the ends the corners turn back around the tyres.
function sections(v){
  const {gt,W,L,tyre,axle,lip,front,rear,belt}=v,p=coachProfiles[v.line];
  const arch=tyre+(gt?.039:.057);
  function frame(z){
    const gap=Math.abs(Math.abs(z)-axle),forward=z>0;
    const flare=Math.exp(-((gap/(gt?.56:.49))**2));
    const nose=clamp((z-front)/(L-front)),tail=clamp((rear-z)/(L+rear));
    const taper=clamp((Math.abs(z)-axle-arch)/(L-axle-arch));
    // Keep longitudinal samples monotonic even on the shorter cars:
    // the old quadratic sweep doubled back through the wheel arch.
    const bend=taper*(1.13-.13*taper);
    const sweep=Math.min(p?.sweep??(gt?.248:.145),.71*(L-axle-arch)-.075)*bend;
    const w=W-(gt?.046:.033)*(1-flare)-(gt?.053:.04)*taper**2;
    const sill=belt+(p?.kick??(gt?.083:.039))*smooth(p?(-z-.128)/1.71:(-z-.426)/1.42);
    const centre=sill-(p?.drop??(gt?.271:.086))*nose**1.45-(gt?.071:.047)*tail**1.7;
    const crown=centre-.016+flare*(p?.flare??(gt?.048:.022))+nose*(v.line==="apex"?.148:v.coupe?.147:gt?.095:v.line==="peak"?.109:v.line==="evy"?.071:.023)-.05*taper**4;
    const edge=crown-(gt?.08:.068);
    const offset=(u,y)=>sweep*(.39*u**10+.37*u**4+.24*u*u)+bend*
      ((gt||v.coupe?.41:.235)*Math.max(0,y-edge+.096)+.15*Math.max(0,lip+.144-y));
    const xyz=(u,y,x,depth=0)=>[x,y,z+(forward?1:-1)*(depth-.066*bend-offset(u,y))];
    function breadth(y){
      const a=clamp((y-lip)/(edge-lip));
      const scallop=p?((v.line==="evy"?.026:.014)*(1-flare)*Math.exp(-(((a-.38+.111*z)/.146)**2))):0;
      return w-scallop-(gt?.078:.051)*(1-smooth(a*1.74))-.016*Math.sin(Math.PI*a)**2
        +.012*smooth((a-.72)*5)-.048*smooth((y-edge)/(crown-edge));
    }
    function deck(u){
      const t=Math.abs(u);
      const h=mix(centre,crown,smooth((t-.49)/.36))+.023*(1-t*t)
        -.008*Math.exp(-(((t-.555)/.033)**2))+.017*Math.sin(Math.PI*t)*t;
      return xyz(u,h,u*breadth(crown));
    }
    const side=(y,d=0)=>xyz(1,y,breadth(y)+d);
    const face=(u,y,d=.005)=>xyz(u,y,breadth(y)*u,d);
    return {w,sill,centre,edge,crown,deck,side,face,gap};
  }
  return {frame,arch};
}

// Open load bed. The two small painted ledges replace the solid sedan
// deck. All four liner walls meet the lowered floor and rolled steel rim.
function pickupBed(k,v,strip,deck,frame){
  const far=-2.381,near=-.703,floor=.813;
  const inner=deck.filter(r=>r.z>=far&&r.z<=near);
  const lip=z=>frame(z).deck(.79);
  const end=r=>[r[0],r[1]+.011,r[2]];
  const bottom=(x,z)=>[x,floor,z];
  k.paint.add(strip(deck.filter(r=>r.z<=far).map(r=>r.deck)));
  k.paint.add(strip(deck.filter(r=>r.z>=near).map(r=>r.deck)));
  k.detail.add(strip([[bottom(-.661,far),bottom(.661,far)],[bottom(-.661,near),bottom(.661,near)]]),ink);
  for(const z of [near,far]){
    const l=lip(z);
    k.detail.add(strip([[[-l[0],l[1],z],l],[bottom(-.661,z),bottom(.661,z)]]),rubber);
    k.soft(ink,0,l[1]+.013,z,1.49,.035,.054);
  }
  for(let i=-6;i<=6;i++)k.box(graphite,i*.097,floor+.007,(near+far)/2,.031,.017,near-far);
  for(const s of sides){
    k.paint.add(strip(inner.map(({z})=>[.79,.86,.937,1].map(frame(z).deck))),white,0,0,0,s);
    k.detail.add(strip(inner.map(({z})=>[lip(z),bottom(.661,z)])),rubber,0,0,0,s);
    const rail=inner.map(({z})=>{const [x,y,d]=end(lip(z));return [s*x,y,d]});
    k.tube(ink,.026,rail,24);
    k.soft(graphite,s*.628,.887,-1.56,.179,.2,.823);
    k.tube(ink,.042,[[s*.749,1.178,-1.397],[s*.719,1.216,-1.347],[s*.667,1.712,-.826],[s*.642,1.761,-.799]],13);
    k.soft(ink,s*.944,.295,.04,.181,.072,2.035);
    k.soft(steel,s*.983,.329,.04,.095,.019,1.95);
    for(const z of [-2.202,-1.235])k.soft(steel,s*.703,1.071,z,.042,.058,.126);
  }
  k.tube(ink,.046,[[-.736,1.151,-.776],[-.671,1.681,-.795],[-.607,1.753,-.795],[-.51,1.77,-.795],
    [.51,1.77,-.795],[.607,1.753,-.795],[.671,1.681,-.795],[.736,1.151,-.776]],27);
  k.soft(black,0,1.75,-.825,.491,.057,.061);
  k.lens(k.rear,0,1.747,-.857,.434,.025,.013);
}

function lower(k,v,strip,under,frame,arch){
  const {gt,W,L,tyre,lip,front,rear,axle}=v,p=coachProfiles[v.line];
  const steps=k.traffic?14:20,lipSteps=k.traffic?16:24;
  const samples=[-L,L,front,rear,0,.6,-.35,-.87,...(p?.path.map(row=>row[0])??[])];
  if(v.line==="trek")samples.push(-2.381,-.703,-2.17,-1.171,-1.413);
  for(const s of sides){
    for(let i=1;i<8;i++)samples.push(s*mix(axle+arch,L,i/8));
    for(const t of sides)samples.push(s*axle+t*(arch+.002),s*axle+t*(arch+.072));
    for(let i=0;i<=steps;i++)samples.push(s*axle+arch*Math.cos(Math.PI*i/steps));
  }
  const rows=[...new Set(samples)].sort((a,b)=>a-b).map(z=>{
    const f=frame(z),{gap,side,edge,crown}=f;
    const archY=gap>arch+.00001?lip:tyre+Math.sqrt(Math.max(0,arch*arch-gap*gap));
    const start=Math.max(archY,lip+(gt?.059:.115));
    const band=[side(archY,-.213),side(archY,-.059),side(archY,.006),side(start,.002)];
    const panel=[...range(6,t=>side(mix(start,edge,t))),side(mix(edge,crown,.36)),
      side(mix(edge,crown,.82)),side(crown)];
    // Hard crease above the light, then return to the window sill.
    const deck=tiers.map(f.deck);
    return {z,band,panel,deck};
  });
  const inner=p?.base??(gt?.854:.844);
  for(const s of sides){
    k.detail.add(strip(rows.map(r=>r.band)),rubber,0,0,0,s);
    k.paint.add(strip(rows.map(r=>r.panel)),white,0,0,0,s);
    const ledge=rows.filter(r=>r.z>=rear&&r.z<=front);
    k.paint.add(strip(ledge.map(({deck,z})=>[deck.at(-1),deck.at(-2),
      [inner,frame(z).sill,z]])),white,0,0,0,s);
    const rim=p?.arch??(gt?.028:.078),painted=gt||v.coupe||v.line==="retro"||["sedan","g80","bmw"].includes(v.line)||v.line==="peak";
    for(const end of sides){
      const curve=range(lipSteps,t=>{
        const a=Math.PI*t;
        return [[-.008,-.019],[0,.013],[rim*.33,.018],[rim,.004]].map(([d,dx])=>{
          const z=end*axle+(arch+d)*Math.cos(a),y=tyre+(arch+d)*Math.sin(a);
          return frame(z).side(y,dx);
        });
      });
      const leg=row=>row.map(([x,,z],i)=>[Math.min(x,frame(z).side(lip)[0]+(i===0?-.014:.009)),lip,z]);
      curve.unshift(leg(curve[0]));curve.push(leg(curve.at(-1)));
      (painted?k.paint:k.detail).add(strip(curve),painted?white:rubber,0,0,0,s);
      const well=curve.slice(1,-1).map(r=>[[W-.288,r[1][1],r[1][2]],[W-.049,r[1][1],r[1][2]]]);
      k.detail.add(strip(well),black,0,0,0,s);
      k.detail.add(strip(well.slice(0,lipSteps/2+1).map((r,i)=>[r[0],well[lipSteps-i][0]])),black,0,0,0,s);
    }
    const deck=rows.filter(r=>s>0?r.z>=front:r.z<=rear);
    if(v.line==="trek"&&s===-1)pickupBed(k,v,strip,deck,frame);
    else k.paint.add(strip(deck.map(r=>r.deck)));
    const f=frame(s*L);
    const cap=[lip,lip+.059,lip+.115,...range(6,t=>mix(lip+.12,f.edge,t)),mix(f.edge,f.crown,.36),
      mix(f.edge,f.crown,.82)].map(y=>tiers.map(u=>f.face(u,y,0)));
    k.paint.add(strip([...cap,tiers.map(f.deck)]));
    const seam=(z,y)=>{const [x,h,d]=frame(z).side(y,.004);return [s*x,h,d];};
    const seams=p?.seams??(gt?[.761,-.364,-1.328]:[.847,-.414,-1.186]);
    const bottom=lip+(gt?.087:.15);
    for(const z of seams){
      const y=frame(z).sill-.038;
      const coords=z< -axle+arch+.085&&v.capacity!==2?[[z,y],[z+.06,y-.134],[-axle+arch*.81,tyre+.31],[-axle+arch+.088,tyre+.041],[-axle+arch+.116,bottom]]:
        [[z,y],[z-.012,y-.119],[z+(z<-.55?.104:-.031),bottom+.144],[z+(z<-.55?.122:-.065),bottom]];
      const line=coords.slice(1).flatMap(([z,y],i)=>range(4,t=>seam(mix(coords[i][0],z,t),mix(coords[i][1],y,t))).slice(1));
      k.tube(0x43515a,.0055,[seam(...coords[0]),...line],15);
    }
    const limit=axle-arch-.044,rail=[-limit,-limit*.6,0,limit*.6,limit];
    k.detail.add(strip(rail.map(z=>[.012,.044,gt?.076:.124].map((d,j)=>frame(z).side(lip+d,j===1?.058:.018)))),
      ink,0,0,0,s);
    k.tube(p?(v.line==="evy"?rubber:steel):gt?steel:bronze,.01,rail.map(z=>{const q=seam(z,lip+.056);q[0]+=.05*s;return q;}));
    const handles=v.line==="shuttle"?[.063,-.233]:p?seams.slice(1).map(z=>z+.159):[-.231,gt?-1.045:-.937];
    for(const z of handles){
      const y=frame(z).sill-.124,x=frame(z).side(y)[0];
      k.soft(ink,s*(x+.006),y,z,.021,.042,.185);
      k.soft(v.line==="evy"?ink:p||gt?silver:graphite,s*(x+.018),y+.005,z,.016,.026,.154);
    }
    const hood=range(16,t=>{
      const f=frame(mix(front,L-.062,t));
      const [x,y,z]=f.deck(.535+.099*t);
      return [s*x,y+.004,z];
    });
    k.tube(gt?0x647884:0x49563f,.0045,hood,16);
    if(gt){
      const slot=[[.954,.711],[.87,.593],[.839,.46],[.844,.386]].map(([z,y])=>seam(z,y));
      k.tube(ink,.021,slot,11);
      k.tube(silver,.005,slot.map(([x,y,z])=>[x+s*.005,y,z-.026]));
    }
  }
  k.box(black,0,lip+.034,0,W*1.5,.09,L*1.807);
  under(k.detail,W,axle,lip-.011,gt||v.line==="evy"||v.line==="shuttle");
  if(v.line==="shuttle"){
    // Ribbon glazing, recessed door guide and paired sliding-door pulls.
    for(const s of sides){
      const rail=range(12,t=>[.826,.854].map(h=>frame(-.463-1.575*t).side(h,.016)));
      k.detail.add(strip(rail),graphite,0,0,0,s);
      k.tube(steel,.018,range(12,t=>[s*.974,.246,-1.158+t*2.29]),12);
    }
  }
  if(v.line==="rally"){
    // The wing stands on the roof pillars with a visible gap underneath.
    const section=range(12,t=>[(t-.5)*1.52,1.526-.052*(2*t-1)**4,-1.676+.03*(2*t-1)**2]);
    k.detail.add(strip([[-.1,.012],[-.093,.036],[.024,.043],[.114,.028],[.102,.001],[-.1,.012]]
      .map(([z,y])=>section.map(([x,h,d])=>[x,h+y,d+z]))),ink);
    for(const s of sides){
      k.soft(black,s*.637,1.465,-1.652,.064,.141,.19,-.24);
      k.soft(0xc52b24,s*.749,1.516,-1.692,.024,.093,.239);
      k.tube(0xdb2b23,.013,range(8,t=>[s*.901,.201,1.67*(t-.5)]),8);
      for(let i=0;i<3;i++){
        const z=1.314+i*.074;
        k.detail.add(strip([z,z+.045].map(d=>[.185,.414].map(u=>{
          const [x,h,p]=frame(d).deck(u);return [s*x,h+.012,p];
        }))),ink);
      }
    }
    k.lens(k.rear,0,1.541,-1.784,.457,.018,.016);
  }
  if(v.line==="apex"){
    // Louvered engine cover, rear buttresses and a deep side intake.
    const glass=range(11,t=>[-.54,-.43,0,.43,.54].map(u=>{
      const [x,h,p]=frame(-1.45-.658*t).deck(u*(1-.23*t));return [x,h+.016,p];
    }));
    k.detail.add(strip(glass),ink);
    for(let i=0;i<6;i++)k.soft(graphite,0,.973-i*.004,-1.53-i*.097,.831-i*.036,.021,.041,.296);
    for(const s of sides){
      const fin=[[-.602,.644,1.258],[-.854,.691,1.22],[-1.288,.746,1.119],[-1.617,.775,1.036],[-1.873,.786,.961],[-1.965,.762,.89]];
      const ribs=fin.map(([z,x,y])=>[[x-.071,.851,z],[x-.055,y-.046,z],[x-.025,y,z],[x+.024,y+.003,z],[x+.095,y-.076,z],[x+.113,.824,z]]);
      k.paint.add(strip(ribs),white,0,0,0,s);
      k.paint.add(strip([ribs.at(-1),ribs.at(-1).map(([x])=>[x,.78,-1.973])]),white,0,0,0,s);
      const duct=[[-.822,.291,-.685,.349],[-.902,.444,-.533,.543],[-.949,.687,-.414,.65],[-.895,.733,-.473,.698]];
      k.detail.add(strip(duct.map(([z,y,d,h])=>[frame(z).side(y,.017),frame(d).side(h,.018)])),black,0,0,0,s);
      k.tube(graphite,.016,duct.map(([z,y])=>{const [x,h,d]=frame(z).side(y,.026);return [s*x,h,d]}),8);
      k.tube(black,.022,range(8,t=>[s*.973,.184,1.751*(t-.5)]),8);
    }
  }
}

// Each cross-section is shared between the glazing, cant rail and roof.
// The GT cabin sweeps down into its rear haunches. The crossover's aft
// glazing and wiper pivot with the tailgate, independent of the rear seats.
function canopy(k,v,strip,frame){
  const {gt,W,belt,front,rear,roofFront,roofRear,roofY}=v;
  const p=coachProfiles[v.line],base=p?.base??(gt?.854:.844);
  const contrast=v.mini||v.line==="suv"||!p&&!gt,panorama=gt||p?.glassRoof;
  const path=p?p.path:gt?[
    [rear,0,base],[-1.789,1.057,.812],[-1.489,1.247,.769],[-1.194,1.342,.725],
    [roofRear,1.412,.704],[-.654,1.461,.701],[-.35,roofY,.707],[-.078,1.482,.713],
    [.118,1.454,.717],[roofFront,1.40,.724],[.47,1.302,.748],[.723,1.142,.787],
    [.925,.994,.829],[front,0,base]
  ]:[
    [rear,0,base],[-1.878,1.348,.834],[-1.819,1.531,.811],[roofRear,1.649,.801],
    [-1.54,1.686,.792],[-1.125,1.701,.794],[-.43,roofY,.797],[.08,1.702,.793],
    [.387,1.684,.788],[roofFront,1.649,.79],[.654,1.558,.803],[.882,1.293,.853],[front,0,base]
  ];
  const crown=([z,h,w],u)=>{
    const y=h?h-.061*u**4:frame(z).sill+.024*(1-u*u);
    return [u*w,y,z];
  };
  const glassTiers=k.traffic?[-1,-.89,-.67,-.35,0,.35,.67,.89,1]:tiers;
  const top=path.map(row=>glassTiers.map(u=>crown(row,u)));
  const rearIdx=path.findIndex(([z])=>z===roofRear),frontIdx=path.findIndex(([z])=>z===roofFront);
  const wind=top.slice(frontIdx),back=top.slice(0,rearIdx+1);
  if(!k.traffic)k.windshield=wind;
  k.glass.add(strip(wind));
  if(!v.suv)k.glass.add(strip(back));
  else{
    k.hatchGlass=strip(back);k.hatch=parts(T);
    k.hatch.tube(ink,.026,back[0],14);
    if(v.line!=="evy"){
      const [,h,d]=back[1][glassTiers.length>>1];
      k.hatch.tube(ink,.013,[[.236,h-.013,d-.022],[.02,h-.007,d-.019],[-.342,h-.009,d-.015]]);
    }
    for(const s of sides)k.hatch.tube(ink,.031,back.map(r=>r.at(s>0?-1:0)));
  }
  for(const row of [wind[0],wind.at(-1),back.at(-1),...(!v.suv?[back[0]]:[])])k.tube(ink,.023,row,14);
  const roof=top.slice(rearIdx,frontIdx+1);
  const roofPaint=!contrast&&!panorama;
  (roofPaint?k.paint:k.detail).add(strip(roof),roofPaint?white:panorama?0x12202c:pale);
  for(const s of sides){
    const point=(i,t)=>{
      const [z,h,w]=path[i];
      return [mix(base,w,t)+.009*Math.sin(t*Math.PI),mix(frame(z).sill,crown(path[i],1)[1],t),z];
    };
    const edge=path.map(p=>crown(p,s));
    const seal=path.map(([z])=>[s*base,frame(z).sill,z]);
    const limit=p?.pillar??(gt?2:1);
    const panes=path.map((_,i)=>[point(i,0),point(i,.55),point(i,1)]);
    k.windows.add(strip(panes.slice(limit)),white,0,0,0,s);
    (contrast?k.detail:k.paint).add(strip(panes.slice(0,limit+1)),contrast?ink:white,0,0,0,s);
    for(const i of p?p.posts:gt?[6]:[6,4]){
      const half=i===6?.058:.043;
      const column=panes[i].map(([x,y,z],j)=>{
        const slope=-.034*(j-1);
        return [[x+.012,y,z+slope-half],[x+.023,y,z+slope],[x+.012,y,z+slope+half]];
      });
      k.detail.add(strip(column),ink,0,0,0,s);
    }
    // Follow the glass all the way to the rear rail, including its rake.
    const pillar=[0,.55,1].map(t=>{
      const [x,y,z]=point(limit,t);
      const other=point(limit+1,t);
      const portion=contrast?.5:v.line==="peak"?.62-t*.29:v.line==="evy"?.61-t*.39:.12+t*.59;
      return [[x+.004,y,z-.012],[mix(x,other[0],portion)+.01,mix(y,other[1],portion),mix(z,other[2],portion)]];
    });
    (contrast?k.detail:k.paint).add(strip(pillar),contrast?ink:white,0,0,0,s);
    k.tube(ink,.02,seal,18);
    k.tube(v.line==="evy"?black:p||gt?steel:graphite,.009,seal.map(([x,y,z])=>[x+.018*s,y-.012,z]),18);
    k.tube(black,.031,edge,24);
    if(v.line==="evy"||v.line==="peak"){
      // Carry the window kick into the solid rear quarter.
      const pts=panes.slice(limit,limit+3).map(([lo,,hi],i)=>{
        const t=[.83,.147,0][i];
        return [[lo[0]+.015,lo[1]-.011,lo[2]],[mix(lo[0],hi[0],t)+.016,mix(lo[1],hi[1],t),lo[2]]];
      });
      k.paint.add(strip(pts),white,0,0,0,s);
      if(v.line==="evy")k.tube(ink,.013,pts.map(([,q])=>[s*q[0],q[1],q[2]]),6);
    }
    if(!contrast){
      const rail=path.map((p,i)=>{
        const [x,y,z]=point(i,1);
        return [[x+.036,y-.018,z],[x+.044,y+.014,z],[x+.018,y+.044,z],
          [x-.032,y+.053,z],[x-.053,y+.03,z]];
      });
      k.paint.add(strip(rail),white,0,0,0,s);
      k.tube(v.line==="evy"?black:steel,.009,edge.map(([x,y,z])=>[x+s*.033,y-.012,z]),24);
    }else{
      const rim=roof.map(row=>{
        const [x,y,z]=row.at(-1);
        return [[x+.031,y-.031,z],[x+.043,y+.021,z],[x+.02,y+.055,z],
          [x-.045,y+.063,z],[x-.103,y+.036,z]];
      });
      k.detail.add(strip(rim),pale,0,0,0,s);
      if(!p){
      k.soft(ink,s*.617,1.697,-.506,.069,.078,2.041);
      k.tube(graphite,.028,[[s*.617,1.708,-1.505],[s*.617,1.77,-1.334],
        [s*.617,1.774,.251],[s*.617,1.69,.48]],18);
      const fin=[[.872,1.107,-1.875],[.838,1.603,-1.638],[.838,1.603,-1.448],[.871,1.107,-1.687]];
      k.detail.add(strip([[fin[0],fin[3]],[fin[1],fin[2]]]),pale,0,0,0,s);
      }
    }
    if(!p&&!gt){
      k.detail.add(strip([[-1.74,-1.64,-1.54].map(z=>[.842,1.56,z]),
        [-1.68,-1.58,-1.48].map(z=>[.862,1.265,z])]),bronze,0,0,0,s);
    }
    const m=p?.mirror??(gt?.628:.678);
    k.tube(ink,.028,[[s*base,belt,m],[s*(W-.039),belt+.093,m-.048],[s*W,belt+.125,m-.063]]);
    k.soft(black,s*(W+.025),belt+.137,m-.051,.221,.119,.148,0,.13*s,0);
    (contrast?k.detail:k.paint).add(profile(T,[[-.067,.07,.032],[0,.112,.051],[.057,.095,.039],[.092,.051,.018]],
      {axis:"z",sides:14,power:.71}),contrast?pale:white,s*(W+.028),belt+.157,m-.041,1,1,1,0,.13*s);
    k.soft(steel,s*(W+.025),belt+.137,m-.125,.175,.084,.013,0,.13*s,0);
  }
  if(p?.spoiler){
    const row=back.at(-1),d=p.spoiler;
    const wing=[[.06,0],[.08,.037],[-d,.048],[-d,.011],[-.029,-.012]];
    (contrast?k.detail:k.paint).add(strip(wing.map(([dz,dy])=>row.map(([x,y,z])=>[x*1.04,y+dy,z+dz]))),contrast?ink:white);
    k.lens(k.rear,0,row[glassTiers.length>>1][1]+.015,roofRear-d-.007,.598,.024,.023);
  }
  if(v.line==="wagon"||v.line==="suv"||v.line==="peak"){
    for(const s of sides){
      const knots=roof.map((row,i)=>[s*.573,row[glassTiers.length>>1][1]+(i&&i<roof.length-1?(v.line==="peak"?.038:.065):.009),row[0][2]]);
      k.tube(v.line==="suv"?ink:steel,.024,knots,14);
    }
  }
  if(!gt&&!p){
    k.detail.add(strip([wind[0].map(([x,y,z])=>[x,y-.023,z+.015]),
      wind[0].map(([x,y,z])=>[x,y+.026,z+.019]),wind[0].map(([x,y,z])=>[x,y+.043,z-.057]),
      roof[roof.length-2].map(([x,y,z])=>[x,y+.008,z])]),pale);
    k.soft(rubber,0,1.666,-1.778,1.626,.058,.171);
    k.soft(pale,0,1.697,-1.764,1.649,.051,.171);
    k.lens(k.rear,0,1.661,-1.868,.692,.027,.014);
  }
  // Rental drivers have a live centre mirror. A second opaque dummy
  // blocks the low windscreen of the mid-engined coupe.
  if(v.line!=="apex"){
    k.soft(ink,0,roofY-.158,roofFront+.024,.247,.078,.044);
    k.box(steel,0,roofY-.158,roofFront,.212,.062,.009);
  }
}

// A band is a set of horizontal spans in bumper coordinates. Subdivision
// lets the light pipes and vents follow the corner instead of floating in
// front of it. A single positive-X indicator is mirrored by the car rig.
function fascia(k,v,strip,frame){
  const {gt,L,W,belt}=v,indicator=k.traffic?null:parts(T);
  for(const sign of sides){
    const f=frame(sign*L);
    function band(kit,color,span,d=.014,n=span[0][0]===0?6:3){
      const rows=[];
      for(let i=0;i<span.length;i++){
        const [a,b,y,slope=0]=span[i],prev=span[i-1];
        const steps=i?Math.max(1,Math.ceil(Math.abs(y-prev[2])/(k.traffic?.071:.042))):1;
        for(let j=1;j<=steps;j++){
          const l=j/steps;
          const coord=(value,index)=>i?mix(prev[index]??0,value,l):value;
          rows.push(range(k.traffic?Math.max(2,n-1):n,t=>f.face(mix(coord(a,0),coord(b,1),t),coord(y,2)+t*coord(slope,3),d)));
        }
      }
      // Return the outside of each lamp housing to the curved bodywork.
      // This closes the visible gap at a grazing angle without a new mesh.
      if(kit===k.detail&&color===black&&d>=.02&&span.some(row=>row[1]>.89)){
        const rim=rows.map(row=>{
          const [x,y,z]=row.at(-1);
          return [[x,y,z],[x-.012,y,z-sign*(d+.026)]];
        });
        const sidewall=strip(rim);
        for(const s of sides)k.detail.add(sidewall,ink,0,0,0,s);
      }
      const g=strip(rows);
      for(const s of kit===indicator?[1]:sides)kit.add(g,color,0,0,0,s);
    }
    const dark=(shape,d,c=ink)=>band(k.detail,c,shape,d);
    const glow=(shape,d=.035)=>band(sign>0?k.front:k.rear,white,shape,d);
    // Keep a continuous, readable strip below the white/red optics at
    // driving distance. The rear strip is wound opposite to the front.
    const amber=(shape,d=.048)=>{
      if(!indicator)return;
      const [bottom,top]=shape;
      const pad=Math.max(0,.035-(top[2]-bottom[2]))/2;
      bottom[2]-=pad;top[2]+=pad;
      band(indicator,white,shape,d);
    };
    const ridge=(a,b,y,h,slope=0)=>[[a,b,y,slope],[a,b,y+h,slope]];
    const front=sign>0;
    let plate=gt?(front?.371:.554):(front?.578:.713);
    if(v.line){
      plate=signature(k,v,front,{dark,glow,amber,ridge,strip,frame});
    }else if(gt&&front){
      // Split air curtains and four recessed daytime running lights.
      dark([[0,1,.127],[0,1,.165],[0,.888,.184],[0,.65,.225],[0,.569,.321]],.014,black);
      dark([[0,.982,.151],[0,.763,.179],[0,.6,.182]],.025,graphite);
      for(const y of [.218,.256,.294])dark(ridge(.033,.556,y,.008),.024,graphite);
      dark([[.604,.922,.183],[.676,.949,.228],[.767,.966,.363],[.796,.967,.505],
        [.823,.94,.567]],.022,black);
      dark([[.752,.817,.27],[.827,.889,.402],[.838,.882,.531]],.028,graphite);
      dark([[.588,.89,.472,.018],[.514,.978,.526,.006],[.491,.954,.593,.018],
        [.57,.903,.614,.012]],.026,steel);
      dark([[.602,.876,.479,.018],[.535,.95,.526,.009],[.507,.943,.587,.018],
        [.584,.878,.61,.009]],.033,black);
      for(const y of [.507,.563]){
        glow(ridge(.602,.726,y,.022,.008),.042);
        glow(ridge(.776,.903,y+.013,.022,.005),.044);
      }
      amber(ridge(.613,.851,.479,.017,.016),.049);
    }else if(gt){
      dark([[0,1,.128],[0,.992,.236],[0,.897,.261],[0,.715,.367]],.017);
      dark([[0,.627,.16],[0,.566,.291]],.022,black);
      dark([[0,.991,.716,.008],[0,.995,.787,.006],[0,.92,.802]],.022,black);
      glow([[0,.923,.749,.011],[0,.987,.771,.014]]);
      glow([[.702,.884,.733,.002],[.673,.944,.758,.012]]);
      amber(ridge(.664,.94,.717,.015,.004));
      glow(ridge(.723,.9,.292,.022,-.012));
      dark(ridge(0,.698,.84,.009,-.006),.009);
      dark(ridge(0,.102,.664,.014),.009,steel);
      for(const s of sides)for(const x of [.18,.382])k.soft(graphite,s*x,.216,-L+.096,.026,.139,.141,-.219);
    }else if(front){
      dark([[0,.978,.194],[0,1,.251],[0,.997,.392],[0,.851,.477],[0,.744,.471]],.017);
      dark([[0,.688,.202],[0,.764,.238],[0,.689,.273]],.027,steel);
      dark([[0,.37,.351],[0,.596,.501],[0,.556,.747],[0,.418,.843]],.024,bronze);
      dark([[0,.344,.38],[0,.552,.518],[0,.519,.73],[0,.398,.811]],.031,black);
      band(k.paint,white,[[0,.398,.416],[0,.517,.515],[0,.516,.613]],.038);
      for(const y of [.449,.648,.697,.745]){
        dark(ridge(0,y<.49?.371:y>.74?.436:.485,y,.012),.036,graphite);
      }
      dark([[.728,.833,.35],[.783,.952,.389],[.78,.964,.509],[.736,.938,.567]],.026,black);
      dark(ridge(.849,.89,.41,.117),.032,steel);
      dark([[.676,.884,.611],[.582,.967,.676],[.588,.979,.825],[.688,.906,.907]],.022,black);
      glow([[.697,.861,.631],[.626,.942,.698],[.63,.94,.813],[.708,.891,.878]]);
      // The centre of the luminous bezel is masked in the optics material.
      dark([[.71,.849,.665],[.668,.901,.71],[.674,.901,.804],[.724,.867,.846]],.049,ink);
      glow(ridge(.682,.898,.751,.027),.056);
      amber(ridge(.702,.882,.623,.031),.058);
      dark([[0,.051,.882],[0,.161,.895],[0,.167,.914],[0,.025,.904]],.021,steel);
    }else{
      dark([[0,.999,.197],[0,1,.277],[0,.988,.459],[0,.733,.492]],.02);
      dark([[0,.548,.224],[0,.627,.274],[0,.52,.34]],.033,steel);
      dark(ridge(0,.705,.831,.039),.021,black);
      dark([[0,.038,.903],[0,.132,.916],[0,.142,.941],[0,.028,.929]],.021,steel);
      dark([[.684,.877,.558],[.653,.978,.605],[.659,.976,.973],[.752,.944,1.014]],.021,black);
      glow([[.763,.875,.59],[.691,.926,.655],[.706,.929,.929],[.773,.886,.981]]);
      dark([[.772,.842,.643],[.744,.884,.689],[.753,.886,.907],[.783,.853,.938]],.047,black);
      for(const y of [.681,.788,.886])glow(ridge(.768,.872,y,.026,-.039),.058);
      amber(ridge(.696,.936,.623,.03));
      glow(ridge(.714,.923,.352,.025,.014));
    }
    // Short, recessed plate with a small coloured province band.
    const depth=gt&&front?.037:.047;
    k.soft(ink,0,plate,sign*(L+depth-.087),.489,.124,.052);
    k.box(gt?0xb3e8f1:pale,0,plate,sign*(L+depth-.058),.46,.098,.012);
    k.box(0x24709e,-sign*.211,plate,sign*(L+depth-.05),.037,.096,.005);
    for(const j of [-3,-2,-1,0,1,2,3])k.box(ink,sign*(.019+j*.051),plate,sign*(L+depth-.048),j===-1?.031:.018,.052,.004);
  }
  if(!indicator)return;
  const m=coachProfiles[v.line]?.mirror??(gt?.628:.678);
  // Wrap the mirror's leading lip out to the flank without floating in
  // front of the housing. Both strips and the repeater share one draw.
  const path=[[-.042,.037],[.035,.036],[.093,.022],[.128,.004],[.146,-.026],[.147,-.073],[.135,-.106]];
  indicator.add(strip(path.map(([x,z])=>[[W+x,belt+.108,m+z],[W+x,belt+.138,m+z]])),white);
  k.indicators=indicator.finish();
}

export function touringBody(k,v,strip,under){
  const {frame,arch}=sections(v);
  lower(k,v,strip,under,frame,arch);
  canopy(k,v,strip,frame);
  fascia(k,v,strip,frame);
}

// Directional cut facets with a recessed dark barrel, brake disc and hub.
export function touringSpokes(kit,gt,r){
  // The opaque rim conceals the inner barrel. Two flat discs give the
  // brake and the recess their contrasting faces without hidden caps.
  kit.add(new T.CircleGeometry(r*.96,24),black,.11,0,0,1,1,1,0,Math.PI/2);
  kit.add(new T.CircleGeometry(r*.764,20),graphite,.114,0,0,1,1,1,0,Math.PI/2);
  const blade=gt?[[.051,-.036],[r*.78,-.076],[r*.957,-.049],[r*.974,.048],[r*.821,.072],[.062,.027]]:
    [[.042,-.026],[.196,-.077],[r*.975,-.059],[r*.96,.023],[.189,.047],[.046,.026]];
  const shape=new T.Shape(blade.map(([y,z])=>new T.Vector2(-z,y)));
  const fin=new T.ExtrudeGeometry(shape,{depth:.012,bevelEnabled:false});
  fin.rotateY(Math.PI/2);
  const bolt=new T.BoxGeometry(),count=gt?5:6;
  for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count;
    kit.add(fin,gt?0x455363:bronze,.115,0,0,1,1,gt?1:1.164,a);
    for(const side of sides){
      const b=a+.168*side;
      kit.add(bolt,gt?silver:ink,.13,r*.571*Math.cos(b),r*.571*Math.sin(b),.014,r*.762,gt?.023:.017,b+side*.144);
    }
    kit.add(bolt,silver,.139,.047*Math.cos(a),.047*Math.sin(a),.011,.011,.011,a);
  }
  fin.dispose();bolt.dispose();
}

// One unlit speed readout, only visible inside the moving car's cabin.
// Cache the few quads for each integer speed, with no canvas texture upload.
const readings=new Map();
const segments=[63,6,91,79,102,109,125,7,127,111];
export function speedDisplay(kph){
  if(readings.has(kph))return readings.get(kph);
  const coords=[],indices=[],digits=String(kph);
  const bars=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]];
  for(let i=0;i<digits.length;i++)bars.forEach(([a,b],bit)=>{
    if(!(segments[digits[i]]&(1<<bit)))return;
    const x=((digits.length-1)/2-i)*.035-a*.011,y=b*.021;
    const w=a?.0025:.01,h=a?.009:.0025,n=coords.length/3;
    coords.push(x-w,y-h,0,x-w,y+h,0,x+w,y+h,0,x+w,y-h,0);
    indices.push(n,n+1,n+2,n+2,n+3,n);
  });
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(coords,3));
  g.setIndex(indices);readings.set(kph,g);
  return g;
}
