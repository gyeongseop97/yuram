// 모든 scripts/check-*.mjs 검증을 한 번에 돌린다.
//   npm test                 전체 실행
//   npm test -- daegu lanes  이름에 "daegu" 또는 "lanes"가 들어간 검증만
//   CHECK_JOBS=2 npm test    동시에 돌릴 개수 (기본: CPU 코어 수의 절반, 최소 2)
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
const filters = process.argv.slice(2).map(word => word.toLowerCase());
const checks = readdirSync(dir)
  .filter(name => /^check-.+\.mjs$/.test(name))
  .filter(name => !filters.length || filters.some(word => name.toLowerCase().includes(word)))
  .sort();
if (!checks.length) {
  console.error("실행할 검증이 없습니다.");
  process.exit(1);
}
const jobs = Math.max(1, Number(process.env.CHECK_JOBS) || Math.max(2, Math.floor(availableParallelism() / 2)));
const limit = Number(process.env.CHECK_TIMEOUT_MS) || 600000;

function run(name) {
  return new Promise(resolve => {
    const started = Date.now();
    const child = spawn(process.execPath, [dir + name], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", chunk => { output += chunk; });
    child.stderr.on("data", chunk => { output += chunk; });
    const timer = setTimeout(() => { output += "\n시간 초과 (" + limit + "ms)"; child.kill(); }, limit);
    child.on("close", code => {
      clearTimeout(timer);
      resolve({ name, ok: code === 0, seconds: (Date.now() - started) / 1000, output });
    });
  });
}

const results = [];
let next = 0;
async function worker() {
  while (next < checks.length) {
    const result = await run(checks[next++]);
    results.push(result);
    console.log((result.ok ? "통과 " : "실패 ") + result.name + " (" + result.seconds.toFixed(1) + "초)");
  }
}
const started = Date.now();
await Promise.all(Array.from({ length: Math.min(jobs, checks.length) }, worker));

const failed = results.filter(result => !result.ok).sort((a, b) => a.name.localeCompare(b.name));
for (const result of failed) {
  console.log("\n───── " + result.name + " ─────");
  console.log(result.output.trim().split("\n").slice(-40).join("\n"));
}
console.log("\n검증 " + results.length + "개 중 " + (results.length - failed.length) + "개 통과, " + failed.length + "개 실패 · " +
  ((Date.now() - started) / 1000).toFixed(0) + "초");
process.exit(failed.length ? 1 : 0);
