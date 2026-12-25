import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import worker from '../lib/worker.js';
const port=Number(process.env.PORT||8765);
const server=createServer(async(req,res)=>{
 try{
  const origin='http://127.0.0.1:'+port;
  const init={method:req.method,headers:req.headers};
  if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half'}
  const response=await worker.fetch(new Request(origin+req.url,init),{PREVIEW:true,DEMO:true});
  res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch(e){res.statusCode=500;res.end('Local test error')}
});
server.listen(port,'0.0.0.0',()=>console.log('Demo test server on port '+port));
