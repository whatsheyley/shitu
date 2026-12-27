function localViews(q,city){
 const food=/吃|店|餐|饭|菜|美食|小吃/.test(q)
 const core=food?'美食探店':/海|日落/.test(q)?'海边日落':'旅行景点'
 return [
 {title:'主要需求',query:q,backups:food?['招牌菜','味道','人均消费']:['体验','景色','值得去']},
 {title:'当地视角',query:city+' 本地人 '+core,backups:['街坊','经常去','附近居民','鲜有人知']},
 {title:'反向核实',query:city+' '+core+' 避雷 劝退',backups:['等位','排队','踩坑','人挤人','不值','后悔']}
 ]
}
function overlap(a,b){
 const chars=t=>new Set([...t.toLowerCase().replace(/[\s，。！？、]/g,'')])
 const x=chars(a),y=chars(b)
 return [...x].filter(c=>y.has(c)).length/Math.sqrt(Math.max(1,x.size*y.size))
}
function rank(text,q,group=views){
 const base=overlap(text,q)
 return Math.max(base*.4,...group.map(v=>{
 const vals=v.backups.map(b=>overlap(text,b)).sort((a,b)=>b-a).slice(0,2)
 return .4*base+.4*overlap(text,v.query)+.2*vals.reduce((a,b)=>a+b,0)/Math.max(1,vals.length)
 }))
}
function scorePlace(p,q){
 return rank(p.name+' '+p.area+' '+(p.desc||p.category||''),q)+Math.max(0,...visibleEvidence(p).map(e=>rank(e.text,q)))+(/安静|人少/.test(q)&&visibleEvidence(p).some(e=>e.stance==='支持'&&/清静|安静|人少|几个人/.test(e.text))?.25:0)
}
function resultsHTML(){
 const ps=(views.length?resultIds.map(get).filter(Boolean):state.places).filter(p=>p.city===state.city||views.length)
 return '<div class="paneltitle"><h1>探索地点</h1>'+button('source','导入资料','','secondary')+'</div>'+
 (waiting?'<p class="loading">正在整理调查方向和地图地点…</p>':'')+
 (notice?'<p class="alert">'+esc(notice)+'</p>':'')+
 (views.length?'<details open><summary>调查视角 · '+views.length+'</summary><small>点主词查小红书，备用词只用于匹配，不会单独搜索。</small>'+views.map((v,i)=>'<div class="view"><b>'+esc(v.title)+'</b>'+button('xquery',esc(v.query)+icon('search'),String(i))+'<small>备用　'+esc(v.backups.join(' / '))+'</small></div>').join('')+'</details>':'<p class="muted">从上方输入你的旅行需求，或浏览本机地点。</p>')+
 '<h3>候选地点　'+ps.length+'</h3>'+ps.map(p=>'<article class="result"><div class="pick" role="button" tabindex="0" data-do="pin" data-id="'+p.id+'">'+art(p.art||'art')+'<div><small>'+esc(p.source)+' · '+esc(p.area)+'</small><h3>'+esc(p.name)+'</h3><small>'+esc(p.address||p.desc)+'</small></div></div><div class="row">'+button('source','补证据',p.id)+button('newTrip','替换当天',p.id)+(state.ids.includes(p.id)?'<small>已加入</small>':button('add','＋ 加入',p.id,'secondary'))+'</div></article>').join('')+
 (!ps.length?'<p>没有匹配的本机地点。可导入地点，或检查高德配置。</p>':'')
}
let searchSeq=0
async function explore(e){
 e.preventDefault()
 const q=$('query').value.trim()
 if(!q)return toast('请输入一个想去的地点或旅行需求')
 const seq=++searchSeq
 closePop();mode(false);state.query=q;waiting=true;resultIds=[];notice='';views=[];page('results')
 try{
 await check()
 let city=q.match(/深圳|广州|南京|杭州|重庆|成都|北京|上海|珠海|厦门|长沙|西安|武汉|青岛|苏州|昆明|香港|澳门|大理|三亚/)?.[0]||state.city
 let keys=[q.replace(city,'').trim()||'景点'],v=localViews(q,city),msg=[]
 if(conn.ai){
  try{let plan=await api('plan',{q,city});city=(plan.city||city).replace(/市$/,'');v=plan.views;keys=plan.keywords;msg.push('DeepSeek 生成调查方向')}
  catch(e){msg.push('AI 不可用，已用本地规则 · '+e.message)}
 }else msg.push('本地规则生成调查方向')
 if(seq!==searchSeq)return
 state.city=city;views=v;notice=msg.join(' · ');render()
 let found=[]
 if(conn.web){
  for(const key of keys.slice(0,3)){
   if(seq!==searchSeq)return
   try{const r=await api('places',{city,q:key});found.push(...r.places.slice(0,4))}
   catch(e){msg.push(e.message);break}
  }
 }
 if(seq!==searchSeq)return
 for(const p of found){
   const current=get(p.id)
   if(!current)state.places.push(p)
 }
 let pool=state.places.filter(p=>p.city===city&&p.source!=='示例'&&(p.source!=='高德'||found.some(x=>x.id===p.id)||p.evidence.length))
 if(!pool.length&&!found.length){pool=state.places.filter(p=>p.city===city&&p.source==='示例');if(pool.length)msg.push('仅有演示候选，非实时搜索')}
 if(found.length)msg.push('高德地点已返回')
 resultIds=pool.sort((a,b)=>scorePlace(b,q)-scorePlace(a,q)).map(p=>p.id).slice(0,15)
 notice=msg.join(' · ');save()
 }finally{if(seq===searchSeq){waiting=false;render(true)}}
}
$('search').onsubmit=e=>explore(e).catch(e=>toast(e.message))
function settings(){
 dialog('连接与数据','<p>运行「配置密钥.cmd」安全录入，完成后刷新本页。JS Key 用于浏览器加载地图，其他密钥仅在后端使用。</p>'+
 [['js','高德 3D 底图','AMAP_JS_KEY + AMAP_SECURITY_CODE'],['web','地点与路线','AMAP_WEB_KEY'],['ai','AI 搜索与批注','DEEPSEEK_API_KEY'],['xhs','小红书 MCP','本机只读服务']].map(([k,t,d])=>'<div class="status"><div><b>'+t+'</b><small>'+d+'</small></div><span class="tag '+(conn[k]?'':'gray')+'">'+(conn[k]?(k==='xhs'?'端口可达':'已配置'):'未连接')+'</span></div>').join('')+
 '<p class="muted">配置状态不代表鉴权通过。小红书需另查登录状态。配置 AI 后，搜索需求、提交的批注及主动选择提取的文本将送往 DeepSeek。截图仅留本机。</p><div class="end">'+button('login','检查小红书登录','','secondary')+button('refresh','重新检测','','primary')+'</div><p id="loginstate"></p>')
}
let xhsPid='',readNote=null,people=[],xhsBusy=false
async function xSearch(q){
 if(xhsBusy)return toast('正在读取小红书，请等待本次请求完成')
 const area=$('findings')
 if(!q.trim())return toast('先填写关键词')
 area.textContent='读取中，请稍候。一次只搜索这个主词，结果缓存一小时。';xhsBusy=true
 try{
  const r=await api('xhs/search',{q})
  people=r.items
  area.innerHTML='<small>'+(r.cached?'缓存':'本次读取')+' · '+people.length+' 篇，点击读取详情</small>'+people.map((x,i)=>button('read',esc(x.title)+' · '+esc(x.author),String(i),'feed')).join('')
 }catch(e){area.textContent='无法读取 · '+e.message+'。请检查小红书登录，或在下方手工粘贴。'}
 finally{xhsBusy=false}
}
async function read(i){
 if(xhsBusy)return
 xhsBusy=true
 const area=$('findings');area.textContent='正在读取评论和正文…';draft=null;$('extractMsg').textContent=''
 try{
 const n=await api('xhs/detail',{id:people[i].id})
 if(!area.isConnected)return
 readNote=n;$('post').value=n.title+'\n'+n.body;$('comments').value=n.comments.join('\n');$('url').value=n.link
 $('fans').value='';$('blogger').checked=false;$('signed').checked=false;$('paid').checked=false
 area.innerHTML='<p>已填入 '+n.comments.length+' 条评论及正文 · 原帖图片 '+n.images+' 张，图片需手动附上。</p>'+button('profile','查公开作者资料','','secondary')+link(n.link,'原文')+(n.uid?link('https://www.xiaohongshu.com/user/profile/'+encodeURIComponent(n.uid),'打开作者主页'):'')
 }catch(e){area.textContent=e.message}finally{xhsBusy=false}
}
function source(id='',q=''){
 xhsPid=q?'':id||selected||state.ids[0]||'';readNote=null
 dialog('导入旅行证据','<label>关联地点<select id="place">'+(q?'<option value="" selected>请核实原文，选择对应地点</option>':'')+[...state.places].reverse().map(p=>'<option value="'+p.id+'" '+(p.id===xhsPid?'selected':'')+'>'+esc(p.name)+' · '+esc(p.source)+'</option>').join('')+'<option value="new">＋ 手动添加地点</option></select></label>'+
 '<div id="newplace" hidden><div class="row"><input id="cityname" maxlength="25" placeholder="城市" value="'+esc(state.city)+'"><input id="placename" maxlength="50" placeholder="地点名"></div><input id="point" placeholder="高德坐标，如 113.94562,22.51304"></div>'+
 '<label>小红书只读搜索</label><div class="row"><input id="xkeyword" maxlength="60" value="'+esc(q||get(xhsPid)?.name||state.query)+'">'+button('xsearch','搜索','','secondary')+'</div><div id="findings"></div>'+
 '<label>原文链接（可选）<input id="url" type="url" placeholder="https://www.xiaohongshu.com/…"></label>'+
 '<label>① 评论，每行一条<textarea rows="3" id="comments" placeholder="粘贴评论，保留日期和具体地点"></textarea></label>'+
 '<label>② 笔记正文<textarea rows="3" id="post" placeholder="可直接粘贴原文或劝退帖"></textarea></label>'+
 '<label>③ 图片或截图（可选）<input type="file" accept="image/jpeg,image/png,image/webp" id="photo"></label><input id="caption" placeholder="手动填写图片里的关键信息">'+
 '<details><summary>作者与推广线索（仅适用于笔记和作者图片）</summary><input id="fans" type="number" min="0" placeholder="粉丝数，未知留空"><div class="examples"><label><input type="checkbox" id="blogger">自述探店</label><label><input type="checkbox" id="signed">签约机构</label><label><input type="checkbox" id="paid">明确商业合作</label></div></details>'+
 '<small>勾选明确合作，或其他三项至少两项同时出现时标为疑似推广。评论单独保留。该规则尚未校准。</small><div id="extractMsg"></div><div class="end">'+button('extract','AI 提取原文片段','','secondary')+button('attach','保存资料','','primary')+'</div>')
 $('place').onchange=()=>{$('newplace').hidden=$('place').value!=='new';$('xkeyword').value=get($('place').value)?.name||'';draft=null;$('extractMsg').textContent=''}
 for(const id of ['post','comments','placename'])$(id).oninput=()=>{draft=null;$('extractMsg').textContent=''}
 draft=null
}
function riskSignals(fans,blogger,signed,paid){
 const signals=[blogger&&'自述探店',signed&&'签约机构',fans>5000&&'粉丝超过 5000',paid&&'明确商业合作'].filter(Boolean)
 return {signals,risk:paid||signals.length>=2}
}
function stance(s){
 return /不方便|不值得|不适合|不推荐|别去|踩雷|劝退|人[特很巨太]*多|太挤|拥挤|排队[一两\d]|难吃|失望|后悔|避雷|太贵|不好/.test(s)?'劝退':/好吃|推荐|好看|清静|方便|人少|安静|值得|喜欢|美味/.test(s)?'支持':'待核实'
}
async function imageData(file){
 if(!file)return ''
 if(file.size>8000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('请使用 8 MB 以下的 JPG、PNG 或 WebP 图片')
 const bitmap=await createImageBitmap(file),scale=Math.min(1,950/Math.max(bitmap.width,bitmap.height)),c=document.createElement('canvas')
 c.width=bitmap.width*scale;c.height=bitmap.height*scale;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return c.toDataURL('image/jpeg',.77)
}
let draft=null
async function extract(){
 const content=$('comments').value+'\n'+$('post').value
 const place=get($('place').value)?.name||$('placename').value
 if(!place||!content.trim())return toast('请先填写地点和文字资料')
 const area=$('extractMsg');area.textContent='正在核对原文…'
 try{
 const r=await api('extract',{place,content})
 if(!area.isConnected||content!==$('comments').value+'\n'+$('post').value||place!==(get($('place').value)?.name||$('placename').value))return
 draft=r.items
 area.innerHTML=draft.length?'<b>保存以下可溯源片段</b>'+draft.map(e=>'<p>'+esc(e.stance)+' · '+esc(e.text)+'</p>').join(''):'未提取到片段，可以手动保存原文。'
 }catch(e){area.textContent=e.message}
}
async function attach(){
 if(!$('place').value)return toast('请先选择原文实际提到的地点')
 let p=get($('place').value),fresh=!p
 if(fresh){
 const city=$('cityname').value.trim().replace(/市$/,''),name=$('placename').value.trim(),point=$('point').value.split(/[,，]/).map(Number)
 if(!name||!city||point.length!==2||!(point[0]>70&&point[0]<140&&point[1]>0&&point[1]<60))return toast('请填写城市、地点和国内高德经纬度')
 p={id:uid(),city,name,point,area:city,source:'手动',evidence:[]}
 }
 const raw=$('url').value.trim(),url=safeLink(raw)
 if(raw&&!url)return toast('原文链接须为 HTTPS')
 const linkUrl=url?new URL(url):null
 if(linkUrl){linkUrl.search='';linkUrl.hash=''}
 const meta=riskSignals(+$('fans').value,$('blogger').checked,$('signed').checked,$('paid').checked)
 const comments=$('comments').value.trim(),post=$('post').value.trim(),caption=$('caption').value.trim(),file=$('photo').files[0]
 let entries=draft?.length?draft.map(x=>({...x,kind:comments.includes(x.text)?'评论':'笔记'})):
 [comments,post].flatMap((s,i)=>s.split(i?/[。！；\n]+/:/\n/).map(t=>t.trim()).filter(Boolean).map(text=>({text,kind:i?'笔记':'评论',stance:stance(text)})))
 if(caption||file)entries.push({kind:'图片',text:caption||'本机截图，待标注',stance:stance(caption),photo:await imageData(file)})
 if(!entries.length&&!url&&!fresh)return toast('请补充评论、笔记、图片或原文链接')
 if(!entries.length&&url)entries=[{kind:'链接',text:'原文待核实',stance:'待核实'}]
 const seen=new Set(p.evidence.map(e=>e.kind+e.text+(e.photo||'')))
 const added=[]
 for(const e of entries){
 const key=e.kind+e.text+(e.photo||'');if(seen.has(key))continue
 seen.add(key)
 added.push({...e,id:uid(),link:linkUrl?.href||'',...(e.kind==='评论'?{signals:[],risk:false}:meta)})
 }
 if(!fresh&&!added.length)return toast('这些资料已保存，未重复加入')
 if(fresh)state.places.push(p)
 p.evidence.unshift(...added)
 if(!save()){p.evidence.splice(0,added.length);if(fresh)state.places.pop();return}
 if(fresh){state.city=p.city;resultIds.unshift(p.id);tab='results'}
 $('modal').close();openPin(p.id,true);drawMap(true);toast('已加入 '+added.length+' 条资料，点击标签可复核判断')
}
Object.assign(actions,{
 config:settings,refresh:async()=>{await check();settings();recalc()},
 login:async()=>{const el=$('loginstate');el.textContent='正在检查登录…';try{let r=await api('xhs/login');el.textContent=r.logged?'登录有效':'未确认登录，请在本机完成扫码'}catch(e){el.textContent=e.message}},
 newTrip:id=>{checkpoint();state.city=get(id).city;tab='trip';updateTrip([id],'已替换当天行程，可撤销')},
 source,xsearch:() => xSearch($('xkeyword').value),xquery:i=>{source('',views[i].query);xSearch(views[i].query)},read,extract,attach,
 profile:async()=>{if(!readNote?.uid)return toast('未取得作者身份资料')
 const note=readNote
 let r
 try{r=await api('xhs/profile',{id:note.uid})}catch(e){
  if(note===readNote&&$('fans')){$('fans').closest('details').open=true;toast(e.message+'。可点击「打开作者主页」核对。')}
  return
 }
 if(!$('fans')||note!==readNote)return
 const f=String(r.fans??'');$('fans').value=/^\d+(\.\d+)?万?$/.test(f)?parseFloat(f)*(f.includes('万')?10000:1):''
 $('blogger').checked=/探店|美食博主/.test(r.bio);$('signed').checked=/签约|MCN/i.test(r.bio);$('fans').closest('details').open=true;toast('请复核作者公开资料')},
 cycle:id=>{const e=get(selected).evidence.find(x=>x.id===id);e.stance=({'支持':'劝退','劝退':'待核实','待核实':'支持'})[e.stance];save();openPin(selected,true)}
})
