import {cycle,leveePaths} from "./daegu-levee.js";
import {wetWest} from "./daegu-water.js";
import {surfaceAt} from "./daegu-art-grid.js";
const shift=p=>[p.x+12000,p.z-3000];
const outer=cycle.points.slice(0,34).map(shift),toe=leveePaths[0].points.map(shift);
const apron=[[360,154],[375,144],[411,151],[443,180],[458,196],[431,202],[427,235],[438,251],[448,275],[436,291],[405,240],[389,182]];
const plaza=[[415,255],[435,264],[445,298],[452,319],[472,328],[474,348],[455,357],[474,385],[462,391],[416,345],[436,327]];
const foreland=[[78,52],[133,92],[196,149],[263,223],[321,275],[439,393],[482,432],[544,428],[585,396],[593,347],[567,302],[573,243],[682,334],[671,500],[537,533],[361,490],[120,374],[34,181]];
const sections=leveePaths.filter(r=>r.finish!=="granite").map(r=>({width:r.width,p:r.points.map(shift),stone:r.finish==="stone"}));
export function riverPaving(g,u,v,s,tile){
  const x0=u+12000,z0=v-3000;
  g.save();g.setTransform(s,0,0,s,-x0*s,-z0*s);
  function path(p){
    g.beginPath();g.moveTo(...p[0]);
    for(let i=1;i<p.length;i++)g.lineTo(...p[i]);
  }
  function fill(p,c){
    path(p);g.closePath();g.fillStyle=c;g.fill();
  }
  function stripe(p,w,c){
    path(p);g.lineWidth=w;g.strokeStyle=c;g.stroke();
  }
  // Soft darker grasses and mixed reeds on the lower bench.
  fill(foreland,"#889c60");
  stripe(toe,25,"#879b57");
  stripe(outer,27,"#7ba251");
  stripe(outer,14,"#98b66b");
  if(s>1){
    for(let i=0;i<220;i++){
      const x=x0+((i*67.07)%144),z=z0+(i*13.99)%144;
      if(x<90||z<150||z<x-44||z>470)continue;
      g.fillStyle=i%2?"#e6bd7244":"#466d3836";g.beginPath();g.ellipse(x,z,1.6+i%4,.96,i*.83,0,Math.PI*2);g.fill();
    }
  }
  for(const {width,p,stone} of sections){
    stripe(p,width+.38,stone?"#959486":"#96855d");stripe(p,width,stone?"#c2bba5":"#ceb686");
    if(!stone)stripe(p,.34,"#c0ab78");
  }
  const granite="#d2d0be";
  for(const polygon of [apron,plaza])fill(polygon,granite);
  for(const l of tile.roads){
    if(l.road.finish!=="granite")continue;
    const p=[shift(l.a),shift(l.b)];stripe(p,l.width+.32,"#a8a695");stripe(p,l.width,granite);
  }
  // The fan at the main gate spreads into two separate pavements.
  const walk=[[278,83],[329,126],[360,151],[380,172],[392,198],[414,260],[438,318],[458,360],[465,382],[461,389]];
  stripe(walk,9.7,granite);
  stripe(walk,1.92,"#9c7d78");stripe(walk,1.23,"#d3b5a0");
  stripe([[404,156],[420,190],[420,241],[425,266]],5.5,granite);
  stripe([[404,156],[420,190],[420,241],[425,266]],.68,"#a18a82");
  g.fillStyle="#868d89";g.beginPath();g.ellipse(408,216,6.8,25,-.22,0,Math.PI*2);g.fill();
  stripe(outer,8.25,"#d3d2bf");stripe(outer,7.7,"#454c4b");stripe(outer,7.33,"#747d79");
  g.setLineDash([3,3]);stripe(outer,.126,"#f9d693");g.setLineDash([]);
  if(s>=1.45){
    for(const i of [0,4,6,8,21,25,31]){
      const [x,z]=outer[i],[X,Z]=outer[i+1];
      g.save();g.translate(x,z);g.rotate(Math.atan2(Z-z,X-x));
      g.fillStyle="#edece4";
      for(let j=-3.15;j<3.5;j+=.84)g.fillRect(-1.62,j-.21,3.24,.43);
      for(const sign of [-1,1])g.fillRect(2.9*sign,-3.47,.26,6.94);
      g.restore();
    }
  }
  g.restore();
}
function samples(p,step,run){
  let next=step*.41,index=0;
  for(let j=1;j<p.length;j++){
    const [x,z]=p[j-1],dx=p[j][0]-x,dz=p[j][1]-z,len=Math.hypot(dx,dz);
    for(;next<len;next+=step)run(x+dx*next/len,z+dz*next/len,-dz/len,dx/len,index++);
    next-=len;
  }
}
function clear(x,z,r){
  for(const {p,width} of sections){
    for(let j=1;j<p.length;j++){
      const [u,v]=p[j-1],dx=p[j][0]-u,dz=p[j][1]-v;
      const t=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
      if((x-u-dx*t)**2+(z-v-dz*t)**2<(r+width*.5)**2)return false;
    }
  }
  return true;
}
export function leveeObjects(k,item){
  // Bucket scenery by 112 m. Only the current short section of embankment
  // needs foreground detail. Each bucket shares materials with the city.
  const bins=new Map();
  function add(x,z,make){
    const X=x-12000,Z=z+3000;
    if(wetWest(X,Z))return;
    const i=Math.floor(x/112),j=Math.floor(z/112),id=i*100+j;
    if(!bins.has(id))bins.set(id,{x:i*112+56-12000,z:j*112+3056,list:[]});
    bins.get(id).list.push(()=>make(X,Z,surfaceAt(X,Z)));
  }
  samples(outer,8.4,(x,z,n,m,i)=>{
    const u=x+n*5.06,v=z+m*5.06;
    if(!clear(u,v,1.45))return;
    if(i%4===2){
      add(u,v,(X,Z)=>{
        const f=k.frame(X,Z,Math.atan2(-m,n));
        f.mass(0,2.88,0,.1,5.83,.1,0x45575d);
        f.pole(0,.45,0,.117,.94,0x263840);
        f.beam([0,5.68,0],[-1.31,6.14,0],.063,0x56696b);
        f.box(-1.49,6.13,0,.86,.129,.339,0x293945);
        f.lamp(-1.5,6.05,0,.69,.042,.28,0xffefbf);
      });
    }else if(i%4===0&&x<411||x>522&&z<307){
      add(u,v,(X,Z)=>k.tree(X,Z,4.8+(i%5)*.42,"cloud",i%2?"olive":"deep",3.7));
    }else if(i%3===0){
      add(u,v,(X,Z,h)=>k.shrub(X,h,Z,.71,"olive"));
    }
  });
  samples(toe,4.35,(x,z,n,m,i)=>{
    const d=3+i%7*2.14;
    const u=x+d*n,v=z+d*m;
    if(!clear(u,v,1.45))return;
    add(u,v,(X,Z,h)=>{
      if(i%11===1)k.tree(X,Z,3.4+(i%4)*.6,"branchy",i%2?"olive":"deep",3.9);
      else if(i%3===0)k.shrub(X,h,Z,1.3+.19*(i%7),i%2?"olive":"fresh");
      const f=k.frame(X,Z,i*1.75);
      for(let j=-2;j<=2;j++){
        const r=.45+.44*Math.abs(Math.sin(i+j*44));
        f.box(j*.17,r*.31,j*.09,.092,r,.072,(i+j)%2?0xac9b55:0x878845,0,-.17,.2*j);
        f.box(j*.17*(1-r),r*.79,j*.116,.067,.19,.055,0xe3c484,0,-.17,.2*j);
      }
    });
  });
  // Two rows at the edge of the Hope Forest, not across the paved axis.
  for(let row=0;row<3;row++)for(let j=0;j<16;j++){
    const x=245+j*8.5+row*7,z=155+j*8.4-row*5;
    if(x-z>104||z<159||z>286)continue;
    add(x,z,(X,Z)=>k.tree(X,Z,6.3+(j%5)*.64,j%2?"cloud":"branchy",j%4?"deep":"olive",5));
  }
  for(const {x,z,list} of bins.values())item(x,z,365,()=>{for(const fn of list)fn();});
}
