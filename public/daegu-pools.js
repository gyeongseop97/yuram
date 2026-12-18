// One local frame for the painted deck, pool edges, slide channels and swimmers.
export const parkAngle=.676;
const c=Math.cos(parkAngle),s=Math.sin(parkAngle);
export function parkPoint(u,v){return {x:-2998+c*u+s*v,z:2488-s*u+c*v};}
export function parkCoords(x,z){return {u:c*(x+2998)-s*(z-2488),v:s*(x+2998)+c*(z-2488)};}
export const poolSurface=.43;
export const basin=(u,v)=>Math.abs(u-33)<26&&Math.abs(v)<18?"lanes":((u+30)/24)**2+(v/25)**2<1?"lagoon":null;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function nearestWater(u,v){
  const laneDistance=Math.hypot(u-clamp(u,7,59),v-clamp(v,-18,18));
  const radius=Math.hypot((u+30)/24,v/25);
  const edgeDistance=Math.max(0,(radius-1)*24);
  return edgeDistance<laneDistance?{pool:"lagoon",distance:edgeDistance,angle:Math.atan2(v/25,(u+30)/24)}:
    {pool:"lanes",distance:laneDistance};
}
export function swimLimit(pool,u,v){
  if(pool==="lanes")return {u:clamp(u,7.6,58.4),v:clamp(v,-17.43,17.43)};
  // Keep clear of the slide tower and the outside curb.
  const a=Math.atan2(v/24.35,(u+30)/23.35);
  const r=clamp(Math.hypot((u+30)/23.35,v/24.35),.17,1);
  return {u:-30+Math.cos(a)*23.35*r,v:Math.sin(a)*24.35*r};
}
export function leavePool(pool,u,v){
  if(pool==="lagoon"){
    const a=Math.atan2(v/25,(u+30)/24);
    return parkPoint(-30+25.45*Math.cos(a),26.45*Math.sin(a));
  }
  const x=u-33;
  if(26-Math.abs(x)<18-Math.abs(v))return parkPoint(x>0?60.62:5.38,v);
  return parkPoint(u,v>0?19.45:-19.45);
}
export function chute(t,side){
  const a=t*Math.PI*2.36,r=3+14*t;
  const u=-30+side*r*Math.cos(a),v=side*r*Math.sin(a);
  return {u,v,h:8.8-8.56*t,...parkPoint(u,v)};
}
export function slidePose(ms,side){
  const t=clamp(ms/5700,0,1),u=t*(.56+.44*t);
  const p=chute(u,side),q=chute(u+.0001,side);
  return {...p,heading:(Math.atan2(q.x-p.x,p.z-q.z)*180/Math.PI+360)%360,done:t>=1};
}
