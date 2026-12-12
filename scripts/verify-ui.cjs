'use strict';
const fs=require('node:fs/promises');const path=require('node:path');const assert=require('node:assert/strict');
const args=process.argv.slice(2);const arg=name=>{const index=args.indexOf(name);return index<0?undefined:args[index+1];};
const pw=require(arg('--playwright')||'playwright');const artifacts=path.resolve(__dirname,'..','artifacts');
(async()=>{
  await fs.mkdir(artifacts,{recursive:true});const browser=await pw.chromium.launch({headless:true,...(args.includes('--browser')?{executablePath:arg('--browser')}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:1100},locale:'zh-CN',timezoneId:'Asia/Hong_Kong'});const page=await context.newPage();const errors=[];const checks=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  const check=(name,value)=>{assert.ok(value,name);checks.push(name);};
  const text='验证：一条新的随手记\n\n#测试';
  try{
    await page.goto(arg('--url')||'http://127.0.0.1:4173');await page.locator('.mh-memo').first().waitFor();
    check('示例记录显示',await page.locator('.mh-memo').count()===4);
    await page.screenshot({path:path.join(artifacts,'homepage-desktop.png'),fullPage:true});
    for(const width of [1024,760,390,320]){
      await page.setViewportSize({width,height:1000});
      check(`${width}px 无横向溢出`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.setViewportSize({width:390,height:1000});await page.screenshot({path:path.join(artifacts,'homepage-mobile.png'),fullPage:true});
    await page.setViewportSize({width:1440,height:1100});await page.getByRole('button',{name:'深色',exact:true}).click();await page.screenshot({path:path.join(artifacts,'homepage-dark.png'),fullPage:true});await page.getByRole('button',{name:'浅色',exact:true}).click();
    await page.locator('.mh-composer-input').fill(text);await page.locator('.mh-composer-footer').getByRole('button',{name:'记下来',exact:true}).click();
    await page.locator('.mh-memo').filter({hasText:'验证：一条新的随手记'}).waitFor();check('录入后出现',await page.locator('.mh-memo').count()===5);
    await page.reload();await page.locator('.mh-memo').filter({hasText:'验证：一条新的随手记'}).waitFor();check('刷新后仍保留',true);
    const card=page.locator('.mh-memo').filter({hasText:'验证：一条新的随手记'});await card.getByRole('button',{name:'编辑记录',exact:true}).click();
    const edit=page.getByRole('dialog',{name:'编辑随手记',exact:true});await edit.locator('textarea').fill('验证：修改成功\n\n#测试');await edit.getByRole('button',{name:'保存修改',exact:true}).click();
    await page.locator('.mh-memo').filter({hasText:'验证：修改成功'}).waitFor();check('编辑不会重复创建',await page.locator('.mh-memo').count()===5);
    await page.locator('[data-period-id="morning"]').click();await page.locator('.mh-composer-input').fill('上午：验证首页和记录流程');await page.getByRole('button',{name:'保存小结',exact:true}).click();await page.locator('[data-period-id="morning"]').filter({hasText:'验证首页'}).waitFor();check('时段小结可更新',true);
    const today=await page.locator('.mh-date-input').inputValue();const previous=await page.evaluate(date=>MyThinoCore.shiftDate(date,-1),today);await page.locator('.mh-date-input').fill(previous);await page.locator('.mh-date-input').dispatchEvent('change');
    await page.waitForFunction(()=>window.myThinoPreview.home.date===document.querySelector('.mh-date-input').value&&window.myThinoPreview.home.dayEntries.some(e=>e.kind==='memo'));
    await page.locator('[data-period-id="afternoon"]').click();await page.locator('.mh-composer-input').fill('补记：昨天完成了需求梳理');await page.getByRole('button',{name:'保存小结',exact:true}).click();await page.locator('[data-period-id="afternoon"]').filter({hasText:'补记：昨天'}).waitFor();
    check('补记保存在所选日期',await page.evaluate(date=>MyThinoCore.parseEntries(window.myThinoPreview.state().files['My Thino/Daily/'+date+'.md']).some(e=>e.text.includes('补记：昨天')),previous));
    await page.locator('.mh-toolbar').getByRole('button',{name:'快捷录入',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'记录想法',exact:false}).click();
    const capture=page.getByRole('dialog',{name:'快速记录',exact:true});await capture.locator('textarea').fill('快捷模板录入验证');await capture.locator('textarea').press('Control+Enter');await page.locator('.mh-memo').filter({hasText:'快捷模板录入验证'}).waitFor();
    check('快捷录入应用模板',await page.locator('.mh-memo').filter({hasText:'快捷模板录入验证'}).innerText().then(t=>t.includes('#想法')));
    await page.locator('.mh-search').fill('修改成功');check('搜索有效',await page.locator('.mh-memo').count()===1);await page.locator('.mh-search').fill('');
    await page.getByRole('button',{name:'首页设置',exact:true}).click();const settings=page.getByRole('dialog',{name:'让首页适合你的节奏',exact:true});
    await settings.locator('.mh-period-setting').first().locator('input[type=text]').fill('清晨');await settings.locator('.mh-action-setting').first().locator('input').fill('快速思考');await settings.getByRole('button',{name:'保存设置',exact:true}).click();await page.getByRole('button',{name:'编辑清晨的小结',exact:true}).waitFor();
    check('时段重命名保留标识',await page.evaluate(()=>window.myThinoPreview.state().settings.periods[0].id==='morning'));
    check('快捷动作名称更新',await page.locator('.mh-action-bar').getByRole('button',{name:'快速思考',exact:true}).count()===1);
    await page.getByRole('button',{name:'首页设置',exact:true}).click();const bad=page.getByRole('dialog');await bad.locator('.mh-period-setting').nth(1).locator('input[type=time]').first().fill('11:00');await bad.getByRole('button',{name:'保存设置',exact:true}).click();await bad.locator('.mh-feedback.is-error').waitFor();check('重叠时段不会保存',await bad.locator('.mh-feedback').innerText().then(t=>t.includes('重叠')));await page.keyboard.press('Escape');
    await page.locator('[data-period-id="afternoon"]').click();await page.locator('.mh-composer-input').fill('旧草稿，不应覆盖其他窗口');await page.locator('.mh-composer .mh-tab').filter({hasText:'随手记'}).click();
    await page.evaluate(async()=>{const p=window.myThinoPreview;await p.store.savePeriod(p.home.date,'afternoon','另一个窗口的新内容');await p.home.refresh();});
    await page.locator('[data-period-id="afternoon"]').click();await page.getByRole('button',{name:'保存小结',exact:true}).click();await page.locator('.mh-composer .mh-feedback.is-error').waitFor();
    check('切换后的旧草稿仍不能覆盖新内容',await page.locator('[data-period-id="afternoon"]').innerText().then(t=>t.includes('另一个窗口的新内容')));
    await page.locator('.mh-composer .mh-tab').filter({hasText:'随手记'}).click();await page.locator('.mh-composer-input').fill('<img src=x onerror="window.__unsafe=true">');await page.locator('.mh-composer-footer').getByRole('button',{name:'记下来',exact:true}).click();await page.locator('.mh-memo').filter({hasText:'<img src=x'}).waitFor();check('预览不执行输入的 HTML',await page.evaluate(()=>!window.__unsafe));
    const touchContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',timezoneId:'Asia/Hong_Kong'});const touch=await touchContext.newPage();touch.on('pageerror',e=>errors.push(e.message));
    await touch.goto(arg('--url')||'http://127.0.0.1:4173');await touch.locator('.mh-memo').first().waitFor();check('触屏布局无横向溢出',await touch.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await touch.screenshot({path:path.join(artifacts,'homepage-mobile.png'),fullPage:true});
    await touch.getByRole('button',{name:'首页设置',exact:true}).tap();await touch.screenshot({path:path.join(artifacts,'settings-mobile.png'),fullPage:true});await touch.setViewportSize({width:320,height:800});
    check('320px 触屏设置无横向溢出',await touch.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));await touchContext.close();
    check('浏览器运行无错误',errors.length===0);
    await fs.writeFile(path.join(artifacts,'ui-checks.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,checks,errors},null,2));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
