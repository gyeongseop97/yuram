import {ITEMS} from "./activities.js";
import {foodStats} from "./food-effects.js";
import {drawItemIcon} from "./travel-icons.js";
import {itemIcon} from "./walk-bag-client.js";

const labels={move:"이동",cycle:"자전거",swim:"수영",bite:"접근",reel:"릴 감기"};
function setTime(node,seconds){
  node.dateTime="PT"+seconds+"S";
  node.textContent=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}
function badgeIcon(node,kind){
  drawItemIcon(node,kind,itemIcon(kind));
}
function effectRow(group){
  const [m]=group;
  const li=document.createElement("li");
  li.innerHTML='<span class="food-icon" aria-hidden="true"></span><div><small></small><strong></strong></div><time></time><span class="food-meter" aria-hidden="true"></span>';
  badgeIcon(li.firstChild,m.kind);
  li.querySelector("small").textContent=ITEMS[m.kind].name+" · "+m.name;
  const text=li.querySelector("strong");
  for(const effect of group){
    const line=document.createElement("span");
    line.textContent=foodStats[effect.stat]+" +"+effect.percent+"%";
    text.append(line);
  }
  return li;
}

export function bindFoodEffects(effects,onOpen){
  const button=document.getElementById("food-effects-open"),dialog=document.getElementById("food-effects-dialog");
  const list=document.getElementById("food-effects-list"),[icon,bonus,timer,more]=button.children;
  let next=0,signature="",lastTime=0,groups=[];
  function reset(){
    button.hidden=true;signature="";next=0;lastTime=0;groups=[];
    list.replaceChildren();
    if(dialog.open)dialog.close();
  }
  function update(at){
    if(at<next&&next-at<=250)return;
    next=at+250;
    const rows=effects.active(at);
    if(!rows.length){
      if(signature)reset();
      return;
    }
    const id=rows.map(m=>m.stat+"/"+m.kind).join(",");
    const top=rows[0],changed=id!==signature;
    if(changed){
      signature=id;button.hidden=false;
      badgeIcon(icon,top.kind);
      bonus.textContent=labels[top.stat]+" +"+top.percent+"%";
      more.hidden=rows.length<2;more.textContent="+"+(rows.length-1);
      button.title=rows.map(m=>ITEMS[m.kind].name+" · "+m.name+" · "+foodStats[m.stat]+" +"+m.percent+"%").join("\n");
      button.setAttribute("aria-label","음식 효과 보기 · "+button.title);
      groups=[];
      for(const row of rows){
        const group=groups.find(g=>g[0].kind===row.kind);
        if(group)group.push(row);
        else groups.push([row]);
      }
      list.replaceChildren(...groups.map(effectRow));
    }
    const remaining=Math.ceil((top.until-at)/1000);
    if(changed||lastTime!==remaining){setTime(timer,remaining);lastTime=remaining;}
    if(dialog.open)groups.forEach(([first],i)=>{
      const m=rows.find(row=>row.kind===first.kind);
      const row=list.children[i],sec=Math.ceil((m.until-at)/1000);
      if(row.dataset.remaining===String(sec)&&row.dataset.until===String(m.until))return;
      row.dataset.remaining=sec;row.dataset.until=m.until;
      setTime(row.querySelector("time"),sec);
      row.style.setProperty("--remaining",Math.min(1,sec*1000/m.duration));
    });
  }
  button.addEventListener("click",()=>{
    if(button.hidden)return;
    onOpen();dialog.showModal();next=0;
  });
  return {update,reset};
}
