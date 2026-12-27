const prompts=[
 ['精确地点','哪个入口离地铁最近','最方便的入园时间','最近的公交站','最佳拍照机位在哪里','带长辈选哪条步道','夜景最佳时间','展览预约流程','附近哪里能休息','雨天可以逛哪里','周末几点人少'],
 ['氛围体验','一个人吹风发呆','适合情侣夜晚散步','有老电影氛围的街区','树荫下安静看书','能看日落的咖啡店','适合慢慢走的水边','坐着听音乐看夜景','文艺小店集中地','适合雨天拍照','不用说话也不尴尬的约会去处'],
 ['复合需求','周六免费、地铁方便还能看日落','带父母吃饭人均80元内少排队','短途半天，少走路有特色','离市区近能避暑且有座椅','预算200元能玩两站的地方','下雨也能拍照的免费室内空间','晚上九点后有公交的美食街','周六人少适合孩子玩的公园','轮椅友好、方便停车的景区','上午拍照再顺路吃本地菜'],
 ['小众探索','本地人放学后会去哪儿','藏在居民楼里的面馆','街坊经常去的早市','冷门散步路线','游客少的观景平台','安静的独立旧书店','老城区里的早餐店','值得逛的非网红街区','没怎么被推荐的夜景','本地人周末休闲去处'],
 ['避雷核验','周末排队最久的热门店','近期施工封闭的景点','哪些拍照打卡点实际很小','近期有没有涨价','哪些路线返程困难','热门展览需要提前预约吗','网红餐厅是否值得专门去','节假日人流情况','躲开周末停车难的地方','游客常遇到哪些隐形消费'],
 ['相似替代','和热门景点类似但更清静','不用预约的展馆替代方案','排队名店附近的平价替代','不用爬山也能看夜景','不用门票的同类去处','下雨时替代户外活动','同类风景但走路更少','适合行动不便的相似地点','附近有更方便的日落机位吗','有没有更适合早晨去的同类景点']
]
let labQuery='',labViews=[],labIndex=0,labPool=[]
function lab(){
 const real=state.places.flatMap(p=>p.evidence.filter(e=>!e.sample).map(e=>({e,p})))
 dialog('人工评测','<p>60 个需求草稿，可按城市和地点改写。已标注 '+state.labels.length+' 对需求与证据。每次用同一组资料对比排序。</p><label>选择需求<select id="preset"><option value="">当前搜索</option>'+prompts.map(([type,...qs])=>'<optgroup label="'+type+'">'+qs.map(q=>'<option>'+esc(q)+'</option>').join('')+'</optgroup>').join('')+'</select></label><textarea id="question" rows="2" maxlength="300">'+esc(labQuery||state.query)+'</textarea><label>样本来源<select id="pool"><option value="real">本机导入 · '+real.length+' 条</option><option value="examples" '+(!real.length?'selected':'')+'>虚构示例 · 仅练习</option></select></label><div class="end">'+button('labels','导出标注')+button('startLab','开始盲标','','primary')+'</div><div id="trial"></div>')
 $('preset').onchange=()=>{$('question').value=$('preset').value?state.city+' '+$('preset').value:state.query}
}
function startLab(){
 labQuery=$('question').value.trim()
 if(!labQuery)return toast('请输入需求')
 labViews=labQuery===state.query&&views.length?structuredClone(views):localViews(labQuery,state.city)
 labPool=state.places.flatMap(p=>p.evidence.filter(e=>!!e.sample===($('pool').value==='examples')).map(e=>({e,p})))
 if(!labPool.length)return toast('请先导入资料，或选择示例练习')
 for(let i=labPool.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[labPool[i],labPool[j]]=[labPool[j],labPool[i]]}
 for(const id of ['preset','question','pool'])$(id).disabled=true
 nextLabel()
}
function labelOf({e}){return state.labels.find(l=>l.q===labQuery&&l.id===e.id)?.grade}
function nextLabel(){
 labIndex=labPool.findIndex(x=>labelOf(x)==null)
 if(labIndex<0)return labReport()
 const {e,p}=labPool[labIndex]
 $('trial').innerHTML='<hr><small>已完成 '+labPool.filter(x=>labelOf(x)!=null).length+' / '+labPool.length+' · '+(e.sample?'示例练习':'导入资料')+'</small><h3>'+esc(p.name)+'</h3><p class="quote">'+esc(e.text)+'</p><p>这条内容有助于做决定吗？可靠的劝退信息也可以打高分。</p><div class="examples">'+['无关','泛泛相关','有点用','有帮助','决定性'].map((t,i)=>button('label',i+' '+t,String(i))).join('')+'</div>'
}
function ndcg(grades){
 const dcg=arr=>arr.slice(0,10).reduce((a,g,i)=>a+(2**g-1)/Math.log2(i+2),0)
 const ideal=dcg([...grades].sort((a,b)=>b-a))
 return ideal?dcg(grades)/ideal:null
}
function labReport(){
 const semantic=labPool.every(x=>x.e.sim?.query===labQuery&&JSON.stringify(x.e.sim.views)===JSON.stringify(labViews))
 const items=labPool.map(({e,p})=>{
  const t=p.name+' '+e.text
  const parts=semantic?[e.sim.parts]:labViews.map(v=>{
   const vals=v.backups.map(b=>overlap(t,b)).sort((a,b)=>b-a).slice(0,2)
   return [overlap(t,labQuery),overlap(t,v.query),vals.reduce((a,b)=>a+b,0)/Math.max(1,vals.length)]
  })
  return {e,parts}
 })
 const calc=w=>{
  const s=items.map(x=>({...x,v:Math.max(...x.parts.map(a=>a.reduce((sum,n,i)=>sum+n*w[i],0)))})).sort((a,b)=>b.v-a.v||a.e.id.localeCompare(b.e.id))
  return ndcg(s.map(labelOf))?.toFixed(3)||'无有效样本'
 }
 $('trial').innerHTML='<h3>本题前十条排序质量 · NDCG@10</h3><p>'+(semantic?'DeepSeek 语义分量':'离线汉字重合度 · 未对全部样本取得相同问题和视角的语义评分')+'</p><small>越接近 1，越有用的证据越靠前。全为 0 分时没有可比较的结果。此处仅比较相关度，不加来源优先级。</small>'+[[100,0,0],[50,50,0],[40,40,20],[25,50,25],[20,40,40]].map(w=>'<p>'+w.join(' / ')+'　<b>'+calc(w)+'</b></p>').join('')+'<small>依次为原需求 / 主词 / 备用词的百分比。单题结果不能确定全局参数。</small><div class="end">'+button('lab','下一题','','primary')+'</div>'
}
Object.assign(actions,{lab,startLab,labels:()=>download('拾途-人工标注.json',state.labels),label:i=>{
 const {e,p}=labPool[labIndex]
 state.labels.push({q:labQuery,views:labViews,id:e.id,place:p.name,text:e.text,kind:e.kind,sample:!!e.sample,grade:+i,components:e.sim?.query===labQuery?e.sim.parts:null})
 if(!save()){state.labels.pop();return}
 nextLabel()
}})
$('query').value=state.query
render(true)
check().then(()=>recalc()).catch(()=>toast('本地服务未连接，正在使用示例'))
