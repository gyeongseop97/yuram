// Real parking footprints (OSM way IDs, ASSET-CREDITS.md). The playable
// bays are a subset, laid out for our cars. Local +u is right, +v inward.
const sites=[
 ["동성로 사일동",886869391,-123.18,1.51,0.956,-0.294,3.5,[1,2,3,4]],
 ["수성못",936202251,2021.9603,4387.6036,-0.9953,0.0964,1.8428,[2,-2,3,4,5,6,-9,-10]],
 ["두류공원",255007593,-3291.78,1958.5405,0.9646,-0.2638,4.8159,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["달구벌대로309길",281242711,-5401.1852,2014.5803,-0.0089,1,5.3262,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["계산성당",687297204,-553.1461,19.729,0.9657,0.2596,2.7442,[2,3,4,5,6,7,8,9]],
 ["동대구역",459132154,3103.0229,-1308.7621,0.2803,0.9599,9.0346,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["교동",1416447685,382.0343,-606.3804,-0.9597,-0.2811,6.1969,[2,3,4,5,6,7,8,9,10]],
 ["대구역",886863487,-33.985,-531.6688,0.1609,-0.987,2.0385,[2,3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["서문시장",631222766,-1164.6149,71.1646,0.987,0.161,8.9958,[2,-2,3,-3,4,-4,5,-5,6,-6]],
 ["경상감영길",525991806,-392.1536,-284.8417,0.1237,0.9923,9.1248,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["동덕로30길",820920711,1270.6829,259.59,0.9723,0.2339,10.3204,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]],
 ["앞산 방면",887424366,-613.3811,4120.6664,0.1547,0.988,6.2118,[2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8,9,-9,10,-10]]
];
export const visitorLots=sites.map(([label,way,x,z,dx,dz,gap,slots])=>{
 const length=Math.hypot(dx,dz);
 dx/=length;dz/=length;
 const angle=Math.atan2(dx,-dz)*180/Math.PI,yaw=Math.atan2(dx,dz);
 const at=(u,v)=>({x:x+dx*v-dz*u,z:z+dz*v+dx*u});
 const bays=slots.map(i=>{
   const side=Math.sign(i),v=(Math.abs(i)-.5)*3.2;
   return {...at(side*6.33,v),side,v,heading:angle+side*90};
 });
 const garage=way===886869391,end=Math.max(...bays.map(b=>b.v))+1.6;
 const sign=at(-3.32,1.2),posts=[sign];
 if(garage)for(const v of [-.6,end+.6])posts.push(at(9.16,v),at(3.64,v));
 return {x,z,angle,yaw,at,way,label,name:label+" 주차장",bays,garage,sign,end,gap,
   posts:posts.map(p=>({...p,w:.35,d:.35,yaw})),entry:at(0,-gap),pin:at(0,3.5),
   local:(a,b)=>({u:dx*(b-z)-dz*(a-x),v:dx*(a-x)+dz*(b-z)})};
});
export function lotAt(x,z){
 for(const lot of visitorLots){
   if(Math.abs(lot.x-x)>36||Math.abs(lot.z-z)>36)continue;
   const {u,v}=lot.local(x,z);
   if(Math.abs(u)<=3.4&&v>=-lot.gap&&v<=lot.end||
      lot.bays.some(b=>Math.abs(u-b.side*6.33)<3&&Math.abs(v-b.v)<=1.6))return lot;
 }
}
export function parkedBay(car){
 const lot=lotAt(car.x,car.z);
 if(!lot)return;
 const {u,v}=lot.local(car.x,car.z);
 if(lot.bays.some(b=>Math.abs(v-b.v)<.86&&Math.abs(u-6.33*b.side)<1.45&&
   Math.abs(Math.sin((car.heading-b.heading)*Math.PI/180))<.44))return lot;
}