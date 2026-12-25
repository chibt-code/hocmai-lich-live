export const syncAdminHTML = '<section class="admin" id="syncAdmin"><h2>Đồng bộ tự động từ Google Sheets</h2><p id="syncAdminStatus" role="status">Đang kiểm tra kết nối…</p><p>Thiết lập một lần để tự động cập nhật dữ liệu từ tab Lịch Live mỗi 5 phút, kể cả khi không mở website. Không cần thay đổi quyền chia sẻ Google Sheets.</p><ol><li>Bấm <b>Tạo mã kết nối</b> và sao chép mã được tạo.</li><li>Mở <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">Google Apps Script</a> bằng tài khoản có quyền đọc Lịch Live. Tạo dự án riêng, dán mã và lưu.</li><li>Chọn hàm <b>setupHocmaiVercelSync</b>, bấm <b>Run (Chạy)</b> và cấp quyền Google một lần. Không cần triển khai Web App.</li><li>Quay lại đây và bấm <b>Kiểm tra kết nối</b>. Khi thấy lần đồng bộ thành công, hệ thống đã nhận dữ liệu.</li></ol><div class="actions"><button id="syncGenerate">Tạo mã kết nối</button><button class="secondary" id="syncCheck">Kiểm tra kết nối</button></div><div id="syncCodeBox" hidden><p class="meta">Mã này chứa khóa đồng bộ riêng. Không chia sẻ hoặc dán vào dự án công khai.</p><textarea id="syncCode" readonly aria-label="Mã Apps Script đồng bộ" rows="9" style="min-height:160px;font-family:monospace"></textarea><button id="syncCopy" class="secondary" style="margin-top:10px">Sao chép mã Apps Script</button></div></section>';

export const syncAdminScript = String.raw`
async function loadSyncStatus(){
 if(!$('syncAdminStatus'))return;
 try{let r=await fetch('/api/sync/status',{cache:'no-store'});if(!r.ok)throw Error('Không kiểm tra được kết nối.');let s=await r.json(),p=$('syncAdminStatus');p.textContent=s.lastSync?'Lần đồng bộ thành công: '+new Date(s.lastSync).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' · '+s.weekCount+' tuần'+(Date.now()-Date.parse(s.lastSync)>15*60000?' · Cần kiểm tra trình kích hoạt.':' · Đã nhận dữ liệu'):s.configured?'Đã tạo mã, đang chờ lần đồng bộ đầu tiên.':'Chưa kết nối Google Apps Script.';p.className='notice'+(s.lastSync&&Date.now()-Date.parse(s.lastSync)>15*60000?' error':'');$('syncGenerate').textContent=s.configured?'Tạo lại mã kết nối':'Tạo mã kết nối';return s}catch(e){$('syncAdminStatus').textContent=e.message}
}
if($('syncGenerate')){
 $('syncGenerate').onclick=async()=>{if($('syncGenerate').textContent.startsWith('Tạo lại')&&!confirm('Tạo lại mã sẽ vô hiệu hóa mã kết nối cũ. Tiếp tục?'))return;let b=$('syncGenerate');b.disabled=true;try{let r=await fetch('/api/sync/key',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});if(!r.ok)throw Error(await r.text());let v=await r.json();$('syncCode').value=v.script;$('syncCodeBox').hidden=false;await loadSyncStatus()}catch(e){$('syncAdminStatus').textContent=e.message}finally{b.disabled=false}};
 $('syncCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('syncCode').value);$('syncCopy').textContent='Đã sao chép mã'}catch{$('syncCode').select();$('syncCopy').textContent='Bấm Ctrl+C để sao chép'}};
 $('syncCheck').onclick=async()=>{await loadSyncStatus();await refreshData()};
 loadSyncStatus();
}
`;

export function makeSyncScript(origin,key,sheetID,gid){
 return `// HOCMAI TopUni - đồng bộ lịch học. Giữ dự án và khóa này riêng tư.
const HOCMAI_VERCEL_ENDPOINT = ${JSON.stringify(origin+'/api/sync/live')};
const HOCMAI_VERCEL_SYNC_KEY = ${JSON.stringify(key)};
const HOCMAI_VERCEL_SHEET_ID = ${JSON.stringify(sheetID)};
function setupHocmaiVercelSync() {
  syncHocmaiVercelLive(); // kiểm tra thành công trước khi tạo lịch
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncHocmaiVercelLive').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncHocmaiVercelLive').timeBased().everyMinutes(5).create();
}
function syncHocmaiVercelLive() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const sheet = SpreadsheetApp.openById(HOCMAI_VERCEL_SHEET_ID).getSheetByName('Lịch Live');
    if (!sheet || sheet.getSheetId() !== ${JSON.stringify(gid)}) throw Error('Không tìm thấy đúng tab Lịch Live.');
    const last = sheet.getLastRow();
    if (last < 2) throw Error('Sheet chưa có dữ liệu, giữ lịch cũ.');
    const a = sheet.getRange(1,1,last,7).getDisplayValues();
    const b = sheet.getRange(1,30,last,6).getDisplayValues();
    if (b[0][1].trim() !== 'Tuần học' || b[0][3].trim() !== 'Kỳ thi/Lớp' || b[0][4].trim() !== 'Lộ trình') throw Error('Kiểm tra lại cột AE, AG, AH.');
    const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    const monday = new Date(today+'T00:00:00Z');
    monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
    const cutoff = monday.toISOString().slice(0,10);
    const rows = [];
    for(let i=1;i<last;i++){
      const x=a[i],y=b[i],date=x[4].trim(),week=y[1].trim();
      const m=date.match(/^(\\d{1,2})[\\/-](\\d{1,2})[\\/-](\\d{4})$/);
      const day=m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):date;
      if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(day)||!week||day<cutoff)continue;
      rows.push({subject:x[0],lesson:x[2],teacher:x[3],date,time:x[6],stage:y[0],week,course:y[2],exam:y[3],path:y[4],notice:y[5]});
    }
    const response=UrlFetchApp.fetch(HOCMAI_VERCEL_ENDPOINT, {
      method:'post',contentType:'application/json',
      headers:{'X-Hocmai-Sync-Key':HOCMAI_VERCEL_SYNC_KEY},
      payload:JSON.stringify({sourceId:HOCMAI_VERCEL_SHEET_ID,gid:${JSON.stringify(gid)},sourceRowCount:last-1,rows}),
      muteHttpExceptions:true
    });
    if(response.getResponseCode()!==200)throw Error('Đồng bộ thất bại ('+response.getResponseCode()+'): '+response.getContentText().slice(0,250));
    const result=JSON.parse(response.getContentText());
    console.log('Đã đồng bộ '+result.weekCount+' tuần; '+result.changed+' tuần thay đổi.');
  } finally { lock.releaseLock(); }
}
function stopHocmaiVercelSync() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncHocmaiVercelLive').forEach(t => ScriptApp.deleteTrigger(t));
}
`;
}
