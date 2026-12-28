// 첫 화면이 쓰는 모듈 목록을 index.html 에 <link rel="modulepreload"> 로 적어 둔다.
// 모듈은 서로를 불러오는 깊이만큼 차례로 왕복해야 내려받을 수 있는데, 목록을 미리 알려 주면
// 브라우저가 한꺼번에 받기 시작한다(빌드 과정 없이 첫 접속을 줄이는 방법).
//   node scripts/module-preload.mjs           → 목록이 최신인지만 본다
//   node scripts/module-preload.mjs --write   → public/index.html 을 고쳐 쓴다
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,posix} from "node:path";

const root=fileURLToPath(new URL("../public/",import.meta.url));
const page=root+"index.html",start="<!-- modulepreload:start -->",end="<!-- modulepreload:end -->";
// 줄어든(minified) 파일의 `import{a}from"./x.js"` 처럼 빈칸이 없는 꼴도 잡는다. `import("./x.js")` 는 잡지 않는다.
const pattern=/(?:^|[\n;}]|\*\/)\s*(?:import|export)\s*(?:[^"';()]*?\bfrom\s*)?["']([^"']+)["']/g;
// index.html 의 importmap 이 정한 이름.
const named=JSON.parse(readFileSync(page,"utf8").match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;

export function entryGraph(entries){
  const seen=new Set(),queue=[...entries];
  while(queue.length){
    const file=queue.shift();
    if(seen.has(file))continue;
    seen.add(file);
    if(!existsSync(root+file))continue;
    const text=readFileSync(root+file,"utf8");
    for(const [,name] of text.matchAll(pattern)){
      const target=named[name]??name;
      if(!target.startsWith("."))continue;
      queue.push(posix.normalize(posix.join(dirname(file).replaceAll("\\","/"),target)));
    }
  }
  return [...seen];
}
export function currentBlock(){
  const text=readFileSync(page,"utf8"),from=text.indexOf(start),to=text.indexOf(end);
  return from<0||to<0?null:[...text.slice(from,to).matchAll(/href="\.\/([^"]+)"/g)].map(match=>match[1]);
}
export const entries=["error-report.js","asset-cache.js","walk.js"];

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const wanted=entryGraph(entries).filter(file=>!entries.includes(file)),now=currentBlock();
  const same=now&&now.length===wanted.length&&now.every((file,i)=>file===wanted[i]);
  console.log(`첫 화면 모듈 ${wanted.length}개, index.html 목록 ${now?now.length+"개":"없음"}${same?" (최신)":" (다름)"}`);
  if(process.argv.includes("--write")&&!same){
    let text=readFileSync(page,"utf8");
    const newline=text.includes("\r\n")?"\r\n":"\n";
    const block=start+newline+wanted.map(file=>`  <link rel="modulepreload" href="./${file}">`).join(newline)+newline+"  "+end;
    if(now){text=text.slice(0,text.indexOf(start))+block+text.slice(text.indexOf(end)+end.length);}
    else{
      // importmap 보다 먼저 모듈을 받기 시작하면 브라우저가 importmap 을 무시할 수 있다. 반드시 그 뒤에 둔다.
      const anchor='  <script type="module"';
      if(!text.includes(anchor)||text.indexOf('<script type="importmap">')>text.indexOf(anchor))throw new Error("모듈 스크립트 자리를 찾지 못했다");
      text=text.replace(anchor,"  "+block+newline+anchor);
    }
    writeFileSync(page,text);
    console.log("public/index.html 고쳐 씀");
  }
}
