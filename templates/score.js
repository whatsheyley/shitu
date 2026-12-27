// 只给同类资料排相关度。推广过滤和正负面判断单独呈现。
let batch = null
actions.similarity = id => {
 const p=get(id)
 const rows=visibleEvidence(p).filter(e=>e.kind!=='链接'&&!currentScore(e)).slice(0,12)
 if(!rows.length)return toast('当前需求下可见资料已评估，或只有链接')
 const directions=views.length?views:localViews(state.query,p.city)
 batch={p,rows,directions,q:state.query}
 dialog('语义相关度','<div class="quote">'+esc(state.query)+'</div><p>将地点名和 '+rows.length+' 条文字资料的前 400 字发送给 DeepSeek，不发送截图、链接字段或账号资料。每次最多 12 条，会使用接口额度。</p><p>原需求 40% + 调查主词 40% + 备用词 20%。这是试验参数，分数仅表示相关程度。评论、笔记、图片说明各自排序。</p><p id="scoring"></p><div class="end">'+button('close','取消')+button('runScores','确认评分','','primary')+'</div>')
}
actions.runScores=async()=>{
 const {p,rows,directions,q}=batch,el=$('scoring')
 const btn=$('inside').querySelector('[data-do="runScores"]')
 btn.disabled=true;el.textContent='正在核对资料与需求的相关程度…'
 try{
  const result=await api('score',{q,views:directions,entries:rows.map(e=>p.name+' '+e.text)})
  if(!el.isConnected||state.query!==q)return
  result.scores.forEach(({parts,view},i)=>{
   const value=Math.round(.4*parts[0]+.4*parts[1]+.2*parts[2])
   rows[i].sim={query:q,parts,value,title:directions[view].title,views:directions}
  })
  save();$('modal').close();openPin(p.id,true);toast('已评分 '+rows.length+' 条，分数不代表可信度')
 }catch(e){el.textContent=e.message;btn.disabled=false}
}
