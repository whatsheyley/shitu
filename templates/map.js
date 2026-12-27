let live,geoZoom=1,pan=[0,0],overlay=[],lastBounds=null,drag,realOn=false,segments=[],pitch=false
const xy=[[275,577],[376,636],[633,406],[545,290],[142,480],[319,116],[420,528],[812,328]]
function mapDrawing(){
 const coast='M0 0H1000V232L907 246 866 292 851 342 766 365 688 373 679 415 612 453 568 475 553 522 502 550 469 604 415 625 365 671 310 663 278 704 188 728 153 694 94 739 0 708Z'
 let blocks='',parks='',roads='',labels=''
 let seed=83
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<24;i++)for(let j=0;j<21;j++){
  const x=i*52-100,y=j*48-110
  blocks+='<rect x="'+x+'" y="'+y+'" width="47" height="43" rx="5" fill="'+(rand()<.12?'#c8e3b8':'#e8e8dc')+'"/>'
  for(let t=0;t<4;t++)blocks+='<rect x="'+(x+3+21*(t%2))+'" y="'+(y+4+20*Math.floor(t/2))+'" width="'+(10+rand()*9)+'" height="'+(7+rand()*9)+'" rx="2" fill="#dedfce" opacity=".65"/>'
 }
 const major=['M-20 159Q225 223 435 169T1030 150','M-14 345L230 363Q329 362 400 350L604 293Q688 282 893 187L1040 180','M83 -12L96 268Q105 329 188 391T254 630L175 734','M332 -20L330 116 356 263 340 406 277 575 294 692','M559 -20L542 147Q543 197 576 267L495 469 406 610','M-20 520Q117 517 256 553L363 583 453 577','M100 704L255 643 367 647 450 580 526 478 602 419 656 395 681 353 811 318 910 233','M-10 72L351 79Q471 92 572 69T1020 16','M192 0L187 179 202 300 184 395','M398 0L434 184 410 342 374 489 318 631','M753 0L747 107 800 222 839 294','M0 268L528 239 721 201 982 92','M298 500L447 526 477 543','M594 12L684 154 662 286 624 419']
 for(const d of major)roads+='<path d="'+d+'" stroke="#d8d8c3" stroke-width="10"/><path d="'+d+'" stroke="#fffef6" stroke-width="7"/>'
 for(const [x,y,t,r=0] of [[240,217,'南 山 区'],[462,388,'后海'],[165,594,'蛇 口'],[711,143,'华侨城'],[413,162,'滨 海 大 道',-8],[500,433,'后 海 大 道',-67],[330,421,'南 海 大 道',-68],[117,348,'东 滨 路',5],[162,462,'大南山'],[582,183,'深圳湾体育中心'],[800,274,'红树林'],[420,563,'海 月 路',-6],[632,606,'深　圳　湾'],[806,723,'后 海 湾']]){
   labels+='<text transform="translate('+x+' '+y+') rotate('+r+')" fill="'+(y>600?'#519ca3':'#75847d')+'" font-size="'+(t.includes('　')?25:t.includes('区')?24:14)+'" text-anchor="middle" stroke="#fff" stroke-width="3" stroke-opacity=".45" paint-order="stroke">'+t+'</text>'
 }
 parks='<path fill="#b2dba7" d="M71 526Q19 422 89 401T148 357Q205 349 225 432T161 555Z M414 616Q544 462 533 451L602 374 625 267 551 245 522 291 540 352 524 385 554 400 456 553Z M636 426L666 328 785 303 908 221 958 235 811 359Z M202 137L211 61 299 52 321 153Z"/><path fill="#99d2d9" d="M547 312q9-43 45-36t1 74q-49 30-46-38M813 0l-26 152 33 127 41 54-65-36-26-141 26-156Z"/>'
 return '<svg viewBox="0 0 1000 800" preserveAspectRatio="none" width="100%" height="100%"><defs><clipPath id="land"><path d="'+coast+'"/></clipPath><pattern id="waves" width="112" height="76" patternUnits="userSpaceOnUse"><path stroke="#eaffff" opacity=".53" fill="none" d="M31 49q6-3 12 0t12 0m20-36h9"/></pattern></defs><rect width="1000" height="800" fill="#a1dce1"/><rect width="1000" height="800" fill="url(#waves)"/><path d="'+coast+'" fill="white" stroke="#c1ece4" stroke-width="24"/><g clip-path="url(#land)"><g transform="rotate(-12 400 400)">'+blocks+'</g>'+parks+'<g fill="none">'+roads+'</g></g><path stroke="#fafbf5" stroke-width="6" fill="none" d="M497 543L681 763 702 800"/>'+labels+'<g transform="translate(770 520)"><path fill="#fffdf1" d="M-18 4H19L13 11H-12ZM-13 1L2-30V1ZM5 1V-21L16 1Z"/><path stroke="#65b3bc" stroke-width="2" d="M-24 15h40m-15 5h23"/></g></svg>'
}
function pinHtml(p,i){
 const num=state.ids.indexOf(p.id)
 const n=state.notes.filter(n=>n.pid===p.id&&!n.done).length
 return '<button class="pin '+(num<0?'alt':'')+(selected===p.id?' picked':'')+'" data-do="pin" data-id="'+p.id+'"><span>'+(num<0?icon('pin'):num+1)+'</span><b>'+esc(p.name)+'</b>'+(n?'<em>'+n+'</em>':'')+'</button>'
}
function visible(){return [...new Set([...state.ids,...(tab==='results'?resultIds:[]),selected].filter(Boolean))].map(get).filter(Boolean)}
function mocks(ps){
 const external=ps.some(p=>!p.samplePoint&&!/^s[0-7]$/.test(p.id))
 const coords=ps.map(x=>x.point),xs=coords.map(c=>c[0]),ys=coords.map(c=>c[1])
 function axis(v,vs){let min=Math.min(...vs),max=Math.max(...vs);return max===min?.5:(v-min)/(max-min)}
 const points=Object.fromEntries(ps.map((p,i)=>[p.id,external?[175+640*axis(p.point[0],xs),640-490*axis(p.point[1],ys)]:xy[+p.id.slice(1)]]))
 const pairs=state.ids.map(id=>points[id]).filter(Boolean)
 const d=pairs.map(([x,y],i)=>i?' L'+(x*.5+pairs[i-1][0]*.5)+' '+(y*.3+pairs[i-1][1]*.7)+' L'+x+' '+y:'M'+x+' '+y).join('')
 $('layer').innerHTML=(external?'<div class="blankmap">相对位置示意 · 未加载地理底图</div>':mapDrawing())+'<svg viewBox="0 0 1000 800" preserveAspectRatio="none" width="100%" height="100%" class="route"><path d="'+d+'" stroke="white" stroke-width="11"/><path d="'+d+'" stroke="#087c69" stroke-width="6" stroke-dasharray="13 7"/></svg>'
 $('pins').innerHTML=ps.map((p,i)=>'<div class="anchor" style="left:'+points[p.id][0]/10+'%;top:'+points[p.id][1]/8+'%">'+pinHtml(p,i)+'</div>').join('')
 moveMock()
}
function moveMock(){
 for(const el of [$('layer'),$('pins')])el.style.transform='translate('+pan[0]+'px,'+pan[1]+'px) scale('+geoZoom+')'
 document.documentElement.style.setProperty('--compensate',1/geoZoom)
 positionPopup()
}
function positionPopup(){
 if(!selected||$('popup').hidden)return
 const el=$('popup'),m=$('map').getBoundingClientRect()
 const pin=[...$('map').querySelectorAll('.pin')].find(x=>x.dataset.id===selected&&x.offsetWidth)
 if(!pin)return
 const r=pin.querySelector('span').getBoundingClientRect(),x=r.left-m.left,y=r.top-m.top
 el.style.left=Math.max(9,Math.min(m.width-el.offsetWidth-9,x>m.width/2?x-el.offsetWidth-13:x+Math.min(180,pin.offsetWidth)+14))+'px'
 el.style.top=Math.max(8,Math.min(m.height-el.offsetHeight-8,y>el.offsetHeight+20?y-el.offsetHeight-8:y-el.offsetHeight*.45))+'px'
}
function drawMap(fit=false){
 const ps=visible()
 $('city').textContent=tab==='results'?state.city:trip()[0]?.city||state.city
 $('kind').textContent=realOn?'高德地图':'示意地图'
 $('tilt').hidden=!realOn
 $('watermark').textContent=realOn?(segments.some(x=>!x?.points?.length)?'虚线为示意连线':''):'示例底图 · 虚线非导航路线'
 if(!realOn){mocks(ps);return}
 live.remove(overlay);overlay=[]
 for(const [i,p] of ps.entries()){
   const marker=new AMap.Marker({position:p.point,content:pinHtml(p,i),offset:new AMap.Pixel(-18,-18),zIndex:p.id===selected?300:150})
   marker.on('click',()=>openPin(p.id))
   overlay.push(marker)
 }
 for(let i=0;i<state.ids.length-1;i++){
   const path=segments[i]?.points
   overlay.push(new AMap.Polyline({path:path?.length?path:[get(state.ids[i]).point,get(state.ids[i+1]).point],strokeColor:'#00816a',strokeWeight:6,strokeStyle:path?.length?'solid':'dashed',isOutline:true,outlineColor:'#fff',showDir:true}))
 }
 live.add(overlay)
 if(fit&&overlay.length)live.setFitView(overlay,true,[90,90,90,90],16)
 setTimeout(positionPopup,100)
}
async function loadMap(){
 if(!conn.js||live||window.mapPending)return
 window.mapPending=true
 try{
 const cfg=await api('map')
 window._AMapSecurityConfig={serviceHost:location.origin+'/_AMapService'}
 await new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src='https://webapi.amap.com/maps?v=2.0&key='+encodeURIComponent(cfg.key);s.onload=ok;s.onerror=fail;document.head.append(s);setTimeout(fail,12000)
 })
 live=new AMap.Map('real',{viewMode:'3D',pitch:42,zoom:13,center:visible()[0]?.point||[113.94,22.51],resizeEnable:true})
 live.on('mapmove',positionPopup);live.on('zoomchange',positionPopup)
 live.on('complete',()=>{realOn=true;pitch=true;$('mock').hidden=true;$('tilt').textContent='2D';drawMap(true)})
 setTimeout(()=>{if(!realOn)toast('高德底图未就绪，暂用示意图')},8000)
 }catch{toast('高德底图加载失败，已保留示意图')}finally{window.mapPending=false}
}
function zoomMap(n){
 if(realOn)return n>0?live.zoomIn():live.zoomOut()
 geoZoom=Math.min(2.6,Math.max(.8,geoZoom+n*.2));moveMock()
}
$('mock').onpointerdown=e=>{
 if(e.target.closest('button'))return
 drag=[e.clientX-pan[0],e.clientY-pan[1]];$('mock').setPointerCapture(e.pointerId)
}
$('mock').onpointermove=e=>{if(drag){pan=[e.clientX-drag[0],e.clientY-drag[1]];moveMock()}}
$('mock').onlostpointercapture=()=>drag=null
$('mock').onwheel=e=>{e.preventDefault();zoomMap(e.deltaY<0?1:-1)}
window.addEventListener('resize',positionPopup)
