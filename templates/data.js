const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x])
const paths={
 import:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
 lab:'M4 20h16M6 16V9m6 7V4m6 12v-5',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 pin:'M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hand:'M8 11V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-3a1.6 1.6 0 0 1 3.2 0v6q0 7-8 7c-4 0-5-2-7-5l-3-5q1-3 3-1l2.2 3z',
 message:'M4 18V6q0-2 2-2h12q2 0 2 2v10q0 2-2 2h-7l-5 4v-4zM8 9h8m-8 4h5',
 list:'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',
 arrow:'M4 12h16m-7-7 7 7-7 7',walk:'M14 4a1 1 0 1 1-2 0 1 1 0 1 1 2 0M5 13l3-4 5-2 3 5 4 1M13 8l-2 6 4 3 2 5m-6-8-2 5-4 2',
 up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',undo:'M4 10h11a5 5 0 0 1 0 10h-4M9 5l-5 5 5 5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 open:'M10 5H4v15h15v-6M13 4h7v7m0-7-10 10',close:'M6 6l12 12M6 18 18 6',
 plus:'M4 12h16M12 4v16',check:'M4 12l5 5L20 6',save:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
 route:'M6 20h11a4 4 0 0 0 0-8H7a4 4 0 0 1 0-8h11M15 1l3 3-3 3',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'
}
function icon(k){return '<svg viewBox="0 0 24 24" class="ico" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
const seed=[
 ['海上世界','蛇口 · 城市街区',113.91586,22.48577,'ship','沿明华轮散步，看看街头小店','广场适合拍船景，附近也能吃午餐。','周末主广场人多，餐厅可能需要等位。','从地铁口出来就到广场，适合作为第一站。'],
 ['海上世界文化艺术中心','蛇口 · 艺术空间',113.91851,22.48287,'art','逛展后去露台吹海风','沿着建筑外侧走能看到海，适合拍几何光影。','部分展厅要单独购票，去之前确认开放时间。','海边的长椅适合休息。'],
 ['深圳湾公园·运动公园','后海 · 滨海步道',113.95041,22.50694,'palm','沿海岸线散步，看看深圳湾','傍晚散步能看到海面和城市天际线。','周末骑行和跑步的人很多，注意避让。','靠近内侧的小路比主步道安静。'],
 ['深圳人才公园','后海 · 日落观景',113.94562,22.51304,'sun','在湖畔等日落与城市亮灯','傍晚在湖边能拍到春笋大厦倒影。','周六热门机位有人排队，建议早点到。','沿湖另一侧坐了一会儿，身边只有几个人。'],
 ['南山公园','蛇口 · 山顶观景',113.9057,22.495,'palm','登高看海，预留体力','视野开阔，可以远眺海湾。','爬坡台阶多，不适合赶时间。','登山前先查天气。'],
 ['南头古城','南头 · 历史街区',113.9225,22.544,'art','在巷子里找小吃和展览','老街咖啡店和美食很多。','周末主街拥挤，部分店铺偏贵。','老街很适合慢慢走。'],
 ['蛇口渔街','蛇口 · 本地美食',113.9287,22.4897,'ship','寻找本地海鲜小店','早茶和海鲜选择多。','海鲜先问清计价单位。','靠近渔港，适合散步。'],
 ['深圳湾公园·日出剧场','深圳湾 · 海边草坪',113.9661,22.5169,'sun','草坪看海，适合野餐','清晨看海人少，适合独处。','正午太阳晒，遮阴少。','周末停车不方便。']
]
function samples(){return seed.map(([name,area,x,y,art,desc,pos,neg,other],i)=>({
 id:'s'+i,name,area,art,city:'深圳',point:[x,y],desc,source:'示例',
 evidence:[{text:pos,stance:'支持',kind:'笔记',signals:[]},{text:neg,stance:'劝退',kind:'评论',signals:[]},{text:other,stance:i===7?'劝退':i===4?'待核实':'支持',kind:'评论',signals:[]},
 {text:'打卡攻略，收藏这条路线。',stance:'支持',kind:'笔记',signals:['自述探店','粉丝超过 5000'],risk:true}].map((e,n)=>({...e,id:'ex'+i+'-'+n,sample:true}))}))}
function art(type){
 let bg='<rect width="100" height="76" fill="#9cd9e6"/><path fill="#fff" opacity=".75" d="M6 16q2-5 7-3q4-8 10-1q9-2 11 4zm50 14q2-5 7-3q4-8 10-1q9-2 11 4z"/><path fill="#699a9d" d="M0 48l15-14 8 6 11-9 21 14 20-9 25 8v22H0"/><path fill="#4eadaf" d="M0 50h100v26H0z"/>'
 if(type==='ship')bg+='<path d="M6 47L96 41 80 60H22Z" fill="#154868"/><path d="M12 48l80-5-8 7-66 4" fill="#f3bb58"/><path fill="#fff8e7" d="M20 45V31h9v-9h34v7h8v8h10v5Z"/><path stroke="#315774" stroke-width="3" stroke-dasharray="4 2" d="M23 36h44M34 28h24"/><path fill="#d86847" d="M38 24V12h10v12"/><path stroke="#245368" d="M60 26V7l11 21"/><path stroke="white" opacity=".6" d="M4 62h51m5 3h28M24 68h15"/>'
 else if(type==='art')bg+='<path fill="#e5dec2" d="M0 58h100v18H0z"/><path fill="#33727b" d="M6 32h80v23L8 64"/><path fill="#fdf7e9" d="M3 25l60 7 33-15v17L63 48 3 39Z"/><path fill="#c3ceca" d="M63 32l33-15v17L63 48"/><path fill="#faf7e9" d="M0 55l100-9v7L0 68Z"/><path stroke="#f6f6ed" stroke-width="3" d="M15 38v20m22-17v14m22-11v10"/>'
 else if(type==='sun')bg='<rect width="100" height="76" fill="#f5ae85"/><circle cx="30" cy="33" r="14" fill="#ffefb4"/><path fill="#685e7e" d="M0 47V31h8v11h9v-5h4v8h15V29h7v10h9V27h4v16h6Q63 16 71 5q6 14 6 36h7V28h9v15h7v33H0"/><path fill="#d08b83" d="M0 48h100v28H0z"/><path stroke="#ffdb9c" stroke-width="2" d="M13 51h31m-24 4h18m-28 5h35m-29 6h26m21-14h16m-10 6h13"/>'
 else bg+='<path fill="#fbde9e" d="M0 52Q46 50 100 72v4H0"/><path fill="#1a6652" d="M11 76Q18 37 32 23L20 12l14 7Q40 3 57 9L39 20q18-5 22 9l-23-5 11 14-16-10Q20 52 19 76M29 23Q13 9 4 18l19 5Q7 21 8 36Z"/>'
 return '<svg class="scene" aria-hidden="true" viewBox="0 0 100 76" preserveAspectRatio="xMidYMid slice">'+bg+'</svg>'
}
