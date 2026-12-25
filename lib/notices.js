export function groupNotices(rows){
 const start=r=>{let m=r.time.match(/(\d{1,2})\s*(?:h|:|g)\s*(\d{1,2})?/i);return m?+m[1]*60+ +(m[2]||0):1440};
 const title=r=>{let first=(r.notice||'').split(/\r?\n/)[0];let m=first.match(/\[[^\]]+\]\s*\|\s*(.+)/);return m?m[1].trim():(r.subject.startsWith('Thực chiến')?r.subject:[r.stage,r.subject].filter(Boolean).join(' '))};
 const stage=r=>{let t=title(r);let m=t.match(/^(Thực chiến|Luyện đề|Tổng ôn|Nền tảng|Bổ trợ|Ôn luyện|Củng cố nền tảng)/i);return m?m[0]:r.stage||'Lịch học'};
 const combinationNote='(Em đăng ký tổ hợp môn nào thì học theo tổ hợp môn đó)';
 const singleSubjectNote='(Dành cho học sinh đăng ký môn học này)';
 const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');
 const isComboExam=s=>['hsa','hsa/qda','qda'].includes(normal(s).replace(/\s*\/\s*/g,'/'));
 const isComboSubject=s=>/^(?:(?:mon|thuc chien|bo tro|tong on|luyen de|nen tang|cung co nen(?: tang)?|on luyen)\s+)*(?:vat\s+l[yi]|l[yi]|hoa(?:\s+hoc)?|sinh(?:\s+hoc)?|lich\s+su|su|dia(?:\s+l[yi])?)$/.test(normal(s));
 const addCombinationNote=(body,note)=>{
  const newline=body.includes('\r\n')?'\r\n':'\n';
  let lines=body.split(/\r?\n/).filter(line=>![combinationNote,singleSubjectNote].includes(line.trim()));
  let headerIndex=lines.findIndex(line=>/lich hoc live\b/.test(normal(line)));
  if(headerIndex<0)headerIndex=lines.findIndex(line=>line.trim());
  lines.splice(headerIndex+1,0,note);
  return lines.join(newline);
 };
 const byTime=(a,b)=>a.dateISO.localeCompare(b.dateISO)||start(a)-start(b);
 let groups=new Map();
 for(const r of [...rows].sort(byTime)){let k=JSON.stringify([r.dateISO,r.exam,r.path]);if(!groups.has(k))groups.set(k,{key:k,date:r.date,dateISO:r.dateISO,exam:r.exam,path:r.path,rows:[]});groups.get(k).rows.push(r)}
 return [...groups.values()].map(g=>{
 const stages=[...new Set(g.rows.map(stage))];let complete=g.rows.every(r=>r.notice);let body;
 const fallback=r=>['🔔 LỊCH HỌC LIVE HÔM NAY ['+r.date+'] | '+title(r),'⏰ '+r.time+' | 👨‍🏫 '+(r.subject.startsWith('Thực chiến')?'Mentor':'Giáo viên')+' '+r.teacher,'📚 Bài học: '+r.lesson].join('\n');
 if(g.rows.length===1){body=g.rows[0].notice||fallback(g.rows[0])}
 else{
  let foot=[],blocks=[];
  g.rows.forEach((r,i)=>{let lines=(r.notice||fallback(r)).split(/\r?\n/).map(l=>l.trim()).filter(Boolean);let contents=[];
    for(let l of lines.slice(1)){
      if(/^(💻|📌|💙|🔗)/u.test(l)){if(!foot.includes(l))foot.push(l)}
      else contents.push(l);
    }
    blocks.push((i<9?['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'][i]:(i+1)+'.')+' '+title(r)+'\n'+contents.join('\n'));
  });
  // Keep each distinct guide; place common links before the final reminder.
  foot.sort((a,b)=>Number(a.startsWith('💙'))-Number(b.startsWith('💙')));
  body='🔔 LỊCH HỌC LIVE HÔM NAY ['+g.date+'] | '+stages.join(' & ')+'\n\n'+blocks.join('\n\n')+(foot.length?'\n\n'+foot.join('\n'):'');
 }
 const hasCombinationNote=isComboExam(g.exam)&&g.rows.some(r=>isComboSubject(r.subject)||isComboSubject(title(r)));
 if(hasCombinationNote)body=addCombinationNote(body,g.rows.length===1?singleSubjectNote:combinationNote);
 return {...g,stages,body,complete,hasCombinationNote};
 }).sort((a,b)=>a.dateISO.localeCompare(b.dateISO)||start(a.rows[0])-start(b.rows[0]));
}
export const noticeCSS=String.raw`
.live-heading{margin-bottom:17px}.live-heading h1{font-size:27px}.live-heading .status{font-size:12px;padding:8px 10px}.live-section{margin-bottom:18px}.live-section h2{margin:0 0 5px;font-size:17px}.notice-filters{display:grid;grid-template-columns:1fr 1fr 1fr minmax(130px,.75fr);gap:12px;align-items:end;margin-top:17px}.notice-filters label{margin-bottom:6px}.multiselect{position:relative;min-width:0}.multiselect summary{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:10px 12px;cursor:pointer;border:1px solid #ccd8e8;border-radius:8px;font-size:14px;background:#fff;list-style:none}.multiselect summary::-webkit-details-marker{display:none}.multiselect summary:after{content:'▾';font-size:13px;color:#214d86}.multi-menu{position:absolute;z-index:10;top:calc(100% + 3px);left:0;right:0;max-height:290px;overflow:auto;padding:5px;background:white;box-shadow:0 8px 24px #1f45742a;border:1px solid #cbd9ea;border-radius:8px}.multi-menu label{display:flex;align-items:center;gap:8px;padding:9px 8px;margin:0;font-weight:500;font-size:14px;cursor:pointer}.multi-menu label:first-child{background:#edf3fa;font-weight:700}.multi-menu input,.multi-menu label input{width:16px;min-height:16px;margin:0;accent-color:#235d9c}.multi-menu label:hover{background:#edf3fa}.live-meta{display:flex;gap:7px;flex-wrap:wrap;margin-top:13px}.live-meta span{background:#f0f4f9;border-radius:6px;padding:6px 8px;color:#5a6b81;font-size:12px}.live-head{display:flex;justify-content:space-between;gap:12px;align-items:start;margin-bottom:12px}.live-head .actions{margin:0}.live-head .meta{font-size:13px}.review-scroll{overflow:auto;max-height:570px;border:1px solid #dce5ef;border-radius:8px}table.review{border-collapse:separate;border-spacing:0;width:100%;min-width:1180px;font-size:13px;line-height:1.45}table.review th{background:#e9f1fb;color:#173e7d;text-align:left;position:sticky;top:0;z-index:1;font-weight:700;white-space:nowrap;padding:10px 8px;border-bottom:1px solid #cbd9ea}table.review td{vertical-align:top;padding:10px 8px;border-bottom:1px solid #e8edf3;overflow-wrap:anywhere}table.review tr:hover td{background:#f8fbff}table.review td:last-child{white-space:pre-wrap;width:310px;min-width:280px}table.review td:nth-child(7){min-width:150px}table.review td:nth-child(9){min-width:130px}table.review td:nth-child(2),table.review td:nth-child(4){white-space:nowrap}table.review td:first-child{text-align:center}.review-warning{color:#a75b00}.notice-card{border:1px solid #dbe5ef;border-radius:9px;overflow:hidden;margin:11px 0}.notice-card-head{display:flex;gap:12px;justify-content:space-between;align-items:start;background:#edf3fa;padding:12px 13px;border-bottom:1px solid #e0e8f3}.notice-card-head strong{font-size:15px;color:#17477b}.notice-card-head p{font-size:12px;margin-top:4px}.notice-index{background:#e0ecfa;color:#26568c;border-radius:5px;padding:5px 8px;font-size:12px;font-weight:700;white-space:nowrap}.notice-card-body{padding:13px}.notice-card textarea{display:block;width:100%;min-height:190px;font-size:14px;line-height:1.5;resize:vertical;margin:0 0 9px;white-space:pre-wrap}.notice-card button,.green{background:#e5f5eb;color:#146a43}.notice-card button:hover,.green:hover{background:#cfebdc;color:#125e3d}.subtle{background:#e9f0fb;color:#20549c}.subtle:hover{background:#dbe8fa;color:#17457f}.notice-alert{color:#a75b00;font-size:13px;margin-top:8px}.image-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.item.active{cursor:pointer}.item a{font-size:12px;color:#20549c;text-decoration:none}.item .item-actions{display:flex;gap:5px;align-items:center}.item-action-copy{white-space:nowrap}
@media(max-width:850px){.notice-filters{grid-template-columns:1fr 1fr}.live-head{flex-wrap:wrap}}@media(max-width:510px){.notice-filters{grid-template-columns:1fr}.notice-card-head{flex-wrap:wrap}.live-heading h1{font-size:23px}.live-head .actions{width:100%}}

/* Layout of the live-notice workspace. Scoped to this tab only. */
#panel-live .live-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:4px 0 16px;margin:0 0 18px;border-bottom:1px solid #dbe4f0}
#panel-live .live-brand{display:flex;align-items:center;gap:12px;min-width:0}
#panel-live .live-bell{width:48px;height:48px;flex:0 0 48px;border-radius:13px;background:linear-gradient(145deg,#2e72b8,#17487f);display:grid;place-items:center;font-size:26px;box-shadow:inset 0 1px 0 #ffffff36}
#panel-live .live-kicker{font-size:10px;letter-spacing:.15em;font-weight:800;color:#235b98;margin-bottom:3px}
#panel-live .live-heading h1{font-size:22px;line-height:1.2;letter-spacing:-.3px;color:#194679;margin:0 0 4px}
#panel-live .live-heading p{font-size:12px;color:#63758b}
#panel-live .live-connection{display:inline-flex;align-items:center;gap:5px;padding:7px 10px;border-radius:6px;font-size:11px;font-weight:700;background:#e9f5ee;color:#247e50;border:0;white-space:nowrap}
#panel-live .live-connection::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
#panel-live .live-connection[data-state="warning"]{background:#fff1de;color:#8d5700}
#panel-live .live-connection[data-state="loading"]{background:#e9f0fb;color:#285790}
#panel-live .live-connection[data-state="error"]{background:#fdebec;color:#a22d35}
#panel-live .live-section{margin:0 0 14px;padding:18px 18px 16px;border-radius:13px;box-shadow:0 3px 12px #1e447506;background:#fff}
#panel-live .live-section h2{font-size:15px;line-height:1.3;font-weight:800;color:#1a477b;margin:0 0 5px}
#panel-live .live-section .meta{font-size:12px;color:#6b7a8e}
#panel-live .notice-filters{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 12px;align-items:start;margin-top:15px}
#panel-live .notice-filters>div{min-width:0}
#panel-live .notice-filters label{font-size:12px;margin:0 0 6px}
#panel-live .notice-filters select,#panel-live .notice-filters input[type=date],#panel-live .multiselect summary{font-size:13px;min-height:39px;height:39px;padding:8px 10px;border:1px solid #d0dbea;border-radius:7px;background:#fff}
#panel-live .multiselect summary{white-space:nowrap;overflow:hidden}
#panel-live .notice-filters input[type=date]{color:#20334e;cursor:pointer}
#panel-live .notice-filters input[type=date]::-webkit-calendar-picker-indicator{cursor:pointer}
#panel-live .refresh-cell{grid-column:1;margin-top:11px}
#panel-live #noticeRefresh{width:100%;min-height:39px;background:#245e9e;color:white;border-radius:7px;font-size:12px}
#panel-live #noticeRefresh:hover{background:#194c8a}
#panel-live .live-meta{margin-top:12px;gap:5px}
#panel-live .live-meta span{font-size:10px;padding:5px 7px;background:#f0f4f9;border-radius:5px;color:#5a6f87}
#panel-live .live-head{align-items:center;gap:12px;margin-bottom:12px}
#panel-live .live-head button{font-size:12px;min-height:37px;padding:8px 10px;border-radius:7px}
#panel-live .live-head .actions{gap:8px;flex-wrap:wrap}
#panel-live .live-head button:disabled{opacity:.46}
#panel-live .notice-empty{border:1px dashed #d4dfeb;border-radius:9px;min-height:155px;padding:22px 14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;background:#fff}
#panel-live .notice-empty-icon{font-size:27px;line-height:1.05;margin-bottom:5px}
#panel-live .notice-empty strong{font-size:13px;color:#63768b;font-weight:750}
#panel-live .notice-empty p{color:#74859a;font-size:12px;line-height:1.45;margin:0}
#panel-live .notice-empty.compact{min-height:140px}
#panel-live .review-scroll{max-height:570px}
#panel-live .notice-card textarea{font-size:14px}
@media(max-width:850px){#panel-live .notice-filters{grid-template-columns:repeat(2,minmax(0,1fr))}#panel-live .refresh-cell{margin-top:0}#panel-live .live-heading{flex-wrap:wrap;align-items:flex-start}#panel-live .live-heading h1{font-size:20px}}
@media(max-width:510px){#panel-live .notice-filters{grid-template-columns:1fr;gap:12px}#panel-live .notice-filters input[type=date]{width:100%}#panel-live .live-section{padding:14px 12px}#panel-live .live-bell{width:42px;height:42px;flex-basis:42px;font-size:23px}#panel-live .live-heading h1{font-size:18px}#panel-live .live-heading p{font-size:11px}#panel-live .live-head{align-items:flex-start}#panel-live .live-head .actions{width:100%}#panel-live .live-head button{font-size:12px}#panel-live .notice-empty{min-height:128px}}
`;
export const noticeHTML=String.raw`<div class="heading live-heading"><div class="live-brand"><div class="live-bell" aria-hidden="true">🔔</div><div><div class="live-kicker">TOPUNI · HOCMAI</div><h1>Thông báo lịch học LIVE_TOPUNI</h1><p>Tra soát lịch học và tổng hợp thông báo theo ngày, kỳ thi/lớp, lộ trình.</p></div></div><span class="live-connection" data-state="loading" id="liveStatus" role="status">Đang tải dữ liệu…</span></div>
<section class="live-section"><h2>01 · CHỌN LỊCH HỌC</h2><p class="meta">Chọn ngày, kỳ thi/lớp và lộ trình cần tra soát.</p><div class="notice-filters"><div><label for="noticeTime">Thời gian</label><select id="noticeTime"><option value="today">Ngày hôm nay</option><option value="tomorrow">Ngày mai</option><option value="yesterday">Ngày hôm qua</option><option value="specific">Ngày cụ thể</option></select></div><div><label for="noticeDate">Chọn ngày</label><input id="noticeDate" type="date" aria-label="Chọn ngày tra soát"></div><div><label>Kỳ thi/Lớp (cột AG)</label><details class="multiselect" id="noticeExam"><summary>Tất cả kỳ thi/lớp</summary><div class="multi-menu"></div></details></div><div><label>Lộ trình (cột AH)</label><details class="multiselect" id="noticePath"><summary>Tất cả lộ trình</summary><div class="multi-menu"></div></details></div><div class="refresh-cell"><button id="noticeRefresh">↻ Làm mới dữ liệu</button></div></div><div id="noticeMeta" class="live-meta" aria-live="polite"></div><p class="notice-alert" id="noticeAlert" hidden></p></section>
<section class="live-section"><div class="live-head"><div><h2>02 · KẾT QUẢ TRA SOÁT</h2><p id="reviewMeta" class="meta">0 dòng dữ liệu</p></div><button id="copyReview" class="subtle" disabled>▤ Copy dữ liệu tra soát</button></div><div id="reviewEmpty" class="notice-empty"><div class="notice-empty-icon" aria-hidden="true">📭</div><strong id="reviewEmptyTitle">Không có lịch học phù hợp</strong><p id="reviewEmptyText">Vui lòng kiểm tra lại ngày, kỳ thi/lớp và lộ trình.</p></div><div id="reviewScroll" class="review-scroll" hidden><table class="review"><thead><tr><th>STT</th><th>Ngày live</th><th>Thứ</th><th>Khung giờ</th><th>Giai đoạn</th><th>Môn</th><th>Tên bài giảng</th><th>Tên GV</th><th>Khóa học</th><th>Kỳ thi/Lớp</th><th>Lộ trình</th><th>Nội dung thông báo (AI)</th></tr></thead><tbody id="reviewRows"></tbody></table></div></section>
<section class="live-section"><div class="live-head"><div><h2>03 · TỔNG HỢP THÔNG BÁO</h2><p class="meta" id="groupMeta">0 thông báo được tạo.</p></div><div class="actions"><button id="regenerateNotice" class="subtle" disabled>↻ Tạo lại thông báo</button><button id="copyAllNotices" class="green" disabled>▤ Copy tất cả thông báo</button></div></div><p id="copyNoticeStatus" class="notice" role="status" hidden></p><div id="noticeGroups"><div class="notice-empty compact"><div class="notice-empty-icon" aria-hidden="true">📬</div><p>Không có lịch học để tổng hợp thông báo.</p></div></div></section>`;

