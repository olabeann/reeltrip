// Exercise permission results and signup guards with the actual app event handlers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
function setup(lang){
 const values=new Map(),sessions=new Map(),handlers={};let fail=false,calls=0;
 const pushContent={innerHTML:''};
 const app={innerHTML:''},error={textContent:''},toast={textContent:'',classList:{add(){},remove(){}}};
 const dialog={open:false,dataset:{},innerHTML:'',setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false}};
 class HTMLFormElement{constructor(id,fields){this.id=id;this.fields=fields;this.elements={code:{setAttribute(){},focus(){}}};}}
 const ctx={URL,URLSearchParams,Event:class{},HTMLFormElement,FormData:class{constructor(f){return Object.entries(f.fields)}},location:{hash:'#signup-email',search:'?lang='+lang},setTimeout:()=>0,clearTimeout(){},sessionStorage:{getItem:k=>sessions.get(k),setItem:(k,v)=>sessions.set(k,v),removeItem:k=>sessions.delete(k)},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>{if(fail)throw Error('storage unavailable');values.set(k,v)},removeItem:k=>values.delete(k)},document:{documentElement:{lang},body:{dataset:{},classList:{add(){}}},querySelector:s=>s==='#app'?app:s==='#dialog'?dialog:s==='#toast'?toast:s==='#push-settings-content'?pushContent:['#signup-consent-error','#signup-code-error','#request-error','#notification-settings-error','#push-feedback'].includes(s)?error:null,querySelectorAll:()=>[],addEventListener:(n,fn)=>handlers[n]=fn},window:{addEventListener(){},dispatchEvent(){},scrollTo(){},isSecureContext:true,Notification:{permission:'default',async requestPermission(){calls++;return this.permission='granted';}}}};
 vm.createContext(ctx);
 const root=path.resolve(__dirname,'../../src'),html=fs.readFileSync(path.join(root,lang==='en'?'app/english.html':'app/index.html'),'utf8');
 for(const m of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){
  const file=path.resolve(root,'app',m[1]);let code=fs.readFileSync(file,'utf8');
  if(/app(?:\.en)?\.js$/.test(file))code=code.replace(/\}\)\(\);\s*$/, 'globalThis.test={enablePush,promptTripPush,pushPreferences,pushPermission,notificationSettings,state};})();');
  vm.runInContext(code,ctx,{filename:file});
 }
 return {ctx,values,sessions,dialog,error,toast,app,pushContent,calls:()=>calls,fail:v=>fail=v,submit:(id,fields)=>handlers.submit({target:new HTMLFormElement(id,fields),preventDefault(){}}),click:action=>handlers.click({target:{closest:s=>s==='[data-action]'?{dataset:{action}}:null},preventDefault(){}})};
}
(async()=>{for(const lang of ['ko','en']){
 const a=setup(lang),{ctx,values,dialog,sessions}=a,t=ctx.test;
 const legalUrls=lang==='en'?[
  'https://radical-basket-e85.notion.site/Terms-of-Service-42f1f6888e5780f48d14f3632ab6e99b?pvs=73',
  'https://radical-basket-e85.notion.site/Privacy-Policy-42f1f6888e578030bf24f426fc688163?source=copy_link'
 ]:[
  'https://radical-basket-e85.notion.site/42b1f6888e5780cb927af42d59903278',
  'https://radical-basket-e85.notion.site/42b1f6888e5780908964d764b09ef72b'
 ];
 for(const url of legalUrls)assert(a.app.innerHTML.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`),`${lang}: email signup legal link`);

 // Direct code submission cannot bypass mandatory consent.
 a.submit('signup-code-form',{code:'482916'});assert(!sessions.has('reeltrip-signup-preview-member'));
 for(const consent of [{},{terms:'on'},{privacy:'on'}]){a.submit('signup-email-form',{email:'test@example.com',...consent});assert(!a.app.innerHTML.includes('id="signup-code-form"'));}
 a.submit('signup-email-form',{email:'test@example.com',terms:'on',privacy:'on'});
 a.fail(true);a.submit('signup-code-form',{code:'482916'});assert(!sessions.has('reeltrip-signup-preview-member'));a.fail(false);
 a.submit('signup-code-form',{code:'482916'});assert(sessions.has('reeltrip-signup-preview-member'));
 const consent=JSON.parse(values.get('reeltrip-signup-consent-v1'));assert(consent.terms&&consent.privacy&&consent.at&&consent.version&&consent.language===lang);
 assert(!JSON.parse(values.get('reeltrip-notification-preferences-v1')).marketingEmail);assert.equal(a.calls(),0,'Signup never asks OS permission');
 // Invalid requests never prompt. Successful first request prompts without requesting permission itself.
 ctx.location.hash='#request?mode=free';a.submit('request-form',{});assert(!dialog.open);
 const date=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
 a.submit('request-form',{region:'Seoul',date,time:'12:00',party:'2',dayCount:'1',guideAck:'on',ack:'on'});
 assert(dialog.open&&dialog.innerHTML.includes('data-action="push-later"'));assert(dialog.innerHTML.includes(lang==='ko'?'채팅·예약 알림을 받을까요?':'Get chat and booking notifications?'));assert(dialog.innerHTML.indexOf('data-action="push-later"')<dialog.innerHTML.indexOf('data-action="push-enable"'));assert.equal(a.calls(),0);const requestId=t.state.request.id;
 a.click('push-later');assert(!dialog.open);assert.equal(t.state.request.id,requestId);t.promptTripPush();assert(!dialog.open,'No repeat prompt after later');
 await t.enablePush();assert.equal(a.calls(),1);assert(t.pushPreferences().enabled);assert.equal(t.state.request.id,requestId);
 t.notificationSettings();const settingsBefore=dialog.innerHTML;a.click('push-disable');assert.equal(dialog.innerHTML,settingsBefore,'Push change must not recreate the email form or reset unsaved checkboxes');assert(a.pushContent.innerHTML.includes('aria-checked="false"'));assert(!t.pushPreferences().enabled);assert.equal(ctx.window.Notification.permission,'granted');assert.equal(t.pushPreferences().history.length,3);
 await t.enablePush();assert(a.pushContent.innerHTML.includes('aria-checked="true"'));assert(t.pushPreferences().enabled);assert.equal(a.calls(),1,'Re-enable with granted permission must not request permission again');a.click('push-disable');assert(!t.pushPreferences().enabled);
 ctx.window.Notification.permission='denied';await t.enablePush();assert.equal(a.calls(),1);assert(!t.pushPreferences().enabled);assert(a.error.textContent.includes(ctx.window.ReelSignupCopy.pushDenied[lang==='en'?1:0]));
 ctx.window.isSecureContext=false;await t.enablePush();assert.equal(a.calls(),1);assert.equal(t.pushPermission(),'unsupported');ctx.window.isSecureContext=true;
 ctx.window.Notification.permission='default';ctx.window.Notification.requestPermission=async()=> 'default';await t.enablePush();assert(!t.pushPreferences().enabled);
 ctx.window.Notification.requestPermission=async()=>{throw Error('Permission error')};await t.enablePush();assert(!t.pushPreferences().enabled);
 ctx.window.Notification.permission='granted';const before=values.get('reeltrip-push-preferences-v1');a.fail(true);await t.enablePush();assert.equal(values.get('reeltrip-push-preferences-v1'),before);a.fail(false);
 // Persisted permission never overrides the browser's actual permission.
 values.set('reeltrip-push-preferences-v1',JSON.stringify({enabled:true,permission:'granted'}));ctx.window.Notification.permission='denied';assert.equal(t.pushPermission(),'denied');
 const marketingBefore=values.get('reeltrip-notification-preferences-v1');a.fail(true);a.click('marketing-toggle');assert.equal(values.get('reeltrip-notification-preferences-v1'),marketingBefore);a.fail(false);a.click('marketing-toggle');assert(JSON.parse(values.get('reeltrip-notification-preferences-v1')).marketingEmail);
 const b=setup(lang);b.click('signup-provider');assert(b.dialog.open);for(const url of legalUrls)assert(b.dialog.innerHTML.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`),`${lang}: social signup legal link`);b.click('close');assert(!b.sessions.has('reeltrip-signup-preview-member'));assert(!b.values.has('reeltrip-signup-consent-v1'));
 b.click('signup-provider');b.submit('signup-social-consent-form',{terms:'on',privacy:'on',marketingEmail:'on'});assert(b.sessions.has('reeltrip-signup-preview-member'));assert(JSON.parse(b.values.get('reeltrip-notification-preferences-v1')).marketingEmail);
}
console.log('PASS: KO/EN mandatory signup consent, social cancellation, optional marketing, storage failures, request-first prompt, allow/deny/dismiss/unsupported permissions, no repeated prompt and push opt-out.');})().catch(e=>{console.error(e);process.exitCode=1});
