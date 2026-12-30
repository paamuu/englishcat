import {lstat,realpath,mkdir,symlink} from 'node:fs/promises'
import path from 'node:path'
import {homedir} from 'node:os'
import {IS_WIN} from './portable.mjs'

const root=path.resolve(process.argv[2]||path.join(homedir(),'CatBox'))
const base=path.join(root,'templates')
const target=path.join(base,'englishcat')
const source=await realpath(import.meta.dirname)
const existing=await lstat(target).catch(e=>{if(e.code!=='ENOENT')throw e})
if(existing){
 if(await realpath(target)!==source)throw Error('目标目录已存在，已保留原安装。')
}else{
 await mkdir(base,{recursive:true})
 await symlink(source,target,IS_WIN?'junction':'dir')
}
console.log('EnglishCat · '+target)