export const noticeScript=String.raw`
let liveData=null,liveWeeks=[],reviewRows=[],liveGroups=[],liveStarted=false,liveDirty=true,liveRequest=0,noticeEdits=new Map(),liveLastSync=null,liveLoading=false,liveSelectedDay=null;
const nToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const nAdd=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const nDay=s=>['CN','T2','T3','T4','T5','T6','T7'][new Date(s+'T00:00:00Z').getUTCDay()];
const nPath=r=>r.path||'Chưa có lộ trình';
let multiState={noticeExam:null,noticePath:null};
function multiValues(id,values,allLabel){
 values=[...new Set(values)].sort((a,b)=>a.localeCompare(b,'vi'));let d=$(id),list=d.querySelector('.multi-menu'),summary=d.querySelector('summary');let prev=multiState[id];let selected=prev===null?new Set(values):new Set(values.filter(v=>prev.has(v)));
 if(prev!==null&&selected.size===0&&prev.size>0)selected=new Set(values);
 list.replaceChildren();
 const update=()=>{let all=selected.size===values.length;multiState[id]=all?null:new Set(selected);summary.textContent=all?allLabel:(selected.size?selected.size===1?[...selected][0]:selected.size+' đã chọn':'Không chọn');any.checked=all;any.indeterminate=selected.size>0&&!all;for(let [v,c] of checks)c.checked=selected.has(v)};
 const box=(name)=>{let label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';label.append(c,document.createTextNode(name));list.append(label);return c};
 let any=box(allLabel),checks=values.map(v=>[v,box(v)]);
 any.onchange=()=>{selected=new Set(any.checked?values:[]);update();renderNoticeResults()};
 for(let [v,c] of checks)c.onchange=()=>{if(c.checked)selected.add(v);else selected.delete(v);update();renderNoticeResults()};update();
}
function noticeTimeSelection(){
 let value=$('noticeTime').value,day=value==='today'?nToday():value==='tomorrow'?nAdd(nToday(),1):value==='yesterday'?nAdd(nToday(),-1):value==='specific'?$('noticeDate').value:'';
 if(day)return {start:mondayOf(day),day};
 if(value.startsWith('week:'))return {start:value.slice(5),day:''};
 return {start:null,day:''};
}
function syncNoticeDate(){let v=$('noticeTime').value;if(v==='today')$('noticeDate').value=nToday();else if(v==='tomorrow')$('noticeDate').value=nAdd(nToday(),1);else if(v==='yesterday')$('noticeDate').value=nAdd(nToday(),-1);else if(v.startsWith('week:'))$('noticeDate').value=v.slice(5)}
function noticeStatus(state,text){let el=$('liveStatus');el.dataset.state=state;el.textContent=text}
function noticeConnected(){
 if(liveLastSync && Date.now()-Date.parse(liveLastSync)<=15*60000)noticeStatus('ok','Đã kết nối · Tự cập nhật 5 phút');
 else if(liveLastSync)noticeStatus('warning','Đồng bộ chậm · Kiểm tra kết nối');
 else if(liveData?.updatedAt)noticeStatus('warning','Đã nạp dữ liệu · Tự làm mới 5 phút');
 else noticeStatus('warning','Chưa xác nhận đồng bộ · Tự làm mới 5 phút');
}
function renderNoticeMeta(){
 let m=$('noticeMeta');m.replaceChildren();let base=liveData?.rows||[],bits=['Tab dữ liệu: Lịch Live'];
 if(liveData?.updatedAt){
  let unassigned=base.filter(r=>!r.path).length,excluded=Math.max(0,(liveData.excluded||0)-unassigned),invalid=liveData.invalid||0;
  bits.push('Tuần: '+fmt(liveData.start)+' – '+fmt(nAdd(liveData.start,6)),(base.length+excluded+invalid)+' dòng đã quét',base.length+' dòng hợp lệ');
  if(excluded+invalid)bits.push((excluded+invalid)+' dòng bị loại');
  bits.push(unassigned+' dòng thiếu lộ trình',base.filter(r=>!r.notice).length+' dòng thiếu nội dung AI','Cập nhật: '+new Date(liveData.updatedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}));
 }else if(liveData?.start)bits.push('Tuần: '+fmt(liveData.start)+' – '+fmt(nAdd(liveData.start,6)),'Chưa có dữ liệu');
 if(liveLastSync)bits.push('Đồng bộ: '+new Date(liveLastSync).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}));
 bits.forEach(t=>{let sp=document.createElement('span');sp.textContent=t;m.append(sp)});
}
async function loadNoticeWeeks(auto=false){
 let old=$('noticeTime').value,token=++liveRequest;$('noticeRefresh').disabled=true;noticeStatus('loading','Đang tải dữ liệu…');
 try{let resp=await fetch('/api/weeks',{cache:'no-store'});if(!resp.ok)throw Error('Không tải được danh sách tuần');let result=await resp.json();if(token!==liveRequest)return;liveWeeks=result.weeks||[];liveLastSync=result.lastSync||null;
 let opts=[{value:'today',label:'Ngày hôm nay'},{value:'tomorrow',label:'Ngày mai'},{value:'yesterday',label:'Ngày hôm qua'},{value:'specific',label:'Ngày cụ thể'}];
 for(let w of liveWeeks)opts.push({value:'week:'+w,label:'Cả tuần '+fmt(w)+' – '+fmt(nAdd(w,6))});
 if(old.startsWith('week:')&&!opts.some(x=>x.value===old))opts.push({value:old,label:'Cả tuần '+fmt(old.slice(5))+' – '+fmt(nAdd(old.slice(5),6))});
 options($('noticeTime'),opts,old||'today');syncNoticeDate();await loadNoticeData(auto);
 }catch(e){if(token===liveRequest){noticeStatus('error','Không tải được dữ liệu');$('noticeAlert').hidden=false;$('noticeAlert').textContent=e.message;$('noticeRefresh').disabled=false}}
}
async function loadNoticeData(auto=false){
 let token=++liveRequest,{start,day}=noticeTimeSelection();$('noticeRefresh').disabled=true;$('noticeAlert').hidden=true;
 if(!start){
  liveData=null;liveLoading=false;liveDirty=false;multiValues('noticeExam',[],'Tất cả kỳ thi/lớp');multiValues('noticePath',[],'Tất cả lộ trình');renderNoticeMeta();renderNoticeResults();noticeConnected();$('noticeRefresh').disabled=false;return;
 }
 let changed=liveData?.start!==start||liveSelectedDay!==day;
 liveLoading=changed||!liveData;
 if(liveLoading)renderNoticeResults();
 noticeStatus('loading','Đang tải dữ liệu…');
 try{
  let resp=await fetch('/api/notices?start='+encodeURIComponent(start),{cache:'no-store'});if(token!==liveRequest)return;
  if(resp.status===404){
   if(liveData?.start!==start)noticeEdits.clear();
   liveData={start,rows:[],updatedAt:null,excluded:0,invalid:0};
   $('noticeAlert').textContent='Chưa có dữ liệu lịch học cho tuần đã chọn.';$('noticeAlert').hidden=false;
  }else{
   if(!resp.ok)throw Error(await resp.text());let data=await resp.json();if(token!==liveRequest)return;
   if(auto===true&&!changed&&liveData?.start===data.start&&liveData?.updatedAt===data.updatedAt){
    liveLoading=false;liveDirty=false;noticeConnected();renderNoticeMeta();return;
   }
   if(liveData?.start!==data.start||(auto!==true&&liveData?.updatedAt!==data.updatedAt))noticeEdits.clear();
   else if(auto===true&&liveData?.updatedAt!==data.updatedAt&&noticeEdits.size){$('noticeAlert').textContent='Dữ liệu đã thay đổi. Các thông báo chị đã sửa được giữ lại; kiểm tra trước khi gửi.';$('noticeAlert').hidden=false}
   liveData=data;
  }
  liveLoading=false;liveDirty=false;liveSelectedDay=day;
  let base=liveData.rows;multiValues('noticeExam',base.map(r=>r.exam),'Tất cả kỳ thi/lớp');multiValues('noticePath',base.map(nPath),'Tất cả lộ trình');
  noticeConnected();renderNoticeMeta();renderNoticeResults();
 }catch(e){if(token===liveRequest){liveLoading=false;if(changed||auto!==true)liveData=null;noticeStatus('error','Lỗi tải dữ liệu');$('noticeAlert').hidden=false;$('noticeAlert').textContent=e.message;renderNoticeMeta();renderNoticeResults()}}finally{if(token===liveRequest)$('noticeRefresh').disabled=false}
}
const reviewFields=r=>[r.date,nDay(r.dateISO),r.time,r.stage,r.subject,r.lesson,r.teacher,r.course,r.exam,nPath(r),r.notice||'Chưa có nội dung AI'];
function renderNoticeResults(){
 let {day}=noticeTimeSelection(),e=multiState.noticeExam,p=multiState.noticePath;
 reviewRows=(liveLoading?[]:liveData?.rows||[]).filter(r=>(!day||r.dateISO===day)&&(!e||e.has(r.exam))&&(!p||p.has(nPath(r))));
 let rows=$('reviewRows');rows.replaceChildren();reviewRows.forEach((r,i)=>{let tr=document.createElement('tr');[String(i+1),...reviewFields(r)].forEach((v,j)=>{let td=document.createElement('td');td.textContent=v;if((j===10&&!r.path)||(j===11&&!r.notice))td.className='review-warning';tr.append(td)});rows.append(tr)});
 $('reviewScroll').hidden=!reviewRows.length;$('reviewEmpty').hidden=!!reviewRows.length;$('reviewEmptyTitle').textContent=liveLoading?'Đang tải lịch học…':'Không có lịch học phù hợp';$('reviewEmptyText').textContent=liveLoading?'Vui lòng chờ trong giây lát.':'Vui lòng kiểm tra lại ngày, kỳ thi/lớp và lộ trình.';
 $('reviewMeta').textContent=reviewRows.length+' dòng dữ liệu · '+(day?fmt(day):noticeTimeSelection().start?'Cả tuần':'Chưa chọn ngày')+' · '+(e?e.size+' kỳ thi/lớp':'Tất cả kỳ thi/lớp')+' · '+(p?p.size+' lộ trình':'Tất cả lộ trình');$('copyReview').disabled=!reviewRows.length;
 liveGroups=groupNotices(reviewRows);renderNoticeGroups();
}
function renderNoticeGroups(){
 $('groupMeta').textContent=liveGroups.length+' thông báo được tạo.'+(liveGroups.length?' · Từ '+reviewRows.length+' dòng lịch học.':'');
 let cards=$('noticeGroups');cards.replaceChildren();$('regenerateNotice').disabled=!liveGroups.length;$('copyAllNotices').disabled=!liveGroups.length;
 if(!liveGroups.length){let empty=document.createElement('div'),icon=document.createElement('div'),msg=document.createElement('p');empty.className='notice-empty compact';icon.className='notice-empty-icon';icon.setAttribute('aria-hidden','true');icon.textContent='📬';msg.textContent=liveLoading?'Đang tải lịch học…':'Không có lịch học để tổng hợp thông báo.';empty.append(icon,msg);cards.append(empty);return}
 liveGroups.forEach((g,i)=>{let card=document.createElement('article');card.className='notice-card';let head=document.createElement('div');head.className='notice-card-head';let h=document.createElement('div'),b=document.createElement('strong'),sub=document.createElement('p'),idx=document.createElement('span');b.textContent='🔔 '+g.exam+' | '+(g.path||'Chưa có lộ trình');sub.textContent='Ngày: '+g.date+' · Giai đoạn: '+g.stages.join(' & ')+' · '+g.rows.length+' lịch học · '+(g.rows.length>1?'Đã tổng hợp':g.complete?(g.hasCombinationNote?'Bổ sung lưu ý môn học':'Giữ nguyên nội dung AI'):'Thiếu AI')+(!g.path?' · Thiếu lộ trình':'');h.append(b,sub);idx.className='notice-index';idx.textContent='THÔNG BÁO '+String(i+1).padStart(2,'0')+'/'+liveGroups.length;head.append(h,idx);
 let content=document.createElement('div');content.className='notice-card-body';let textarea=document.createElement('textarea');textarea.setAttribute('aria-label','Nội dung thông báo '+g.exam+' '+g.path+' '+g.date);textarea.value=noticeEdits.get(g.key)??g.body;textarea.oninput=()=>noticeEdits.set(g.key,textarea.value);content.append(textarea);
 if(!g.complete){let warning=document.createElement('p');warning.className='notice-alert';warning.textContent='Có dòng thiếu nội dung AI; cần kiểm tra và bổ sung trước khi gửi.';content.append(warning)}
 let copy=document.createElement('button');copy.textContent='Copy thông báo '+String(i+1).padStart(2,'0');copy.onclick=()=>copyNoticeText(textarea.value,'Đã copy thông báo '+String(i+1).padStart(2,'0'));content.append(copy);card.append(head,content);cards.append(card)});
}
async function copyNoticeText(value,message){try{await navigator.clipboard.writeText(value);$('copyNoticeStatus').hidden=false;$('copyNoticeStatus').textContent=message}catch{window.prompt('Sao chép nội dung:',value)}}
$('copyReview').onclick=()=>{let quote=s=>'"'+String(s).replaceAll('"','""')+'"';let headers=['STT','Ngày live','Thứ','Khung giờ','Giai đoạn','Môn','Tên bài giảng','Tên GV','Khóa học','Kỳ thi/Lớp','Lộ trình','Nội dung thông báo (AI)'];let value=[headers,...reviewRows.map((r,i)=>[i+1,...reviewFields(r)])].map(row=>row.map(quote).join('\t')).join('\n');copyNoticeText(value,'Đã copy dữ liệu tra soát')};
$('copyAllNotices').onclick=()=>copyNoticeText(liveGroups.map(g=>noticeEdits.get(g.key)??g.body).join('\n\n────────────────\n\n'),'Đã copy '+liveGroups.length+' thông báo');
$('regenerateNotice').onclick=()=>{if(noticeEdits.size&&!window.confirm('Tạo lại từ dữ liệu gốc và bỏ các chỉnh sửa nội dung?'))return;noticeEdits.clear();renderNoticeResults();$('copyNoticeStatus').hidden=true};
$('noticeTime').onchange=()=>{syncNoticeDate();loadNoticeData(false)};
$('noticeDate').onchange=()=>{$('noticeTime').value='specific';loadNoticeData(false)};
$('noticeDate').value=nToday();$('noticeRefresh').onclick=refreshData;
for(let id of ['noticeExam','noticePath'])$(id).addEventListener('toggle',()=>{if($(id).open)$(id==='noticeExam'?'noticePath':'noticeExam').open=false});
document.addEventListener('click',e=>{for(let id of ['noticeExam','noticePath'])if(!$(id).contains(e.target))$(id).open=false});
`;
