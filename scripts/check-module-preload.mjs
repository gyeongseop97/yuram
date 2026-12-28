// index.html 의 modulepreload 목록이 깨진 주소를 가리키지 않는지 확인한다.
// 목록이 조금 낡은 것은 속도에만 영향을 주므로 실패로 치지 않고 알려만 준다.
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {entryGraph,currentBlock,entries} from "./module-preload.mjs";

const root=new URL("../public/",import.meta.url),listed=currentBlock();
assert.ok(listed?.length,"index.html 에 modulepreload 목록이 있어야 한다");
for(const file of listed)assert.ok(existsSync(new URL(file,root)),`없는 모듈을 미리 받으려 함: ${file}`);
const html=readFileSync(new URL("index.html",root),"utf8");
assert.ok(html.indexOf('<script type="importmap">')<html.indexOf("modulepreload:start"),"importmap 이 목록보다 먼저 와야 한다");
const wanted=entryGraph(entries).filter(file=>!entries.includes(file));
const missing=wanted.filter(file=>!listed.includes(file)),extra=listed.filter(file=>!wanted.includes(file));
// 첫 화면이 쓰지 않는 모듈을 많이 미리 받으면 오히려 느려진다.
assert.ok(extra.length<=wanted.length*.1,`쓰지 않는 모듈 ${extra.length}개를 미리 받고 있다. node scripts/module-preload.mjs --write`);
// 월드 코드를 미리 받는 약속(worldCode)은, 그것을 쓰는 loadWorld 가 처음 불릴 수 있는 곳보다 먼저 선언돼 있어야 한다.
// 저장된 방으로 곧장 돌아오는 흐름은 walk.js 를 끝까지 읽기 전에 loadWorld 를 부른다.
const walk=readFileSync(new URL("walk.js",root),"utf8");
const declared=walk.search(/\bworldCode=null\b/),firstUse=walk.search(/\bloadWorld\(\)/);
assert.ok(declared>=0&&firstUse>=0&&declared<firstUse,"worldCode 는 loadWorld() 를 처음 부르는 줄보다 먼저 선언해야 한다");
assert.ok(!/^let worldCode\b/m.test(walk.slice(firstUse)),"worldCode 를 파일 뒤쪽에서 다시 선언하면 안 된다");
console.log(`Module preload: 첫 화면 모듈 ${wanted.length}개 중 ${wanted.length-missing.length}개를 미리 받음`+
 (missing.length||extra.length?` (목록 갱신 권장: node scripts/module-preload.mjs --write)`:"")+".");
