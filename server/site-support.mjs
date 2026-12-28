// 놀이와 직접 관계없는 보조 API.
//   /api/version        지금 배포된 판의 식별자. 서비스 워커가 판마다 정적 파일을 따로 보관하는 데 쓴다.
//   /api/client-error   브라우저에서 난 오류 한 건을 받아 적는다(어느 기기·어느 지역에서 무엇이 깨지는지 보려는 용도).
//   /api/client-errors  적어 둔 오류를 운영자가 읽는다(public/errors.html 화면). ERROR_VIEW_KEY 를 아는 사람만 읽을 수 있다.
// 누가 보냈는지는 적지 않는다: 주소(IP)·닉네임·방 코드·주소창의 질의 문자열은 받지도 저장하지도 않는다.
import {DatabaseConfigurationError,getTursoDatabase} from "./database.mjs";

const json=(body,status=200)=>new Response(JSON.stringify(body),{status,
  headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});

// 배포 판 식별자. 없으면(로컬 실행 등) null 을 주고, 서비스 워커는 보관을 그만둔다.
export function handleVersionRequest(request,env=process.env){
  if(request.method!=="GET"&&request.method!=="HEAD")return json({error:"GET만 받아요."},405);
  const id=(env.VERCEL_GIT_COMMIT_SHA||env.VERCEL_DEPLOYMENT_ID||"").trim();
  return json({id:/^[\w.-]{6,64}$/.test(id)?id:null});
}

