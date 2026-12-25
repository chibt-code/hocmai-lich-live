import {createHmac,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
const cookieName='__Host-hocmai_admin';
const maxAge=8*60*60;
const hash=s=>createHash('sha256').update(String(s)).digest();
const equal=(a,b)=>timingSafeEqual(hash(a),hash(b));
export function authConfigured(env){return typeof env.ADMIN_PASSWORD==='string'&&env.ADMIN_PASSWORD.length>=24&&typeof env.ADMIN_SESSION_SECRET==='string'&&env.ADMIN_SESSION_SECRET.length>=32&&env.ADMIN_SESSION_SECRET!==env.ADMIN_PASSWORD}
function signature(value,env){return createHmac('sha256',env.ADMIN_SESSION_SECRET).update(value).digest('base64url')}
function cookieValue(req){return (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)||''}
export function isOwner(req,env){
 if(!authConfigured(env))return false;
 const value=cookieValue(req);const [expires,nonce,sig,...rest]=value.split('.');
 return !rest.length&&/^\d+$/.test(expires||'')&&/^[A-Za-z0-9_-]{20,}$/.test(nonce||'')&&typeof sig==='string'&&Number(expires)>Math.floor(Date.now()/1000)&&equal(sig,signature(expires+'.'+nonce,env));
}
export function isSameOrigin(req){return req.headers.get('origin')===new URL(req.url).origin}
const cookie=(value,age)=>cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
function redirect(location,session){return new Response(null,{status:303,headers:{location,'set-cookie':session,'cache-control':'no-store'}})}
const HTML=(env,message='')=>`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Quản trị | LỊCH LIVE TOPUNI</title><style>body{background:#f0f4fa;color:#12395e;font:15px Arial,sans-serif;margin:0}main{background:white;max-width:420px;margin:12vh auto;padding:30px;border:1px solid #dbe4f0;border-radius:14px}h1{font-size:23px}label{display:block;margin-bottom:8px;font-weight:bold}input,button{box-sizing:border-box;padding:13px;width:100%;border:1px solid #c8d5e2;border-radius:7px;font:inherit}button{background:#255c9a;color:white;margin-top:14px;cursor:pointer}p{line-height:1.5}a{color:#225d9c}.error{background:#fff0f0;color:#9a2222;padding:10px;border-radius:7px}</style></head><body><main><h1>LỊCH LIVE TOPUNI</h1><p>Đăng nhập quản trị để nạp lịch và kết nối Google Sheets.</p>${message?'<p class="error">'+message+'</p>':''}${authConfigured(env)?'<form method="post" action="/admin/login"><label for="password">Mật khẩu quản trị</label><input name="password" id="password" type="password" required autocomplete="current-password" maxlength="256"><button>Đăng nhập</button></form>':'<p class="error">Chưa cấu hình quyền quản trị trên Vercel. Vui lòng liên hệ chủ sở hữu.</p>'}<p><a href="/">Quay lại lịch học</a></p></main></body></html>`;
function loginPage(env,message='',status=200){return new Response(HTML(env,message),{status,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}})}
export async function authRoute(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/admin'&&req.method==='GET'&&!isOwner(req,env))return loginPage(env);
 if(u.pathname==='/admin/login'){
  if(req.method!=='POST')return loginPage(env);
  if(!isSameOrigin(req)||!authConfigured(env))return loginPage(env,'Không thể đăng nhập.',403);
  if(Number(req.headers.get('content-length')||0)>4096)return loginPage(env,'Yêu cầu không hợp lệ.',413);
  let p='';try{const raw=await req.text();if(raw.length>4096)return loginPage(env,'Yêu cầu không hợp lệ.',413);p=new URLSearchParams(raw).get('password')||''}catch{}
  if(!equal(p,env.ADMIN_PASSWORD)){await new Promise(r=>setTimeout(r,350));return loginPage(env,'Mật khẩu không chính xác.',401)}
  const exp=Math.floor(Date.now()/1000)+maxAge,body=exp+'.'+randomBytes(24).toString('base64url');
  return redirect('/admin',cookie(body+'.'+signature(body,env),maxAge));
 }
 if(u.pathname==='/admin/logout'&&req.method==='POST'){if(!isSameOrigin(req))return new Response('Origin không hợp lệ.',{status:403});return redirect('/',cookie('',0))}
 return null;
}
