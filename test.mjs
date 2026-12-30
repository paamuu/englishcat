import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {server,valid} from './server.mjs'
import {weeks,days,pass,stages,next,fresh,total} from './course.mjs'
test('完整的十六周课程、阶段分数和单项门槛',()=>{
 assert.equal(stages.length,4)
 assert.equal(weeks.length,16)
 assert.equal(days.length,5)
 assert.equal(new Set(weeks.flatMap(w=>w[7])).size,80)
 for(const w of weeks){assert.equal(w[5].length,3);assert.equal(w[7].length,5)}
 assert.ok(pass([3,4,4,5]))
 assert.ok(!pass([2,5,5,5]))
 assert.ok(!pass([3,4,4,4]))
 const s=fresh()
 assert.equal(next(s.done),0)
 s.done[0].fill(true)
 assert.equal(next(s.done),1)
 assert.equal(total(s.done),4)
 s.done.forEach(r=>r.fill(true))
 assert.equal(next(s.done),-1)
 assert.equal(total(s.done),320)
 assert.ok(valid(s))
})
test('进度按对话隔离、并发冲突、可撤销、验收与重测、异常保护',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'englishcat-'))
 const app=server(async key=>['a','b'].includes(key)?join(dir,key):null)
 t.after(async()=>{app.close();await once(app,'close');await rm(dir,{recursive:true,force:true})})
 for(const key of ['a','b'])await (await import('node:fs/promises')).mkdir(join(dir,key))
 app.listen(0,'127.0.0.1')
 await once(app,'listening')
 const base='http://127.0.0.1:'+app.address().port
 const send=(a,key='a')=>fetch(base+'/progress?dir='+key,{method:a?'POST':'GET',headers:{'X-Catbox':'1'},body:a?JSON.stringify(a):undefined})
 assert.equal((await fetch(base+'/progress?dir=a')).status,403)
 assert.equal((await send(null,'../')).status,403)
 assert.equal((await fetch(base+'/server.mjs')).status,404)
 for(const file of ['','style.css','app.mjs','course.mjs','icon.svg','loading.css'])assert.ok((await fetch(base+'/'+file)).ok)
 const task={kind:'task',skill:0,value:true,lesson:0,revision:0}
 assert.equal((await send({...task,lesson:80})).status,400)
 const results=await Promise.all([send(task),send(task)])
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
 assert.equal(total((await (await send()).json()).done),1)
 assert.deepEqual(await (await send(null,'b')).json(),fresh())
 assert.equal(total((await (await send({...task,value:false,revision:1})).json()).done),0)
 assert.equal((await send({kind:'pace',value:4,revision:2})).status,200)
 const exam={kind:'exam',stage:0,scores:[3,3,3,3],revision:3}
 assert.equal((await send({...exam,scores:[0,0,0,6]})).status,400)
 assert.ok((await send(exam)).ok)
 const data=await (await send({...exam,revision:4,scores:[5,4,4,4]})).json()
 assert.equal(data.history.length,2)
 assert.equal(data.pace,4)
 const file=join(dir,'a','.catbox','tabs','englishcat','progress.json')
 assert.deepEqual(JSON.parse(await readFile(file,'utf8')),data)
 await writeFile(file,'bad')
 assert.equal((await send(task)).status,503)
 assert.equal(await readFile(file,'utf8'),'bad')
})
