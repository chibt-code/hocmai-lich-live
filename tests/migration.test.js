import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../lib/worker.js';
import {memoryBucket} from '../lib/storage.js';
import {demoWeek} from '../lib/demo.js';
import {groupNotices} from '../lib/notices.js';
import {normalizedRequest} from '../api/entry.js';

const base='https://preview.example.test';
const syntheticPassword='test-only-'+ 'P'.repeat(30);
const env={BUCKET:memoryBucket(),PREVIEW:true,DEMO:true,SHEET_ID:'sheet-test',SHEET_GID:'123',ADMIN_PASSWORD:syntheticPassword,ADMIN_SESSION_SECRET:'test-only-session-'+ 'S'.repeat(40)};
const request=(path,options={})=>new Request(base+path,options);
const call=(path,options={},e=env)=>worker.fetch(request(path,options),e);
const post=(path,body,headers={})=>call(path,{method:'POST',headers:{origin:base,'content-type':'application/json',...headers},body:JSON.stringify(body)});
const demo=demoWeek();
let cookie,syncKey;
test('Preview renders original web UI and clearly labels synthetic demo; prod has no demo data',async()=>{
 const e={PREVIEW:true,DEMO:true};
 const home=await call('/',{},e),html=await home.text();
 assert.equal(home.status,200); for(const phrase of ['LỊCH LIVE','TOPUNI','Xuất ảnh lịch học','Thông báo lịch học','BẢN KIỂM THỬ','Dữ liệu minh họa','imageFilters'])assert.ok(html.includes(phrase),phrase);
 const wk=await (await call('/api/weeks',{},e)).json();assert.equal(wk.weeks.length,1);assert.equal(wk.upcoming[0].start,demo.start);
 const prod=await (await call('/api/weeks',{},{})).json();assert.deepEqual(prod.weeks,[]);
});
test('Rewrite route preserves query parameters and public origin',()=>{let r=normalizedRequest(request('/api/entry?__route=%2Fapi%2Fweek&start=2026-12-21'));assert.equal(new URL(r.url).pathname,'/api/week');assert.equal(new URL(r.url).searchParams.get('start'),'2026-12-21');assert.equal(new URL(r.url).origin,base);});
test('Unauthenticated admin mutation rejected, impersonated platform identity rejected',async()=>{
 assert.equal((await call('/admin')).status,200);
 assert.equal((await post('/api/publish',demo,{'oai-authenticated-user-email':'admin@example.test'})).status,403);
 assert.equal((await post('/api/sync/key',{})).status,403);
 assert.equal((await post('/api/sync/live',{sourceId:'sheet-test'})).status,403);
});
test('Login protects session; wrong password fails, valid password gets signed HttpOnly cookie',async()=>{
 let res=await call('/admin/login',{method:'POST',headers:{origin:base,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:'wrong'})});assert.equal(res.status,401);
 res=await call('/admin/login',{method:'POST',headers:{origin:base,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:syntheticPassword})});assert.equal(res.status,303);const sc=res.headers.get('set-cookie');assert.ok(sc.includes('HttpOnly')&&sc.includes('Secure')&&sc.includes('SameSite=Strict'));cookie=sc.split(';')[0];
 const page=await (await call('/admin',{headers:{cookie}})).text();assert.ok(page.includes('Đồng bộ tự động từ Google Sheets'));assert.ok(page.includes('Đăng xuất'));
 const broken=cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a');assert.equal((await post('/api/publish',demo,{cookie:broken})).status,403);
 assert.equal((await post('/api/publish',demo,{cookie,origin:'https://evil.example.test'})).status,403);
});
test('Publish week and export valid PNG; schedule contains distinct exam/path groups',async()=>{
 const res=await post('/api/publish',demo,{cookie});assert.equal(res.status,200);const s=await res.json();assert.ok(s.groups.length>=6);assert.ok(s.groups.some(g=>g.exam==='HSA'&&g.path==='VIP 1'));
 const img=await call(s.groups.find(g=>g.exam==='HSA'&&g.path==='VIP 1').url);assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/png');const b=Buffer.from(await img.arrayBuffer());assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(b.readUInt32BE(16)>500);assert.ok(b.readUInt32BE(20)>200);
 const notices=await (await call('/api/notices?start='+demo.start)).json();assert.equal(notices.rows.length,demo.rows.length);const groups=groupNotices(notices.rows);
 assert.ok(groups.some(g=>g.exam==='HSA'&&g.rows.length===2&&g.body.split('\n')[1]==='(Em đăng ký tổ hợp môn nào thì học theo tổ hợp môn đó)'));
 assert.ok(groups.some(g=>g.exam==='HSA/QDA'&&g.rows.length===1&&g.body.split('\n')[1]==='(Dành cho học sinh đăng ký môn học này)'));
 assert.ok(groups.some(g=>g.exam==='TSA'&&!g.hasCombinationNote));
});
test('Apps Script generated only for owner, independent handlers; authorized sync updates private store',async()=>{
 const res=await post('/api/sync/key',{},{cookie});assert.equal(res.status,200);const {script}=await res.json();assert.ok(script.includes('setupHocmaiVercelSync'));assert.ok(!script.includes("setupHocmaiSync()"));new Function(script);
 syncKey=script.match(/HOCMAI_VERCEL_SYNC_KEY = "([a-f0-9]{64})"/)[1];
 const payload={sourceId:'sheet-test',gid:123,sourceRowCount:demo.rows.length,rows:demo.rows};
 assert.equal((await post('/api/sync/live',payload,{'x-hocmai-sync-key':'x'.repeat(64)})).status,403);
 let sync=await post('/api/sync/live',payload,{'x-hocmai-sync-key':syncKey});assert.equal(sync.status,200);let a=await sync.json();assert.equal(a.weekCount,1);assert.equal(a.changed,1);
 sync=await post('/api/sync/live',payload,{'x-hocmai-sync-key':syncKey});a=await sync.json();assert.equal(a.changed,0);
 const status=await (await call('/api/sync/status')).json();assert.equal(status.configured,true);assert.ok(status.lastSync);
});
test('No accidental mutation through MCP auth headers; logout expires cookie',async()=>{
 const q=await post('/mcp',{id:1,method:'tools/call',params:{name:'publish_week',arguments:demo}},{'oai-authenticated-user-email':'fake@example.test'});assert.equal((await q.json()).result.isError,true);
 const out=await call('/admin/logout',{method:'POST',headers:{origin:base,cookie}});assert.equal(out.status,303);assert.ok(out.headers.get('set-cookie').includes('Max-Age=0'));
});

