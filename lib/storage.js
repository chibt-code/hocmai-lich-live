import {get,put,list} from '@vercel/blob';

// Private store. Preview and Production never share paths.
export function vercelBucket(env=process.env) {
  if(!env.BLOB_STORE_ID && !env.BLOB_READ_WRITE_TOKEN) return undefined;
  const namespace = env.VERCEL_ENV==='production' ? 'production' : 'preview';
  const prefix = 'hocmai-lich-live/'+namespace+'/';
  const key = k => prefix+k;
  return {
    async get(k) {
      const result = await get(key(k),{access:'private',useCache:false});
      if (!result) return null;
      if (result.statusCode!==200) throw Error('Không đọc được kho dữ liệu.');
      return {json:()=>new Response(result.stream).json()};
    },
    async put(k,body,options={}) {
      await put(key(k),body,{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:options.httpMetadata?.contentType||'application/json',cacheControlMaxAge:0});
    },
    async list(options={}) {
      const found=await list({prefix:key(options.prefix||''),cursor:options.cursor,limit:options.limit||1000});
      return {objects:found.blobs.map(b=>({key:b.pathname.slice(prefix.length)})),truncated:found.hasMore,cursor:found.cursor};
    }
  };
}

// Used exclusively by automated tests, never as production persistence.
export function memoryBucket() {
  const records = new Map();
  return {
    async get(key){const r=records.get(key);return r?{json:async()=>JSON.parse(r.body)}:null},
    async put(key,body,options={}){records.set(key,{body:String(body),customMetadata:options.customMetadata})},
    async list({prefix='',cursor,limit=1000}={}){const all=[...records.entries()].filter(([k])=>k.startsWith(prefix)).map(([key,r])=>({key,customMetadata:r.customMetadata}));const offset=Number(cursor||0);return {objects:all.slice(offset,offset+limit),truncated:offset+limit<all.length,cursor:String(offset+limit)}}
  }
}
