import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'


test('首次进入、跨端口草稿、选课、刷新与重测',async t=>{
 const helper=process.env.CATBOX_BROWSER_HELPER || [join(process.cwd(),'../../platform/test/_browser.mjs')].find(p=>existsSync(p))
 if(!helper)return t.skip('未指定 CatBox 浏览器测试工具')
 const {openBrowser}=await import(pathToFileURL(helper))
 const browser=await openBrowser()
 if(!browser)return t.skip('无可用的无头浏览器')
 t.after(()=>browser.close())
 const dir=await mkdtemp(join(tmpdir(),'english-ui-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 async function start(app,port=0){
   app.listen(port,'127.0.0.1')
   await once(app,'listening')
   t.after(async()=>{app.close();app.closeAllConnections();await once(app,'close')})
   return 'http://127.0.0.1:'+app.address().port
 }
 let url
 const parent=await start(createServer((req,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<script>onmessage=e=>document.title=e.data.catbox</script><iframe src="'+url+'/?dir=local&lang=zh"></iframe>')
 }))
 process.env.CATBOX_API=parent
 const {server}=await import('./server.mjs')
 url=await start(server(async()=>dir))
 const page=await browser.newPage({viewport:{width:360,height:780}})
 page.setDefaultTimeout(5000)
 const go=()=>page.goto(url+'/?dir=local&lang=zh')
 await go()
 const btn=k=>page.locator('[data-act="'+k+'"]')
 await btn('task:0').click()
 await page.getByText('✓ 已完成').waitFor()
 await go()
 await page.getByText('✓ 已完成').waitFor()
 await btn('tab:1').click()
 assert.equal(await page.locator('.days button').count(),80)
 await btn('lesson:79').click()
 await page.getByText('终面与入职',{exact:true}).waitFor()
 await btn('tab:2').click()
 for(const value of ['2','4']){
   for(const select of await page.locator('form select').all())await select.selectOption(value)
   await page.locator('form button').click()
   await page.getByText(value==='2'?'需补练':'通过',{exact:true}).first().waitFor()
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.goto(parent)
 await page.frameLocator('iframe').locator('[data-act=baseline]').click()
 await page.waitForFunction(()=>document.title==='draft')
})