test('Migration CSV can include historical weeks and exposes bulk import only to the owner',async()=>{
 const {default:page}=await import('../lib/page.js');
 const {runInNewContext}=await import('node:vm');
 const admin=page(true,true,{preview:true,storage:true,sheetId:'sampleSheet12345',sheetGid:'123'});
 const visitor=page(false,false,{preview:true,storage:true});
 assert.ok(admin.includes('id="importAllCSV"')&&admin.includes('id="csvHistory"'));
 assert.ok(admin.includes('sampleSheet12345'));
 assert.ok(!visitor.includes('sampleSheet12345')&&!visitor.includes('id="importAllCSV"'));
 const code=admin.slice(admin.indexOf('function parseCSV(text)'),admin.indexOf('function selectedImportWeeks()'));
 const parse=runInNewContext(code+'; parseScheduleCSV');
 const row=(date,week,exam,path,notice)=>{let r=Array(35).fill('');r[0]='Vật lí';r[2]='Bài mẫu';r[3]='GV mẫu';r[4]=date;r[6]='18:00-20:00';r[29]='Tổng ôn';r[30]=week;r[32]=exam;r[33]=path;r[34]=notice;return r.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')};
 let result=parse('\uFEFF'+[row('14/12/2026','W51 (14/12-20/12)','HSA','VIP 1','Thông báo\nDòng "hai"'),row('21/12/2026','W52 (21/12-27/12)','HSA','VIP 1','Mẫu'),row('21/12/2026','W51 (14/12-20/12)','HSA','VIP 1','Sai tuần'),row('21/12/2026','W52 (21/12-27/12)','','VIP 1','Thiếu kỳ thi')].join('\r\n'));
 assert.equal(result.size,2);assert.equal(result.get('2026-12-14')[0].notice,'Thông báo\nDòng "hai"');assert.equal(result.get('2026-12-21').length,1);
});
