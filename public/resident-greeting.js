import {interiorAt} from "./interior-layout.js";

// A wave is a personal interaction, not a networked change in the route.
// Keep a bounded notebook per local character, never persist room/session IDs.
const day=86_400_000;
let localId,bookKey,book=new Map();
function notebook(player){
 if(!player?.id||player.id==="preview")return;
 if(player.id!==localId){
  localId=player.id;bookKey=null;book=new Map();
  try{
   const name=player.nickname||localStorage.getItem("jeongdong-nickname");
   if(!name)return;
   bookKey="yuram-neighbors:"+name;
   const saved=JSON.parse(localStorage.getItem(bookKey));
   if(Array.isArray(saved))for(const [id,count,last] of saved.slice(-128)){
    if(typeof id==="string"&&Number.isInteger(count)&&count>0&&count<=20&&Number.isFinite(last))
     book.set(id,{count,last});
   }
  }catch{} // Storage may be disabled.
 }
 return bookKey&&book;
}
function remember(id,entry){
 if(!bookKey)return;
 book.delete(id);book.set(id,entry);
 if(book.size>128)book.delete(book.keys().next().value);
 try{localStorage.setItem(bookKey,JSON.stringify(Array.from(book,([key,v])=>[key,v.count,v.last])));}catch{}
}
function hello(person,n,again){
 const p=person.profile;
 if(n>=4)return p?.hobby==="사진"?"오늘도 사진 찍으러 왔어?":p?.personality==="활발"?"오늘도 신나게 놀자!":"왔구나! 보고 싶었어.";
 if(n>1||again)return p?.personality==="차분"?"오랜만이에요. 잘 지냈어요?":"또 만났네요!";
 return p?.personality==="사교적"?p.name+"예요. 반가워요!":"안녕하세요!";
}

export function replyToWave(resident,pose,players,clock){
 if(pose.bus||pose.bike||pose.bikeRide||pose.item||pose.carried||pose.mounting||pose.deckSeat||pose.coast?.deckSeat||
    (pose.coast&&!["walk","deck"].includes(pose.coast.mode))||["churchPrayer","templeBow"].includes(pose.gesture?.kind))return;
 const me=players[0],saved=pose.id&&notebook(me);
 const known=saved?.get(pose.id);
 if(known&&clock-known.last>30*day)saved.delete(pose.id);
 if(known&&clock>=known.last&&clock-known.last<=30*day&&
    !resident.friends?.has(me.id)){
  (resident.friends??=new Map()).set(me.id,{id:me.id,count:known.count,last:known.last,after:known.last+60000,away:true});
 }
 let latest=resident.greeting;
 for(const p of players){
  const at=p.gesture?.kind==="wave"?p.gesture.at:p.wave;
  if(!at||at<= (latest?.at??0)||clock-at<0||clock-at>1200||Math.hypot(p.x-pose.x,p.y-pose.y)>4.5)continue;
  if(interiorAt(p.x,p.y)!==interiorAt(pose.x,pose.y))continue;
  if((p.coast?.mode==="deck"||pose.coast?.mode==="deck")&&
     (p.coast?.mode!==pose.coast?.mode||Math.abs((p.coast.floor??0)-(pose.coast.floor??0))>1))continue;
  latest=resident.greeting={at,x:p.x,y:p.y};
  if(p.id){
   const friends=resident.friends??=new Map(),prev=friends.get(p.id);
   const count=Math.min(20,(prev?.count??0)+Number(!prev||at-prev.last>=45000));
   const last=count===prev?.count?prev.last:at;
   const entry={id:p.id,count,last,after:clock+60000,away:false,seen:clock};
   friends.delete(p.id);friends.set(p.id,entry);
   if(friends.size>12)friends.delete(friends.keys().next().value);
   if(p===me&&saved&&last===at)remember(pose.id,{count,last});
   resident.friend=entry;
   latest.text=hello(resident,count,false);
   latest.count=count;
  }
 }
 if(resident.friends)for(const friend of resident.friends.values()){
  const peer=players.find(p=>p.id===friend.id);
  const gap=peer?Math.hypot(peer.x-pose.x,peer.y-pose.y):Infinity;
  if(gap>14||clock-friend.seen>10000)friend.away=true;
  friend.seen=clock;
  if(friend.away&&clock>=friend.after&&(!latest||clock-latest.at>4000)&&gap<5&&
     interiorAt(peer.x,peer.y)===interiorAt(pose.x,pose.y)&&(!pose.coast||pose.coast.mode==="walk")&&
     (!peer.coast||peer.coast.mode==="walk")&&!peer.bus&&!peer.daeguRide){
   latest=resident.greeting={at:clock,x:peer.x,y:peer.y,count:friend.count,text:hello(resident,friend.count,true)};
   resident.friend=friend;friend.away=false;friend.after=clock+90000;
  }
 }
 if(!latest)return;
 const elapsed=clock-latest.at-360;
 if(elapsed<0||elapsed>=2350)return;
 pose.gesture={kind:latest.count>=4?"heart":"wave",at:latest.at+360};
 if(latest.text&&pose.id&&!pose.chat)pose.chat={id:pose.id+"-hello-"+latest.at,at:latest.at+360,text:latest.text};
 const target=Math.atan2(latest.x-pose.x,pose.y-latest.y);
 const angle=target-(pose.heading??0)*Math.PI/180;
 const turn=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,elapsed/230,(2350-elapsed)/300);
 if(pose.stepping)pose.greetingLook=-Math.max(-1.12,Math.min(1.12,turn));
 else pose.heading=(pose.heading??0)+turn*180/Math.PI;
}
