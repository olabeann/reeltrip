// Exercise permission results and signup guards with the actual app event handlers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
function setup(lang,search="",admin=false){
 const values=new Map(),sessions=new Map(),handlers={};let fail=false,calls=0,now=Date.now();const restored=[];
 const pushContent={innerHTML:''};
 const app={innerHTML:''},error={textContent:''},toast={textContent:'',classList:{add(){},remove(){}}};
 const dialog={open:false,dataset:{},innerHTML:'',setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false}};
 class HTMLFormElement{constructor(id,fields){this.id=id;this.fields=fields;this.elements={code:{setAttribute(){},focus(){}}};this.querySelector=()=>error;}}
 const ctx={Date:class extends Date{static now(){return now;}},navigator:{onLine:true},URL,URLSearchParams,Event:class{},HTMLFormElement,FormData:class{constructor(f){this.fields=f.fields||{}} get(key){return this.fields[key]} [Symbol.iterator](){return Object.entries(this.fields)[Symbol.iterator]()}},location:{hash:'#signup-email',search:'?lang='+lang+search},setTimeout:()=>0,clearTimeout(){},sessionStorage:{getItem:k=>sessions.get(k),setItem:(k,v)=>sessions.set(k,v),removeItem:k=>sessions.delete(k)},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>{if(fail)throw Error('storage unavailable');values.set(k,v)},removeItem:k=>values.delete(k)},document:{documentElement:{lang},body:{dataset:admin?{surface:'admin'}:{},classList:{add(){}}},querySelector:s=>s==='#app'?app:s==='#dialog'?dialog:s==='#toast'?toast:s==='#push-settings-content'?pushContent:['#signup-consent-error','#signup-code-error','#request-error','#notification-settings-error','#push-feedback'].includes(s)?error:null,querySelectorAll:selector=>selector==='[name]'?restored:[],addEventListener:(n,fn)=>handlers[n]=fn},window:{addEventListener(){},dispatchEvent(){},scrollTo(){},isSecureContext:true,Notification:{permission:'default',async requestPermission(){calls++;return this.permission='granted';}}}};
 vm.createContext(ctx);
 const root=path.resolve(__dirname,'../../src'),html=fs.readFileSync(path.join(root,lang==='en'?'app/english.html':'app/index.html'),'utf8');
 for(const m of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){
  const file=path.resolve(root,'app',m[1]);let code=fs.readFileSync(file,'utf8');
  if(/app(?:\.en)?\.js$/.test(file))code=code.replace(/\}\)\(\);\s*$/, 'globalThis.test={state,render,beginSocialAuth,setPreviewMember,openContentSafety,contentHidden,publicTravelRequests,guidePage,adminSafetyPanel,prohibitedContent,flowSubmitGuard,restoreAccountDraft,get challenge(){return emailChallenge},get resume(){return resumeForm}};})();');
  vm.runInContext(code,ctx,{filename:file});
 }
 return {ctx,values,sessions,dialog,error,toast,app,pushContent,restored,advance:ms=>{now+=ms},calls:()=>calls,fail:v=>fail=v,submit:(id,fields)=>handlers.submit({target:new HTMLFormElement(id,fields),preventDefault(){}}),click:(action,dataset={})=>handlers.click({target:{closest:s=>s==='[data-action]'?{dataset:{action,...dataset}}:null},preventDefault(){}})};
}

