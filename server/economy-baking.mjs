import {shopPrice,won} from "../public/economy.js";
import {ensureBungeoTables} from "./bungeo.mjs";

// Only serveOrder receipts carry a quantity. A player's own purchase,
// a friend's gift or simply putting a pastry on display can't generate cash.
export async function bakingSale(db,{room,id,now,request,credit}){
  if(typeof request!=="string"||!/^[a-f0-9]{32}$/.test(request))throw Error("판매 내역을 확인해 주세요.");
  await ensureBungeoTables(db);
  const receipt="room=? AND player=? AND request=?";
  const {results}=await db.prepare(`SELECT at,unpaid_qty FROM bungeo_requests
    WHERE ${receipt} AND at BETWEEN ? AND ? AND unpaid_qty BETWEEN 1 AND 3`)
    .bind(room,id,request,now-5*60_000,now).all();
  const order=results[0];
  if(!order)throw Error("이미 정산했거나 유효한 붕어빵 판매 내역이 없어요.");
  const qty=order.unpaid_qty,amount=shopPrice("bungeoppang")*qty;
  const label="광화문 붕어빵 "+qty+"개 판매";
  credit(amount,label);
  // Recheck and consume in the same transaction as the optimistic ledger
  // write. A failed revision check must leave the sale claimable on retry.
  const unpaid=receipt+" AND at=? AND unpaid_qty=?";
  const args=[room,id,request,order.at,qty];
  return {
    message:label+" · +"+won(amount),
    match:` AND EXISTS (SELECT 1 FROM bungeo_requests WHERE ${unpaid})`,
    args,
    consume:db.prepare(`UPDATE bungeo_requests SET unpaid_qty=NULL WHERE changes()=1 AND ${unpaid}`).bind(...args)
  };
}
