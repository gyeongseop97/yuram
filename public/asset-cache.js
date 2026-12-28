// 다시 방문할 때 정적 파일을 서버에 되묻지 않도록 서비스 워커(sw.js)를 켠다.
// GitHub Pages 판은 판 식별 API 가 다른 출처에 있어 켜지 않는다. 로컬(http)에서도 켜지 않는다.
import {isGitHubPages} from "./hosting.js";

if("serviceWorker" in navigator&&location.protocol==="https:"&&!isGitHubPages())
  addEventListener("load",()=>{navigator.serviceWorker.register("./sw.js").catch(()=>{});});