for(const lang of ['ko','en']){
 const a=setup(lang),t=a.ctx.test;
 a.submit('signup-code-form',{code:'482916'});assert(!a.sessions.size,'Cannot verify before issuance');
 a.submit('signup-email-form',{email:'test@example.com',terms:'on',privacy:'on'});
 const first=t.challenge.code,at=t.challenge.expires;
 a.click('email-resend');assert.equal(t.challenge.expires,at,'Cooldown cannot rotate a code');
 // Returning to the address step cannot bypass the same-address throttle.
 a.submit('signup-email-form',{email:'test@example.com',terms:'on',privacy:'on'});assert.equal(t.challenge.expires,at);
 for(let i=0;i<5;i++)a.submit('signup-code-form',{code:'000000'});
 a.submit('signup-code-form',{code:first});assert(!a.sessions.size,'Correct code is rejected after attempt cap');
 a.advance(61000);a.click('email-resend');assert.notEqual(t.challenge.code,first);
 a.submit('signup-code-form',{code:first});assert(!a.sessions.size,'Old code is invalid');
 a.submit('signup-code-form',{code:t.challenge.code});assert(a.sessions.size);assert.equal(t.challenge,null,'Successful challenge consumed');
 const expired=setup(lang);expired.submit('signup-email-form',{email:'expire@example.com',terms:'on',privacy:'on'});expired.advance(1800001);expired.submit('signup-code-form',{code:'482916'});assert(!expired.sessions.size);assert(expired.error.textContent);
 const failed=setup(lang,'&tools=1&flow=email-send-failed');failed.submit('signup-email-form',{email:'fail@example.com',terms:'on',privacy:'on'});assert.equal(failed.ctx.test.challenge,null);assert(!failed.app.innerHTML.includes('id="signup-code-form"'));failed.submit('signup-email-form',{email:'fail@example.com',terms:'on',privacy:'on'});assert(failed.ctx.test.challenge);
 for(const scenario of ['auth-error','auth-cancel','account-mismatch']){
  const auth=setup(lang,'&tools=1&flow='+scenario);auth.ctx.location.hash='#signup?mode=signin';auth.click('signup-provider',{provider:'apple'});assert(!auth.sessions.size);assert(!auth.values.has('reeltrip-signup-consent-v1'));
  if(scenario==='auth-error'){assert(auth.dialog.innerHTML.includes('data-action="auth-retry"'));auth.click('auth-retry');assert(auth.sessions.size);}
 }
 const ordinary=setup(lang,'&flow=auth-error');ordinary.ctx.location.hash='#signup?mode=signin';ordinary.click('signup-provider',{provider:'google'});assert(ordinary.sessions.size,'Review failures are opt-in only');
 const external=setup(lang);external.ctx.location.hash='#delete-account';external.ctx.test.render();assert(external.app.innerHTML.includes('data-action="deletion-start"'));external.click('deletion-start');external.ctx.location.hash='#signup?mode=signin';external.click('signup-provider',{provider:'google'});assert(external.dialog.innerHTML.includes('withdraw-account-form'));
 // Public report persistence, duplicate protection, block and unblock without a chat room.
 const safety=setup(lang);safety.ctx.test.setPreviewMember(true);safety.ctx.location.hash='#guide';safety.ctx.test.openContentSafety('profile','jun');safety.click('content-report');
 safety.submit('content-report-form',{reason:'other',details:''});assert(!safety.ctx.test.state.userReports?.length);
 safety.submit('content-report-form',{reason:'abuse',details:'Review this profile'});assert.equal(safety.ctx.test.state.userReports.length,1);
 const report=safety.ctx.test.state.userReports[0];assert.equal(report.contentType,'profile');assert.equal(report.target,'guide:jun');
 safety.ctx.test.openContentSafety('profile','jun');safety.click('content-report');safety.submit('content-report-form',{reason:'abuse',details:'Duplicate'});assert.equal(safety.ctx.test.state.userReports.length,1);
 safety.click('content-block');safety.click('close');assert(!safety.ctx.test.contentHidden('profile','jun','guide:jun'));
 safety.click('content-block');safety.click('content-block-confirm');assert(safety.ctx.test.contentHidden('profile','jun','guide:jun'));
 safety.click('blocked-users');assert(safety.dialog.innerHTML.includes('data-action="user-unblock"'));
 safety.click('user-unblock',{id:'guide:jun',actor:'customer:local'});safety.click('user-unblock-confirm',{id:'guide:jun',actor:'customer:local'});assert(!safety.ctx.test.contentHidden('profile','jun','guide:jun'));
 safety.ctx.test.openContentSafety('profile','mina');safety.click('content-report');safety.fail(true);safety.submit('content-report-form',{reason:'spam',details:'Failed write'});assert.equal(safety.ctx.test.state.userReports.length,1);assert(safety.dialog.open);safety.fail(false);
 safety.submit('content-report-form',{reason:'spam',details:'Retry'});assert.equal(safety.ctx.test.state.userReports.length,2);
 const admin=setup(lang,'',true);for(const [k,v] of safety.values)admin.values.set(k,v);
 admin.ctx.location.hash='#admin-support?view=reports&record='+encodeURIComponent('ko:'+report.id);
 assert(admin.ctx.test.adminSafetyPanel().includes('data-action="hide-content"'));
 admin.click('hide-content');admin.submit('hide-content-form',{note:'Confirmed policy violation'});
 assert(admin.values.has('reeltrip-content-hidden:profile:jun'));
 safety.values.set('reeltrip-content-hidden:profile:jun',admin.values.get('reeltrip-content-hidden:profile:jun'));assert(safety.ctx.test.contentHidden('profile','jun','guide:jun'));
 assert(safety.ctx.test.prohibitedContent('kill yourself'));assert(!safety.ctx.test.prohibitedContent('Hello, see you tomorrow.'));
 const offline=setup(lang);offline.ctx.navigator.onLine=false;offline.submit('signup-email-form',{email:'keep@example.com',terms:'on',privacy:'on'});assert(!offline.ctx.test.challenge);assert(offline.error.textContent);offline.ctx.navigator.onLine=true;
 const session=setup(lang,'&tools=1&flow=session-expired');session.ctx.test.setPreviewMember(true);session.ctx.location.hash='#request?mode=free';
 const field={name:'notes',value:'Keep my trip notes',type:'textarea',tagName:'TEXTAREA'};
 assert(!session.ctx.test.flowSubmitGuard({id:'request-form',elements:[field]}));assert(session.ctx.test.resume);assert(!session.sessions.size);
 const output={name:'notes',value:''};session.restored.push(output);session.ctx.location.hash='#signup?mode=signin';session.click('signup-provider',{provider:'google'});assert.equal(session.ctx.location.hash,'#request?mode=free');assert.equal(output.value,field.value);output.value='';session.ctx.test.restoreAccountDraft();assert.equal(output.value,field.value,'Hash render also restores the draft');
}
console.log('PASS: KO/EN OTP expiry/throttle/attempts/replay, OAuth error/cancel/recovery, external deletion entry, content reporting/moderation/block-unblock, failed-write retry, offline and session draft recovery.');
