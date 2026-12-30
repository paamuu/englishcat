import {server} from '../server.mjs'
import {resolve} from 'node:path'
import {once} from 'node:events'
const DEFAULT_PORT = 14886
const dir=resolve(process.argv[2]||'.')
const app=server(async()=>dir)
for(let port=DEFAULT_PORT;port<=DEFAULT_PORT+10;port++){
  try{
    app.listen(port,'127.0.0.1')
    await once(app,'listening')
    console.log('http://127.0.0.1:'+port+'/?dir=local')
    break
  }catch(e){if(e.code!=='EADDRINUSE'||port===DEFAULT_PORT+10)throw e}
}
