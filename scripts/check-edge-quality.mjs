import assert from "node:assert/strict";
import {lightingSamples,previewSamples} from "../public/edge-quality.js";

function device(hdr,preview,depth){
  let queries=0;
  const gl={
    RENDERBUFFER:1,SAMPLES:2,RGBA16F:3,SRGB8_ALPHA8:4,DEPTH_COMPONENT24:5,
    getInternalformatParameter(kind,format,parameter){
      assert.equal(kind,this.RENDERBUFFER);
      assert.equal(parameter,this.SAMPLES);
      queries++;
      return new Int32Array([hdr,preview,depth][format-3]);
    }
  };
  return {getContext:()=>gl,queries:()=>queries};
}

const capable=device([8,4,2],[4],[4,2]);
const desktop=lightingSamples(capable,false),mobile=lightingSamples(capable,true);
assert.equal(desktop(1920,1080),4);
assert.equal(desktop(2304,1296),2);
assert.equal(desktop(3840,2160),0);
assert.equal(desktop(1280,720),4);
assert.equal(mobile(720,1280),4);
assert.equal(mobile(900,1600),2);
assert.equal(mobile(1080,1920),0);
assert.equal(previewSamples(capable),4);
assert.equal(previewSamples(capable),4);
assert.equal(capable.queries(),4,"Cache both formats across frames, resizes and previews");
const limited=device([4],[4,2],[2]);
assert.equal(lightingSamples(limited,false)(800,600),0);
assert.equal(previewSamples(limited),2);
assert.equal(previewSamples(device([4],[],[4])),0);
assert.equal(lightingSamples({},true)(320,240),0);
console.log("Edge smoothing budgets, format support and resize checks passed.");
