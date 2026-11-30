import {wheelDock} from "./park-wheel.js";
// Seat numbers are the indices of the live ride's 3D anchors. Group them as seen from above.
function seatRows(ride){
  const ids=Array.from({length:ride.capacity},(_,i)=>i);
  const groups=(size,label)=>ids.filter(i=>i%size===0).map((i,n)=>[label(n),ids.slice(i,i+size)]);
  const row=n=>(n+1)+"열";
  switch(ride.id){
    case "wheel":return [["승강장",[0,1]]];
    case "viking":return [10,6,2,0,4,8,12].map((i,n)=>[row(n),[i,i+1]]);
    case "coaster":case "phaethon":return groups(4,row);
    case "splash":return groups(2,row);
    case "cups":return groups(2,n=>(n+1)+"번 컵");
    case "carousel":return groups(2,n=>n===5?"마차":(n+1)+"번 구역");
    case "beach-x":return [["튜브 앞쪽",[2,1]],["튜브 뒤쪽",[3,0]]];
    default:return groups(ride.id==="krake"?4:3,()=>"");
  }
}

function seatLabel(id,i){
  if(id==="bumper")return (i+1)+"호차";
  if(id==="beach-twist")return (i+1)+"번 튜브";
  if(id==="beach-triple")return (i+1)+"번 레인";
  if(id==="carousel"&&i<10)return i%2?"안쪽 말":"바깥쪽 말";
  return (i+1)+"번";
}
const seatHints={
  wheel:"아래를 지나는 칸에 두 명씩 탈 수 있어요. 한 바퀴 돌아오면 내릴 수 있어요.",
  viking:"맨 앞은 1열이에요. 같은 줄의 두 자리가 나란히 있어요.",
  coaster:"맨 앞은 1열이에요. 같은 줄의 네 자리가 나란히 있어요.",
  phaethon:"맨 앞은 1열이에요. 같은 줄의 네 자리가 나란히 있어요.",
  splash:"맨 앞은 1열이에요. 같은 줄의 두 자리가 나란히 있어요.",
  cups:"가운데 핸들을 잡고 원을 그리면 컵이 빨라져요. 키보드는 G키로 돌릴 수 있어요.",
  krake:"회전판을 따라 이웃한 자리의 번호가 이어져요.",
  carousel:"같은 구역에서 나란히 말을 타거나 두 명이 마차에 앉을 수 있어요.",
  "beach-x":"네 명이 한 튜브에 둘러앉아요.",
  "beach-twist":"1번 튜브가 먼저 출발하고 2번 튜브가 뒤따라가요."
};

export function createRideSeatPicker(dialog,{board,cancel,time}){
  const title=dialog.querySelector("h2"),hint=dialog.querySelector("[data-seat-hint]"),grid=dialog.querySelector("[data-seat-grid]");
  const status=dialog.querySelector("[data-seat-status]"),auto=dialog.querySelector("[data-ride-auto]"),back=dialog.querySelector("[data-cancel-seat]");
  let definition=null,buttons=[],message="",pass=null;
  grid.addEventListener("click",event=>{
    const button=event.target.closest("[data-ride-seat]");
    if(button&&!button.disabled&&dialog.open)board(definition,Number(button.dataset.rideSeat),pass);
  });
  auto.onclick=()=>{if(!auto.disabled&&dialog.open)board(definition,undefined,pass);};
  back.onclick=cancel;
  dialog.addEventListener("cancel",event=>{event.preventDefault();cancel();});
  function refresh(rides){
    const shared=rides.find(ride=>ride.kind===definition.id);
    const riders=new Map((shared?.riders??[]).map(rider=>[rider.seat,rider]));
    const now=time(),wheel=definition.id==="wheel",dock=wheel?wheelDock(now):null;
    pass=dock?.pass;
    const locked=wheel?!dock.open:shared&&now>=shared.starts&&now<shared.ends;
    let free=0,focusedUnavailable=false;
    for(const [i,{button,name,description}] of buttons.entries()){
      if(wheel)button.dataset.rideSeat=dock.cabin*2+i;
      const rider=riders.get(Number(button.dataset.rideSeat)),occupied=Boolean(rider);
      if(!occupied&&!locked)free++;
      if(button===document.activeElement&&(occupied||locked))focusedUnavailable=true;
      const label=occupied?rider.nickname||"탑승 중":locked?"운행 중":"빈자리";
      if(name.textContent!==label){
        name.textContent=label;button.setAttribute("aria-label",description+" · "+label);
      }
      button.disabled=Boolean(occupied||locked);
    }
    auto.disabled=free===0;
    const dockText=wheel?(dock.open?(dock.cabin+1)+"번 칸 · "+Math.ceil((dock.closes-now)/1000)+"초":"다음 칸을 기다려 주세요."):locked?"운행 중 · 다음 출발까지 "+Math.ceil((shared.ends-now)/1000)+"초":shared?.waitingForRiders?"탑승 대기 "+shared.riders.length+"/5":shared?"출발까지 "+Math.max(0,Math.ceil((shared.starts-now)/1000))+"초":"첫 손님 탑승 후 10초 뒤에 출발해요.";
    const text=[message,dockText,locked?"":free?"빈자리 "+free+"개":"모두 탑승 중이에요. 자리가 나면 선택할 수 있어요."].filter(Boolean).join(" ");
    if(status.textContent!==text)status.textContent=text;
    if(focusedUnavailable)(buttons.find(b=>!b.button.disabled)?.button??back).focus({preventScroll:true});
  }
  return {
    get active(){return dialog.open?definition:null;},
    show(ride,rides,notice=""){
      definition=ride;message=notice;
      title.textContent=ride.name+" 자리 선택";
      hint.textContent=seatHints[ride.id]??"타고 싶은 "+(ride.id==="bumper"?"차":"레인")+"를 선택하세요.";
      grid.replaceChildren();buttons=[];
      for(const [label,indices] of seatRows(ride)){
        const row=document.createElement("div");row.className="ride-seat-row";
        if(label){
          const heading=document.createElement("span");heading.className="ride-seat-row-name";heading.textContent=label;row.append(heading);
          row.setAttribute("role","group");row.setAttribute("aria-label",label);
        }
        const seats=document.createElement("div");seats.className="ride-seat-options";
        for(const i of indices){
          const button=document.createElement("button"),number=document.createElement("span"),name=document.createElement("small");
          button.type="button";button.dataset.rideSeat=i;
          number.textContent=seatLabel(ride.id,i);button.append(number,name);seats.append(button);
          buttons.push({button,name,description:[label,number.textContent].filter(Boolean).join(" ")});
        }
        row.append(seats);grid.append(row);
      }
      refresh(rides);
      if(!dialog.open)dialog.showModal();
      (buttons.find(b=>!b.button.disabled)?.button??back).focus({preventScroll:true});
    },
    refresh(rides){if(dialog.open)refresh(rides);},
    close(){if(dialog.open)dialog.close();definition=null;}
  };
}
