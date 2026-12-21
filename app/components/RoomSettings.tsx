"use client";
import {useEffect,useState} from "react";
import {signIn} from "next-auth/react";
type Policy={limit:number;paused:boolean;blocked:boolean;pending:number;signedIn:boolean;isHost:boolean;participants:{id:string;blocked:boolean}[]};
export function RoomSettings({hostId}:{hostId:string}){
 const [policy,setPolicy]=useState<Policy|null>(null),[limit,setLimit]=useState(3),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const endpoint="/api/rooms/"+encodeURIComponent(hostId)+"/settings";
 async function refresh(){try{const r=await fetch(endpoint);if(!r.ok)throw Error();const p=await r.json();setPolicy(p);return p}catch{setMessage("Room settings unavailable. Try again.");return null}}
 useEffect(()=>{let active=true;fetch(endpoint).then(r=>r.ok?r.json():Promise.reject()).then(p=>{if(active){setPolicy(p);setLimit(p.limit)}}).catch(()=>{if(active)setMessage("Room settings unavailable. Try again.")});const timer=setInterval(()=>void refresh(),10000);return()=>{active=false;clearInterval(timer)}},[hostId]);
 async function change(url:string,method:string,body?:unknown){
  setBusy(true);setMessage("");
  try{const r=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw Error(data.message||"Couldn’t update room");await refresh();setMessage("Room updated.")}
  catch(e){setMessage(e instanceof Error?e.message:"Please try again.")}
  finally{setBusy(false)}
 }
 return <section className="room-policy" aria-label="Room rules">
  <div><span className="policy-kicker">ROOM RULES</span><h2>A little space for everyone.</h2></div>
  {!policy?<button onClick={()=>void refresh()}>Load room settings</button>:<>
   <p>{policy.limit} pending tracks per listener · 20 tracks per room</p>
   <p role="status">{policy.blocked?"The host has blocked your submissions and votes. You can still view the queue.":policy.paused?"New submissions are paused. Voting remains open.":policy.signedIn?Math.max(0,policy.limit-policy.pending)+" of your queue spots available":"Sign in to add tracks and vote."}</p>
   {!policy.signedIn&&<button onClick={()=>signIn("google",{callbackUrl:window.location.href})}>Join with Google</button>}
   {policy.isHost&&<details><summary>Manage room</summary><div className="policy-controls">
    <label>Tracks per listener <select value={limit} onChange={e=>setLimit(Number(e.target.value))}>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
    <button disabled={busy} onClick={()=>void change(endpoint,"PATCH",{limit,paused:policy.paused})}>Save limit</button>
    <button disabled={busy} onClick={()=>void change(endpoint,"PATCH",{limit:policy.limit,paused:!policy.paused})}>{policy.paused?"Resume submissions":"Pause submissions"}</button>
   </div><h3>Participants</h3><p className="policy-help">Blocking stops additions and votes. Remove unwanted tracks separately in the queue.</p>
   {!policy.participants.length&&<p>No listeners have submitted tracks yet.</p>}
   {policy.participants.map(p=><div className="policy-person" key={p.id}><span>Listener {p.id.slice(0,8)} {p.blocked?"· Blocked":""}</span><button disabled={busy} onClick={()=>void change("/api/rooms/"+hostId+"/participants/"+p.id+"/block",p.blocked?"DELETE":"PUT")}>{p.blocked?"Unblock":"Block"}</button></div>)}
   </details>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>
}
