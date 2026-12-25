import worker from '../lib/worker.js';
import {vercelBucket} from '../lib/storage.js';

// Resolve the original same-application route even when the runtime exposes the
// function path after a Vercel rewrite. No external proxy or user-supplied host.
export function normalizedRequest(request){
 const url=new URL(request.url);
 if(/^\/api\/entry(?:\.js)?$/.test(url.pathname)){
  const route=url.searchParams.get('__route');
  if(route&&/^\/(?!\/)[^?#]*$/.test(route))url.pathname=route;
 }
 url.searchParams.delete('__route');
 return new Request(url,request);
}
export default {
 async fetch(request){
  const preview=process.env.VERCEL_ENV!=='production';
  const env={
   BUCKET:vercelBucket(),PREVIEW:preview,DEMO:preview,
   SHEET_ID:process.env.SHEET_ID,SHEET_GID:process.env.SHEET_GID,
   ADMIN_PASSWORD:process.env.ADMIN_PASSWORD,ADMIN_SESSION_SECRET:process.env.ADMIN_SESSION_SECRET
  };
  const res=await worker.fetch(normalizedRequest(request),env);
  if(preview)res.headers.set('x-robots-tag','noindex, nofollow');
  return res;
 }
};
