import {roadLines} from "./daegu-geography.js";
import {lake} from "./daegu-water.js";

// Same mapped walkway as pedestrian navigation, including the 16 m bend
// around the east outlet. Local directions: path tangent, landward normal.
export const lakeLoop=roadLines.find(r=>r.kind==="walk"&&r.points[0].x===2344.9&&r.points[0].z===4492.3).points;
const sections=lakeLoop.slice(1).map((b,i)=>{
  const a=lakeLoop[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  const nx=-dz/len,nz=dx/len;
  return {a,b,nx,nz,len,angle:Math.atan2(dz,dx),
    at:(t,offset)=>({x:a.x+dx*t+nx*offset,z:a.z+dz*t+nz*offset})};
});
const lots=[
  // Entrances along the service lanes off Muhak-ro and Yonghak-ro.
  [1968.5,4400.25,-.08,20], [1897.8,4760,.019,11], [1940,4769,-.018,10],
  [1479,4532,Math.PI/2,21]
];
export function onBank(x,z){
  return x>1595&&x<2412&&z>4430&&z<4805;
}

export function paintLake(g,tile,u,v,scale){
  if(Math.abs(tile.x-lake.x)>769||Math.abs(tile.z-lake.z)>342)return;
  g.save();g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
  g.globalCompositeOperation="source-atop";
  g.lineCap="round";g.lineJoin="round";
  function strip(a,b,offset,w,c){
    g.beginPath();
    for(let i=a;i<=b;i++){
      const s=sections[i],p=s.at(0,offset),q=s.at(1,offset);
      if(i===a)g.moveTo(p.x,p.z);else g.lineTo(p.x,p.z);
      g.lineTo(q.x,q.z);
    }
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  // Inner bank of compacted sand. Slender stone bands mark the walking
  // circuit independently of the outer cycle/maintenance lanes.
  strip(0,40,0,4.94,"#ab947c");
  strip(0,40,0,4.57,"#dfcba9");
  strip(0,3,-5.57,13.34,"#d4b994");
  strip(0,3,-5.56,12.55,"#dac29d");
  strip(0,3,1.44,.24,"#f2dfb9");
  strip(0,3,-.46,.11,"#c3a985");
  strip(4,10,-3.71,9.94,"#ceb995");
  strip(4,10,-3.71,9.43,"#dcc7a3");
  // Deck follows the water line. Use the actual surveyed recesses of the
  // central terrace as a mask, leaving the water outside them uncovered.
  g.beginPath();
  for(const {x,z} of lake.points)g.lineTo(x,z);
  g.closePath();g.strokeStyle="#9a7052";g.lineWidth=3.14;g.stroke();
  g.strokeStyle="#664536";g.lineWidth=.54;g.stroke();
  for(const [a,b] of [[13,19],[29,36]]){
    strip(a,b,0,4.8,"#715040");strip(a,b,0,4.41,"#ac8361");
    if(scale>=3){
      g.save();g.lineCap="butt";g.setLineDash([.077,.38]);strip(a,b,0,4.4,"#74533e");g.restore();
      for(const side of [-1,1])strip(a,b,side*1.994,.094,"#e4bc84");
    }
  }
  g.save();g.translate(2025,4480);g.rotate(.031);
  g.fillStyle="#a87e62";g.fillRect(-15,-4,30,31);
  if(scale>=3){
    g.fillStyle="#72503b";
    for(let j=-4;j<27;j+=.36)g.fillRect(-15,j,30,.083);
    for(let j=-15;j<=15;j+=3)g.fillRect(j,-4,.057,31);
  }
  g.restore();
  // West park paths and the north performance plaza.
  g.fillStyle="#c6a279";g.fillRect(1389,4499,78,62);
  g.fillStyle="#e3cea9";g.fillRect(1390,4500,76,60);
  g.fillRect(1465,4528,12,5);g.fillRect(1360,4528,31,5);
  for(const [x,z,r] of [[1414,4519,11],[1445,4542,13]]){
    for(const [radius,c] of [[r,"#bc735b"],[r-.77,"#f0d9aa"],[r-1.37,"#e6b98d"]]){
      g.fillStyle=c;g.beginPath();g.arc(x,z,radius,0,Math.PI*2);g.fill();
    }
  }
  g.save();g.translate(1855,4458);g.rotate(.058);
  g.beginPath();g.arc(0,3.8,20.54,Math.PI,2*Math.PI);
  g.fillStyle="#d7c6ae";g.fill();
  for(let i=0;i<5;i++){
    g.beginPath();g.arc(0,3.8,20-i*1.36,Math.PI,2*Math.PI);
    g.lineWidth=.427;g.strokeStyle="#b69d84";g.stroke();
  }
  g.fillStyle="#986646";g.fillRect(-9,5.73,18,7.65);
  if(scale>=3)for(let j=0;j<23;j++){
    g.fillStyle="#73482f";g.fillRect(-9,5.73+j*.332,18,.061);
  }
  g.restore();
  // Round pedestrian plaza north of the eastern end.
  for(const [radius,color] of [[19.2,"#c5ae91"],[18.63,"#ead8b5"],[15.84,"#ac8972"],[15.25,"#d8c6ad"],[7,"#c19e84"],[6.66,"#d2b799"]]){
    g.beginPath();g.arc(2275.75,4444.25,radius,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  for(const [x,z,angle,n] of lots){
    const w=2.53*n;g.save();g.translate(x,z);g.rotate(angle);
    g.fillStyle="#75787b";g.fillRect(-w/2-.45,-9.02,w+.9,18.04);
    if(scale>=1.5){
      for(const s of [-1,1]){
        g.fillStyle="#e6e5d9";
        g.fillRect(-w/2,s*8.6,w,.12);
        for(let i=0;i<=n;i++)g.fillRect(-w/2+i*2.53,3.6*s,.119,5*s);
        g.fillStyle="#f3b949";
        for(let i=0;i<n;i++)g.fillRect(-w/2+i*2.53+.51,s*7.82,1.52,.175);
      }
      for(let j=-w/2+5;j<w/2-1;j+=12){
        g.fillStyle="#fff5d7";g.beginPath();g.moveTo(j,0);g.lineTo(j-1.1,-.65);
        g.lineTo(j-1.1,.65);g.fill();g.fillRect(j-2.84,-.145,2,.29);
      }
    }
    g.restore();
  }
  // Crossings connecting cafés to the promenade.
  for(const [x,z,angle] of [[1889.2,4729.1,-.025],[2049,4736.2,.25],[2402.4,4666,1.54],[2376.3,4558.8,1.09]]){
    g.save();g.translate(x,z);g.rotate(angle);g.fillStyle="#eeeee6";
    for(let i=-3;i<=3;i++)g.fillRect(-1.52,.696*i-.2,3.04,.4);
    g.restore();
  }
  g.restore();
}

export function bankSites(add){
  let n=0;
  for(const [i,s] of sections.entries()){
    // The existing reference lamps and trees cover the eastern half.
    const north=i<=3,count=Math.floor(s.len/(north?9.3:8.33));
    for(let j=0;j<count;j++){
      const t=(j+.52)/count,p=s.at(t,north?3.88:4.16);
      if(north&&(p.x>1985||Math.abs(p.x-1855)<20.5))continue;
      add(p,0,0,"canopy",0,++n);
      if(n%3!==0)add(p,.74*s.nz,-.74*s.nx,"shrub",0,n);
      if(j%3===0)add(s.at((j+.1)/count,2.86),0,0,north?"arcLamp":"parkLight",-s.angle+Math.PI,n);
      if(j%8===4)add(s.at((j+.12)/count,-2.81),0,0,"rescue",-s.angle,n);
    }
  }
  for(let j=0;j<20;j++){
    const a=Math.PI*j/10,p={x:2275.75+20.22*Math.sin(a),z:4444.25+20.22*Math.cos(a)};
    add(p,0,0,j%4?"canopy":"parkLight",a+Math.PI,j);
    if(j%3!==0)add(p,Math.sin(a)*1.94,Math.cos(a)*1.94,"shrub",a,j);
  }
  for(const [x,z,angle,n] of lots){
    const d=1.265*n-.31;
    add({x,z},-d*Math.cos(angle)-8.95*Math.sin(angle),-d*Math.sin(angle)+8.95*Math.cos(angle),"parking",Math.PI-angle);
  }
  // Wooded south slope, gaps around the existing buildings and service
  // roads are tested again per tile, at the final sampled ground height.
  for(let i=0;i<65;i++)for(let j=0;j<5;j++){
    const x=1628.1+i*10.3+Math.cos(42*i+j*15)*3.84;
    const z=4769.5-.079*(x-1640)+Math.max(x-1910,0)*.386+j*10.35+Math.sin(i*13.24+j)*3.84;
    if((x>1874&&x<2100&&j<3)||(x>2190&&j<4))continue;
    add({x,z},0,0,"canopy",0,i+j);
  }
  for(let i=0;i<55;i++){
    const x=1725+i*10.5,z=4436+.059*(x-1725)+Math.sin(i*8)*5;
    if(x>1930&&x<2051||x>2250||Math.abs(x-1855)<22)continue;
    add({x,z},0,0,"canopy",0,i);
  }
  for(let i=0;i<9;i++)for(const s of [-1,1]){
    add({x:1394+i*8.6,z:4530+s*32.15},0,0,"canopy",0,i);
    add({x:1396+i*8.6,z:4530+s*31.42},0,0,"shrub",0,i);
  }
}
