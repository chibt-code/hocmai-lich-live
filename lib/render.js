import assets from './assets.js';
const C={white:0xffffff,blue:0x1c3e96,dark:0x073982,weekend:0x112f65,green:0x20754e,cell:0xf4f5f8,line:0xd7daea,hourbg:0xe9edfb,orange:0xf08c00,orangebg:0xfff1dc,royal:0x2f6fe4,royalbg:0xe8f0ff,purple:0x5b21b6,teal:0x0f766e,brown:0xb45309,ink:0x20242b,muted:0x525765,red:0xe0112b,soft:0xeef2fa,palegreen:0xe4f6eb};
const unzip=async s=>new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const fonts={}, imgs={};let ready;
async function init(){if(!ready)ready=(async()=>{for(const [k,[g,b]] of Object.entries(assets.fonts))fonts[k]={glyphs:g,bytes:await unzip(b)};for(const k of ['logo','qrPanel']){let [w,h,b]=assets[k];imgs[k]={w,h,bytes:await unzip(b)}}})();return ready}
const pixel=c=> (0xff000000 | ((c&255)<<16)|(c&0xff00)|(c>>16))>>>0;
const nfc=s=>String(s??'').normalize('NFC');
const glyph=(f,c)=>f.glyphs[c]||f.glyphs['?'];
const measure=(str,style)=>[...nfc(str)].reduce((n,c)=>n+glyph(fonts[style],c)[4],0);
function wrap(str,style,max){
 const out=[];let line='';
 for(let word of nfc(str).trim().split(/\s+/)){if(!word)continue;let next=line?line+' '+word:word;if(measure(next,style)<=max){line=next;continue}if(line)out.push(line);line='';for(const c of word){if(line&&measure(line+c,style)>max){out.push(line);line=c}else line+=c}}
 if(line)out.push(line);return out;
}
function canvas(w,h){let p=new Uint32Array(w*h);p.fill(pixel(C.white));return {w,h,p,
 rect(x,y,ww,hh,c){let a=Math.max(0,Math.round(x)),b=Math.min(w,Math.round(x+ww)),t=Math.max(0,Math.round(y)),e=Math.min(h,Math.round(y+hh));if(a>=b)return;for(let yy=t;yy<e;yy++)p.fill(pixel(c),yy*w+a,yy*w+b)},
 blend(x,y,c,a){x=Math.round(x);y=Math.round(y);if(!a||x<0||y<0||x>=w||y>=h)return;let i=y*w+x;if(a===255){p[i]=pixel(c);return}let o=p[i],b=255-a;let rr=(((c>>16)*a+(o&255)*b+127)/255)|0,gg=((((c>>8)&255)*a+((o>>>8)&255)*b+127)/255)|0,bb=(((c&255)*a+((o>>>16)&255)*b+127)/255)|0;p[i]=(0xff000000|(bb<<16)|(gg<<8)|rr)>>>0},
 text(str,x,y,style,c,align='left'){let f=fonts[style];let width=measure(str,style);if(align==='center')x-=width/2;else if(align==='right')x-=width;x=Math.round(x);y=Math.round(y);for(let ch of nfc(str)){let [gw,gh,l,t,advance,offset]=glyph(f,ch);for(let yy=0;yy<gh;yy++)for(let xx=0;xx<gw;xx++){let a=f.bytes[offset+yy*gw+xx];if(a)this.blend(x+l+xx,y+t+yy,c,a)}x+=advance}},
 pic(key,x,y){let im=imgs[key];for(let j=0;j<im.h;j++)for(let i=0;i<im.w;i++){let q=(j*im.w+i)*4,v=im.bytes;this.blend(x+i,y+j,(v[q]<<16)|(v[q+1]<<8)|v[q+2],v[q+3])}},
 pill(x,y,ww,hh,c){let r=Math.min(7,Math.floor(hh/2),Math.floor(ww/2));this.rect(x,y+r,ww,hh-2*r,c);for(let i=0;i<r;i++){let off=Math.floor(r-Math.sqrt(r*r-(r-i-.5)**2));this.rect(x+off,y+i,ww-2*off,1,c);this.rect(x+off,y+hh-i-1,ww-2*off,1,c)}}
}}
const CRC=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
function chunk(name,data){let t=new TextEncoder().encode(name),c=0xffffffff;for(const b of t)c=CRC[(c^b)&255]^(c>>>8);for(const b of data)c=CRC[(c^b)&255]^(c>>>8);return [u32(data.length),t,data,u32((c^0xffffffff)>>>0)]}
async function png(c){let {w,h,p}=c;let bytes=new Uint8Array(p.buffer);let raw=new Uint8Array((w*4+1)*h);for(let j=0;j<h;j++)raw.set(bytes.subarray(j*w*4,(j+1)*w*4),j*(w*4+1)+1);let zip=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());let head=new Uint8Array(13);head.set(u32(w));head.set(u32(h),4);head.set([8,6,0,0,0],8);return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),...chunk('IHDR',head),...chunk('IDAT',zip),...chunk('IEND',new Uint8Array())],{type:'image/png'})}
export function dateISO(s){let m=String(s??'').trim().match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);if(m){let z=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return Number.isNaN(Date.parse(z))?null:z}if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;return null}
export function timeRange(s){const m=[...String(s??'').matchAll(/(\d{1,2})\s*(?:h|:|g)\s*(\d{1,2})?/gi)];if(m.length<2)return null;let a=+m[0][1]*60+ +(m[0][2]||0),b=+m[1][1]*60+ +(m[1][2]||0);if(a<0||b>1440||b<=a)return null;return [a,b]}
export const fmtTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const fdate=s=>s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
export const addDay=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
export const monday=s=>addDay(s,-((new Date(s+'T00:00:00Z').getUTCDay()+6)%7));
const displayStage=r=>/^thực\s+chiến\b/iu.test(nfc(r.subject).trim())?'Bổ trợ':String(r.stage||'Bổ trợ');
const stageStyle=s=>s==='Luyện đề'?[C.royal,C.royalbg]:s==='Tổng ôn'?[C.orange,C.orangebg]:[C.green,C.palegreen];
const timeColor=n=>n<720?C.brown:n<1080?C.teal:C.purple;
const classTitle=path=>{let p=path.match(/^VIP(?:\/S)?\s+([\d\s|]+)$/i);return p?'LỊCH HỌC DỰ KIẾN LỚP '+p[1].trim().replace(/\s*\|\s*/g,' | '):'LỊCH HỌC DỰ KIẾN'};
export async function render(group){await init();let {rows,week,exam,path,start}=group;let clean=rows.map(r=>({...r,tr:timeRange(r.time),day:Math.round((Date.parse(dateISO(r.date))-Date.parse(start))/86400000)})).filter(r=>r.tr&&r.day>=0&&r.day<7);
 let firstHour=clean.length?Math.floor(Math.min(...clean.map(r=>r.tr[0]))/60):18;
 let lastHour=clean.length?Math.ceil(Math.max(...clean.map(r=>r.tr[1]))/60):24;
 let hours=new Set([18,19,20,21,22,23].filter(h=>h>=firstHour&&h<lastHour));for(const r of clean)for(let k=Math.floor(r.tr[0]/60);k<Math.ceil(r.tr[1]/60);k++)hours.add(k);hours=[...hours].sort((a,b)=>a-b);
 let W=1800,M=18,lab=88,gap=3,headY=184,headH=68,gridY=headY+headH+3;
 const days=Array.from({length:7},(_,d)=>clean.filter(r=>r.day===d).sort((a,b)=>a.tr[0]-b.tr[0]||b.tr[1]-a.tr[1]));
 // Empty days retain their weekday and date but give their space to days with lessons.
 const available=W-2*M-lab-8*gap,active=days.filter(d=>d.length).length,empty=7-active;
 const emptyCol=120,activeCol=active?(available-empty*emptyCol)/active:available/7;
 const widths=days.map(d=>d.length||!active?activeCol:emptyCol),positions=[];
 for(let d=0,x=M+lab+gap;d<7;d++){positions.push(x);x+=widths[d]+gap}
 for(const items of days){let cluster=[],end=-1;let flush=()=>{if(!cluster.length)return;let lanes=[];for(const item of cluster){let lane=lanes.findIndex(e=>e<=item.tr[0]);if(lane<0){lane=lanes.length;lanes.push(item.tr[1])}else lanes[lane]=item.tr[1];item.lane=lane}for(const item of cluster)item.lanes=lanes.length;cluster=[];end=-1};for(const item of items){if(item.tr[0]>=end)flush();cluster.push(item);end=Math.max(end,item.tr[1])}flush()}
 // Compact each hour independently. A longer title or a short lesson may
 // expand the hours it actually occupies, without inflating the whole week.
 const lineHeight=sty=>sty.endsWith('14')?18:sty.endsWith('18')?22:20;
 const overlaps=(r,h)=>Math.max(0,Math.min(r.tr[1],(h+1)*60)-Math.max(r.tr[0],h*60))/60;
 let hourHeights=hours.map(h=>clean.some(r=>overlaps(r,h)>0)?76:52);
 for(const r of clean){
   let ww=widths[r.day]/r.lanes-7,inner=ww-18;let tx=r.lanes>1?'b14':'b18',desc=r.lanes>1?'r14':'r16',teacher=r.lanes>1?'b14':'b16';let badge=displayStage(r),single=measure(fmtTime(r.tr[0])+' – '+fmtTime(r.tr[1]),tx)+measure(badge,'b14')+18<=inner;
   r.style={tx,desc,teacher,badge,single};
   r.lines=[wrap(r.subject,tx,inner),wrap(r.lesson,desc,inner),wrap(r.teacher,teacher,inner)];
   // Header + all text lines + inter-block and bottom padding, including card inset.
   r.required=7+(single?25:44)+r.lines.reduce((n,lines,i)=>n+lines.length*lineHeight([tx,desc,teacher][i]),0)+6+9+4;
 }
 // Satisfy the tightest lesson slots first. Distribute any extra height
 // over only the intersected hour rows, in proportion to actual time overlap.
 for(const r of [...clean].sort((a,b)=>(a.tr[1]-a.tr[0])-(b.tr[1]-b.tr[0])||b.required-a.required)){
   let weights=hours.map(h=>overlaps(r,h));
   for(let pass=0;pass<hours.length;pass++){
     let deficit=r.required-weights.reduce((n,v,i)=>n+v*hourHeights[i],0);
     if(deficit<=0.001)break;
     let adjustable=weights.reduce((n,v,i)=>n+(hourHeights[i]<340?v:0),0);
     if(!adjustable)break;
     let inc=Math.ceil(deficit/adjustable);
     for(let i=0;i<hours.length;i++)if(weights[i]&&hourHeights[i]<340)hourHeights[i]=Math.min(340,hourHeights[i]+inc);
   }
 }
 const offsets=[0];for(const h of hourHeights)offsets.push(offsets.at(-1)+h);
 let gridH=offsets.at(-1),H=gridY+gridH+190;
 let c=canvas(W,H);c.pic('logo',26,27);c.text(classTitle(path),W/2,9,'b52',C.blue,'center');let sy=87,subtitle=exam+(path.match(/^VIP(?:\/S)?\s+\d$/i)?'':'  ·  '+path);let sw=Math.max(460,measure(subtitle,'b28')+48);c.pill((W-sw)/2,sy,sw,44,C.green);c.text(subtitle,W/2,sy+4,'b28',C.white,'center');
 let year=Number(start.slice(0,4)),yr=Number(start.slice(5,7))>=6?year:year-1;c.text('Năm học',W-25,18,'r18',C.blue,'right');c.text(yr+'–'+(yr+1),W-25,42,'b24',C.blue,'right');
 c.text('Tuần',180,143,'b24',C.blue);let weekW=measure(week,'b18')+37;c.pill(250,143,weekW,32,0xedeef2);c.text(week,250+weekW/2,146,'b18',C.ink,'center');c.text(clean.length+' buổi học',W-30,140,'b24',C.blue,'right');
 c.pill(M,headY,lab,headH,C.dark);c.text('Khung giờ',M+lab/2,headY+22,'b14',C.white,'center');
 for(let d=0;d<7;d++){let x=positions[d],col=widths[d];c.pill(x,headY,col,headH,d>=5?C.weekend:C.dark);c.text(['T2','T3','T4','T5','T6','T7','CN'][d],x+col/2,headY+5,'b24',C.white,'center');c.text(fdate(addDay(start,d)),x+col/2,headY+36,days[d].length?'r18':'r16',C.white,'center')}
 for(let i=0;i<hours.length;i++){let y=gridY+offsets[i],h=hours[i],hourH=hourHeights[i];c.rect(M,y,lab,hourH-2,C.hourbg);c.rect(M,y,lab,2,timeColor(h*60));c.text(fmtTime(h*60),M+lab/2,y+4,'b20',timeColor(h*60),'center');for(let d=0;d<7;d++){let x=positions[d],col=widths[d];c.rect(x,y,col,hourH-2,C.cell);c.rect(x,y,col,1,C.line)}}
 if(hours.length){let end=(hours.at(-1)+1)*60;c.text(fmtTime(end),M+lab/2,gridY+gridH-25,'b18',timeColor(end),'center')}
 const yAt=t=>{let hh=Math.floor(t/60),idx=hours.indexOf(hh);if(idx<0&&t%60===0){idx=hours.indexOf(hh-1)+1;return gridY+offsets[idx]}return gridY+offsets[idx]+(t%60)*hourHeights[idx]/60};
 for(const r of clean){let col=widths[r.day],x=positions[r.day]+r.lane*col/r.lanes+2,y=yAt(r.tr[0])+2,ww=col/r.lanes-4,hh=yAt(r.tr[1])-y-2;let [accent,bg]=stageStyle(displayStage(r));c.pill(x,y,ww,hh,bg);c.rect(x,y+4,5,hh-8,accent);let xx=x+10,yy=y+7;let {tx,desc,teacher,badge,single}=r.style;let bt=fmtTime(r.tr[0])+' – '+fmtTime(r.tr[1]);c.text(bt,xx,yy,tx,timeColor(r.tr[0]));let bW=measure(badge,'b14')+12;if(single){let bx=x+ww-bW-7;c.pill(bx,yy+1,bW,21,accent);c.pill(bx+1,yy+2,bW-2,19,C.white);c.text(badge,bx+bW/2,yy+2,'b14',accent,'center');yy+=25}else{yy+=20;let bx=xx;c.pill(bx,yy+1,bW,20,accent);c.pill(bx+1,yy+2,bW-2,18,C.white);c.text(badge,bx+bW/2,yy+1,'b14',accent,'center');yy+=24}
 for(let k=0;k<3;k++){let sty=[tx,desc,teacher][k],color=[C.dark,C.muted,C.ink][k],lineH=lineHeight(sty);for(const line of r.lines[k]){if(yy+lineH<=y+hh)c.text(line,xx,yy,sty,color);yy+=lineH}yy+=2}
 }
 let y=gridY+gridH+6;
 // Show only legend entries represented by the rendered lessons. Use the
 // same category colors as the cards.
 const presentStages=new Set(clean.map(r=>stageStyle(displayStage(r))[0]));
 const legends=[['Luyện đề',C.royal],['Tổng ôn',C.orange],['Bổ trợ',C.green]].filter(([,color])=>presentStages.has(color));
 let x=M;for(let [s,cc] of legends){c.rect(x,y+5,15,15,cc);c.text(s,x+22,y,'r16',C.ink);x+=measure(s,'r16')+46}

 y+=31;c.pill(M,y,W-M*2,145,0xf5f8fe);c.text('GHI CHÚ',M+22,y+13,'b24',C.blue);c.text('+ Xem lịch học chi tiết: Góc học tập, Lịch học  https://hocmai.vn/study/calendar',M+22,y+47,'r16',C.ink);c.text('+ Xem lại video record: Góc học tập, Lộ trình học  https://hocmai.vn/study/learning',M+22,y+75,'r16',C.ink);c.pic('qrPanel',W-M-554,y+5);
 return png(c);
}
