// 先在单独终端运行 python -c "from app.server import p,serve; p.config=dict; serve(8876)"
// 浏览器验证可选，使用已有的 Playwright 和 Edge。
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const assert=require('node:assert/strict')
async function smoke(){
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 const page=await b.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(6000)
 const click=async s=>page.locator(s).first().click()
 const snap=async name=>{if(process.env.SHITU_SCREENSHOTS)await page.screenshot({path:'data/runs/'+name+'.png'})}
 await page.goto('http://127.0.0.1:8876')
 const status=await (await page.request.post('http://127.0.0.1:8876/api/status',{data:{}})).json()
 assert(!status.web&&!status.ai&&!status.js,'请使用隔离的测试服务')
 const doIt=async k=>click('[data-do="'+k+'"]');const fill=async(id,val)=>page.locator('#'+id).fill(val);
 await page.waitForTimeout(850);
 await snap('desktop');
 await click('.stop .pick');
 await snap('pin');
 await doIt('comment');
 await fill('note','移到最后一站');
 await doIt('submitNote');
 await page.waitForSelector('#change');
 await doIt('apply');
 assert.equal(await page.locator('.stop').last().getAttribute('data-pid'),'s0');
 await doIt('undo');
 assert.equal(await page.locator('.stop').first().getAttribute('data-pid'),'s0');
 await page.reload();
 await doIt('notes');
 await page.getByText('移到最后一站').waitFor();
 console.log('annotation, application, undo, reload ok');
 await doIt('trip');
 await doIt('source');
 await fill('comments','周六排队50分钟');
 await fill('post','合作体验笔记');
 await page.check('#paid',{force:true,timeout:500}).catch(async()=>{await click('#modal summary');
 await page.check('#paid')});
 await doIt('attach');
 await page.waitForSelector('#strict');
 assert.equal(await page.locator('#popup').getByText('合作体验笔记').count(),0);
 await page.uncheck('#strict');
 assert.equal(await page.locator('#popup').getByText('合作体验笔记').count(),1);
 await doIt('popclose');
 await doIt('lab');
 await doIt('startLab');
 await doIt('label');
 await doIt('label');
 await page.getByText('本题前十条排序质量',{exact:false}).waitFor();
 console.log('risk filter, blind rating OK');
 await doIt('close');
 await fill('query','深圳 周六日落');
 await click('#go');
 await page.waitForSelector('.view');
 await snap('search');
 await doIt('trip');
 await page.setViewportSize({width:390,height:844});
 await snap('mobile');
 await click('.stop .pick');
 await snap('mobilepop');for(let width of [390,768,1024,1440]){await page.setViewportSize({width,height:830});
 assert(await page.evaluate(()=>document.body.scrollWidth<=window.innerWidth));}console.log('viewport checks ok');
await page.reload();
 await page.waitForTimeout(500);
 await page.setViewportSize({width:1440,height:900});
await click('.stop[data-pid="s3"] .pick');
 await doIt('commentPlace');
 await fill('note','换一个人少的');
 await doIt('submitNote');
await page.selectOption('#target','s7');
 assert.match(await page.locator('#why').textContent(),/客流仍待核实/);
 await snap('modify');
 await doIt('apply');
 assert.match(await page.locator('.stop').last().textContent(),/停留 60 分钟/);
 assert.match(await page.locator('h1').textContent(),/深圳湾半日漫游/);
 await doIt('undo');
 console.log('replacement, timing warning and undo ok');
await click('.stop .pick');
 await page.route('**/api/score',r=>r.fulfill({json:{scores:r.request().postDataJSON().entries.map((t,i)=>({view:0,parts:[100,80,50]}))}}));
 await doIt('similarity');
 await doIt('runScores');
 await page.getByText('相关度 82',{exact:false}).first().waitFor();
 console.log('semantic score ok');
await doIt('popclose');
 await doIt('source');
 await page.selectOption('#place','new');
 await fill('placename','测试地点');
 await fill('point','113.9,22.5');
 await fill('comments','停车不方便');
 await doIt('attach');
 await page.locator('#popup .tag[data-tag="warn"]').waitFor();
 console.log('manual place, stance OK');
 await doIt('popclose');
await page.setViewportSize({width:390,height:844});
 await page.reload();
 await snap('phonecheck');
 await page.selectOption('#day','2');
 assert.equal(await page.locator('.stop').count(),0);
 await doIt('results');
 await doIt('add');
 await doIt('trip');
 assert.equal(await page.locator('.stop').count(),1);
 await page.selectOption('#day','1');
 assert.equal(await page.locator('.stop').count(),4);
 await page.reload();
 await page.selectOption('#day','2');
 assert.equal(await page.locator('.stop').count(),1);
 await page.selectOption('#day','3');
 assert.equal(await page.locator('.stop').count(),0);
 console.log('three-day storage ok');
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
smoke().catch(e=>{console.error(e);process.exitCode=1})
