// Three visitors leave the station together, take photos at a shared stop,
// then retrace the same walkable path for their next train. A bounded search
// runs once per stopover and is shared by all three walkers.
function tour(nodes,home,seed,isPortal){
 const parent=new Map([[home,null]]),queue=[home],length=new Map([[home,0]]);
 let last=home,best=8;
 for(let i=0;i<queue.length&&i<175;i++){
  const at=queue[i],a=nodes[at];
  for(const id of a[2]){
   const b=nodes[id];
   if(parent.has(id)||isPortal(at,id)||["stairs","water","bus","deckSeat","table"].includes(b[3]))continue;
   const step=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const metres=length.get(at)+step;
   if(step<.01||metres>294)continue;
   parent.set(id,at);length.set(id,metres);queue.push(id);
   const score=metres+((Math.imul(id+37,seed)>>>10)%37)+(b[3]==="photo"?90:b[3]==="snack"?40:0);
   if(metres>8&&score>best){last=id;best=score;}
  }
 }
 if(last===home)return null;
 const points=[];
 for(let at=last;at!=null;at=parent.get(at))points.push({at,d:length.get(at)});
 return {points:points.reverse(),total:length.get(last)};
}

export function groupTrip(nodes,leader,person,epoch,t,isPortal){
 if(leader.visit!==epoch){
  leader.visit=epoch;
  let home=leader.gate??leader.home;
  const seed=(leader.seed^Math.imul(epoch,2654435761))>>>0;
  // Station hubs made only of transit links start at a served stop rather
  // than walking the straight-line distance from the station through roads.
  const links=nodes[home][2];
  if(links.length&&links.every(to=>isPortal(home,to))){
   // Some bus bays only lead straight back to the station. Try the next
   // served stop, using the same order for every member and late joiner.
   leader.tour=null;
   for(let i=0;!leader.tour&&i<links.length;i++){
    leader.tour=tour(nodes,links[(seed+i)%links.length],seed,isPortal);
   }
  }else leader.tour=tour(nodes,home,seed,isPortal);
 }
 if(!leader.tour)return null;
 const {points,total}=leader.tour;
 const rank=Math.floor(person.serial/4),gap=1.04*rank;
 const laps=Math.max(1,Math.floor(596/(2*total/1.38+47)));
 const span=596/laps,age=(t-2)%span,mid=span*.5,back=age>mid;
 const edgeTime=Math.min(age,span-age);
 const start=2.08-gap,target=total-gap,speed=(total-2.08)/(mid-18);
 const d=Math.min(target,start+edgeTime*speed);
 let j=1;
 while(j<points.length-1&&points[j].d<d)j++;
 const from=points[j-1],to=points[j],a=nodes[from.at],b=nodes[to.at];
 const u=(d-from.d)/(to.d-from.d),moving=d>start&&d<target;
 const facing=moving?back:d===target?rank===0:rank!==0;
 const heading=Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+(facing?180:0);
 const leg={a:from.at,b:moving?to.at:from.at,action:moving?"walk":"photo",heading,
   lastDrink:-Infinity,glasses:0,group:true};
 return {leg,a,b,x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,age:age+rank,time:t};
}
