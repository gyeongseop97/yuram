// three.js를 CDN 대신 저장소에서 직접 내보내도록 public/vendor/three/ 로 복사한다.
// three 버전을 올릴 때: package.json의 three 버전을 바꾸고 npm install 후
//   node scripts/vendor-three.mjs
// 를 실행한다. 게임은 public/index.html의 importmap으로 이 사본을 읽는다.
import {createRequire} from "node:module";
import {dirname,resolve} from "node:path";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
const require=createRequire(import.meta.url);
// three는 package.json을 exports로 내보내지 않으므로 진입 파일 위치에서 거슬러 올라간다.
const base=resolve(dirname(require.resolve("three")),"..");
const version=JSON.parse(readFileSync(resolve(base,"package.json"),"utf8")).version;
const out=new URL("../public/vendor/three/",import.meta.url);
mkdirSync(out,{recursive:true});
const read=file=>readFileSync(resolve(base,file),"utf8");
const write=(name,text)=>writeFileSync(new URL(name,out),text);
write("three.module.min.js",read("build/three.module.min.js"));
write("three.core.min.js",read("build/three.core.min.js"));
// 부가 모듈은 한 폴더에 모으므로 서로를 가리키는 상대 경로만 고친다.
const loader=read("examples/jsm/loaders/GLTFLoader.js");
if(!loader.includes("'../utils/BufferGeometryUtils.js'"))throw Error("GLTFLoader의 import 경로가 바뀌었습니다. 스크립트를 확인하세요.");
write("GLTFLoader.js",loader.replace("'../utils/BufferGeometryUtils.js'","'./BufferGeometryUtils.js'"));
write("BufferGeometryUtils.js",read("examples/jsm/utils/BufferGeometryUtils.js"));
write("meshopt_decoder.module.js",read("examples/jsm/libs/meshopt_decoder.module.js"));
write("LICENSE.txt",read("LICENSE"));
write("VERSION.txt",version+"\n");
console.log("three "+version+" → public/vendor/three/");
