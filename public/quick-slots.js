import {ITEMS} from "./activities.js";
import {foodHint} from "./food-effects.js";
import {drawItemIcon} from "./travel-icons.js";
import {itemIcon,itemName} from "./walk-bag-client.js";
import {ITEM_SLOTS,freeItemSlot} from "./held-items.js";
import {wearSlots,canPackBoard,rentalGear,portable} from "./walk-inventory.js";

const numbers="1234567890";
const valid=kind=>typeof kind==="string"&&(rentalGear(kind)||portable(kind));
export function slotKey(event){
  if(event.repeat||event.isComposing||event.keyCode===229||event.defaultPrevented||
    event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
    event.target.closest("input,textarea,select,[contenteditable],dialog,#mobile-settings,#map-panel"))return -1;
  const match=/^(?:Digit|Numpad)([0-9])$/.exec(event.code);
  return match?numbers.indexOf(match[1]):-1;
}

// The bag is compacted by the server after each use. Bind keys to kinds, never
// stale array offsets, and look up the current index again on activation.
export function slotItems(a){
  const items=new Map();
  function add(p,source){
    if(!p?.remaining||!valid(p.kind))return;
    const found=items.get(p.kind);
    if(found)found.count+=p.remaining;
    else items.set(p.kind,{...p,source,count:p.remaining});
  }
  for(const key of ITEM_SLOTS)add(a[key],key);
  for(const key of wearSlots)if(a[key])add({kind:a[key],remaining:1},key);
  if(a.coast?.board)add({kind:"surfboard",remaining:1},"board");
  a.bag?.forEach(add);
  return items;
}
export function arrangeSlots(previous,items){
  const slots=Array.from({length:10},(_,i)=>items.has(previous[i])&&previous.indexOf(previous[i])===i?previous[i]:null);
  for(const key of items.keys()){
    const free=slots.indexOf(null);
    if(free<0)break;
    if(!slots.includes(key))slots[free]=key;
  }
  return slots;
}
export function slotAction(a,p,time){
  const {kind,source:index,remaining}=p;
  if(ITEM_SLOTS.includes(index))return {use:index};
  if(index==="board")return canPackBoard(a)?{action:"storeBoard",kind}:{error:"보드에서 내린 뒤 보관할 수 있어요."};
  if(wearSlots.includes(index))return {action:"remove",kind,wear:index};
  if(kind==="surfboard")return canPackBoard(a)?{action:"unpackBoard",kind,index}:{error:"포항에서 보드를 꺼낼 수 있어요."};
  if(kind==="fishingRod")return {action:"equipRod",kind,index,remaining};
  if(kind==="paraglider"||ITEMS[kind].plush)return {action:"wear",kind,index,remaining,wear:kind==="paraglider"?"plushBack":"plushHead"};
  const slot=freeItemSlot(a,time);
  if(slot)return {action:"hold",index,kind,remaining,slot};
  const replace=ITEM_SLOTS.find(s=>a[s]?.remaining&&portable(a[s].kind));
  if(!replace)return {error:"손을 하나 비워 주세요."};
  return {action:"hold",index,kind,remaining,slot:replace,
    replaceKind:a[replace].kind,replaceRemaining:a[replace].remaining};
}

export function bindSlots({avatar,owner,ready,busy,time,request,use,open,notice}){
  const row=document.getElementById("quick-slots"),pins=document.getElementById("bag-pins");
  let key="",layout=[],last="",until=0;
  const buttons=Array.from(numbers,(digit,i)=>{
    const b=document.createElement("button");
    b.type="button";b.setAttribute("aria-keyshortcuts",digit);
    b.innerHTML="<kbd>"+digit+"</kbd><i aria-hidden='true'></i><small></small>";
    b.onclick=()=>activate(i);row.append(b);return b;
  });
  function save(){
    try{localStorage.setItem(key,JSON.stringify(layout));}catch{}
  }
  function update(force=false){
    const now=performance.now();
    if(!force&&now<until)return;
    until=now+120;
    const user=owner();
    row.hidden=!user||!ready();
    if(!user)return;
    if(key!=="yuram-slots/"+user){
      key="yuram-slots/"+user;last="";layout=[];
      try{const list=JSON.parse(localStorage.getItem(key));if(Array.isArray(list))layout=list.slice(0,10);}catch{}
    }
    const items=slotItems(avatar),next=arrangeSlots(layout,items);
    if(next.join()!==layout.join()){layout=next;save();}
    const stamp=layout.map(kind=>{const p=items.get(kind);return p?[kind,p.count,p.source].join("/"):"";}).join("|");
    if(stamp===last)return;
    last=stamp;
    buttons.forEach((b,i)=>{
      const k=layout[i],p=items.get(k),held=!!p&&!Number.isInteger(p.source);
      b.dataset.actionTarget=k??"";
      b.classList.toggle("in-hand",held);
      b.classList.toggle("empty",!p);
      const hint=p?foodHint(k):"";
      b.title=numbers[i]+" · "+(p?itemName(k)+(held?" · 장착 중":""):"가방 열기")+(hint?" · "+hint:"");
      b.setAttribute("aria-label",b.title);
      if(p)drawItemIcon(b.children[1],k,itemIcon(k));
      else {b.children[1].textContent="+";delete b.children[1].dataset.item;}
      b.children[2].textContent=p?.count>1?p.count:"";
    });
  }
  function activate(i){
    if(!ready()||!owner())return;
    if(busy())return notice("지금 동작을 마친 뒤 사용할 수 있어요.");
    const p=slotItems(avatar).get(layout[i]);
    if(!p){open();return;}
    const cmd=slotAction(avatar,p,time());
    if(cmd.error)return notice(cmd.error);
    if(cmd.use)return use(cmd.use);
    request(cmd);
  }
  function picker(kind){
    pins.hidden=!valid(kind);
    if(pins.hidden)return;
    update(true);
    const list=pins.querySelector("div");list.replaceChildren();
    buttons.forEach((button,i)=>{
      const digit=numbers[i];
      const b=document.createElement("button");
      b.textContent=digit;b.type="button";
      b.setAttribute("aria-label",digit+"번 "+(layout[i]?itemName(layout[i]):"빈칸"));
      b.setAttribute("aria-pressed",String(layout[i]===kind));
      b.onclick=()=>{
        const from=layout.indexOf(kind);
        if(from>=0)layout[from]=layout[i];
        layout[i]=kind;save();update(true);picker(kind);
      };
      list.append(b);
    });
  }
  return {update,activate,picker};
}
