import {weeks,days,skills,targets,durations,stages,total,pass,next} from './course.mjs'
const $=s=>document.querySelector(s)
const hostOrigin=location.ancestorOrigins?.[0] || (document.referrer ? new URL(document.referrer).origin : location.origin)
const query=new URLSearchParams(location.search)
const url='./progress?dir='+encodeURIComponent(query.get('dir')||'')
let lang=query.get('lang')||localStorage.getItem('catbox.lang')||navigator.language||'en'
const t=(zh,en)=>lang.startsWith('zh')?zh:en
const title=a=>t(...a)
const num=n=>String(n).padStart(2,'0')
let speaking
let state, busy=false, lesson=0, stage=0, view=Number(query.get('view'))||0, quiz=-1
const tabs=[['今晚学习','Tonight'],['课程计划','Plan'],['阶段验收','Assessment']]
const button=(action,text,cls='')=>'<button type="button" data-act="'+action+'" class="'+cls+'">'+text+'</button>'
const tag=(s,ok=false)=>'<span class="tag '+(ok?'ok':'')+'">'+s+'</span>'
const bar=(a,b)=>'<div class="track"><i style="width:'+a/b*100+'%"></i></div>'
const count=a=>a.filter(Boolean).length
const complete=a=>a.every(Boolean)
const sum=a=>a.reduce((x,y)=>x+y,0)
const times=['21:00','21:15','21:30','21:55','22:10']
const cat=`<svg viewBox="0 0 180 156" aria-hidden="true">
<circle cx="92" cy="78" r="65" fill="#626bc8"/>
<path fill="#ffda86" d="M142 13q-9 20 14 21-21 12-14-21M23 33l3 9 9 3-9 3-3 9-3-9-9-3 9-3zm137 40 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>
<g stroke="#22274e" stroke-width="4" stroke-linejoin="round">
<path fill="#ffbd70" d="M45 74 49 21 78 42Q95 38 107 43L135 21 140 84Q152 115 96 129 37 120 45 74"/>
<path fill="none" stroke-width="8" d="M39 78C26 -1 156 -6 147 78"/>
<rect x="29" y="66" width="22" height="37" fill="#92e1ca" rx="11"/><rect x="135" y="66" width="22" height="37" fill="#92e1ca" rx="11"/>
<path d="M64 74q7-9 14 0m30 0q7-9 14 0M86 83q7 10 14 0" fill="none" stroke-linecap="round"/>
<path fill="#fff3d9" d="M93 112Q68 96 26 100L38 138 93 148 148 138 160 100Q126 96 93 112Z"/>
<path fill="#81d5bd" d="M93 119 25 105 38 141 93 153 148 141 161 105Z"/><path d="M93 119v33"/>
<ellipse cx="51" cy="112" rx="12" ry="9" fill="#ffbd70"/><ellipse cx="134" cy="112" rx="12" ry="9" fill="#ffbd70"/>
</g></svg>`
function hero(k,h,p,foot,a,b){
 return '<div class="hero">'+cat+'<div class="info"><div class="eyebrow">'+k+'</div><h1>'+h+'</h1><p>'+p+'</p></div><footer>'+foot+bar(a,b)+'</footer></div>'
}
function audio(text,id){
 return '<div class="row">'+button('play:'+id,'▷ '+t('播放','Play'),'primary')+button('slow:'+id,t('慢速','Slow'))+button('stop',t('停止','Stop'))+'</div><details><summary>'+t('查看原文','Transcript')+'</summary><p lang="en">'+text+'</p></details>'
}
function tonight(){
 const w=Math.floor(lesson/5), d=lesson%5, s=Math.floor(w/4), pack=weeks[w], row=state.done[lesson], n=next(state.done)

 const q=pack[7][d]
 const spoken=d===0?pack[2]:pack[2]+' '+q
 const head=hero('WEEK '+num(w+1)+'　/　DAY '+(d+1),title(pack),title(days[d])+' · 21:00 – 22:10',t('本课进度','Lesson progress')+'　'+count(row)+' / 4',count(row),4)
 const quizBox='<p>'+pack[4]+'</p><div class="row">'+pack[5].map((x,i)=>button('quiz:'+i,x,quiz===i?'selected':'')).join('')+'</div><p role="status">'+(quiz<0?'':quiz===w%3?t('✓ 正确。再用自己的话复述一次。','✓ Correct. Retell it in your own words.'):t('再听一次，注意关键词。','Listen again for the key words.'))+'</p>'
 const output=[
   audio(spoken,'lesson')+(d===0?quizBox:'<p>'+t('听出最后一个问题，先复述再回答。','Repeat the final question before answering.')+'</p>'),
   '<p lang="en">'+pack[3]+'</p><details><summary>'+t('可用表达','Useful language')+'</summary>'+pack[6]+'</details>',
   '<div class="prompt">'+(d===4?pack[7].join('<br>'):q)+'</div>'+button('role',t('和教练练口语','Role-play'),'primary'),
   '<p>'+t('目标约 '+targets[s]+' 词。先写初稿，再按反馈改一次。','Aim for '+targets[s]+' words. Revise once after feedback.')+'</p>'+button('write',t('请教练批改','Request feedback'),'primary')
 ]
 return head+'<div class="spread"><h2>'+t('今晚的四项练习','Tonight’s practice')+'</h2>'+button('plan',t('选课','Pick lesson'))+'</div>'+
 (lesson===0?'<div class="hint">'+t('首次摸底 · 先不看提示，用英语介绍自己 60 秒，再写一段项目简介。卡住也可以继续，保留原稿，第四周再对照。','Baseline · Introduce yourself for 60 seconds and write a project summary unaided. Keep both for week four.')+'<p>'+button('baseline',t('开始摸底','Start baseline'))+'</p></div>':'')+
 (s>0&&!passed(s-1)?'<p>'+button('exam:'+(s-1),t('上一阶段待验收','Previous assessment due'))+'</p>':'')+
 skills.map((sk,i)=>'<article><div class="task"><span class="number">'+num(i+1)+'</span><h3>'+title(sk)+'</h3><small>'+times[i]+' · '+durations[i]+t(' 分',' min')+'</small>'+button('task:'+i,row[i]?t('✓ 已完成','✓ Done'):t('标记完成','Mark done'),row[i]?'ok':'')+'</div><p lang="en">'+days[d][2+i]+'</p>'+output[i]+'</article>').join('')+
 '<div class="spread">'+(lesson?button('lesson:'+(lesson-1),t('上一课','Previous')):'')+(complete(row)&&lesson%20===19?button('exam:'+s,t('本阶段验收','Assess now'),'primary'):'')+(lesson<79?button('lesson:'+(lesson+1),t('下一课','Next lesson'),'primary'):'')+(n>=0&&n!==lesson?button('lesson:'+n,t('回到未完成课','Resume')):'')+'</div>'
}
const passed=i=>state.history.some(h=>h.stage===i&&pass(h.scores))
function plan(){
 const done=state.done.filter(complete).length, tasks=total(state.done), n=next(state.done)
 const left=Math.ceil((80-done)/state.pace)
 let html=hero('ENGLISHCAT　/　80',t('学习进度','Progress'),done+t(' / 80 课完成',' / 80 lessons')+' · '+stages.filter((_,i)=>passed(i)).length+t(' / 4 阶段通过',' / 4 passed'),tasks+' / 320 '+t('项练习','tasks')+'　'+(tasks/3.2).toFixed(1)+'%',tasks,320)
 html+='<section><div class="spread"><label>'+t('每周 ','Weekly ')+'<select id="pace">'+[3,4,5,6].map(i=>'<option '+(i===state.pace?'selected':'')+' value="'+i+'">'+i+t(' 晚',' nights')+'</option>').join('')+'</select></label><b>'+t('约剩 '+left+' 周','~'+left+' weeks left')+'</b>'+(n<0?'':button('lesson:'+n,t('继续学习','Resume'),'primary'))+'</div><p>'+t('每课 70 分钟。建议周一至周五练习，周六补漏，周日休息。按顺序往下学，缺课不清零。','70 minutes per lesson. Try weekdays, catch up on Saturday and rest Sunday. Missed lessons stay open.')+'</p><div class="row">'+skills.map((sk,i)=>tag(title(sk)+' '+count(state.done.map(row=>row[i]))+'/80')).join('')+'</div></section>'
 return html+'<div class="grid">'+stages.map((a,s)=>{
   const group=state.done.slice(s*20,s*20+20)
   return '<section><div class="spread"><h3>'+num(s+1)+'　'+title(a)+'</h3>'+tag(total(group)+'/80')+'</div>'+bar(total(group),80)+weeks.slice(s*4,s*4+4).map((wk,k)=>{
     const w=s*4+k
     return '<div class="week"><b>W'+num(w+1)+'　'+title(wk)+'</b><div class="days">'+days.map((_,d)=>{
       const l=w*5+d, row=state.done[l]
       return button('lesson:'+l,'D'+(d+1)+'<small>'+(complete(row)?'✓':count(row)+'/4')+'</small>',(complete(row)?'ok ':'')+(lesson===l?'selected':''))
     }).join('')+'</div></div>'
   }).join('')+'<p>'+button('exam:'+s,passed(s)?t('✓ 已通过','✓ Passed'):t('阶段验收','Assessment'),passed(s)?'ok':'')+'</p></section>'
 }).join('')+'</div>'
}
function exam(){
 const a=stages[stage], history=state.history.filter(h=>h.stage===stage).reverse()
 const tasks=total(state.done.slice(stage*20,stage*20+20))
 const criteria=[['复述人物、时间、限制和下一步','Retell who, when, limits and next steps'],['准确概括目标、证据和风险','Summarize the goal, evidence and risks'],['脱稿讲清观点，听懂并回应追问','State your case and handle follow-ups'],['结构清楚，给出责任人和行动','Make ownership and actions clear']]
 const retry=[['盲听一遍，写下三个细节再核对','Listen once and check three details'],['标出约束，再用两句复述','Mark constraints and paraphrase in two lines'],['录一遍回答，再脱稿回应两次追问','Repeat your answer with two follow-ups'],['重写首段，补上负责人和时间','Rewrite the opening with an owner and date']]
 return '<div class="row">'+stages.map((_,i)=>button('exam:'+i,num(i+1)+(passed(i)?' ✓':''),i===stage?'primary':'')).join('')+'</div><h2>'+title(a)+'　'+tag(passed(stage)?t('通过','Passed'):t('待通过','Open'),passed(stage))+'</h2>'+
 '<div class="spread"><span>'+t('阶段练习','Stage practice')+' '+tasks+'/80</span>'+button('mock',t('模拟验收','Mock exam'),'primary')+'</div>'+bar(tasks,80)+
 '<section><h3>'+t('听取消息，复述关键信息','Listen and retell')+'</h3><p></p>'+audio(a[3],'test')+'<h3>'+t('阅读简报，指出约束','Read and identify constraints')+'</h3><p>'+a[4]+'</p><h3>'+t('口语与写作任务','Speak and write')+'</h3><p>'+a[2]+'</p><p>'+a[5]+'</p></section>'+
 '<section><h3>'+t('验收记录 · 自评','Assessment · Self-report')+'</h3><p>'+t('每项 0–5 分。总分至少 16，且每项至少 3 分才通过。可参考教练反馈填分。','Score each skill 0–5. Pass with 16/20 and at least 3 in each skill. Use coach feedback if available.')+'</p><details open><summary>'+t('评分标准','Rubric')+'</summary>'+t('0 未作答 · 1 零散词语 · 2 需频繁提示 · 3 独立完成主任务 · 4 准确清晰，能应对变化 · 5 表达自然、细节完整','0 No attempt · 1 Fragments · 2 Frequent help · 3 Independent · 4 Clear and adaptable · 5 Natural and precise')+'</details><form><div class="score">'+skills.map((sk,i)=>'<label>'+title(sk)+'<select required><option value="">—</option>'+[0,1,2,3,4,5].map(x=>'<option>'+x+'</option>').join('')+'</select><small>'+title(criteria[i])+'</small></label>').join('')+'</div><button class="primary">'+t('保存本次成绩','Save scores')+'</button></form></section>'+
 '<h2>'+t('历史成绩','History')+'</h2>'+(history.length?history.map((h,j)=>{
   const weak=h.scores.indexOf(Math.min(...h.scores))
   return '<section><div class="spread"><b>'+new Date(h.time).toLocaleDateString(lang)+'　'+sum(h.scores)+'/20</b>'+tag(pass(h.scores)?t('通过','Passed'):t('需补练','Retry'),pass(h.scores))+'</div><p>'+skills.map((sk,i)=>title(sk)+' '+h.scores[i]).join(' · ')+'</p>'+(!j&&!pass(h.scores)?'<div class="hint">'+title(retry[weak])+'</div>'+button('lesson:'+(stage*20+15+weak),t('去补练','Practice again')):'')+'</section>'
 }).join(''):'<p>'+t('本阶段还没有验收记录。','No attempts yet.')+'</p>')
}

