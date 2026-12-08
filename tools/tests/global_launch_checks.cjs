// Both matching entry paths preserve the original trip and carry full dates through booking.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../../src/';
function setup(lang,storage=new Map()){
 const handlers={},toast={textContent:'',classList:{add(){},remove(){}}};
 const ctx={HTMLFormElement:class{},FormData:class{constructor(form){return Object.entries(form.values);}},URLSearchParams,Event:class{},sessionStorage:{getItem:()=> 'yes'},location:{hash:'#results',search:''},document:{documentElement:{lang},body:{dataset:{},classList:{add(){}}},querySelector:s=>s==='#toast'?toast:s==='#dialog'?{close(){}}:s==='#app'?{innerHTML:''}:null,querySelectorAll:()=>[],addEventListener:(n,fn)=>handlers[n]=fn},window:{ReelBookingTools:{widget:()=>''},ReelGoogleMap:{mount(){},valid:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)},addEventListener(){},dispatchEvent(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>0,clearTimeout(){}};
 vm.createContext(ctx);
 for(const file of ['assets/nickname-bases.js','assets/signup-copy.js','assets/access.js',`assets/catalog${lang==='en'?'.en':''}.js`,'assets/revenue.js'])vm.runInContext(fs.readFileSync(root+file,'utf8'),ctx);
 const code=fs.readFileSync(root+`assets/app${lang==='en'?'.en':''}.js`,'utf8').split('window.ReelBookingTools.init(')[0];
 vm.runInContext(code+'globalThis.api={startFeeCheck,recheckPayment,paymentCheckView,refundProgress,adminSupport,setOperatorAccess:v=>operatorAccess=v,destinations,destinationMeta,destinationName,timeZoneLabel,zonedInstant,eventTime,localDay,money,matchingFee,conversationEndsAt,notificationCopy,signupLanguageLink,mergeLegacyLanguageData,publicActor,compareApplications,refundIncidentRange,scheduleTravelNotices,notificationItems,adminBookings,supportTicketCard,reviewMate,mateEmailAction,mateApplication,saveMate,storeSupport,matchingContexts,activateMatching,allBookings,mateConflict,proposalSelectable,canCancelBooking,cancelBooking,withdrawProposal,saveOperationsBooking,withdrawalBlocked,conversationOpen,expireAllMateFees,mateEmailVerified,validEmail,matchingPicker,results,requestItineraryMap,getMapPlaces:()=>mapPlaces,setQuoteMapDay:n=>quoteMapDay=n,publicTravelRequests,publicRequestMatch,expireMateFee,reopenMatching,guideActivity,guideFee,requestAvailable,layout,board,saveSelectedPlaces,saveRecommendation,loadRecommendations,getRecommendations:()=>({rows:recommendationRows,status:recommendationStatus}),saveAPIPlace,setPendingPlace:p=>pendingAPIPlace=p,pinEligible,tripRangeDays,chooseTripDate,setTripDraft:v=>tripDraft=v,getTripDraft:()=>tripDraft,moveTripPlace,removeTripPlace,updateTripDay,updateTripInfo,addTripPlace,createTrip,selectTrip,trips,tripDetailRoute,state,quiet:()=>{render=()=>{};toast=()=>{};},stashDay,submitTravelRequest,request,makeQuote,proposals,requestBooking,confirmMateFee,quote,requested,guideDesk,guideQuote,booking,save,ensureConversation};})();',ctx);
 ctx.window.ReelRevenue.init({state:()=>ctx.api.state,save:ctx.api.save});
 return {...ctx,handlers,storage};
}


for(const lang of ['ko','en']){
 for(const [destination,currency,amount,index] of [['seoul','KRW',240000,0],['tokyo','JPY',24000,17],['bangkok','THB',6000.25,18],['paris','EUR',180.55,19]]){
  const c=setup(lang),a=c.api;a.quiet();const date=new Date(Date.now()+20*86400000).toISOString().slice(0,10);
  a.saveMate({status:'approved',fields:{name:'Local mate',regions:[{city:index,district:'all'}],languages:['en','fr']}});
  const result=a.submitTravelRequest({destinationId:destination,date,time:'10:00',dayCount:2,party:2,language:'en',guideAck:true,ack:true},{free:true});
  assert.equal(result.route,'requested');assert.equal(a.state.request.currency,currency);assert.equal(a.state.request.timeZone,a.destinations[destination].timeZone);
  const unit=['KRW','JPY'].includes(currency)?1:.01;
  for(const invalid of [0,unit,4*unit,-unit,NaN])assert(!a.makeQuote(invalid,'A complete local walking itinerary.'),'Reject zero-fee proposals');
  const boundary=setup(lang).api;boundary.quiet();boundary.saveMate({status:'approved',fields:{regions:[{city:index,district:'all'}],languages:['en']}});
  assert.equal(boundary.submitTravelRequest({destinationId:destination,date,time:'10:00',dayCount:1,party:2,language:'en',guideAck:true,ack:true},{free:true}).route,'requested');
  if(currency==='KRW')assert(!boundary.makeQuote(4999,'A complete local walking itinerary.'),'Reject KRW proposals below 5,000');
  assert(boundary.makeQuote(currency==='KRW'?5000:5*unit,'A complete local walking itinerary.'),'Allow minimum proposal amount');
  assert.equal(boundary.matchingFee(boundary.state.quote),currency==='KRW'?500:unit);
  assert(a.makeQuote(amount,'Day one: local walking tour. Day two: markets.'));assert.equal(a.state.quote.currency,currency);
  assert(a.requestBooking('Traveler','traveler@example.com'));const b=a.state.booking;
  assert.equal(b.currency,currency);assert.equal(b.feeAmount,a.matchingFee(b));assert(a.quote().includes(lang==='ko'&&currency==='KRW'?'240,000원':currency));assert(a.booking().includes(b.timeZone));if(lang==='en'){for(const html of [a.request(),a.quote(),a.booking(),a.guideFee()]){assert(!/[가-힣]/.test(html),'English global journey must not contain untranslated Korean');}}
  c.window.ReelAccess.mode=()=> 'guide';const expectedFee=b.feeAmount;b.feeAmount=0;assert(!a.confirmMateFee('success'),'Reject legacy zero-fee confirmation');b.feeAmount=expectedFee;assert(a.confirmMateFee('success'));assert.equal(b.status,'confirmed');assert(a.guideFee().includes(currency));
  c.window.ReelAccess.mode=()=> 'customer';assert(a.cancelBooking('customer','Plans changed'));assert.equal(b.refundAmount,b.feeAmount);assert(a.booking().includes(currency));
  const reloaded=setup(lang==='ko'?'en':'ko',c.storage).api;assert.equal(reloaded.state.booking.id,b.id);assert.equal(reloaded.state.booking.currency,currency);assert.equal(reloaded.state.booking.refundAmount,b.refundAmount);assert(reloaded.money(b.amount,b).includes(currency));
  assert(c.storage.has('reeltrip-demo-ko-map-v2-option-2'));assert(!c.storage.has('reeltrip-demo-en-map-v2-option-2'));
 }
 const c=setup(lang),a=c.api;a.quiet();
 assert.equal(a.zonedInstant('2027-01-15','10:00','Europe/Paris'),Date.parse('2027-01-15T09:00:00Z'));
 assert.equal(a.zonedInstant('2027-07-15','10:00','Europe/Paris'),Date.parse('2027-07-15T08:00:00Z'));
 assert(Number.isNaN(a.zonedInstant('2027-03-28','02:30','Europe/Paris')),'Spring-forward time does not exist');
 assert(Number.isNaN(a.zonedInstant('2027-10-31','02:30','Europe/Paris')),'Fall-back time is ambiguous');
 assert.equal(a.zonedInstant('2027-01-15','10:00','Asia/Bangkok'),Date.parse('2027-01-15T03:00:00Z'));
 assert(Number.isNaN(a.zonedInstant('2027-02-30','10:00','Asia/Tokyo')));
 const date=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 assert(a.submitTravelRequest({destinationId:'unknown',date,time:'10:00',dayCount:1,party:2,guideAck:true,ack:true},{free:true}).error);
 a.saveMate({status:'approved',fields:{regions:[{city:0,district:'all'}],languages:['en']}});
 a.submitTravelRequest({destinationId:'tokyo',date,time:'10:00',dayCount:1,party:2,language:'en',guideAck:true,ack:true},{free:true});assert(!a.requestAvailable());assert(!a.makeQuote(24000,'A local Tokyo walking trip'));
 a.saveMate({status:'approved',fields:{regions:[{city:17,district:'all'}],languages:['ja']}});assert(!a.requestAvailable(),'Trip language must match');
 a.saveMate({status:'approved',fields:{regions:[{city:17,district:'all'}],languages:['en']}});assert(a.requestAvailable());
 assert(a.createTrip({title:'Tokyo trip',destinationId:'tokyo',date,dayCount:2}));const id=a.state.activeTripId;a.save();
 const translated=setup(lang==='ko'?'en':'ko',c.storage);assert(translated.api.selectTrip(id));assert.equal(translated.api.state.destinationId,'tokyo');assert.equal(translated.api.state.title,'Tokyo trip');
 c.location.hash='#booking?record=ABC&request=RQ-123';assert(a.signupLanguageLink().includes('#booking?record=ABC&request=RQ-123'));
}
// Conflicting IDs in old Korean and English stores must not overwrite either itinerary or messages.
const date='2027-01-15',legacy=title=>({places:[{id:'p',name:title}],board:['p'],library:['p'],title,date,time:'10:00',party:2,days:[{date,time:'10:00',ids:['p'],durations:{}}],day:0,must:[],trips:[{id:'trip-legacy',title,date,time:'10:00',party:2,days:[{date,time:'10:00',ids:['p'],durations:{}}],day:0,board:['p'],must:[]}],activeTripId:'trip-legacy',request:{id:'R',date,time:'10:00',stops:[],status:'booked'},booking:{id:'B',requestId:'R',guideId:'mina',guide:'Mate',date,endDate:date,time:'10:00',party:2,amount:100000,feeAmount:10000,feeStatus:'paid',status:'confirmed',policyVersion:'CASH-MATCH-10-V1'},conversations:[{id:JSON.stringify(['R','mina']),requestId:'R',guideId:'mina',date,tripTitle:title,messages:[{text:title,sender:'customer',at:1}],mutualConsent:true,read:{customer:1,guide:0}}]});
const koKey='reeltrip-demo-ko-map-v2-option-2',enKey='reeltrip-demo-en-map-v2-option-2',storage=new Map([[koKey,JSON.stringify(legacy('Korean original'))],[enKey,JSON.stringify(legacy('English original'))]]),oldEn=storage.get(enKey);
const merged=setup('en',storage).api;merged.quiet();assert(merged.state.trips.some(t=>t.title==='Korean original'));assert(merged.state.trips.some(t=>t.title==='English original'));assert.equal(new Set(merged.state.trips.map(t=>t.id)).size,2);assert.equal(merged.state.conversations.length,2);assert(merged.state.conversations.some(r=>r.id===JSON.stringify(['imported-en-R','mina'])));merged.save();assert.equal(storage.get(enKey),oldEn,'Legacy English source retained unchanged');
const again=setup('ko',storage).api;assert.equal(again.state.trips.length,2,'Migration does not duplicate records on reload');assert.equal(again.state.conversations.length,2);assert.equal(again.allBookings().length,2);
console.log('PASS: four-destination KO/EN request→proposal→fee→refund, shared-language reload and conflict-preserving migration, Paris DST, currency precision, region/language eligibility and deep links.');

for(const lang of ['ko','en']){
 const c=setup(lang),a=c.api;a.quiet();a.state.date=a.localDay('seoul',Date.now()+7*86400000);
 a.saveMate({status:'approved',fields:{regions:[{city:0,district:'all'}],languages:['en']}});
 assert.equal(a.submitTravelRequest({destinationId:'seoul',date:a.state.date,time:'12:00',dayCount:1,party:2,language:'en',guideAck:true,ack:true},{free:true}).route,'requested');
 assert(a.makeQuote(240000,'Local walking tour with food stops.'));assert(a.requestBooking('Traveler','traveler@example.com'));
 c.window.ReelAccess.mode=()=> 'guide';
 assert(a.startFeeCheck('delayed'));assert(!a.startFeeCheck('success'),'Pending payment cannot create another request');
 const b=a.state.booking;a.recheckPayment(b.id);assert.equal(b.paymentCheck,'delayed');assert.equal(b.status,'awaiting_mate_fee');assert(!a.guideFee().includes('id="mate-fee-form"'));
 b.paymentPreviewOutcome='failure';a.recheckPayment(b.id);assert.equal(b.feeStatus,'failed');assert(!b.paymentCheck);assert(a.guideFee().includes('id="mate-fee-form"'));
 assert(a.startFeeCheck('success'));a.recheckPayment(b.id);assert.equal(b.status,'confirmed');assert.equal(b.feeStatus,'paid');a.recheckPayment(b.id);assert.equal(b.status,'confirmed');
 b.status='cancelled';for(const status of ['review','needs_info','approved','processing','failed','completed','not_eligible']){b.refundStatus=status;assert(a.refundProgress(b).includes('support?booking='+b.id));}
 c.window.ReelAccess.isAdmin=true;a.setOperatorAccess('active');
 c.location.hash='#admin-support?view=deletions&record=legacy';
 const html=a.adminSupport();assert.equal(c.location.hash,'admin-support');
 assert(!html.includes('view=deletions'));assert(!html.includes('deletion-review-form'));

}
console.log('PASS: payment result polling blocks duplicates, delayed/failed/success recovery, all refund states, retired deletion links redirect to support without approval controls.');
