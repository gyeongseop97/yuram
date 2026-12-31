// A pan belongs to the current visit, never to a saved inventory. Both the
// action prompt and the host's server use this same timeline.
export const portions=4;
export function panState(meal,now){
  if(!meal||now-meal.began>=120000)return "empty";
  if(!meal.turned)return now-meal.began>=4000?"turn":"bake";
  if(now-meal.turned<3000)return "brown";
  const count=Object.keys(meal.served).length;
  if(count>=portions)return now-Math.max(...Object.values(meal.served))<2400?"done":"empty";
  return "ready"+(portions-count);
}
export function tableAction(p,table,meal,now,id){
  if(!table||p.moving||p.seat||Math.hypot(p.x-table.x,p.z-table.z)>1.55)return null;
  const state=panState(meal,now),began=meal?.began??0;
  if(state==="empty")return {action:"cook",began,label:"호떡 굽기"};
  if(state==="turn")return {action:"turn",began,label:"뒤집기"};
  if(state==="bake"||state==="brown"){
    const until=state==="bake"?meal.began+4000:meal.turned+3000;
    return {label:"굽는 중 · "+Math.ceil((until-now)/1000)+"초"};
  }
  if(state==="done")return {label:"잘 먹었습니다!"};
  const left=state.slice(-1);
  if(meal.served[id])return {label:"친구 몫 · "+left+"개"};
  return {action:"eat",began,label:"호떡 먹기 · "+left+"개"};
}
