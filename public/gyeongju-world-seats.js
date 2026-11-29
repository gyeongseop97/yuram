// Seat numbers are the indices of the live ride's 3D anchors. Group them as seen from above.
function seatRows(ride){
  const ids=Array.from({length:ride.capacity},(_,i)=>i);
  const groups=(size,label)=>ids.filter(i=>i%size===0).map((i,n)=>[label(n),ids.slice(i,i+size)]);
  const row=n=>(n+1)+"열";
  switch(ride.id){
    case "wheel":return [["벤치 A",[1,3]],["벤치 B",[0,2]]];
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
  wheel:"두 벤치가 한 곤돌라 안에서 마주 보고 있어요.",
  viking:"맨 앞은 1열이에요. 같은 줄의 두 자리가 나란히 있어요.",
  coaster:"맨 앞은 1열이에요. 같은 줄의 네 자리가 나란히 있어요.",
  phaethon:"맨 앞은 1열이에요. 같은 줄의 네 자리가 나란히 있어요.",
  splash:"맨 앞은 1열이에요. 같은 줄의 두 자리가 나란히 있어요.",
  cups:"같은 컵의 두 자리가 마주 보고 있어요.",
  krake:"회전판을 따라 이웃한 자리의 번호가 이어져요.",
  carousel:"같은 구역에서 나란히 말을 타거나 두 명이 마차에 앉을 수 있어요.",
  "beach-x":"네 명이 한 튜브에 둘러앉아요.",
  "beach-twist":"1번 튜브가 먼저 출발하고 2번 튜브가 뒤따라가요."
};

export function createRideSeatPicker(dialog,{board,cancel}){
  const title=dialog.querySelector("h2"),hint=dialog.querySelector("[data-seat-hint]"),grid=dialog.querySelector("[data-seat-grid]");
  const status=dialog.querySelector("[data-seat-status]"),auto=dialog.querySelector("[data-ride-auto]"),back=dialog.querySelector("[data-cancel-seat]");
  let definition=null,buttons=[],message="";
  grid.addEventListener("click",event=>{
    const button=event.target.closest("[data-ride-seat]");
    if(button&&!button.disabled&&dialog.open)board(definition,Number(button.dataset.rideSeat));
  });
  auto.onclick=()=>{if(!auto.disabled&&dialog.open)board(definition);};
  back.onclick=cancel;
  dialog.addEventListener("cancel",event=>{event.preventDefault();cancel();});
  function refresh(rides){
    const shared=rides.find(ride=>ride.kind===definition.id);
    const riders=new Map((shared?.riders??[]).map(rider=>[rider.seat,rider]));
    let focusedUnavailable=false;
    for(const {button,name,description} of buttons){
      const rider=riders.get(Number(button.dataset.rideSeat)),occupied=Boolean(rider);
      if(button===document.activeElement&&occupied)focusedUnavailable=true;
      const label=occupied?rider.nickname||"탑승 중":"빈자리";
      if(name.textContent!==label){
        name.textContent=label;button.setAttribute("aria-label",description+" · "+label);
      }
      if(button.disabled!==occupied)button.disabled=occupied;
    }
    const free=buttons.length-riders.size;
    auto.disabled=free===0;
    const text=[message,free?"빈자리 "+free+"개":"모두 탑승 중이에요. 자리가 나면 선택할 수 있어요."].filter(Boolean).join(" ");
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
