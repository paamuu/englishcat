import {createServer} from 'node:http'
import path from 'node:path'
import {realpathSync,readFileSync,writeFileSync,mkdirSync,lstatSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {svcPort,tagResponse,strayNetPath,renameRetrySync} from './portable.mjs'
import {fresh} from './course.mjs'

const root=import.meta.dirname
const assets=new Map(['index.html','app.mjs','course.mjs','loading.css','style.css','icon.svg'].map(f=>['/'+f,f]))
const types={html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml'}
const api=process.env.CATBOX_API || 'http://127.0.0.1:'+(process.env.CATBOX_PORT||4500)
async function chat(dir){
  if(!dir || strayNetPath(dir) || !path.isAbsolute(dir))return
  const r=await fetch(new URL('/api/tree',api),{signal:AbortSignal.timeout(6000)})
  if(!r.ok)throw Error('offline')
  return (await r.json()).nodes.find(n=>n.dir===dir && !n.missing && n.template==='englishcat')?.dir
}
function location(dir){
  let at=dir
  for(const part of ['.catbox','tabs','englishcat']){
    at=path.join(at,part)
    try{mkdirSync(at)}catch(e){if(e.code!=='EEXIST')throw e}
    const st=lstatSync(at)
    if(!st.isDirectory()||st.isSymbolicLink())throw Error('invalid path')
  }
  return path.join(at,'progress.json')
}
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
const scoresOk=a=>Array.isArray(a)&&a.length===4&&a.every(s=>index(s,6))
export function valid(s){
  return s && Number.isSafeInteger(s.revision)&&s.revision>=0&&[3,4,5,6].includes(s.pace)
    &&Array.isArray(s.done)&&s.done.length===80&&s.done.every(r=>Array.isArray(r)&&r.length===4&&r.every(x=>typeof x==='boolean'))
    &&Array.isArray(s.history)&&s.history.every(h=>h&&index(h.stage,4)&&scoresOk(h.scores)&&Number.isSafeInteger(h.time))
}
function load(file){
  try{
    const st=lstatSync(file)
    if(!st.isFile()||st.isSymbolicLink()||st.size>4e6)throw Error('invalid file')
    const data=JSON.parse(readFileSync(file,'utf8'))
    if(!valid(data))throw Error('invalid data')
    return data
  }catch(e){if(e.code==='ENOENT')return fresh();throw e}
}
function apply(s,a){
  if(a.kind==='task'&&index(a.lesson,80)&&index(a.skill,4)&&typeof a.value==='boolean')s.done[a.lesson][a.skill]=a.value
  else if(a.kind==='pace'&&[3,4,5,6].includes(a.value))s.pace=a.value
  else if(a.kind==='exam'&&index(a.stage,4)&&scoresOk(a.scores))s.history.push({stage:a.stage,scores:a.scores,time:Date.now()})
  else return false
  s.revision++
  return true
}
export function server(resolve=chat){
  return createServer(async(req,res)=>{
    tagResponse(res)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"frame-ancestors 'self' "+new URL(api).origin+' '+new URL(api).origin.replace('127.0.0.1','localhost'))
    const reply=(code,data={})=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
    try{
      if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||''))return reply(403)
      const url=new URL(req.url,'http://localhost')
      const asset=assets.get(url.pathname==='/'?'/index.html':url.pathname)
      if(asset&&req.method==='GET'){
        const data=readFileSync(path.join(root,asset))
        res.writeHead(200,{'Content-Type':types[asset.split('.').pop()]+'; charset=utf-8'})
        return res.end(data)
      }
      if(url.pathname!=='/progress'||!['GET','POST'].includes(req.method))return reply(404)
      if(req.headers['x-catbox']!=='1'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))return reply(403)
      let action
      if(req.method==='POST'){
        let raw=''
        for await(const chunk of req){raw+=chunk;if(raw.length>1500)return reply(413)}
        try{action=JSON.parse(raw)}catch{return reply(400)}
        if(!action||typeof action!=='object')return reply(400)
      }
      const dir=await resolve(url.searchParams.get('dir'))
      if(!dir)return reply(403)
      // 读取、版本检查和替换在同一事件循环内完成，避免多端覆盖。
      const file=location(dir), data=load(file)
      if(action){
        if(data.revision!==action.revision)return reply(409,data)
        if(!apply(data,action))return reply(400)
        const tmp=file+'.'+randomUUID()
        try{
          writeFileSync(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
          renameRetrySync(tmp,file)
        }finally{try{unlinkSync(tmp)}catch(e){if(e.code!=='ENOENT')throw e}}
      }
      reply(200,data)
    }catch{reply(503)}
  })
}
if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url))server().listen(svcPort(4686),'127.0.0.1')
