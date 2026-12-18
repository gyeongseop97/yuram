// Install the two build-only packages in a scratch directory with
// npm install --prefix <dir> --ignore-scripts --no-save @pixiv/three-vrm-springbone@3.6.1 esbuild@0.25.12
// Then run node scripts/vendor-springbone.mjs <dir>. Three is provided by
// the game so importing the walker's shared constants stays inexpensive.
import {createRequire} from "node:module";
import {resolve,dirname} from "node:path";
import {readFileSync,writeFileSync} from "node:fs";
const from=createRequire(resolve(process.argv[2]??".","package.json"));
const pkg=from.resolve("@pixiv/three-vrm-springbone/package.json");
const info=from(pkg),base=dirname(pkg);
if(info.version!=="3.6.1"||info.license!=="MIT")throw Error("Check upstream version, source boundaries and license");
const original=readFileSync(resolve(base,info.main),"utf8");
const license=readFileSync(resolve(base,"LICENSE"),"utf8");
const selected=[
  ["VRMSpringBoneColliderShape","VRMSpringBoneColliderShapeCapsule"],
  ["VRMSpringBoneColliderShapeSphere","helpers/utils/ColliderShapeCapsuleBufferGeometry"],
  ["VRMSpringBoneLimitCone","helpers/utils/LimitConeBufferGeometry"],
  ["VRMSpringBoneCollider","VRMSpringBoneLoaderPlugin"]
].map(([start,end])=>{
  const a=original.indexOf("// src/"+start+".ts"),b=original.indexOf("// src/"+end+".ts",a+1);
  if(a<0||b<=a)throw Error("Missing "+start);
  return original.slice(a,b);
}).join("\n");
// Keep upstream simulation, constraints and collision code unchanged.
// Omit glTF importers and debug geometry and inject the same namespace the
// rest of the procedural avatar already uses.
const body=selected.replace(/^import \* as THREE\d* from "three";$/gm,"").replace(/\bTHREE\d+\b/g,"THREE");
const code="export function springBoneClasses(THREE){\n"+body+
  "\nreturn {VRMSpringBoneJoint,VRMSpringBoneLimitCone,VRMSpringBoneCollider,VRMSpringBoneColliderShapeSphere};}";
const result=from("esbuild").transformSync(code,{minify:true,format:"esm",target:"es2020"});
writeFileSync(new URL("../public/three-vrm-springbone-license.txt",import.meta.url),license);
writeFileSync(new URL("../public/three-vrm-springbone.js",import.meta.url),
  "/*! @pixiv/three-vrm-springbone "+info.version+" | MIT | https://github.com/pixiv/three-vrm\n"+
  "    Built by scripts/vendor-springbone.mjs\n"+license+"*/\n"+result.code);