const schema=[
  `CREATE TABLE IF NOT EXISTS client_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, release TEXT NOT NULL,
    message TEXT NOT NULL, stack TEXT NOT NULL, source TEXT NOT NULL, region TEXT NOT NULL,
    quality TEXT NOT NULL, agent TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS client_errors_created ON client_errors(created)"
];
const initialized=new WeakMap();
function ensure(db){
  let pending=initialized.get(db);
  if(!pending){
    pending=db.batch(schema.map(sql=>db.prepare(sql).bind())).catch(error=>{initialized.delete(db);throw error;});
    initialized.set(db,pending);
  }
  return pending;
}
export const ERROR_BODY_LIMIT=6000,ERROR_KEEP_DAYS=30;
// 제어 문자는 빈칸으로 바꾼다. lines 를 주면 줄바꿈만은 남긴다(호출 경로를 줄마다 읽을 수 있게).
const clip=(value,length,lines=false)=>typeof value==="string"?
  [...value.replace(/\r\n?/g,"\n").replace(lines?/(?:(?!\n)[\p{Cc}\p{Bidi_Control}])+/gu:/[\p{Cc}\p{Bidi_Control}]+/gu," ").trim()].slice(0,length).join(""):"";
// 주소에서 질의 문자열과 조각을 떼어 낸다(초대 코드 같은 값이 섞여 들어오지 않게).
const bare=text=>text.replace(/([a-z][a-z0-9+.-]*:\/\/[^\s?#)]+)[?#][^\s)]*/gi,"$1");
export function cleanErrorReport(input,agent=""){
  const report=input&&typeof input==="object"?input:{};
  return {
    message:bare(clip(report.message,300)),stack:bare(clip(report.stack,1800,true)),source:bare(clip(report.source,200)),
    region:/^(seoul|daegu|gyeongju|pohang)$/.test(report.region)?report.region:"",
    quality:/^(auto|high|medium|low)$/.test(report.quality)?report.quality:"",
    agent:clip(agent,200)
  };
}
export async function handleClientErrorRequest(request,getDatabase=getTursoDatabase,env=process.env,now=Date.now()){
  // 브라우저는 sendBeacon(text/plain)으로 보내므로 사전 요청(CORS preflight)이 생기지 않는다.
  if(request.method!=="POST")return json({error:"POST만 받아요."},405);
  let text;
  try{text=await request.text();}catch{return json({error:"본문을 읽지 못했어요."},400);}
  if(!text||text.length>ERROR_BODY_LIMIT)return json({error:"본문 크기를 확인해 주세요."},413);
  let input;
  try{input=JSON.parse(text);}catch{return json({error:"JSON 본문이 필요해요."},400);}
  const report=cleanErrorReport(input,request.headers.get("User-Agent")??"");
  if(!report.message)return json({error:"오류 내용이 비어 있어요."},400);
  const release=(env.VERCEL_GIT_COMMIT_SHA||"").slice(0,12);
  try{
    const db=getDatabase();
    await ensure(db);
    await db.batch([
      db.prepare("INSERT INTO client_errors (created,release,message,stack,source,region,quality,agent) VALUES (?,?,?,?,?,?,?,?)")
        .bind(now,release,report.message,report.stack,report.source,report.region,report.quality,report.agent),
      db.prepare("DELETE FROM client_errors WHERE created<?").bind(now-ERROR_KEEP_DAYS*86400000)
    ]);
  }catch(error){
    return json({error:error instanceof DatabaseConfigurationError?error.message:"저장하지 못했어요."},503);
  }
  return json({ok:true});
}

// 적어 둔 오류 읽기. 운영자가 Vercel 환경 변수 ERROR_VIEW_KEY(16자 이상)에 정해 둔 열쇠를
// Authorization: Bearer 머리말로 보내야 한다. 열쇠를 정해 두지 않으면 아무도 읽을 수 없다.
export const ERROR_KEY_LENGTH=16,ERROR_LIST_LIMIT=500;
const digest=async text=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)));
async function sameSecret(given,expected){
  // 길이나 앞자리가 맞는지 시간 차이로 새어 나가지 않게, 해시끼리 끝까지 견준다.
  const [a,b]=await Promise.all([digest(given),digest(expected)]);
  let different=0;
  for(let i=0;i<a.length;i++)different|=a[i]^b[i];
  return different===0;
}
export async function handleClientErrorListRequest(request,getDatabase=getTursoDatabase,env=process.env,now=Date.now()){
  if(request.method!=="GET")return json({error:"GET만 받아요."},405);
  const expected=(env.ERROR_VIEW_KEY||"").trim();
  if(expected.length<ERROR_KEY_LENGTH)
    return json({error:`서버 환경 변수 ERROR_VIEW_KEY 에 ${ERROR_KEY_LENGTH}자 이상의 열쇠를 정해 두면 볼 수 있어요.`},503);
  const given=/^Bearer (.+)$/.exec(request.headers.get("Authorization")??"")?.[1]??"";
  if(!given||!await sameSecret(given,expected))return json({error:"열쇠가 맞지 않아요."},401);
  const params=new URL(request.url).searchParams;
  const whole=(name,least,most,fallback)=>{
    const value=Number(params.get(name));
    return Number.isInteger(value)&&value>=least?Math.min(most,value):fallback;
  };
  const days=whole("days",1,ERROR_KEEP_DAYS,7),limit=whole("limit",1,ERROR_LIST_LIMIT,300),since=now-days*86400000;
  try{
    const db=getDatabase();
    await ensure(db);
    const [count,list]=await db.batch([
      db.prepare("SELECT COUNT(*) AS total FROM client_errors WHERE created>=?").bind(since),
      db.prepare("SELECT id,created,release,message,stack,source,region,quality,agent FROM client_errors WHERE created>=? ORDER BY created DESC,id DESC LIMIT ?").bind(since,limit)
    ]);
    return json({now,days,total:Number(count.results[0]?.total??0),
      rows:list.results.map(row=>({id:Number(row.id),created:Number(row.created),release:String(row.release),message:String(row.message),
        stack:String(row.stack),source:String(row.source),region:String(row.region),quality:String(row.quality),agent:String(row.agent)}))});
  }catch(error){
    return json({error:error instanceof DatabaseConfigurationError?error.message:"읽지 못했어요."},503);
  }
}
