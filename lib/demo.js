// Synthetic records only; never included in a production dataset.
import {monday,addDay} from './render.js';
export function demoWeek(now=new Date()){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const start=monday(today),end=addDay(start,6),dd=s=>s.slice(8,10)+'/'+s.slice(5,7);
 const thursday=new Date(addDay(start,3)+'T00:00:00Z'),jan1=new Date(Date.UTC(thursday.getUTCFullYear(),0,1)),w=Math.ceil(((thursday-jan1)/86400000+1)/7);
 const week='W'+String(w).padStart(2,'0')+' ('+dd(start)+'-'+dd(end)+')';
 const specs=[
 ['HSA','VIP 1','Địa lí','18:00-20:00',0],['HSA','VIP 1','Vật lí','21:00-23:00',0],
 ['HSA','VIP 2','Sinh học','18:30-20:30',1],['HSA/QDA','VIP 3','Hóa học','18:30-20:30',2],['QDA','VIP 1','Lịch sử','17:00-19:00',4],
 ['TSA','VIP 1','Toán','20:00-22:00',3],['V-ACT','VIP 2','Tiếng Anh','18:00-20:00',4],['TN THPT','VIP 3','Toán','19:00-21:00',5],
 ['HSA','VIP 1','Định lượng','18:00-20:00',6],['HSA','VIP 2','Định tính','14:00-16:00',4],['QDA','VIP 2','Tiếng Việt','16:00-18:00',5]
 ];
 const rows=specs.map(([exam,path,subject,time,offset],i)=>{const date=dd(addDay(start,offset))+'/'+addDay(start,offset).slice(0,4),stage='Tổng ôn',lesson='Bài học minh họa '+(i+1),teacher='Giáo viên minh họa';return {date,week,exam,path,subject,time,stage,lesson,teacher,course:'Dữ liệu kiểm thử',notice:'🔔 LỊCH HỌC LIVE HÔM NAY ['+date+'] | '+stage+' '+subject+'\n⏰ '+time+' | 👨‍🏫 Giáo viên: '+teacher+'\n📚 Bài học: '+lesson+'\n💻 Link vào lớp: https://hocmai.vn/study/calendar\n📌 Hướng dẫn học: https://hocmai.link/hdhoclivestream\n💙 Dữ liệu minh họa, không gửi học sinh.'}});
 return {start,rows};
}
