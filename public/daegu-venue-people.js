import * as T from "three";
import {venuePosition,venueLocal,clubBar,pulseFloor,stagePerformers} from "./daegu-venue.js";
import {roofPoint,groundY,spark} from "./daegu-spark.js";
import {localDaegu} from "./region-coordinates.js";
import {houseMix,venueTracks} from "./daegu-venue-audio.js";

function headset(face){
  const dark=new T.MeshStandardMaterial({color:0x1c2032}),edge=new T.MeshStandardMaterial({color:0x94fcff,emissive:0x216676});
  const band=new T.Mesh(new T.TorusGeometry(.327,.023,6,26,Math.PI),dark);
  band.position.set(0,.023,0);face.add(band);
  const pad=new T.CylinderGeometry(.113,.109,.095,16).rotateZ(Math.PI/2);
  const disc=new T.CylinderGeometry(.082,.082,.012,16).rotateZ(Math.PI/2);
  for(const s of [-1,1]){
    const a=new T.Mesh(pad,dark),b=new T.Mesh(disc,edge);
    a.position.set(s*.326,-.029,0);b.position.set(s*.375,-.029,0);face.add(a,b);
  }
}
export function createVenuePeople(parent,walkers,chatTexture){
  let last=0,current=-1;
  const people=[];
  function draw(index,role,x,z,h,heading,actor,clock){
    let m=people[index];
    if(!m){
      m=people[index]=walkers.create(0x294269,null,null,"venue-"+index);
      parent.add(m.group);m.group.name=role;
      if(role==="DJ")headset(m.face);
    }
    const pos=venuePosition(current,x,z,heading);
    walkers.update(m,{...pos,...actor,vx:0,vy:0,stepping:false,running:false},
      {clock,now:clock,delta:Math.min(.08,(clock-last)/1000),floor:h,turnEase:.34,chatTexture});
    if(m.chatSprite)walkers.placeChat(m);
    return m;
  }
  let greeted=false,greetAt=0,operator;
  return state=>{
    const t=state.clock,a=venueLocal(localDaegu(state.me)),n=a?.n??-1;
    if(state.me.daeguRide?.kind==="spark"&&state.me.daeguRide.slot==null){
      const position=roofPoint(.28,1.08,134);
      if(!operator){
        operator=walkers.create(0x255693,null,null,"spark attendant");
        operator.group.name="관람차 안내원";parent.add(operator.group);
      }
      const dx=state.me.x-position.x,dz=state.me.y-position.y;
      if(Math.hypot(dx,dz)<7)position.heading=(Math.atan2(dx,-dz)*180/Math.PI+360)%360;
      walkers.update(operator,{...position,character:"woman",look:{hair:"bun",outfit:"shirt",topColor:"#2d70b9"},vx:0,vy:0,stepping:false,running:false},
        {clock:t,now:t,delta:1/60,floor:groundY+spark.height+.04,turnEase:.16});
    }else if(operator)operator.group.visible=false;
    const club=n===3||n===pulseFloor;
    if(n!==current){
      for(const m of people)if(m)m.group.visible=false;
      current=n;greeted=false;last=0;
    }
    if(!club&&n!==1&&n!==0)return;
    if(t>=last&&t-last<30)return;
    const x=club?clubBar.x+.63:n===1?-3:-5.25,z=club?9.48:n===1?-8.57:6.89;
    const gap=Math.hypot(a.x-x,a.z-z);
    if(!greeted&&gap<4.1){greetAt=t;greeted=true;}
    const text=club?"어서 오세요! 뭐로 드릴까요?":n===1?"커피 향이 좋죠?":"옷장을 열어 옷을 골라 보세요.";
    const face=gap<5?Math.atan2(a.x-x,z-a.z)*180/Math.PI:club?0:180;
    const server=draw(0,club?"바텐더":n===1?"바리스타":"매장 직원",x,z,club?.536:n===1?.643:.04,face,
      {character:club?"man":"woman",look:{hair:club?"parted":"bun",outfit:club?"shirt":"overalls",
        eyes:"soft",topColor:club?"#e5eaff":n===1?"#2b785e":"#9b667d"},
        chat:greeted&&t-greetAt<2700?{text,id:"venue"+greetAt,at:greetAt}:null},t);
    if(t-greetAt<950&&greeted)server.headJoint.rotation.x+=.29*Math.sin((t-greetAt)*Math.PI/950);
    if(club){
      const song=stagePerformers(state,n)[0]??houseMix(t);
      const beat=song.age*venueTracks(n)[song.event.track].tempo/60000*Math.PI*2;
      const pulse=n===pulseFloor;
      const dj=draw(1,"DJ",pulse?0:-2.2,pulse?-7.93:-7.96,pulse?.642:1.09,180,
        {character:pulse?"woman":"man",look:{hair:pulse?"bob":"short",outfit:"hoodie",topColor:pulse?"#1cb4c6":"#d5659d",eyes:"soft"}},t);
      dj.chest.rotation.x+=.17+.045*Math.sin(beat);dj.headJoint.rotation.x+=.108*Math.sin(beat-.21);
      dj.headJoint.rotation.y+=.24*Math.sin(beat/7);
      for(const [i,arm] of dj.arms.entries()){
        arm.upper.rotation.x=-.66+.17*Math.sin(beat/3+i*2.8);
        arm.lower.rotation.x=-.88+.15*Math.sin(beat+i*2.6);
      }
      const party=pulse?[[-3.12,1.74,27],[3.4,-1.57,323],[2.8,3.43,340],[-1.92,-2.25,59]]:
        [[-3.69,2.4,18],[-.49,-1.71,335],[-.13,3.17,341]];
      for(const [i,[u,v,yaw]] of party.entries()){
        if(Math.hypot(a.x-u,a.z-v)<.88){if(people[i+2])people[i+2].group.visible=false;continue;}
        draw(i+2,"댄스 플로어",u,v,.062,yaw,{character:i%2?"man":"woman",
          look:{hair:["long","parted","ponytail","short"][i],outfit:i%2?"shirt":"tee",topColor:["#c77889","#517abc","#edb656","#2b927e"][i]},
          gesture:{kind:"dance",at:t-((t+i*537)%2370)}},t);
      }
    }
    last=t;
  };
}