function notice(msg){
 $('aside').hidden=false
 $('aside').textContent=msg
 $('aside').insertAdjacentHTML('beforeend',button('close',t('关闭','Close')))
}
function render(){
 document.documentElement.lang=t('zh','en')
 $('nav').innerHTML=tabs.map((pair,i)=>button('tab:'+i,title(pair),i===view?'active':'')).join('')
 if(!state)return
 $('#status').textContent=t('已保存','Saved')+'　'+state.done.filter(complete).length+'/80'
 $('main').innerHTML=[tonight,plan,exam][view]()
}
async function sync(action,el){
 if(busy)return
 busy=true
 if(el){el.setAttribute('aria-busy','true');el.disabled=true}
 $('#status').innerHTML='<span class="cb-loading inline"></span>'
 try{
   const r=await fetch(url,{method:action?'POST':'GET',headers:{'X-Catbox':'1','Content-Type':'application/json'},body:action?JSON.stringify({...action,revision:state.revision}):undefined,signal:AbortSignal.timeout(12000)})
   if(!r.ok&&r.status!==409)throw Error()
   const updated=await r.json()
   if(!state){
     lesson=next(updated.done)
     if(lesson<0)lesson=79
     stage=Math.floor(lesson/20)
   }else if(!action&&updated.revision===state.revision){
     $('#status').textContent=t('已保存','Saved')+'　'+state.done.filter(complete).length+'/80'
     return
   }
   state=updated
   render()
   if(r.status===409)notice(t('另一端更新了进度，已重新读取。请重试刚才的操作。','Progress changed elsewhere. Please repeat your last action.'))
   else if(action?.kind==='exam')$('form').closest('section').nextElementSibling.scrollIntoView()
 }catch{
   $('#status').textContent=t('未同步','Not synced')
   const error=t('无法同步进度，原记录已保留。请检查本机服务后重试。','Could not sync. Previous progress is intact. Check the local service and retry.')
   if(!state)$('main').innerHTML='<section>'+error+' '+button('retry',t('重试','Retry'))+'</section>'
   else {notice(error);if($('#pace'))$('#pace').value=state.pace}
 }finally{busy=false;if(el){el.removeAttribute('aria-busy');el.disabled=false}}
}
function navigate(v){
 window.speechSynthesis?.cancel()
 view=v;quiz=-1
 $('aside').hidden=true
 render()
 window.scrollTo(0,0)
}
function draft(kind){
 const w=Math.floor(lesson/5),d=lesson%5, pack=weeks[w],a=stages[stage]
 const text={
  baseline:'请做一次 IT 外企英语摸底。逐题用英语提问，让我先做 60 秒自我介绍，再写一段项目简介。保留原稿，给我具体纠错和下次复测目标。若只有文字，请标注听力、发音未测。',
  role:'Please role-play a colleague or interviewer. Topic: '+pack[1]+'. Context: '+pack[3]+' '+days[d][4]+' Start with: '+pack[7][d]+' Ask one question at a time. Wait for my reply. End with two corrections and let me try again.',
  write:'Coach me on an IT workplace writing task. Context: '+pack[3]+' Task: '+days[d][5]+' Target: '+targets[Math.floor(w/4)]+' words. Ask for my draft first. Check clarity, grammar, tone and missing facts. Let me revise before showing a model answer.',
  mock:'请按英语夜校第 '+(stage+1)+' 阶段进行英语验收。口语要求 '+a[2]+' 听力原文供核对，先让我复述，不要复述给我听。'+a[3]+' 阅读材料 '+a[4]+' 写作任务 '+a[5]+' 每次一题，等我作答。重测时换同难度场景。按听读说写各 0–5 分给出证据和补练建议，无法观察的项目标未测，不猜分。'
 }[kind]
 if(window.top===window)return notice(text)
 window.top.postMessage({catbox:'draft',text},hostOrigin)
 notice(t('练习要求已填入对话框，确认发送后开始。','Review and send the draft in chat to begin.'))
}
function play(text,rate,el){
 const fail=()=>notice(t('当前设备没有可用的英语朗读，请展开原文跟读或让教练代读。','Speech unavailable. Use the transcript or ask your coach to read it.'))
 if(!window.speechSynthesis)return fail()
 speechSynthesis.cancel()
 const u=new SpeechSynthesisUtterance(text)
 u.lang='en-US';u.rate=rate
 if(speaking)speaking()
 const original=el.textContent
 el.textContent=t('播放中…','Playing…')
 speaking=()=>{el.textContent=original;speaking=null}
 const finish=speaking
 u.onend=()=>{if(speaking===finish)finish()}
 u.onerror=e=>{u.onend();if(!['canceled','interrupted'].includes(e.error))fail()}
 speechSynthesis.speak(u)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(!b||busy)return
 const [kind,x]=b.dataset.act.split(':'),i=Number(x)
 if(kind==='retry')return sync(null,b)
 if(kind==='close')return $('aside').hidden=true
 if(!state)return
 if(kind==='task')return sync({kind,lesson,skill:i,value:!state.done[lesson][i]},b)
 if(kind==='tab'){if(i===2&&view!==2)stage=Math.floor(lesson/20);return navigate(i)}
 if(kind==='exam'){stage=i;return navigate(2)}
 if(kind==='lesson'){lesson=i;return navigate(0)}
 if(kind==='plan')return navigate(1)
 if(kind==='quiz'){quiz=i;return render()}
 if(kind==='play'||kind==='slow')return play(x==='test'?stages[stage][3]:weeks[Math.floor(lesson/5)][2]+(lesson%5?' '+weeks[Math.floor(lesson/5)][7][lesson%5]:''),kind==='slow'?.73:1,b)
 if(kind==='stop'){speaking?.();return window.speechSynthesis?.cancel()}
 draft(kind)
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 sync({kind:'exam',stage,scores:Array.from(e.target.querySelectorAll('select'),s=>Number(s.value))},e.submitter)
})
document.addEventListener('change',e=>{if(e.target.id==='pace')sync({kind:'pace',value:Number(e.target.value)},e.target)})
window.addEventListener('message',e=>{
 if(e.source!==top||e.origin!==hostOrigin)return
 const m=e.data||{}
 if(m.catbox==='safe')for(const key of ['top','right','bottom','left','exit'])document.body.style.setProperty('--safe-'+key,(Number(m[key])||0)+'px')
 if(m.catbox==='lang'&&!query.has('lang')&&['zh','en'].includes(m.lang)){lang=m.lang;render()}
 if(m.catbox==='shown'&&m.on&&state)sync()
 if(m.catbox==='shown'&&!m.on)window.speechSynthesis?.cancel()
})
if(![0,1,2].includes(view))view=0
render()
sync()
