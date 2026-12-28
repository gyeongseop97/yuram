// 브라우저에서 난 오류를 서버에 한 줄씩 알린다. 어느 기기·어느 지역에서 무엇이 깨지는지 보기 위한 것으로,
// 닉네임·방 코드·주소창의 질의 문자열은 보내지 않는다. 한 번 들어와서 최대 5건, 같은 오류는 한 번만 보낸다.
import {gameApiUrl} from "./hosting.js";

const sent=new Set(),limit=5;
const local=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
function report(message,stack="",source=""){
  message=String(message??"").slice(0,300);
  // 다른 출처의 스크립트(확장 프로그램 등)가 낸 오류는 내용이 가려져 있어 쓸모가 없다.
  if(local||!message||message==="Script error."||sent.has(message)||sent.size>=limit)return;
  sent.add(message);
  const params=new URLSearchParams(location.search);
  let quality="";
  try{quality=localStorage.getItem("palace-graphics-quality")??"auto";}catch{}
  const body=JSON.stringify({message,stack:String(stack??"").slice(0,1800),source:String(source??"").slice(0,200),
    region:params.get("region")??"seoul",quality});
  try{navigator.sendBeacon?.(gameApiUrl("/api/client-error"),new Blob([body],{type:"text/plain"}));}catch{}
}
addEventListener("error",event=>{
  // 이미지·스크립트 같은 자원을 불러오지 못한 경우는 event.message 가 없다.
  if(event.message)report(event.message,event.error?.stack,event.filename&&event.filename+":"+event.lineno+":"+event.colno);
  else if(event.target?.src||event.target?.href){
    const address=String(event.target.src||event.target.href).split(/[?#]/)[0];
    report("자원을 불러오지 못함: "+address.slice(address.lastIndexOf("/")+1),"",address);
  }
},true);
addEventListener("unhandledrejection",event=>{
  const reason=event.reason;
  report(reason?.message??reason,reason?.stack);
});
