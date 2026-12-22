import {riverDistance,tipValues,songLength} from "../public/river-busking.js";
import {won} from "../public/economy.js";

// A short-lived binding between an authenticated session and its wallet.
// Neither the wallet secret nor a long-lived account identifier is broadcast.
export async function buskTransaction(db,cmd,{room,id,owner,now,position,city,debit,state,ledger}){
  const {start,target,amount}=cmd;
  if(city!=="daegu"||riverDistance(position)>16||!Number.isFinite(start)||start>now+1500||start+songLength<=now)
    throw Error("강정보 무대에서 연주가 끝나기 전에 후원할 수 있어요.");
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS river_busking(room TEXT,id TEXT,owner TEXT,start REAL,PRIMARY KEY(room,id))").bind(),
    db.prepare("DELETE FROM river_busking WHERE start<=?").bind(now-songLength)
  ]);
  if(cmd.type==="buskOpen"){
    if(riverDistance(position)>10)throw Error("무대 앞으로 가까이 와 주세요.");
    return {message:"",consume:db.prepare(
      "INSERT OR REPLACE INTO river_busking(room,id,owner,start) SELECT ?,?,?,? WHERE changes()=1"
    ).bind(room,id,owner,start)};
  }
  if(typeof target!=="string"||!/^[a-f0-9]{32}$/.test(target)||target===id||!tipValues.includes(amount))
    throw Error("후원 상대와 금액을 확인해 주세요.");
  if(state.lastBuskTip>=start)throw Error("한 곡에 한 번만 후원할 수 있어요.");
  const [players]=await db.batch([db.prepare(`SELECT a.owner,a.snapshot,a.revision,w.avatar FROM river_busking r
    JOIN travel_accounts a ON a.owner=r.owner JOIN walkers w ON w.id=r.id AND w.room=r.room
    WHERE r.room=? AND r.id=? AND r.start=? AND w.updated>=?`).bind(room,target,start,now-12000)]);
  const other=players.results[0],p=other&&JSON.parse(other.avatar);
  if(!p||other.owner===owner||p.daeguRide?.kind!=="busking"||p.daeguRide.start!==start||riverDistance(p)>1.5)
    throw Error("지금 이 무대에서 연주 중인 다른 여행자에게만 후원할 수 있어요.");
  const recipient=JSON.parse(other.snapshot);
  debit(amount,"강정보 버스킹 후원");
  ledger(recipient,now).credit(amount,"강정보 버스킹 후원금");
  state.lastBuskTip=start;
  // Both ledger revisions are checked by the first statement. The second
  // update runs only if that debit succeeded, in the same SQLite transaction.
  return {
    message:"연주자에게 "+won(amount)+" 보냈어요.",
    match:" AND EXISTS (SELECT 1 FROM travel_accounts WHERE owner=? AND revision=?)",
    args:[other.owner,other.revision],
    consume:db.prepare("UPDATE travel_accounts SET snapshot=?, revision=revision+1 WHERE owner=? AND revision=? AND changes()=1")
      .bind(JSON.stringify(recipient),other.owner,other.revision)
  };
}
