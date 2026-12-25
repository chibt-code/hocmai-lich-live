import {render,dateISO,timeRange,monday,addDay} from './render.js';
import {demoWeek} from './demo.js';
import {isOwner,isSameOrigin,authRoute} from './auth.js';
import page from './page.js';
import {makeSyncScript} from './sync-admin.js';
const norm=x=>String(x??'').trim().normalize('NFC');
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const txt=(s,status=400)=>new Response(s,{status,headers:{'content-type':'text/plain; charset=utf-8'}});
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const dd=s=>s.slice(8)+'/'+s.slice(5,7);
const groupID=(a,b)=>{const key=a+'\x1f'+b;let h=2166136261;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);return (a+'-'+b).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90)+'-'+(h>>>0).toString(36)};
const imgURL=(start,id)=>'/image/'+start+'/'+id+'.png';
function sanitize(start,rows){
 if(!validDate(start)||monday(start)!==start)throw new Error('Ngày bắt đầu phải là thứ Hai (YYYY-MM-DD).');
 if(!Array.isArray(rows)||rows.length>1500)throw new Error('Cần mảng tối đa 1.500 dòng.');
 const end=addDay(start,6),dateRange=dd(start)+'-'+dd(end),groups=new Map(),unassigned=[];let excluded=0,invalid=0;
 for(const item of rows){if(!item||typeof item!=='object'){invalid++;continue}let r={};for(const k of ['subject','lesson','teacher','date','time','stage','week','exam','path','course','notice'])r[k]=norm(item[k]).slice(0,k==='notice'?12000:k==='lesson'?600:k==='course'?300:170);
 let d=dateISO(r.date);let wk=r.week.match(/^W\d+\s*\(\s*(\d{1,2}\/\d{1,2})\s*[-–]\s*(\d{1,2}\/\d{1,2})\s*\)$/i);
 const fix=s=>s.split('/').map(x=>x.padStart(2,'0')).join('/');
 if(!wk||fix(wk[1])+'-'+fix(wk[2])!==dateRange||!r.exam){excluded++;continue}
 if(!d||d<start||d>end||!timeRange(r.time)||!r.subject){invalid++;continue}
 if(!r.path){excluded++;unassigned.push(r);continue}
 let id=groupID(r.exam,r.path),key=r.week+'\x1f'+r.exam+'\x1f'+r.path;
 if(groups.has(id)&&groups.get(id).key!==key){id=groupID(r.exam,r.path+'-'+r.week)}
 if(!groups.has(id))groups.set(id,{id,key,start,week:r.week,exam:r.exam,path:r.path,rows:[]});
 groups.get(id).rows.push(r);
 }
 let list=[...groups.values()].map(({key,...g})=>({...g,rows:g.rows.sort((a,b)=>dateISO(a.date).localeCompare(dateISO(b.date))||timeRange(a.time)[0]-timeRange(b.time)[0])})).sort((a,b)=>a.exam.localeCompare(b.exam,'vi')||a.path.localeCompare(b.path,'vi'));
 return {start,end,updatedAt:new Date().toISOString(),groups:list,unassigned,excluded,invalid};
}
function demoBases(env){
 if(!env.DEMO||env.BUCKET)return new Map();
 const demo=demoWeek(); const snap=sanitize(demo.start,demo.rows);
 return new Map([[demo.start,snap]]);
}
async function snapshot(env,start){let o=await env.BUCKET?.get('weeks/'+start+'.json');return o?await o.json():demoBases(env).get(start)||null}
const localMonday=()=>monday(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
const SYNC_KEY='sync/key.json',SYNC_CATALOG='sync/catalog.json';
async function getJson(env,key){let o=await env.BUCKET?.get(key);return o?await o.json():null}
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const safeEqual=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
const labelFor=s=>s.groups[0]?.week||s.unassigned[0]?.week||s.weekLabel||'';
async function weeks(env){
 let items=new Map([...demoBases(env)].map(([k,v])=>[k,labelFor(v)]));if(env.BUCKET){let cursor;do{let list=await env.BUCKET.list({prefix:'weeks/',cursor,limit:1000,include:['customMetadata']});for(let o of list.objects){let m=o.key.match(/^weeks\/(\d{4}-\d{2}-\d{2})\.json$/);if(m)items.set(m[1],o.customMetadata?.weekLabel||items.get(m[1])||'')}cursor=list.truncated?list.cursor:undefined}while(cursor)}
 let catalog=await getJson(env,SYNC_CATALOG),cutoff=localMonday();
 let starts=[...items.keys()].sort().reverse(),upcoming=[];
 if(catalog){upcoming=catalog.weeks.filter(w=>w.start>=cutoff).map(({start,label})=>({start,label}));starts=[...new Set([...starts.filter(w=>w<cutoff),...upcoming.map(w=>w.start)])].sort().reverse()}
 else {let list=[...items].filter(([start])=>start>=cutoff).sort(([a],[b])=>a.localeCompare(b));for(let i=0;i<list.length;i+=8){let batch=await Promise.all(list.slice(i,i+8).map(async([start,hint])=>({start,label:hint||labelFor(await snapshot(env,start)||{groups:[],unassigned:[]})})));upcoming.push(...batch.filter(w=>w.label))}}
 upcoming.sort((a,b)=>a.start.localeCompare(b.start));
 return {weeks:starts,upcoming,lastSync:catalog?.checkedAt||null};
}
async function syncStatus(env){let [key,catalog]=await Promise.all([getJson(env,SYNC_KEY),getJson(env,SYNC_CATALOG)]);return {configured:!!key,lastSync:catalog?.checkedAt||null,weekCount:catalog?.weeks?.filter(x=>x.start>=localMonday()).length||0}}
async function syncAll(env,a){
 if(!env.BUCKET)throw Error('Kho dữ liệu chưa sẵn sàng.');
 if(!env.SHEET_ID||a.sourceId!==env.SHEET_ID||a.gid!==Number(env.SHEET_GID)||!Number.isInteger(a.sourceRowCount)||a.sourceRowCount<1||!Array.isArray(a.rows)||a.rows.length>12000||a.rows.length>a.sourceRowCount)throw Error('Nguồn hoặc dữ liệu đồng bộ không hợp lệ.');
 let cutoff=localMonday(),map=new Map(),bad=0;
 for(let r of a.rows){
  if(!r||typeof r!=='object'){bad++;continue}
  const d=dateISO(r.date);if(!d||!validDate(d)){bad++;continue}
  let start=monday(d);if(start<cutoff)continue;
  let label=norm(r.week),m=label.match(/^W\d+\s*\(\s*(\d{1,2}\/\d{1,2})\s*[-–]\s*(\d{1,2}\/\d{1,2})\s*\)$/i),fix=x=>x.split('/').map(t=>t.padStart(2,'0')).join('/');
  if(!m||fix(m[1])+'-'+fix(m[2])!==dd(start)+'-'+dd(addDay(start,6))){bad++;continue}
  if(!map.has(start))map.set(start,{label,rows:[]});let g=map.get(start);g.rows.push(r);
 }
 if(a.rows.length&&map.size===0)throw Error('Không xác định được tuần hợp lệ; giữ dữ liệu cũ.');
 if(bad>Math.max(5,Math.floor(a.rows.length*0.05)))throw Error('Quá nhiều dòng sai ngày/tuần; giữ dữ liệu cũ.');
 const previous=await getJson(env,SYNC_CATALOG),prior=new Map((previous?.weeks||[]).map(w=>[w.start,w])),now=new Date().toISOString(),entries=[],writes=[];
 for(const [start,g] of [...map].sort(([a],[b])=>a.localeCompare(b))){
   const snap=sanitize(start,g.rows);snap.weekLabel=g.label;
   const hash=await sha(JSON.stringify([snap.groups,snap.unassigned,snap.excluded,snap.invalid,g.label]));
   entries.push({start,label:g.label,hash});
   if(prior.get(start)?.hash!==hash){snap.updatedAt=now;writes.push([start,snap]);}
 }
 // The catalog is committed only after all changed weekly snapshots are stored.
 for(let i=0;i<writes.length;i+=5)await Promise.all(writes.slice(i,i+5).map(([start,snap])=>env.BUCKET.put('weeks/'+start+'.json',JSON.stringify(snap),{httpMetadata:{contentType:'application/json'},customMetadata:{weekLabel:snap.weekLabel}})));
 await env.BUCKET.put(SYNC_CATALOG,JSON.stringify({checkedAt:now,weeks:entries}),{httpMetadata:{contentType:'application/json'}});
 return {weekCount:entries.length,changed:writes.length,checkedAt:now,skipped:bad};
}

function summary(snap){return {start:snap.start,end:snap.end,updatedAt:snap.updatedAt,excluded:snap.excluded,invalid:snap.invalid,groups:snap.groups.map(g=>({id:g.id,exam:g.exam,path:g.path,week:g.week,count:g.rows.length,url:imgURL(g.start,g.id)}))}}
async function publish(env,args){
 if(!env.BUCKET)throw Error('Kho dữ liệu chưa sẵn sàng.');
 let snap=sanitize(args.start,args.rows);if(!snap.groups.length)throw Error('Không có dữ liệu hợp lệ trùng tuần, kỳ thi/lớp và lộ trình; giữ nguyên ảnh đã xuất.');
 await env.BUCKET.put('weeks/'+snap.start+'.json',JSON.stringify(snap),{httpMetadata:{contentType:'application/json'},customMetadata:{weekLabel:labelFor(snap)}});
 const result=await snapshot(env,snap.start);return summary(result);
}
const out=(id,result)=>json({jsonrpc:'2.0',id,result});
async function mcp(req,env){let q=await req.json();let {id,method,params}=q;
 if(method==='server/discover')return out(id,{supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
 if(method==='initialize')return out(id,{protocolVersion:params?.protocolVersion||'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'HOCMAI Lịch học tuần',version:'1.0.0'}});
 if(method==='notifications/initialized')return new Response(null,{status:202});
 if(method==='tools/list')return out(id,{tools:[{name:'publish_week',description:'Owner only. Save a complete weekly snapshot from Google Sheets Lịch Live. Group strictly by exact AE (week text), AG (exam), AH (path); return permanent public PNG links. Supply all matching rows for the Monday date; do not submit private internal columns.',inputSchema:{type:'object',required:['start','rows'],properties:{start:{type:'string',description:'Monday YYYY-MM-DD in Asia/Ho_Chi_Minh'},rows:{type:'array',items:{type:'object',required:['subject','lesson','teacher','date','time','stage','week','exam','path'],properties:Object.fromEntries(['subject','lesson','teacher','date','time','stage','week','exam','path','course','notice'].map(k=>[k,{type:'string'}]))}}},additionalProperties:false}},{name:'list_week_images',description:'Read the stored schedule image links and number of lessons for a Monday. No mutation.',inputSchema:{type:'object',required:['start'],properties:{start:{type:'string'}}}}]});
 if(method==='tools/call'){try{let v;if(params?.name==='publish_week'){if(!isOwner(req,env)||!isSameOrigin(req))throw Error('Chỉ chủ sở hữu được cập nhật ảnh lịch.');v=await publish(env,params.arguments)}else if(params?.name==='list_week_images'){let s=await snapshot(env,params.arguments.start);if(!s)throw Error('Tuần chưa có ảnh.');v=summary(s)}else throw Error('Tool không hỗ trợ.');return out(id,{content:[{type:'text',text:JSON.stringify(v)}]})}catch(e){return out(id,{isError:true,content:[{type:'text',text:e.message}]})}}
 return json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}},404)
}
export default {async fetch(req,env,ctx){try{let u=new URL(req.url),p=u.pathname,owner=isOwner(req,env);
 const auth=await authRoute(req,env);if(auth)return auth;
 if(p==='/mcp'&&req.method==='POST')return mcp(req,env);
 if(p==='/api/weeks'&&req.method==='GET')return json(await weeks(env));
 if(p==='/api/week'&&req.method==='GET'){let start=u.searchParams.get('start');if(!validDate(start||''))return txt('Ngày không hợp lệ');let s=await snapshot(env,start);return s?json(summary(s)):txt('Tuần chưa có ảnh',404)}
 if(p==='/api/notices'&&req.method==='GET'){let start=u.searchParams.get('start');if(!validDate(start||''))return txt('Ngày không hợp lệ');let s=await snapshot(env,start);if(!s)return txt('Tuần chưa có dữ liệu',404);let rows=s.groups.flatMap(g=>g.rows).concat(s.unassigned||[]).map(r=>({...Object.fromEntries(['subject','lesson','teacher','date','time','stage','week','exam','path','course','notice'].map(k=>[k,r[k]||''])),dateISO:dateISO(r.date)})).sort((a,b)=>a.dateISO.localeCompare(b.dateISO)||timeRange(a.time)[0]-timeRange(b.time)[0]);return json({start:s.start,end:s.end,updatedAt:s.updatedAt,excluded:s.excluded,invalid:s.invalid,rows})}
 if(p==='/api/sync/status'&&req.method==='GET')return json(await syncStatus(env));
 if(p==='/api/sync/key'&&req.method==='POST'){
  if(!owner||req.headers.get('origin')!==u.origin)return txt('Chỉ chủ sở hữu được tạo mã kết nối.',403);
  if(!env.BUCKET||!env.SHEET_ID||!Number.isSafeInteger(Number(env.SHEET_GID)))return txt('Chưa cấu hình kho dữ liệu hoặc Google Sheets.',503);
  const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  await env.BUCKET.put(SYNC_KEY,JSON.stringify({hash:await sha(key),createdAt:new Date().toISOString()}));
  return json({script:makeSyncScript(u.origin,key,env.SHEET_ID,Number(env.SHEET_GID))});
 }
 if(p==='/api/sync/live'&&req.method==='POST'){
  const provided=req.headers.get('x-hocmai-sync-key')||'',key=provided.length===64?await getJson(env,SYNC_KEY):null;
  if(!key||!safeEqual(key.hash,await sha(provided)))return txt('Mã kết nối không hợp lệ.',403);
  if(Number(req.headers.get('content-length')||0)>4000000)return txt('Dữ liệu quá lớn.',413);
  let raw=await req.text();if(new TextEncoder().encode(raw).length>4000000)return txt('Dữ liệu quá lớn.',413);
  return json(await syncAll(env,JSON.parse(raw)));
 }
 if(p==='/api/publish'&&req.method==='POST'){if(Number(req.headers.get('content-length')||0)>4000000)return txt('Dữ liệu quá lớn.',413);if(!owner)return txt('Chỉ chủ sở hữu được cập nhật.',403);if(req.headers.get('origin')!==u.origin)return txt('Origin không hợp lệ.',403);let a=await req.json();return json(await publish(env,a))}
 const match=p.match(/^\/image\/(\d{4}-\d{2}-\d{2})\/([a-z0-9-]+)\.png$/);
 if(match&&req.method==='GET'){
 let s=await snapshot(env,match[1]);let g=s?.groups.find(x=>x.id===match[2]);if(!g)return txt('Không có ảnh cho tổ hợp này.',404);
 let blob=await render(g);return new Response(blob,{headers:{'content-type':'image/png','cache-control':'public, no-cache, must-revalidate','content-disposition':'inline; filename="'+match[1]+'-'+match[2]+'.png"'}})
 }
 if((p==='/'||p==='/admin')&&req.method==='GET'){return new Response(page(owner,p==='/admin',{preview:env.PREVIEW,demo:env.DEMO&&!env.BUCKET,storage:!!env.BUCKET,sheetId:owner?env.SHEET_ID:null,sheetGid:owner?env.SHEET_GID:null}),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}})}
 return txt('Không tìm thấy trang.',404);
 }catch(e){console.error('Lỗi xử lý lịch học:',e?.name||'Error');const message=typeof e?.message==='string'&&/^(Ngày bắt đầu|Cần mảng|Nguồn hoặc dữ liệu|Không xác định được|Quá nhiều dòng|Không có dữ liệu|Kho dữ liệu|Không đọc được)/.test(e.message)?e.message:'Không thực hiện được. Vui lòng kiểm tra lại cấu hình hoặc dữ liệu.';return txt(message,500)}}};
