import { createServer } from 'node:http';
import { readFile, stat, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { signInTestAccount, testPasswordResponse, testUserId } from './browser-test-account.mjs';
const repository = path.resolve(import.meta.dirname, '..');
const root = await mkdtemp(path.join(tmpdir(), 'dogsports-security-'));
// Build with a dummy key. Every non-loopback request is intercepted below.
execFileSync('npm', ['run', 'build', '--', '--outDir', root], {
 cwd: repository, stdio: 'inherit', env: { ...process.env,
 VITE_SUPABASE_URL: 'https://eeuugnoccfdkgslvphql.supabase.co',
 VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local_security_test' },
});
const config=JSON.parse(await readFile(path.join(repository, 'vercel.json'),'utf8'));
const headers=Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(name==='/')name='/index.html';
  const target=path.resolve(root,'.'+name);
  if(!target.startsWith(root+'/')){res.writeHead(403);res.end();return;}
  await stat(target);
  res.writeHead(200,{...headers,'Content-Type':mime[path.extname(target)]||'application/octet-stream'});
  res.end(await readFile(target));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE || undefined,headless:true});
const screenshotDir = process.env.AUDIT_SCREENSHOTS_DIR ?? tmpdir();
const errors=[];const violations=[];
const communityUser=testUserId;
const communityClub={id:'44444444-4444-4444-8444-444444444444',public_id:'*A000001',name:'Mobile Testverein',city:'Teststadt',description:'Gemeinsam trainieren',created_by:communityUser,created_at:new Date().toISOString()};
let testClubs=[], testMembers=[], testPosts=[];
let notificationRead=null;
let failNextShare=false;
const notificationTime=new Date().toISOString();
const notificationEvents=[{id:'event-1',club_id:communityClub.id,kind:'post_created',created_at:notificationTime,dogsports_clubs:{name:communityClub.name}},{id:'event-2',club_id:communityClub.id,kind:'member_joined',created_at:notificationTime,dogsports_clubs:{name:communityClub.name}}];
let page;
try{
 const context=await browser.newContext({serviceWorkers:'block', viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.hostname==='eeuugnoccfdkgslvphql.supabase.co'){
   if(url.pathname==='/auth/v1/token')return testPasswordResponse(route);
   const table=url.pathname.split('/').at(-1),method=route.request().method();
   const json=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
   if(table==='dogsports_user_ids')return json({public_id:'#A000001'});
   if(table==='dogsports_dog_ids')return json([{record_id:'d',public_id:'+A000001'}]);
   if(table==='dogsports_notification_reads'){
    if(method==='POST')notificationRead=route.request().postDataJSON().read_through;
    return json(method==='GET'?(notificationRead?{read_through:notificationRead}:null):[]);
   }
   if(table==='dogsports_community_events'){
    const events=testMembers.length?notificationEvents:[];
    if(method==='HEAD')return route.fulfill({status:200,headers:{'content-range':`*/${notificationRead?0:events.length}`,'access-control-expose-headers':'content-range'},body:''});
    return json(events);
   }
   if(table==='dogsports_create_club') {testClubs=[communityClub];testMembers=[{club_id:communityClub.id,user_id:communityUser}];return json(communityClub.id);}
   if(table==='dogsports_clubs')return json(testClubs);
   if(table==='dogsports_club_members'){
    if(method==='POST')testMembers=[route.request().postDataJSON()];
    if(method==='DELETE'){testMembers=[];testPosts=[];}
    return json(method==='GET'?testMembers:[]);
   }
   if(table==='dogsports_club_posts'){
    if(method==='POST' && failNextShare){failNextShare=false;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Offline test',code:'TEST_OFFLINE'})});}
    if(method==='POST'){
     const post=route.request().postDataJSON();
     testPosts.unshift({...post,id:'test-post-'+post.result_id,created_at:new Date().toISOString()});
    }
    if(method==='DELETE')testPosts=testPosts.filter(post=>'eq.'+post.id!==url.searchParams.get('id'));
    if(method!=='GET')return json([]);
    const disciplines=url.searchParams.get('discipline')?.match(/^in\.\((.*)\)$/)?.[1]?.split(',');
    const cursor=url.searchParams.get('or')?.match(/created_at\.lt\.([^,]+),and\(created_at\.eq\.[^,]+,id\.lt\.([^)]+)/);
    const pageRows=testPosts
      .filter(post=>!disciplines || disciplines.includes(post.discipline))
      .filter(post=>!cursor || post.created_at<cursor[1] ||
        (post.created_at===cursor[1] && post.id<cursor[2]))
      .toSorted((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id))
      .slice(0,Number(url.searchParams.get('limit')||20));
    return json(pageRows);
   }
   if(url.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,contentType:'application/json',body:'[]'});
   if(url.pathname==='/auth/v1/logout')return route.fulfill({status:204,body:''});
  }
  errors.push('Unexpected external request: '+url.origin+url.pathname);
  await route.abort();
 });
 await context.addInitScript(()=>{
  window.__cspViolations=[];
  document.addEventListener('securitypolicyviolation',e=>window.__cspViolations.push(e.violatedDirective+': '+e.blockedURI));
 });
 page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 await page.getByRole('button',{name:'Anmelden',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'THS',exact:true}).count(),0);
 await page.getByLabel('E-Mail-Adresse', {exact:true}).fill('local@example.invalid');
 await page.getByLabel('Passwort', {exact:true}).fill('test-password');
 await page.getByRole('button',{name:'Passwort anzeigen',exact:true}).click();
 assert.equal(await page.locator('#password').getAttribute('type'),'text');
 await page.getByRole('button',{name:'Passwort vergessen?',exact:true}).click();
 assert.equal(await page.locator('#password').count(),0);
 assert.equal(await page.locator('#email').inputValue(),'local@example.invalid');
 await page.getByRole('button',{name:'Zurück zur Anmeldung',exact:true}).click();
 assert.equal(await page.locator('#password').inputValue(),'');
 await page.getByRole('button',{name:'Hilfe',exact:true}).click();
 await page.getByRole('dialog',{name:'Hilfe zur Anmeldung',exact:true}).waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await page.getByRole('dialog').count(),0);
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:900});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'Sign-in must fit the viewport');
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:path.join(screenshotDir,'login-390.png')});
 await signInTestAccount(page);
 const action=name=>page.getByRole('button',{name,exact:true});
 const hold=label=>page.getByRole('button',{name:`${label} 1,2 s halten`,exact:true});
 const closeConfirmation=async label=>{
  await page.getByRole('dialog',{name:label,exact:true}).waitFor();
  await page.keyboard.press('Escape');
 };
 const feed=page.getByRole('heading',{name:'Vereinsfeed',exact:true});
 await feed.waitFor();
 await action('Verein finden').waitFor();
 await action('Erstes Ergebnis erfassen').waitFor();
 assert.equal(await page.locator('.module-choice,.module-placeholder').count(),0);
 console.log('AUTH_GATE_AND_SESSION_OK');
 const checkBrand=async(back=false)=>{
  assert.equal((await page.locator('.header-brand-button').innerText()).trim(),'#Dogsports');
  assert.equal(await page.locator('.header-back-button').count(),Number(back));
  assert(await page.locator('.header-brand-button').evaluate(button=>button.scrollWidth<=button.clientWidth));
 };
 for(const width of [320,390,640,1280]){
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme:width===320?'dark':'light'});
  await page.waitForTimeout(250);
  await checkBrand();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'Home must fit the viewport');
  await page.screenshot({path:path.join(screenshotDir,`home-${width}.png`),fullPage:true});
 }
 async function checkNamePill(tab){
  const nav=page.locator('.module-nav');
  const current=nav.locator('button[aria-current="page"]');
  assert.equal(await current.count(),1);
  assert.equal(await current.getAttribute('aria-label'),tab);
  // A theme or motion change can cancel a transition and replace it.
  await page.waitForFunction(()=>!document.querySelector('.module-nav')
   .getAnimations({subtree:true}).some(animation=>animation.playState==='running'));
  const layout=await nav.evaluate(root=>{
   const active=root.querySelector('button[aria-current]');
   const button=active.getBoundingClientRect();
   const pill=root.querySelector('.module-nav-pill').getBoundingClientRect();
   const label=active.querySelector('.module-nav-name');
   return {
    aligned:['left','right','top','bottom'].every(edge=>Math.abs(pill[edge]-button[edge])<1),
    targets:[...root.querySelectorAll('button')].filter(el=>el.offsetWidth>=44 && el.offsetHeight>=44).length,
    fits:label.clientWidth>0 && label.scrollWidth<=label.clientWidth && label.scrollHeight<=label.clientHeight,
    name:label.innerText,
   };
  });
  assert(layout.aligned,`Name pill misaligned for ${tab}`);
  assert.equal(layout.targets,5);
  assert(layout.fits && tab.toLowerCase().includes(layout.name.toLowerCase()) && layout.name.length>0,`Invalid label for ${tab}`);
 }
 const nav=page.getByRole('navigation',{name:'Navigation',exact:true});
 const sport=page.getByRole('group',{name:'Sportart',exact:true});
 const choose=async name=>{
  const button=sport.getByRole('button',{name,exact:true});
  await button.click();
  assert.equal(await button.getAttribute('aria-pressed'),'true');
 };
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({colorScheme:width===320?'dark':'light',reducedMotion:width===390?'no-preference':'reduce'});
  for(const tab of ['Home','Richter','Erstellen','Ergebnisse','Profil']){
   const target=nav.getByRole('button',{name:tab,exact:true});
   if(width===1280)await target.press('Enter');
   else await target.tap();
   await checkNamePill(tab);
   assert.deepEqual(await nav.locator('.module-nav-name').allTextContents(),['Home','Richter','Erstellen','Ergebnisse','Profil']);
   assert(await nav.locator('.module-nav-name').evaluateAll(names=>names.every(el=>el.offsetWidth>0 && el.offsetHeight>0)));
   await checkBrand();
   if(tab==='Profil'||tab==='Home'){
    assert.equal(await sport.count(),0);
    if(tab==='Profil')await page.getByRole('heading',{name:'Hundeführer & Hunde'}).waitFor();
    else await feed.waitFor();
    continue;
   }
   const historyLength=await page.evaluate(()=>history.length);
   for(const name of ['IBGH','THS']){
    await choose(name);
    await checkNamePill(tab);
    await checkBrand();
    assert.equal(await page.evaluate(()=>history.length),historyLength);
    assert.equal(await page.getByRole('dialog').count(),0);
    const title=tab==='Richter'?'Unterordnung '+(name==='THS'?'VDH-VK1':'FCI-IBGH1')
     :tab==='Erstellen'?'Ergebnis erfassen':'Ergebnisse';
    await page.getByRole('heading',{name:title,exact:true}).waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    if(width===390)await page.screenshot({path:path.join(screenshotDir,`${tab}-${name}.png`)});
   }
  }
  for(const label of [/Benachrichtigungen öffnen/,/Cloud-Sicherung öffnen/,'Einstellungen']){
   await page.getByRole('button',{name:label,exact:true}).click();
   await checkBrand(true);
   await page.locator('.header-back-button').click();
   await page.getByRole('heading',{name:'Hundeführer & Hunde'}).waitFor();
   await checkBrand();
  }
 }
 console.log('SHARED_NAVIGATION_SPORT_SWITCH_AND_HEADERS_OK');
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
 await action('Home').click();
 await feed.waitFor();
 await action('Erstellen').click();
 await page.getByRole('heading',{name:'Ergebnis erfassen'}).waitFor();
 await page.waitForTimeout(300);
 const stepBar=await page.locator('.result-entry-navigation').boundingBox();
 const moduleBar=await page.locator('.module-nav').boundingBox();
 assert(stepBar.y+stepBar.height<moduleBar.y,'Step buttons must clear the floating navigation');
 const editorSize=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,form:document.querySelector('.result-entry-step').getBoundingClientRect().width}));
 assert(editorSize.scroll<=editorSize.width,`horizontal overflow: ${JSON.stringify(editorSize)}`);
 assert(editorSize.form<=editorSize.width && editorSize.form>editorSize.width*0.7,`invalid form width: ${JSON.stringify(editorSize)}`);
 await page.screenshot({path:path.join(screenshotDir,'editor-mobile.png')});
 const swipe=async(selector,start,end)=>page.locator(selector).evaluate((el,{start,end})=>{
  const send=(type,x,y,ending=false)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:y});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:ending?[]:[t],changedTouches:[t]}));};
  send('touchstart',start,350);send('touchmove',(start+end)/2,350);send('touchmove',end,350);send('touchend',end,350,true);
 },{start,end});
 await swipe('.result-entry-step',300,110);
 await page.getByRole('heading',{name:/Schritt 2:/}).waitFor();
 const stepTrack=page.locator('.result-entry-progress ol');
 await page.waitForFunction(()=>!document.querySelector('.result-entry-progress')
  .getAnimations({subtree:true}).some(animation=>animation.playState==='running'));
 assert(await stepTrack.evaluate(track=>{
  const active=track.querySelector('[aria-current="step"]');
  const label=active.querySelector('.result-entry-step-label');
  const lens=getComputedStyle(track,'::before');
  return label.clientWidth>0 && label.scrollWidth<=label.clientWidth &&
   Math.abs(parseFloat(lens.width)-active.offsetWidth)<1 &&
   Math.abs(parseFloat(lens.left)-active.parentElement.offsetLeft)<1;
 }),'Mobile step must show the full active label inside the selection pill');
 await swipe('.result-entry-step',5,180);
 await page.getByRole('heading',{name:/Schritt 1:/}).waitFor();
 await swipe('.result-entry-step',300,110);
 await page.getByRole('heading',{name:/Schritt 2:/}).waitFor();
 await swipe('.result-entry-step',100,300);
 await page.getByRole('heading',{name:/Schritt 1:/}).waitFor();
 await swipe('.result-entry-step',6,170);
 await feed.waitFor();
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 const pull=async distance=>page.locator('.app-swipe-surface').evaluate((el,distance)=>{
  for (const [type,y] of [['touchstart',120],['touchmove',120+distance],['touchend',120+distance]]){
   const t=new Touch({identifier:4,target:el,clientX:150,clientY:y});
   el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}));
  }
 },distance);
 await pull(30);
 assert.equal(await page.locator('.gesture-indicator').count(),0);
 await pull(130);
 await page.getByText('Daten aktualisiert',{exact:true}).waitFor();
 console.log('EDGE_BACK_AND_PULL_REFRESH_OK');
 await swipe('.app-swipe-surface',300,100);
 await page.getByRole('heading',{name:/Unterordnung VDH-VK1/}).waitFor();
 await checkNamePill('Richter');
 console.log('MOBILE_LAYOUT_AND_SWIPE_OK',JSON.stringify(editorSize));
 const reset=hold('Bewertung zurücksetzen');
 const fault=page.locator('.judge-fault-input input:visible').first();
 await fault.fill('1');
 await choose('IBGH');
 await page.getByRole('heading',{name:'Unterordnung FCI-IBGH1'}).waitFor();
 assert.equal(await fault.inputValue(),'');
 await choose('THS');
 assert.equal(Number((await fault.inputValue()).replace(',','.')),1,'Switching sports must preserve the open rating');
 await action('Home').click();
 await action('Richter').click();
 assert.equal(Number((await fault.inputValue()).replace(',','.')),1,'Switching tabs must preserve the open rating');
 await reset.click();
 await closeConfirmation('Bewertung zurücksetzen');
 await reset.press('Enter');
 await closeConfirmation('Bewertung zurücksetzen');
 await reset.focus();
 await page.keyboard.down('Space');
 await page.waitForTimeout(300);
 const progress=await reset.evaluate(el=>Number(el.style.getPropertyValue('--hold-progress')));
 assert(progress>0 && progress<1,'Hold must show progress');
 await page.keyboard.press('Escape');
 await page.keyboard.up('Space');
 assert.equal(await reset.evaluate(el=>el.style.getPropertyValue('--hold-progress')),'');
 await reset.hover();
 await page.mouse.down();
 await page.mouse.move(1,1);
 await page.waitForTimeout(1300);
 await page.mouse.up();
 assert.equal(Number((await fault.inputValue()).replace(',','.')),1,'Cancelled holds must preserve the rating');
 assert.equal(await page.getByRole('dialog',{name:'Bewertung zurücksetzen',exact:true}).count(),0);
 await reset.press('Enter',{delay:1400});
 assert.equal(await fault.inputValue(),'');
 await action('Rückgängig').click();
 assert.equal(Number((await fault.inputValue()).replace(',','.')),1);
 await reset.press('Enter');
 const confirmation=page.getByRole('dialog',{name:'Bewertung zurücksetzen',exact:true});
 await confirmation.getByRole('button',{name:'Abbrechen',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Abbrechen');
 await confirmation.getByRole('button',{name:'Bewertung zurücksetzen',exact:true}).click();
 assert.equal(await fault.inputValue(),'');
 await action('Rückgängig').click();
 console.log('HOLD_DIALOG_AND_JUDGE_SESSION_OK');
 await page.getByRole('button',{name:'Ergebnisse',exact:true}).click();
 const stamp='2026-05-10T10:00:00Z';
 const result={id:'local-result',date:'2026-05-10',competitionType:'Vereinsprüfung',event:'=1+1',handlerId:'h',dogId:'d',dog:'Local Dog',handler:'Local Handler',className:'FCI-VK3',obedience:55,hurdles:{time:12.03,faults:0},slalom:{time:14.01,faults:4},obstacle:{time:9.44,faults:2},notes:'',createdAt:stamp,updatedAt:stamp};
 const backup={app:'#Dogsports',version:3,results:[result],handlers:[{id:'h',name:'Local Handler',birthDate:'1990-01-01',gender:'male',club:'Local',membershipNumber:'',createdAt:stamp,updatedAt:stamp}],dogs:[{id:'d',callName:'Local Dog',kennelName:'',breed:'Mixed',birthDate:'2021-01-01',gender:'male',performanceRecordId:'',chipNumber:'',studbookNumber:'',createdAt:stamp,updatedAt:stamp}]};
 page.on('dialog',async dialog=>{
  errors.push('Unexpected native dialog: '+dialog.message());
  await dialog.dismiss();
 });
 const uploadBackup=(data)=>page.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const imported=page.getByRole('dialog',{name:'Import abgeschlossen',exact:true});
 const conflict=page.getByRole('dialog',{name:'Vorhandene Datensätze',exact:true});
 const finishImport=async expected=>{
  await imported.getByText(expected).waitFor();
  await imported.getByRole('button',{name:'Fertig'}).click();
  await imported.waitFor({state:'detached'});
 };
 await uploadBackup(backup);
 await finishImport(/3 neu/);
 await page.getByText('1 Datensätze',{exact:true}).waitFor();
 await uploadBackup(backup);
 await conflict.getByText(/3 Datensätze/).waitFor();
 assert(await conflict.evaluate(el=>el.matches(':modal') && el.contains(document.activeElement)),
  'The conflict dialog must have modal keyboard focus');
 await page.keyboard.press('Escape');
 await page.locator('dialog[aria-labelledby=import-title]').waitFor({state:'detached'});
 await uploadBackup(backup);
 await conflict.getByRole('button',{name:'Vorhandene überspringen'}).click();
 await finishImport(/3 übersprungen/);
 await uploadBackup(backup);
 await conflict.getByRole('button',{name:'Vorhandene ersetzen'}).click();
 await finishImport(/3 ersetzt/);
 await uploadBackup({app:'unknown'});
 await page.getByRole('dialog',{name:'Import fehlgeschlagen'}).getByRole('button',{name:'Schließen',exact:true}).click();
 console.log('BACKUP_IMPORT_DIALOGS_OK');
 const resultCard=page.locator('button[data-swipe-card]').first();
 await resultCard.scrollIntoViewIfNeeded();
 const box=await resultCard.boundingBox();
 assert(box && box.width>150);
 const cdp=await context.newCDPSession(page);
 const touchY=Math.round(box.y+box.height/2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:300,y:touchY}]});
 for(const x of [260,220,180,140,100]){
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:touchY}]});
  await page.waitForTimeout(20);
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.getByRole('heading',{name:'Statistik',exact:true}).waitFor();
 await action('Erstellen').click();
 await page.getByRole('heading',{name:'Ergebnis erfassen'}).waitFor();
 for(const step of [2,3]){
  await swipe('.result-entry-step',300,110);
  await page.getByRole('heading',{name:new RegExp(`Schritt ${step}:`)}).waitFor();
 }
 await swipe('.result-entry-step',300,110);
 await resultCard.waitFor();
 await action('Statistik').click();
 await page.getByText('Statistiken vergleichen ausschließlich',{exact:false}).waitFor();
 await page.waitForTimeout(250);
 await page.screenshot({path:path.join(screenshotDir,'swipe-statistics.png')});
 const headingBox=await page.getByRole('heading',{name:'Statistik',exact:true}).boundingBox();
 assert(headingBox);
 const reverseY=Math.round(headingBox.y+headingBox.height/2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:80,y:reverseY}]});
 for(const x of [120,160,200,240,280]){
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:reverseY}]});
  await page.waitForTimeout(20);
 }
 const scale=await page.locator('.app-swipe-surface').evaluate(el=>{
  const matrix=new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return {x:matrix.a,y:matrix.d};
 });
 assert.equal(scale.x,1);
 assert.equal(scale.y,1);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await resultCard.waitFor();
 await checkNamePill('Ergebnisse');
 await page.getByRole('button',{name:'Ergebnisse',exact:true}).click();
 await resultCard.waitFor();
 console.log('REVERSE_SWIPE_PRESERVES_SCALE',JSON.stringify(scale));
 await page.waitForTimeout(300);
 await resultCard.tap();
 await page.getByRole('heading',{name:'Ergebnis bearbeiten'}).waitFor();
 await page.getByRole('button',{name:'Ergebnisse',exact:true}).click();
 console.log('RESULT_CARD_SWIPE_AND_TAP_OK');
 const downloadPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:/CSV/}).click();
 const download=await downloadPromise;
 const csv=await readFile(await download.path(),'utf8');
 assert(csv.includes('"\'=1+1"'));
 await page.getByRole('button',{name:'Statistik',exact:true}).click();
 await page.waitForTimeout(250);
 await page.getByRole('button',{name:'Richter',exact:true}).click();
 await page.getByRole('heading',{name:/^Unterordnung (VDH|FCI)-/}).waitFor();
 await choose('IBGH');
 await page.getByRole('heading',{name:'Unterordnung FCI-IBGH1',exact:true}).waitFor();
 await swipe('.app-swipe-surface',300,110);
 await page.getByRole('heading',{name:'Ergebnis erfassen',exact:true}).waitFor();
 await swipe('.app-swipe-surface',300,110);
 await page.getByRole('heading',{name:'Ergebnisse',exact:true}).waitFor();
 await swipe('.app-swipe-surface',300,110);
 await page.getByRole('heading',{name:'Statistik',exact:true}).waitFor();
 console.log('THS_IBGH_NEW_ENTRY_SWIPE_ORDER_OK');
 await page.getByRole('button',{name:'Richter',exact:true}).click();
 await page.getByRole('heading',{name:/^Unterordnung (VDH|FCI)-/}).waitFor();
 await page.getByRole('button',{name:'Profil',exact:true}).click();
 await page.getByRole('heading',{name:'Local Handler',exact:true}).waitFor();
 console.log('IMPORT_CSV_STATS_THS_IBGH_PROFILES_OK');

 await page.getByRole('button',{name:'Verein suchen oder beitreten',exact:true}).click();
 await page.getByRole('heading',{name:'Vereine entdecken',exact:true}).waitFor();
 await checkBrand();
 await page.getByText('Neuen Verein anlegen',{exact:true}).click();
 await page.getByLabel('Vereinsname',{exact:true}).last().fill('Mobile Testverein');
 await page.getByLabel('Ort',{exact:true}).fill('Teststadt');
 await page.getByRole('button',{name:'Verein anlegen und beitreten',exact:true}).click();
 await page.getByRole('heading',{name:'Mobile Testverein',exact:true}).waitFor();
 await page.getByText('Ergebnis im Verein teilen',{exact:true}).click();
 await page.getByLabel('Verein',{exact:true}).selectOption(communityClub.id);
 await page.getByLabel('Vollständiges Ergebnis',{exact:true}).selectOption('local-result');
 await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'Im Vereinsfeed veröffentlichen',exact:true}).click();
 await hold('Beitrag zurückziehen').waitFor();
 assert(!JSON.stringify(testPosts).includes('birthDate'));
 assert.equal(testPosts[0].total,278.52);
 await page.waitForTimeout(250);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 await page.screenshot({path:path.join(screenshotDir,'community-mobile.png'),fullPage:true});
 const withdraw=hold('Beitrag zurückziehen');
 await withdraw.tap();
 await closeConfirmation('Beitrag zurückziehen');
 await withdraw.click({delay:300});
 await closeConfirmation('Beitrag zurückziehen');
 assert.equal(testPosts.length,1);
 await withdraw.click({delay:1400});
 await action('Rückgängig').click();
 assert.equal(testPosts.length,1);
 await withdraw.click({delay:1400});
 await page.getByText('Beitrag zurückgezogen.',{exact:true}).waitFor();
 assert.equal(testPosts.length,0);
 const leave=hold('Verein verlassen');
 await leave.click();
 await closeConfirmation('Verein verlassen');
 assert.equal(testMembers.length,1);
 await leave.press('Space',{delay:1400});
 await action('Rückgängig').click();
 assert.equal(testMembers.length,1);
 await leave.press('Space',{delay:1400});
 await page.getByRole('button',{name:'Verein beitreten',exact:true}).waitFor();
 assert.equal(testMembers.length,0);
 await page.getByRole('button',{name:'Verein beitreten',exact:true}).click();
 await hold('Verein verlassen').waitFor();
 console.log('COMMUNITY_CREATE_SHARE_WITHDRAW_LEAVE_JOIN_MOBILE_OK');

 await page.getByRole('button',{name:'#Dogsports – Zur Startseite',exact:true}).click();
 await action('Ergebnisse').click();
 await choose('THS');
 await page.getByRole('button',{name:'Im Verein teilen',exact:true}).first().click();
 const shareDialog=page.getByRole('dialog',{name:'Im Verein teilen',exact:true});
 await shareDialog.getByRole('button',{name:'Im Vereinsfeed veröffentlichen',exact:true}).click();
 await shareDialog.getByText('Dein Ergebnis wurde im Vereinsfeed veröffentlicht.',{exact:true}).waitFor();
 await shareDialog.getByRole('button',{name:'Fertig',exact:true}).click();
 await page.getByRole('button',{name:'Benachrichtigungen öffnen, 2 ungelesen',exact:true}).click();
 const notifications=page.getByRole('region',{name:'Benachrichtigungen',exact:true});
 await notifications.getByText('Ein neues Mitglied ist dem Verein beigetreten.',{exact:true}).waitFor();
 await notifications.getByText('Ein neues Ergebnis wurde im Verein geteilt.',{exact:true}).waitFor();
 await page.screenshot({path:path.join(screenshotDir,'notifications-mobile.png')});
 await notifications.getByRole('button',{name:'Ungelesen (2)',exact:true}).click();
 await notifications.getByRole('button',{name:'Alle als gelesen markieren',exact:true}).click();
 await notifications.getByText('Keine ungelesenen Meldungen.').waitFor();
 await notifications.getByRole('button',{name:'Alle',exact:true}).click();
 await page.getByRole('button',{name:'Benachrichtigungen öffnen, 0 ungelesen',exact:true}).waitFor();
 await checkBrand(true);
 await notifications.getByRole('button',{name:'Zum Vereinsfeed',exact:true}).first().click();
 await feed.waitFor();
 await checkBrand();
 await hold('Beitrag zurückziehen').waitFor();
 await page.getByText('278,52 Punkte',{exact:true}).waitFor();
 await page.screenshot({path:path.join(screenshotDir,'home-feed.png')});
 await action('Ergebnisse').click();
 await resultCard.tap();
 await page.getByRole('button',{name:/Leistungsdaten/}).click();
 await page.getByRole('button',{name:'Speichern & im Verein teilen',exact:true}).click();
 await shareDialog.waitFor();
 await shareDialog.getByText(/Für aktuelle und künftige Mitglieder von/).waitFor();
 await page.screenshot({path:path.join(screenshotDir,'share-mobile.png')});
 failNextShare=true;
 await shareDialog.getByRole('button',{name:'Im Vereinsfeed veröffentlichen',exact:true}).click();
 await shareDialog.getByRole('alert').waitFor();
 await shareDialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
 await page.getByRole('heading',{name:'Ergebnisse',exact:true}).waitFor();
 await page.getByText('1 Datensätze',{exact:true}).waitFor();
 await page.reload();
 await page.getByRole('button',{name:'Benachrichtigungen öffnen, 0 ungelesen',exact:true}).waitFor();
 console.log('QUICK_SHARE_SAVE_AND_SHARE_NOTIFICATION_READ_OK');

 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
 await page.getByText('#A000001',{exact:true}).waitFor();
 await page.getByRole('checkbox',{name:'IBGH anzeigen',exact:true}).uncheck();
 await page.getByRole('button',{name:'#Dogsports – Zur Startseite',exact:true}).click();
 await action('Richter').click();
 await choose('THS');
 assert.equal(await action('IBGH').count(),0);
 await page.reload();
 await action('Richter').click();
 await choose('THS');
 assert.equal(await action('IBGH').count(),0);
 await page.getByRole('button',{name:'Einstellungen',exact:true}).click();
 await page.getByRole('button',{name:'Alle Sportarten anzeigen',exact:true}).click();
 await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__invite=data;}}));
 await page.getByRole('button',{name:'Freunde zur App einladen',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.__invite.url),'https://hashtag-dogsports.vercel.app');
 await page.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedInvite=text;}}});});
 await page.getByRole('button',{name:'Freunde zur App einladen',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.__copiedInvite),'https://hashtag-dogsports.vercel.app');
 await page.screenshot({path:path.join(screenshotDir,'settings-personalization.png'),fullPage:true});
 await page.getByRole('button',{name:'#Dogsports – Zur Startseite',exact:true}).click();
 await action('Richter').click();
 await action('IBGH').waitFor();
 await page.getByRole('button',{name:'Profil',exact:true}).click();
 await page.getByRole('tab',{name:/^Hundeführer/}).press('ArrowRight');
 await page.getByText(/Hund-ID: \+A000001/).waitFor();
 console.log('MODULE_PREFERENCES_INVITE_NATIVE_AND_FALLBACK_IDENTIFIERS_OK');

 // Only delete the synthetic fixtures, after all other checks are complete.
 const removeDog=action('Local Dog löschen');
 await removeDog.press('Enter',{delay:1400});
 await page.getByText(/Der Hund wird bereits in Ergebnissen verwendet/).waitFor();
 await action('#Dogsports – Zur Startseite').click();
 await action('Ergebnisse').click();
 await resultCard.tap();
 const removeResult=hold('Datensatz löschen');
 await page.getByText('Weitere Aktionen',{exact:true}).click();
 await removeResult.tap();
 await closeConfirmation('Datensatz löschen');
 // On step two the delete button overlaps the next view's toast close button.
 await action('2 Prüfungsdaten').click();
 await page.getByRole('heading',{name:/Schritt 2:/}).waitFor();
 await page.waitForTimeout(300);
 await removeResult.scrollIntoViewIfNeeded();
 const rect=await removeResult.boundingBox();
 const touchPoints=[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}];
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
 await page.waitForTimeout(350);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await page.waitForTimeout(1300);
 assert(await removeResult.isVisible(),'Cancelling touch must keep the record');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
 await page.getByText('0 Datensätze',{exact:true}).waitFor({timeout:4000});
 await action('Rückgängig').waitFor();
 await page.waitForTimeout(500); // Lift after the toast has settled under the finger.
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await action('Rückgängig').tap();
 await resultCard.waitFor();
 await resultCard.tap();
 await page.getByText('Weitere Aktionen',{exact:true}).click();
 await removeResult.press('Enter',{delay:1400});
 await page.getByText('0 Datensätze',{exact:true}).waitFor();
 await action('Meldung schließen').click();
 await action('Profil').click();
 await page.setViewportSize({width:320,height:844});
 const removeHandler=action('Local Handler löschen');
 await removeHandler.tap();
 await closeConfirmation('Local Handler löschen');
 await removeHandler.press('Enter',{delay:1400});
 await page.getByRole('tab',{name:'Hundeführer (0)',exact:true}).waitFor();
 // The entrance animation briefly scales the entire toast below its final hit area.
 await page.locator('.feedback-card.with-undo').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
 const undoTarget=await action('Rückgängig').boundingBox();
 assert(undoTarget.width>=200 && undoTarget.height>=44 && undoTarget.x>=0 && undoTarget.x+undoTarget.width<=320,
   'Undo must have its own full row on narrow screens');
 await action('Rückgängig').click();
 await removeHandler.waitFor();
 await page.getByRole('tab',{name:'Hunde (1)',exact:true}).click();
 await removeDog.tap();
 await closeConfirmation('Local Dog löschen');
 await removeDog.click({delay:1400});
 await page.getByRole('tab',{name:'Hunde (0)',exact:true}).waitFor();
 await action('Rückgängig').click();
 await removeDog.waitFor();
 console.log('HOLD_RESULT_TOUCH_AND_PROFILE_PROTECTION_OK');

 // Test the three sharing paths against one mixed feed with the original THS post.
 const emptyRun={time:null,faults:null};
 const ibgh=(level,points,id)=>({
  ...result,id,className:'FCI-IBGH'+level,event:'Prüfung '+id,ibghPoints:points,
  obedience:null,hurdles:emptyRun,slalom:emptyRun,obstacle:emptyRun,notes:'Private Notiz',
 });
 await action('Ergebnisse').click();
 await choose('IBGH');
 await uploadBackup({app:'#Dogsports',version:3,results:[
  ibgh(1,0,'eins'),ibgh(2,100,'zwei'),ibgh(3,94.5,'drei'),ibgh(1,null,'entwurf'),
  {...result,id:'other-ths'},
 ]});
 await finishImport(/5 neu/);
 await page.getByText('4 Datensätze',{exact:true}).waitFor();
 assert.equal(await action('Im Verein teilen').count(),3,'Draft must have no sharing action');
 const ibghCard=id=>page.locator('button[data-swipe-card]').filter({hasText:'Prüfung '+id});
 const confirmShare=async (label,points)=>{
  await shareDialog.getByText(label,{exact:false}).waitFor();
  await shareDialog.getByText(points,{exact:true}).waitFor();
  await shareDialog.getByRole('button',{name:'Im Vereinsfeed veröffentlichen'}).click();
  await shareDialog.getByRole('button',{name:'Fertig'}).click();
 };
 await ibghCard('drei').click();
 await action('3 Leistungsdaten').click();
 await action('Speichern & im Verein teilen').click();
 await shareDialog.waitFor();
 assert.equal(testPosts.length,1,'Save must wait for consent before publishing');
 await confirmShare('FCI-IBGH3','94,5 Punkte');
 await action('Ergebnisse').click();
 await ibghCard('zwei').locator('..').getByRole('button',{name:'Im Verein teilen'}).click();
 await confirmShare('FCI-IBGH2','100 Punkte');
 await page.setViewportSize({width:1280,height:900});
 const ibghRow=id=>page.getByRole('row').filter({has:action('Bearbeiten: Prüfung '+id)});
 await ibghRow('eins').getByRole('button',{name:'Im Verein teilen'}).click();
 await shareDialog.getByText('0 Punkte',{exact:true}).waitFor();
 await shareDialog.getByRole('button',{name:'Abbrechen'}).click();
 assert.equal(await ibghRow('entwurf').getByRole('button',{name:'Im Verein teilen'}).count(),0);
 assert.equal(testPosts.length,3);
 await page.setViewportSize({width:390,height:844});
 await action('Home').click();
 await page.getByText('Ergebnis im Verein teilen',{exact:true}).click();
 await page.getByLabel('Verein',{exact:true}).selectOption(communityClub.id);
 const selection=page.getByLabel('Vollständiges Ergebnis',{exact:true});
 const choices=await selection.locator('option').allTextContents();
 for(const name of ['VDH-VK3','FCI-IBGH1','FCI-IBGH2','FCI-IBGH3'])
  assert(choices.some(choice=>choice.includes(name)));
 assert(!choices.some(choice=>choice.includes('entwurf')));
 await selection.selectOption('eins');
 assert(await action('Im Vereinsfeed veröffentlichen').isDisabled());
 await page.getByRole('checkbox').check();
 await action('Im Vereinsfeed veröffentlichen').click();
 await page.locator('.feed-post').getByText('0 Punkte',{exact:true}).waitFor();
 assert.deepEqual(testPosts.map(p=>[p.discipline,p.total]),[
  ['FCI-IBGH1',0],['FCI-IBGH2',100],['FCI-IBGH3',94.5],['FCI-VK3',278.52],
 ]);
 assert(!JSON.stringify(testPosts).includes('Private Notiz'));
 assert(!testPosts.some(p=>'ibghPoints' in p || 'handlerBirthDate' in p || 'notes' in p));
 await page.reload();
 await page.locator('.feed-post').getByText('94,5 Punkte',{exact:true}).waitFor();
 assert.equal(await page.locator('.feed-post').count(),4);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 await page.screenshot({path:path.join(screenshotDir,'mixed-feed.png'),fullPage:true});
 console.log('IBGH_ALL_SHARING_PATHS_AND_MIXED_FEED_OK');

 // The filtered cursor must survive a new head item and equal timestamps.
 const fixturePosts=Array.from({length:48},(_,index)=>({
  ...testPosts[0], id:'fixture-'+String(index).padStart(3,'0'),
  discipline:index%2===0?'FCI-VK3':'FCI-IBGH3', event_name:'Stichprobe '+index,
  created_at:new Date(Date.UTC(2026,0,1)+Math.floor(index/6)*60000).toISOString(),
 }));
 testPosts=fixturePosts;
 await action('Aktualisieren').click();
 await page.locator('.feed-post').getByText(/Stichprobe/).first().waitFor();
 const feedFilter=page.getByRole('group',{name:'Vereinsfeed nach Sportart filtern'});
 await feedFilter.getByRole('button',{name:'THS',exact:true}).click();
 await page.locator('.feed-post').getByText(/VDH-VK3/).first().waitFor();
 await page.waitForFunction(()=>document.querySelectorAll('.feed-post').length===20);
 assert.equal(await page.locator('.feed-post').getByText(/FCI-IBGH/).count(),0);
 testPosts=[{...fixturePosts[0],id:'fixture-new',event_name:'Neuer Beitrag',created_at:'2026-03-01T10:00:00Z'},...fixturePosts];
 await action('Weitere Beiträge laden').click();
 await page.waitForFunction(()=>document.querySelectorAll('.feed-post').length===24);
 const thsCards=await page.locator('.feed-post .glass-inset').getByText(/Stichprobe/).allTextContents();
 assert.equal(new Set(thsCards).size,24);
 await feedFilter.getByRole('button',{name:'IBGH',exact:true}).click();
 await page.locator('.feed-post').getByText(/FCI-IBGH3/).first().waitFor();
 assert.equal(await page.locator('.feed-post').getByText(/VDH-VK3/).count(),0);
 await action('Weitere Beiträge laden').click();
 await page.waitForFunction(()=>document.querySelectorAll('.feed-post').length===24);
 await page.screenshot({path:path.join(screenshotDir,'feed-ibgh.png')});
 console.log('FILTERED_FEED_CURSOR_OK');

 violations.push(...await page.evaluate(()=>window.__cspViolations));
 console.log('CSP',JSON.stringify(violations));
 console.log('ERRORS',JSON.stringify(errors));
 assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
}catch(error){
 if(page){
  await page.screenshot({path:path.join(screenshotDir,'security-failure.png'),fullPage:true}).catch(()=>{});
  console.error('FAILURE_STATE',await page.evaluate(()=>({text:document.body.innerText.slice(0,2500),surfaceClass:document.querySelector('.app-swipe-surface')?.className,scrollY:window.scrollY})).catch(()=>null));
 }
 throw error;
}finally{await browser.close();server.close();await rm(root,{recursive:true,force:true});}
