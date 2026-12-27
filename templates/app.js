const KEY='shitu-v1',blank=()=>({places:samples(),city:'深圳',ids:['s0','s1','s2','s3'],notes:[],start:'14:00',mode:'driving',strict:true,query:'深圳湾半日游，想看海、逛展和拍日落',labels:[],visits:{s0:45,s1:60,s2:45,s3:60}})
let state=JSON.parse(localStorage.getItem(KEY)||'null')||blank(),conn={},selected=null,tab='trip',annotating=false,historyStack=[],resultIds=[],views=[],notice='',timer,routeVersion=0,waiting=false,focusQuote='',activeNote=null
state.day??=1
state.days??={}
const daySnapshot=()=>({ids:[...state.ids],visits:{...state.visits},start:state.start,mode:state.mode,notes:structuredClone(state.notes)})
const undoDays={}
function changeDay(day){
 if(day===state.day||![1,2,3].includes(day))return
 state.days[state.day]=daySnapshot()
 undoDays[state.day]=historyStack
 historyStack=undoDays[day]||[]
 state.day=day
 Object.assign(state,state.days[day]||{ids:[],visits:{},start:'09:00',mode:'driving',notes:[]})
 closePop();mode(false);save();$('panel').scrollTop=0;recalc()
}
const get=id=>state.places.find(p=>p.id===id)
const uid=()=>crypto.randomUUID()
const trip=()=>state.ids.map(get).filter(Boolean)
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{toast('浏览器存储已满，请导出备份，当前修改尚未保存');return false}}
function checkpoint(){historyStack.push({...daySnapshot(),city:state.city});if(historyStack.length>20)historyStack.shift()}
function toast(s){($('modal').open?$('modal'):document.body).append($('toast'));$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),4500)}
function button(action,label,id='',cls='',title=''){return '<button class="'+cls+'" data-do="'+action+'" data-id="'+esc(id)+'" title="'+esc(title)+'">'+label+'</button>'}
function closePop(){selected=null;$('popup').hidden=true;$('popup').innerHTML=''}
function dialog(title,body){
 $('inside').innerHTML='<div class="modalhead"><h2>'+esc(title)+'</h2>'+button('close',icon('close'),'','','关闭')+'</div>'+body
 if(!$('modal').open)$('modal').showModal()
}
function safeLink(url){try{let u=new URL(url);return u.protocol==='https:'?u.href:''}catch{return ''}}
function link(href,s){return '<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+s+icon('open')+'</a>'}
function directions(a,b){return 'https://uri.amap.com/navigation?'+new URLSearchParams({from:[...a.point,a.name].join(','),to:[...b.point,b.name].join(','),mode:state.mode==='walking'?'walk':'car',src:'myTravelAgent',callnative:0})}
function download(name,data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
async function api(path,data={}){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(path.startsWith('xhs')?155000:55000)})
 const v=await r.json();if(!r.ok)throw new Error(v.error||'服务暂不可用');return v
}
async function check(){
 conn=await api('status')
 $('lights').className=conn.ai&&conn.web&&conn.js?'ready':''
 loadMap()
}
function format(t){return (t>=1440?'次日 ':'')+String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function visibleEvidence(p){return p.evidence.filter(e=>!state.strict||!e.risk)}
function counts(p){
 const evidence=visibleEvidence(p)
 return ['支持','劝退'].map((k,i)=>'<span class="tag '+(i?'warn':'')+'">'+k+' '+evidence.filter(e=>e.stance===k).length+'</span>').join('')
}
function tripHTML(){
 let t=Number(state.start.slice(0,2))*60+Number(state.start.slice(3)),unverified=false
 const list=trip().map((p,i)=>{
  const a=trip()[i+1],s=segments[i],duration=state.visits[p.id]||45
  const time=(unverified?'约 ':'')+format(t)
  t+=duration
  if(a&&!s?.duration)unverified=true
  if(s?.duration)t+=Math.ceil(s.duration/60)
  return '<article class="stop '+(selected===p.id?'current':'')+'" data-pid="'+p.id+'"><span class="order">'+(i+1)+'</span><div class="pick" data-do="pin" data-id="'+p.id+'" role="button" tabindex="0">'+art(p.art||'art')+'<div class="stoptext"><small>'+time+' · 停留 '+duration+' 分钟</small><h3>'+esc(p.name)+'</h3><div>'+(p.evidence.length?counts(p):'<small>待补充口碑</small>')+'</div></div></div>'+button('more','•••',p.id,'more','编辑或批注')+'</article>'+
   (a?'<div class="leg">'+icon(state.mode==='walking'?'walk':'route')+(s?((s.distance/1000).toFixed(1)+' km · '+(s.duration?Math.ceil(s.duration/60)+' 分钟':'耗时待查')):(conn.web?'路线待核实':'交通时间待查'))+link(directions(p,a),'高德路线')+'</div>':'')
 }).join('')
 const demo=trip().some(p=>p.source==='示例')
 return '<div class="paneltitle"><div><small>'+(demo?'含示例资料 · ':'')+'单城行程</small><h1>'+esc(trip().length&&trip().every(p=>p.source==='示例')?'深圳湾半日漫游':(trip()[0]?.city||state.city)+'自由行')+'</h1></div>'+button('undo',icon('undo'),'','square','撤销上次行程修改')+'</div><div class="summary"><select id="day" aria-label="切换行程日期">'+[1,2,3].map(d=>'<option value="'+d+'" '+(state.day===d?'selected':'')+'>第 '+d+' 天</option>').join('')+'</select><span>'+state.ids.length+' 个地点</span><label>'+icon('clock')+'<input aria-label="出发时间" id="time" type="time" value="'+state.start+'"></label><select aria-label="交通方式" id="transport"><option value="driving">驾车</option><option value="walking" '+(state.mode==='walking'?'selected':'')+'>步行</option></select></div>'+
 (unverified?'<small class="muted">未核实的路段暂不计入到达时间</small>':'')+'<div class="stops">'+(list||'<p>先探索几个想去的地方，再加入行程。</p>')+'</div>'+button('results',icon('plus')+'添加地点','','add')
}
function render(fit=false){
 document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.do===tab))
 $('ncount').textContent=state.notes.filter(n=>!n.done).length
 $('panel').innerHTML=tab==='trip'?tripHTML():tab==='results'?resultsHTML():notesHTML()
 $('foot').innerHTML=tab==='trip'?button('exportTrip',icon('save')+'导出行程','','secondary')+button('preview',icon('route')+'路线预览','','primary'):tab==='notes'?button('browse','退出批注','','secondary')+button('annotate',icon('message')+'添加批注','','primary'):button('source',icon('import')+'导入资料','','secondary')+button('trip','查看行程 '+icon('arrow'),'','primary')
 drawMap(fit)
}
function page(t){tab=t;$('panel').scrollTop=0;render(true)}
async function recalc(){
 const rev=++routeVersion,stops=trip()
 segments=Array(Math.max(0,stops.length-1)).fill(null)
 render(true)
 if(!conn.web)return
 for(let i=0;i<stops.length-1;i++){
  try{
   const leg=await api('route',{a:stops[i].point,b:stops[i+1].point,mode:state.mode})
   if(rev!==routeVersion)return
   segments[i]=leg
   if(tab==='trip'&&!$('panel').contains(document.activeElement))render()
   else drawMap()
  }catch(e){if(rev===routeVersion)toast('路线未核实 · '+e.message);return}
 }
}
function updateTrip(ids,msg){
 if(ids.length>10)return toast('单日最多安排 10 站')
 if(new Set(ids.map(id=>get(id).city.replace(/市$/,''))).size>1)return toast('当前只支持单城行程，请先用该地点新建行程')
 state.ids=ids;save();closePop();$('modal').close();recalc();toast(msg)
}
function currentScore(e){return e.sim?.query===state.query?e.sim:null}
function evidenceHTML(p){
 const rows=visibleEvidence(p).sort((a,b)=>['评论','笔记','图片','链接'].indexOf(a.kind)-['评论','笔记','图片','链接'].indexOf(b.kind)||(currentScore(b)?.value??-1)-(currentScore(a)?.value??-1))
 const hidden=p.evidence.length-rows.length
 return '<div class="pophead"><div><small>'+esc(p.area)+' · '+esc(p.source)+'</small><h2>'+esc(p.name)+'</h2></div>'+button('popclose',icon('close'))+'</div><p>'+esc(p.desc||p.address)+'</p><div class="filter"><b>口碑证据 '+rows.length+'</b><label><input type="checkbox" id="strict" '+(state.strict?'checked':'')+'>过滤疑似推广'+(hidden?' ('+hidden+')':'')+'</label></div>'+(rows.length?button('similarity','按当前需求评估语义相关度',p.id,'secondary'):'')+'<div class="evidence">'+
 (rows.map(e=>'<article data-eid="'+e.id+'"><div><button class="tag" style="display:inline-flex;min-height:20px" title="点击切换判断" data-do="cycle" data-id="'+e.id+'" data-tag="'+(e.stance==='劝退'?'warn':e.stance==='支持'?'':'gray')+'">'+esc(e.stance)+'</button> <small>'+esc(e.kind)+(e.sample?' · 示例':'')+(currentScore(e)?' · 相关度 '+currentScore(e).value+' / 100':'')+'</small>'+button('comment',icon('message'),e.id,'tiny','批注这条证据')+'</div><p>'+esc(e.text)+'</p>'+(currentScore(e)?'<small>'+esc(currentScore(e).title)+' · 原词 / 主词 / 备用词 '+esc(currentScore(e).parts.join(' / '))+'</small>':'')+(e.photo?'<img class="shot" src="'+e.photo+'" alt="本地截图">':'')+(e.signals?.length?'<small class="risk">'+esc(e.signals.join(' · '))+'</small>':'')+(safeLink(e.link)?link(safeLink(e.link),'原文'):'')+'</article>').join('')||'<p>当前没有可展示的证据，试试导入评论或搜索小红书。</p>')+'</div><div class="popfoot">'+button('source','补充证据',p.id,'secondary')+(state.ids.includes(p.id)?button('commentPlace',icon('message')+'批注',p.id,'primary'):button('add','加入行程',p.id,'primary'))+'</div>'
}
function openPin(id,force=false){
 if(!get(id))return
 if(annotating&&!force){comment(id);return}
 focusQuote='';selected=id
 const p=get(id)
 $('popup').innerHTML=evidenceHTML(p);$('popup').hidden=false
 render();positionPopup()
}
function mode(flag){
 annotating=flag;document.body.classList.toggle('noting',flag)
 document.querySelectorAll('.toolbar button').forEach(b=>b.classList.toggle('on',b.dataset.do===(flag?'annotate':'browse')))
 $('tip').textContent=flag?'点选地点或选中证据文字，按 Esc 退出':''
 if(flag)toast('已开启批注 · 点选地图或行程中的地点')
}
function comment(pid,eid='',quote=''){
 const p=get(pid),e=p.evidence.find(v=>v.id===eid)
 dialog('添加批注','<div class="quote"><b>'+esc(p.name)+'</b><p>'+esc(quote||e?.text||p.desc||p.address)+'</p></div><textarea id="note" maxlength="400" rows="4" placeholder="例如：这里太挤，换成一个更安静的地方"></textarea><div class="examples">'+['移到第一站','换一个人少的','取消这一站'].map(s=>button('phrase',s,s)).join('')+'</div><div class="end">'+button('close','取消')+button('submitNote','保存并预览修改','','primary')+'</div>')
 activeNote={pid,eid,quote:quote||e?.text||'',id:uid(),time:new Date().toLocaleString('zh-CN'),done:false}
 $('note').focus()
}
function notesHTML(){
 return '<div class="paneltitle"><h1>行程批注</h1></div>'+(state.notes.map((n,i)=>'<article class="note"><small>#'+(state.notes.length-i)+' · '+esc(n.time)+' · '+(n.done?'已处理':'待处理')+'</small><h3>'+esc(get(n.pid).name)+'</h3>'+(n.quote?'<div class="quote">'+esc(n.quote)+'</div>':'')+'<p>'+esc(n.text)+'</p>'+button('locate','定位',n.pid,'secondary')+button('resolve',n.done?'重新打开':'标为已处理',n.id)+(n.done?'':button('propose','预览修改',n.id,'primary'))+'</article>').join('')||'<p>点击地图下方「批注」，再点地点。也可以在浮层选中一句评论后批注。</p>')
}
function candidates(pid){
 const old=get(pid)
 return state.places.filter(p=>!state.ids.includes(p.id)&&p.id!==pid&&p.city===old.city&&(old.source==='示例'||p.source!=='示例'))
}
let proposalSerial=0
async function propose(id){
 const v=++proposalSerial,n=state.notes.find(x=>x.id===id),p=get(n.pid),alts=candidates(p.id)
 let action=/取消|删掉|删除|不要这|去掉/.test(n.text)?'remove':/第一|最前/.test(n.text)?'first':/最后|末尾/.test(n.text)?'last':/换|替/.test(n.text)?'replace':'review'
 let target=alts.sort((a,b)=>scorePlace(b,n.text)-scorePlace(a,n.text))[0]?.id,reason='本地规则建议，可手动调整'
 if(conn.ai){
  dialog('正在分析批注','<p>已保存批注，正在生成修改建议…</p>')
  try{
   const r=await api('edit',{place:p.name,comment:n.text,quote:n.quote,alternatives:alts.slice(0,10).map(x=>[x.name,x.desc||x.address])})
   if(v!==proposalSerial||!$('modal').open)return
   action=r.action;target=alts.find(a=>a.name===r.target)?.id||target;reason='AI 建议 · '+r.reason
  }catch{reason='AI 暂不可用，已切换本地规则'}
 }
 if(v!==proposalSerial||conn.ai&&!$('modal').open)return
 if(!state.ids.includes(p.id))action='review'
 if(action==='replace'&&!target)action='review'
 dialog('预览行程修改','<div class="quote"><b>'+esc(p.name)+'</b><p>'+esc(n.text)+'</p></div><p>'+esc(reason)+'</p><label>操作<select id="change">'+Object.entries({review:'先保留为待办',keep:'保持不变并完成批注',remove:'移出行程',first:'移到第一站',last:'移到最后一站',replace:'替换地点'}).map(([k,v])=>'<option value="'+k+'" '+(action===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label id="other">替换为<select id="target">'+alts.map(t=>'<option value="'+t.id+'" '+(t.id===target?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select></label><div id="why"></div><p id="after" class="quote"></p><div class="end">'+button('close','稍后处理')+button('apply','确认应用',id,'primary')+'</div>')
 const preview=()=>{
  $('other').hidden=$('change').value!=='replace'
  $('after').textContent='修改后　'+(changed(p.id).map(i=>get(i).name).join(' → ')||'暂无地点')
  const next=get($('target').value)
  $('why').innerHTML=''
  if($('other').hidden||!next)return
  const rows=visibleEvidence(next),crowd=/人少|清静|安静|几个人/
  const pos=rows.find(e=>e.stance==='支持'&&crowd.test(e.text))||rows.find(e=>e.stance==='支持')
  const neg=rows.find(e=>e.stance==='劝退')
  const info=[pos,neg].filter(Boolean).map(e=>'<p>'+esc(e.stance)+(e.sample?'（示例）':'')+' · '+esc(e.text.slice(0,110))+'</p>').join('')
  const hour=trip().slice(0,state.ids.indexOf(p.id)).reduce((t,x,i)=>t+(state.visits[x.id]||45)+Math.ceil((segments[i]?.duration||0)/60),Number(state.start.slice(0,2))*60+Number(state.start.slice(3)))/60
  let caution=''
  if(/安静|人少|清静|太挤/.test(n.text)){
   if(!pos||!crowd.test(pos.text))caution='缺少人少的证据，无法确认满足要求。'
   else if(hour>=12&&/早晨|清晨|上午/.test(pos.text))caution='人少的反馈来自上午，计划到达时段的客流仍待核实。'
   else caution='请对照日期和到达时间核实人流。'
  }
  $('why').innerHTML='<small>保留停留时间 '+(state.visits[p.id]||45)+' 分钟</small>'+(info||'<p>暂无支持或劝退证据</p>')+(caution?'<p class="alert">'+caution+'</p>':'')
 }
 $('change').onchange=$('target').onchange=preview;preview()
}
function changed(id){
 const action=$('change').value,rest=state.ids.filter(i=>i!==id)
 if(!state.ids.includes(id))return state.ids
 if(action==='remove')return rest
 if(action==='first')return [id,...rest]
 if(action==='last')return [...rest,id]
 if(action==='replace'&&$('target').value)return state.ids.map(i=>i===id?$('target').value:i)
 return state.ids
}
function editStop(id){
 const p=get(id)
 dialog('编辑行程','<h3>'+esc(p.name)+'</h3><label>停留时间（分钟）<input type="number" min="5" max="480" id="stay" value="'+(state.visits[id]||45)+'"></label><div class="examples">'+button('before',icon('up')+'上移',id)+button('later',icon('down')+'下移',id)+button('commentPlace','批注',id)+button('remove','移出行程',id,'risk')+'</div><div class="end">'+button('stay','保存停留时间',id,'primary')+'</div>')
}
function preview(){
 const list=trip()
 dialog('路线预览','<p>按行程顺序查看各段路线，点击链接可在高德核实。</p>'+list.map((p,i)=>'<h3>'+(i+1)+'　'+esc(p.name)+'</h3>'+(list[i+1]?'<p class="quote">'+(segments[i]?Math.round(segments[i].distance)+' 米 · '+(segments[i].duration?Math.ceil(segments[i].duration/60)+' 分钟':'时间待查'):'距离与耗时待核实')+'　'+link(directions(p,list[i+1]),'高德路线')+'</p>':'')).join('')+(list.length<2?'<p>请在行程中加入至少两个地点。</p>':'')+'<div class="end">'+button('fit','查看全程','','primary')+'</div>')
}
const actions={
 close:()=>{$('modal').close();proposalSerial++},popclose:()=>{closePop();render()},
 fit:()=>{$('modal').close();closePop();geoZoom=1;pan=[0,0];drawMap(true)},plus:()=>zoomMap(1),minus:()=>zoomMap(-1),
 tilt:()=>{pitch=!pitch;live.setPitch(pitch?42:0);$('tilt').textContent=pitch?'2D':'3D'},
 browse:()=>mode(false),annotate:()=>mode(!annotating),notes:()=>page('notes'),trip:()=>page('trip'),results:()=>page('results'),
 pin:openPin,more:editStop,preview,locate:id=>{openPin(id,true);drawMap(true)},
 commentPlace:id=>comment(id),comment:id=>comment(selected,id,focusQuote),
 phrase:s=>{$('note').value=s;$('note').focus()},
 submitNote:()=>{let text=$('note').value.trim();if(!text)return toast('请写下批注');state.notes.unshift({...activeNote,text});save();mode(false);closePop();page('notes');propose(activeNote.id)},
 propose,resolve:id=>{let n=state.notes.find(x=>x.id===id);n.done=!n.done;save();render()},
 apply:id=>{const n=state.notes.find(n=>n.id===id),a=$('change').value
 if(a==='review')return $('modal').close()
 if(a!=='keep'&&!state.ids.includes(n.pid))return toast('该地点不在行程中，请先加入')
 if(a==='replace'&&!$('target').value)return toast('暂无备选，请先搜索同城地点')
 checkpoint();if(a==='replace')state.visits[$('target').value]=state.visits[n.pid]||45
 n.done=true;const ids=changed(n.pid);tab='trip';updateTrip(ids,'已应用批注，可以撤销')},
 add:id=>{if(state.ids.includes(id))return toast('已在行程中');checkpoint();updateTrip([...state.ids,id],'已加入行程')},
 remove:id=>{checkpoint();updateTrip(state.ids.filter(i=>i!==id),'已移出，可撤销')},
 before:id=>shift(id,-1),later:id=>shift(id,1),
 stay:id=>{const t=Number($('stay').value);if(t<5||t>480||!Number.isInteger(t))return toast('请输入 5 至 480 之间的整数');checkpoint();state.visits[id]=t;save();$('modal').close();render()},
 undo:()=>{let old=historyStack.pop();if(!old)return toast('本次没有可撤销的行程操作')
 const extra=state.notes.filter(n=>!old.notes.some(o=>o.id===n.id));Object.assign(state,old);state.notes.unshift(...extra);save();closePop();recalc()},
 exportTrip:()=>download('拾途-行程.json',{days:[1,2,3].flatMap(day=>{
 const data=state.day===day?daySnapshot():state.days[day]
 if(!data)return []
 return [{day,start:data.start,mode:data.mode,places:data.ids.map(id=>({...get(id),minutes:data.visits[id]||45})),notes:data.notes}]
 })})
}
function shift(id,d){let a=[...state.ids],i=a.indexOf(id),j=i+d;if(j<0||j>=a.length)return toast('已经在边界位置');checkpoint();[a[i],a[j]]=[a[j],a[i]];updateTrip(a,'已调整顺序')}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');if(!b||b.closest('#real'))return
 try{await actions[b.dataset.do]?.(b.dataset.id)}catch(e){toast(e.message)}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('modal').open){mode(false);closePop();render()}return}
 if($('modal').open||e.target.closest('input,textarea,select'))return
 if(e.key.toLowerCase()==='c'&&!e.ctrlKey&&!e.metaKey)mode(!annotating)
 if(e.key==='Enter'&&e.target.matches('.pick'))e.target.click()
})
$('popup').onmouseup=e=>{
 const sel=window.getSelection(),row=e.target.closest('[data-eid]')
 if(!sel.isCollapsed&&row&&row.contains(sel.anchorNode)){focusQuote=sel.toString().slice(0,200);if(annotating)comment(selected,row.dataset.eid,focusQuote)}
 else if(!e.target.closest('.tiny'))focusQuote=''
}
document.addEventListener('change',e=>{
 if(e.target.id==='day')changeDay(+e.target.value)
 if(e.target.id==='strict'){state.strict=e.target.checked;save();openPin(selected,true)}
 if(e.target.id==='time'&&e.target.value){checkpoint();state.start=e.target.value;save();render()}
 if(e.target.id==='transport'){checkpoint();state.mode=e.target.value;save();recalc()}
})
