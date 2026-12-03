// Run real preview boot scripts; fixtures must not read or write normal demo storage.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
// A stale copy file paired with newer app code must never reuse the same URL.
for(const entry of ['index.html','states.html','preview.html','preview-en.html','preview-admin.html','preview-admin-en.html']){
 const file=path.join(root,'src/frontend',entry),html=fs.readFileSync(file,'utf8');
 for(const match of html.matchAll(/(?:src|href)="([^":?]+\.(?:js|css))(?:\?([^" ]*))?"/g)){
  const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.resolve(path.dirname(file),match[1]))).digest('hex').slice(0,12);
  assert.equal(new URLSearchParams(match[2]).get('v'),digest,entry+': stale asset '+match[1]);
 }
}
const registry=JSON.parse(fs.readFileSync(path.join(root,'resources/review/screen-states.json')));
const screens=JSON.parse(fs.readFileSync(path.join(root,'docs/screen-spec.json')));
assert.deepEqual(Object.keys(registry).sort(),screens.map(s=>s.route).sort(),'Every screen must register its implemented states');
for(const [route,variants] of Object.entries(registry)){
 assert(variants.length>0,route+' has no states');
 assert.equal(new Set(variants.map(v=>v.id)).size,variants.length,route+' duplicate state IDs');
 for(const v of variants)assert(v.condition&&v.transition&&v.fixture,route+'/'+v.id+' missing specification');
}
// Every customer entry must expose its actual signed-out UI in the IA.
for(const screen of screens.filter(s=>s.role==='customer')){
 assert(registry[screen.route].some(v=>v.fixture.guest),screen.route+' missing guest preview');
}
let cases=0;
for(const lang of ['ko','en'])for(const [route,variants] of Object.entries(registry))for(const variant of variants){
 if(process.env.REEL_SCREEN && route!==process.env.REEL_SCREEN)continue;
 const app={innerHTML:''},dialog={innerHTML:'',dataset:{},setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false}},handlers={},sessionHandlers={};
 const admin=screens.find(s=>s.route===route).role==='admin';
 const description=`${lang}/${route}/${variant.id}`;
 const fixture=variant.fixture||{};
 let realStorageTouches=0;
 const forbidden={getItem(){realStorageTouches++;throw new Error('Real storage read');},setItem(){realStorageTouches++;throw new Error('Real storage write');}};
 const ctx={console,URL,URLSearchParams,location:{hash:'#'+(fixture.hash||route),search:'?lang='+lang+'&screen='+route+'&state='+variant.id},localStorage:forbidden,sessionStorage:forbidden,
  setTimeout:()=>0,clearTimeout(){},scrollTo(){},addEventListener:(name,fn)=>sessionHandlers[name]=fn,dispatchEvent(){},
  document:{documentElement:{lang},body:{dataset:admin?{surface:'admin'}:{},classList:{add(){}}},querySelector:s=>s==='#app'?app:s==='#dialog'?dialog:null,querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn}};
 ctx.window=ctx;vm.createContext(ctx);
 const file=`preview${admin?'-admin':''}${lang==='en'?'-en':''}.html`;
 const html=fs.readFileSync(path.join(root,'src/frontend',file),'utf8');
 for(const match of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){
  const script=path.resolve(root,'src/frontend',match[1]);let source=fs.readFileSync(script,'utf8');if(fixture.globalTrips&&/app(?:\.en)?\.js$/.test(script))source=source.replace('migrateBookingNotices();\nif(window.ReelAccess.isAdmin', 'globalThis.previewTrips={state,selectTrip,trips,mapPanel,reviewPosition,pinEligible,mapPinEligible};\nmigrateBookingNotices();\nif(window.ReelAccess.isAdmin');vm.runInContext(source,ctx,{filename:script});
 }
 assert(app.innerHTML.includes('<main'),`${lang}/${route}/${variant.id} blank`);
 if(app.innerHTML.includes('aria-labelledby="guest-invite-title"')){
  assert.match(app.innerHTML,/<main[^>]*class="[^"]*rt-guest-gate-page/,description+' membership gate must use the shared page spacing');
  assert.match(app.innerHTML,/class="guest-invite rt-card-actions-centered rt-card-inset"/,description+' membership gate must use the shared inset card');
 }
 assert.equal(ctx.ReelStatePreview.state,variant.id);
 if(fixture.dialog){assert(dialog.open,description+' opens its actual dialog');assert(dialog.innerHTML.includes('<h2>'),description+' dialog title');}
 if(fixture.destination){const code={seoul:'KRW',tokyo:'JPY',bangkok:'THB',paris:'EUR'}[fixture.destination];if(['quote','booking','guide-fee','guide-quote'].includes(route))assert(app.innerHTML.includes(lang==='ko'&&code==='KRW'&&['quote','booking'].includes(route)?'240,000원':code),description+' destination currency');}
 assert.equal(ctx.ReelAccess.isAdmin,admin,description+' surface');
 if(admin&&app.innerHTML.includes('<tbody>')){
  assert.match(app.innerHTML,/<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>[^<>]+<\/h2><\/div>/,description+' shared list title');
  const headings=app.innerHTML.match(/<thead><tr>([\s\S]*?)<\/tr><\/thead>/)[1];
  assert.equal(headings.replace(/<th scope="col"[^>]*>[^<]+<\/th>/g,''),'',description+' all headings identify columns');
  assert.match(app.innerHTML,/<th scope="col" class="rt-admin-manage">/,description+' management column');
  const rows=app.innerHTML.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].match(/<tr>[\s\S]*?<\/tr>/g)||[];
  for(const row of rows.filter(row=>!row.includes('rt-admin-empty'))){
   const cell=row.match(/<td class="rt-admin-manage">(<a [^>]+>)([\s\S]*?)<\/a><\/td><\/tr>$/);
   assert(cell,description+' record detail link in the last column');
   assert.match(cell[1],/href="#admin-[^"]*record=[^"&]+/,description+' specific record');
   assert.match(cell[1],/aria-label="[^"]+"/,description+' accessible link name');
   assert.match(cell[2],/^<svg [^>]*aria-hidden="true">.*<circle cx="12" cy="12" r="3"\/><\/svg>$/,description+' eye icon');
   assert.equal(cell[2].replace(/<[^>]+>/g,''),'',description+' icon only');
  }
 }
 assert(ctx.ReelAccess.allowed(screens.find(s=>s.route===route).role,route),description+' permission');
 if(lang==='ko'&&variant.expect)assert(app.innerHTML.includes(variant.expect),description+' missing '+variant.expect);
 if(lang==='ko'&&variant.absent)assert(!app.innerHTML.includes(variant.absent),description+' unexpected '+variant.absent);
 if(route==='guide-activity'&&fixture.activityMany){
  if(fixture.hash.includes('tab=bookings')){
   const links=[...app.innerHTML.matchAll(/href="#guide-activity\?record=([^"]+)"/g)].map(x=>x[1]);
   const filter=new URLSearchParams(fixture.hash.split('?')[1]).get('filter')||'upcoming';
   assert.deepEqual(links,filter==='pending'?[]:filter==='history'?['RT-MANY-0','RT-MANY-3','RT-MANY-5']:['RT-MANY-4','RT-MANY-1'],description+' filtered date order');
   assert(app.innerHTML.includes('filter='+filter+'" aria-current="page"'),description+' selected filter');
   assert.equal(app.innerHTML.includes(lang==='ko'?'여행을 함께해요!':'Let’s travel together!'),false,description+' no pending reminder');
   assert.equal((app.innerHTML.match(/<section class="card pad quote-section rt-booking-card">/g)||[]).length,filter==='history'?3:2,description+' booking cards');
  }
  if(fixture.hash.includes('tab=sent')){
   assert.equal((app.innerHTML.match(/<a class="card rt-card-link"/g)||[]).length,6,description+' individual proposal cards');
   const links=[...app.innerHTML.matchAll(/href="#guide-quote\?proposal=([^"]+)"/g)].map(x=>x[1]);
   assert.deepEqual(links,['QP-MANY-3','QP-MANY-2','QP-MANY-0','QP-MANY-1','QP-MANY-4','QP-MANY-5'],description+' proposal order');
  }

 }
 if(route==='requested')assert(!app.innerHTML.includes('data-action="demo-proposals"')&&!app.innerHTML.includes('demo-next'),description+' must not offer proposal generation');
 if(route==='requested'&&fixture.flow==='fee'){
  const cards=[...app.innerHTML.matchAll(/<article class="card pad proposal-card[^]*?<\/article>/g)].map(m=>m[0]);
  assert.equal(cards.length,2,description+' both proposals visible');
  assert(cards[0].includes(lang==='ko'?'선택한 메이트':'Selected mate'),description+' selected mate first');
  assert(cards[0].includes('href="#booking"'),description+' selected proposal links to booking');
  assert(cards[1].includes(lang==='ko'?'미선택':'Not selected'),description+' other proposal not selected');
  assert(!cards[1].includes('href="#booking"'),description+' other proposal does not link to booking');
 }
 if(route==='guide-quote'&&fixture.flow==='fee')assert(!app.innerHTML.includes('id="quote-form"'),description+' must lock selected proposal');
 if(route==='home')assert(!app.innerHTML.includes('resume-action'),description+' must not show resume cards');

 if(fixture.viewedProposals&&lang==='ko')assert(!app.innerHTML.includes('새 제안 2'),description+' read offers must not be new');
 if(fixture.guest)assert.notEqual(ctx.sessionStorage.getItem('reeltrip-signup-preview-member'),'yes');
 if(route==='guide'&&fixture.guest){assert(app.innerHTML.includes('guest-invite'),description+' requires membership');assert(!app.innerHTML.includes('rt-profile-card'),description+' must hide mate profile');}
 if(fixture.emailStep)assert(app.innerHTML.includes('id="signup-code-form"'),description);
 if(route==='chat'&&fixture.chat)assert.equal(app.innerHTML.includes('id="chat-form"'),fixture.flow!=='cancelled'&&!fixture.ended,description+' composer gating');
 if(route==='messages'&&fixture.chat==='mixed'){
  const cards=[...app.innerHTML.matchAll(/<a class="conversation-item[^]*?<\/a>/g)].map(m=>m[0]);
  assert.equal(cards.length,2,description+' mixed conversations');
  assert(!cards[0].includes('is-closed'),description+' active first');
  assert(cards[0].includes('chat-unread'),description+' active unread badge');
  assert(cards[1].includes('is-closed'),description+' closed last');
  assert(!cards[1].includes('chat-unread'),description+' no closed unread badge');
  assert(cards[1].includes('href="#chat?thread='),description+' closed history accessible');
 }
 if(route==='guide-fee'&&fixture.flow)assert.equal(app.innerHTML.includes('id="mate-fee-form"'),['fee','failed'].includes(fixture.flow)&&!fixture.paymentCheck,description+' payment gating');
 assert.notEqual(ctx.localStorage,forbidden);assert.notEqual(ctx.sessionStorage,forbidden);
 assert(!ctx.location.search.includes('tools=1'));
 if(lang==='ko'&&route==='guides'){
  const required={none:'먼저 지역과 여행 기간',waiting:'제안 기다리는 중',proposals:'제안 도착',closed:'요청 마감',fee:'메이트 선택 완료'};
  if(required[variant.id])assert(app.innerHTML.includes(required[variant.id]),variant.id);
 }
 if(route==='quote'&&variant.id==='expired')assert(!app.innerHTML.includes('href="#checkout"'));
 if(route==='booking'&&variant.id==='fee')assert(app.innerHTML.includes(lang==='ko'?'수수료':'fee'));
 if(fixture.globalTrips){
  const api=ctx.previewTrips;
  assert.equal(api.state.trips.length,4,description+' four trips');
  assert.equal((app.innerHTML.match(/class="my-trip-card"/g)||[]).length,4,description+' four cards');
  for(const trip of [...api.state.trips]){
   assert(api.selectTrip(trip.id));ctx.location.hash='#trips?view=detail&id='+trip.id;
   const detail=api.trips();assert(detail.includes('trip-timeline'),description+' itinerary opens');
   const clickAction=action=>handlers.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action,id:trip.id}}:null},preventDefault(){}});
   clickAction('edit-trip');assert(dialog.open,description+' edit opens without creating a trip first');
   assert(dialog.innerHTML.includes('id="edit-trip-form"'));assert(dialog.innerHTML.includes(trip.title));assert(dialog.innerHTML.includes(trip.timeZone));
   assert(!dialog.innerHTML.includes('name="destinationId"'),'Existing itinerary destination stays fixed');
   dialog.close();clickAction('delete-trip');assert(dialog.open,description+' delete confirmation opens');
   assert(dialog.innerHTML.includes('data-action="confirm-delete-trip"'));assert(dialog.innerHTML.includes(trip.title));
   assert.equal(api.state.trips.length,4,'Opening confirmation does not delete a trip');dialog.close();

   assert.equal(api.state.board.length,3);assert.equal(api.state.days[0].ids.length,3);
   const places=api.state.board.map(id=>api.state.places.find(p=>p.id===id));
   for(const p of places){assert(p.address&&p.duration>0&&detail.includes(p.name));assert(!api.pinEligible(p),'Manual coordinates are not Google Places results');assert(api.mapPinEligible(p));}
   ctx.REEL_MAPS_CONFIG={...ctx.REEL_MAPS_CONFIG,apiKey:'',mode:'review'};
   const map=api.mapPanel();assert(map.includes('class="rt-google-map-embed"'));assert(map.includes('output=embed'));
   assert(!map.includes('google-seongsu-review.png'));assert(map.includes('www.google.com/maps/search/'));
   for(const p of places){const pos=api.reviewPosition(p);assert(pos.x>0&&pos.x<100&&pos.y>0&&pos.y<100);}
   api.state.focus=places[1].id;assert(api.mapPanel().includes(encodeURIComponent(places[1].name+' '+places[1].address)));
  }
 }
 if(!admin&&!fixture.guest&&ctx.ReelAccess.mode()==='guide'&&!fixture.mateApplication){
  assert.equal(JSON.parse(ctx.localStorage.getItem('reeltrip-mate-application-v1')).status,'approved',description+' mate navigation needs an approved application');
  ctx.location.hash='#account';sessionHandlers.hashchange();
  for(const action of ['mate-edit-profile','mate-edit-activity','mate-preview-profile']){
   assert(app.innerHTML.includes('data-action="'+action+'"'),description+' My exposes '+action);
   dialog.close();dialog.innerHTML='';
   handlers.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action}}:null},preventDefault(){}});
   assert(dialog.open&&dialog.innerHTML.includes('<h2>'),description+' '+action+' opens a dialog');
  }
 }
 assert.equal(realStorageTouches,0,'Preview must never access normal browser storage');
 cases++;
}
console.log(`PASS: ${cases} KO/EN fixtures across ${process.env.REEL_SCREEN || `all ${screens.length} screens`}: isolated storage, correct surface/permissions, render markers, chat and payment gating.`);
