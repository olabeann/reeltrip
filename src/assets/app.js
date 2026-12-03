/* Buildless, browser-local review prototype. Optional live map/place APIs; extraction, auth and payment remain demonstrations. */
(() => {
'use strict';
// Single product. Legacy storage namespace remains for data compatibility.
const option=2, guided=true;
if(new URLSearchParams(location.search).get('tools')==='1')document.body.classList.add('show-review-tools');
const comparison=new URLSearchParams(location.search).get('compare')==='1';
const key=`reeltrip-demo-ko-map-v2-option-${option}${comparison?'-comparison':''}`, $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Destination metadata is snapshotted onto trips, requests, proposals and bookings.
const destinations={
 seoul:{id:'seoul',country:'KR',city:['서울','Seoul'],countryName:['대한민국','South Korea'],timeZone:'Asia/Seoul',currency:'KRW',phone:'+82',sampleAmount:240000},
 tokyo:{id:'tokyo',country:'JP',city:['도쿄','Tokyo'],countryName:['일본','Japan'],timeZone:'Asia/Tokyo',currency:'JPY',phone:'+81',sampleAmount:24000},
 bangkok:{id:'bangkok',country:'TH',city:['방콕','Bangkok'],countryName:['태국','Thailand'],timeZone:'Asia/Bangkok',currency:'THB',phone:'+66',sampleAmount:6000},
 paris:{id:'paris',country:'FR',city:['파리','Paris'],countryName:['프랑스','France'],timeZone:'Europe/Paris',currency:'EUR',phone:'+33',sampleAmount:180}
};
const localeIndex=()=>document.documentElement.lang==='en'?1:0;
const destinationOf=entity=>destinations[typeof entity==='string'?entity:(entity?.destinationId||entity?.id)]||destinations.seoul;
const destinationName=entity=>destinationOf(entity).city[localeIndex()];
const destinationMeta=id=>{const d=destinationOf(id);return {destinationId:d.id,country:d.country,timeZone:d.timeZone,currency:d.currency};};
const currencyDigits=code=>['KRW','JPY'].includes(code)?0:2;
const roundMoney=(amount,entity)=>{const places=currencyDigits(entity?.currency||destinationOf(entity).currency),unit=10**places;return Math.round((amount+Number.EPSILON)*unit)/unit;};
const matchingFee=entity=>{const unit=10**currencyDigits(entity.currency||destinationOf(entity).currency);return Math.round(Math.round(Number(entity.amount)*unit)*.1)/unit;};
const minimumQuoteAmount=entity=>5/(10**currencyDigits(entity?.currency||destinationOf(entity).currency));
const money=(n,entity)=>{const code=entity?.currency||destinationOf(entity||state).currency;return code+' '+new Intl.NumberFormat(document.documentElement.lang==='en'?'en-US':'ko-KR',{style:'currency',currency:code,currencyDisplay:'narrowSymbol',minimumFractionDigits:currencyDigits(code),maximumFractionDigits:currencyDigits(code)}).format(Number(n||0));};
function localParts(at,zone){return Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(at)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
function zonedInstant(date,time,zone='Asia/Seoul'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))return NaN;
 const wall=Date.parse(date+'T'+time+':00Z');if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==date+'T'+time)return NaN;
 const offsets=new Set();for(const hours of [-36,-12,0,12,36]){const at=wall+hours*3600000,p=localParts(at,zone);offsets.add(Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)-at);}
 const candidates=[...offsets].map(offset=>wall-offset).filter(at=>{const p=localParts(at,zone);return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`===date+'T'+time;});
 // Reject nonexistent and ambiguous local times instead of silently choosing a DST offset.
 return candidates.length===1?candidates[0]:NaN;
}
const eventTime=(entity,date=entity?.date,time=entity?.time||'00:00')=>zonedInstant(date,time,entity?.timeZone||destinationOf(entity).timeZone);
const localDay=(entity,at=Date.now())=>new Date(at).toLocaleDateString('en-CA',{timeZone:entity?.timeZone||destinationOf(entity).timeZone});
const localDateTime=(at,entity)=>new Date(at).toLocaleString(document.documentElement.lang==='en'?'en-GB':'ko-KR',{timeZone:entity?.timeZone||destinationOf(entity).timeZone,year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const timeZoneLabel=entity=>destinationName(entity)+' · '+(entity?.timeZone||destinationOf(entity).timeZone);
const future=(entity)=>localDay(entity,Date.now()+7*86400000);
function destinationFields(id='seoul',prefix='destination'){
 const d=destinationOf(id),unsupported=id==='unsupported';return `<div class="formrow"><label>${globalText('country')}<select data-destination-country="${prefix}">${Object.values(destinations).map(x=>`<option value="${x.country}" ${!unsupported&&x.country===d.country?'selected':''}>${esc(x.countryName[localeIndex()])}</option>`).join('')}<option value="other" ${unsupported?'selected':''}>${globalText('otherCountry')}</option></select></label><label>${globalText('city')}<select name="destinationId" id="${prefix}-city" required>${unsupported?`<option value="">${globalText('unsupported')}</option>`:Object.values(destinations).filter(x=>x.country===d.country).map(x=>`<option value="${x.id}" ${x.id===d.id?'selected':''}>${esc(x.city[localeIndex()])}</option>`).join('')}</select></label></div><p class="hint" id="${prefix}-hint">${unsupported?globalText('unsupportedBody'):esc(timeZoneLabel(d))+' · '+d.currency}</p>`;
}
function globalText(key){return window.ReelSignupCopy['global'+key][localeIndex()];}
function updateDestinationFields(control){const prefix=control.dataset.destinationCountry,select=$('#'+prefix+'-city'),hint=$('#'+prefix+'-hint');if(!select)return;const rows=Object.values(destinations).filter(d=>d.country===control.value);select.innerHTML=rows.length?rows.map(d=>`<option value="${d.id}">${esc(d.city[localeIndex()])}</option>`).join(''):`<option value="">${globalText('unsupported')}</option>`;if(prefix==='new-trip-destination'&&tripDraft)tripDraft.destinationId=rows[0]?.id||'';hint.textContent=rows.length?timeZoneLabel(rows[0])+' · '+rows[0].currency:globalText('unsupportedBody');}
function mergeLegacyLanguageData(primary,secondary){
 if(!primary)return secondary;if(!secondary||primary.globalDataVersion===1)return primary;
 const activeTrip=v=>({id:v.activeTripId||'trip-legacy',title:v.title||'여행',date:v.date||future(),time:v.time||'10:00',party:v.party||2,days:v.days?.length?v.days:[{date:v.date||future(),time:v.time||'10:00',ids:v.board||[],durations:{}}],day:v.day||0,board:v.board||[],must:v.must||[],saved:v.saved});
 primary={...primary,trips:primary.trips?.length?primary.trips:[activeTrip(primary)],activeTripId:primary.activeTripId||'trip-legacy'};
 const clone=JSON.parse(JSON.stringify(secondary)),ids=new Set();if(!clone.trips?.length)clone.trips=[activeTrip(clone)];
 if(!clone.trips?.length&&clone.days?.length)clone.trips=[{id:clone.activeTripId||'trip-legacy',title:clone.title,date:clone.date,time:clone.time,party:clone.party,days:clone.days,day:clone.day||0,board:clone.board,must:clone.must||[],saved:clone.saved}];
 const scan=v=>{if(!v||typeof v!=='object')return;if(v.id)ids.add(v.id);Object.values(v).forEach(scan);};scan(clone);
 const mappedId=value=>['mina','jun','customer:local'].includes(value)?value:ids.has(value)?'imported-en-'+value:value;
 const remap=v=>{if(Array.isArray(v))return v.map(remap);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,remap(x)]));if(typeof v==='string'&&v.startsWith('["')){try{const pair=JSON.parse(v);if(Array.isArray(pair)&&pair.length===2)return JSON.stringify(pair.map(mappedId));}catch{}}return typeof v==='string'?mappedId(v):v;};
 const imported=remap(clone),result={...primary};for(let i=0;i<(imported.userReports||[]).length;i++)imported.userReports[i].originReportRef='en:'+clone.userReports[i].id;
 for(const k of ['places','trips','bookingHistory','tickets','conversations','userReports','userBlocks','serviceNotifications'])result[k]=[...(primary[k]||[]),...(imported[k]||[])];
 for(const k of ['library'])result[k]=[...new Set([...(primary[k]||primary.board||[]),...(imported[k]||imported.board||[])])];
 const contexts=[...(imported.matchingContexts||[])];if(imported.request&&!contexts.some(x=>x.request?.id===imported.request.id))contexts.push({request:imported.request,proposals:imported.proposals||[],quote:imported.quote,booking:imported.booking});
 result.matchingContexts=[...(primary.matchingContexts||[]),...contexts];return result;
}
const sampleStopIds=['forest','cafe','shop'];
const initial=()=>({globalDataVersion:1,...destinationMeta('seoul'),places:JSON.parse(JSON.stringify(window.REEL_PLACES)),selected:['forest','cafe','shop'],board:comparison?['forest','cafe','shop','n-seoul-tower']:[...sampleStopIds],library:[...sampleStopIds,'n-seoul-tower'],towerSeedVersion:1,must:[],title:'성수에서 보내는 여유로운 오후',date:future(),time:'13:00',party:2,saved:false,filter:'전체',source:'성수의 카페와 산책',extraction:'idle',guide:'mina',request:null,quote:null,booking:null,messages:[],review:null,tickets:[],available:true,guideApproved:false,adminReview:'pending',rating:0});
let state=initial(),storageWarning=false,lastSavedState=null;
try{lastSavedState=comparison?null:localStorage.getItem(key);const primary=JSON.parse(lastSavedState||'null'),legacy=comparison?null:JSON.parse(localStorage.getItem('reeltrip-demo-en-map-v2-option-2')||'null');const valid=v=>v&&Array.isArray(v.places)&&Array.isArray(v.board);const saved=mergeLegacyLanguageData(valid(primary)?primary:null,valid(legacy)?legacy:null);if(saved)state={...state,...saved,library:saved.library,towerSeedVersion:saved.towerSeedVersion||0};state.globalDataVersion=1;}catch{storageWarning=true;}
// Complete legacy cancellation requests without changing storage keys or fee refunds.
for(const b of [state.booking,...(state.bookingHistory||[])]){
 if(b?.status!=='cancellation_requested')continue;
 b.status='cancelled';if(b.feeStatus==='paid'&&(!b.refundStatus||['none','없음'].includes(b.refundStatus)))b.refundStatus='review';
 if(state.request&&(b===state.booking||b.requestId===state.request.id))state.request.status='cancelled';
}
// Give pending activity samples the same request/payment flow as the selected booking.
function restoreSampleBookingContexts(){
 for(const b of state.bookingHistory||[]){
  if(!String(b.id).startsWith('RT-MANY-')||b.status!=='awaiting_mate_fee'||b.requestId===state.request?.id||(state.matchingContexts||[]).some(x=>x.booking?.id===b.id))continue;
  const proposal={...b,id:'QP-'+b.id,version:b.quoteVersion||1};
  b.proposalId=proposal.id;
  const request={...b,id:b.requestId,status:'matching'};
  state.matchingContexts=state.matchingContexts||[];
  state.matchingContexts.push({request,proposals:[proposal],quote:proposal,booking:b});
 }
 if(state.bookingHistory)state.bookingHistory=state.bookingHistory.filter(b=>!String(b.id).startsWith('RT-MANY-')||!(state.matchingContexts||[]).some(x=>x.booking?.id===b.id));
}
restoreSampleBookingContexts();
window.ReelPlaceAPI?.restore(state);
// Migrate old demo bookings to the cash matching policy; never claim cash was collected.
if(state.booking&&state.booking.policyVersion!=='CASH-MATCH-10-V1'){const b=state.booking;b.paymentMethod='cash';b.feeRate=.1;b.feeAmount=matchingFee(b);b.cashStatus='uncollected';b.feeStatus=b.status==='confirmed'?'pending':'unverified';if(b.status==='confirmed'){b.status='awaiting_mate_fee';if(state.request)state.request.status='matching';}b.policyVersion='CASH-MATCH-10-V1';}
// Upgrade existing browser data once; never restore a place the user later removes.
const towerSeed=window.REEL_PLACES.find(p=>p.id==='n-seoul-tower');
if(!state.places.some(p=>p.id===towerSeed.id))state.places.push({...towerSeed});
// Fill missing coordinates in old browser records and newly edited places for preview estimates.
function fillExampleCoordinates(){if(window.REEL_MAPS_CONFIG?.apiKey)return false;let changed=false;state.places.forEach((p,i)=>{
 if(p.source||p.manual||p.courseId||p.restaurant)return;
 if(Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180)return;
 const seed=window.REEL_PLACES.find(x=>x.id===p.id);
 p.lat=Number.isFinite(seed?.lat)?seed.lat:37.544625+(i%8)*0.0015;
 p.lng=Number.isFinite(seed?.lng)?seed.lng:127.0398444+(i%7)*0.0018;
 p.demoCoordinates=true;p.locationNote='정확한 위치를 확인해 주세요.';changed=true;
});return changed;}
const needsTowerSeed=state.towerSeedVersion!==1;
if(needsTowerSeed){
 if(!state.board.includes(towerSeed.id)&&!state.days?.some(d=>d.ids.includes(towerSeed.id))&&state.board.length<20)state.board.push(towerSeed.id);
 state.towerSeedVersion=1;
}
// Refresh only unchanged legacy seed labels; preserve user-entered addresses.
for(const p of state.places){const seed=window.REEL_PLACES.find(x=>x.id===p.id);if(seed&&['성수 카페 거리 · 예시 위치','성수 쇼핑 거리 · 예시 위치'].includes(p.address))p.address=seed.address;}
function libraryIds(){if(!Array.isArray(state.library))state.library=[...new Set([...(state.board||[]),...(state.days||[]).flatMap(d=>d.ids||[])])];return state.library;}

// MVP request contexts retain the legacy active request/quote/booking fields.
function matchingContexts(){const rows=(state.matchingContexts||[]).filter(x=>x.request&&x.request.id!==state.request?.id);if(state.request)rows.push({request:state.request,proposals:proposals(),quote:state.quote,booking:state.booking});return rows;}
function stashMatching(){state.matchingContexts=matchingContexts();}
function activateMatching(id,persist=true){const row=matchingContexts().find(x=>x.request.id===id);if(!row)return false;stashMatching();state.request=row.request;state.proposals=row.proposals||[];state.quote=row.quote||null;state.booking=row.booking||null;state.messages=[];if(persist)save();return true;}
function isOperationsSample(b){return /^RT-DEMO-[123]$/.test(b?.id);}
function allBookings(){
 const unique=new Map();
 for(const b of [state.booking,...matchingContexts().map(x=>x.booking),...(state.bookingHistory||[])])if(b&&(window.ReelAccess.isAdmin||!isOperationsSample(b))&&!unique.has(b.id))unique.set(b.id,b);
 return [...unique.values()];
}
// Public references are separate from legacy IDs used by routes and relations.
function bookingReference(b){
 const registry=state.bookingReferences||(state.bookingReferences={});
 if(Object.prototype.hasOwnProperty.call(registry,b.id))return b.bookingNumber=registry[b.id];
 const reference=allocateReference(new Set(Object.values(registry)));
 registry[b.id]=reference;return b.bookingNumber=reference;
}
function allocateReference(used){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ23456789';
 for(let attempt=0;attempt<100;attempt++){
  const values=new Uint32Array(6);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(values);else for(let i=0;i<6;i++)values[i]=Math.floor(Math.random()*4294967296);
  const reference=Array.from(values,value=>alphabet[value%alphabet.length]).join('');
  if(!used.has(reference))return reference;
 }
 throw new Error('Unable to allocate a unique reference');
}
function ensureTicketReferences(){
 const tickets=state.tickets||[],used=new Set(tickets.map(t=>t.ticketNumber).filter(Boolean));
 let changed=false;
 for(const ticket of tickets){
  if(ticket.ticketNumber)continue;
  ticket.ticketNumber=allocateReference(used);
  used.add(ticket.ticketNumber);changed=true;
 }
 return changed;
}
function ticketReferenceLabel(ticket){return 'VOC-'+ticket.ticketNumber;}
function bookingReferenceLabel(b){return 'RS-'+bookingReference(b);}
function ensureBookingReferences(){let changed=false;const rows=[...allBookings(),state.booking,...(state.matchingContexts||[]).map(x=>x.booking),...(state.bookingHistory||[])].filter(Boolean);for(const b of rows){const previous=b.bookingNumber,registered=state.bookingReferences?.[b.id];bookingReference(b);if(previous!==b.bookingNumber||registered!==b.bookingNumber)changed=true;}return changed;}
function overlaps(a,b){if(!a?.date||!b?.date)return false;const start=x=>eventTime(x,x.date,'00:00'),end=x=>eventTime(x,dateAfter(x.endDate||x.date,1),'00:00');return start(a)<end(b)&&start(b)<end(a);}
function bookingHolds(b){return b.status==='confirmed'||(b.status==='awaiting_mate_fee'&&feeDeadline(b)>Date.now());}
function mateConflict(r,mate='mina',except=null){return allBookings().some(b=>b.id!==except&&(b.guideId||'mina')===mate&&bookingHolds(b)&&overlaps(r,b));}
function proposalSelectable(q){return !!q&&!(q.guideId==='mina'&&activitySuspended(mateApplication()))&&!q.unavailableAt&&!q.withdrawnAt&&q.expires>Date.now()&&!mateConflict(q,q.guideId||'mina');}
function bookingStarted(b){return Date.now()>=eventTime(b);}
function canCancelBooking(b){return !!b&&['awaiting_mate_fee','confirmed'].includes(b.status)&&!bookingStarted(b);}
function cancelBooking(actor,reason){
 const b=state.booking,note=String(reason||'').trim();
 if(!canCancelBooking(b)||window.ReelAccess.isAdmin||window.ReelAccess.mode()!==actor||(actor==='guide'&&(b.guideId||'mina')!=='mina')||note.length<2)return false;
 const pending=b.status==='awaiting_mate_fee';
 if(pending&&actor==='guide'){releaseMateSelection('declined',reason);return true;}
 b.cancelReason=note;b.cancelledAt=Date.now();b.cancelActor=actor;b.status='cancelled';
 if(state.request)state.request.status=pending?'withdrawn':'cancelled';
 if(!pending)recordBookingNotice('cancelled',b,[actor==='customer'?'guide':'customer']);
 if(pending){b.feeStatus='void';b.refundStatus='none';}
 else if(!hasPaidFee(b))b.refundStatus='none';
 else if(actor==='customer'&&b.refundStatus!=='completed'){
  b.refundRequestedAt=b.cancelledAt;b.refundRequestedAmount=b.feeAmount;b.refundReason='traveler_cancel';
  applyFeeRefundResult(b,note);
 }else if(actor==='guide'&&b.refundStatus!=='completed')b.refundStatus='not_eligible';
 syncConversations();return saveOperationsRecord();
}
function canWithdrawProposal(q){const context=matchingContexts().find(x=>x.proposals?.some(p=>p.id===q?.id));return !!q&&q.guideId==='mina'&&!q.withdrawnAt&&!q.unavailableAt&&q.expires>Date.now()&&mateProposalStatus(q)==='waiting'&&!!context&&!context.booking&&['requested','quoted'].includes(context.request.status);}
function proposalWithdrawAction(q){return canWithdrawProposal(q)?`<div class="rt-detail-actions">${action('이 제안 철회하기','withdraw-proposal','secondary',`data-id="${esc(q.id)}"`)}</div>`:'';}
function withdrawProposal(id){if(window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='guide')return false;const q=proposals().find(x=>x.id===id&&x.guideId==='mina');if(!canWithdrawProposal(q)||state.booking)return false;q.withdrawnAt=Date.now();q.expires=Date.now();if(state.request)state.request.status=proposals().some(proposalSelectable)?'quoted':'requested';save();return true;}
function matchingSummary(x){
 const r=x.request,b=x.booking,list=(x.proposals||[]).filter(q=>(!q.requestId||q.requestId===r.id)&&!q.withdrawnAt&&!q.unavailableAt&&q.expires>Date.now()),unread=list.filter(q=>!(state.viewedProposals||[]).includes(q.id+':'+q.version)).length;
 if(b){if(b.status==='awaiting_mate_fee')return {kind:'selected',label:'메이트 선택 완료',body:'메이트가 수수료를 결제하면 예약이 확정돼요.',detail:b.guide||'',cta:'확정 대기 확인',icon:'account'};return {kind:'booked',label:statusLabel(b.status),body:b.status==='confirmed'?'예약이 확정됐어요. 메이트와 만날 준비를 해보세요.':'예약 내역과 진행 상태를 확인해 주세요.',detail:b.guide||'',cta:'예약 상세 보기',icon:'trips'};}
 if(!['requested','quoted'].includes(r.status))return {kind:'closed',label:'요청 마감',body:'새로운 여행을 요청해 보세요.',detail:'',cta:'마감한 요청 보기',icon:'close'};
 if(list.length)return {kind:'proposals',label:'제안 도착',body:'일정과 금액을 비교해 보세요.',detail:'',count:list.length,list,unread,cta:'제안 비교하기',icon:'mail'};
 return {kind:'waiting',label:'제안 기다리는 중',body:'여행에 맞는 제안이 도착하면 알려드릴게요.',detail:'아직 도착한 제안이 없어요.',cta:'요청 보기',icon:'clock'};
}
function matchingPicker(){return matchingContexts().map(x=>{const info=matchingSummary(x),r=x.request,stops=(r.stops?.length?r.stops:r.days?.flatMap(d=>d.stops||[])||[]).map(p=>p.name).filter(Boolean),route=x.booking?'booking':'requested';return `<article class="card rt-matching-card" data-matching-state="${info.kind}"><div class="rt-matching-status-row"><span>${esc(info.label)}</span>${info.count?`<span class="rt-matching-read ${info.unread?'is-new':''}">${info.unread?`새 제안 ${info.unread}개`:'모두 확인했어요'}</span>`:''}</div><div class="rt-matching-identity"><h2>${esc(r.tripTitle||r.region||'여행 요청')}</h2><p>${requestPeriod(r)} · ${r.party}명${x.booking?.guide?' · '+esc(x.booking.guide):''}</p></div>${stops.length?`<p class="rt-matching-stops">${esc(stops.slice(0,3).join(' · '))}${stops.length>3?' …':''}</p>`:''}${!info.count?`<p class="rt-matching-description">${esc(info.body)}</p>`:''}<div class="rt-matching-actions">${info.count?action('요청 내용','open-matching','rt-inline-action',`data-id="${esc(r.id)}" data-route="requested"`):''}${action((info.count?`제안 ${info.count}개 보기`:info.cta)+' '+icon('chevronRight',16),'open-matching','rt-inline-action',`data-id="${esc(r.id)}" data-route="${route}"`)}${info.kind==='closed'?action('새 여행 요청하기','guides-tab','rt-inline-action','data-id="discover"'):''}</div></article>`;}).join('');}

function ownsMateBooking(b){return (b.guideId||'mina')==='mina'&&(mateApplication().status==='approved'||JSON.parse(localStorage.getItem('reeltrip-prototype-access-v1')||'{}').profile==='guide');}
function pendingRefund(b){return ['review','needs_info','approved','processing','failed'].includes(b.refundStatus);}

function adminFacts(rows){
 return `<dl class="rt-admin-info-grid">${rows.map(([label,value,wide])=>`<div class="rt-admin-info-row${wide?' rt-admin-info-row--wide':''}"><dt>${esc(label)}</dt><dd>${esc(value==null||value===''?'—':value)}</dd></div>`).join('')}</dl>`;
}
function bookingActionPanel(heading,form,opened=false,status=''){
 return `<details class="card rt-admin-panel rt-admin-disclosure"${opened?' open':''}><summary><strong>${heading}</strong>${status?`<span class="rt-admin-action-state">${status}</span>`:''}${icon('chevronDown',18)}</summary>${form}</details>`;
}
function awaitingGuaranteedRefund(b){return guaranteedFeeRefund(b)&&['review','needs_info'].includes(b.refundStatus);}
function bookingDetailSummary(b){
 const feeStatus=({paid:'결제 완료',pending:'결제 대기',failed:'결제 실패',void:'결제 취소'})[b.feeStatus]||'—';
 const period=b.date&&b.endDate&&b.endDate!==b.date?`${b.date} ~ ${b.endDate}`:b.date;
 let refundState=refundLabel(b.refundStatus);
 if(b.status==='cancelled'){
  if(b.refundStatus==='not_eligible'||(!hasPaidFee(b)&&(!b.refundStatus||b.refundStatus==='none')))refundState=`환불 없음 · ${money(0,b)}`;
  else if(awaitingGuaranteedRefund(b))refundState='전액 환불 예정';
  else if(b.refundStatus==='review')refundState='심사 중 · 환불 여부 미확정';
  else if(b.refundStatus==='failed')refundState='환불 실패 · 미환불';
 }
 const rows=[];
 if(b.tripTitle)rows.push(['여행명',b.tripTitle,true]);
 rows.push(['여행자',b.customer],['담당 메이트',b.guide],['여행 일정',period],['시작 시각',b.time],['여행 인원',b.party],['여행비 (현장 현금 지급)',b.amount==null?'—':money(b.amount,b)],['메이트 매칭 수수료',b.feeAmount==null?'—':money(b.feeAmount,b)],['납부한 매칭 수수료',b.feeStatus==='paid'&&b.feeAmount==null?'—':money(b.feeStatus==='paid'?b.feeAmount:0,b)],['수수료 결제 상태',feeStatus],['수수료 반환 상태',refundState]);
 if(b.cancelReason)rows.push(['취소 사유',b.cancelReason,true]);
 if(b.refundStatus==='completed'&&b.refundAmount!=null)rows.push(['환불 금액',money(b.refundAmount,b)]);
 if(b.refundReference)rows.push(['PG 취소 확인 번호',b.refundReference,true]);
 return `<section class="card pad rt-admin-panel"><header class="rt-admin-info-heading"><h2>${esc(bookingReferenceLabel(b))}</h2>${mateStatusChip(adminBookingStatus(b.status))}</header>${adminFacts(rows)}</section>`;
}
function caseHistory(entries,describe){
 if(!entries?.length)return '';
 return `<section class="card pad rt-admin-panel"><h2>처리 이력</h2><ol class="rt-admin-history">${[...entries].reverse().map(entry=>`<li><div><strong>${esc(describe(entry))}</strong><time>${esc(chatTime(entry.at))}</time></div><p>${esc(entry.note||entry.reason||'')}</p>${entry.reply?`<h3>문의자 답변</h3><p>${esc(entry.reply)}</p><small>${entry.replySent?'이메일 안내 완료':'답변 초안'} · ${esc(entry.replyEmail||'')}</small>`:''}${entry.replySent&&!entry.reply?`<small>이메일 안내 완료 · ${esc(entry.replyEmail||'')}</small>`:''}${entry.evidenceDate?`<small>자료 접수 완료일 · ${esc(entry.evidenceDate)}</small>`:''}${entry.reference?`<small>PG 취소 확인 번호 · ${esc(entry.reference)}</small>`:''}</li>`).join('')}</ol></section>`;
}
function hasPaidFee(b){return b.feeStatus==='paid'&&Number.isFinite(b.feeAmount)&&b.feeAmount>0&&b.feeAmount<=100000000&&roundMoney(b.feeAmount,b)===b.feeAmount;}
function refundWithCancellation(b,reason){return b.status==='confirmed'&&hasPaidFee(b)&&['customer','no_show'].includes(reason);}
function cancellationRefundTerms(b,reason){
 if(!hasPaidFee(b)||reason==='guide')return {outcome:`환불 없음 · ${money(0,b)}`,button:'환불 없이 예약 취소'};
 if(!reason)return {outcome:'취소 구분을 선택해 주세요.',button:'예약 취소'};
 if(refundWithCancellation(b,reason))return {outcome:`전액 환불 예정 · ${money(b.feeAmount,b)}`,button:'예약 취소 및 환불'};
 return {outcome:`심사 후 결정 · 승인 시 ${money(b.feeAmount,b)} 전액 환불`,button:'예약 취소 및 환불 심사 접수'};
}
function cancellationRefundField(terms){
 return `<p class="rt-admin-amount"><span>매칭 수수료 환불 여부</span><strong data-refund-outcome aria-live="polite">${esc(terms.outcome)}</strong></p>`;
}
function updateCancellationRefund(control){
 const form=control.form;
 const b=allBookings().find(row=>row.id===form.elements.bookingId.value);
 if(!b)return;
 const terms=cancellationRefundTerms(b,control.value);
 form.querySelector('[data-refund-outcome]').textContent=terms.outcome;
 form.querySelector('button[type="submit"]').textContent=terms.button;
}
function guaranteedFeeRefund(b){
 return b.status==='cancelled'&&(['customer','no_show'].includes(b.cancelCategory)||(!b.cancelCategory&&(b.cancelActor==='customer'||b.refundReason==='traveler_cancel')));
}
function canRequestFeeRefund(b){
 if(!['cancelled','completed'].includes(b.status)||!hasPaidFee(b))return false;
 return ['approved','failed','processing'].includes(b.refundStatus)||(guaranteedFeeRefund(b)&&!['completed','not_eligible'].includes(b.refundStatus));
}
function refundReviewOptions(b){
 if(!hasPaidFee(b)||!['cancelled','completed'].includes(b.status)||guaranteedFeeRefund(b))return [];
 if(!['review','needs_info'].includes(b.refundStatus))return [];
 return ['not_eligible','approved'];
}
function refundActionLabel(decision){
 return ({approved:'전액 환불',not_eligible:'환불 불가'})[decision];
}
function bookingCaseControls(b){
 const choices=refundReviewOptions(b),disputed=b.disputeStatus==='open';
 const idField=`<input type="hidden" name="bookingId" value="${esc(b.id)}">`;
 const note='<label>처리 사유<textarea name="note" required maxlength="1000" rows="3"></textarea></label>';
 const review=choices.length?bookingActionPanel('수수료 반환 심사',`<form class="rt-admin-action-form" id="operations-booking-form-review-${esc(b.id)}">${idField}<input type="hidden" name="operation" value="refund_review"><input type="hidden" name="previous" value="${esc(b.refundStatus)}">${note}<div class="buttons">${choices.map(value=>`<button type="submit" name="decision" value="${value}" class="${value==='not_eligible'?'btn secondary':'btn'}">${refundActionLabel(value)}</button>`).join('')}</div></form>`,true,refundLabel(b.refundStatus)):'';
 const inquiry=disputed&&b.disputeTicketId?state.tickets.find(t=>t.id===b.disputeTicketId):null;
 const source=inquiry?`<a class="textbtn" href="#admin-support?record=${encodeURIComponent(inquiry.id)}">관련 문의 보기 · ${esc(ticketReferenceLabel(inquiry))}</a>`:'';
 const dispute=disputed?bookingActionPanel('운영 확인 중',`<form class="rt-admin-action-form" id="operations-booking-form-dispute-${esc(b.id)}">${idField}<input type="hidden" name="operation" value="close_dispute"><input type="hidden" name="expectedDisputeAt" value="${esc(b.disputeOpenedAt||0)}">${source}${note}<button class="btn secondary" type="submit">운영 확인 완료</button></form>`,true):'';
 return {review,dispute};
}
function bookingOperationLabel(operation,decision){
 return ({cancel:'예약 취소',refund:'매칭 수수료 전액 환불',refund_failed:'수수료 환불 실패',open_dispute:'운영 확인 대상으로 등록',close_dispute:'운영 확인 완료',refund_review:refundLabel(decision)})[operation];
}
function operationsBookingForm(b){
 const cancellable=['confirmed','awaiting_mate_fee'].includes(b.status);

 const formStart=`<form class="rt-admin-action-form" id="operations-booking-form-${esc(b.id)}"><input type="hidden" name="bookingId" value="${esc(b.id)}"><input type="hidden" name="expectedStatus" value="${esc(b.status)}"><input type="hidden" name="expectedFee" value="${esc(b.feeStatus||'')}">`;
 let actionPanel='';
 if(cancellable){
  const terms=cancellationRefundTerms(b,'');
  actionPanel=bookingActionPanel('예약 취소',`${formStart}<input type="hidden" name="operation" value="cancel"><label>취소 구분<select name="reasonCode" required><option value="">선택해 주세요</option><option value="customer">여행자 취소</option><option value="guide">메이트 귀책</option><option value="exception">사고·질병·악천후</option>${b.status==='confirmed'?'<option value="no_show">여행자 노쇼·지각 후 미도착 확인</option><option value="interrupted">여행 도중 중단</option>':''}</select></label>${cancellationRefundField(terms)}<label>취소 사유<textarea name="note" required maxlength="1000" rows="3"></textarea></label><button class="btn danger" type="submit">${terms.button}</button></form>`);
 }else if(canRequestFeeRefund(b)){
  const refundAction=b.refundStatus==='failed'?'환불 재시도':'전액 환불';
  actionPanel=bookingActionPanel(refundAction,`${formStart}<input type="hidden" name="operation" value="refund"><p class="rt-admin-amount">전액 반환 금액 <strong>${money(b.feeAmount,b)}</strong></p><label>처리 사유<textarea name="note" required maxlength="1000" rows="3"></textarea></label><button class="btn" type="submit">${refundAction}</button></form>`,true);
 }
 const controls=bookingCaseControls(b);
 return `${bookingDetailSummary(b)}${controls.review}${actionPanel}${controls.dispute}${caseHistory(b.operationsLog,entry=>bookingOperationLabel(entry.operation,entry.refundStatus))}`;
}

function refundLabel(v){return ({none:'해당 없음',review:'검토 중',needs_info:'보완 요청',approved:'반환 승인',processing:'반환 처리 중',failed:'환불 실패',completed:'반환 완료',not_eligible:'반환 대상 아님'})[v]||'해당 없음';}
function restoreSharedState(raw,force=false){
 if(!raw||!force&&raw===lastSavedState||comparison||window.ReelStatePreview)return false;
 try{
  const saved=JSON.parse(raw);
  if(!Array.isArray(saved?.places)||!Array.isArray(saved.board))return false;
  state={...initial(),...saved};lastSavedState=raw;window.ReelPlaceAPI?.restore(state);return true;
 }catch{return false;}
}
function saveOperationsRecord(){
 if(save()!==false)return true;
 try{restoreSharedState(localStorage.getItem(key),true);}catch{}return false;
}
// The handoff flow uses an in-memory PG result. Production resolves this on the server against the original payment.
function localFeeRefundResult(b){
 if(window.ReelStatePreview?.fixture?.firstRefundFails&&b.refundStatus!=='failed')return null;
 return {amount:b.feeAmount,reference:'RF-'+bookingReference(b)};
}
function applyFeeRefundResult(b,note){
 const result=localFeeRefundResult(b),at=Date.now();
 const success=result?.amount===b.feeAmount&&!!result.reference;
 b.refundStatus=success?'completed':'failed';
 const entry={at,operation:success?'refund':'refund_failed',note,refundStatus:b.refundStatus,bookingStatus:b.status};
 if(success){
  b.refundAmount=result.amount;b.refundReference=result.reference;b.refundedAt=at;
  entry.amount=result.amount;entry.reference=result.reference;
  recordBookingNotice('refunded',b,['guide']);
 }
 (b.operationsLog||=[]).push(entry);
}
function saveOperationsBooking(d){
 if(!window.ReelAccess.isAdmin)return false;
 const b=allBookings().find(x=>x.id===d.bookingId),note=String(d.note||'').trim();
 if(!b||!note||note.length>1000||d.expectedStatus&&d.expectedStatus!==b.status||d.expectedFee&&d.expectedFee!==b.feeStatus)return false;
 const combined=d.operation==='cancel'&&refundWithCancellation(b,d.reasonCode);
 if(d.expectedRefundAmount!==undefined&&(!hasPaidFee(b)||Number(d.expectedRefundAmount)!==b.feeAmount))return false;
 if(d.expectedRefundStatus!==undefined&&(b.refundStatus||'none')!==d.expectedRefundStatus)return false;
 if(d.operation==='cancel'){
  if(!['confirmed','awaiting_mate_fee'].includes(b.status)||b.refundStatus==='completed'||!['customer','guide','exception','no_show','interrupted'].includes(d.reasonCode)||(['no_show','interrupted'].includes(d.reasonCode)&&b.status!=='confirmed'))return false;
  if(b.status==='awaiting_mate_fee'&&d.reasonCode==='guide'){
   const context=matchingContexts().find(x=>x.booking?.id===b.id);
   if(context){
    const active=state.request?.id;activateMatching(context.request.id,false);
    (b.operationsLog||=[]).push({at:Date.now(),operation:'cancel',note,refundStatus:'none',bookingStatus:'cancelled'});
    releaseMateSelection('declined',note);
    if(active&&active!==context.request.id)activateMatching(active,false);
    return saveOperationsRecord();
   }
  }
  if(b.status==='confirmed')recordBookingNotice('cancelled',b,['customer','guide']);
  b.status='cancelled';b.cancelActor=['customer','guide'].includes(d.reasonCode)?d.reasonCode:'operations';b.cancelCategory=d.reasonCode;b.cancelledAt=Date.now();b.cancelReason=note;
  const paid=b.feeStatus==='paid',eligible=d.reasonCode!=='guide';
  b.refundStatus=paid&&b.feeAmount>0?(eligible?'review':'not_eligible'):'none';b.refundRequestedAmount=paid&&eligible?b.feeAmount:0;
  if(paid&&b.feeAmount>0&&eligible)b.refundRequestedAt=Date.now();if(!paid)b.feeStatus='void';
  for(const x of matchingContexts())if(x.request.id===b.requestId)x.request.status='cancelled';
 }else if(d.operation==='refund'){
  if(!canRequestFeeRefund(b))return false;
  applyFeeRefundResult(b,note);
  return saveOperationsRecord();
 }else if(d.operation==='refund_review'){
  if((b.refundStatus||'none')!==d.previous||!refundReviewOptions(b).includes(d.decision))return false;
  b.refundStatus=d.decision;b.refundDecisionReason=note;b.refundReviewedAt=Date.now();
  if(!b.refundRequestedAt)b.refundRequestedAt=b.refundReviewedAt;
 }else if(d.operation==='close_dispute'){
  if(b.disputeStatus!=='open'||(d.expectedDisputeAt!==undefined&&String(b.disputeOpenedAt||0)!==String(d.expectedDisputeAt)))return false;
  b.disputeStatus='closed';
 }else return false;
 b.operationsLog=b.operationsLog||[];b.operationsLog.push({at:Date.now(),operation:d.operation,note,refundStatus:b.refundStatus,amount:b.refundAmount||0,reference:b.refundReference||'',bookingStatus:b.status});
 if(combined||(d.operation==='refund_review'&&d.decision==='approved'))applyFeeRefundResult(b,note);
 syncConversations();return saveOperationsRecord();
}
function confirmOperationsBooking(d){
 if(!window.ReelAccess.isAdmin)return;
 const b=allBookings().find(x=>x.id===d.bookingId);
 if(!b)return;
 const combined=d.operation==='cancel'&&refundWithCancellation(b,d.reasonCode);
 const reviewing=d.operation==='refund_review';
 if(reviewing&&!refundReviewOptions(b).includes(d.decision))return;
 const refund=combined||d.operation==='refund'||(reviewing&&d.decision==='approved');
 const terms=d.operation==='cancel'?cancellationRefundTerms(b,d.reasonCode):null;
 const actionLabel=terms?.button||(reviewing?refundActionLabel(d.decision):d.operation==='refund'?'전액 환불':bookingOperationLabel(d.operation,d.decision));
 if(!actionLabel)return;
 const heading=combined?'예약을 취소하고 수수료를 환불할까요?':terms?'예약을 취소할까요?':refund?'매칭 수수료를 환불할까요?':actionLabel;
 let message=esc(d.note);
 if(refund)message='메이트가 결제한 매칭 수수료 전액을 원래 결제수단으로 환불합니다.';
 else if(reviewing)message='환불액은 0원입니다. 결정 사유는 메이트에게 이메일로 안내해 주세요.';
 else if(d.operation==='cancel'){
  if(!hasPaidFee(b))message='예약을 취소합니다. 환불할 수수료가 없습니다.';
  else if(d.reasonCode==='guide')message='예약을 취소합니다. 메이트 귀책으로 수수료는 반환하지 않아요.';
  else message='예약을 취소하고 반환 심사로 접수합니다. 심사에서 전액 환불을 선택하면 원래 결제수단으로 환불합니다.';
 }
 const values={...d,expectedRefundStatus:b.refundStatus||'none'};
 if(refund)values.expectedRefundAmount=b.feeAmount;
 modal(`<form id="operations-booking-confirm-form"><h2>${heading}</h2><p>${esc(bookingReferenceLabel(b))}</p><p>${message}</p>${terms?cancellationRefundField(terms):refund?`<p class="rt-admin-amount">전액 반환 금액 <strong>${money(b.feeAmount,b)}</strong></p>`:''}${Object.entries(values).map(([key,value])=>`<input type="hidden" name="${esc(key)}" value="${esc(value)}">`).join('')}<div class="buttons">${action('취소','close','secondary')}<button class="btn" type="submit">${actionLabel}</button></div><p class="error" id="operations-booking-error" role="alert"></p></form>`);
}


function proposals(){if(!Array.isArray(state.proposals))state.proposals=state.quote?[{...state.quote,guideId:state.quote.guideId||'mina'}]:[];return state.proposals;}
function ensureDays(){if(!state.days?.length){state.days=[{date:state.date,time:state.time,ids:[...state.board],durations:{}}];state.day=0;}state.day=state.day||0;}
function stashDay(){ensureDays();state.days[state.day]={...state.days[state.day],date:state.date,time:state.time,ids:[...state.board],durations:Object.fromEntries(state.board.map(id=>[id,place(id)?.duration||45]))};}
function switchDay(n){stashDay();state.day=n;const d=state.days[n];state.board=[...d.ids];state.date=d.date;state.time=d.time;for(const [id,v] of Object.entries(d.durations||{})){const p=place(id);if(p)p.duration=v;}state.focus=null;save();render();}
function dayTabs(){ensureDays();return `<div class="day-tabs rt-filter-chips" aria-label="여행 날짜">${state.days.map((d,i)=>`<button data-action="day" data-value="${i}" aria-pressed="${state.day===i}" class="${state.day===i?'active':''}">${i+1}일차<small>${esc(d.date.slice(5))}</small></button>`).join('')}<button data-action="add-day" ${state.days.length>=7?'disabled':''} aria-label="여행 날짜 추가">${icon('plus',20)} 날짜</button></div>`;}
const tripFields=['destinationId','country','timeZone','currency','title','date','time','party','days','day','board','must','saved'];
function tripSnapshot(){return Object.fromEntries(tripFields.map(k=>[k,JSON.parse(JSON.stringify(state[k]??(k==='must'?[]:null)))]));}
function stashTrip(){
 if(Array.isArray(state.trips)&&!state.activeTripId)return;
 if(!Array.isArray(state.trips))state.trips=[];
 if(!state.activeTripId)state.activeTripId='trip-legacy';
 const record={id:state.activeTripId,...tripSnapshot()},index=state.trips.findIndex(t=>t.id===record.id);
 if(index<0)state.trips.push(record);else state.trips[index]=record;
 if(state.request&&!state.request.tripId&&state.request.requestType!=='free')state.request.tripId=state.activeTripId;
}
function selectTrip(id){
 stashDay();stashTrip();const trip=state.trips.find(t=>t.id===id);if(!trip)return false;
 for(const k of tripFields)state[k]=JSON.parse(JSON.stringify(trip[k]??destinationMeta(trip.destinationId)[k]??null));state.activeTripId=id;state.focus=null;
 for(const [placeId,n] of Object.entries(state.days[state.day]?.durations||{})){const p=place(placeId);if(p)p.duration=n;}
 save();return true;
}
function createTrip(d){
 const name=String(d.title||'').trim(),count=Number(d.dayCount);
 if((d.destinationId!==undefined&&!destinations[d.destinationId])||!name||name.length>70||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||!Number.isFinite(Date.parse(d.date+'T12:00:00Z'))||dateAfter(d.date,0)!==d.date||!Number.isInteger(count)||count<1||count>7)return false;
 stashDay();stashTrip();let id='trip-'+Date.now();while(state.trips.some(t=>t.id===id))id+='-new';
 Object.assign(state,destinationMeta(d.destinationId||'seoul'));state.activeTripId=id;state.title=name;state.date=d.date;state.time='10:00';state.party=2;state.day=0;state.board=[];state.must=[];state.saved=false;state.focus=null;
 state.days=Array.from({length:count},(_,i)=>({date:dateAfter(d.date,i),time:'10:00',ids:[],durations:{}}));save();return true;
}
function deleteTrip(id){
 if(isGuest()||!id||!state.trips?.some(t=>t.id===id))return false;
 stashDay();stashTrip();
 state.trips=state.trips.filter(t=>t.id!==id);
 if(state.activeTripId===id){
  state.activeTripId=null;state.focus=null;
  if(state.trips.length)selectTrip(state.trips[0].id);
  else{const defaults=initial();for(const k of tripFields)state[k]=defaults[k];state.board=[];state.must=[];state.days=[];state.day=0;ensureDays();}
 }
 save();return true;
}
function deleteTripDialog(id){
 const trip=state.trips?.find(t=>t.id===id);if(!trip)return;
 modal(`<h2>여행을 삭제할까요?</h2><p><strong>${esc(trip.title)}</strong></p><p>이 여행의 일정은 삭제되며 되돌릴 수 없어요. 저장한 장소와 메이트 요청·예약 기록은 유지돼요. 예약 취소는 예약 상세에서 진행해 주세요.</p><div class="buttons">${action('취소','close','secondary')}${action('여행 삭제','confirm-delete-trip','danger',`data-id="${esc(id)}"`)}</div>`);
}
const tripToday=()=>localDay(typeof tripDraft!=='undefined'&&tripDraft?.destinationId?destinationMeta(tripDraft.destinationId):state);
let tripDraft=null;
function tripRangeDays(start,end){if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!/^\d{4}-\d{2}-\d{2}$/.test(end||''))return 0;const a=Date.parse(start+'T12:00:00Z'),b=Date.parse(end+'T12:00:00Z');if(!Number.isFinite(a)||!Number.isFinite(b)||dateAfter(start,0)!==start||dateAfter(end,0)!==end)return 0;const n=Math.round((b-a)/86400000)+1;return n>=1&&n<=7?n:0;}
function chooseTripDate(date){
 if(!tripDraft||!tripRangeDays(date,date)||date<tripToday())return false;
 tripDraft.error='';
 if(!tripDraft.start||tripDraft.end||date<tripDraft.start){tripDraft.start=date;tripDraft.end='';return true;}
 if(!tripRangeDays(tripDraft.start,date)){tripDraft.error='여행은 최대 7일까지 선택할 수 있어요.';return false;}
 tripDraft.end=date;return true;
}
function tripCalendarMonth(offset){
 const today=tripToday(),base=new Date(today.slice(0,7)+'-01T12:00:00Z');base.setUTCMonth(base.getUTCMonth()+offset);
 const year=base.getUTCFullYear(),month=base.getUTCMonth(),first=base.getUTCDay(),count=new Date(Date.UTC(year,month+1,0)).getUTCDate(),locale=document.documentElement.lang==='en'?'en-US':'ko-KR';
 const heading=base.toLocaleDateString(locale,{year:'numeric',month:'long',timeZone:'UTC'});
 const week=Array.from({length:7},(_,i)=>new Date(Date.UTC(2026,10,1+i)).toLocaleDateString(locale,{weekday:'short',timeZone:'UTC'}));
 return `<section class="trip-calendar-month"><h3>${esc(heading)}</h3><div class="trip-calendar-week" aria-hidden="true">${week.map(d=>`<span>${d}</span>`).join('')}</div><div class="trip-calendar-grid">${'<span></span>'.repeat(first)}${Array.from({length:count},(_,i)=>{const date=`${year}-${String(month+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,edge=date===tripDraft.start||date===tripDraft.end,inside=tripDraft.end&&date>tripDraft.start&&date<tripDraft.end;return `<button type="button" class="trip-calendar-day ${edge?'range-edge':''} ${inside?'in-range':''} ${date===today?'is-today':''}" data-action="trip-date" data-value="${date}" aria-label="${date}" aria-pressed="${Boolean(edge||inside)}" ${date===today?'aria-current="date"':''} ${date<today?'disabled':''}><span>${i+1}</span><small>${date===tripDraft.start?'시작':date===tripDraft.end?'종료':date===today?'오늘':'&nbsp;'}</small></button>`;}).join('')}</div></section>`;
}
function renderTripCalendar(){
 const scroll=$('#trip-calendar-scroll')?.scrollTop||0,n=tripRangeDays(tripDraft.start,tripDraft.end);
 modal(`<div class="trip-calendar-shell"><header class="trip-calendar-header"><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button><h2>여행 일정 만들기</h2><p>시작일과 종료일을 선택해 주세요.</p></header><div class="trip-calendar-scroll" id="trip-calendar-scroll">${Array.from({length:tripDraft.months},(_,i)=>tripCalendarMonth(i)).join('')}<button type="button" class="btn secondary" data-action="trip-more-months">다음 달 더 보기</button></div><footer class="trip-calendar-footer"><div class="trip-date-summary"><span>시작일<strong>${tripDraft.start||'날짜 선택'}</strong></span><span aria-hidden="true">${icon('arrowRight')}</span><span>종료일<strong>${tripDraft.end||'날짜 선택'}</strong></span></div><p class="hint" role="status">${tripDraft.error||(n?tripLength(n):tripDraft.start?'종료일을 선택해 주세요. 당일 여행은 같은 날짜를 한 번 더 눌러주세요.':'최대 7일까지 선택할 수 있어요.')}</p><button type="button" class="btn" data-action="trip-dates-next" ${n?'':'disabled'}>이 날짜로 계속</button></footer></div>`,'trip-calendar');
 $('#trip-calendar-scroll').scrollTop=scroll;
}
function newTripDialog(){tripDraft={start:'',end:'',months:12,title:'',error:''};renderTripCalendar();}
function tripDetailsDialog(){const n=tripRangeDays(tripDraft?.start,tripDraft?.end);if(!n)return;modal(`<form id="new-trip-form"><h2>새 여행 만들기</h2><p>${esc(tripDraft.start)} → ${esc(tripDraft.end)} · ${tripLength(n)}</p><button type="button" class="textbtn" data-action="trip-dates-back">날짜 다시 선택</button>${destinationFields(tripDraft.destinationId||'seoul','new-trip-destination')}<label>여행 이름<input name="title" required maxlength="70" value="${esc(tripDraft.title)}" placeholder="예: 부산 주말 여행"></label><p id="new-trip-error" class="error" role="alert"></p><div class="buttons"><button class="btn" type="submit">여행 만들기</button>${action('취소','close','secondary')}</div></form>`);}

function tripDetailRoute(){return 'trips?view=detail&id='+encodeURIComponent(state.activeTripId||'trip-legacy');}
function isTripDetail(){return location.hash.split('?')[0]==='#planner'||current()==='trips'&&new URLSearchParams(location.hash.split('?')[1]||'').get('view')==='detail';}
const save=()=>{if(isGuest())return;ensureBookingReferences();ensureTicketReferences();libraryIds();stashDay();stashTrip();stashMatching();if(comparison)return;try{const raw=JSON.stringify(state,window.ReelPlaceAPI?.replacer);localStorage.setItem(key,raw);lastSavedState=raw;storageWarning=false;return true;}catch{storageWarning=true;toast('변경 내용을 저장하지 못했어요. 다시 시도해 주세요.');return false;}};
const screens=window.REEL_SCREENS.filter(s=>s.both||guided).map(s=>({...s}));
const byRoute=r=>screens.find(s=>s.route===r);
// B-27 remains reserved; its retired place-review route opens operations home.
const legacyRoutes={'admin-places':'admin',planner:'trips',review:'booking',upcoming:'booking','guide-calendar':'guide-activity','guide-earnings':'guide-fee'};
const current=()=>{const route=location.hash.slice(1).split('?')[0]||'home';return legacyRoutes[route]||route;};
const place=id=>state.places.find(p=>p.id===id);
const guide=()=>state.guide==='jun'?{name:'준',initial:'준',field:'동네 맛집과 숨은 골목',area:'안국'}:{name:'미나',initial:'미',field:'디자인, 카페와 동네 상점',area:'성수'};
const statusLabel=s=>({awaiting_mate_fee:'메이트 확정 대기',matching:'메이트 확정 대기',requested:'응답 대기',quoted:'제안 도착',booked:'예약 확정',withdrawn:'철회',declined:'거절',confirmed:'예약 확정',completed:'여행 완료',cancelled:'취소 완료',pending:'심사 대기',approved:'승인',needs_info:'보완 요청',open:'접수',resolved:'처리 완료'})[s]||s;
let timer,toastTimer,feeExpiryTimer,previewExtractionStarted=false;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
function go(r){if(location.hash.slice(1)===r)render();else location.hash=r;}
function btn(label,route,kind=''){return `<a class="btn ${kind}" href="#${route}">${label}</a>`;}
function action(label,name,kind='',extra=''){return `<button class="btn ${kind}" data-action="${name}" ${extra}>${label}</button>`;}
function chip(t,active=false,attr=''){return `<button class="chip rt-filter-chip ${active?'active':''}" ${attr}>${t}</button>`;}
function taskGroup(label,content,kind='neutral',hint=''){return `<section class="task-group ${kind}"><h3 class="task-group-title">${label}</h3>${hint?`<p class="task-group-hint">${hint}</p>`:''}<div class="task-group-content">${content}</div></section>`;}
function title(k,h,p='',buttons=''){return `<div class="pagehead"><div>${k?`<div class="eyebrow">${k}</div>`:''}<h1>${h}</h1>${p?`<p class="muted">${p}</p>`:''}</div><div class="buttons">${buttons}</div></div>`;}
function steps(n){return `<div class="steps">${['여행 요청','메이트 제안','예약 요청','메이트 확정'].map((t,i)=>`<span class="${i===n?'current':''}"><b>${i+1}</b>${t}</span>`).join('')}</div>`;}
function empty(h,p,link='home',label='영상으로 시작하기',visual=''){return `<div class="empty">${visual}<div class="eyebrow">새로운 발견의 시작</div><h2>${h}</h2><p class="muted">${p}</p><div class="buttons">${btn(label,link)}</div></div>`;}
function icon(name,size=24){const shapes={star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',chevronDown:'<path d="m6 9 6 6 6-6"/>',arrowUp:'<path d="M12 20V4m-6 6 6-6 6 6"/>',arrowDown:'<path d="M12 4v16m-6-6 6 6 6-6"/>',arrowRight:'<path d="M4 12h16m-6-6 6 6-6 6"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="m4 16-1 5 5-1L21 7l-4-4L4 16ZM14 6l4 4"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="5" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8 11 7-4m-7 6 7 4"/>',local:'<path d="M16.5 10c0 4-5.5 8-5.5 8S5.5 14 5.5 10a5.5 5.5 0 1 1 11 0Z"/><circle cx="11" cy="10" r="1.8"/><path d="m19 3 .7 2.3L22 6l-2.3.7L19 9l-.7-2.3L16 6l2.3-.7Z"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',warning:'<rect x="4" y="3" width="16" height="18" rx="4"/><path d="M12 7v6m0 4h.01"/>',location:'<path d="M17 10c0 4-5 8-5 8s-5-4-5-8a5 5 0 1 1 10 0Z"/><circle cx="12" cy="10" r="1.5"/><path d="M6 16H4l-2 5h20l-2-5h-2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',chevronLeft:'<path d="m15 5-7 7 7 7"/>',chevronRight:'<path d="m9 5 7 7-7 7"/>',external:'<path d="M7 17 17 7M7 7h10v10"/>',check:'<path d="m5 12 4 4L19 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',calendar:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16M9 15h6"/>',messages:'<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 8h8M8 12h5"/>',camera:'<path d="M4 6h4l2-3h4l2 3h4a1 1 0 0 1 1 1v13H3V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',settings:'<path d="m9 3-1 3-3 1v4l2 2-1 3 3 2 3-1 3 1 3-2-1-3 2-2V7l-3-1-1-3Z"/><circle cx="12" cy="11" r="3"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',board:'<path d="M6 3h12v18l-6-4-6 4Z"/>',guides:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',trips:'<rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 6V3h8v3M9 10v7m6-7v7"/>',account:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',park:'<path d="m12 2 6 8h-3l5 7h-6v5h-4v-5H4l5-7H6Z"/>',cafe:'<path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm13 1h2a3 3 0 1 1 0 6h-2M8 2v3m5-3v3M3 22h16"/>',shop:'<path d="M4 7h16l1 14H3ZM8 8V6a4 4 0 0 1 8 0v2"/>',food:'<path d="M5 2v7m3-7v7m-6-7v7a3 3 0 0 0 6 0M5 12v10M19 2c-4 4-5 8-1 10h2V2Zm1 10v10"/>',all:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',link:'<path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'};return `<svg class="rt-icon" style="--rt-icon-size:${size}px" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]||shapes.all}</svg>`;}
function art(type){
 const names={park:'서울숲의 초록 풍경',cafe:'성수동 카페 외관',shop:'성수동 카메라 상점',food:'광장시장 전과 먹거리'};
 if(!names[type])return `<div class="photo-placeholder">${icon('board')}<span>사진 준비 중</span></div>`;
 return `<img class="travel-photo photo-${type}" src="../assets/photos/${type}.jpg" alt="${names[type]} · 실제 촬영 사진" loading="lazy" decoding="async" width="960" height="720">`;
}
function placeArt(p){const url=window.ReelPlaceAPI?.safeURL(p.photoURL);if(!url)return art(p.source||window.REEL_MAPS_CONFIG?.apiKey?undefined:p.photo);return `<span class="provider-photo ${p.source==='tourism'?'tourism-photo':''}"><img class="travel-photo" src="${esc(url)}" alt="${esc(p.name)}" loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin"><small>${esc(p.source==='google'?'Google Maps · '+(p.photoAuthors||[]).map(a=>a.name).join(', '):'한국관광공사')}</small></span>`;}
function providerCredits(){if(!['manual','results','board','trips','planner','request','requested','quote','booking','chat'].includes(current()))return '';const places=state.places.filter(p=>p.source&&libraryIds().includes(p.id));if(!places.length)return '';return `<details class="provider-credits"><summary>장소·사진 출처</summary>${places.map(p=>`<p><strong>${esc(p.name)}</strong> · ${p.source==='google'?'Google Maps':'한국관광공사'} ${(p.photoAuthors||[]).concat(p.attributions||[]).map(a=>a.url?`<a href="${esc(window.ReelPlaceAPI.safeURL(a.url))}" target="_blank" rel="noopener noreferrer">${esc(a.name)}</a>`:esc(a.name)).join(', ')} ${p.googleMapsURI?`<a href="${esc(p.googleMapsURI)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>`:''}</p>`).join('')}</details>`;}
let placeSearchResults=[],placeSearchVersion=0,placeSelectionVersion=0,placePickerTab='search',placePickerQuery='',placePickerStatus='',placePickerSelected='';
let pendingAPIPlace=null;
function resolvePlace(id,fromTrip=false){const p=place(id);if(!p)return;placePickerQuery=p.ko||p.name;placePickerTab='search';placeSearchResults=[];placePickerSelected='';pendingAPIPlace=null;placePickerStatus='검색 결과에서 이름과 주소를 확인하고 선택해 주세요.';$('#dialog').close();go('manual?resolve='+encodeURIComponent(id)+(fromTrip?'&from=trips':''));}
function resolvingPlace(){return new URLSearchParams(location.hash.split('?')[1]||'').get('resolve');}
function pickerPlaces(){return placePickerTab==='saved'?libraryIds().map(place).filter(p=>p&&(p.destinationId||'seoul')===(state.destinationId||'seoul')):placeSearchResults;}
function googleRegistered(p){return p?.source==='google'&&typeof p.placeId==='string'&&Boolean(p.placeId.trim())&&!p.demoCoordinates&&!p.demoPreview;}
function pinEligible(p){return googleRegistered(p)&&window.ReelGoogleMap.valid(p);}
function saveSelectedPlaces(ids){if(!ids.length)return false;const unresolved=ids.find(id=>!pinEligible(place(id)));if(unresolved){resolvePlace(unresolved);return false;}state.library=[...new Set([...libraryIds(),...ids])];save();return true;}
function placeSearchForm(){return `<section class="place-map-picker"><form id="place-search-form" class="place-map-search"><label class="sr-only" for="map-place-query">장소 이름 또는 지역</label><input id="map-place-query" name="query" required minlength="2" maxlength="120" value="${esc(placePickerQuery)}" placeholder="관광지·맛집·숙소 검색"><button type="submit" class="btn small">검색</button><input type="hidden" name="provider" value="google"></form><div class="place-picker-map" data-place-picker-map role="region" aria-label="장소 선택 Google 지도"></div><section class="place-picker-sheet"><div class="trip-sheet-handle" aria-hidden="true"></div><div class="place-picker-tabs"><button type="button" data-action="place-picker-tab" data-id="search" aria-pressed="${placePickerTab==='search'}">검색 결과</button><button type="button" data-action="place-picker-tab" data-id="saved" aria-pressed="${placePickerTab==='saved'}">저장한 장소</button></div><p id="place-search-status" role="status">${esc(placePickerStatus)}</p><div id="place-picker-detail" aria-live="polite"></div><div id="place-search-results"></div></section></section>`;}
function renderPickerResults(){const host=$('#place-search-results');if(!host)return;const places=pickerPlaces();host.innerHTML=places.map((p,i)=>`<article class="place-map-row ${p.id===placePickerSelected?'is-selected':''}"><span class="place-map-row-photo">${placeArt(p)}</span><button type="button" class="place-map-row-select" data-action="preview-api-place" data-id="${i}" aria-pressed="${p.id===placePickerSelected}" ><strong>${i+1}. ${esc(p.name)}</strong><span>${esc(p.address)}</span><small>${pinEligible(p)?'지도에서 위치 확인':'눌러서 장소 보기'}</small></button></article>`).join('')||`<div class="place-picker-empty">${placePickerTab==='saved'?'저장한 장소가 없어요.':'장소를 검색하면 지도와 목록에서 확인할 수 있어요.'}</div>`;}
function mountPlacePicker(){renderPickerResults();const places=pickerPlaces();window.ReelGoogleMap.mount($('[data-place-picker-map]'),places.map(p=>pinEligible(p)?p:{...p,lat:null,lng:null}),placePickerSelected,id=>{const index=pickerPlaces().findIndex(p=>p.id===id);previewAPIPlace(index);});}
async function searchPlaces(form,d){window.ReelEnablePlaceSearch?.();const version=++placeSearchVersion,button=form.querySelector('button'),status=$('#place-search-status');placeSelectionVersion++;pendingAPIPlace=null;placePickerSelected='';placePickerQuery=d.query;placePickerTab='search';button.disabled=true;status.textContent='장소를 찾고 있어요…';placeSearchResults=[];$('#place-picker-detail').innerHTML='';mountPlacePicker();
 try{const found=await window.ReelPlaceAPI.search(d.query+' '+destinationName(state),'google');if(version!==placeSearchVersion||!form.isConnected)return;placeSearchResults=found.map(p=>({...p,destinationId:state.destinationId||'seoul'}));placePickerStatus=found.length?'목록이나 핀을 눌러 위치를 확인해 주세요.':'검색 결과가 없어요. 찾으시는 장소를 문의로 남겨 주세요.';}
 catch(error){if(version!==placeSearchVersion||!form.isConnected)return;placePickerStatus='검색 결과를 불러오지 못했어요. 다시 검색하거나 문의를 남겨 주세요.';}finally{button.disabled=false;}
 if(version!==placeSearchVersion||!form.isConnected)return;status.textContent=placePickerStatus;if(!placeSearchResults.length){const link=document.createElement('a');link.href='#support?placeQuery='+encodeURIComponent(placePickerQuery);link.className='btn secondary small';link.textContent='문의 남기기';status.append(document.createElement('br'),link);}document.querySelectorAll('[data-action="place-picker-tab"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===placePickerTab)));mountPlacePicker();}
async function previewAPIPlace(index){const record=pickerPlaces()[index],version=++placeSelectionVersion,route=location.hash;if(!record)return;pendingAPIPlace=null;placePickerSelected=record.id;const host=$('#place-picker-detail');host.innerHTML='<p role="status">장소를 확인하고 있어요…</p>';mountPlacePicker();
 if(!pinEligible(record)){host.innerHTML=`<article class="place-pin-confirm"><div class="place-pin-photo">${placeArt(record)}</div><div><h3>${esc(record.name)}</h3><p>${esc(record.address)}</p><small>${esc(record.type)}</small></div></article>`;return;}
 try{const p=await window.ReelPlaceAPI.details(record);if(version!==placeSelectionVersion||location.hash!==route||!host.isConnected)return;if(!pinEligible(p))throw new Error('coordinates');pendingAPIPlace=p;host.innerHTML=`<article class="place-pin-confirm"><div class="place-pin-photo">${placeArt(p)}</div><div><small>선택한 장소</small><h3>${esc(p.name)}</h3><p>${esc(p.address)}</p>${(p.photoAuthors||[]).concat(p.attributions||[]).map(a=>`<small><a href="${esc(window.ReelPlaceAPI.safeURL(a.url))}" target="_blank" rel="noopener noreferrer">${esc(a.name)}</a></small>`).join('')}</div><button type="button" class="btn" data-action="save-api-place">${addingToTrip()?'이 장소를 일정에 추가':'이 장소 저장'}</button></article>`;host.scrollIntoView?.({behavior:'smooth',block:'nearest'});}
 catch{if(version===placeSelectionVersion&&host.isConnected)host.innerHTML='<p role="alert">장소 정보를 불러오지 못했어요. 다시 선택해 주세요.</p>';}}
function saveAPIPlace(){const p=pendingAPIPlace;if(!p||!pinEligible(p))return;const trip=addingToTrip();if(trip&&state.board.length>=20&&!state.board.includes(p.id)){toast('하루에 20곳까지 담을 수 있어요.');return;}const resolved=resolvingPlace(),existing=place(resolved)||state.places.find(x=>x.source===p.source&&x.placeId===p.placeId)||place(p.id);if(existing)p.id=existing.id;if(existing){delete existing.demoCoordinates;delete existing.locationNote;delete existing.original;Object.assign(existing,{...p,duration:existing.duration});}else state.places.push(p);if(!libraryIds().includes(p.id))state.library.push(p.id);if(trip&&!state.board.includes(p.id)){state.board.push(p.id);state.saved=false;}pendingAPIPlace=null;save();$('#dialog').close();go(trip?tripDetailRoute():'board');}

function reviewMapMode(){return window.REEL_MAPS_CONFIG?.mode==='review'||!window.REEL_MAPS_CONFIG?.apiKey;}
function previewLocation(p){return Boolean(window.ReelStatePreview&&p?.previewDestination&&window.ReelGoogleMap.valid(p));}
function mapPinEligible(p){return pinEligible(p)||previewLocation(p);}
function reviewPosition(p){
 if(previewLocation(p)){
  const points=mapPlaces.filter(x=>previewLocation(x)&&x.previewDestination===p.previewDestination),merc=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
  const xs=points.map(x=>x.lng*Math.PI/180),ys=points.map(x=>merc(x.lat));
  const midX=(Math.min(...xs)+Math.max(...xs))/2,midY=(Math.min(...ys)+Math.max(...ys))/2;
  const scale=Math.min(420/Math.max(.00001,Math.max(...xs)-Math.min(...xs)),260/Math.max(.00001,Math.max(...ys)-Math.min(...ys)));
  return {x:(320+(p.lng*Math.PI/180-midX)*scale)/640*100,y:(245-(merc(p.lat)-midY)*scale)/490*100};
 }
 if(p.source||!window.ReelGoogleMap.valid(p))return null;
 const scale=256*Math.pow(2,16),merc=lat=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
 const x=320+(p.lng-127.044)/360*scale,y=300-(merc(p.lat)-merc(37.5446))/(2*Math.PI)*scale-110;
 return x>25&&x<615&&y>25&&y<420?{x:x/640*100,y:y/490*100}:null;
}
function reviewVisitLines(places){
 const points=places.map(p=>{const pos=reviewPosition(p);return pos?{x:pos.x*6.4,y:Math.max(14,pos.y)*4.9}:null;});
 const segments=points.slice(1).flatMap((to,i)=>{const from=points[i];if(!from||!to)return [];const path=`${from.x},${from.y} ${(from.x+to.x)/2},${(from.y+to.y)/2} ${to.x},${to.y}`;return [`<g data-visit-segment="${esc(places[i].id)}:${esc(places[i+1].id)}"><polyline points="${path}" class="visit-line-halo"/><polyline points="${path}" class="visit-line" marker-mid="url(#visit-arrow)"/></g>`];});
 return `<svg class="review-visit-lines" viewBox="0 0 640 490" aria-label="선택한 장소의 방문 순서 연결선" role="img"><defs><marker id="visit-arrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M1 1L7 4L1 7Z" fill="#7353c7"/></marker></defs>${segments.join('')}</svg>`;
}
function reviewMapImage(places,active,showRoute=true){if(places.some(previewLocation)){const p=places.find(p=>p.id===active)||places[0],query=encodeURIComponent(p.name+' '+p.address);return `<iframe class="rt-google-map-embed" title="${esc(p.name)} · Google Maps" src="https://maps.google.com/maps?q=${query}&z=15&output=embed" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;}return `<div class="review-map-image" role="group" aria-label="실제 Google 지도 캡처 위 장소 사진 핀"><img class="review-map-background" src="../assets/photos/google-seongsu-review.png" width="640" height="600" alt="서울숲과 성수동 Google 지도 캡처. 지도 데이터 ©2026 TMap Mobility. 확대·이동을 지원하지 않는 지도 이미지.">${showRoute?reviewVisitLines(places):''}${places.map((p,i)=>{const pos=reviewPosition(p);return pos?`<button class="review-photo-pin ${current()==='trips'?'rt-map-number-pin':''} ${p.id===active?'active':''}" style="left:${pos.x}%;top:${Math.max(14,pos.y)}%" data-action="focus-place" data-id="${p.id}" aria-label="지도에서 ${esc(p.name)} 선택" aria-pressed="${p.id===active}">${current()==='trips'?'':placeArt(p).replace('loading="lazy"','loading="eager"')}<b>${i+1}</b></button>`:'';}).join('')}</div><div class="review-map-attribution">Google Maps · 지도 데이터 ©2026 TMap Mobility</div>`;}
let mapPlaces=[];
function mapPanel(ids=state.board,snapshots=null,discovery=false){
 mapPlaces=snapshots?snapshots.map(p=>({...p})):ids.map(place).filter(Boolean).map(p=>{const seed=window.REEL_PLACES.find(x=>x.id===p.id);return p.original?p:{...seed,...p};});
 const visible=mapPlaces.filter(p=>reviewMapMode()?reviewPosition(p):mapPinEligible(p)),active=visible.find(p=>p.id===state.focus)||visible[0];
 return `<section class="map-workspace" aria-label="Google 지도와 선택 장소">${reviewMapMode()?reviewMapImage(mapPlaces,active?.id,!discovery):'<div class="google-map-host" data-google-map role="region" aria-label="Google 장소 지도"></div>'}${active&&!discovery?`<div class="map-selected"><div class="map-photo">${placeArt(active)}</div><div><strong>${esc(active.name)}</strong><p>${esc(active.demoCoordinates?'정확한 위치를 확인해 주세요.':active.locationNote||active.area+' · '+active.type)}</p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(active.name+' '+(active.address||active.lat+','+active.lng))}">Google 지도에서 열기 ↗</a></div></div>`:''}</section>`;
}
function mountMaps(){if(current()==='manual'&&!isGuest()){mountPlacePicker();const query=new URLSearchParams(location.hash.split('?')[1]||'').get('query');if(query&&discoveryRoute!==location.hash){discoveryRoute=location.hash;placePickerQuery=query;const form=$('#place-search-form');form.elements.query.value=query;searchPlaces(form,{query});}return;}const h=document.querySelector('[data-google-map]');window.ReelGoogleMap.mount(h,mapPlaces.map(p=>mapPinEligible(p)?p:{...p,lat:null,lng:null}),state.focus||mapPlaces.find(mapPinEligible)?.id,id=>{if(current()==='guide-quote'){updateQuoteMap(null,id);return;}state.focus=id;save();render();},mapPlaces.some(previewLocation)?()=>{if(h?.isConnected)h.innerHTML=reviewMapImage(mapPlaces,state.focus||mapPlaces[0]?.id);}:undefined,current()==='trips');}
const navIcon=route=>icon(({'guide-desk':'home','guide-activity':'trips','guide-calendar':'calendar'})[route]||route);
function brandLogo(){
 const english=document.documentElement.lang==='en';
 const filename=english?'reeltrip-logo-en-charcoal-transparent.png':'reeltrip-logo-ko-charcoal-transparent.png';
 return `<img class="brand-logo" src="../assets/brand/${filename}" alt="${english?'Reeltrip':'릴트립'}" width="${english?1164:993}" height="446">`;
}
function layout(content,guestGatePage=false){
 const reviewTools=new URLSearchParams(location.search).get('tools')==='1';
 const r=current(),screen=byRoute(r),role=screen?.role||'customer',access=window.ReelAccess;
 if(access.isAdmin)return `<main id="main" class="page" tabindex="-1">${content}</main>`;
 const tabs=access.isAdmin?[]:!isGuest()&&access.mode()==='guide'?[['guide-desk','▤','여행 찾기'],['guide-activity','▤','내 활동'],['messages','◇','채팅'],['account','○','마이']]:[['home','⌂','발견'],['trips','▤','내 여행'],['guides','♧','메이트'],['messages','◇','채팅'],['account','○','마이']];
 const tabRoute=({processing:'home',results:'home',manual:'trips',board:'trips',planner:'trips',guide:'guides',request:'guides',requested:'guides',quote:'guides',checkout:'guides',booking:'guides',chat:'messages',cancel:'guides',review:'guides','mate-register':'account',upcoming:'account',settings:'account',support:'account',policies:'account','guide-fee':'guide-activity','guide-earnings':'account','guide-quote':'guide-activity'})[r]||r;
 const activityParams=new URLSearchParams(location.hash.split('?')[1]||''),activityDetail=r==='guide-activity'&&(activityParams.has('record')||activityParams.has('proposal'));
 const activityRecord=activityDetail?mateActivityBookings().find(b=>b.id===activityParams.get('record')):null;
 const activityParent=activityParams.has('proposal')?'guide-activity?tab=sent':'guide-activity?tab=bookings&filter='+(activityRecord?.status==='awaiting_mate_fee'?'pending':['completed','cancelled'].includes(activityRecord?.status)?'history':'upcoming');
 const parent=activityDetail?activityParent:isTripDetail()?'trips':r==='chat'?'messages':role==='admin'?'admin':role==='guide'?(r==='guide-earnings'?'account':'guide-activity'):({processing:'home',results:'home',manual:addingToTrip()?tripDetailRoute():new URLSearchParams(location.hash.split('?')[1]||'').has('query')?'home':'board',planner:tripDetailRoute(),guide:'guides',request:location.hash.includes('trip=')?'request':'guides',requested:'guides',quote:'requested',checkout:'quote',booking:'guides',chat:'messages',board:'trips',cancel:'booking',review:'booking',signup:isGuest()?'home':'account','signup-email':isSignIn()?'signup?mode=signin':'signup','mate-register':'account',upcoming:'account',settings:'account',support:'settings',policies:'settings'})[r]||access.home();
 const shortTitleOriginal=({trips:'여행 상세',board:'저장한 장소',processing:'장소 찾기',results:isGuest()?'릴트립 시작하기':'장소 확인',manual:'장소 추가',planner:'일정 편집',guide:'메이트 소개',request:location.hash.includes('mode=free')?'자유 견적 요청':'내 여행으로 메이트 요청',requested:'요청 상태',quote:'여행 제안',checkout:'예약 확인',booking:'예약 상세',chat:'채팅',cancel:'예약 취소',review:'후기 작성',upcoming:'예정된 일정',settings:'설정',support:'도움말',policies:policySection()==='privacy'?'개인정보처리방침':policySection()==='terms'?'서비스 이용약관':'이용 안내','guide-fee':displayedBooking()?.status==='cancelled'?'취소된 예약':displayedBooking()?.status==='awaiting_mate_fee'?'매칭 수수료':'예약 상세','guide-quote':'제안 작성'})[r]||screen?.name||'릴트립';
 const signupRoute=r==='signup'||r==='signup-email';
 const shortTitle=activityDetail?(activityParams.has('proposal')?'여행 제안':'예약 상세'):signupRoute?signupText(r==='signup'?'title':'emailTitle'):shortTitleOriginal;
 const isRoot=tabs.some(t=>t[0]===r)&&!isTripDetail()&&!activityDetail;
 const header=access.isAdmin?`${access.controls()}<header class="topbar"><a class="brand brand-lockup" href="#admin">${brandLogo()}</a><span class="brand-surface-label">${document.documentElement.lang==='en'?'Operations':'운영'}</span></header>`:isTripDetail()&&!isGuest()&&!content.includes('trip-unavailable')?tripDetailHeader():isRoot||r==='chat'&&chatContext()?'':`<header class="topbar detail-topbar"><a class="app-back" href="#${parent}" aria-label="${signupRoute?signupText('back'):'이전 화면으로'}">${icon('chevronLeft')}</a><strong class="app-title">${shortTitle}</strong>${r==='messages'||r==='chat'&&!chatContext()?chatPolicyButton():r==='board'&&!isGuest()&&libraryIds().map(place).filter(Boolean).length?`<button type="button" class="library-add" data-action="board-add" aria-label="장소 저장하기">${icon('plus')}</button>`:'<span class="header-balance" aria-hidden="true"></span>'}</header>`;
 return `${isGuest()||!reviewTools?'':`<details class="reviewtools"><summary>모바일 앱 검토 도구</summary><div class="reviewlinks">${access.tools()}<a href="../../docs/index.html">기획 허브</a><a href="../../docs/product.html">기획·명세</a><button class="textbtn" data-action="scenarios">상태 관리</button><label>화면 바로가기<select id="screen-jump">${screens.filter(s=>access.allowed(s.role,s.route)).map(s=>`<option value="${s.route}" ${r===s.route?'selected':''}>${s.id} ${s.name}</option>`).join('')}</select></label></div></details>`}${header}<main id="main" class="page ${guestGatePage?'rt-guest-gate-page':''} ${!access.isAdmin&&isRoot?'tab-page':''} ${isTripDetail()&&!isGuest()?'trip-detail-page':''}" tabindex="-1">${r==='messages'?`<div class="chat-list-heading">${chatPolicyButton()}</div>`:''}${!access.isAdmin&&['home','guide-desk'].includes(r)?`<div class="home-entry-row"><div class="home-brand">${signupBrandLogo()}</div>${notificationBell()}</div>`:''}${reviewTools&&screen?`<div class="screennote">${esc(screen.id)} · ${esc(screen.name)}</div>`:''}${storageWarning?'<div class="infobar warn">변경 내용을 저장하지 못했어요. 다시 시도해 주세요.</div>':''}${content}</main>${access.isAdmin||signupRoute||r==='chat'&&chatContext()?'':`<nav class="mobiletabs" aria-label="앱 하단 메뉴">${tabs.map(([route,icon,label])=>`<a href="#${route}" class="${tabRoute===route?'active':''}" ${tabRoute===route?'aria-current="page"':''}><b aria-hidden="true">${navIcon(route)}</b>${label}${route==='messages'&&unreadChats()?`<span class="chat-tab-unread" aria-label="${unreadChats()} 읽지 않은 메시지">${unreadChats()}</span>`:''}</a>`).join('')}</nav>`}`;
}
function notificationCopy(kind,entity){
 const dates=entity.endDate&&entity.endDate!==entity.date?`${entity.date} ~ ${entity.endDate}`:entity.date;
 const fee=money(entity.refundAmount??entity.feeAmount??0,entity);
 const deadline=Number.isFinite(new Date(entity.feeDeadline).getTime())&&entity.feeDeadline?localDateTime(entity.feeDeadline,entity):'';
 return ({
  proposal:['메이트의 제안이 도착했어요',`${dates} 여행에 새 제안이 있어요.`],
  selected:['여행자가 제안을 선택했어요',`${deadline} (${timeZoneLabel(entity)})까지 수수료 ${fee}을 결제해 예약을 확정해 주세요.`],
  confirmed:['예약이 확정됐어요',`${dates} 여행이 확정됐어요. 대화를 시작해보세요.`],
  released:['예약이 성사되지 않았어요',`${dates} 여행의 예약이 확정되지 않았어요. 요청 상태를 확인해 주세요.`],
  cancelled:['예약이 취소됐어요',`${dates} 예약이 취소됐어요. 상세에서 취소 사유를 확인해 주세요.`],
  refunded:['수수료 반환이 완료됐어요',`${dates} 예약의 수수료 ${fee} 반환이 완료됐어요.`],
  approved:['메이트 등록이 승인됐어요','이제 함께 여행을 만들어 보세요!'],
  needs_info:['메이트 신청 내용을 보완해 주세요','신청 결과에서 보완할 내용을 확인하고 다시 제출해 주세요.'],
  rejected:['메이트 등록이 승인되지 않았어요','신청 결과에서 심사 사유를 확인해 주세요.'],
  restricted:['메이트 활동이 제한됐어요','제한 사유와 문의 방법을 확인해 주세요.'],
  payment_due:['수수료 결제 마감이 다가와요',`${deadline} (${timeZoneLabel(entity)})까지 수수료 ${fee}을 결제해 주세요.`],
  trip_due:['내일의 여행을 준비해 주세요!',`${dates} 여행을 앞두고 채팅으로 만남 장소와 준비사항을 확인해 보세요.`]
 })[kind];
}
function recordBookingNotice(kind,entity,recipients,time=Date.now()){
 if(isOperationsSample(entity))return false;
 const items=state.serviceNotifications||=[];
 const id=[kind,entity.id,kind==='proposal'?entity.version:1].join(':');
 if(items.some(item=>item.id===id))return false;
 const [title,body]=notificationCopy(kind,entity);
 items.push({id,kind,title,body,time,recipients,context:{date:entity.date,endDate:entity.endDate,destinationId:entity.destinationId,currency:entity.currency,timeZone:entity.timeZone,feeDeadline:entity.feeDeadline,feeAmount:entity.feeAmount,refundAmount:entity.refundAmount},mateId:entity.guideId||'mina',requestId:entity.requestId,bookingId:kind==='proposal'?null:entity.id});
 return true;
}
function recordApplicationNotice(a,kind){
 const [title,body]=notificationCopy(kind,a),items=a.notices||=[];
 items.push({id:`application:${items.length+1}:${kind}`,kind,title,body,time:Date.now(),route:'mate-register',recipients:['applicant']});
}
function noticeDestination(n){
 if(n.route)return {route:n.route};
 const mate=ownsMateBooking({guideId:n.mateId})||window.ReelAccess.mode()==='guide'&&n.mateId==='mina';
 const traveler=n.recipients.includes('customer'),guide=mate&&n.recipients.includes('guide');
 if(!traveler&&!guide)return null;
 const role=guide&&(!traveler||window.ReelAccess.mode()==='guide')?'guide':'customer';
 const query='?record='+encodeURIComponent(n.bookingId);
 if(['released','proposal'].includes(n.kind)&&role==='customer')return {role,route:'requested?request='+encodeURIComponent(n.requestId)};
 return {role,route:(role==='guide'?'guide-fee':'booking')+query};
}
function notificationItems(){
 const stored=[...(state.serviceNotifications||[]),...(mateApplication().notices||[]),...(state.previewNotifications||[])];
 return stored.flatMap(n=>{
  const destination=noticeDestination(n),translated=n.context?notificationCopy(n.kind,n.context):null;
  return destination?[{...n,...(translated?{title:translated[0],body:translated[1]}:{}),...destination,read:(state.readNotifications||[]).includes(n.id)}]:[];
 }).sort((a,b)=>b.time-a.time);
}
function migrateBookingNotices(){
 if(state.noticeHistoryVersion||!lastSavedState||isGuest()||window.ReelStatePreview)return;
 const reads=new Set(state.readNotifications||[]);
 for(const b of allBookings()){
  if(!b.id||!b.requestId||isOperationsSample(b))continue;
  const prior=kind=>['customer','guide'].some(role=>reads.has(`${role}:booking:${b.id}:${kind}`));
  const restore=(kind,recipients,at,wasRead)=>{
   const time=new Date(at).getTime();
   if(!at||!Number.isFinite(time)||!recordBookingNotice(kind,b,recipients,time))return;
   if(wasRead)reads.add(state.serviceNotifications.at(-1).id);
  };
  if(b.feeDeadline)restore('selected',['guide'],b.requestedAt,prior('awaiting_mate_fee'));
  restore('confirmed',['customer','guide'],b.confirmedAt,prior('confirmed'));
  if(b.status==='cancelled'&&b.feeStatus==='paid'&&b.cancelActor){
   const byOps=b.operationsLog?.some(entry=>entry.operation==='cancel');
   restore('cancelled',byOps?['customer','guide']:[b.cancelActor==='customer'?'guide':'customer'],b.cancelledAt,prior('cancelled'));
  }
  if(b.refundStatus==='completed')restore('refunded',['guide'],b.refundedAt,false);
 }
 state.readNotifications=[...reads];state.noticeHistoryVersion=1;save();
}
function scheduleTravelNotices(){
 let next=Infinity,changed=false;
 const now=Date.now();
 for(const b of allBookings()){
  const pending=b.status==='awaiting_mate_fee';
  if(!pending&&b.status!=='confirmed')continue;
  const end=pending?feeDeadline(b):eventTime(b);
  const due=end-(pending?3600000:86400000),created=pending?b.requestedAt:b.confirmedAt;
  if(!created||due<=created||now>=end)continue;
  if(now<due){next=Math.min(next,due);continue;}
  if(now-due<=1800000)changed=recordBookingNotice(pending?'payment_due':'trip_due',b,pending?['guide']:['customer','guide'])||changed;
 }
 if(changed)save();
 return next;
}
function markNotificationsRead(ids){state.readNotifications=[...new Set([...(state.readNotifications||[]),...ids])];save();}
function notificationBell(){const count=notificationItems().filter(n=>!n.read).length;return `<a class="notification-bell" href="#notifications" aria-label="알림${count?' · 읽지 않은 알림':''}">${icon('bell')}${count?'<span class="notification-dot" aria-hidden="true"></span>':''}</a>`;}
let notificationFilter='all';
function notifications(){const items=notificationItems(),visible=items;return `<section class="notifications-page">${visible.length?`<div class="notification-list">${visible.map(n=>`<a class="notification-item ${n.read?'is-read':'is-unread'}" href="#${esc(n.route)}" data-action="notification-open" data-id="${esc(n.id)}"><div><strong>${!n.read?'<span class="notification-unread-mark" aria-hidden="true"></span><span class="sr-only">읽지 않은 알림 · </span>':''}${esc(n.title)}</strong><p>${esc(n.body)}</p>${n.time?`<time datetime="${new Date(n.time).toISOString()}">${new Date(n.time).toLocaleDateString(document.documentElement.lang==='en'?'en-US':'ko-KR',{month:'short',day:'numeric'})}</time>`:''}</div><span class="notification-chevron" aria-hidden="true">${icon('chevronRight')}</span></a>`).join('')}</div>`:`<div class="notification-empty rt-empty-card rt-empty-plain"><img class="rt-empty-card-illustration" src="../assets/illustrations/notifications-empty.png" width="180" height="180" alt=""><h2>아직 알림이 없어요</h2><p>새로운 소식이 오면 여기서 알려드릴게요.</p><div class="rt-card-actions">${btn('내 여행 보기','trips')}</div></div>`}</section>`;}

function saveRestaurant(id){
  const item=window.ReelRestaurants.find(restaurant=>restaurant.id===id);
  if(!item)return false;
  if(!place(id))state.places.push({id,restaurant:true,name:item.name[0],ko:item.name[0],address:item.address,type:'맛집',duration:45,recommended:true});
  resolvePlace(id);
  return true;
}
function resumeSignupAction(){
 if(pendingRecommendation){const record=pendingRecommendation;pendingRecommendation=null;saveRecommendation(record);go('home');return true;}
 if(pendingRequestRoute){const route=pendingRequestRoute;pendingRequestRoute=null;go(route);return true;}
 if(pendingEstimate){pendingEstimate=false;go(activeMateStep()?.route||'request?sample=1');return true;}
 if(!pendingRestaurant)return false;
 const id=pendingRestaurant;pendingRestaurant=null;
 if(!saveRestaurant(id))return false;
 return true;
}
let recommendationQuery='서울 관광명소',recommendationRows=[],recommendationStatus='idle',recommendationVersion=0,pendingRecommendation=null;
function recommendationSaved(p){return !isGuest()&&state.places.some(x=>x.source==='google'&&x.placeId===p.placeId&&libraryIds().includes(x.id));}
function recommendationCards(){
 if(recommendationStatus==='loading'||recommendationStatus==='idle')return '<div class="recommendation-loading" role="status">장소와 사진을 불러오고 있어요…</div>';
 if(recommendationStatus==='error')return '<div class="recommendation-empty" role="status"><p>장소를 불러오지 못했어요.</p><button class="btn secondary small" data-action="recommendation-retry">다시 불러오기</button></div>';
 if(!recommendationRows.length)return '<p class="recommendation-empty">검색 결과가 없어요. 다른 지역이나 장소를 검색해 보세요.</p>';
 return `<div class="recommendation-grid">${recommendationRows.map((p,i)=>{const saved=recommendationSaved(p);return `<article class="recommendation-card"><div class="recommendation-photo">${window.ReelPlaceAPI.safeURL(p.photoURL)?`<span class="provider-photo"><img class="travel-photo" src="${esc(window.ReelPlaceAPI.safeURL(p.photoURL))}" alt="${esc(p.name)}" loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin"></span>`:art()}</div><div class="recommendation-body"><h3>${esc(p.name)}</h3><p>${esc(p.address)}</p><div class="recommendation-attribution">${(p.photoAuthors||[]).concat(p.attributions||[]).map(a=>a.url?`<a href="${esc(window.ReelPlaceAPI.safeURL(a.url))}" target="_blank" rel="noopener noreferrer">${esc(a.name)}</a>`:esc(a.name)).join(' · ')}</div><div class="recommendation-actions">${p.googleMapsURI?`<a href="${esc(p.googleMapsURI)}" target="_blank" rel="noopener noreferrer">지도 ↗</a>`:''}<button type="button" class="btn small" data-action="save-recommendation" data-id="${i}" ${saved?'disabled':''} aria-label="${esc(p.name)} ${saved?'저장됨':'저장'}">${icon(saved?'check':'plus',20)}${saved?'저장됨':'저장'}</button></div></div></article>`;}).join('')}</div>`;
}
function paintRecommendations(){const host=$('#recommendation-results');if(!host)return;host.innerHTML=interfaceMarkup(recommendationCards());host.setAttribute('aria-busy',String(recommendationStatus==='loading'));const label=$('#recommendation-query');if(label)label.textContent=recommendationQuery;document.querySelectorAll('[data-action="discover-query"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.query===recommendationQuery)));}
async function loadRecommendations(query=recommendationQuery,force=false){if(!force&&query===recommendationQuery&&recommendationStatus!=='idle'){paintRecommendations();return;}recommendationQuery=query;const version=++recommendationVersion;recommendationStatus='loading';recommendationRows=[];paintRecommendations();try{const rows=await window.ReelPlaceAPI.search(query,'google');if(version!==recommendationVersion)return;recommendationRows=rows.filter(pinEligible).slice(0,6);recommendationStatus='ready';}catch{if(version!==recommendationVersion)return;recommendationStatus='error';}paintRecommendations();}
function saveRecommendation(record){if(!record||!pinEligible(record))return false;if(isGuest()){pendingRecommendation={...record};go('member-required');return false;}const existing=state.places.find(p=>p.source==='google'&&p.placeId===record.placeId);const p=existing||{...record};if(!existing)state.places.push(p);else Object.assign(p,{...record,id:existing.id,duration:existing.duration||45});if(!libraryIds().includes(p.id))state.library.push(p.id);save();paintRecommendations();const next=$('#discover-next-step');if(next)next.innerHTML=interfaceMarkup(discoveryNext());toast('저장한 장소에 담았어요.');return true;}
let discoveryRoute='';
function startDiscovery(query){query=String(query||'').trim();if(query.length<2||query.length>120)return;loadRecommendations(query,true);}
function discoveryNext(){
 const count=isGuest()?0:libraryIds().length;
 if(!count)return '';
 return `<div class="discover-next"><div><strong>${signupText('savedTripTitle')}</strong><p>${esc(signupText('savedTripHint').replace('{count}',String(count)))}</p></div><div class="discover-next-links">${action(signupText('createTripFromSaved'),'new-trip','secondary small')}</div></div>`;
}
function discoveryPlaces(){
 return `<section class="mate-intro" aria-labelledby="mate-intro-title"><header><span class="mate-intro-eyebrow">세계 어디서든, 내 방식대로</span><h2 id="mate-intro-title">낯선 여행지에서도,<br>여행은 내가 원하는 대로</h2><p>패키지 대신 내 일정으로.<br>현지를 아는 메이트와 함께해요.</p></header><figure class="rt-editorial-hero"><img src="../assets/photos/global-mate-travel-v1.png" alt="여행자와 현지 메이트가 함께 새로운 여행지를 걷는 이미지" width="1122" height="1402" loading="lazy" decoding="async"><figcaption><span>LOCAL MOMENTS</span><strong>혼자서는 몰랐을 현지를 만나세요.</strong></figcaption></figure><div class="mate-intro-list"><article class="card rt-editorial-card"><div class="rt-editorial-card-photo"><img class="travel-photo" src="../assets/photos/mate-benefit-places-graphic-v1.png" alt="지도와 핀으로 표현한 취향에 맞는 장소 선택" width="1086" height="1448" loading="lazy" decoding="async"></div><div class="rt-editorial-card-copy"><span class="rt-editorial-number">01 / YOUR PLACES</span><h3>가고 싶은 곳만</h3><p>영상 속 골목부터 최애 카페까지, 내 취향대로.</p></div></article><article class="card rt-editorial-card"><div class="rt-editorial-card-photo"><img class="travel-photo" src="../assets/photos/mate-benefit-time-graphic-v1.png" alt="시계와 달력으로 표현한 자유로운 동행 시간" width="1086" height="1448" loading="lazy" decoding="async"></div><div class="rt-editorial-card-copy"><span class="rt-editorial-number">02 / YOUR PACE</span><h3>원하는 시간만큼</h3><p>내 일정에 맞춰 동행하고, 언어와 이동도 함께.</p></div></article><article class="card rt-editorial-card"><div class="rt-editorial-card-photo"><img class="travel-photo" src="../assets/photos/mate-benefit-budget-graphic-v1.png" alt="메이트 제안 카드와 동전으로 표현한 예산 비교" width="1086" height="1448" loading="lazy" decoding="async"></div><div class="rt-editorial-card-copy"><span class="rt-editorial-number">03 / YOUR CHOICE</span><h3>내 예산에 맞게</h3><p>일정과 비용을 비교하고, 메이트는 내가 선택.</p></div></article></div><footer class="rt-card-actions-centered rt-illustrated-prompt rt-mate-prompt"><img class="rt-prompt-illustration" src="../assets/illustrations/global-mate-walk.png" width="240" height="160" alt="" loading="lazy" decoding="async"><strong>여행지에서, 함께 걸을 메이트를 만나세요</strong><p>내 일정과 취향에 맞는 제안을 받아보세요.</p>${action('함께할 메이트 찾기','home-mate-start')}</footer></section>`;
}

function activeMateStep(){
 if(state.booking&&!['cancelled','completed'].includes(state.booking.status))return {route:'booking',label:signupText('trackBooking')};
 if(state.request?.status==='quoted')return {route:'requested',label:signupText('compareOffers')};
 if(state.request?.status==='requested')return {route:'requested',label:signupText('trackRequest')};
 return null;
}
function mateNextButton(kind='secondary'){
 const next=activeMateStep();
 return next?btn(next.label,next.route,kind):btn(signupText('mateRequestPublic'),'request',kind);
}
function requestStops(){stashDay();return [...new Set(state.days.flatMap(d=>d.ids))].filter(id=>place(id));}
function home(){return `<section class="import-card action-import"><div class="import-heading"><span class="import-icon">${icon('link')}</span><div><h1>영상 속 그곳,<br>여행으로!</h1><p class="import-subtext">마음에 든 영상 링크로 여행을 시작해요</p></div></div><form id="extract-form"><label class="sr-only" for="video-url">유튜브 쇼츠 또는 인스타그램 릴스 링크</label><div class="import-input-row"><input id="video-url" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="url-error" placeholder="링크를 입력해주세요!" maxlength="2048"><button class="import-search btn light small" type="submit">확인하기</button></div><p id="url-error" class="error" role="alert"></p></form></section>${discoveryPlaces()}`;}
function processing(){const fail=state.extraction==='failed';return `<section class="centerbox card pad extraction-card ${fail?'is-failed':''}" aria-labelledby="extraction-title"><div class="extraction-visual" aria-hidden="true">${icon(fail?'warning':'location',48)}</div><div class="eyebrow">영상 속 장소 찾기</div><h1 id="extraction-title">${fail?'이 영상을 불러올 수 없어요.':'영상에 나온 이름과 위치를 찾고 있어요.'}</h1>${fail?'':`<div class="extraction-progress" aria-hidden="true"><span></span></div><ol class="extraction-stages"><li class="is-complete"><span class="extraction-stage-icon" aria-hidden="true">${icon('check',20)}</span><span>링크 형식 확인 완료</span></li><li class="is-active" aria-current="step"><span class="extraction-stage-icon" aria-hidden="true"></span><span>영상 속 장소 탐색 중</span></li><li class="is-pending"><span class="extraction-stage-icon" aria-hidden="true">3</span><span>장소 이름과 지점 확인</span></li></ol>`}<p class="extraction-note">${fail?'공개 링크로 다시 시도하거나 장소 이름·주소를 직접 입력해 주세요.':'같은 이름의 장소는 주소를 확인해 주세요.'}</p><div class="buttons extraction-actions">${fail?`<button type="button" class="btn" data-action="board-video">다른 링크 입력</button>`:`${btn('돌아가기','home','secondary small')}`}</div></section>`;}
function placeCard(p,mode='result',number=null){const saved=libraryIds().includes(p.id);if(mode==='result')return `<article class="card rt-place-card ${state.focus===p.id?'is-focused':''}"><div class="rt-place-card-photo">${placeArt(p)}</div><div class="rt-place-card-body"><h3><button type="button" class="rt-place-select" data-action="focus-place" data-id="${esc(p.id)}" aria-pressed="${state.focus===p.id}" aria-label="지도에서 ${esc(p.name)} 보기">${number===null?'':`<span class="rt-place-number">${number}</span>`}${esc(p.name)}</button></h3>${p.address?`<p>${esc(p.address)}</p>`:''}</div><button type="button" class="iconbtn rt-save-action" data-action="save-result-place" data-id="${esc(p.id)}" aria-label="${esc(p.name)} · ${saved?'저장 해제':'장소 저장'}" title="${saved?'저장 해제':'장소 저장'}" aria-pressed="${saved}">${icon('board',20)}</button></article>`;return `<article class="place"><div class="place-thumb">${placeArt(p)}</div><div class="place-main"><h3>${esc(p.name)}</h3>${p.type&&p.type!=='Google Maps'?`<p>${esc(p.type)}</p>`:''}${googleRegistered(p)?'<span class="badge">Google Maps</span>':''}${p.address?`<p>${esc(p.address)}</p>`:''}${mode==='result'?`<button type="button" class="btn secondary small" data-action="save-result-place" data-id="${esc(p.id)}" aria-label="${esc(p.name)} · ${saved?'저장됨':'장소 저장'}" ${saved?'disabled':''}>${saved?'저장됨':'장소 저장'}</button>`:`<details class="place-menu"><summary aria-label="${esc(p.name)} · 장소 관리"><span aria-hidden="true">${icon('more')}</span></summary><div class="place-menu-panel rt-action-menu"><div class="rt-action-menu-list"><button class="rt-action-menu-item" data-action="must" data-id="${p.id}" aria-pressed="${state.must.includes(p.id)}">${icon('star',20)}<span>${state.must.includes(p.id)?'꼭 가볼 곳':'꼭 가볼 곳으로 지정'}</span></button><button class="rt-action-menu-item rt-action-menu-item--danger" data-action="remove" data-id="${p.id}">${icon('trash',20)}<span>삭제</span></button></div></div></details>`}</div></article>`;}
function results(){const filtered=state.places.filter(p=>!p.recommended);return `${state.source.startsWith('https:')?`<a class="rt-source-link" href="${esc(state.source)}" target="_blank" rel="noopener noreferrer" aria-label="원본 영상 확인 · ${esc(state.source)}" title="${esc(state.source)}">${icon('link',20)}<span><small>원본 영상</small><span class="rt-source-link-url">${esc(state.source)}</span></span>${icon('external',18)}</a>`:''}${filtered.length?`<div class="sectionhead"><h2>발견한 장소 ${filtered.length}곳</h2></div>`:''}<div class="rt-map-browser">${filtered.length?mapPanel([],filtered,true):''}<section class="rt-map-browser-list" aria-label="발견한 장소">${filtered.map((p,i)=>placeCard(p,'result',i+1)).join('')||`<section class="rt-empty-card rt-empty-plain"><img class="rt-empty-card-illustration" src="../assets/illustrations/search-empty.png" width="180" height="180" alt=""><h2>발견한 장소가 없어요.</h2><p>다른 영상 링크로 다시 검색해 보세요.</p></section>`}</section></div><div class="rt-page-action">${filtered.length?`<a class="btn" href="#board"><span>저장한 장소 보기</span>${icon('arrowRight',20)}</a>`:`<button type="button" class="btn" data-action="board-video"><span>다시 검색하기</span>${icon('search',20)}</button>`}</div>`;}
function addingToTrip(){return new URLSearchParams(location.hash.split('?')[1]||'').get('from')==='trips';}
function placeSuggestion(){
 return `<details class="trip-settings"><summary>장소 제안하기</summary><form class="card pad" id="suggest-place-form"><label>장소 이름<input name="name" required maxlength="80"></label><label>주소 또는 동네<input name="address" required maxlength="160"></label><button class="btn secondary" type="submit">제안 저장</button></form></details>`;
}
function manual(){return `${placePickerStatus?`<section class="card pad"><h2>${esc(placePickerStatus)}</h2><p>${gapText('searchBody')}</p>${btn(gapText('support'),'support?placeQuery='+encodeURIComponent(placePickerQuery),'secondary')}</section>`:''}<div class="place-picker-page">${placeSearchForm()}</div>`;}
function startVideoSearch(url){previewExtractionStarted=true;state.source=url;state.extraction='processing';state.filter='전체';save();go('processing');}
function boardVideoDialog(){modal(`<div class="trip-menu-heading"><h2>링크를 붙여주세요</h2><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button></div><form id="board-video-form"><label for="board-video-url">유튜브 쇼츠 또는 인스타그램 릴스 링크</label><input id="board-video-url" name="url" type="url" required maxlength="2048" placeholder="링크를 입력해주세요!" autocomplete="off"><p id="board-video-error" class="error" role="alert"></p><div class="board-video-actions"><button type="submit" class="btn">장소 확인</button></div></form>`,'board-video');}
let libraryFilter='all';
function boardAddMenu(){modal(`<div class="trip-menu-heading"><h2>장소 저장하기</h2><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button></div><div class="library-add-options"><button type="button" class="trip-add-option" data-action="board-video">${icon('link')}<span><strong>영상 링크로 장소 저장</strong><small>마음에 든 영상에서 장소를 찾아요.</small></span></button><button type="button" class="trip-add-option" data-action="board-search">${icon('board')}<span><strong>장소 검색해서 저장</strong><small>이름이나 주소로 가고 싶은 곳을 찾아요.</small></span></button></div>`,'trip-menu');}
function board(){
 const places=libraryIds().map(place).filter(Boolean),visible=places.filter(p=>libraryFilter==='all'||state.must.includes(p.id));
 if(!places.length)return guestBoard();
 return `<section class="saved-library"><div class="library-heading"><h1>나의 장소 <span>${places.length}</span></h1></div>${!places.length?`<div class="card rt-empty-card"><img class="rt-empty-card-illustration" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><h2>가고 싶은 곳을 저장해 두세요</h2><p>영상에서 발견한 곳도, 검색한 곳도<br>여기에 모아두고 일정에 담아보세요.</p>${action('장소 저장하기','board-add')}</div>`:`<div class="rt-filter-chips library-filters" role="group" aria-label="저장한 장소 필터">${[['all','전체'],['must','꼭 가볼 곳']].map(([key,label])=>chip(label,libraryFilter===key,`data-action="library-filter" data-id="${key}" aria-pressed="${libraryFilter===key}"`)).join('')}</div><div class="library-list">${visible.map(p=>`<div class="library-place">${placeCard(p,'board')}</div>`).join('')||'<div class="library-filter-empty"><p>꼭 가보고 싶은 곳을 골라보세요.</p><p class="hint">장소의 ⋯ 메뉴에서 지정할 수 있어요.</p></div>'}</div><section class="rt-empty-card rt-empty-plain rt-illustrated-prompt"><img class="rt-prompt-illustration" src="../assets/illustrations/trip-planning.png" width="240" height="160" alt="" loading="lazy"><h2>모아둔 장소로 여행을 준비할까요?</h2><p>여행을 선택하고 원하는 장소를 일정에 담아보세요.</p><div class="buttons">${action('새 여행 만들기','new-trip','small')}${btn('내 여행 보기','trips','light small')}</div></section>`}</section>`;
}

function timeline(ids=state.board,edit=false){return `<div class="timeline">${ids.map(place).filter(Boolean).map((p,i)=>{return `<article class="stop"><div class="stop-dot">${i+1}</div><div class="stop-card"><div class="timeline-cover">${placeArt(p)}<span>서울 · ${esc(p.area)}</span></div><h3>${esc(p.name)} ${state.must.includes(p.id)?'<span class="badge">꼭 가볼 곳</span>':''}</h3><p>${esc(p.type)}${i?' · 이동시간 확인 필요':''}</p>${edit?`<div class="stop-controls"><button class="iconbtn" aria-label="${esc(p.name)} 위로 이동" data-action="move" data-id="${p.id}" data-dir="-1" ${i===0?'disabled':''}>${icon('arrowUp')}</button><button class="iconbtn" aria-label="${esc(p.name)} 아래로 이동" data-action="move" data-id="${p.id}" data-dir="1" ${i===ids.length-1?'disabled':''}>${icon('arrowDown')}</button></div>`:''}</div></article>`;}).join('')}</div>`;}
// Coordinate-only estimate, not a road route or live travel time. Walking speed: 4 km/h.
function walkingEstimate(a,b){
 const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
 if(!valid(a)||!valid(b)||(window.REEL_MAPS_CONFIG?.apiKey&&(!mapPinEligible(a)||!mapPinEligible(b))))return null;
 const rad=n=>n*Math.PI/180,dl=rad(b.lat-a.lat),dn=rad(b.lng-a.lng);
 const h=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;
 const meters=6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
 return {meters,minutes:meters===0?0:Math.max(1,Math.ceil(meters/(4000/60)))};
}
function travelLeg(a,b){const e=walkingEstimate(a,b);if(!e)return '<div class="route-leg"><strong>위치 확인 필요</strong><small>좌표가 없어 이동시간을 계산할 수 없어요.</small></div>';
 const directions='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(a.lat+','+a.lng)+'&destination='+encodeURIComponent(b.lat+','+b.lng);
 const distance=e.meters<1000?Math.round(e.meters)+' m':(e.meters/1000).toFixed(1)+' km';
 return `<div class="route-leg"><strong>도보 약 ${e.minutes}분 <span>· 직선거리 ${distance}</span></strong><a class="route-directions" href="${esc(directions)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(a.name)} → ${esc(b.name)} · Google 지도 길찾기">길찾기 ↗</a><small>${a.demoCoordinates||b.demoCoordinates?'위치 기준 추정':'도보 추정 · 실제 경로와 다를 수 있어요.'}</small></div>`;
}
function planner(){return tripDetail();} // Compatibility for the retired B-06 screen.
function tripOverview(){stashDay();return `<section class="trip-overview"><div class="sectionhead"><div><span class="eyebrow">${globalText('localTime')} · ${esc(timeZoneLabel(state))}</span><h2>${esc(state.title)}</h2></div><span class="badge">${state.days.length}일</span></div>${state.days.map((d,i)=>`<article class="overview-day"><div class="overview-head"><strong>${i+1}일차 · ${esc(d.date)}</strong><button class="textbtn" data-action="overview-day" data-value="${i}">이날 열기 →</button></div><div class="overview-stats"><div><span>방문 장소</span><strong>${d.ids.length}</strong></div></div><ol>${d.ids.map(id=>place(id)).filter(Boolean).map(p=>`<li><span class="overview-place-name">${esc(p.name)}</span></li>`).join('')||'<li>아직 장소가 없어요.</li>'}</ol><span class="hint overview-note">${guided&&state.booking?.date===d.date?'이 날짜의 예약은 아래 예약 상세에서 확인하세요.':'자유 일정 · 이동·대기시간은 별도 확인'}</span></article>`).join('')}${guided&&state.booking?'<p class="hint">일정을 수정해도 확정된 메이트 예약은 변경되지 않아요.</p>':''}</section>`;}
function sampleDay(){
 return {title:signupText('sampleDay'),date:future(),time:'13:00',party:2,stops:sampleStopIds.map(id=>window.REEL_PLACES.find(p=>p.id===id))};
}
function tripWorkspace(){return `<a href="#board" class="trip-library-shortcut" aria-label="저장한 장소" title="저장한 장소">${icon('board')}</a>`;}

function tripPreview(day,cta){
 const rows=day.stops.map((p,i)=>{
  return `<li class="trip-place-row"><span class="trip-place-photo">${placeArt(p)}<b>${i+1}</b></span><div class="trip-place-copy"><strong>${esc(p.name)}</strong><span>${esc(p.area)} · ${esc(p.type)}</span></div></li>`;
 }).join('');
 return `<section class="card pad trip-editor-card trip-plan"><h2>${esc(day.title)}</h2><p>${esc(day.date)}</p>${rows?`<div class="trip-route-heading"><h3>방문 순서</h3><span>${day.stops.length}곳</span></div><ol>${rows}</ol>`:`<div class="trip-empty"><h3>가고 싶은 장소부터 담아보세요</h3><p>저장한 장소를 담으면 하루 일정이 시작돼요.</p>${action('저장한 장소에서 담기','trip-pick-places','secondary')}${btn('새 장소 직접 추가','manual?from=trips','secondary')}</div>`}${cta}</section>`;
}
function tripDateRange(days){const dates=days.map(d=>d.date).sort();return dates[0]===dates.at(-1)?dates[0]:dates[0]+' ~ '+dates.at(-1);}
function tripListCard(t,requestChoice=false){const ids=[...new Set(t.days.flatMap(d=>d.ids))],first=ids.map(place).find(p=>p?.photoURL||(!window.REEL_MAPS_CONFIG?.apiKey&&p?.photo));return `<button type="button" class="my-trip-card" data-action="${requestChoice===true?'request-trip':'open-trip'}" data-id="${esc(t.id)}"><span class="my-trip-cover">${first?placeArt(first):icon('trips')}</span><span class="my-trip-summary"><strong>${esc(t.title)}</strong><span>${esc(tripDateRange(t.days))}</span><small>${esc(destinationName(t))} · ${t.days.length}일 · ${ids.length}곳</small></span><span class="my-trip-chevron" aria-hidden="true">${icon('chevronRight')}</span></button>`;}
function trips(){
 ensureDays();stashDay();stashTrip();if(isTripDetail()){const id=new URLSearchParams(location.hash.split('?')[1]).get('id');if(!state.activeTripId||(id&&id!==state.activeTripId&&!selectTrip(id)))return `<section class="trip-unavailable" aria-labelledby="trip-unavailable-title"><h2 id="trip-unavailable-title">여행을 찾을 수 없어요.</h2><p class="muted">여행이 삭제되었거나 링크가 올바르지 않아요.</p><div class="buttons">${btn('내 여행 목록으로','trips')}</div></section>`;return tripDetail();}
 const past=state.trips.filter(t=>t.days.every(d=>d.date<localDay(t))),upcoming=state.trips.filter(t=>!past.includes(t));
 return `<button type="button" class="rt-floating-action" data-action="trip-actions" aria-label="여행 메뉴" aria-haspopup="dialog">${icon('plus',28)}</button>${upcoming.length?`<section class="trip-list-section"><h2>다가오는 여행</h2><div class="my-trip-list">${upcoming.map(tripListCard).join('')}</div></section>`:`<section class="trip-list-section"><h2>다가오는 여행</h2><div class="trip-upcoming-empty rt-empty-card--inline"><img class="rt-empty-card-illustration" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><h3>아직 다가오는 여행이 없어요</h3><p>새 여행을 만들고 가고 싶은 장소를 담아보세요.</p></div></section>`}${past.length?`<section class="trip-list-section"><h2>지난 여행</h2><div class="my-trip-list">${past.map(tripListCard).join('')}</div></section>`:''}`;
}
function tripActions(){modal(`<h2 class="sr-only" tabindex="-1" autofocus>여행 메뉴</h2><div class="rt-action-menu rt-floating-menu-panel"><div class="rt-action-menu-list"><button type="button" class="rt-action-menu-item rt-floating-menu-item" data-action="new-trip">${icon('plus')}<span>여행 만들기</span></button><button type="button" class="rt-action-menu-item rt-floating-menu-item" data-action="trip-saved-places">${icon('board')}<span>저장한 장소</span></button></div></div><button type="button" class="rt-floating-action rt-floating-action--close" data-action="close" aria-label="닫기">${icon('close',28)}</button>`,'floating-menu');}
function tripDetailHeader(){ensureDays();return `<header class="trip-detail-header"><a class="app-back" href="#trips" aria-label="내 여행 목록">${icon('chevronLeft')}</a><div><h1>${esc(state.title)}</h1><p>${esc(tripDateRange(state.days))}</p></div>${tripMenu()}</header>`;}
function tripDetail(){
 const next=activeMateStep(),linked=state.request?.tripId===state.activeTripId,stops=state.board.map(place).filter(Boolean);
 const requestAction=next?(linked?btn(next.label,next.route):btn('진행 중인 메이트 요청 확인',next.route,'secondary')):requestStops().length?btn(signupText('tripEstimate'),'request'):'';
 const rows=stops.map((p,i)=>{return `<li class="trip-timeline-stop"><span class="trip-stop-number">${i+1}</span><div class="rt-stop-row"><button class="trip-stop-content ${state.focus===p.id?'is-focused':''}" type="button" data-action="focus-place" data-id="${esc(p.id)}" aria-label="지도에서 ${esc(p.name)} 보기"><span><strong>${esc(p.name)}</strong><small>${esc(p.type)} · ${esc(p.area)}</small></span></button><button type="button" class="iconbtn" data-action="trip-stop-menu" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 장소 메뉴" aria-haspopup="dialog">${icon('more',18)}</button></div>${i<stops.length-1?travelLeg(p,stops[i+1]):''}</li>`;}).join('');
 return `<div class="trip-detail-map">${stops.length?mapPanel():'<div class="trip-map-empty rt-card-borderless rt-empty-card--compact"><img class="rt-empty-card-illustration rt-empty-card-illustration--compact" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><p>장소를 담으면 지도에서 동선을 볼 수 있어요.</p></div>'}</div><section class="trip-detail-sheet"><div class="sheet-handle" aria-hidden="true"></div><div class="trip-day-toolbar">${dayTabs()}</div><div class="trip-day-heading"><h2>Day ${state.day+1}</h2><span><time datetime="${esc(state.date)}">${esc(state.date.slice(5).replace('-','.'))}</time></span></div>${rows?`<ol class="trip-timeline">${rows}</ol>`:`<div class="trip-day-empty"><h3>어디부터 가볼까요?</h3><p>가고 싶은 장소를 일정에 추가해 보세요.</p></div>`}<button class="trip-add-button btn secondary" type="button" data-action="trip-add-menu" aria-haspopup="dialog"><span aria-hidden="true">${icon('plus')}</span>일정에 추가</button><section class="card rt-mate-invite"><span class="rt-mate-invite-eyebrow">${icon('guides',18)} 메이트와 함께하는 여행</span><h3>같이 걸으면,<br>더 좋아질 여행</h3><p>가고 싶던 곳에 메이트의 취향을 더해요.<br>혼자서는 지나쳤을 순간까지 만나보세요.</p><ul class="rt-mate-invite-moments"><li>${icon('local')}<span>동네의 작은 발견</span></li><li>${icon('cafe')}<span>취향이 닮은 카페</span></li><li>${icon('camera')}<span>함께 남기는 사진</span></li></ul><div class="rt-mate-invite-footer"><p>내 여행에 맞는 제안을 받아 함께할 메이트를 선택해요.</p>${requestAction||'<button class="btn" type="button" data-action="trip-add-menu">'+icon('plus',18)+'함께 갈 장소 담기</button>'}</div></section></section>`;
}
function tripStopMenu(id){const i=state.board.indexOf(id),p=place(id);if(i<0||!p)return;modal(`<div class="trip-menu-heading"><h2>${esc(p.name)}</h2><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button></div><div class="stack">${action(icon('arrowUp',20)+'위로 이동','trip-stop-move','secondary',`data-id="${esc(id)}" data-dir="-1" ${i===0?'disabled':''}`)}${action(icon('arrowDown',20)+'아래로 이동','trip-stop-move','secondary',`data-id="${esc(id)}" data-dir="1" ${i===state.board.length-1?'disabled':''}`)}${action(icon('trash',20)+'일정에서 빼기','trip-stop-remove','secondary',`data-id="${esc(id)}"`)}</div>`,'trip-menu');}
function moveTripPlace(id,dir){const i=state.board.indexOf(id),j=i+dir;if(i<0||![-1,1].includes(dir)||j<0||j>=state.board.length)return false;[state.board[i],state.board[j]]=[state.board[j],state.board[i]];state.saved=false;save();return true;}
function removeTripPlace(id){if(!state.board.includes(id))return false;state.board=state.board.filter(x=>x!==id);state.must=state.must.filter(x=>x!==id);if(state.focus===id)state.focus=null;state.saved=false;save();return true;}
function updateTripDay(field,value){if(field==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T12:00:00Z'))||dateAfter(value,0)!==value)return false;}else if(field==='time'){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return false;}else return false;state[field]=value;state.saved=false;save();return true;}
function tripDaySettings(){modal(`<div class="trip-menu-heading"><h2>Day ${state.day+1} · 날짜</h2><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button></div><label>이날 날짜<input type="date" data-trip-day-field="date" required value="${esc(state.date)}"></label>`,'trip-menu');}
function tripAddMenu(){modal(`<div class="trip-menu-heading"><h2>Day ${state.day+1}에 추가</h2><button class="textbtn" type="button" data-action="close" aria-label="닫기">${icon('close')}</button></div><button type="button" class="trip-add-option" data-action="trip-pick-places">${icon('board')}<span><strong>저장한 장소에서 담기</strong><small>영상에서 찾은 장소를 일정에 추가해요.</small></span></button><div class="trip-add-grid"><button type="button" data-action="trip-manual">${icon('all')}<strong>새 장소 추가</strong></button></div>`,'trip-menu');}
function tripPlacePicker(){const places=libraryIds().map(place).filter(p=>p&&(p.destinationId||'seoul')===(state.destinationId||'seoul'));modal(`<div class="trip-menu-heading"><h2>저장한 장소</h2>${action('완료','close','secondary small')}</div><p class="hint">Day ${state.day+1} · ${esc(state.date)}</p><div class="trip-place-picker">${places.map(p=>`<div class="trip-picker-row"><span>${placeArt(p)}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.area)} · ${esc(p.type)}</small></div><button class="btn secondary small" type="button" data-action="trip-add-place" data-id="${esc(p.id)}" ${state.board.includes(p.id)?'disabled':''}>${state.board.includes(p.id)?'담김':'추가'}</button></div>`).join('')||'<p>저장한 장소가 없어요. 새 장소를 추가해 보세요.</p>'}</div>`,'trip-menu');}
function addTripPlace(id){const target=place(id);if(target&&(target.destinationId||'seoul')!==(state.destinationId||'seoul')){toast(globalText('wrongPlace'));return false;}if(!libraryIds().includes(id)||!place(id)||state.board.includes(id)||state.board.length>=20)return false;state.board.push(id);state.saved=false;save();return true;}
function tripMenu(id=state.activeTripId){
 const trip=state.trips?.find(t=>t.id===id);if(!trip)return '';
 return `<details class="rt-context-menu"><summary aria-label="${esc(trip.title)} · 여행 관리 메뉴">${icon('more')}</summary><div class="rt-context-menu-panel rt-action-menu"><div class="rt-action-menu-list"><button type="button" class="rt-action-menu-item" data-action="edit-trip" data-id="${esc(id)}">${icon('edit',20)}<span>여행 정보 수정</span></button><button type="button" class="rt-action-menu-item rt-action-menu-item--danger" data-action="delete-trip" data-id="${esc(id)}">${icon('trash',20)}<span>여행 삭제</span></button></div></div></details>`;
}
function editTripInfo(){modal(`<form id="edit-trip-form"><h2>여행 정보 수정</h2><p class="hint">${esc(timeZoneLabel(state))}</p><label>여행 이름<input name="title" required maxlength="70" value="${esc(state.title)}"></label><label>출발일<input name="date" type="date" required value="${esc(state.days[0].date)}"></label><p class="hint">출발일을 바꾸면 모든 날짜가 함께 이동해요.</p><p id="edit-trip-error" role="alert" class="error"></p><div class="buttons">${action('취소','close','secondary')}<button type="submit" class="btn">저장</button></div></form>`);}
function updateTripInfo(d){const name=String(d.title||'').trim(),date=d.date;if((d.destinationId!==undefined&&!destinations[d.destinationId])||!name||name.length>70||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||dateAfter(date,0)!==date)return false;stashDay();const shift=Math.round((Date.parse(date)-Date.parse(state.days[0].date))/86400000);state.days.forEach(day=>day.date=dateAfter(day.date,shift));state.date=state.days[state.day].date;state.title=name;state.saved=false;save();return true;}
let guidesTab='requests';
function guideRequests(){
 const r=matchingContexts().length;
 return `<div class="proposal-inbox">${r?matchingPicker():`<section class="inbox-empty rt-empty-card rt-empty-plain rt-card-actions-centered"><img class="rt-empty-card-illustration" src="../assets/illustrations/proposals-empty.png" width="180" height="180" alt=""><h2>아직 도착한 제안이 없어요!</h2><p>먼저 지역과 여행 기간을 정해 요청을 보내보세요.<br>메이트에게 일정과 금액을 제안받을 수 있어요.</p><button type="button" class="btn" data-action="guides-tab" data-id="discover">여행 메이트 찾기</button></section>`}</div>`;
}
function requestInboxCard(r,list,open){const created=r.createdAt?new Date(r.createdAt).toLocaleDateString(document.documentElement.lang==='en'?'en-US':'ko-KR',{timeZone:r.timeZone||destinationOf(r).timeZone,month:'short',day:'numeric'}):'';return `<a href="#requested" class="request-inbox-card"><div class="request-inbox-meta"><span class="request-inbox-status ${open?(list.length?'rt-status-text-primary':'is-open'):state.booking?'':'rt-status-text-ink'}">${open?(list.length?'제안 도착':'제안 기다리는 중'):state.booking?'메이트 선택 완료':'요청 마감'}</span><span>${esc(created)}</span></div><div class="request-inbox-title"><h4>${esc(r.tripTitle||state.title)}</h4><span>제안 ${list.length} <b aria-hidden="true">${icon('chevronRight')}</b></span></div><p class="request-inbox-facts">${requestPeriod(r)} · ${r.party}명 · ${r.requestType==='free'?'자유 견적':(r.stops||[]).length+'곳'}</p></a>`;}


const nicknameDirectoryKey='reeltrip-prototype-nicknames-v1',nicknameOwner='traveler-demo';
let checkedNickname='';
const normalizeNickname=value=>String(value||'').normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
function readNicknameDirectory(){const raw=JSON.parse(localStorage.getItem(nicknameDirectoryKey)||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Invalid nickname directory');const directory=Object.fromEntries(Object.entries(raw).filter(([,owner])=>owner!=='mate-demo'));const mate=JSON.parse(localStorage.getItem('reeltrip-mate-application-v1')||'null');if(mate?.fields?.name){const name=normalizeNickname(mate.fields.name);if(!directory[name])directory[name]='mate-demo';}return {...directory,[normalizeNickname('\uBBF8\uB098')]:'mate-mina',[normalizeNickname('\uC900')]:'mate-jun'};}
function nicknameProblem(value,directory,currentOwner=nicknameOwner){const display=String(value||'').normalize('NFKC').trim(),canonical=normalizeNickname(display);if(display.length<2||display.length>20||canonical.length<2)return '닉네임은 2~20자로 입력해 주세요.';if(/[\p{Cc}\p{Cf}]/u.test(display))return '사용할 수 없는 문자가 포함되어 있어요.';if(['\uB9B4\uD2B8\uB9BD','reeltrip','\uC6B4\uC601\uD300','\uACE0\uAC1D\uC13C\uD130','\uAD00\uB9AC\uC790'].some(word=>canonical.includes(word)))return '운영 계정으로 오해할 수 있는 이름은 사용할 수 없어요.';const owner=directory[canonical];return owner&&owner!==currentOwner?'이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.':'';}
function setNicknameStatus(text='',valid=null){const input=$('#profile-nickname'),message=$('#nickname-status');message.textContent=text;if(valid===null)delete message.dataset.valid;else message.dataset.valid=String(valid);input.setAttribute('aria-invalid',String(valid===false));}
function checkNickname(){const input=document.querySelector('#profile-form [name="nickname"]');checkedNickname='';try{const problem=nicknameProblem(input.value,readNicknameDirectory());setNicknameStatus(problem||'사용할 수 있는 닉네임이에요.',!problem);if(!problem)checkedNickname=normalizeNickname(input.value);}catch{setNicknameStatus('중복 확인을 완료하지 못했어요. 다시 시도해 주세요.',false);}}
function mateNameProblem(value){try{return nicknameProblem(value,readNicknameDirectory(),'mate-demo');}catch{return '중복 확인을 완료하지 못했어요. 다시 시도해 주세요.';}}
function checkMateName(){const input=$('#mate-name'),message=$('#mate-name-status'),editing=!!$('#mate-edit-form'),a=editing?mateEditDraft:mateApplication();if(editing?!canEditMate():['pending','approved'].includes(a.status))return;const problem=mateNameProblem(input.value);message.textContent=problem||'사용할 수 있는 닉네임이에요.';input.setAttribute('aria-invalid',String(!!problem));a.fields.name=input.value.normalize('NFKC').trim();a.fields.nameChecked=problem?'':normalizeNickname(input.value);if(!editing)saveMate(a);}
function mateNameField(a){return `<div class="mate-field"><label for="mate-name">활동 이름</label><div class="nickname-entry"><input id="mate-name" class="text-field" name="name" required minlength="2" maxlength="20" value="${esc(a.fields.name||'')}" placeholder="사용할 활동 이름을 직접 입력해 주세요." aria-describedby="mate-name-status"><button type="button" class="nickname-check btn secondary small" data-action="check-mate-name">중복 확인</button></div><p id="mate-name-status" class="nickname-status" role="status" aria-live="polite"></p></div>`;}
// Stable country/region and language codes are stored independently of display labels.
const profileCountryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const profileLanguageCodes='en ko ja zh zh-Hant es fr de pt it ru ar hi bn ur id ms th vi tl my km lo ne si ta te kn ml mr gu pa fa he tr uk pl cs sk hu ro bg el nl sv da no fi is et lv lt sr hr bs sl sq mk ka hy az kk uz ky mn sw am ha yo ig zu xh af so rw mg ps ku ca eu gl cy ga mt'.split(' ');
function localeName(code,type,locale=document.documentElement.lang==='en'?'en':'ko'){try{return new Intl.DisplayNames([locale],{type}).of(code)||code;}catch{return code;}}
function communicationLanguageLabel(code){const label=localeName(code,'language'),native=localeName(code,'language',code);return label===native?label:label+' · '+native;}
function profileChoices(kind){return (kind==='nationalities'?profileCountryCodes:profileLanguageCodes).map(code=>({code,label:kind==='nationalities'?localeName(code,'region'):communicationLanguageLabel(code)})).sort((a,b)=>a.label.localeCompare(b.label,document.documentElement.lang));}
function selectedProfileValues(form,kind){const allowed=kind==='nationalities'?profileCountryCodes:profileLanguageCodes;return [...new Set(Array.from(form.querySelectorAll(`input[name="${kind}"]:checked`),el=>el.value))].filter(code=>allowed.includes(code));}
function profileChoiceField(kind,values=state.profile?.[kind]){const countries=kind==='nationalities',selected=Array.isArray(values)?values:[],options=profileChoices(kind),label=countries?'국적 · 선택':'선호 소통 언어',hint=countries?'복수 국적을 선택할 수 있어요. 선택하지 않아도 괜찮아요.':'메이트와 편하게 대화할 수 있는 언어를 모두 선택해 주세요.',placeholder=countries?'국가명 검색':'언어 검색';return `<fieldset class="rt-choice-picker"><legend>${label}</legend><p class="hint">${hint}</p><details><summary data-profile-choice-summary>${esc(options.filter(x=>selected.includes(x.code)).map(x=>x.label).join(', ')||'선택 안 함')}</summary><label class="sr-only" for="profile-${kind}-search">${placeholder}</label><div class="rt-choice-picker-search"><input id="profile-${kind}-search" class="text-field" type="search" placeholder="${placeholder}" data-profile-choice-search autocomplete="off"><button type="button" class="iconbtn" data-action="profile-choice-close" aria-label="닫기">${icon('close',18)}</button></div><div class="rt-choice-picker-list">${options.map(({code,label})=>`<label class="rt-multi-choice" data-profile-choice-option data-search="${esc((label+' '+localeName(code,countries?'region':'language','en')+' '+code).toLocaleLowerCase())}"><input type="checkbox" name="${kind}" value="${code}" ${selected.includes(code)?'checked':''}><span>${esc(label)}</span></label>`).join('')}</div><p class="hint" data-profile-choice-empty hidden>검색 결과가 없어요. 다른 검색어를 입력해 주세요.</p></details></fieldset>`;}
function defaultRequestLanguage(){return (state.profile?.preferredLanguages||[]).find(code=>Object.hasOwn(mateLanguages,code))||'en';}
let profileDraftPhoto='';
function profileAvatar(photo=state.profile?.photo){return photo?`<img src="${esc(photo)}" alt="프로필 사진">`:icon('account');}
function profilePhotoControl(prefix,photo,removeAction){return `<div class="profile-photo-editor"><div class="profile-photo-preview" id="${prefix}-photo-preview">${profileAvatar(photo)}</div><label class="profile-camera-button" id="${prefix}-camera-button" aria-label="사진 선택" ${photo?'hidden':''}>${icon('camera')}<span class="sr-only">사진 선택</span><input id="${prefix}-photo" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="profile-photo-clear" id="${prefix}-photo-clear" data-action="${removeAction}" aria-label="사진 삭제" ${photo?'':'hidden'}><span aria-hidden="true">${icon('close')}</span></button></div>`;}
function editProfile(){if(!isGuest())ensureMemberNickname();checkedNickname='';profileDraftPhoto=state.profile?.photo||'';modal(`<form id="profile-form" novalidate><div class="profile-dialog-heading"><h2>프로필 편집</h2><button type="button" class="textbtn" data-action="close" aria-label="닫기">${icon('close')}</button></div>${profilePhotoControl('profile',profileDraftPhoto,'remove-profile-photo')}<p class="hint">JPG·PNG·WebP · 최대 1MB</p><label class="field-label" for="profile-nickname">닉네임</label><div class="nickname-entry"><input id="profile-nickname" class="text-field" aria-invalid="false" name="nickname" required minlength="2" maxlength="20" value="${esc(state.profile?.nickname||'')}" placeholder="어떻게 불러드릴까요?" autocomplete="nickname" aria-describedby="nickname-status"><button type="button" class="nickname-check btn secondary small" data-action="check-nickname">중복 확인</button></div><p id="nickname-status" class="nickname-status" role="status" aria-live="polite"></p>${profileChoiceField('nationalities')}${profileChoiceField('preferredLanguages')}<p id="profile-error" class="error" role="alert"></p><button type="submit" id="profile-save" class="btn">저장</button></form>`);}
function upcomingBookings(bookings=[state.booking]){
 return bookings.filter(b=>b&&b.status==='confirmed'&&(b.endDate||b.date)>=localDay(b)).sort((a,b)=>`${a.date}T${a.time||'00:00'}`.localeCompare(`${b.date}T${b.time||'00:00'}`));
}
const mateKey='reeltrip-mate-application-v1';
// Keep legacy step IDs 1–4 so saved drafts resume at the same section.
function mateBio(fields){return [fields.bio,fields.localContext,fields.pace,fields.help].filter(value=>typeof value==='string'&&value.trim()).join('\n\n');}
function mateApplication(){try{const a=JSON.parse(localStorage.getItem(mateKey)||'null')||{status:'draft',step:1,fields:{}};a.step=Math.min(4,Math.max(1,a.step||1));a.fields=a.fields||{};if(!a.fields.email&&state.accountEmail?.verified){a.fields.email=state.accountEmail.address;a.fields.emailVerified=state.accountEmail.address;}a.fields.bio=mateBio(a.fields);for(const key of ['localContext','pace','help'])delete a.fields[key];return a;}catch{return {status:'draft',step:1,fields:{}};}}
function saveMate(a){try{localStorage.setItem(mateKey,JSON.stringify(a));window.ReelAccess.syncMate?.();return true;}catch{toast('신청 내용을 저장하지 못했어요. 다시 시도해 주세요.');return false;}}
const mateSpecialties=['동네 산책','맛집·카페','문화·역사','쇼핑','사진 명소','맞춤 여행'];
const mateSteps=['지역·언어','프로필','휴대폰 인증','최종 확인'];
const mateStatus=s=>({draft:'작성 중',pending:'심사 중',needs_info:'보완 요청',rejected:'승인 거절',approved:'등록 완료'})[s]||s;
function mateEntry(){
 const a=mateApplication(),copy={
  draft:['메이트로 등록하기','현지에 사는 누구나, 여행을 함께해요'],
  pending:['메이트 등록 심사 중','신청 내용을 확인하고 있어요. 제출 내용을 볼 수 있어요.'],
  approved:['메이트 등록 완료','메이트로 전환하고 여행 요청을 확인해 보세요.'],
  needs_info:['메이트 신청 보완이 필요해요','보완 사유를 확인하고 신청 내용을 수정해 주세요.'],
  rejected:['메이트 등록이 승인되지 않았어요','심사 사유를 확인하고 수정 후 다시 신청할 수 있어요.']
 }[a.status]||['메이트로 등록하기','현지에 사는 누구나, 여행을 함께해요'];
 return `<a class="mate-entry" ${a.status==='approved'?'href="#guide-desk" data-access-mode="guide"':'href="#mate-register"'}><span class="mate-entry-content"><span class="mate-entry-heading"><span class="mate-entry-icon" aria-hidden="true">${icon('local')}</span><strong>${copy[0]}</strong></span><small>${copy[1]}</small></span><span class="mate-entry-arrow" aria-hidden="true">${icon('external')}</span></a>`;
}
const mateLanguages=Object.fromEntries(profileLanguageCodes.map(code=>[code,communicationLanguageLabel(code)]));
const mateLanguageValues=value=>Array.isArray(value)?value:typeof value==='string'&&value?[value]:[];
const validMateLanguages=value=>{const values=mateLanguageValues(value);return values.length>0&&values.every(id=>Object.hasOwn(mateLanguages,id))&&new Set(values).size===values.length;};
const mateLanguageText=value=>mateLanguageValues(value).map(id=>mateLanguages[id]).filter(Boolean).join(', ');
const mateCities=['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주','도쿄','방콕','파리'];
// Persisted city/district indexes: keep ordering stable; append additions.
// 2026-11: Incheon reorganization and Hwaseong general districts included.
// Sources: https://www.incheon.go.kr/IC01070101
// https://www.seohae.go.kr/open_content/main/bbs/bbsMsgDetail.do?bcd=report&msg_seq=18773
// https://www.hscity.go.kr/www/intro/gnrlSttus/hscityMapDown.jsp
const mateDistricts=[
 ["종로구","중구","용산구","성동구","광진구","동대문구","중랑구","성북구","강북구","도봉구","노원구","은평구","서대문구","마포구","양천구","강서구","구로구","금천구","영등포구","동작구","관악구","서초구","강남구","송파구","강동구"],
 ["중구","서구","동구","영도구","부산진구","동래구","남구","북구","해운대구","사하구","금정구","강서구","연제구","수영구","사상구","기장군"],
 ["중구","동구","서구","남구","북구","수성구","달서구","달성군","군위군"],
 ["제물포구","영종구","미추홀구","연수구","남동구","부평구","계양구","서해구","검단구","강화군","옹진군"],
 ["동구","서구","남구","북구","광산구"],
 ["동구","중구","서구","유성구","대덕구"],
 ["중구","남구","동구","북구","울주군"],
 [],
 ["수원시 장안구","수원시 권선구","수원시 팔달구","수원시 영통구","성남시 수정구","성남시 중원구","성남시 분당구","의정부시","안양시 만안구","안양시 동안구","부천시 원미구","부천시 소사구","부천시 오정구","광명시","평택시","동두천시","안산시 상록구","안산시 단원구","고양시 덕양구","고양시 일산동구","고양시 일산서구","과천시","구리시","남양주시","오산시","시흥시","군포시","의왕시","하남시","용인시 처인구","용인시 기흥구","용인시 수지구","파주시","이천시","안성시","김포시","화성시 만세구","화성시 효행구","화성시 병점구","화성시 동탄구","광주시","양주시","포천시","여주시","연천군","가평군","양평군"],
 ["춘천시","원주시","강릉시","동해시","태백시","속초시","삼척시","홍천군","횡성군","영월군","평창군","정선군","철원군","화천군","양구군","인제군","고성군","양양군"],
 ["청주시 상당구","청주시 서원구","청주시 흥덕구","청주시 청원구","충주시","제천시","보은군","옥천군","영동군","증평군","진천군","괴산군","음성군","단양군"],
 ["천안시 동남구","천안시 서북구","공주시","보령시","아산시","서산시","논산시","계룡시","당진시","금산군","부여군","서천군","청양군","홍성군","예산군","태안군"],
 ["전주시 완산구","전주시 덕진구","군산시","익산시","정읍시","남원시","김제시","완주군","진안군","무주군","장수군","임실군","순창군","고창군","부안군"],
 ["목포시","여수시","순천시","나주시","광양시","담양군","곡성군","구례군","고흥군","보성군","화순군","장흥군","강진군","해남군","영암군","무안군","함평군","영광군","장성군","완도군","진도군","신안군"],
 ["포항시 남구","포항시 북구","경주시","김천시","안동시","구미시","영주시","영천시","상주시","문경시","경산시","의성군","청송군","영양군","영덕군","청도군","고령군","성주군","칠곡군","예천군","봉화군","울진군","울릉군"],
 ["창원시 의창구","창원시 성산구","창원시 마산합포구","창원시 마산회원구","창원시 진해구","진주시","통영시","사천시","김해시","밀양시","거제시","양산시","의령군","함안군","창녕군","고성군","남해군","하동군","산청군","함양군","거창군","합천군"],
 ["제주시","서귀포시"]
];
const mateDistrictsFor=city=>mateDistricts[city]||[];
let mateRegionDraft=[],mateRegionCity=0;
function mateRegionText(regions){return (regions||[]).map(r=>mateCities[r.city]+' '+(r.district==='all'?'전체':mateDistrictsFor(r.city)[r.district])).join(', ');}
function validMateRegions(regions){return Array.isArray(regions)&&regions.length>0&&regions.every(r=>r&&Number.isInteger(r.city)&&r.city>=0&&r.city<mateCities.length&&(r.district==='all'||Number.isInteger(r.district)&&r.district>=0&&r.district<mateDistrictsFor(r.city).length));}
function mateRegionSheet(open=true){
 const city=mateRegionCity,districts=mateDistrictsFor(city),all=mateRegionDraft.some(r=>r.city===city&&r.district==='all');
 const html=`<section class="mate-region-sheet rt-sheet"><div class="rt-sheet-head"><header><h2 id="mate-region-title">활동 지역 선택</h2><button type="button" class="mate-close" data-action="close" aria-label="닫기">${icon('close')}</button></header><p>함께할 수 있는 지역을 모두 선택해 주세요.</p><label for="mate-city">시·도</label><select id="mate-city">${mateCities.map((v,i)=>`<option value="${i}" ${city===i?'selected':''}>${v}</option>`).join('')}</select><button type="button" class="mate-region-all" data-action="mate-region-toggle" data-id="all" aria-pressed="${all}">${icon(all?'check':'plus',20)} ${mateCities[city]} 전체</button></div><div class="rt-sheet-body" data-city="${city}">${districts.length?`<div class="mate-region-chips rt-choice-grid">${districts.map((v,i)=>`<button type="button" class="rt-choice-button" data-action="mate-region-toggle" data-id="${i}" aria-pressed="${all||mateRegionDraft.some(r=>r.city===city&&r.district===i)}">${v}</button>`).join('')}</div>`:'<p class="muted">세종은 하위 시·군·구가 없어 전체 지역으로 선택해요.</p>'}</div><footer class="rt-sheet-footer"><p class="mate-region-selection" aria-live="polite">${esc(mateRegionText(mateRegionDraft)||'선택한 지역이 없어요.')}</p><button type="button" class="btn" data-action="mate-region-done" ${mateRegionDraft.length?'':'disabled'}>선택 완료</button></footer></section>`;
 if(open)modal(html,'mate-region');else{
  const d=$('#dialog'),body=d.querySelector?.('.rt-sheet-body'),scroll=body?.dataset.city===String(city)?body.scrollTop:0;
  const active=document.activeElement,focusId=active?.dataset?.action==='mate-region-toggle'?active.dataset.id:null,cityFocused=active?.id==='mate-city';
  d.innerHTML=interfaceMarkup(html);
  const next=d.querySelector?.('.rt-sheet-body');if(next)next.scrollTop=scroll;
  if(cityFocused)d.querySelector?.('#mate-city')?.focus({preventScroll:true});
  else if(focusId!==null)d.querySelector?.(`[data-action="mate-region-toggle"][data-id="${focusId}"]`)?.focus({preventScroll:true});
 }
}
function toggleMateRegion(id){const city=mateRegionCity,district=id==='all'?'all':Number(id);if(!validMateRegions([{city,district}]))return;const found=mateRegionDraft.some(r=>r.city===city&&r.district===district);if(district==='all'){mateRegionDraft=mateRegionDraft.filter(r=>r.city!==city);if(!found)mateRegionDraft.push({city,district});}else{if(mateRegionDraft.some(r=>r.city===city&&r.district==='all')){mateRegionDraft=mateRegionDraft.filter(r=>r.city!==city);mateRegionDraft.push(...mateDistrictsFor(city).map((_,district)=>({city,district})).filter(r=>r.district!==district));}else if(found)mateRegionDraft=mateRegionDraft.filter(r=>r.city!==city||r.district!==district);else mateRegionDraft.push({city,district});}mateRegionSheet(false);}
function resetMateScroll(){window.scrollTo(0,0);$('#main')?.scrollTo?.(0,0);}
function matePublicProfile(f){return `<section class="card rt-profile-card rt-profile-card--public"><header class="rt-profile-cover"><span class="my-avatar">${profileAvatar(f.photo||'')}</span><span class="rt-profile-label">메이트 프로필</span><h2>${esc(f.name||'—')}</h2></header><div class="rt-profile-body"><dl class="rt-profile-details">${[['location','활동 지역',mateRegionText(f.regions)||f.region],['messages','사용 언어',mateLanguageText(f.languages)]].filter(([,label,value])=>value).map(([symbol,label,value])=>`<div><dt>${icon(symbol,20)}${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><section class="rt-profile-story"><h3>자기소개</h3><p class="rt-profile-bio">${esc(mateBio(f)||'등록한 소개가 없어요.')}</p></section></div></section>`;}
function mateProfileDialog(f){return `${matePublicProfile(f)}<div class="buttons">${action('닫기','close','secondary')}</div>`;}
function matePublicPreview(a){return `<section class="mate-public-preview rt-review-section"><h2>공개 프로필 미리보기</h2>${matePublicProfile(a.fields)}</section>`;}
let matePhotoRead=0;
function readMatePhoto(input){const file=input.files?.[0];if(!file)return;const token=++matePhotoRead,error=$('#mate-photo-error');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1048576){error.textContent='1MB 이하의 JPG·PNG·WebP 사진을 선택해 주세요.';input.value='';return;}error.textContent='';const reader=new FileReader();reader.onload=()=>{const a=mateApplication();if(token!==matePhotoRead||['pending','approved'].includes(a.status))return;a.fields.photo=reader.result;if(saveMate(a)&&$('#mate-photo-preview')){$('#mate-photo-preview').innerHTML=profileAvatar(a.fields.photo);if($('#mate-photo-clear'))$('#mate-photo-clear').hidden=false;if($('#mate-camera-button'))$('#mate-camera-button').hidden=true;}};reader.onerror=()=>{if($('#mate-photo-error'))$('#mate-photo-error').textContent='사진을 불러오지 못했어요. 다시 선택해 주세요.';};reader.readAsDataURL(file);}
function matePhotoEditor(a){return `<div class="mate-photo-editor"><span class="mate-field-label" id="mate-photo-label">프로필 사진</span>${profilePhotoControl('mate',a.fields.photo||'','mate-photo-remove')}<small>얼굴을 알아볼 수 있는 사진을 권장해요.</small><p id="mate-photo-error" role="alert"></p></div>`;}
function nationalityText(value){return (Array.isArray(value)?value:[]).filter(code=>profileCountryCodes.includes(code)).map(code=>localeName(code,'region')).join(', ');}
function matePrivateDetails(f){const phone=validMatePhone(f.contact,f.phoneCountry||'+82')?'+'+matePhoneDigits(f.contact,f.phoneCountry||'+82'):'',email=validEmail(f.email)?f.email:validEmail(f.contact)?f.contact:'';return `<dl class="rt-fact-list">${[['국적',nationalityText(f.nationalities)],['핸드폰 번호',phone],['이메일',email]].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v||'—')}</dd></div>`).join('')}</dl>`;}
function mateSummary(a){const f=a.fields;return `<div class="rt-review-stack">${matePublicPreview(a)}<section class="rt-review-section"><h2>아래 정보는 공개되지 않아요</h2>${matePrivateDetails(f)}</section></div>`;}
function mateField(a,name,label,extra='',area=false,required=true){return `<label>${label}${area?`<textarea name="${name}" ${required?'required':''} ${extra}>${esc(a.fields[name]||'')}</textarea>`:`<input name="${name}" ${required?'required':''} value="${esc(a.fields[name]||'')}" ${extra}>`}</label>`;}
// UI-only verification. Never use this browser-local state as proof of phone ownership.

// Email verification is explicitly browser-local until authenticated mail delivery is connected.
let mateEmailChallenge=null,signupPendingEmail='';
function validEmail(value){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value||''))&&String(value).length<=254;}
function mateEmailVerified(a){return validEmail(a.fields.email)&&a.fields.emailVerified===a.fields.email.toLowerCase();}
function mateEmailUI(a){return `<label>안내받을 이메일<input name="email" type="email" required maxlength="254" value="${esc(a.fields.email||'')}"></label>${mateEmailVerified(a)?'<p class="hint">이메일 인증 완료</p>':'<button class="btn secondary" type="button" data-action="mate-email-send">이메일 인증번호 받기</button><label>이메일 인증번호<input name="emailCode" inputmode="numeric" maxlength="6"></label><button class="btn secondary" type="button" data-action="mate-email-verify">이메일 인증 확인</button>'}${!mateEmailVerified(a)&&mateEmailChallenge?.email===a.fields.email?'<p class="hint">인증번호는 3분 동안 유효해요.</p>':''}`;}
function mateEmailAction(kind){const form=$('#mate-form');if(!form)return false;const a=captureMate(form,mateApplication());a.fields.email=String(a.fields.email||'').trim().toLowerCase();if(!validEmail(a.fields.email)){toast('올바른 이메일을 입력해 주세요.');return false;}if(kind==='send'){if(mateEmailChallenge&&Date.now()-mateEmailChallenge.sentAt<30000){toast('재전송은 30초 후 가능해요.');return false;}mateEmailChallenge={email:a.fields.email,sentAt:Date.now(),attempts:0};delete a.fields.emailVerified;saveMate(a);render();return true;}const c=mateEmailChallenge;if(!c||c.email!==a.fields.email||Date.now()-c.sentAt>180000||c.attempts>=5){toast('이메일 인증번호를 다시 요청해 주세요.');return false;}c.attempts++;if(a.fields.emailCode!=='482916'){toast('인증번호를 확인해 주세요.');return false;}a.fields.emailVerified=a.fields.email;delete a.fields.emailCode;mateEmailChallenge=null;saveMate(a);render();return true;}

let matePhoneDemo={phone:'',sentAt:0,verified:false,attempts:0};
const matePhoneDigits=(value,code='+82')=>code.replace('+','')+String(value||'').replace(/[^0-9]/g,'').replace(/^0/,'');
function matePhoneVerified(a){return matePhoneDemo.verified&&matePhoneDemo.phone===matePhoneDigits(a.fields.contact,a.fields.phoneCountry||'+82');}
function matePhoneUI(a){const verified=matePhoneVerified(a),sent=matePhoneDemo.sentAt&&matePhoneDemo.phone===matePhoneDigits(a.fields.contact,a.fields.phoneCountry||'+82');return `${verified?'':`<button type="button" class="btn secondary" data-action="mate-phone-send">${sent?'인증번호 재전송':'인증번호 받기'}</button>`}${sent&&!verified?`<p class="hint">인증번호는 3분 동안 유효해요. 30초 후에 다시 받을 수 있어요.</p><label>인증번호 6자리<input id="mate-phone-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6자리 숫자" aria-describedby="mate-phone-status"></label><button type="button" class="btn secondary" data-action="mate-phone-verify">인증번호 확인</button>`:''}<p id="mate-phone-status" role="status" aria-live="polite">${verified?'인증번호 확인이 완료되었어요.':''}</p>`;}
function matePhoneAction(kind){const form=$('#mate-form');if(!form||isGuest())return;const a=captureMate(form,mateApplication());if(['pending','approved'].includes(a.status))return;if(!validMatePhone(a.fields.contact,a.fields.phoneCountry||'+82')){toast(globalText('phoneInvalid'));return;}const phone=matePhoneDigits(a.fields.contact,a.fields.phoneCountry||'+82'),now=Date.now();if(kind==='send'){if(matePhoneDemo.sentAt&&now-matePhoneDemo.sentAt<30000){toast('재전송은 30초 후 가능해요.');return;}matePhoneDemo={phone,sentAt:now,verified:false,attempts:0};saveMate(a);render();$('#mate-phone-code')?.focus();return;}const message=$('#mate-phone-status'),code=$('#mate-phone-code')?.value||'';if(!message)return;if(phone!==matePhoneDemo.phone||!matePhoneDemo.sentAt){message.textContent='인증번호를 먼저 요청해 주세요.';return;}if(now-matePhoneDemo.sentAt>=180000){message.textContent='인증번호가 만료됐어요. 다시 요청해 주세요.';return;}if(matePhoneDemo.attempts>=5){message.textContent='입력 횟수를 초과했어요. 인증번호를 다시 요청해 주세요.';return;}if(!/^[0-9]{6}$/.test(code)){message.textContent='인증번호 6자리를 입력해 주세요.';return;}matePhoneDemo.attempts++;if(code!=='123456'){message.textContent='인증번호가 일치하지 않아요.';return;}matePhoneDemo.verified=true;saveMate(a);render();}
function mateRegistration(){
 const a=mateApplication(),step=Math.min(4,Math.max(1,a.step||1));
 if(['pending','approved'].includes(a.status))return `<section class="mate-onboarding rt-card-stack">${a.status==='approved'&&a.restrictionReason?`<section class="card pad"><h2>${activitySuspended(a)?'활동 정지 중':'활동 가능'}</h2><p>${esc(a.restrictionReason)}</p>${a.restrictionEndDate?`<p>정지 종료일 · ${esc(a.restrictionEndDate)}</p>`:''}${btn('문의하기','support','secondary')}</section>`:''}${a.revision?`<section class="card pad"><h2>프로필 수정 심사</h2><p>${esc(mateStatus(a.revision.status))}</p><p>${esc(a.revision.reason||'')}</p></section>`:''}<section class="card pad rt-status-card rt-card-actions-centered"><span class="rt-status-symbol" aria-hidden="true">${icon(a.status==='approved'?'check':'clock',32)}</span>${a.status==='pending'?`<span class="badge">${mateStatus(a.status)}</span>`:''}<h1>${a.status==='approved'?'메이트 등록이 완료됐어요':'신청서를 검토하고 있어요'}</h1><p>${a.status==='approved'?'이제 메이트 모드에서 여행을 확인하고 제안할 수 있어요.':'관리자가 승인하면 메이트로 활동할 수 있어요!'}</p>${a.status==='approved'?'<button class="btn" data-access-mode="guide">메이트로 활동하기</button>':''}</section><details class="card rt-disclosure-card"><summary><span>제출한 신청서 보기</span>${icon('chevronDown',20)}</summary><div class="rt-disclosure-body">${mateSummary(a)}</div></details>${a.status==='pending'?'<p class="rt-status-note">심사 중에도 여행자 기능은 이용할 수 있어요.</p>':''}</section>`;
 let body='';
 if(step===1)body=`<h1>어디에서 함께할까요?</h1><div class="mate-field"><span>활동 지역</span><button class="mate-region-trigger" type="button" data-action="mate-region-open">${esc(mateRegionText(a.fields.regions)||'활동 지역 선택')}<span aria-hidden="true">${icon('plus')}</span></button></div><fieldset class="mate-language"><legend>사용 언어</legend><p>사용 가능한 언어를 모두 선택해 주세요.</p><div class="rt-multi-choice-group">${Object.entries(mateLanguages).map(([id,label])=>`<label class="rt-multi-choice"><input type="checkbox" name="languages" value="${id}" ${mateLanguageValues(a.fields.languages).includes(id)?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>`;
 if(step===2)body=`${matePhotoEditor(a)}${mateNameField(a)}${profileChoiceField('nationalities',a.fields.nationalities??state.profile?.nationalities)}${mateField(a,'bio','자기소개','class="rt-textarea-large" rows="8" minlength="10" maxlength="1000" placeholder="동네와의 인연, 함께 걷는 스타일, 도와줄 수 있는 일을 자유롭게 소개해 주세요."',true)}`;
 if(step===3)body=`<h1>연락받을 핸드폰 번호를 알려주세요</h1>${phoneCountryField(a.fields)}${mateField(a,'contact','연락 가능한 핸드폰 번호','type="tel" inputmode="tel" autocomplete="tel-national" maxlength="18" placeholder="90 1234 5678"')}${matePhoneUI(a)}${mateEmailUI(a)}<button type="button" class="textbtn" data-action="mate-contact-support">핸드폰 번호가 없으신가요?</button>`;
 if(step===4)body=`<h1>신청 전 마지막으로 확인해 주세요</h1>${mateSummary(a)}<div class="rt-consent-list"><label class="check"><input type="checkbox" name="adult" required ${a.fields.adult?'checked':''}>만 19세 이상입니다.</label><label class="check"><input type="checkbox" name="policy" required ${a.fields.policy?'checked':''}>여행자가 선택하면 메이트가 매칭 수수료 10%를 결제해야 예약이 확정되며, 여행비는 현장에서 현금으로 직접 받는 것을 확인했어요.</label><label class="check"><input type="checkbox" name="consent" required ${a.fields.consent?'checked':''}>신청 정보의 심사 이용과 승인 후 공개 프로필 정보의 노출에 동의해요.</label></div>`;
 return `<section class="mate-onboarding"><header><a href="#account">닫기 · 이어서 작성 가능</a><strong>메이트 등록</strong></header>${step===2?'':`<div class="mate-progress"><progress max="4" value="${step}" aria-label="등록 진행 단계"></progress><span>${step} / 4</span></div><p class="eyebrow">${mateSteps[step-1]}</p>`}${['needs_info','rejected'].includes(a.status)?`<aside class="notice"><strong>${mateStatus(a.status)}</strong><p>${esc(a.reason)}</p><p>내용을 수정한 뒤 다시 심사를 요청해 주세요.</p></aside>`:''}<form id="mate-form" data-step="${step}">${body}<div class="mate-form-actions">${step>1?'<button type="button" class="btn secondary" data-action="mate-back">이전</button>':''}<button class="btn" type="submit">${step===4?'심사 요청하기':'다음'}</button></div></form></section>`;
}
function captureMate(f,a){const nationalityInputs=Array.from(f.elements).filter(el=>el.name==='nationalities'&&el.type==='checkbox');if(nationalityInputs.length)a.fields.nationalities=[...new Set(nationalityInputs.filter(el=>el.checked&&profileCountryCodes.includes(el.value)).map(el=>el.value))];const languageInputs=Array.from(f.elements).filter(el=>el.name==='languages'&&el.type==='checkbox');if(languageInputs.length)a.fields.languages=languageInputs.filter(el=>el.checked).map(el=>el.value);for(const el of f.elements){if(['languages','nationalities'].includes(el.name)&&el.type==='checkbox')continue;if(!el.name||el.type==='file')continue;if(el.type==='radio'){if(el.checked)a.fields[el.name]=el.value;}else a.fields[el.name]=el.type==='checkbox'?el.checked:el.value;}if(a.fields.nameChecked!==normalizeNickname(a.fields.name))delete a.fields.nameChecked;return a;}
function phoneCountryField(fields){return `<label>${globalText('callingCode')}<select name="phoneCountry" id="mate-phone-country">${Object.values(destinations).map(d=>`<option value="${d.phone}" ${(fields.phoneCountry||'+82')===d.phone?'selected':''}>${esc(d.countryName[localeIndex()])} (${d.phone})</option>`).join('')}</select></label>`;}
function validMatePhone(value,code='+82'){const digits=String(value||'').replace(/[ -]/g,'');const rules={'+82':/^0?10[0-9]{8}$/,'+81':/^0?[789]0[0-9]{8}$/,'+66':/^0?[689][0-9]{8}$/,'+33':/^0?[67][0-9]{8}$/};return !!rules[code]?.test(digits)&&matePhoneDigits(value,code).length<=15;}
function validMate(a){const f=a.fields;return ['languages','name','bio','contact'].every(k=>String(f[k]||'').trim())&&validMateRegions(f.regions)&&validMateLanguages(f.languages)&&f.name.trim().length>=2&&!mateNameProblem(f.name)&&f.bio.trim().length>=10&&f.bio.length<=1000&&!!f.photo&&validMatePhone(f.contact,f.phoneCountry||'+82')&&f.policy&&f.consent&&f.adult&&mateEmailVerified(a);}
function submitMate(f){const a=mateApplication();if(['pending','approved'].includes(a.status))return;captureMate(f,a);if([3,4].includes(a.step)&&!matePhoneVerified(a)){a.step=3;saveMate(a);render();toast('휴대폰 인증을 완료해 주세요.');return;}if([3,4].includes(a.step)&&!mateEmailVerified(a)){a.step=3;saveMate(a);render();toast('이메일 인증을 완료해 주세요.');return;}if(a.step===3&&!validMatePhone(a.fields.contact,a.fields.phoneCountry||'+82')){toast(globalText('phoneInvalid'));return;}if(a.step===1&&(!validMateRegions(a.fields.regions)||!validMateLanguages(a.fields.languages))){toast('활동 지역과 언어를 선택해 주세요.');return;}if(a.step===2&&(!a.fields.photo||!a.fields.name?.trim()||a.fields.name.trim().length<2||!a.fields.bio||a.fields.bio.trim().length<10||a.fields.bio.length>1000)){toast('프로필 사진, 활동 이름, 자기소개를 모두 입력해 주세요.');return;}if(a.step===2||a.step===4){const problem=mateNameProblem(a.fields.name);if(problem){toast(problem);return;}if(a.fields.nameChecked!==normalizeNickname(a.fields.name)){toast('닉네임 중복 확인을 먼저 해주세요.');return;}}if(a.step===4){if(!validMate(a)){toast('필수 정보를 확인해 주세요.');return;}a.status='pending';a.firstSubmittedAt||=a.submittedAt||new Date().toISOString();a.submittedAt=new Date().toISOString();(a.submissionHistory||=[]).push({at:a.submittedAt,kind:'new'});a.reason='';}else a.step=(a.step||0)+1;if(saveMate(a)){render();resetMateScroll();}}
function suspensionDeadline(endDate){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(endDate))return NaN;
 const midnight=Date.parse(endDate+'T00:00:00Z');
 if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==endDate)return NaN;
 // Seoul midnight after the inclusive end date is 15:00 UTC on that date.
 return midnight+15*3600000;
}
function activitySuspended(a,now=Date.now()){
 if(!a?.activityRestricted)return false;
 const deadline=suspensionDeadline(a.restrictionEndDate);
 return !Number.isFinite(deadline)||now<deadline;
}
let suspensionRefreshTimer;
function scheduleSuspensionRefresh(){
 clearTimeout(suspensionRefreshTimer);
 const now=Date.now();
 const profiles=[mateApplication()];
 if(window.ReelAccess.isAdmin)profiles.push(...(state.adminMateSamples||[]));
 const deadlines=profiles.filter(a=>a.activityRestricted).map(a=>suspensionDeadline(a.restrictionEndDate)).filter(end=>end>now);
 if(deadlines.length)suspensionRefreshTimer=setTimeout(render,Math.min(Math.min(...deadlines)-now,2147483647));
}
function suspensionButton(a){
 const release=activitySuspended(a);
 const text=release?'정지 해제':'메이트 활동 정지';
 return `<button class="btn ${release?'secondary':'rt-danger-outline'}" type="button" data-action="mate-suspension">${icon(release?'check':'lock',16)}${text}</button>`;
}
function suspensionHeader(heading,back,button){
 return `<header class="rt-admin-detail-toolbar"><h1>${heading}</h1><div class="buttons">${back}${button}</div></header>`;
}
function openSuspensionDialog(fromReport){
 if(!window.ReelAccess.isAdmin)return;
 const record=adminQuery().get('record');
 const r=fromReport&&adminSafetyRecords().reports.find(item=>reportRecord(item)===record);
 const profile=fromReport?(r&&reportedMate(r)?.application):adminReviewApplication(record);
 if(profile?.status!=='approved'||(fromReport&&(reportResolution(r)||activitySuspended(profile))))return;
 const release=activitySuspended(profile),label=release?'정지 해제':'메이트 활동 정지';
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 modal(`<form id="${fromReport?'confirm-report-restriction':'activity-restriction-form'}">
  <header class="sectionhead"><h2>${label}</h2><button class="iconbtn" type="button" data-action="close" aria-label="닫기">${icon('close',18)}</button></header>
  <p><strong>${esc(fromReport?r.targetName||r.target:profile.fields?.name)}</strong> · ${release?'새 제안과 예약 확정을 다시 허용합니다.':'새 여행 제안과 예약 확정이 중단됩니다. 기존 확정 예약은 유지됩니다.'}</p>
  <input type="hidden" name="transition" value="${release?'release':'restrict'}"><input type="hidden" name="record" value="${esc(record)}">
  <label>${release?'해제 사유':'정지 사유'}<textarea name="note" required maxlength="1000" rows="3" placeholder="${release?'해제 사유를 입력해 주세요.':'정지 사유를 입력해 주세요.'}"></textarea></label>
  ${release?'':`<label>정지 종료일 <span class="hint">(필수)</span><input type="date" name="endDate" required min="${today}"></label><p class="hint">선택한 날까지 정지되며 다음 날 0시(한국시간)에 자동 해제됩니다.</p>`}
  <div class="buttons"><button type="button" class="btn secondary" data-action="close">취소</button><button type="submit" class="btn ${release?'':'danger'}">${release?'해제하기':fromReport?'정지하고 신고 종결':'정지하기'}</button></div></form>`);
}
function changeActivityRestriction(record,transition,reason,source={}){
 if(!window.ReelAccess.isAdmin||!['release','restrict'].includes(transition))return false;
 const a=source.profile?.application||adminReviewApplication(record),restricted=transition==='restrict';
 reason=String(reason||'').trim();
 if(a?.status!=='approved'||restricted===activitySuspended(a)||!reason||reason.length>1000)return false;
 const deadline=suspensionDeadline(source.endDate);
 if(restricted&&(!Number.isFinite(deadline)||deadline<=Date.now()))return false;
 const history=Array.isArray(a.restrictionHistory)?a.restrictionHistory.slice():[];
 if(!history.length&&a.restrictionReason)history.push({restricted:!!a.activityRestricted,reason:a.restrictionReason,at:a.restrictionUpdatedAt||null});
 const at=Date.now();
 history.push({restricted,reason,at,...(restricted?{endDate:source.endDate}:{}),...(source.report?{report:source.report}:{})});
 Object.assign(a,{activityRestricted:restricted,restrictionReason:reason,restrictionUpdatedAt:at,restrictionEndDate:restricted?source.endDate:null,restrictionHistory:history});
 if(source.profile?.storeKey){
  const {storeKey,stored}=source.profile;
  try{localStorage.setItem(storeKey,JSON.stringify(stored));}catch{return false;}
  if(storeKey===key)state.adminMateSamples=stored.adminMateSamples;
  return true;
 }
 return saveAdminApplication(a,record,restricted?'restricted':null);
}
function adminApplications(){const main=mateApplication();return [...(main.status!=='draft'?[{id:'application',application:main}]:[]),...(state.adminMateSamples||[]).map(application=>({id:application.id,application}))];}
function adminReviewApplication(id='application'){return id==='application'?mateApplication():(state.adminMateSamples||[]).find(a=>a.id===id);}
function saveAdminApplication(a,id,notice){
 if(id==='application'){if(notice)recordApplicationNotice(a,notice);return saveMate(a);}
 return saveOperationsRecord();
}
function compareApplications(left,right){
 const priority={pending:0,needs_info:1,approved:2,rejected:2};
 const a=left.application.revision||left.application,b=right.application.revision||right.application;
 const timestamp=value=>value==null||!Number.isFinite(new Date(value).getTime())?-Infinity:new Date(value).getTime();
 return (priority[a.status]??3)-(priority[b.status]??3)||timestamp(b.submittedAt)-timestamp(a.submittedAt)||String(left.id).localeCompare(String(right.id),'en');
}
function applicationPages(query,page,total){
 if(total<2)return '';
 const link=(number,label)=>{const params=new URLSearchParams(query);params.set('page',number);return `<a class="btn secondary small" href="#admin-guides?${esc(params.toString())}">${label}</a>`;};
 return `<nav class="rt-card-actions" aria-label="페이지 이동">${page>1?link(page-1,'이전'):''}<span>${page} / ${total}</span>${page<total?link(page+1,'다음'):''}</nav>`;
}
function mateAdmin(){const q=adminQuery();const selected=adminApplications().find(x=>x.id===q.get('record'));if(q.has('record'))return selected?mateAdminDetail(selected.application):side('admin',`${title('','신청서를 찾을 수 없어요.','',adminBack('admin-guides'))}`);const query=(q.get('query')||'').toLowerCase(),status=q.get('status')||'',rows=adminApplications().filter(({application:base})=>{const a=base.revision?{...base,...base.revision}:base,f=a.fields||{};return (!status||a.status===status)&&[f.name,f.email,f.region,mateRegionText(f.regions||[])].join(' ').toLowerCase().includes(query)&&a.status!=='draft';}).sort(compareApplications);const pages=Math.max(1,Math.ceil(rows.length/20)),page=Math.min(pages,Math.max(1,parseInt(q.get('page'),10)||1));return side('admin',`${title('','메이트 관리','메이트 등록 신청을 심사하고 승인된 메이트의 활동을 제한하거나 해제하세요.')}${adminFilter('admin-guides','활동 이름, 이메일 또는 지역 입력',[['pending','심사 대기'],['needs_info','보완 요청'],['rejected','승인 거절'],['approved','등록 완료']])}<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>메이트 목록</h2></div><div class="tablewrap"><table><thead><tr><th scope="col">활동 이름</th><th scope="col">신청 구분</th><th scope="col">활동 지역</th><th scope="col">접수일</th><th scope="col">상태</th><th scope="col" class="rt-admin-manage">관리</th></tr></thead><tbody>${rows.slice((page-1)*20,page*20).map(({id,application:base})=>{const a=base.revision?{...base,...base.revision}:base,f=a.fields||{};return `<tr><td><strong>${esc(f.name||'—')}</strong></td><td>${base.revision||base.lastApprovedRevisionAt?'재심사':'신규'}</td><td>${esc(mateRegionText(f.regions||[])||f.region||'—')}</td><td>${adminDate(a.submittedAt)}</td><td><span class="badge rt-status-badge" data-status="${esc(a.status)}">${activitySuspended(base)?'활동 정지 중':mateStatus(a.status)}</span></td>${adminDetailCell('admin-guides',id,f.name)}</tr>`;}).join('')||'<tr><td colspan="6" class="rt-admin-empty">조건에 맞는 신청서가 없습니다.</td></tr>'}</tbody></table></div>${applicationPages(q,page,pages)}</section>`);}
function adminMateSummary(a){
 const f=a.fields||{},rows=[['접수일',adminDate(a.submittedAt)],['국적',nationalityText(f.nationalities)],['활동 지역',mateRegionText(f.regions||[])||f.region],['사용 언어',mateLanguageText(f.languages)],['핸드폰 번호',f.contact],['이메일',f.email,true],['자기소개',mateBio(f),true]];
 return `<section class="rt-admin-info"><header class="rt-admin-info-heading"><h2>메이트 정보</h2><span class="badge rt-status-badge" data-status="${esc(a.status)}">${mateStatus(a.status)}</span></header><div class="rt-admin-info-identity"><span class="my-avatar">${profileAvatar(f.photo||'')}</span><strong>${esc(f.name||'—')}</strong></div>${adminFacts(rows)}</section>`;
}
function mateAdminDetail(base=mateApplication()){const a=base.revision?{...base,...base.revision}:base;return side('admin',`<div class="rt-admin-detail">${suspensionHeader(base.status==='approved'&&!base.revision?'메이트 상세':'신청서 검토',adminBack('admin-guides'),base.status==='approved'?suspensionButton(base):'')}<section class="card pad rt-admin-panel">${a.status==='draft'?'<p>제출된 신청서가 없어요.</p>':`${adminMateSummary(a)}${base.status==='approved'&&base.restrictionReason?`<div class="notice"><strong>${activitySuspended(base)?'활동 정지 중':'활동 가능'}</strong><p>${esc(base.restrictionReason)}</p>${base.restrictionEndDate?`<p>정지 종료일 · ${esc(base.restrictionEndDate)}</p>`:''}</div>`:''}${a.reason?`<div class="rt-admin-narrative"><h3>심사 사유</h3><p>${esc(a.reason)}</p></div>`:''}${a.status==='pending'?`<form id="mate-review-form" class="rt-admin-review-form"><h3>신청 심사</h3><div class="buttons"><button class="btn" type="submit">승인 · 메이트 등록 완료</button><button class="btn secondary" type="button" data-action="mate-review" data-id="needs_info">보완 요청</button><button class="btn secondary" type="button" data-action="mate-review" data-id="rejected">거절</button></div></form>`:''}`}</section></div>`);}
function confirmMateReview(status){if(!window.ReelAccess.isAdmin||!['approved','needs_info','rejected'].includes(status))return;const record=adminQuery().get('record')||'application',a=adminReviewApplication(record);if(!a||(a.revision?.status||a.status)!=='pending')return;const label=({approved:'승인',rejected:'거절',needs_info:'보완 요청'})[status];modal(`<form id="mate-review-confirm-form"><h2>신청 ${label}</h2><p>${esc((a.revision?.fields||a.fields).name)}님의 신청을 ${label}하시겠어요?</p><input type="hidden" name="record" value="${esc(record)}"><input type="hidden" name="decision" value="${status}">${status==='approved'?'':`<label>사유<textarea name="reason" required maxlength="1000" placeholder="신청자에게 안내할 구체적인 사유를 입력해 주세요."></textarea></label>`}<p class="error" id="mate-review-confirm-error" role="alert"></p><div class="buttons">${action('취소','close','secondary')}<button class="btn" type="submit">${label}</button></div></form>`);}
function reviewMate(status,reason='',record='application'){if(!window.ReelAccess.isAdmin||!['approved','needs_info','rejected'].includes(status))return false;const a=adminReviewApplication(record);if(!a)return false;if(a.revision){if(a.revision.status!=='pending'||!['approved','needs_info','rejected'].includes(status))return false;if(status!=='approved'&&!reason.trim())return false;if(status==='approved'){if(a.revision.fields.name!==a.fields.name&&mateNameProblem(a.revision.fields.name)){toast('활동 이름 중복을 다시 확인해 주세요.');return false;}a.fields=a.revision.fields;a.firstSubmittedAt||=a.submittedAt;a.submittedAt=a.revision.submittedAt;a.lastApprovedRevisionAt=new Date().toISOString();delete a.revision;}else{a.revision.status=status;a.revision.reason=reason.trim();a.revision.reviewedAt=Date.now();}return saveAdminApplication(a,record,status);}if(a.status!=='pending')return false;if(status!=='approved'&&!reason.trim()){toast('보완·거절 사유를 입력해 주세요.');return false;}a.status=status;a.reason=reason.trim();a.reviewedAt=new Date().toISOString();return saveAdminApplication(a,record,status);}

// Approved mate edits stay in memory until explicit save.
let mateEditDraft=null,mateEditSection='profile',mateEditPhotoLoading=false;
function canEditMate(){return !isGuest()&&window.ReelAccess.mode()==='guide'&&mateApplication().status==='approved';}
function editMate(section,resume=false){
 if(!canEditMate())return;
 if(!resume){mateEditDraft=mateApplication();if(mateEditDraft.revision?.status==='pending'){toast('수정 내용을 심사하고 있어요. 기존 승인 정보로 활동할 수 있어요.');return;}if(mateEditDraft.revision?.fields)mateEditDraft.fields=JSON.parse(JSON.stringify(mateEditDraft.revision.fields));mateEditSection=section;mateEditPhotoLoading=false;matePhotoRead++;}
 const a=mateEditDraft,f=a.fields;
 const body=mateEditSection==='profile'?`${profilePhotoControl('mate-edit',f.photo||'','mate-edit-photo-remove')}${mateNameField(a)}${profileChoiceField('nationalities',a.fields.nationalities??state.profile?.nationalities)}${mateField(a,'bio','자기소개','class="rt-textarea-large" rows="8" minlength="10" maxlength="1000"',true)}`:`<label>활동 분야<select name="specialty" required><option value="">활동 분야 선택</option>${mateSpecialties.map((label,i)=>`<option value="${i}" ${String(f.specialty)===String(i)?'selected':''}>${label}</option>`).join('')}</select></label><div class="mate-field"><span>활동 지역</span><div class="rt-selection-chips">${(f.regions||[]).map((region,i)=>`<button type="button" class="rt-selection-chip" data-action="mate-edit-region-remove" data-id="${i}" aria-label="${esc(mateRegionText([region])+' · '+'삭제')}">${esc(mateRegionText([region]))}${icon('close',16)}</button>`).join('')}</div><button type="button" class="mate-region-trigger" data-action="mate-edit-region">지역 추가${icon('plus')}</button></div>${mateEditLanguagePicker(f.languages)}`;
 modal(`<form id="mate-edit-form" class="rt-edit-dialog"><header class="rt-edit-dialog-head"><h2>${mateEditSection==='profile'?'메이트 프로필 편집':'메이트 활동 정보 수정'}</h2></header><div class="rt-edit-dialog-body">${body}</div><footer class="rt-edit-dialog-footer"><p id="mate-edit-error" class="error" role="alert"></p><div class="buttons">${action('취소','close','secondary')}<button type="submit" class="btn" id="mate-edit-save">수정 심사 요청</button></div></footer></form>`);
}
function mateEditLanguagePicker(values){
 const selected=mateLanguageValues(values);
 return `<fieldset class="rt-choice-picker rt-choice-picker--chips"><legend>사용 언어</legend><p class="hint">여러 개 선택할 수 있어요.</p><div class="rt-selection-chips" data-language-chips>${mateEditLanguageChips(selected)}</div><details><summary data-profile-choice-summary>언어 추가</summary><label class="sr-only" for="mate-language-search">언어 검색</label><div class="rt-choice-picker-search"><input id="mate-language-search" type="search" placeholder="언어 검색" data-profile-choice-search autocomplete="off"><button type="button" class="iconbtn" data-action="profile-choice-close" aria-label="닫기">${icon('close',18)}</button></div><div class="rt-choice-picker-list">${profileLanguageCodes.map(code=>`<label class="rt-multi-choice" data-profile-choice-option data-search="${esc((communicationLanguageLabel(code)+' '+localeName(code,'language','en')+' '+code).toLocaleLowerCase())}"><input type="checkbox" name="languages" value="${code}" ${selected.includes(code)?'checked':''}><span>${icon('check',16)}${esc(localeName(code,'language'))}</span></label>`).join('')}</div><p class="hint" data-profile-choice-empty hidden>검색 결과가 없어요. 다른 검색어를 입력해 주세요.</p></details></fieldset>`;
}
function mateEditLanguageChips(values){return values.map(code=>`<button type="button" class="rt-selection-chip" data-action="mate-language-remove" data-id="${code}" aria-label="${esc(localeName(code,'language')+' · '+ '삭제')}">${icon('check',16)}${esc(localeName(code,'language'))}${icon('close',16)}</button>`).join('');}
function saveMateEdit(form){
 if(!canEditMate()||!mateEditDraft||mateEditPhotoLoading)return;
 captureMate(form,mateEditDraft);const f=mateEditDraft.fields,current=mateApplication();let problem='';
 if(mateEditSection==='profile'){
  f.name=String(f.name||'').normalize('NFKC').trim();f.bio=String(f.bio||'').trim();
  const changed=f.name!==current.fields.name;
  problem=changed?mateNameProblem(f.name):'';
  if(!problem&&!f.photo)problem='프로필 사진을 등록해 주세요.';
  if(!problem&&(f.bio.length<10||f.bio.length>1000))problem='자기소개는 10~1,000자로 입력해 주세요.';
  if(!problem&&changed&&f.nameChecked!==normalizeNickname(f.name))problem='닉네임 중복 확인을 먼저 해주세요.';
 }else if(!validMateRegions(f.regions)||!validMateLanguages(f.languages)||!/^\d+$/.test(String(f.specialty))||!mateSpecialties[Number(f.specialty)])problem='활동 분야, 지역과 언어를 선택해 주세요.';
 if(problem){$('#mate-edit-error').textContent=problem;return;}
 const keys=mateEditSection==='profile'?['name','nameChecked','photo','bio','nationalities']:['specialty','regions','languages'];
 const revised=JSON.parse(JSON.stringify(current.revision?.fields||current.fields));for(const key of keys)revised[key]=f[key];
 if(mateEditSection==='activity'){revised.region=mateRegionText(f.regions);delete revised.range;}current.revision={status:'pending',fields:revised,submittedAt:Date.now(),reason:''};(current.submissionHistory||=[]).push({at:current.revision.submittedAt,kind:'revision'});
 if(saveMate(current)){mateEditDraft=null;$('#dialog').close();render();toast('수정 심사를 요청했어요. 승인 전까지 기존 정보로 활동해요.');}
}
function readMateEditPhoto(input){
 const file=input.files?.[0],draft=mateEditDraft;if(!file||!draft)return;
 const error=$('#mate-edit-error');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1048576){error.textContent='1MB 이하의 JPG·PNG·WebP 사진을 선택해 주세요.';input.value='';return;}
 const token=++matePhotoRead,form=$('#mate-edit-form');mateEditPhotoLoading=true;$('#mate-edit-save').disabled=true;error.textContent='';
 const reader=new FileReader();const active=()=>token===matePhotoRead&&draft===mateEditDraft&&form===$('#mate-edit-form')&&$('#dialog').open;
 reader.onload=()=>{if(!active())return;draft.fields.photo=reader.result;mateEditPhotoLoading=false;$('#mate-edit-save').disabled=false;$('#mate-edit-photo-preview').innerHTML=profileAvatar(reader.result);$('#mate-edit-photo-clear').hidden=false;$('#mate-edit-camera-button').hidden=true;};
 reader.onerror=()=>{if(!active())return;mateEditPhotoLoading=false;$('#mate-edit-save').disabled=false;error.textContent='사진을 불러오지 못했어요. 다시 선택해 주세요.';};reader.readAsDataURL(file);
}

function mateAccount(){
 const a=mateApplication(),f=a.fields||{};
 const rows=[['활동 분야',f.specialty!==undefined?mateSpecialties[Number(f.specialty)]:''],['활동 지역',mateRegionText(f.regions)],['사용 언어',mateLanguageText(f.languages)]];
 return `<section class="my-page"><div class="my-heading"><a class="my-settings-button" href="#settings" aria-label="설정">${icon('settings')}</a></div><div class="rt-card-stack">${a.revision?`<section class="card pad"><h2>프로필 수정 심사</h2><p>${esc(mateStatus(a.revision.status))}</p><p>${esc(a.revision.reason||'승인 전까지 기존 프로필과 활동 권한을 유지해요.')}</p></section>`:''}<section class="card pad rt-profile-card"><div class="rt-profile-identity"><span class="my-avatar">${profileAvatar(f.photo||'')}</span><div><span class="rt-profile-label">메이트 프로필</span><h2>${esc(f.name||'메이트')}</h2></div></div><p class="rt-profile-bio">${esc(f.bio||'등록한 소개가 없어요.')}</p><div class="rt-card-actions"><button type="button" class="btn secondary small" data-action="mate-edit-profile">${icon('edit',18)} 프로필 편집</button><button type="button" class="btn secondary small" data-action="mate-preview-profile">공개 프로필 보기</button></div></section><section class="card pad rt-info-card"><h2>메이트 활동 정보</h2>${rows.some(([,value])=>value)?`<dl class="rt-fact-list">${rows.filter(([,value])=>value).map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:'<p class="rt-info-note">등록한 활동 정보가 없어요.</p>'}<div class="rt-card-actions"><button type="button" class="btn secondary small" data-action="mate-edit-activity">${icon('edit',18)} 활동 정보 수정</button></div></section><section class="card pad rt-info-card rt-info-card--private"><h2>${icon('lock',18)}신청 정보<span class="rt-private-label">비공개</span></h2>${matePrivateDetails(f)}</section></div></section>`;
}
function account(){
 if(window.ReelAccess.mode()==='guide')return mateAccount();
 return `<section class="my-page"><div class="my-heading"><a class="my-settings-button" href="#settings" aria-label="설정">${icon('settings')}</a></div><button type="button" class="my-profile" data-action="edit-profile" aria-label="프로필 편집"><span class="my-avatar">${profileAvatar()}</span><span class="my-profile-copy"><strong>${esc(state.profile?.nickname||'여행자')}</strong><small>${state.profile?.nickname?'프로필 편집':'닉네임과 사진을 등록해 보세요'}</small></span><span class="profile-edit-chevron" aria-hidden="true">${icon('chevronRight')}</span></button>${window.ReelAccess.mode()==='guide'?'':mateEntry()}</section>`;}


// Sign out of this browser session without deleting account data.
function logoutDialog(){
 if(isGuest()||window.ReelAccess.isAdmin)return;
 modal(`<h2>로그아웃할까요?</h2><p>여행과 예약, 메이트 등록 정보는 그대로 유지돼요.</p><div class="buttons">${action('취소','close','secondary')}${action('로그아웃','confirm-logout')}</div>`);
}
function logout(){
 if(isGuest()||window.ReelAccess.isAdmin)return;
 try{sessionStorage.removeItem(memberSessionKey);}catch{toast('로그아웃하지 못했어요. 다시 시도해 주세요.');return;}
 previewMember=false;window.ReelAccess.switchMode('customer');
 clearTimeout(timer);clearTimeout(feeExpiryTimer);
 pendingRestaurant=null;pendingEstimate=false;pendingRequestRoute=null;pendingRecommendation=null;profileDraftPhoto='';checkedNickname='';
 signupPendingEmail='';signupMarketing=false;signupLegalAccepted=false;lastBrowseRoute='home';
 $('#dialog').close();go('home');render();toast('로그아웃했어요.');
}

// Account deletion is browser-local until server authentication is integrated.
function withdrawalKeys(){return ['ko','en'].flatMap(lang=>['', '-comparison'].map(suffix=>`reeltrip-demo-${lang}-map-v2-option-2${suffix}`));}
function withdrawalBlocked(){
 const canonical=JSON.parse(localStorage.getItem(key)||'null');const records=canonical?.globalDataVersion===1?[state,canonical]:[state,...withdrawalKeys().map(k=>JSON.parse(localStorage.getItem(k)||'null')).filter(Boolean)];
 return records.some(record=>[record.booking,...(record.bookingHistory||[]),...(record.matchingContexts||[]).map(x=>x.booking)].some(b=>b&&!isOperationsSample(b)&&(!['completed','cancelled'].includes(b.status)||(ownsMateBooking(b)&&pendingRefund(b))||b.disputeStatus==='open')));
}
function withdrawalDialog(){
 if(isGuest()||window.ReelAccess.isAdmin)return;
 try{withdrawalBlocked();}catch{toast(signupText('flowSaveError'));return;}
 modal(`<form id="withdraw-account-form"><h2>회원 탈퇴</h2><p>${signupText('flowDeleteBody')}</p><p>${signupText('flowDeleteKeep')}</p><p>탈퇴하면 여행자·메이트 활동을 모두 종료해요.</p><ul><li>프로필, 저장한 장소, 여행 일정, 요청·제안, 채팅·문의 기록을 삭제해요.</li><li>메이트 신청 정보와 활동 권한도 삭제해요.</li><li>삭제된 정보는 복구할 수 없어요.</li></ul><label><input type="checkbox" name="agree" required> 삭제 내용을 확인했고 회원 탈퇴에 동의해요.</label><p id="withdraw-account-error" class="error" role="alert"></p><div class="buttons">${action('취소','close','secondary')}<button type="submit" class="btn danger">${withdrawalBlocked()?signupText('flowDeleteTitle'):'탈퇴하기'}</button></div></form>`);
}
function withdrawAccount(form){
 if(isGuest()||window.ReelAccess.isAdmin||!form.elements.agree.checked)return;
 const error=$('#withdraw-account-error');
 try{
  if(withdrawalBlocked()){requestDeletion();return;}
  const directory=readNicknameDirectory();
  const retained=Object.fromEntries(Object.entries(directory).filter(([,owner])=>![nicknameOwner,'mate-demo'].includes(owner)));
  localStorage.setItem(nicknameDirectoryKey,JSON.stringify(retained));
  for(const k of [...withdrawalKeys(),deletionRequestKey,sharedNicknameKey,mateKey,notificationPreferencesKey,signupConsentKey,pushPreferencesKey,'reeltrip-prototype-access-v1'])localStorage.removeItem(k);
  sessionStorage.removeItem(memberSessionKey);
 }catch{error.textContent='탈퇴 처리를 완료하지 못했어요. 다시 시도해 주세요.';return;}
 clearTimeout(timer);previewMember=false;signupMarketing=false;state=initial();window.ReelAccess.reset();
 pendingRestaurant=null;pendingEstimate=false;pendingRequestRoute=null;pendingRecommendation=null;profileDraftPhoto='';checkedNickname='';
 $('#dialog').close();go('home');render();toast('회원 탈퇴가 완료됐어요.');
}

// Shared across website languages; browser-local until account APIs are connected.
const notificationPreferencesKey='reeltrip-notification-preferences-v1';
const signupConsentKey='reeltrip-signup-consent-v1';
const pushPreferencesKey='reeltrip-push-preferences-v1';
const consentVersion='prototype-2026-11-27';
let signupMarketing=false,signupLegalAccepted=false,pushPermissionPending=false;
function legalNotice(section){return `<p class="hint">${signupText('legalPrototype')}</p><p>${signupText(section==='terms'?'legalTermsBody':'legalPrivacyBody')}</p>${section==='privacy'?'<p>'+signupText('legalPrivacyDetails')+'</p>':''}`;}
function signupLegalFields(){return `<div class="rt-consent-list">${['terms','privacy'].map(section=>`<label class="check"><input type="checkbox" name="${section}" required>${signupText(section==='terms'?'legalTerms':'legalPrivacy')}</label><details><summary>${signupText(section==='terms'?'legalViewTerms':'legalViewPrivacy')}</summary>${legalNotice(section)}</details>`).join('')}</div>`;}
function socialSignupConsent(){signupLegalAccepted=false;signupMarketing=false;modal(`<form id="signup-social-consent-form" class="rt-preference-dialog"><h2>${signupText('legalTitle')}</h2>${signupLegalFields()}${signupNotificationConsent(false)}<p id="signup-consent-error" class="error" role="alert"></p><div class="buttons">${action(signupText('notificationCancel'),'close','secondary')}<button type="submit" class="btn">${signupText('legalContinue')}</button></div></form>`);}
function completeSocialSignup(){setPreviewMember(true);if(resumeAccountForm())return;if(!resumeSignupAction())go(window.ReelAccess.home());}
function pushPreferences(){try{return JSON.parse(localStorage.getItem(pushPreferencesKey)||'null')||{};}catch{return {};}}
function pushPermission(){return window.isSecureContext&&window.Notification&&typeof window.Notification.requestPermission==='function'?window.Notification.permission:'unsupported';}
function savePushPreferences(enabled,source){try{const previous=pushPreferences(),at=Date.now();localStorage.setItem(pushPreferencesKey,JSON.stringify({...previous,enabled,prompted:true,permission:pushPermission(),updatedAt:at,source,policyVersion:consentVersion,history:[...(previous.history||[]),{enabled,source,at,permission:pushPermission(),version:consentVersion}]}));return true;}catch{return false;}}
function pushFeedback(message){const output=$('#push-feedback');if(output)output.textContent=message;else toast(message);}
function refreshPushSettings(){const content=$('#push-settings-content');if(content)content.innerHTML=pushSettingsMarkup();}
function pushSettingsMarkup(){const permission=pushPermission(),p=pushPreferences();return `<section class="rt-preference-notes"><h3>${signupText('pushSettings')}</h3><p>${signupText(permission==='granted'?'pushGranted':permission==='denied'?'pushDenied':permission==='unsupported'?'pushUnsupported':'pushDefault')}</p><p>${signupText(p.enabled?'pushOn':'pushOff')}</p><p>${signupText('pushPrototype')}</p><p>${signupText('pushImmediate')}</p>${!p.enabled||permission!=='granted'?action(signupText('pushEnable'),'push-enable','secondary'):''}${p.enabled?action(signupText('pushDisable'),'push-disable','secondary'):''}</section>`;}
function promptTripPush(){if(pushPreferences().prompted)return;modal(`<section class="rt-preference-dialog"><h2>${signupText('pushTitle')}</h2><p>${signupText('pushIntro')}</p><p class="hint">${signupText('pushPrototype')}</p><p id="push-feedback" role="status"></p><div class="buttons">${action(signupText('pushLater'),'push-later','secondary')}${action(signupText('pushEnable'),'push-enable')}</div></section>`,'push');$('#dialog').oncancel=()=>{savePushPreferences(false,'dismiss');};}
async function enablePush(){
 if(pushPermissionPending)return;
 let permission=pushPermission();
 if(permission==='unsupported'||permission==='denied'){pushFeedback(signupText(permission==='unsupported'?'pushUnsupported':'pushDenied'));return;}
 pushPermissionPending=true;
 try{if(permission==='default')permission=await window.Notification.requestPermission();
  if(!savePushPreferences(permission==='granted','permission')){pushFeedback(signupText('notificationError'));return;}
  const message=signupText(permission==='granted'?'pushSaved':permission==='denied'?'pushDenied':'pushDefault');
  if($('#dialog').dataset.kind==='push'&&permission==='granted'){$('#dialog').close();toast(message);}else{refreshPushSettings();pushFeedback(message);}
 }catch{pushFeedback(signupText('pushError'));}finally{pushPermissionPending=false;}
}
function notificationPreferences(){try{const p=JSON.parse(localStorage.getItem(notificationPreferencesKey)||'null');return {serviceEmail:p?.serviceEmail!==false,marketingEmail:p?.marketingEmail===true};}catch{return {serviceEmail:true,marketingEmail:false};}}
function saveNotificationPreferences(serviceEmail,marketingEmail,source){try{const previous=JSON.parse(localStorage.getItem(notificationPreferencesKey)||'null')||{},at=Date.now();localStorage.setItem(notificationPreferencesKey,JSON.stringify({serviceEmail,marketingEmail,updatedAt:at,source,channel:'email',policyVersion:consentVersion,history:[...(previous.history||[]),{serviceEmail,marketingEmail,at,source,version:consentVersion}]}));return true;}catch{return false;}}
function signupNotificationConsent(includeLegal=true){return isSignIn()?'':`${includeLegal?signupLegalFields():''}<div class="rt-consent-list"><label class="check"><input id="signup-marketing" type="checkbox" name="marketingEmail" ${signupMarketing?'checked':''}>${signupText('marketingConsent')}</label></div>`;}
function saveSignupNotificationConsent(marketingEmail=signupMarketing){
 if(isSignIn())return true;
 if(!signupLegalAccepted)return false;
 let before;
 try{before=localStorage.getItem(signupConsentKey);localStorage.setItem(signupConsentKey,JSON.stringify({terms:true,privacy:true,version:consentVersion,at:Date.now(),language:signupLanguage(),source:current()==='signup'?'social-demo':'email-demo',prototype:true}));
  if(!saveNotificationPreferences(notificationPreferences().serviceEmail,marketingEmail,'signup')){if(before===null)localStorage.removeItem(signupConsentKey);else localStorage.setItem(signupConsentKey,before);return false;}
  signupMarketing=false;signupLegalAccepted=false;return true;
 }catch{return false;}
}
function notificationSettings(){const p=notificationPreferences();modal(`<form id="notification-settings-form" class="rt-preference-dialog"><header><h2>${signupText('notificationSettings')}</h2><p>${signupText('notificationIntro')}</p></header><div class="rt-preference-list"><label class="rt-preference-row"><input type="checkbox" name="serviceEmail" ${p.serviceEmail?'checked':''}><span><strong>${signupText('serviceEmailTitle')}</strong><small>${signupText('serviceEmailDetail')}</small></span></label><label class="rt-preference-row"><input type="checkbox" name="marketingEmail" ${p.marketingEmail?'checked':''}><span><strong>${signupText('marketingEmailTitle')}</strong><small>${signupText('marketingEmailDetail')}</small></span></label></div><div class="rt-preference-notes"><p>${signupText('notificationHint')}</p></div><div id="push-settings-content">${pushSettingsMarkup()}</div><p id="push-feedback" role="status"></p><p id="notification-settings-error" class="error" role="alert"></p><div class="buttons">${action(signupText('notificationCancel'),'close','secondary')}<button class="btn" type="submit">${signupText('notificationSave')}</button></div></form>`);}

function settingsPage(){return `<section class="settings-page">${deletionBanner()}${window.ReelAccess.settings().replace(/<div class="account-setting-row">[\s\S]*?<\/a><\/div>/,()=>signupLanguageLink(true))}<section class="settings-group"><h2>${signupText('notificationSettings')}</h2><a href="#settings" data-action="notification-settings">${signupText('notificationSettings')}<span>${icon('chevronRight')}</span></a></section><section class="settings-group"><h2>고객센터</h2><a href="#settings" data-action="blocked-users">차단한 사용자<span>${icon('chevronRight')}</span></a><a href="#support">도움말·문의<span>${icon('chevronRight')}</span></a><a href="#policies?section=privacy">${signupText('privacyPolicyLabel')}<span>${icon('chevronRight')}</span></a><a href="#policies?section=terms">서비스 이용약관<span>${icon('chevronRight')}</span></a></section><section class="settings-group"><h2>계정</h2><a href="#settings" data-action="logout">로그아웃<span>${icon('chevronRight')}</span></a><a href="#settings" data-action="withdraw-account">회원 탈퇴<span>${icon('chevronRight')}</span></a></section></section>`;}


let supportFiles=[],supportLocation=null,supportFilesLoading=false,supportEvidenceVersion=0;
function supportEvidenceFields(){return `
  <fieldset id="support-no-show" hidden disabled>
   <legend>약속 확인</legend>
   <label>약속 장소와 시각<input name="meeting" maxlength="200" required placeholder="예: 성수역 3번 출구, 오후 1시"></label>
   <label class="check"><input type="checkbox" name="waited" required><span id="support-wait-label"></span></label>
   <p class="hint">현재 위치 또는 확인 자료를 하나 이상 첨부해 주세요.</p>
   <button type="button" class="btn secondary small" data-action="support-location">현재 위치 첨부</button>
   <p id="support-location-status" role="status"></p>
  </fieldset>
  <details class="support-files"><summary>파일 첨부</summary>
   <label>JPG, PNG, WebP, PDF · 최대 3개, 각 1MB<input type="file" id="support-files" multiple accept="image/jpeg,image/png,image/webp,application/pdf"></label>
   <p id="support-files-status" role="status"></p>
  </details>`;}

async function readSupportFiles(input){const version=++supportEvidenceVersion;supportFiles=[];supportFilesLoading=false;const files=Array.from(input.files||[]),status=$('#support-files-status');if(files.length>3||files.some(f=>!['image/jpeg','image/png','image/webp','application/pdf'].includes(f.type)||f.size>1048576)){status.textContent='파일 형식·크기·개수를 확인해 주세요.';input.value='';return;}supportFilesLoading=true;try{const loaded=await Promise.all(files.map(f=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:f.name,type:f.type,data:r.result});r.onerror=reject;r.readAsDataURL(f);})));if(version!==supportEvidenceVersion)return;supportFiles=loaded;status.textContent='확인 자료를 준비했어요.';}catch{if(version===supportEvidenceVersion){supportFiles=[];status.textContent='파일을 불러오지 못했어요.';}}finally{if(version===supportEvidenceVersion)supportFilesLoading=false;}}
function captureSupportLocation(){const output=$('#support-location-status');supportLocation=null;if(!window.navigator?.geolocation){output.textContent='위치를 확인하지 못했어요. 자료를 첨부해 주세요.';return;}output.textContent='위치를 확인하고 있어요.';window.navigator.geolocation.getCurrentPosition(p=>{if(output!==$('#support-location-status')||$('#support-no-show').disabled)return;supportLocation={lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,at:Date.now()};output.textContent='현재 위치를 첨부했어요.';},()=>{output.textContent='위치를 확인하지 못했어요. 자료를 첨부해 주세요.';},{enableHighAccuracy:true,timeout:10000,maximumAge:0});}
function refundIncidentRange(){
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
 return {first:dateAfter(today,-7),today};
}
function storeSupport(d){const refund=d.type==='fee_refund';if(refund&&!['no_show','late_no_show','disruption','other'].includes(d.refundReason))return false;if(refund){const {first,today}=refundIncidentRange();if(!/^\d{4}-\d{2}-\d{2}$/.test(d.incidentDate||'')||d.incidentDate>today||dateAfter(d.incidentDate,0)!==d.incidentDate){toast('오늘 또는 이전의 올바른 발생일을 선택해 주세요.');return false;}}const evidenceType=refund?d.refundReason:d.type;const body=String(d.body||'').trim();if(supportFilesLoading||!validEmail(d.email)||body.length<10||body.length>1000)return false;if(['no_show','late_no_show'].includes(evidenceType)&&(!d.waited||!String(d.meeting||'').trim()||(!supportLocation&&!supportFiles.length))){toast('합의한 장소·시각, 대기 확인과 위치 또는 자료를 확인해 주세요.');return false;}const ticket={id:'TK-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),type:d.type,...(allBookings().some(b=>b.id===d.bookingId)?{bookingId:d.bookingId}:{}),...(refund?{refundReason:d.refundReason,incidentDate:d.incidentDate,lateSubmission:d.incidentDate<refundIncidentRange().first}:{}),body,email:String(d.email).trim(),meeting:String(d.meeting||'').trim(),waited:!!d.waited,attachments:supportFiles,location:['no_show','late_no_show'].includes(evidenceType)?supportLocation:null,actorRole:window.ReelAccess.mode(),createdAt:Date.now(),status:'open'};state.tickets.push(ticket);ensureTicketReferences();try{stashMatching();const raw=JSON.stringify(state);localStorage.setItem(key,raw);lastSavedState=raw;}catch{state.tickets.pop();toast('저장하지 못했어요. 첨부 자료 크기를 줄여 다시 시도해 주세요.');return false;}supportFiles=[];supportLocation=null;return true;}
function ticketStatusLabel(status){return ({open:'접수',review:'접수',needs_info:'접수',resolved:'처리 완료'})[status]||status;}
function inquiryDisputeField(t){
 const linked=t.disputeBookingId?allBookings().find(row=>row.id===t.disputeBookingId):null;
 const active=linked?.disputeStatus==='open'&&linked.disputeTicketId===t.id;
 const reference=linked?bookingReferenceLabel(linked):'';
 const link=linked?`<p class="hint">${active?'운영 확인 중':'운영 확인 완료'} · <a class="textbtn" href="#admin-bookings?record=${encodeURIComponent(linked.id)}">${esc(reference)} · 예약 상세</a></p>`:'';
 if(active)return link;
 return `${link}<label class="check"><input type="checkbox" name="markDispute" aria-controls="ticket-dispute-booking"><span>관련 예약을 운영 확인 대상으로 등록</span></label><div id="ticket-dispute-booking" hidden><label>관련 예약번호<input name="disputeReference" placeholder="RS-XXXXXX" value="${esc(reference)}" disabled required></label></div>`;
}
function supportTicketCard(t){
 const attachments=(t.attachments||[]).filter(f=>/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(f.data||''));
 const reason=({no_show:'약속 장소에 오지 않았어요',late_no_show:'늦는다는 연락 후에도 만나지 못했어요',disruption:'날씨나 개인 사정으로 진행하지 못했어요',other:'그 밖의 사유'})[t.refundReason]||t.refundReason;
 const facts=[['문의 유형',supportTypeLabel(t)],['접수일',adminDate(t.createdAt)],['문의자 이메일',t.email,true]];
 if(reason)facts.push(['환급 사유',reason,true]);
 if(t.incidentDate)facts.push(['발생일',t.incidentDate]);
 if(t.lateSubmission)facts.push(['접수 기한','7일 경과 · 사유와 자료 검토 필요',true]);
 if(t.meeting)facts.push(['약속 장소와 시각',t.meeting,true]);
 if(t.waited)facts.push(['대기 확인',(t.refundReason||t.type)==='late_no_show'?'지각 연락 후 60분 대기 확인':'30분 대기 및 채팅 2회 이상 확인',true]);
 if(t.location)facts.push(['접수 위치',`${t.location.lat}, ${t.location.lng} · ±${t.location.accuracy}m · ${chatTime(t.location.at)}`,true]);
 const linkedBooking=t.disputeBookingId?allBookings().find(row=>row.id===t.disputeBookingId):null;
 const bookingLink=linkedBooking?`<a class="textbtn" href="#admin-bookings?record=${encodeURIComponent(linkedBooking.id)}">${esc(bookingReferenceLabel(linkedBooking))} · 예약 상세</a>`:'';
 const refundBooking=t.refundBookingId?allBookings().find(row=>row.id===t.refundBookingId):null;
 const refundLink=refundBooking?`<a class="textbtn" href="#admin-bookings?record=${encodeURIComponent(refundBooking.id)}">${esc(bookingReferenceLabel(refundBooking))} · 예약 상세</a>`:'<label>환급 문의 관련 예약번호 (선택)<input name="refundReference" placeholder="RS-XXXXXX"></label>';
 const evidence=t.type==='fee_refund'?`<label>자료 접수 완료일<input type="date" name="evidenceDate" ${t.createdAt?`min="${esc(new Date(t.createdAt).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}))}"`:''} max="${refundIncidentRange().today}" value="${esc(t.evidenceDate||'')}"></label><p class="hint">필요한 자료가 모두 도착하면 날짜를 기록하고, 그날부터 3영업일 이내에 이메일로 결과를 안내하세요.</p>${refundLink}`:'';
 return `<section class="card pad rt-admin-panel"><header class="rt-admin-info-heading"><h2>${esc(ticketReferenceLabel(t))}</h2><span class="badge rt-status-badge" data-status="${esc(t.status)}">${esc(ticketStatusLabel(t.status))}</span></header>${adminFacts(facts)}${bookingLink}<div class="rt-admin-narrative"><h3>문의 내용</h3><p>${esc(t.body)}</p>${attachments.length?`<div class="rt-admin-attachments">${attachments.map(f=>`<a class="btn secondary small" download="${esc(f.name)}" href="${esc(f.data)}">${esc(f.name)}</a>`).join('')}</div>`:''}</div></section>
 <section class="card pad rt-admin-panel"><h2>문의 처리</h2><form class="rt-admin-action-form" id="operations-ticket-form-${esc(t.id)}"><input type="hidden" name="ticketId" value="${esc(t.id)}"><input type="hidden" name="expectedUpdate" value="${esc(t.updatedAt||0)}">${evidence}<label class="check"><input type="checkbox" name="replySent" required><span>문의자에게 이메일 안내를 완료했습니다.</span></label><label>내부 처리 메모<textarea name="note" maxlength="1000" rows="3" required></textarea></label><button type="submit" class="btn">처리 완료</button></form></section>
 ${caseHistory(t.history?.length?t.history:t.note?[{note:t.note,status:t.status,at:t.updatedAt}]:[],entry=>entry.disputeBookingNumber?`운영 확인 중 · ${entry.disputeBookingNumber}`:ticketStatusLabel(entry.status))}`;
}

function support(){
 const supportParams=new URLSearchParams(location.hash.split('?')[1]||''),query=supportParams.get('placeQuery')||'',supportBooking=allBookings().find(b=>b.id===supportParams.get('booking'));
 return `<div class="centerbox rt-support-page">
 <h1>문의하기</h1>
 <form id="support-form">${supportBooking?`<input type="hidden" name="bookingId" value="${esc(supportBooking.id)}"><p>${esc(bookingReferenceLabel(supportBooking))} · ${esc(timeZoneLabel(supportBooking))} · ${esc(supportBooking.currency||'KRW')}</p>`:''}
  <label>문의 유형<select name="type" id="support-type"><option>장소·추출 오류</option><option>데이터·개인정보 요청</option>${guided?'<option>예약 문의</option><option>메이트 연락 불가</option><option>현금 지급 문제</option><option>메이트 지각</option><option value="fee_refund">매칭 수수료 환급 문의</option>':''}<option>기타 의견</option></select></label>
  <label id="support-refund-reason" hidden>어떤 상황이었나요?<select name="refundReason" disabled required><option value="">선택해 주세요</option><option value="no_show">약속 장소에 오지 않았어요</option><option value="late_no_show">늦는다는 연락 후에도 만나지 못했어요</option><option value="disruption">날씨나 개인 사정으로 진행하지 못했어요</option><option value="other">그 밖의 사유</option></select></label>
  <fieldset id="support-refund-date" hidden disabled><label>발생일<input type="date" name="incidentDate" required max="${refundIncidentRange().today}"></label><p class="hint">발생일부터 7일 이내에 신청해 주세요. 7일이 지났어도 접수할 수 있으며, 늦어진 사유와 확인 자료를 함께 보내 주세요. 공식 기상정보로 확인되는 악천후는 첨부를 생략할 수 있어요.</p><p class="hint">필요한 자료가 모두 접수된 날부터 3영업일 이내에 이메일로 결과를 안내해요.</p></fieldset>
  <label>문의 내용<textarea name="body" minlength="10" maxlength="1000" required placeholder="10자 이상 적어주세요">${query?esc(`장소 검색 문의: ${query}\n찾으시는 장소의 지역이나 주소를 추가로 알려주세요.`):''}</textarea></label>
  <label>답변받을 이메일<input type="email" name="email" required maxlength="254" value="${esc(mateApplication().fields.email||state.accountEmail?.address||'')}"></label>
  ${supportEvidenceFields()}
  <div class="support-submit"><button type="submit" class="btn">문의 저장</button></div>
 </form>
 <details class="support-faq"><summary>자주 묻는 질문</summary><details><summary>한글 이름을 몰라도 장소를 찾을 수 있나요?</summary><p class="muted small">공개 영상 링크에서 장소를 찾아요. 검색 결과의 주소를 확인해 주세요.</p></details><details style="margin-top:16px"><summary>${guided?'메이트가 식당 예약까지 해주나요?':'장소를 저장하면 식당도 예약되나요?'}</summary><p class="muted small">${guided?'장소 선택이나 메이트 요청만으로 식당이 예약되지는 않아요. 필요한 도움을 요청서에 적고, 메이트의 최종 제안에 포함된 범위를 확인해 주세요.':'장소 저장은 방문 계획을 정리하는 기능이에요. 식당 예약·주문 통역은 제공하지 않아요. 방문 조건과 예약 방법은 해당 매장에 별도로 확인해 주세요.'}</p></details><details style="margin-top:16px"><summary>장소를 찾지 못한 이유는 무엇인가요?</summary><p class="muted small">공개 링크로 다시 시도하거나 장소를 직접 추가해 주세요.</p></details></details></div>`;}

function policySection(){return new URLSearchParams(location.hash.split('?')[1]||'').get('section');}
function policies(){const section=policySection();const heading=section==='privacy'?'개인정보처리방침':section==='terms'?'서비스 이용약관':'이용 안내';return `<article class="legalcopy">${section==='privacy'||section==='terms'?title(heading,heading):''}${section==='privacy'||section==='terms'?legalNotice(section):''}${section==='privacy'?`<h2>개인정보</h2><p>메이트의 이메일과 휴대폰 번호는 공개 프로필에 표시되지 않아요.</p>`:section==='terms'?`<h2>장소와 지도</h2><p>사진과 지도는 방문할 곳을 살펴보기 위한 정보예요. 현재 영업시간·정확한 지점·매장 입구는 방문 전에 확인해 주세요. 지도 위 연결선은 방문 순서이며 실제 이동 경로가 아닙니다.</p><h2>사진과 콘텐츠</h2><p>원본 영상은 링크로 확인할 수 있습니다. 사진의 촬영 시점과 현재 현장 모습은 다를 수 있어요.</p>`:`<h2>장소와 지도</h2><p>사진과 지도는 방문할 곳을 살펴보기 위한 정보예요. 현재 영업시간·정확한 지점·매장 입구는 방문 전에 확인해 주세요. 지도 위 연결선은 방문 순서이며 실제 이동 경로가 아닙니다.</p><h2>개인정보</h2><p>메이트의 이메일과 휴대폰 번호는 공개 프로필에 표시되지 않아요.</p><h2>사진과 콘텐츠</h2><p>원본 영상은 링크로 확인할 수 있습니다. 사진의 촬영 시점과 현재 현장 모습은 다를 수 있어요.</p>`}${section!=='privacy'?'<h2>예약과 취소</h2><p>예약자와 메이트는 만 19세 이상이며, 미성년 참여자는 성인 보호자와 동행합니다. 예약 확정 후 날짜·인원을 바꾸려면 취소 후 새로 요청해 주세요. 첫날 예약 시작 시각 이후에는 일반 취소 대신 별도 CS로 문의해 주세요.</p><p>여행자가 예약을 취소하면 메이트가 납부한 매칭 수수료 전액을 원래 결제수단으로 환불합니다. 메이트 귀책 취소는 원칙적으로 반환하지 않으며 사고·질병·악천후는 운영팀이 확인합니다.</p><h2>지각과 노쇼</h2><p>여행자 지각 시 기존 종료 시각과 여행비는 유지됩니다. 메이트 지각 시 무료 연장 또는 시간 비례 감액을 선택해 채팅으로 합의하고, 분쟁은 CS로 문의해 주세요.</p><p>여행자가 응답하지 않으면 약속 시각부터 30분 대기하고 채팅으로 2회 이상 연락한 뒤 노쇼를 접수할 수 있습니다. 지각 연락을 받았으면 최대 60분 대기합니다. 접수 후 떠날 수 있으며 운영팀 확인 후 수수료를 반환합니다.</p><h2>메이트 선택 해제와 재모집</h2><p>메이트가 확정 전에 진행을 거절하거나 수수료 결제 기한이 지나면, 여행 시작 전에는 자동으로 다른 메이트의 제안을 받아요. 다른 유효한 제안은 바로 선택할 수 있어요. 여행 시작 시간이 지났다면 일정을 변경해 다시 요청해 주세요. 직접 요청을 철회하거나 확정된 예약을 취소하면 자동으로 다시 모집하지 않아요.</p>':''}</article>`;}
function guides(){return `<section class="rt-request-inbox"><div class="trip-mode-tabs" role="group" aria-label="메이트 메뉴"><button type="button" data-action="guides-tab" data-id="requests" aria-pressed="${guidesTab==='requests'}">${icon('mail')}<span>도착한 제안</span>${proposals().length?`<span class="trip-request-count">${proposals().length}</span>`:''}</button><button type="button" data-action="guides-tab" data-id="discover" aria-pressed="${guidesTab==='discover'}">${icon('guides')}<span>제안받기</span></button></div><section class="trip-tab-panel">${guidesTab==='requests'?guideRequests():guideDiscovery()}</section></section>`;}

function guideDiscovery(){const next=null,hasTrips=Boolean(state.trips?.length),active=matchingContexts().filter(x=>x.booking?['awaiting_mate_fee','confirmed'].includes(x.booking.status):['requested','quoted'].includes(x.request.status));return `<div class="proposal-request-options">${active.length?`<section class="card pad rt-matching-card"><div class="rt-matching-status">${icon('mail',20)}<strong>진행 중인 요청이 있어요</strong></div><p>받은 제안과 예약 진행 상황을 확인할 수 있어요.</p><div class="rt-card-actions">${action('진행 중인 요청 보기','guides-tab','secondary','data-id="requests"')}</div></section>`:''}<section class="free-quote-intro"><header class="free-quote-heading"><h2>내 여행 함께하기</h2><p>내 여행에 맞는 제안을 받아 함께할 메이트를 선택해요.</p></header><div class="free-quote-action">${hasTrips?btn('내 여행에서 선택하기','request'):action('여행 일정 만들기','new-trip')}</div></section><section class="free-quote-intro"><header class="free-quote-heading"><h2>자유 여행 함께하기</h2><p>정해진 일정 없이 자유롭게 견적을 요청해요.<br>지역과 기간을 정하면 메이트가 코스와 전체 견적을 제안해요.</p></header><div class="free-quote-action">${next?`<p class="free-quote-status">진행 중인 요청이나 예약을 먼저 확인해 주세요.</p>${btn(next.label,next.route,'secondary')}`:btn('함께할 메이트 찾기','request?mode=free','secondary')}</div></section></div>`;}



function journeyAmount(q){const code=q.currency||destinationOf(q).currency;const english=document.documentElement.lang==='en';const amount=new Intl.NumberFormat(english?'en-US':'ko-KR',{minimumFractionDigits:currencyDigits(code),maximumFractionDigits:currencyDigits(code)}).format(Number(q.amount||0));return !english&&code==='KRW'?amount+'원':code+' '+amount;}
function journeySummary(q,priceLabel='일행 전체 금액'){return `<section class="journey-summary rt-journey-detail">${q.tripTitle?`<h2>${esc(q.tripTitle)}</h2>`:''}${q.customer?`<p>여행자 · ${esc(q.customer)}</p><p>국적 · ${esc(travelerNationalityText(q))}</p>`:''}<div class="journey-guide"><span class="portrait">${esc(q.guide[0])}</span><div><h2>${esc(q.guide)}${q.guide==='매칭 전'?'':' 메이트'}</h2><p>${esc(q.region||'여행 지역')}</p>${q.feeStatus?`<p>예약번호 · ${esc(bookingReferenceLabel(q))}</p>`:''}</div></div><div class="journey-facts"><div><span>여행 날짜</span><strong>${requestPeriod(q)}</strong></div><div><span>${globalText('localTime')} · ${esc(timeZoneLabel(q))}</span><strong>${esc(q.time)}</strong></div><div><span>${globalText('language')}</span><strong>${esc(mateLanguages[q.language]||q.language||mateLanguages.en)}</strong></div><div><span>함께하는 인원</span><strong>${q.party}명</strong></div><div><span>요청 방식</span><strong>${q.requestType==='free'?'자유 견적':'내 여행 일정'}</strong></div></div>${travelerRequestNotes(q)}${q.amount!==undefined?`<div class="journey-price"><span>${priceLabel}</span><strong>${journeyAmount(q)}</strong><p>${q.status==='cancelled'?'취소된 예약의 금액 기록이며, 현금 정산이 필요하면 메이트와 확인해 주세요.':q.status==='completed'?'여행비 현금 지급·정산 내역은 메이트와 확인해 주세요.':'여행 당일 메이트에게 현금으로 지급'}</p><dl class="rt-cost-breakdown"><div><dt>포함</dt><dd>일정 준비 · 동행</dd></div><div><dt>합의 필요</dt><dd>식비 · 교통비 · 입장료 · 팁</dd></div></dl><p class="rt-cost-note">식비·교통비·입장료·팁의 포함 여부와 부담 주체, 메이트 경비는 지출 전에 채팅으로 합의해 주세요.</p></div>`:`<div class="journey-price pending"><span>예상 비용</span><strong>일정 확인 후 안내</strong><p>지금은 결제하지 않아요. 제안받은 가격을 확인하고 결정하세요.</p></div>`}</section>`;}
function travelerRequestNotes(q){const notes=q.notes??matchingContexts().find(x=>x.request?.id===(q.requestId||q.id))?.request?.notes;return notes?`<div class="rt-traveler-notes"><h3>여행자 요청사항</h3><p>${esc(notes).replace(/\n/g,'<br>')}</p></div>`:'';}
function travelerNationalityText(q){return nationalityText(q.nationalities??matchingContexts().find(x=>x.request?.id===(q.requestId||q.id))?.request?.nationalities)||'—';}
function mateRequestSummary(q){return `<section class="mate-request-summary" aria-label="여행 요청 요약"><h2>${q.requestType==='free'?esc(q.region||'여행 지역')+' · 자유 견적':'여행 요청'}</h2>${q.tripTitle?`<p><strong>${esc(q.tripTitle)}</strong></p>`:''}${q.customer?`<p>여행자 · ${esc(q.customer)}</p>`:''}<p>국적 · ${esc(travelerNationalityText(q))}</p><p>사용 언어 · ${esc(mateLanguages[q.language]||q.language||mateLanguages.en)}</p><p>${requestPeriod(q)} · ${esc(q.time)} · ${q.party}명</p><span>${globalText('localTime')} · ${esc(timeZoneLabel(q))}</span>${travelerRequestNotes(q)}${q.amount!==undefined?`<div class="summaryrow"><span>${bookingClosed(q)?'약속한 여행 금액':'현장에서 받을 현금'}</span><b>${money(q.amount,q)}</b></div>`:''}</section>`;}
function journeyPlan(plan){return `<ol class="journey-plan">${String(plan||'').split('\n').filter(line=>line.trim()).map((line,i)=>`<li><b>${i+1}</b><span>${esc(line.replace(/^\d+[.)]\s*/,''))}</span></li>`).join('')}</ol>`;}
function guidePage(){
 const params=new URLSearchParams(location.hash.split('?')[1]||'');
 if(params.get('mate')==='self'){const a=mateApplication();return `${title('','메이트 소개','')}${a.status==='approved'?matePublicProfile(a.fields):empty('공개 프로필을 찾을 수 없어요.','승인 후 공개 프로필을 확인할 수 있어요.','account','마이')}`;}
 const proposalId=params.get('proposal'),q=proposalId?proposals().find(item=>item.id===proposalId):null;
 if(proposalId&&!q)return empty('공개 프로필을 찾을 수 없어요.','도착한 제안에서 메이트를 다시 선택해 주세요.','requested','도착한 제안');
 const mate=(q?q.guideId:state.guide)==='jun'?'jun':'mina';
 const f={name:q?q.guide:mate==='jun'?'준':'미나',photo:'',region:signupText(mate+'Area'),languages:['en','ko'],bio:signupText(mate+'Intro')};
 if(contentHidden('profile',mate,'guide:'+mate))return empty(signupText('flowHidden'),signupText('flowHiddenBody'),'guides',signupText('flowHome'));
 return `${title('','메이트 소개','')}${matePublicProfile(f)}${contentSafetyButton('profile',mate)}${q?btn(`${icon('chevronLeft',20)}<span>도착한 제안으로 돌아가기</span>`,'requested','secondary rt-return-button'):''}`;
}

function requestPeriod(r){return r.endDate&&r.endDate!==r.date?`${esc(r.date)} ~ ${esc(r.endDate)}`:esc(r.date);}
function tripLength(n){return n===1?'당일':`${n-1}박 ${n}일`;}
function dateAfter(date,offset){return new Date(Date.parse(date+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);}
function itineraryRequestDays(example=false){
 if(example){const d=sampleDay();return [{date:d.date,time:d.time,stops:d.stops.map(p=>({...p}))}];}
 stashDay();return state.days.map(d=>({date:d.date,time:d.time,stops:d.ids.map(place).filter(Boolean).map(p=>({...p,duration:d.durations?.[p.id]||p.duration}))}));
}
function requestPlan(r){return (r.days?.length?r.days:[{date:r.date,stops:r.stops||[]}]).map((d,i)=>`${i+1}일차 · ${d.date}\n${d.stops.length?d.stops.map(p=>p.name).join('\n'):'메이트가 방문 코스를 제안해요.'}`).join('\n');}
function submitTravelRequest(d,{free=false,example=false}={}){
 if(!free&&!example&&d.tripId&&!selectTrip(d.tripId))return {error:'요청할 여행을 다시 선택해 주세요.'};
 const chosen=d.destinationId!==undefined?destinations[d.destinationId]:destinationOf(free?'seoul':state);if(!chosen)return {error:globalText('unsupportedBody')};
 if(!free&&!example&&chosen.id!==(state.destinationId||'seoul'))return {error:globalText('wrongPlace')};
 let days=free?[]:itineraryRequestDays(example);
 if(d.language&&!Object.hasOwn(mateLanguages,d.language)&&!['영어','English'].includes(d.language))return {error:globalText('regionMismatch')};
 const count=Number(d.dayCount),party=Number(d.party),region=String(d.destinationId?chosen.city[localeIndex()]:d.region||'').trim();
 if(free&&(!region||region.length>80))return {error:'여행 지역을 선택해 주세요.'};
 if(free&&(!Number.isInteger(count)||count<1||count>7))return {error:'여행 기간은 당일부터 6박 7일까지 선택해 주세요.'};
 if(!Number.isInteger(party)||party<1||party>99)return {error:'인원은 1명부터 99명까지 입력해 주세요.'};
 const start=free?d.date:days[0]?.date,time=free?d.time:(d.time||days[0]?.time);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||'')||!Number.isFinite(zonedInstant(start,time,chosen.timeZone))||zonedInstant(start,time,chosen.timeZone)<Date.now()+48*3600000)return {error:globalText('invalidTime')};
 if(dateAfter(start,0)!==start)return {error:'올바른 날짜를 선택해 주세요.'};
 if(free)days=Array.from({length:count},(_,i)=>({date:dateAfter(start,i),time,stops:[]}));
 if(!days.length||days.length>7||days.some((day,i)=>!Number.isFinite(Date.parse(day.date+'T12:00:00Z'))||(i&&day.date<=days[i-1].date))||Date.parse(days.at(-1).date)-Date.parse(start)>6*86400000)return {error:'내 여행의 날짜를 7일 이내의 순서대로 정리해 주세요.'};
 if(!free&&d.time)days[0].time=d.time;
 const stops=days.flatMap(day=>day.stops);
 if(!free&&!stops.length)return {error:'저장한 장소를 내 여행에 먼저 담아주세요.'};
 if(!free&&days.some(day=>day.stops.length>20))return {error:'하루에 20곳까지 요청할 수 있어요.'};
 if(!d.guideAck||!d.ack)return {error:'여행 공개와 예약 요청 안내를 확인해 주세요.'};
 const range={...destinationMeta(chosen.id),date:start,endDate:days.at(-1).date};if(matchingContexts().some(x=>['requested','quoted','matching','booked'].includes(x.request.status)&&overlaps(range,x.request)))return {error:'같은 날짜에 진행 중인 요청이나 예약이 있어요.'};
 syncConversations();stashMatching();
 state.request={...destinationMeta(chosen.id),id:'RQ-DEMO-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),status:'requested',visibility:'approved_mates',nationalities:[...(state.profile?.nationalities||[])],requestType:free?'free':'itinerary',region:free?region:[...new Set(stops.map(p=>p.area))].join(', '),date:start,endDate:days.at(-1).date,dayCount:days.length,time,party,days:JSON.parse(JSON.stringify(days)),notes:String(d.notes||'').trim().slice(0,500),guide:'매칭 전',guideId:null,tripId:free?null:(state.activeTripId||'trip-legacy'),tripTitle:free?region+' · '+tripLength(days.length):example?signupText('sampleDay'):state.title,language:['영어','English',undefined].includes(d.language)?'en':d.language,stops:JSON.parse(JSON.stringify(stops)),must:free||example?[]:state.must.filter(id=>stops.some(p=>p.id===id)),createdAt:Date.now()};
 state.quote=null;state.proposals=[];state.booking=null;state.review=null;state.messages=[];state.rating=0;save();return {route:'requested'};
}
function request(){

 const params=new URLSearchParams(location.hash.split('?')[1]||''),free=params.get('mode')==='free',example=params.get('sample')==='1',tripId=params.get('trip');
 if(!free&&!example){
  ensureDays();stashDay();stashTrip();
  if(!tripId)return `${title('1 / 2','함께할 여행을 선택해 주세요','여행을 선택한 다음 요청 내용을 작성해요.')}<div class="my-trip-list">${state.trips.map(t=>tripListCard(t,true)).join('')}</div>`;
  if(!state.trips.some(t=>t.id===tripId))return empty('여행을 찾을 수 없어요.','요청할 여행을 다시 선택해 주세요.','request','여행 다시 선택');
  if(state.activeTripId!==tripId)selectTrip(tripId);
 }
 const days=free?[]:itineraryRequestDays(example);
 if(!free&&!days.some(d=>d.stops.length))return empty('내 여행을 먼저 만들어보세요','그 이후 메이트를 요청할 수 있어요','trips','내 여행 만들기');
 return `${!free&&!example?title('2 / 2','요청 내용을 작성해 주세요','선택한 여행을 확인하고 메이트에게 필요한 도움을 알려주세요.'):''}${free?'':`<section class="handoff card pad"><span class="badge">${days.length===1?'당일 여행':tripLength(days.length)}</span><h2>${esc(example?signupText('sampleDay'):state.title)}</h2>${days.map((d,i)=>`<div class="handoff-day"><p class="handoff-date">${days.length>1?`${i+1}일차 · `:''}<time datetime="${esc(d.date)}">${esc(d.date.replaceAll('-','.'))}</time></p><p class="handoff-stops">${d.stops.map(p=>esc(p.name)).join(' → ')||'메이트에게 코스 추천을 부탁해요.'}</p></div>`).join('')}${example?'':`<div class="rt-card-actions rt-card-actions-equal">${btn('여행 다시 선택','request','secondary')}${btn('여행 수정',tripDetailRoute(),'secondary')}</div>`}</section>`}<p class="request-intro request-intro-outside">${free?'지역과 기간만 정하면 메이트가 코스를 제안해요.':'내 여행의 날짜별 장소를 메이트에게 전달해요.'}</p><form id="request-form" class="card pad" data-request-type="${free?'free':'itinerary'}">${!free?`<input type="hidden" name="destinationId" value="${esc(state.destinationId||'seoul')}"><p class="hint">${esc(timeZoneLabel(state))} · ${destinationOf(state).currency}</p>`:''}${!free&&!example?`<input type="hidden" name="tripId" value="${esc(tripId)}">`: ''}${free?`${destinationFields(params.get('destination')==='unsupported'?'unsupported':destinations[params.get('destination')]?params.get('destination'):'seoul','request-destination')}<div class="formrow request-date-row"><label>출발일<input type="date" name="date" required value="${future()}"></label><label>여행 기간<select name="dayCount">${[1,2,3,4,5,6,7].map(n=>`<option value="${n}">${tripLength(n)}</option>`).join('')}</select></label></div><label>첫날 만날 시간 (여행지 현지 시간)<input type="time" name="time" required value="10:00"></label><p class="hint">숙소 예약·24시간 동행은 포함되지 않아요.</p>`:`<label>첫날 만날 시간 (여행지 현지 시간)<input type="time" name="time" required value="${esc(days[0]?.time||'10:00')}"></label>`}<div class="formrow"><label>인원<input name="party" type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" required value="${esc(state.party)}"></label><label>여행 중 사용할 언어<select name="language">${Object.entries(mateLanguages).map(([id,label])=>`<option value="${id}" ${id===defaultRequestLanguage()?'selected':''}>${esc(label)}</option>`).join('')}</select></label></div><label>원하는 활동이나 도움 (선택)<textarea name="notes" maxlength="500" placeholder="예: 맛집과 쇼핑, 현지어 주문 도움, 꼭 가고 싶은 장소"></textarea></label><label class="check"><input type="checkbox" name="guideAck" required>여행 날짜·지역·인원·언어·방문 장소·요청사항과 선택 입력한 국적을 모든 승인된 메이트에게 공개합니다.</label><label class="check"><input type="checkbox" name="ack" required>제안받은 코스와 전체 금액을 확인한 뒤 메이트를 선택합니다.</label><p class="hint">출발 48시간 전까지 요청해 주세요.</p><p id="request-error" class="error" role="alert"></p><div class="rt-detail-actions"><button type="submit" class="btn">함께할 메이트 찾기</button></div></form>`;
}

function proposalTotal(q){const code=q.currency||destinationOf(q).currency;const amount=new Intl.NumberFormat(document.documentElement.lang==='en'?'en-US':'ko-KR',{minimumFractionDigits:currencyDigits(code),maximumFractionDigits:currencyDigits(code)}).format(Number(q.amount||0));return code==='KRW'&&document.documentElement.lang!=='en'?amount+'원':code+' '+amount;}
function requested(){const r=state.request;if(!r)return empty('아직 여행 요청이 없어요.','내 여행으로 제안을 받아보세요.','request','함께할 메이트 찾기');const b=state.booking?.requestId===r.id&&['awaiting_mate_fee','confirmed','completed'].includes(state.booking.status)?state.booking:null;const selected=q=>!!b&&(b.proposalId?q.id===b.proposalId:q.guideId===b.guideId&&q.version===b.quoteVersion);const list=proposals().slice().sort((a,c)=>Number(selected(c))-Number(selected(a)));return `${rematchNotice()}<section class="card pad request-summary-card"><span class="badge">${esc(r.status==='requested'?'제안 기다리는 중':statusLabel(r.status))}</span><h2>${esc(r.tripTitle||state.title)}</h2><p>${requestPeriod(r)} · ${r.party}명 · ${r.requestType==='free'?'자유 견적':(r.stops||[]).length+'곳'}</p>${travelerRequestNotes(r)}${b?`<p><span class="badge rt-status-primary">선택한 메이트</span> <strong>${esc(b.guide)} 메이트</strong></p><p class="hint">${b.status==='awaiting_mate_fee'?'메이트가 매칭 수수료를 결제하면 예약이 확정돼요.':statusLabel(b.status)}</p>`:''}<div class="rt-detail-actions">${state.booking||r.status==='booked'?btn('예약 보기','booking'):['requested','quoted'].includes(r.status)?action('제안 받기 종료하기','withdraw','secondary'):btn('함께할 메이트 찾기','request')}</div></section>${list.length?`<div class="proposal-section-heading"><h2>메이트의 제안</h2><span>${list.length}</span></div><div class="proposal-grid">${list.map(q=>`<article class="card pad proposal-card rt-card-compact rt-proposal-card">${b?`<span class="badge ${selected(q)?'rt-status-primary':''}">${selected(q)?'선택한 메이트':'미선택'}</span>`:''}<a class="guide proposal-header rt-profile-link" href="#guide?proposal=${encodeURIComponent(q.id)}" aria-label="${esc(q.guide)} · 프로필 보기"><span class="portrait">${esc(q.guide[0])}</span><div><h2>${esc(q.guide)}${q.guide==='매칭 전'?'':' 메이트'}</h2><p>프로필 보기</p></div>${icon('chevronRight',20)}</a>${[q.reason,q.message].filter((text,index,all)=>text?.trim()&&all.findIndex(value=>value?.trim()===text.trim())===index).map(text=>`<p class="proposal-description">${esc(text).replace(/\n/g,'<br>')}</p>`).join('')}<div class="rt-proposal-total"><span>여행비 총액</span><strong>${proposalTotal(q)}</strong><p>${q.party}명 기준 · 현장 현금 지급</p></div>${b||!proposalSelectable(q)?`<p class="hint proposal-validity">${b?(selected(q)?statusLabel(b.status):'선택되지 않은 제안'):!['requested','quoted'].includes(r.status)&&!state.booking?'만료 또는 철회된 제안':q.withdrawnAt?'철회된 제안':q.expires<=Date.now()?'유효기간 만료':'선택할 수 없는 제안'}</p>`:''}${selected(q)?btn('예약 보기','booking'):action('제안 자세히 보기','select-proposal','',`data-id="${esc(q.id)}"`)}</article>`).join('')}</div>`:`<div class="empty"><h2>${['requested','quoted'].includes(r.status)?'메이트의 제안을 기다리고 있어요':'제안 받기가 종료되었어요'}</h2><p>${['requested','quoted'].includes(r.status)?'메이트가 여행을 확인하고 일정과 제안을 보내드려요.':'이 요청에는 도착한 제안이 없어요. 새로운 여행으로 다시 요청할 수 있어요.'}</p></div>`}`;}

function quoteValid(){const q=state.quote,r=state.request;return !!(q&&r&&Number.isFinite(q.amount)&&q.amount>=minimumQuoteAmount(q)&&matchingFee(q)>0&&eventTime(q)>Date.now()&&proposalSelectable(q)&&r.status==='quoted'&&!state.booking&&(!q.requestId||q.requestId===r.id)&&proposals().some(p=>p.id===q.id&&p.version===q.version&&p.amount===q.amount));}
function proposalMessage(q){return q.message?`<section class="card pad quote-section"><h2>메이트가 남긴 메시지</h2><p>${esc(q.message).replace(/\n/g,'<br>')}</p></section>`:'';}
function quote(){const q=state.quote;if(!q)return empty('아직 제안이 준비되지 않았어요.','메이트가 요청한 일정을 확인하면 제안을 볼 수 있어요.','requested','요청 확인');const valid=quoteValid();return `${title('','메이트의 여행 제안','')}${journeySummary(q,bookingClosed(state.booking)?'약속한 여행 금액':'제안 여행비')}${proposalMessage(q)}<section class="card pad"><h2>${globalText('cash')}</h2><p>${globalText('cashBody')}</p><p>${globalText('noConversion')}</p></section><section class="card pad quote-section"><h2>제안받은 여행 일정</h2>${journeyPlan(q.plan)}</section><div class="bottomaction journey-action"><p>${state.booking?'확인한 제안':valid?'메이트가 수수료를 결제하면 예약이 확정돼요.':q.expires<=Date.now()?'만료된 제안이에요':'종료된 제안이에요'}</p>${state.booking?btn(bookingClosed(state.booking)?'여행 내역 보기':'예약 일정 보기','booking'):valid?btn('메이트 선택·예약 요청','checkout'):btn(signupText('compareOffers'),'requested','secondary')}</div>`;}

function requestBooking(name,email){if(window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='customer'||state.booking||!quoteValid())return false;const q=state.quote;if(!Number.isFinite(q.amount)||q.amount<minimumQuoteAmount(q)||matchingFee(q)<=0)return false;delete state.request.rematchReason;state.booking={...JSON.parse(JSON.stringify(q)),nationalities:[...(state.request.nationalities||q.nationalities||[])],notes:state.request.notes??q.notes??'',requestId:state.request.id,proposalId:q.id,id:'RT-DEMO-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),quoteVersion:q.version,status:'awaiting_mate_fee',customer:name,email,requestedAt:Date.now(),feeDeadline:Math.min(Date.now()+24*3600000,eventTime(q)),paymentMethod:'cash',feeRate:.1,feeAmount:matchingFee(q),feeStatus:'pending',cashStatus:'uncollected',policyVersion:'CASH-MATCH-10-V1'};syncConversations();state.request.status='matching';state.request.guide=q.guide;state.request.guideId=q.guideId;recordBookingNotice('selected',state.booking,['guide']);save();return true;}
function confirmMateFee(outcome){expireMateFee();const b=state.booking;if((b?.guideId||'mina')!=='mina'||window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='guide'||!b||b.status!=='awaiting_mate_fee'||b.feeStatus==='paid'||!Number.isFinite(b.feeAmount)||b.feeAmount<=0||b.feeAmount!==matchingFee(b)||activitySuspended(mateApplication())||mateConflict(b,b.guideId,b.id))return false;if(outcome!=='success'){b.feeStatus='failed';save();return false;}b.feeStatus='paid';b.feePaidAt=Date.now();b.status='confirmed';b.confirmedAt=Date.now();for(const x of matchingContexts())for(const q of x.proposals||[])if(q.id!==b.proposalId&&q.guideId===b.guideId&&overlaps(q,b)){q.unavailableAt=Date.now();q.expires=Math.min(q.expires,Date.now());}state.request.status='booked';recordBookingNotice('confirmed',b,['customer','guide']);save();return true;}
function cashNotice(amount,b=state.booking||state.quote||state.request||state){return `<section class="card pad cash-notice"><span class="badge">현장 현금 결제</span><h2>여행 당일 현금을 준비해 주세요</h2><strong>${money(amount,b)}</strong><p>${globalText('cashBody')}</p><p>${globalText('noConversion')}</p></section>`;}
// Demo grace period; production expiry and payment verification must run on the server.
function feeDeadline(b){return b.feeDeadline||Math.min((b.requestedAt||Date.now())+24*3600000,eventTime(b));}
function deadlineNotice(b){return `<div class="notice"><strong>결제 기한 · ${esc(localDateTime(feeDeadline(b),b))}</strong><br>${esc(timeZoneLabel(b))}<br>기한이 지나면 선택이 해제돼요.</div>`;}
function closeStartedRequests(){
 let changed=false;
 for(const {request,booking} of matchingContexts()){
  if(!booking&&['requested','quoted'].includes(request.status)&&bookingStarted(request)){request.status='withdrawn';changed=true;}
 }
 if(changed)save();
}
function expireAllMateFees(){
 let updated=false;
 for(const b of allBookings())if(b.status==='awaiting_mate_fee'&&!b.feeDeadline){const deadline=feeDeadline(b);if(Number.isFinite(deadline)){b.feeDeadline=deadline;updated=true;}}
 if(updated)save();
 const original=state.request?.id;for(const x of matchingContexts()){if(x.booking?.status==='awaiting_mate_fee'&&feeDeadline(x.booking)<=Date.now()){activateMatching(x.request.id);expireMateFee();}}if(original&&state.request?.id!==original)activateMatching(original);}
function expireMateFee(){const b=state.booking;if(!b||b.status!=='awaiting_mate_fee')return false;if(!b.feeDeadline)b.feeDeadline=feeDeadline(b);if(Date.now()<b.feeDeadline)return false;releaseMateSelection('expired','확정 기한 만료');return true;}
function releaseMateSelection(reason,detail){const b=state.booking;if(!b||b.status!=='awaiting_mate_fee')return false;b.status='cancelled';b.feeStatus='void';b.cancelReason=detail;recordBookingNotice('released',b,reason==='expired'?['customer','guide']:['customer']);if(state.request){state.request.status='withdrawn';state.request.rematchReason=reason;}syncConversations();if(!resumeMatching())save();return true;}
function resumeMatching(){const b=state.booking,r=state.request;if(!b||b.status!=='cancelled'||b.feeStatus!=='void'||!r||r.id!==b.requestId||!(eventTime(r)>Date.now()))return false;syncConversations();state.bookingHistory=state.bookingHistory||[];state.bookingHistory.push(JSON.parse(JSON.stringify(b)));state.proposals=proposals().map(q=>q.id===b.proposalId||q.guideId===b.guideId?{...q,expires:Math.min(q.expires,Date.now())}:q);state.booking=null;state.quote=null;r.status=proposals().some(q=>q.expires>Date.now())?'quoted':'requested';delete r.guide;delete r.guideId;save();return true;}
function reopenMatching(){if(window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='customer')return false;return resumeMatching();}
function rematchNotice(){const r=state.request;if(!r?.rematchReason)return '';const message=r.rematchReason==='expired'?'메이트의 확정 기한이 지났어요.':'메이트가 진행을 취소했어요.';return `<div class="notice" role="status">${message}<br>${['requested','quoted'].includes(r.status)?'다른 메이트의 제안을 선택할 수 있어요.':'여행 시작 시간이 지났어요. 일정을 변경해 다시 요청해 주세요.'}</div>`;}
function feeBreakdown(b){return `<div class="summaryrow"><span>여행자와 약속한 금액</span><b>${money(b.amount,b)}</b></div><div class="summaryrow"><span>매칭 수수료 10%</span><b>${money(b.feeAmount,b)}</b></div>`;}
function refundNotice(b){
 if(!b)return '';
 const amount=b.refundAmount??b.feeAmount;
 const states={
  review:guaranteedFeeRefund(b)?'전액 환불 예정':'심사 중 · 환불 여부 미확정',
  needs_info:awaitingGuaranteedRefund(b)?'전액 환불 예정':'자료 보완 요청 · 환불 보류',approved:'전액 환불 예정',processing:'환불 처리 중',
  completed:amount==null?'전액 환불 완료':`전액 환불 완료 · ${money(amount,b)}`,not_eligible:`환불 불가 · ${money(0,b)}`,failed:'환불 실패 · 미환불'
 };
 return states[b.refundStatus]?`<p class="notice">메이트 매칭 수수료 · ${states[b.refundStatus]}</p>`:'';
}
// Shared recovery views; external authentication and payment verification are server contracts.
function gapText(key){return window.ReelSignupCopy['gap'+key][localeIndex()];}
let recoveryState='',operatorAccess=['login','expired','denied'].includes(sessionStorage.getItem('reeltrip-operator-access-v1'))?sessionStorage.getItem('reeltrip-operator-access-v1'):'active';
function recoveryView(kind){const key={server:'server',permission:'permission',missing:'missing'}[kind]||'server',home=window.ReelAccess.mode()==='guide'?'guide-activity':'trips';return `<div class="rt-state-page"><section class="rt-empty-card rt-empty-plain" aria-labelledby="recovery-title"><img class="rt-empty-card-illustration" src="../assets/illustrations/search-empty.png" width="180" height="180" alt=""><h1 id="recovery-title">${gapText(key)}</h1><p>${gapText(key+'Body')}</p></section><div class="rt-page-action">${key==='server'?`<button type="button" class="btn" data-action="recovery-retry"><span>${gapText('retry')}</span>${icon('arrowRight',20)}</button>`:btn(`<span>${gapText('home')}</span>${icon('arrowRight',20)}`,home)}</div>${key==='server'?`<div class="rt-state-secondary">${btn(gapText('home'),home,'textbtn')}</div>`:''}</div>`;}
function operatorLogin(){return `<section class="card pad"><h1>${gapText(operatorAccess==='expired'?'expired':operatorAccess==='denied'?'denied':'login')}</h1><p>${gapText('accessBody')}</p><form id="operator-login-form"><label>${gapText('email')}<input name="email" type="email" required autocomplete="username"></label><button class="btn" type="submit">${gapText('enter')}</button></form></section>`;}
function paymentCheckView(b){const late=b.status!=='awaiting_mate_fee',key=late?'paymentReview':b.paymentCheck==='delayed'?'uncertain':'checking';return `${title('',gapText(key))}${mateRequestSummary(b)}<section class="card pad"><p role="status">${gapText(key+'Body')}</p>${feeBreakdown(b)}<p>${esc(bookingReferenceLabel(b))}</p><div class="rt-card-actions">${late?'':action(gapText('check'),'payment-recheck','',`data-id="${esc(b.id)}"`)}${btn(gapText('support'),'support?booking='+encodeURIComponent(b.id),'secondary')}</div></section>`;}
function startFeeCheck(outcome){expireMateFee();const b=state.booking;if(!b||b.paymentCheck||b.status!=='awaiting_mate_fee'||window.ReelAccess.mode()!=='guide'||window.ReelAccess.isAdmin||(b.guideId||'mina')!=='mina')return false;b.paymentCheck='checking';b.paymentPreviewOutcome=outcome||'success';save();go('guide-fee?record='+encodeURIComponent(b.id));render();return true;}
function recheckPayment(id){const b=allBookings().find(x=>x.id===id);if(!b?.paymentCheck||b!==state.booking||b.status!=='awaiting_mate_fee'||window.ReelAccess.mode()!=='guide'||window.ReelAccess.isAdmin)return;if(b.paymentPreviewOutcome==='delayed'){b.paymentCheck='delayed';save();render();return;}const outcome=b.paymentPreviewOutcome;delete b.paymentCheck;delete b.paymentPreviewOutcome;confirmMateFee(outcome);render();}
function refundProgress(b){
 if(!b||!['review','needs_info','approved','processing','failed','completed','not_eligible'].includes(b.refundStatus))return '';
 const status=b.refundStatus,guaranteed=awaitingGuaranteedRefund(b),settled=status==='completed',rejected=status==='not_eligible';
 const amount=settled?(b.refundAmount??b.feeAmount):rejected?0:(b.refundRequestedAmount??b.feeAmount);
 const label=settled?'환불 완료 금액':rejected?'환불 금액':['review','needs_info'].includes(status)&&!guaranteed?'검토 대상 금액':'환불 대상 금액';
 const messages={review:guaranteed?'매칭 수수료 전액 환불을 준비하고 있어요.':'환불 가능 여부를 확인하고 있어요.',needs_info:guaranteed?'전액 환불에 필요한 추가 자료를 확인해 주세요.':'환불 검토에 필요한 추가 자료를 확인해 주세요.',approved:'매칭 수수료 전액 환불이 승인됐어요.',processing:'원래 결제수단으로 환불을 처리하고 있어요.',failed:'환불 처리를 완료하지 못했어요. 문의해 주시면 확인해 드릴게요.',completed:'원래 결제수단으로 환불 처리를 완료했어요.',not_eligible:'검토 결과, 매칭 수수료 환불 대상에 해당하지 않아요.'};
 const tone=({review:'waiting',needs_info:'selected',approved:'confirmed',processing:'waiting',failed:'cancelled',completed:'confirmed',not_eligible:'expired'})[status];
 return `<section class="card pad rt-refund-card"><header class="rt-refund-heading"><h2>수수료 환불</h2><span class="badge rt-status-${tone}">${esc(refundLabel(status))}</span></header><dl class="rt-refund-amount"><dt>${label}</dt><dd>${amount==null?'—':money(amount,b)}</dd></dl><p>${messages[status]}</p>${status==='review'&&!guaranteed?'<p class="hint">승인되면 원래 결제수단으로 반환돼요.</p>':''}${['approved','processing','completed'].includes(status)?'<p class="hint">카드사 반영 시점은 결제수단에 따라 달라요.</p>':''}${b.refundPublicNote?`<div class="rt-refund-note"><h3>${gapText('refundReason')}</h3><p>${esc(b.refundPublicNote)}</p></div>`:''}<div class="rt-card-actions">${btn('환불 문의하기','support?booking='+encodeURIComponent(b.id))}</div></section>`;
}
function deletionRows(){const rows=state.adminDeletionRequests||[],request=deletionRequest();return request?[...rows.filter(x=>x.id!=='current-account'),{...request,id:'current-account',account:'Current account',status:request.status||'requested',blocked:withdrawalBlocked()}]:rows;}
function adminDeletions(){const rows=deletionRows(),id=adminQuery().get('record');if(id){const row=rows.find(x=>x.id===id);return side('admin',`<section class="card pad rt-admin-panel"><h1>${gapText('deletionDetail')}</h1>${btn(gapText('back'),'admin-support?view=deletions','secondary')}${!row?`<p>${gapText('noDeletion')}</p>`:`<dl class="rt-fact-list"><div><dt>${gapText('account')}</dt><dd>${esc(row.account)}</dd></div><div><dt>${gapText('received')}</dt><dd>${adminDate(row.at)}</dd></div><div><dt>${gapText('status')}</dt><dd>${gapText(row.status)}</dd></div></dl>${row.blocked?`<p class="notice">${gapText('holdReason')}</p>`:''}${row.note?`<p>${esc(row.note)}</p>`:''}${row.history?.length?`<ul>${row.history.map(h=>`<li>${adminDate(h.at)} · ${gapText(h.status)} · ${esc(h.note)}</li>`).join('')}</ul>`:''}${row.status==='completed'?'':`<form id="deletion-review-form"><input type="hidden" name="id" value="${esc(row.id)}"><label>${gapText('status')}<select name="status"><option value="held">${gapText('held')}</option><option value="ready">${gapText('ready')}</option><option value="completed" ${row.blocked?'disabled':''}>${gapText('completed')}</option></select></label><label>${gapText('reason')}<textarea name="note" required maxlength="1000"></textarea></label><p data-flow-error class="error" role="alert"></p><button class="btn" type="submit">${gapText('save')}</button></form>`}`}</section>`);}
return side('admin',`${title('',gapText('deletions'))}<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>${gapText('deletions')}</h2></div><div class="tablewrap"><table><thead><tr><th scope="col">${gapText('account')}</th><th scope="col">${gapText('received')}</th><th scope="col">${gapText('status')}</th><th scope="col" class="rt-admin-manage">${gapText('manage')}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.account)}</td><td>${adminDate(r.at)}</td><td>${gapText(r.status)}</td>${adminDetailCell('admin-support',r.id,r.account)}</tr>`).join('')||`<tr><td colspan="4" class="rt-admin-empty">${gapText('noDeletion')}</td></tr>`}</tbody></table></div></section>`);}
function reviewDeletion(form,data){if(!window.ReelAccess.isAdmin||operatorAccess!=='active')return;const row=deletionRows().find(x=>x.id===data.id),note=String(data.note||'').trim();if(!row||row.status==='completed'||!note||note.length>1000||!['held','ready','completed'].includes(data.status))return;if(row.blocked&&data.status!=='held'){flowError(form,gapText('cannotDelete'));return;}const updated={...row,status:data.status,note,updatedAt:Date.now(),history:[...(row.history||[]),{status:data.status,note,at:Date.now()}]};if(row.id==='current-account')localStorage.setItem(deletionRequestKey,JSON.stringify(updated));else state.adminDeletionRequests=(state.adminDeletionRequests||[]).map(x=>x.id===row.id?updated:x);save();render();}

function guideFee(){const b=displayedBooking();if(b?.paymentCheck&&(b.guideId||'mina')==='mina')return paymentCheckView(b);if(!b||(b.guideId||'mina')!=='mina')return empty('선택된 예약이 없어요.','여행자의 선택 후 수수료를 결제할 수 있어요.','guide-activity','내 활동');if(b!==state.booking)return `${title('',b.status==='cancelled'?'취소된 예약':'예약 상세',statusLabel(b.status))}${refundProgress(b)}${mateRequestSummary(b)}${proposalMessage(b)}${journeyPlan(b.plan)}`;const pending=b.status==='awaiting_mate_fee',failed=pending&&b.feeStatus==='failed',room=syncConversations().find(room=>conversationBooking(room)?.id===b.id),chatOpen=room&&conversationOpen(room);return `${failed||b.status==='cancelled'?'':title('',pending?'매칭 수수료':b.status==='cancelled'?'취소된 예약':'예약 상세',pending?'선택받았어요!':statusLabel(b.status))}${failed?`<section class="card pad rt-feedback-card rt-feedback-card--error rt-feedback-card--compact" role="alert"><span class="rt-feedback-symbol" aria-hidden="true">${icon('warning',20)}</span><div class="rt-feedback-copy"><h2>결제하지 못했어요</h2><p>예약이 아직 확정되지 않았어요.<br>결제 기한 안에 다시 시도해 주세요.</p></div></section>`:''}${refundProgress(b)}<section class="card pad quote-section">${pending?`<div class="${failed?'summaryrow':'mate-fee-amount'}"><span>릴트립에 결제할 수수료</span><strong>${money(b.feeAmount,b)}</strong></div>`:''}${pending?'':`<h2>예약 금액</h2>${feeBreakdown(b)}`}${pending?(failed?`<p class="rt-payment-deadline">결제 기한 · ${esc(localDateTime(feeDeadline(b),b))}<br><small>${esc(timeZoneLabel(b))}</small></p>`:deadlineNotice(b)):''}${pending?`<form id="mate-fee-form"><label class="check"><input type="checkbox" name="terms" required>매칭 수수료 10%와 현장 현금 지급 방식을 확인했습니다.</label><label class="developer-only">결제 결과<select name="outcome"><option value="success">결제 성공</option><option value="failure">결제 실패</option></select></label><p id="mate-fee-error" class="error" role="alert"></p></form><details class="mate-fee-details"><summary>예약 금액</summary>${feeBreakdown(b)}</details>`:''}${b.cancelReason?`<p>취소 사유 · ${esc(b.cancelReason)}</p>`:''}</section>${mateRequestSummary(b)}${proposalMessage(b)}<section class="card pad quote-section"><h2>예약 일정</h2><p>예약번호 · ${esc(bookingReferenceLabel(b))}</p>${journeyPlan(b.plan)}${chatOpen?`<p>여행자에게 반갑게 인사해 보세요.<br>만날 장소·시간과 현금 지급 시점을 함께 정해요.</p><div class="rt-detail-actions">${btn(`${icon('messages',20)}<span>여행자와 대화하기</span>`,conversationRoute(room))}</div>`:pending?'<p class="hint">수수료 결제로 예약이 확정되면 여행자와 대화할 수 있어요.</p>':''}</section>${mateTripActions(b)}${pending?`<div class="rt-floating-actions-space"><div class="bottomaction rt-floating-actions"><div class="rt-card-actions rt-card-actions-equal">${btn('진행 불가','guide-activity?decline=1','secondary')}<button type="submit" form="mate-fee-form" class="btn">${failed?'다시 결제하기':'결제하고 예약 확정'}</button></div></div></div>`:''}`;}
function mateTripActions(b){
 if(b.status!=='confirmed')return '';
 const canComplete=Date.now()>=eventTime(b,b.endDate||b.date)+4*3600000;
 const canCancel=b===state.booking&&canCancelBooking(b);
 if(!canComplete&&!canCancel)return '';
 return `<div class="rt-detail-actions">${canComplete?action('여행 완료 확인','mate-complete'):''}${canCancel?'<a class="textbtn" href="#guide-activity?cancel=1">예약 취소</a>':''}</div>`;
}
function mateStatusChip(status){const entry=({available:['available','제안 가능'],waiting:['waiting','여행자 선택 대기'],awaiting_mate_fee:['selected','수수료 결제 대기'],fee_failed:['expired','수수료 결제 실패'],confirmed:['confirmed','예약 확정'],completed:['completed','여행 완료'],expired:['expired','유효기간 만료'],not_selected:['expired','미선택'],cancelled:['cancelled','취소 완료']})[status];return `<span class="badge${entry?' rt-status-'+entry[0]:''}">${esc(entry?entry[1]:statusLabel(status))}</span>`;}
function mateFeeActions(b){if(b.status!=='awaiting_mate_fee')return '';const active=b===state.booking,context=matchingContexts().find(x=>x.booking?.id===b.id),enabled=active||!!context;const suffix=active?'':'&request='+encodeURIComponent(context?.request.id||'');return `<div class="rt-card-actions rt-card-actions-equal">${enabled?btn('진행 불가','guide-activity?decline=1'+suffix,'secondary'):'<button class="btn secondary" disabled>진행 불가</button>'}${enabled?btn(b.feeStatus==='failed'?'다시 결제하기':'예약 확정',active?'guide-fee':'guide-fee?request='+encodeURIComponent(context.request.id)):'<button class="btn" disabled>예약 확정</button>'}</div>`;}

function mateBookingCard(b){const pending=b.status==='awaiting_mate_fee';return `<section class="card pad quote-section rt-booking-card">${mateStatusChip(b.status==='awaiting_mate_fee'&&b.feeStatus==='failed'?'fee_failed':b.status)}<h2>${esc(b.tripTitle||b.region||'메이트와 함께하는 여행')}</h2><p>${requestPeriod(b)} · ${esc(b.customer)}</p><p>국적 · ${esc(travelerNationalityText(b))}</p>${pending?`<div class="summaryrow"><span>매칭 수수료 (10%)</span><strong>${money(b.feeAmount,b)}</strong></div>${deadlineNotice(b)}`:''}${pending?mateFeeActions(b):''}${!pending?`<div class="rt-booking-actions">${btn(bookingClosed(b)?'여행 내역 보기':'예약 보기',matchingContexts().some(x=>x.booking?.id===b.id)?'guide-fee?request='+encodeURIComponent(b.requestId):'guide-activity?record='+encodeURIComponent(b.id))}</div>`:''}</section>`;}
function mateProposalStatus(q){return q.withdrawnAt?'cancelled':q.expires<=Date.now()?'expired':q.unavailableAt||mateConflict(q,q.guideId)&&!allBookings().some(b=>b.proposalId===q.id&&bookingHolds(b))?'not_selected':q.activityStatus||(state.booking?.requestId===q.requestId&&state.booking.guideId!==q.guideId?'not_selected':'waiting');}
function mateActivityBookings(){const rank={awaiting_mate_fee:0,confirmed:1,completed:2,cancelled:2};return allBookings().filter(b=>b&&b.guideId==='mina').sort((a,b)=>(rank[a.status]??2)-(rank[b.status]??2)||(a.status==='awaiting_mate_fee'?feeDeadline(a)-feeDeadline(b):a.status==='confirmed'?Date.parse(a.date+'T'+(a.time||'00:00'))-Date.parse(b.date+'T'+(b.time||'00:00')):Date.parse(b.endDate||b.date)-Date.parse(a.endDate||a.date))||String(a.id).localeCompare(String(b.id)));}
function mateBookingList(bookings,params){
 const filters=[['upcoming','예정된 여행','confirmed'],['pending','확정 필요','awaiting_mate_fee'],['history','지난 내역','history']];
 const selected=params.has('decline')?'pending':filters.some(([key])=>key===params.get('filter'))?params.get('filter'):'upcoming';
 const rowsFor=status=>bookings.filter(b=>status==='history'?['completed','cancelled'].includes(b.status):b.status===status);
 const rows=rowsFor(filters.find(([key])=>key===selected)[2]);
 const emptyCopy=({upcoming:['예정된 여행이 없어요.','예약을 확정하면 여기에 표시돼요.'],pending:['확정이 필요한 예약이 없어요.','여행자가 제안을 선택하면 여기에 표시돼요.'],history:['지난 여행 내역이 없어요.','완료되거나 취소된 예약이 여기에 표시돼요.']})[selected];
 return `<nav class="rt-filter-chips" aria-label="예약 상태 필터">${filters.map(([key,label,status])=>`<a class="rt-filter-chip" href="#guide-activity?tab=bookings&filter=${key}" ${selected===key?'aria-current="page"':''}><span>${label}</span><span class="rt-filter-count">${rowsFor(status).length}</span></a>`).join('')}</nav>${rows.length?`${rows.map(mateBookingCard).join('')}`:`<section class="card pad rt-empty-card"><img class="rt-empty-card-illustration" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><h2>${emptyCopy[0]}</h2><p>${emptyCopy[1]}</p>${selected==='upcoming'?`<div class="rt-card-actions">${btn('여행 찾기','guide-desk')}</div>`:''}</section>`}`;
}
function guideActivity(){
 const b=state.booking?.guideId==='mina'?state.booking:null,bookings=mateActivityBookings(),sent=matchingContexts().flatMap(x=>x.proposals||[]).filter(q=>q.guideId==='mina'&&!bookings.some(item=>item.requestId===q.requestId&&item.guideId===q.guideId&&item.quoteVersion===q.version)).sort((a,b)=>Number(mateProposalStatus(a)!=='waiting')-Number(mateProposalStatus(b)!=='waiting')||(mateProposalStatus(a)==='waiting'?a.expires-b.expires:b.expires-a.expires)||String(a.id).localeCompare(String(b.id))),params=new URLSearchParams(location.hash.split('?')[1]||'');
 const tab=params.has('decline')||params.has('cancel')?'bookings':['sent','bookings'].includes(params.get('tab'))?params.get('tab'):'bookings';
 const record=params.get('record'),proposal=params.get('proposal'),detail=record?bookings.find(x=>x.id===record):proposal?sent.find(x=>x.id===proposal):null;
 if(detail)return `${title('',esc(detail.tripTitle||detail.region||'여행 상세'))}<div class="rt-card-stack"><section class="card pad quote-section rt-booking-card">${mateStatusChip(record?(detail.status==='awaiting_mate_fee'&&detail.feeStatus==='failed'?'fee_failed':detail.status):mateProposalStatus(detail))}${feeBreakdown({...detail,feeAmount:detail.feeAmount??Math.round(detail.amount*.1)})}${record&&detail.status==='awaiting_mate_fee'?deadlineNotice(detail)+mateFeeActions(detail):''}${detail.cancelReason?`<p>${esc(detail.cancelReason)}</p>`:''}</section>${mateRequestSummary(detail)}<section class="card pad quote-section"><h2>${record?'예약 일정':'제안 일정'}</h2>${journeyPlan(detail.plan)}</section>${proposalMessage(detail)}${!record?proposalWithdrawAction(detail):''}</div>`;
 const cancellation=canCancelBooking(b)&&((params.has('decline')&&b.status==='awaiting_mate_fee')||(params.has('cancel')&&b.status==='confirmed'));
 if(cancellation)return `${title('',b.status==='awaiting_mate_fee'?'진행 불가':'예약 취소')}<form id="mate-cancel-form" class="card pad"><h2>${esc(b.tripTitle||b.region||'메이트와 함께하는 여행')}</h2><p>${requestPeriod(b)}</p><label>사유<textarea name="reason" required minlength="2" maxlength="500"></textarea></label><p>${b.status==='awaiting_mate_fee'?'함께하기 어려운 이유를 알려주세요. 아직 확정 전이라 수수료는 발생하지 않아요. 여행 시작 전이라면 여행자가 다른 메이트를 찾을 수 있도록 다시 제안을 받아요.':'취소하게 된 이유를 알려주세요. 예약을 취소하면 결제한 수수료는 돌려받기 어려워요. 사고나 질병, 악천후로 함께하기 어려워졌다면 고객센터에 문의해 주세요. 상황을 확인한 뒤 수수료를 돌려드릴 수 있는지 안내해 드릴게요.'}</p><div class="rt-card-actions rt-card-actions-equal">${btn('돌아가기','guide-fee','secondary')}<button class="btn" type="submit">${b.status==='awaiting_mate_fee'?'진행 거절하기':'예약 취소하기'}</button></div></form>`;
 return `<nav class="rt-segmented-tabs" aria-label="내 활동 분류">${[['bookings','예약',bookings.length],['sent','보낸 제안',sent.length]].map(([key,label,count])=>`<a href="#guide-activity?tab=${key}" ${tab===key?'aria-current="page"':''}><span class="rt-tab-label">${label}</span><span class="badge">${count}</span></a>`).join('')}</nav><div class="rt-card-stack">${tab==='bookings'?mateBookingList(bookings,params):''}${tab==='sent'&&sent.length?`${sent.map(q=>`<a class="card rt-card-link" href="#guide-quote?proposal=${encodeURIComponent(q.id)}" aria-label="${esc(q.tripTitle||q.region||'여행 제안')} · 제안 상세 보기"><div class="rt-card-link-content">${mateStatusChip(mateProposalStatus(q))}<h2>${esc(q.tripTitle||q.region||'메이트와 함께하는 여행')} · ${q.party}명</h2><p>${requestPeriod(q)}</p><strong>${money(q.amount,q)}</strong></div><span class="rt-card-link-arrow">${icon('chevronRight',20)}</span></a>`).join('')}`:''}${tab==='sent'&&!sent.length?`<section class="card pad rt-empty-card"><img class="rt-empty-card-illustration" src="../assets/illustrations/proposals-empty.png" width="180" height="180" alt=""><h2>${tab==='sent'?'아직 보낸 제안이 없어요.':'아직 예약이 없어요.'}</h2><p>${tab==='sent'?'함께하고 싶은 여행을 찾아 제안해 보세요.':'여행자가 제안을 선택하면 여기에 표시돼요.'}</p><div class="rt-card-actions">${btn('여행 찾기','guide-desk')}</div></section>`:''}</div>`;
}

function checkout(){if(state.booking)return empty('이미 예약 진행 중인 제안이에요.','예약을 열어 현재 상태를 확인하세요.','booking','예약 열기');if(!quoteValid())return empty(state.quote&&state.quote.expires<=Date.now()?'제안이 만료됐어요.':'예약할 여행 제안을 확인해 주세요.','메이트의 제안을 다시 확인하고 예약해 주세요.','quote','제안 확인');const q=state.quote;return `${title('','메이트 선택·예약 요청','메이트가 매칭 수수료를 결제하면 예약이 확정돼요.')}${journeySummary(q,'현장에서 지급할 현금')}${proposalMessage(q)}<form id="checkout-form" class="card pad quote-section"><h2>예약자 정보</h2><label>메이트에게 알려줄 이름<span class="rt-field"><input name="name" required maxlength="60" placeholder="이름을 입력해주세요." value="${esc(state.profile?.nickname||'')}" autocomplete="name"></span></label><label>이메일<span class="rt-field">${icon('mail')}<input name="email" type="email" required placeholder="이메일을 입력해주세요." autocomplete="email"></span></label><label class="check"><input name="terms" type="checkbox" required>일정과 전체 금액을 확인했으며, 여행 당일 메이트에게 현금으로 지급하겠습니다.</label><label class="check"><input name="adult" type="checkbox" required>예약자는 만 19세 이상이며, 미성년 참여자는 성인 보호자와 동행합니다.</label><label class="check"><input name="pendingAck" type="checkbox" required>지금은 예약 요청이며 메이트의 수수료 결제 후 확정되는 것을 확인했습니다.</label><p id="checkout-error" class="error" role="alert"></p><div class="rt-detail-actions"><button type="submit" class="btn">메이트 선택하고 예약 요청</button></div></form>`;}

function bookingClosed(b){return ['completed','cancelled'].includes(b?.status);}
function displayedBooking(){const id=new URLSearchParams(location.hash.split('?')[1]||'').get('record');return id?allBookings().find(b=>b.id===id):state.booking;}
function booking(){const b=displayedBooking();if(!b&&state.request?.rematchReason)return requested();if(!b)return empty('아직 예약이 없어요.','메이트의 일정과 가격을 확인한 뒤 예약을 요청하세요.','requested','요청 확인');const pending=b.status==='awaiting_mate_fee',confirmed=b.status==='confirmed';return `${title('나의 메이트 여행',pending?'메이트의 확정을 기다리고 있어요':statusLabel(b.status),'')}${pending?'<div class="notice">메이트의 수수료 결제 후 예약이 확정돼요.</div>':''}${journeySummary(b,bookingClosed(b)?'약속한 여행 금액':'현장에서 지급할 현금')}${proposalMessage(b)}${confirmed?`<section class="meeting-card"><span class="badge">만나는 곳</span><h2>${globalText('meeting')}</h2><p>${requestPeriod(b)} · 첫날 ${b.time} / ${esc(timeZoneLabel(b))}</p><p class="hint">${globalText('meetingBody')}</p></section>`:''}<section class="card pad quote-section"><h2>${pending?'요청한 일정':'예약 일정'}</h2>${journeyPlan(b.plan)}</section>${b===state.booking&&canCancelBooking(b)?`<div class="rt-booking-actions">${btn(signupText('backTrips'),'trips')}${btn(pending?'예약 요청 철회':'예약 취소','cancel','secondary')}</div>`:''}${confirmed?`<section class="card pad"><h2>${globalText('cash')}</h2><p>${globalText('cashBody')}</p><p>${globalText('extrasBody')}</p><h2>${globalText('help')}</h2><p>${globalText('helpBody')}</p>${btn(globalText('help'),'support?booking='+encodeURIComponent(b.id),'secondary')}</section>`:''}${confirmed?(syncConversations().some(room=>conversationBooking(room)?.id===b.id&&conversationOpen(room))?`<div class="bottomaction journey-action">${btn('메이트에게 일정·만남 문의',conversationRoute(syncConversations().find(room=>conversationBooking(room)?.id===b.id)))}</div>`:''):''}${b.status==='cancelled'?`<section class="card pad"><p>${esc(b.cancelReason||'')}</p>${b===state.booking&&b.requestId===state.request?.id&&state.request?.rematchReason?`${rematchNotice()}<div class="rt-detail-actions">${btn('일정 변경하고 다시 요청','request','secondary')}</div>`:''}</section>`:''}${b.refundStatus&&b.refundStatus!=='none'?refundNotice(b):''}`;}

// Conversation IDs are stable across proposal revisions and booking confirmation.
function conversationKey(requestId,guideId){return JSON.stringify([requestId,guideId]);}
function ensureConversation(q,requestId=state.request?.id){
 if(!requestId||!q)return null;
 if(!Array.isArray(state.conversations))state.conversations=[];
 const guideId=q.guideId||'mina',id=conversationKey(requestId,guideId);
 let room=state.conversations.find(c=>c.id===id);
 if(!room){room={id,requestId,guideId,guide:q.guide,tripTitle:q.tripTitle||state.request?.tripTitle||state.title,endDate:q.endDate||q.date,date:q.date,customer:state.profile?.nickname||'여행자',messages:[],read:{customer:0,guide:0},createdAt:Date.now()};state.conversations.push(room);}
 return room;
}
function syncConversations(){
 if(isGuest())return [];
 if(!Array.isArray(state.conversations))state.conversations=[];
 for(const b of allBookings()){
  const requestId=b.requestId||(b===state.booking?state.request?.id:null)||b.id;
  const room=ensureConversation(b,requestId);
  if(room){
   room.bookingId=b.id;room.customer=b.customer||room.customer;room.status=b.status;room.date=b.date;room.endDate=b.endDate||b.date;room.mutualConsent=true;
   // Keep the old storage field compatible, importing its history only once.
   if(!room.legacyImported){if(b===state.booking&&!room.messages.length&&state.messages?.length)room.messages=state.messages.map(m=>({...m,sender:m.sender||'customer'}));room.legacyImported=true;}
  }
 }
 return state.conversations;
}
function conversationBooking(room){return allBookings().find(b=>conversationKey(b.requestId||b.id,b.guideId||'mina')===room.id)||null;}
function conversationEndsAt(room){
 const b=conversationBooking(room)||room;
 const end=b.endDate||b.date;
 return end?eventTime(b,dateAfter(end,1),'00:00'):NaN;
}
// Browser-local safety MVP. Replace local participant IDs with authenticated server IDs at integration.
const reportReasons={spam:'스팸·광고',abuse:'욕설·괴롭힘',fraud:'사기·금전 요구',unsafe:'부적절한 행동',other:'기타'};
function safetyRecords(){if(!Array.isArray(state.userBlocks))state.userBlocks=[];if(!Array.isArray(state.userReports))state.userReports=[];}
function safetyPair(room){return {customer:room.customerId||'customer:local',guide:'guide:'+room.guideId};}
function safetyActor(room){return safetyPair(room)[window.ReelAccess.mode()];}
function safetyTarget(room){const pair=safetyPair(room);return window.ReelAccess.mode()==='guide'?pair.customer:pair.guide;}
function safetyName(room){return window.ReelAccess.mode()==='guide'?(room.customer||'여행자'):(room.guide||'메이트');}
function ownBlock(room){safetyRecords();return state.userBlocks.find(b=>b.actor===safetyActor(room)&&b.target===safetyTarget(room));}
function conversationBlocked(room){safetyRecords();const p=safetyPair(room);return state.userBlocks.some(b=>(b.actor===p.customer&&b.target===p.guide)||(b.actor===p.guide&&b.target===p.customer));}
function safetyAllowed(room){return !isGuest()&&!window.ReelAccess.isAdmin&&!!room&&syncConversations().includes(room)&&!!safetyActor(room);}
function setUserBlock(room,blocked){
 if(!safetyAllowed(room))return false;safetyRecords();
 const existing=ownBlock(room);if(blocked&&!existing)state.userBlocks.push({actor:safetyActor(room),target:safetyTarget(room),name:safetyName(room),actorName:window.ReelAccess.mode()==='guide'?room.guide:room.customer,actorRole:window.ReelAccess.mode(),at:Date.now()});
 if(!blocked)state.userBlocks=state.userBlocks.filter(b=>b!==existing);save();return true;
}
function reportUser(room,reason,details){
 if(!safetyAllowed(room)||!Object.hasOwn(reportReasons,reason))return false;
 details=String(details||'').trim();if(details.length>1000||(reason==='other'&&!details))return false;safetyRecords();
 if(state.userReports.some(r=>r.actor===safetyActor(room)&&r.threadId===room.id))return false;
 state.userReports.push({id:'report-'+Date.now(),actor:safetyActor(room),target:safetyTarget(room),threadId:room.id,actorName:window.ReelAccess.mode()==='guide'?room.guide:room.customer,targetName:safetyName(room),actorRole:window.ReelAccess.mode(),reason,details,at:Date.now(),status:'local'});save();return true;
}
function safetyMenu(){const room=chatContext()?.room;if(!safetyAllowed(room))return;
 modal(`<h2>신고·차단</h2><p>${esc(safetyName(room))}</p><div class="rt-action-menu-list"><button type="button" class="rt-action-menu-item" data-action="user-report">${icon('warning')}<span>사용자 신고</span></button><button type="button" class="rt-action-menu-item rt-action-menu-item--danger" data-action="user-block">${icon('lock')}<span>${ownBlock(room)?'차단 해제':'사용자 차단'}</span></button></div><div class="buttons">${action('닫기','close')}</div>`);
}
function unblockNotice(){return '차단을 해제하면 채팅 이용 조건을 충족하는 대화에서 다시 메시지를 주고받을 수 있어요. 상대방이 나를 차단했거나 대화가 종료된 경우에는 메시지를 보낼 수 없어요. 신고 기록은 유지돼요.';}
function blockedUsers(){safetyRecords();const mode=window.ReelAccess.mode(),actors=new Set([publicActor(),...syncConversations().map(safetyActor)]);const blocks=state.userBlocks.filter(b=>actors.has(b.actor)&&(mode==='guide'?b.actor.startsWith('guide:'):!b.actor.startsWith('guide:')));
 modal(`<h2>차단한 사용자${blocks.length?` <span class="badge">${blocks.length}</span>`:''}</h2>${blocks.length?`<p>차단한 상대와는 모든 대화방에서 메시지를 주고받을 수 없어요. 기존 대화와 예약은 유지되며, 예약 취소는 별도로 진행해야 해요.</p><div class="rt-card-stack">${blocks.slice().sort((a,b)=>b.at-a.at).map(b=>`<section class="card pad"><div class="sectionhead"><h3>${esc(b.name)}</h3><span class="badge">차단 중</span></div><div class="rt-card-actions">${action('차단 해제','user-unblock','secondary small',`data-id="${esc(b.target)}" data-actor="${esc(b.actor)}"`)}</div></section>`).join('')}</div>`:`<section class="card pad rt-empty-card"><img class="rt-empty-card-illustration" src="../assets/illustrations/privacy-empty.png" width="180" height="180" alt=""><h3>차단한 사용자가 없어요.</h3><p>채팅방의 더보기 메뉴에서 차단할 수 있어요.</p></section>`}<div class="buttons">${action('닫기','close','secondary')}</div>`);
}
function conversationOpen(room){
 if(conversationBlocked(room))return false;
 const b=conversationBooking(room);
 return !!b&&b.feeStatus==='paid'&&room.mutualConsent===true&&b.status==='confirmed'&&Date.now()<conversationEndsAt(room);
}
function conversationStatus(room){if(conversationBlocked(room))return '차단된 대화';const b=conversationBooking(room);if(b?.status==='awaiting_mate_fee')return '메이트 결제 대기';return conversationOpen(room)?'대화 중':room.mutualConsent?'종료된 대화':'쌍방 동의 대기';}
function chatPolicyButton(){return `<button type="button" class="chat-policy-button" data-action="chat-policy" aria-label="채팅 이용 안내" title="채팅 이용 안내" aria-haspopup="dialog" aria-controls="dialog">${icon('info')}</button>`; }
function chatPolicy(){return `<h2 id="chat-policy-title">채팅 이용 안내</h2><ul class="chat-policy-list"><li>예약이 확정되면 여행자와 메이트 모두 먼저 메시지를 보낼 수 있어요.</li><li>여행 완료·취소 후에는 이전 대화만 볼 수 있어요. 대화는 여행 마지막 날 밤 12시(한국 시간)에 종료돼요.</li><li>예약 철회·취소가 완료되면 대화가 종료돼요.</li><li>텍스트만 한 번에 1,000자까지 보낼 수 있어요.</li><li>만날 장소와 시간을 확인해 주세요. 채팅으로 예약 일정·금액이 변경되지는 않아요.</li><li>메이트의 10% 수수료 결제 후 예약이 확정되며, 결제 전에는 대화할 수 없어요.</li></ul><div class="chat-policy-footer"><button type="button" class="btn secondary" data-action="close">닫기</button></div>`;}
function conversationRoute(room){return 'chat?thread='+encodeURIComponent(room.id);}
function conversationUnread(room){if(!conversationOpen(room))return 0;const mode=window.ReelAccess.mode();return room.messages.slice(room.read?.[mode]||0).filter(m=>(m.sender||'customer')!==mode).length;}
function unreadChats(){return isGuest()?0:syncConversations().reduce((sum,room)=>sum+conversationUnread(room),0);}
function conversationAccessible(room){const b=conversationBooking(room);return !b||(b.feeStatus==='paid'&&b.status!=='awaiting_mate_fee');}
function chatContext(){
 const params=new URLSearchParams(location.hash.split('?')[1]||''),rooms=syncConversations().filter(conversationAccessible);
 if(!isGuest()&&params.has('thread')){const room=rooms.find(c=>c.id===params.get('thread'));return room?{sample:false,room,booking:conversationBooking(room)||room,messages:room.messages}:null;}
 if(!isGuest()&&params.get('sample')!=='1'&&state.booking){const room=rooms.find(c=>conversationBooking(c)?.id===state.booking.id);if(room)return {sample:false,room,booking:state.booking,messages:room.messages};}
 return null;
}
function markChatRead(){
 if(isGuest()||window.ReelAccess.isAdmin||current()!=='chat')return;
 const context=chatContext();if(!context||context.sample)return;
 const room=context.room,mode=window.ReelAccess.mode();room.read=room.read||{};
 if(room.read[mode]!==room.messages.length){room.read[mode]=room.messages.length;save();}
}
function sendChatMessage(value){
 if(isGuest()||window.ReelAccess.isAdmin)return false;
 const text=String(value||'').trim(),context=chatContext();
 if(!text||text.length>1000||!context||!conversationOpen(context.room))return false;
 const list=context.messages;
 list.push({text,sender:window.ReelAccess.mode(),at:Date.now()});
 if(!context.sample&&conversationBooking(context.room)?.id===state.booking?.id)state.messages=context.messages;
 save();return true;
}
function chatTime(at){if(!Number.isFinite(at))return '';return new Intl.DateTimeFormat(signupLanguage(),{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);}
function conversationCard(room){
 const b=conversationBooking(room)||room,last=room.messages.at(-1),guideMode=window.ReelAccess.mode()==='guide',unread=conversationUnread(room),name=guideMode?(b.customer||'여행자'):room.guide;
 return `<a class="conversation-item card pad ${!conversationOpen(room)?'is-closed':unread?'is-unread':''}" href="#${esc(conversationRoute(room))}"><span class="conversation-avatar" aria-hidden="true">${esc(Array.from(name||'?')[0])}</span><div><div class="conversation-heading"><h2>${esc(name)}</h2>${last?.at?`<time datetime="${new Date(last.at).toISOString()}">${esc(chatTime(last.at))}</time>`:''}</div><p class="conversation-preview">${last&&(last.sender||'customer')===window.ReelAccess.mode()?'나: ':''}${esc(last?.text||'일정과 만남 장소를 이야기해 보세요.')}</p><p class="conversation-trip">${esc(room.tripTitle)}</p><div class="conversation-meta"><span>${requestPeriod(room)}</span>${conversationOpen(room)?'':`<span class="conversation-status">${conversationStatus(room)}</span>`}</div></div>${unread?`<span class="chat-unread" aria-label="${unread} 읽지 않은 메시지">${unread}</span>`:`<span class="conversation-chevron" aria-hidden="true">${icon('chevronRight')}</span>`}</a>`;
}
function messages(){
 const rooms=syncConversations().filter(conversationAccessible).filter(room=>room.messages.length||conversationBooking(room)?.feeStatus==='paid').slice().sort((a,b)=>Number(conversationOpen(b))-Number(conversationOpen(a))||(b.messages.at(-1)?.at||b.createdAt)-(a.messages.at(-1)?.at||a.createdAt));
 const guideMode=window.ReelAccess.mode()==='guide';
 const blank=`<section class="chat-empty rt-empty-card rt-empty-plain"><img class="rt-empty-card-illustration" src="../assets/illustrations/chat-empty.png" width="180" height="180" alt=""><h2>아직 대화가 없어요.</h2><p>${guideMode?'수수료 결제로 예약을 확정한 뒤 여행자에게 먼저 메시지를 보내 주세요.':'예약이 확정되면 먼저 메시지를 보내 만날 장소와 시간을 확인하세요.'}</p>${btn(guideMode?'공개된 여행 보기':state.request?'도착한 제안':'메이트 둘러보기',guideMode?'guide-desk':state.request?'requested':'guides','small')}</section>`;
 return `<div class="conversation-list">${rooms.length?rooms.map(conversationCard).join(''):blank}</div>`;
}
function chatDate(at,entity){return Number.isFinite(at)?new Intl.DateTimeFormat(signupLanguage(),{timeZone:entity?.timeZone||destinationOf(entity).timeZone,year:'numeric',month:'long',day:'numeric'}).format(at):'';}
function chatClock(at,entity){return Number.isFinite(at)?new Intl.DateTimeFormat(signupLanguage(),{timeZone:entity?.timeZone||destinationOf(entity).timeZone,hour:'2-digit',minute:'2-digit',hour12:false}).format(at):'';}
function chat(){
 const context=chatContext();if(!context)return messages();
 const b=context.booking,guideMode=window.ReelAccess.mode()==='guide',mode=window.ReelAccess.mode(),room=context.room,open=conversationOpen(room),booked=conversationBooking(room),name=guideMode?(b.customer||'여행자'):(room.guide||b.guide||'메이트');
 const detail=`<section class="chat-trip-context"><div><span class="chat-context-label">함께할 여행</span><strong>${esc(room.tripTitle)}</strong><p>${requestPeriod(room)} · ${esc(timeZoneLabel(b))}${booked?' · '+statusLabel(b.status):''}</p></div>${booked?btn('예약 상세',(guideMode?'guide-fee':'booking')+'?record='+encodeURIComponent(booked.id),'secondary small'):room.requestId===state.request?.id?btn('제안 확인',guideMode?'guide-desk':'requested','secondary small'):''}</section>`;
 let previousDate='';
 const history=context.messages.map((m,i)=>{
  const mine=(m.sender||'customer')===mode,date=chatDate(m.at,b),separator=date&&date!==previousDate?`<div class="chat-date"><span>${esc(date)}</span></div>`:'';previousDate=date;
  const read=mine&&(room.read?.[guideMode?'customer':'guide']||0)>i;
  return `${separator}<div class="chat-message ${mine?'is-mine':'is-peer'}"><span class="chat-sender">${mine?'나':esc(name)}</span><div class="bubble ${mine?'mine':''}">${esc(m.text)}</div><div class="chat-message-meta">${Number.isFinite(m.at)?`<time datetime="${new Date(m.at).toISOString()}">${esc(chatClock(m.at,b))}</time>`:''}${read?'<span>읽음</span>':''}</div></div>`;
 }).join('');
 const composer=open?`<form id="chat-form" class="chat-composer"><textarea name="text" rows="1" aria-label="메시지" maxlength="1000" required placeholder="메시지를 입력하세요"></textarea><button type="submit" class="btn rt-round-action" aria-label="메시지 보내기">${icon('send')}</button></form>`:`<p class="chat-closed" role="status">${conversationBlocked(room)?'차단으로 메시지를 보낼 수 없어요.':b.status==='awaiting_mate_fee'?'메이트의 수수료 결제 후 대화할 수 있어요.':b.feeStatus==='paid'&&Date.now()<conversationEndsAt(room)&&['confirmed','completed'].includes(b.status)&&!room.messages.some(m=>m.sender==='guide')?'채팅 이용 기간과 예약 상태를 확인해 주세요.':'종료된 대화는 기록만 확인할 수 있어요.'}</p>`;
 return `<div class="chat-room"><header class="chat-person"><a class="app-back" href="#messages" aria-label="이전 화면으로">${icon('chevronLeft')}</a><span class="conversation-avatar" aria-hidden="true">${esc(Array.from(name)[0])}</span><div><h1>${esc(name)}</h1></div>${action(icon('more'),'user-safety','secondary rt-round-action','aria-label="신고·차단" aria-haspopup="dialog"')}</header><div class="chat-surface">${detail}<p class="chat-system-note">일정·금액 변경은 채팅만으로 적용되지 않아요.</p><div class="chat" id="chat-log" role="log" aria-live="polite" aria-label="대화 내용" tabindex="0">${history||`<div class="chat-start"><span aria-hidden="true">${icon('messages')}</span><strong>${open?'첫 인사를 나눠보세요':'대화 기록이 없어요'}</strong><p>${open?'만날 장소와 시간을 여기서 이야기해요.':'대화가 시작되면 메시지가 여기에 모여요.'}</p></div>`}</div><div class="chat-compose-area">${composer}</div></div></div>`;
}

function refundEstimate(){return 0;}

function cancel(){const b=state.booking;if(!canCancelBooking(b))return empty('취소할 수 있는 예약이 없어요.','시작 이후 중단·취소는 별도 CS로 문의해 주세요.','booking','예약 보기');return `${title('','예약 취소')}<form id="cancel-form" class="card pad">${b.status==='awaiting_mate_fee'?'':'<p>현금 지급 전후 여부를 메이트와 확인해 주세요. 릴트립은 여행 비용을 수납하거나 자동 환불하지 않아요.</p>'}${hasPaidFee(b)?`<p>메이트 매칭 수수료 · 전액 환불 예정 · ${money(b.feeAmount,b)}</p>`:''}<textarea name="reason" aria-label="사유" placeholder="사유를 입력해주세요." required minlength="2" maxlength="500"></textarea><label class="check"><input name="terms" type="checkbox" required>즉시 예약이 취소되는 것을 확인했습니다.</label><div class="rt-detail-actions"><button type="submit" class="btn danger">${b.status==='awaiting_mate_fee'?'요청 철회':'예약 취소하기'}</button></div></form>`;}

function side(role,content){if(role==='guide')return content;const active=current()==='admin'?'admin-guides':current()==='admin-support'&&['reports','deletions'].includes(adminQuery().get('view'))?'admin-support?view='+adminQuery().get('view'):current(),pending=adminPendingCounts(),items=[['admin-guides','guides','메이트 관리'],['admin-bookings','calendar','예약 관리'],['admin-support','messages','문의 관리'],[reportsRoute,'info','신고 관리'],['admin-support?view=deletions','info',gapText('deletions')]];return `<div class="adminlayout"><aside class="rt-admin-sidebar"><a class="rt-admin-account" href="#admin"><span class="rt-admin-avatar">R</span><span><strong>운영팀</strong></span></a><div class="rt-admin-group">서비스 관리</div><details open class="rt-admin-menu"><summary>${icon('trips',18)}<strong>릴트립</strong>${icon('chevronDown',16)}</summary><nav class="sidenav" aria-label="릴트립 운영 메뉴">${items.map(([route,glyph,label])=>`<a class="${active===route?'active':''}" ${active===route?'aria-current="page"':''} href="#${route}">${icon(glyph,17)}<span>${label}</span>${pending[route]?`<b class="badge" title="처리 대기">${pending[route]}</b>`:''}${active===route?icon('chevronRight',14):''}</a>`).join('')}</nav></details>${action(gapText('logout'),'operator-logout','secondary')}</aside><section class="rt-admin-content"><div class="rt-admin-breadcrumb">서비스 관리 <span>/</span> 릴트립 <span>/</span> ${items.find(x=>x[0]===active)?.[2]||''}</div>${content}</section></div>`;}
function seedAdminSamples(){
 if(!window.ReelAccess.isAdmin||state.adminSampleSeedVersion>=5)return;
 if((state.adminSampleSeedVersion||0)<3){
  seedInitialAdminSamples();
  if(!state.tickets.some(t=>t.id==='TK-DEMO-LONG')){
   state.tickets.push({id:'TK-DEMO-LONG',type:'예약·취소',body:'다음 주 서울 여행에 가족 한 명이 더 합류하게 되어 예약 인원을 두 명에서 세 명으로 변경하고 싶습니다. 메이트와 약속한 시간과 만나는 장소는 그대로 유지할 예정입니다. 인원 변경이 가능한지, 이미 확정된 금액에 추가 비용이 발생하는지도 함께 확인해 주세요.',email:'family@example.com',status:'resolved'});
  }
 }
 state.adminMateSamples=state.adminMateSamples||[];
 for(const suffix of ['1','3']){
  const r=state.userReports?.find(item=>item.id==='REPORT-DEMO-00'+suffix&&item.target==='guide:demo'+suffix);
  if(!r||state.adminMateSamples.some(a=>a.guideId==='demo'+suffix))continue;
  state.adminMateSamples.push({id:'reported-demo-'+suffix,guideId:'demo'+suffix,status:'approved',fields:{name:r.targetName}});
 }
 updateAdminSampleLabels();state.adminSampleSeedVersion=5;save();
}
function updateAdminSampleLabels(){
 const names={'여행자 예시 A':'수아','메이트 예시 A':'하람','여행자 예시 B':'지호','메이트 예시 B':'서진','여행자 예시 C':'유진','메이트 예시 C':'가람','하늘 · 예시':'하늘','다온 · 예시':'다온','이든 · 예시':'이든'};
 const oldBio='서울의 동네 맛집과 산책 코스를 소개하는 예시 메이트입니다.';
 const updateProfile=fields=>{
  if(!fields)return false;
  let changed=false;
  if(Object.hasOwn(names,fields.name)){fields.name=names[fields.name];changed=true;}
  if(fields.bio===oldBio){fields.bio='서울의 동네 맛집과 산책 코스를 소개해요.';changed=true;}
  return changed;
 };
 for(const a of state.adminMateSamples||[])if(/^(MATE-DEMO-|reported-demo-)/.test(a.id))updateProfile(a.fields);
 const main=mateApplication();
 if(main.fields?.email==='mate@example.com'&&updateProfile(main.fields))saveMate(main);
 for(const r of state.userReports||[])if(/^REPORT-DEMO-00[123]$/.test(r.id)){
  if(Object.hasOwn(names,r.actorName))r.actorName=names[r.actorName];
  if(Object.hasOwn(names,r.targetName))r.targetName=names[r.targetName];
 }
 for(const block of state.userBlocks||[])if(/^(guide|customer):demo[123]$/.test(block.actor)){
  if(Object.hasOwn(names,block.actorName))block.actorName=names[block.actorName];
  if(Object.hasOwn(names,block.name))block.name=names[block.name];
 }
 for(const b of state.bookingHistory||[]){
  if(!/^RT-DEMO-[123]$/.test(b.id))continue;
  const i=Number(b.id.slice(-1))-1;
  if(b.customer==='여행자 예시 '+(i+1))b.customer=['수아','지호','유진'][i];
  if(b.tripTitle==='서울 여행 · 예시 '+(i+1))b.tripTitle=['성수동 산책','서울숲 나들이','남산 야경 산책'][i];
 }
}
function seedInitialAdminSamples(){
 if(!window.ReelAccess.isAdmin||state.adminSampleSeedVersion>=2)return;
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});
 if(!allBookings().length){
  state.bookingHistory=['confirmed','awaiting_mate_fee','cancelled'].map((status,i)=>{
   const date=dateAfter(today,status==='completed'?-(i+1):i+2),amount=180000+i*20000;
   return {id:'RT-DEMO-'+(i+1),requestId:'RQ-DEMO-'+(i+1),guide:i%2?'준':'미나',guideId:i%2?'jun':'mina',customer:['수아','지호','유진'][i],email:'traveler'+(i+1)+'@example.com',tripTitle:['성수동 산책','서울숲 나들이','남산 야경 산책'][i],date,endDate:date,dayCount:1,party:2,time:'13:00',status,amount,feeAmount:amount*.1,feeRate:.1,feeStatus:status==='awaiting_mate_fee'?'pending':'paid',feeDeadline:Date.now()+86400000,paymentMethod:'cash',cashStatus:'uncollected',policyVersion:'CASH-MATCH-10-V1',refundStatus:'none'};
  });
 }
 const application=mateApplication();
 if(application.status==='draft'&&!localStorage.getItem(mateKey)){
  saveMate({status:'pending',step:4,submittedAt:Date.now(),fields:{name:'하늘',email:'mate@example.com',contact:'010-0000-0000',regions:[{city:0,district:3},{city:0,district:0}],languages:['ko','en'],specialty:1,bio:'서울의 동네 맛집과 산책 코스를 소개해요.'}});
 }
  const now=Date.now();
  if(!state.tickets.length)state.tickets=[
   {id:'TK-DEMO-001',type:'예약·취소',body:'여행 일정이 변경되어 예약 취소 절차를 문의합니다.',email:'traveler1@example.com',status:'open'},
   {id:'TK-DEMO-002',type:'수수료 반환',body:'취소된 예약의 매칭 수수료 반환 진행 상황을 확인하고 싶어요.',email:'mate@example.com',status:'review',note:'취소 사유와 결제 기록 확인 중'},
   {id:'TK-DEMO-003',type:'no_show',body:'약속 장소에서 기다렸지만 여행자를 만나지 못했어요.',email:'traveler2@example.com',status:'needs_info',meeting:'성수역 3번 출구 · 오후 1시',note:'대기 시간과 연락 기록 보완 요청'},
   {id:'TK-DEMO-004',type:'계정·프로필',body:'메이트 프로필 수정 방법을 알려 주세요.',email:'mate2@example.com',status:'resolved',note:'프로필 수정과 재심사 절차 안내 완료'}
  ];
  const cancelled=allBookings().find(b=>b.status==='cancelled'&&b.id.startsWith('RT-DEMO-'));
  if(cancelled&&(!cancelled.refundStatus||cancelled.refundStatus==='none')){cancelled.refundStatus='review';cancelled.refundRequestedAmount=cancelled.feeAmount;}
  if(!state.userReports?.length)state.userReports=[
   {id:'REPORT-DEMO-001',actor:'customer:demo1',target:'guide:demo1',actorName:'수아',targetName:'하람',actorRole:'customer',threadId:'CHAT-DEMO-001',reason:'spam',details:'여행과 관계없는 광고 메시지를 반복해서 받았어요.',at:now-3600000,status:'local'},
   {id:'REPORT-DEMO-002',actor:'guide:demo2',target:'customer:demo2',actorName:'서진',targetName:'지호',actorRole:'guide',threadId:'CHAT-DEMO-002',reason:'abuse',details:'채팅 중 불쾌한 표현이 있어 확인을 요청합니다.',at:now-86400000,status:'local'}
  ];
  if(!state.userBlocks?.length)state.userBlocks=state.userReports.filter(r=>r.id.startsWith('REPORT-DEMO-')).map(r=>({actor:r.actor,target:r.target,actorName:r.actorName,name:r.targetName,actorRole:r.actorRole,at:r.at}));

 const isSample=id=>/^RT-DEMO-/.test(id||'');
 let bookingCount=0;state.bookingHistory=(state.bookingHistory||[]).filter(b=>!isSample(b.id)||++bookingCount<=3);
 let ticketCount=0;state.tickets=state.tickets.filter(t=>!/^TK-DEMO-/.test(t.id)||++ticketCount<=3);
 const base=mateApplication();
 if(!state.adminMateSamples)state.adminMateSamples=['다온','이든'].map((name,i)=>({id:'MATE-DEMO-'+(i+2),status:'pending',step:4,submittedAt:Date.now()-(i+1)*86400000,fields:{...base.fields,name,email:'mate'+(i+2)+'@example.com',bio:'서울의 동네 맛집과 산책 코스를 소개해요.'}}));
 if(!state.userReports.some(r=>r.id==='REPORT-DEMO-003'))state.userReports.push({id:'REPORT-DEMO-003',actor:'customer:demo3',target:'guide:demo3',actorName:'유진',targetName:'가람',actorRole:'customer',threadId:'CHAT-DEMO-003',reason:'other',details:'약속한 안내 내용과 달라 확인을 요청합니다.',at:Date.now()-7200000,status:'local'});
 const third=state.userReports.find(r=>r.id==='REPORT-DEMO-003');if(!state.userBlocks.some(b=>b.actor===third.actor&&b.target===third.target))state.userBlocks.push({actor:third.actor,target:third.target,actorName:third.actorName,name:third.targetName,actorRole:third.actorRole,at:third.at});
 state.adminSampleSeedVersion=2;save();
}
function adminPendingCounts(){return {[reportsRoute]:adminSafetyRecords().reports.filter(r=>!reportResolution(r)).length,'admin-guides':adminApplications().filter(({application:a})=>(a.revision?.status||a.status)==='pending').length,'admin-bookings':allBookings().filter(b=>['review','needs_info','approved','processing','failed'].includes(b.refundStatus)).length,'admin-support':state.tickets.filter(t=>['open','review'].includes(t.status)).length};}
function adminQuery(){return new URLSearchParams(location.hash.split('?')[1]||'');}
function adminDate(value){if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString(document.documentElement.lang==='en'?'en-US':'ko-KR',{timeZone:'Asia/Seoul'});}
function adminDetailCell(route,record,recordName){
 const query=adminQuery();
 query.set('record',record);
 const label=esc(recordName?`${recordName} · 상세 보기`:'상세 보기');
 return `<td class="rt-admin-manage"><a class="rt-admin-detail-link" href="#${route}?${esc(query.toString())}" aria-label="${label}" title="${label}">${icon('eye',12)}</a></td>`;
}
function adminBack(route){const q=adminQuery();q.delete('record');return `<a class="btn secondary" href="#${route}${q.size?'?'+esc(q.toString()):''}">${icon('chevronLeft',16)} 목록으로</a>`;}
function supportTypeLabel(t){return ({fee_refund:'매칭 수수료 환급 문의',no_show:'여행자 노쇼',late_no_show:'지각 후 미도착'})[t.type]||t.type||'—';}
function adminFilter(route,placeholder,options=[]){const q=adminQuery();return `<form id="admin-filter-form" class="card pad rt-admin-filter"><input type="hidden" name="route" value="${route}"><label>검색어<input type="search" name="query" value="${esc(q.get('query')||'')}" placeholder="${placeholder}"></label>${route==='admin-support'?`<label>문의 유형<select name="type"><option value="">전체 유형</option>${[...new Set(state.tickets.map(t=>t.type).filter(Boolean))].map(type=>`<option value="${esc(type)}" ${q.get('type')===type?'selected':''}>${esc(supportTypeLabel({type}))}</option>`).join('')}</select></label>`: ''}${options.length?`<label>상태<select name="status"><option value="">전체</option>${options.map(([value,label])=>`<option value="${value}" ${q.get('status')===value?'selected':''}>${label}</option>`).join('')}</select></label>`:''}<button class="btn" type="submit">검색</button><a class="btn secondary" href="#${route}">초기화</a></form>`;}
function adminBookingStatus(status){return ({matching:'awaiting_mate_fee',booked:'confirmed'})[status]||status;}
function adminBookingRows(bookings){return bookings.map(b=>`<tr><td><strong>${esc(bookingReferenceLabel(b))}</strong></td><td>${esc(b.guide)}</td><td>${requestPeriod(b)}</td><td><span class="badge rt-status-${({awaiting_mate_fee:'selected',confirmed:'confirmed',completed:'completed',cancelled:'cancelled'})[adminBookingStatus(b.status)]||'expired'}">${esc(statusLabel(b.status))}</span></td><td>${money(b.feeAmount||0,b)}</td><td>${esc(awaitingGuaranteedRefund(b)?'전액 환불 예정':refundLabel(b.refundStatus))}</td>${adminDetailCell('admin-bookings',b.id,bookingReferenceLabel(b))}</tr>`).join('')||'<tr><td colspan="7" class="rt-admin-empty">표시할 예약이 없습니다.</td></tr>';}
function adminBookingTable(bookings){return `<div class="tablewrap"><table><thead><tr><th scope="col">예약번호</th><th scope="col">메이트</th><th scope="col">여행 일정</th><th scope="col">상태</th><th scope="col">매칭 수수료</th><th scope="col">수수료 반환 상태</th><th scope="col" class="rt-admin-manage">관리</th></tr></thead><tbody>${adminBookingRows(bookings)}</tbody></table></div>`;}

function publicRequestMatch(r){
 const regions=mateApplication().fields?.regions||[];
 const area=[r.region,...(r.stops||[]).map(p=>[p.area,p.address].filter(Boolean).join(' '))].filter(Boolean).join(' ').toLowerCase();
 const cityAliases=['서울 Seoul','부산 Busan','대구 Daegu','인천 Incheon','광주 Gwangju','대전 Daejeon','울산 Ulsan','세종 Sejong','경기 Gyeonggi','강원 Gangwon','충북 Chungbuk','충남 Chungnam','전북 Jeonbuk','전남 Jeonnam','경북 Gyeongbuk','경남 Gyeongnam','제주 Jeju'];
 const targetIndex={tokyo:17,bangkok:18,paris:19}[r.destinationId];
 const region=targetIndex!==undefined?regions.some(v=>v.city===targetIndex):regions.some(v=>{const names=v.district==='all'?(cityAliases[v.city]||'').split(' '):[mateDistrictsFor(v.city)[v.district]];return names.some(name=>name&&area.includes(name.toLowerCase()));});
 return {region,available:requestAvailable(r)};
}
function publicTravelRequests(requests=matchingContexts().map(x=>x.request)){
 return requests.filter(r=>r&&!contentHidden('request',r.id,r.customerId||'customer:local')&&!bookingStarted(r)&&['requested','quoted'].includes(r.status)&&(!r.visibility||r.visibility==='approved_mates')&&state.booking?.requestId!==r.id&&requestAvailable(r))
 .sort((a,b)=>{const x=publicRequestMatch(a),y=publicRequestMatch(b);return Number(y.region&&y.available)-Number(x.region&&x.available)||Number(y.available)-Number(x.available)||Number(y.region)-Number(x.region)||(b.createdAt||0)-(a.createdAt||0)||String(a.id).localeCompare(String(b.id));});
}
function guideDesk(){const rows=publicTravelRequests(),b=state.booking,activeBooking=b?.guideId==='mina'&&['awaiting_mate_fee','confirmed'].includes(b.status)?b:null;return `<div class="pagehead"><div><p class="muted">활동 지역·가능 날짜에 맞는 요청부터 표시해요.</p></div></div>${activeBooking?mateBookingCard(activeBooking):''}${rows.length?rows.map(r=>{
 const match=publicRequestMatch(r);
 const sent=proposals().some(q=>q.guideId==='mina'&&q.expires>Date.now()&&(!q.requestId||q.requestId===r.id));
 const region=String(r.region||'').trim()||[...new Set((r.stops||[]).map(p=>String(p.area||'').trim()).filter(Boolean))].join(', ');
 return `<section class="card pad rt-request-card"><div class="rt-request-badges">${mateStatusChip(sent?'waiting':'available')}${match.region&&match.available?'<span class="badge">활동 지역·날짜 일치</span>':''}</div><h2>${requestPeriod(r)}</h2>${region?`<p class="rt-request-region">${icon('location',18)}<span>${esc(region)}</span></p>`:''}<dl class="rt-request-facts"><div><dt>시작 시간</dt><dd>${esc(r.time||'—')}</dd></div><div><dt>여행 인원</dt><dd>${esc(r.party)}명</dd></div><div><dt>사용 언어</dt><dd>${esc(r.language||'영어')}</dd></div><div><dt>국적</dt><dd>${esc(nationalityText(r.nationalities)||'—')}</dd></div></dl>${!match.available?'<p class="hint">확정된 예약과 날짜가 겹쳐요. 다른 요청을 확인해 주세요.</p>':''}<div class="rt-card-actions">${btn(sent?'보낸 제안 보기':'일정 보고 제안하기','guide-quote?request='+encodeURIComponent(r.id))}${contentSafetyButton('request',r.id)}</div></section>`;
 }).join(''):empty('새 요청이 없어요.','여행자가 제안 받기를 요청하면 여기서 확인할 수 있어요.','guide-activity','내 활동')}`;}


let quoteMapRequest='',quoteMapDay=0;
function updateQuoteMap(day=null,focus=null){
 const form=$('#quote-form'),draft=form?{amount:form.elements.amount?.value,plan:form.elements.plan?.value,ack:form.elements.ack?.checked}:null;
 if(day!==null)quoteMapDay=day;if(focus!==null)state.focus=focus;
 render();
 const next=$('#quote-form');if(next&&draft){for(const key of ['amount','plan'])if(next.elements[key]&&draft[key]!==undefined)next.elements[key].value=draft[key];if(next.elements.ack)next.elements.ack.checked=draft.ack;}
}
function requestItineraryMap(r){
 if(r.requestType==='free')return journeyPlan(r.plan||requestPlan(r));
 const key=r.requestId||r.id||'';if(quoteMapRequest!==key){quoteMapRequest=key;quoteMapDay=0;}
 const days=r.days?.length?r.days:[{date:r.date,time:r.time,stops:r.stops||[]}];
 if(!days.some(d=>d.stops?.length))return journeyPlan(r.plan||requestPlan(r));
 quoteMapDay=Math.min(Math.max(0,quoteMapDay),days.length-1);
 const day=days[quoteMapDay],stops=day.stops||[];
 const tabs=days.length>1?`<div class="day-tabs rt-filter-chips" aria-label="여행 날짜">${days.map((d,i)=>`<button type="button" data-action="quote-map-day" data-value="${i}" aria-pressed="${quoteMapDay===i}" class="${quoteMapDay===i?'active':''}">${i+1}일차<small>${esc(d.date||'')}</small></button>`).join('')}</div>`:'';
 const map=stops.length?mapPanel([],stops).replaceAll('data-action="focus-place"','type="button" data-action="quote-map-focus"'):'';
 return `${tabs}${map}<div class="sectionhead"><h3>${quoteMapDay+1}일차 · ${esc(day.date||'')}</h3></div>${stops.length?`<ol class="trip-timeline">${stops.map((p,i)=>`<li class="trip-timeline-stop"><span class="trip-stop-number">${i+1}</span><div class="trip-stop-content"><span><strong>${esc(p.name)}</strong><small>${esc(p.address||p.area||'')}</small></span><span class="trip-stop-photo">${placeArt(p)}</span></div>${i<stops.length-1?travelLeg(p,stops[i+1]):''}</li>`).join('')}</ol>`:'<p class="hint">이날은 등록된 장소가 없어요.</p>'}`;
}
function guideQuote(){const reportRequest=new URLSearchParams(location.hash.split('?')[1]||'').get('request')||state.request?.id;const reportContent=publicContent('request',reportRequest);if(reportContent&&contentHidden('request',reportRequest,reportContent.target))return empty(signupText('flowHidden'),signupText('flowHiddenBody'),'guide-desk',signupText('flowHome'));if(new URLSearchParams(location.hash.split('?')[1]||'').has('proposal'))return guideActivity();const r=state.request;if(state.booking){const b=state.booking;if(b.guideId!=='mina')return side('guide',empty('다른 메이트의 제안이 선택되었어요.','새로운 여행을 찾아 제안해 보세요.','guide-desk','여행 찾기'));const pending=b.status==='awaiting_mate_fee';if(pending)return side('guide',`${title('','여행자가 내 제안을 선택했어요!')}${mateBookingCard(b)}`);return side('guide',empty(pending?'여행자가 내 제안을 선택했어요!':'선택된 예약을 확인하세요.',pending?'매칭 수수료 10%를 결제하면 예약이 확정돼요.':'예약 진행 상태와 여행 상세를 바로 확인할 수 있어요.','guide-fee',pending?'예약 확정':'예약 보기'));}if(!r||!['requested','quoted'].includes(r.status))return side('guide',empty('제안을 작성할 요청이 없습니다.','요청함에서 진행 상태를 확인하세요.','guide-desk','요청함'));const sent=proposals().find(q=>q.guideId==='mina'&&q.expires>Date.now());if(sent)return side('guide',`${title('','보낸 제안','보낸 제안은 수정할 수 없어요. 여행자의 선택을 기다려 주세요.')}${mateRequestSummary(sent)}${proposalMessage(sent)}<section class="card pad quote-section"><h2>함께할 일정</h2>${requestItineraryMap(sent)}</section>${proposalWithdrawAction(sent)}`);return side('guide',`${title('','여행 제안 보내기','요청 조건을 확인하고 일행 전체 금액을 입력하세요.')}${mateRequestSummary(r)}<form id="quote-form" class="card pad quote-section">${r.requestType==='free'?`<label>날짜별 방문 코스<textarea name="plan" required minlength="10" maxlength="2000" placeholder="날짜별 방문 장소를 입력하세요."></textarea></label>`:`<h2>함께할 일정</h2>${requestItineraryMap(r)}`}<label>일행 전체 여행 금액 (${esc(r.currency||destinationOf(r).currency)})<input type="number" name="amount" min="${minimumQuoteAmount(r)}" step="${currencyDigits(r.currency||destinationOf(r).currency)?'0.01':'1'}" required placeholder="${destinationOf(r).sampleAmount}"></label><p class="hint">최소 제안 금액은 ${money(minimumQuoteAmount(r),r)}입니다. 매칭 수수료가 0인 제안은 보낼 수 없어요.</p><label>여행자에게 남길 메시지를 작성해주세요!<textarea name="message" maxlength="1000" rows="4" placeholder="여행자에게 남길 메시지를 작성해주세요!"></textarea></label><p class="hint">보낸 제안은 24시간 유효하며 수정할 수 없어요. ${globalText('extrasBody')}</p><label class="check"><input name="ack" type="checkbox" required>요청 일정과 전체 금액을 확인했습니다.</label><p id="quote-error" class="error" role="alert"></p><div class="rt-detail-actions"><button class="btn" type="submit">함께할 여행 제안하기</button></div></form>`);}

function requestAvailable(r=state.request){return !!r&&mateSupportsRequest(r)&&!activitySuspended(mateApplication())&&!mateConflict(r,'mina');}
function mateSupportsRequest(r){if(!r?.destinationId||r.destinationId==='seoul')return true;const f=mateApplication().fields||{},index={tokyo:17,bangkok:18,paris:19}[r.destinationId];return (f.regions||[]).some(x=>x.city===index)&&mateLanguageValues(f.languages).includes(r.language||'en');}
function admin(){return mateAdmin();}
// Operations reads both language stores afresh so another app tab is visible without overwriting its data.
function adminSafetyRecords(){
 if(!window.ReelAccess.isAdmin)return {reports:[],blocks:[]};
 const result={reports:[],blocks:[]};
 const migrated=JSON.parse(localStorage.getItem(key)||'null')?.globalDataVersion===1;
 for(const language of migrated?['ko']:['ko','en']){try{const stored=JSON.parse(localStorage.getItem(`reeltrip-demo-${language}-map-v2-option-2`)||'null');if(!stored)continue;
  for(const [field,target] of [['userReports','reports'],['userBlocks','blocks']])if(Array.isArray(stored[field]))result[target].push(...stored[field].filter(r=>r&&typeof r==='object').map(r=>({...r,language})));
 }catch{}}
 return result;
}
function contentHideAction(){return action(signupText('flowHideContent'),'hide-content','secondary');}
const reportOutcomes={hidden:'콘텐츠 숨김 처리',closed:'추가 제재 없음',warned:'주의 안내 완료',restricted:'메이트 활동 제한 완료'};
const reportsRoute='admin-support?view=reports';
function reportRecord(r){return r.language+':'+r.id;}
function reportedMate(r){
 if(!String(r.target).startsWith('guide:'))return null;
 const guideId=r.target.slice(6);
 if(guideId==='mina'){
  const application=mateApplication();
  return application.status==='approved'?{id:'application',application}:null;
 }
 const storeKey=`reeltrip-demo-${r.language}-map-v2-option-2`;
 const stored=JSON.parse(localStorage.getItem(storeKey)||'null');
 const application=stored?.adminMateSamples?.find(a=>a.guideId===guideId&&a.status==='approved');
 return application?{id:application.id,application,storeKey,stored}:null;
}
function reportResolution(r){
 const raw=localStorage.getItem('reeltrip-admin-report:'+reportRecord(r))||(r.originReportRef?localStorage.getItem('reeltrip-admin-report:'+r.originReportRef):null);
 if(raw){try{return JSON.parse(raw);}catch{}}
 const prior=reportedMate(r)?.application.restrictionHistory?.find(event=>event.report===reportRecord(r));
 return prior?{outcome:'restricted',note:prior.reason,endDate:prior.endDate}:null;
}
function reportStatusBadge(done){
 return `<span class="badge rt-status-badge" data-status="${done?'resolved':'open'}">${done?'처리 완료':'미처리'}</span>`;
}
function reportClosureForm(record,inDialog=false){
 return `<form id="resolve-chat-report">${inDialog?'<h2>추가 제재 없음</h2>':''}<input type="hidden" name="record" value="${esc(record)}"><label>검토 기록<textarea name="note" required maxlength="1000" rows="2" placeholder="확인한 내용과 추가 제재가 필요하지 않은 이유를 적어 주세요."></textarea></label><div class="buttons">${inDialog?'<button type="button" class="btn secondary" data-action="close">취소</button>':''}<button type="submit" class="btn">신고 검토 완료</button></div></form>`;
}
function reportDecisionForm(){
 return `<form id="report-decision-form"><fieldset class="rt-report-choices"><legend>처리 결과 선택</legend><label><input type="radio" name="decision" value="closed" required>추가 제재 없음</label><label><input type="radio" name="decision" value="suspend" required>메이트 활동 정지</label></fieldset><div class="buttons"><button type="submit" class="btn" disabled>다음</button></div></form>`;
}
function selectReportDecision(form){
 if(!window.ReelAccess.isAdmin||current()!=='admin-support'||adminQuery().get('view')!=='reports')return;
 const r=adminSafetyRecords().reports.find(item=>reportRecord(item)===adminQuery().get('record'));
 if(!r||reportResolution(r)){render();return;}
 const decision=new FormData(form).get('decision');
 if(decision==='closed')modal(reportClosureForm(reportRecord(r),true));
 if(decision==='suspend')openSuspensionDialog(true);
}
function adminSafetyPanel(){
 const {reports}=adminSafetyRecords();
 const record=adminQuery().get('record');
 if(record){
  const r=reports.find(item=>reportRecord(item)===record);
  const back=adminBack('admin-support');
  if(!r)return title('','신고를 찾을 수 없어요.','',back);
  const resolution=reportResolution(r);
  const profile=reportedMate(r);
  const canRestrict=!resolution&&profile&&!activitySuspended(profile.application);
  const outcome=resolution&&(reportOutcomes[resolution.outcome]||'검토 완료');
  const hideAction=!resolution&&r.contentType?contentHideAction():'';
  const review=resolution?`<h2>${esc(outcome)}</h2><p>${esc(resolution.note)}</p>${resolution.endDate?`<p>정지 종료일 · ${esc(resolution.endDate)}</p>`:''}`:
   (canRestrict?reportDecisionForm():reportClosureForm(record));
  return `<div class="rt-admin-detail">${suspensionHeader('신고 상세',back,'')}<section class="card pad rt-admin-panel"><header class="rt-admin-info-heading"><h2>${esc(reportReasons[r.reason]||r.reason)}</h2>${reportStatusBadge(!!resolution)}</header><dl class="rt-admin-info-grid"><div class="rt-admin-info-row"><dt>신고자</dt><dd>${esc(r.actorName||r.actor)}</dd></div><div class="rt-admin-info-row"><dt>신고 대상</dt><dd>${esc(r.targetName||r.target)} ${activitySuspended(profile?.application)?'<span class="badge">활동 제한 중</span>':''}</dd></div><div class="rt-admin-info-row rt-admin-info-row--wide"><dt>접수 일시</dt><dd>${esc(chatTime(r.at))}</dd></div></dl>${r.snapshot?`<div class="rt-admin-narrative"><h3>${signupText('flowReport')}</h3><p>${esc(r.contentType)} · ${esc(r.contentId)}</p><p>${esc(r.snapshot)}</p></div>`:''}${r.details?`<div class="rt-admin-narrative"><h3>신고 내용</h3><p>${esc(r.details)}</p></div>`:''}</section><section class="card pad rt-admin-panel">${resolution?'':'<h2>신고 처리</h2>'}<div class="rt-admin-review-form">${hideAction}${review}</div></section></div>`;

 }
 const query=adminQuery();
 const search=(query.get('query')||'').trim().toLowerCase(),status=query.get('status')||'';
 const items=reports.map(r=>({r,done:!!reportResolution(r)})).filter(({r,done})=>{
  if(status&&status!==(done?'resolved':'open'))return false;
  return !search||[r.actorName,r.targetName,r.actor,r.target,reportReasons[r.reason],r.details].some(value=>String(value||'').toLowerCase().includes(search));
 }).sort((a,b)=>Number(a.done)-Number(b.done)||b.r.at-a.r.at);
 const rows=items.map(({r,done})=>`<tr><td>${esc(chatTime(r.at))}</td><td>${esc(r.actorName||r.actor)}</td><td>${esc(r.targetName||r.target)}</td><td class="rt-ticket-preview"><span>${esc(reportReasons[r.reason]||r.reason)}${r.details?` · ${esc(r.details)}`:''}</span></td><td>${reportStatusBadge(done)}</td>${adminDetailCell('admin-support',reportRecord(r),r.targetName||r.target)}</tr>`).join('');
 return `${title('','신고 관리','콘텐츠·사용자 신고를 확인하고 필요한 조치를 진행하세요.')}${adminFilter(reportsRoute,'신고자, 신고 대상 또는 신고 내용 입력',[['open','미처리'],['resolved','처리 완료']])}<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>신고 목록</h2></div><div class="tablewrap"><table><thead><tr><th scope="col">접수 일시</th><th scope="col">신고자</th><th scope="col">신고 대상</th><th scope="col">신고 내용</th><th scope="col">상태</th><th scope="col" class="rt-admin-manage">관리</th></tr></thead><tbody>${rows||`<tr><td colspan="6" class="rt-admin-empty">${search||status?'조건에 맞는 신고가 없습니다.':'접수된 사용자 신고가 없습니다.'}</td></tr>`}</tbody></table></div></section>`;
}
function resolveChatReport(form,decision='closed'){
 if(!window.ReelAccess.isAdmin||current()!=='admin-support'||adminQuery().get('view')!=='reports')return;
 const r=adminSafetyRecords().reports.find(item=>reportRecord(item)===adminQuery().get('record'));
 const data=new FormData(form);
 if(!r||reportResolution(r)||data.get('record')!==reportRecord(r)){
  if($('#dialog')?.open)$('#dialog').close();
  render();return;
 }
 const note=String(data.get('note')||'').trim();
 if(!note||note.length>1000){toast('처리 사유를 입력해 주세요.');return;}
 if(decision!=='confirm'&&decision!=='closed')return;
 if(decision==='confirm'){
  const profile=reportedMate(r);
  if(!profile||!changeActivityRestriction(profile.id,'restrict',note,{profile,report:reportRecord(r),endDate:data.get('endDate')})){$('#dialog')?.close();render();toast('현재 상태와 사유를 확인해 주세요.');return;}
 }
 const result={outcome:decision==='confirm'?'restricted':'closed',note,...(decision==='confirm'?{endDate:data.get('endDate')}:{})};
 try{localStorage.setItem('reeltrip-admin-report:'+reportRecord(r),JSON.stringify(result));}
 catch{if(decision!=='confirm'){toast('저장하지 못했어요. 다시 시도해 주세요.');return;}}
 if($('#dialog')?.open)$('#dialog').close();
 const filters=adminQuery();filters.delete('record');go('admin-support?'+filters.toString());
}
function adminSupport(){const q=adminQuery();if(q.get('view')==='deletions')return adminDeletions();if(q.get('view')==='reports')return side('admin',adminSafetyPanel());if(q.has('record')){const ticket=state.tickets.find(t=>t.id===q.get('record'));return side('admin',`<div class="rt-admin-detail">${suspensionHeader(ticket?'문의 상세':'문의를 찾을 수 없어요.',adminBack('admin-support'),'')}${ticket?supportTicketCard(ticket):''}</div>`);}const query=(q.get('query')||'').toLowerCase(),status=q.get('status')||'',rows=state.tickets.filter(t=>(!q.get('type')||t.type===q.get('type'))&&(!status||(status==='open'?t.status!=='resolved':t.status===status))&&[ticketReferenceLabel(t),t.id,supportTypeLabel(t),t.body,t.email].join(' ').toLowerCase().includes(query)).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));return side('admin',`${title('','문의 관리','문의 내용을 확인하고 문의자에게 이메일로 답변하세요.')}${adminFilter('admin-support','문의번호, 내용 또는 이메일 입력',[['open','접수'],['resolved','처리 완료']])}<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>문의 목록</h2></div><div class="tablewrap"><table><thead><tr><th scope="col">문의번호</th><th scope="col">접수일</th><th scope="col">유형</th><th scope="col">문의 내용</th><th scope="col">이메일</th><th scope="col">상태</th><th scope="col" class="rt-admin-manage">관리</th></tr></thead><tbody>${rows.map(t=>`<tr><td><strong>${esc(ticketReferenceLabel(t))}</strong></td><td>${adminDate(t.createdAt)}</td><td>${esc(supportTypeLabel(t))}</td><td class="rt-ticket-preview"><span>${esc(t.body||'')}</span></td><td>${esc(t.email||'—')}</td><td><span class="badge rt-status-${({open:'available',review:'waiting',needs_info:'selected',resolved:'confirmed'})[t.status]||'expired'}">${esc(({open:'접수',review:'검토 중',needs_info:'보완 요청',resolved:'처리 완료'})[t.status]||t.status)}</span></td>${adminDetailCell('admin-support',t.id,ticketReferenceLabel(t))}</tr>`).join('')||'<tr><td colspan="7" class="rt-admin-empty">조건에 맞는 문의가 없습니다.</td></tr>'}</tbody></table></div></section>`);}

function adminBookings(){const q=adminQuery();if(q.has('record')){const selected=allBookings().find(b=>b.id===q.get('record'));return side('admin',`<div class="rt-admin-detail">${suspensionHeader(selected?'예약 상세':'예약을 찾을 수 없어요.',adminBack('admin-bookings'),'')}${selected?operationsBookingForm(selected):''}</div>`);}const query=(q.get('query')||'').toLowerCase(),status=q.get('status')||'',bookings=allBookings().filter(b=>(!status||adminBookingStatus(b.status)===status||(status==='refund_pending'&&pendingRefund(b))||(status==='dispute_open'&&b.disputeStatus==='open'))&&(bookingReferenceLabel(b)+' '+b.guide).toLowerCase().includes(query));return side('admin',`${title('','예약 관리','예약 상태와 매칭 수수료를 확인하고 취소·반환 내역을 관리하세요.')}${adminFilter('admin-bookings','예약번호 또는 메이트 이름 입력',['awaiting_mate_fee','confirmed','completed','cancelled'].map(status=>[status,statusLabel(status)]).concat([['refund_pending','반환 처리 중'],['dispute_open','운영 확인 중']]))}<section class="card rt-admin-panel rt-admin-list"><div class="rt-admin-panel-head"><h2>예약 목록</h2></div>${adminBookingTable(bookings)}</section>`);}


const demoSignupCode='482916';
let signupEmailStep='address';

const signupLocales = ['ko', 'en'];
const appLanguage = document.documentElement.lang;
const preferenceKey='reeltrip-interface-language';
const explicitLanguage=new URLSearchParams(location.search).get('lang');
let preferredLanguage=appLanguage;
try {
 const saved=localStorage.getItem(preferenceKey);
 if(signupLocales.includes(saved))preferredLanguage=saved;
 if(signupLocales.includes(explicitLanguage))localStorage.setItem(preferenceKey,explicitLanguage);
} catch {}
function signupLanguage(){
 return signupLocales.includes(explicitLanguage)?explicitLanguage:preferredLanguage;
}
function interfaceMarkup(html){return html;}
function isSignIn(){return ['signup','signup-email'].includes(current()) && new URLSearchParams(location.hash.split('?')[1]||'').get('mode')==='signin';}
function signupText(key){
 if(isSignIn())key=({title:'signInTitle',choose:'signInChoose',emailAction:'signInEmailAction',social:'signInSocial',emailTitle:'signInEmailTitle',emailIntro:'signInEmailIntro',submit:'signInSubmit',preview:'signInPreview'})[key]||key;
 return window.ReelSignupCopy[key][signupLocales.indexOf(signupLanguage())];
}
function signupLanguageLink(asMenuRow=false){
 const names = ['한국어', 'English'];
 const pages = ['index.html?lang=ko', 'english.html?lang=en'];
 const links = signupLocales.map((lang, i) => '<a lang="'+lang+'" href="'+pages[i]+(location.hash||'#home')+'"'+(lang===signupLanguage()?' aria-current="true"':'')+'>'+names[i]+(lang===signupLanguage()?' ✓':'')+'</a>').join('');
 if(asMenuRow){
  const activeName=names[signupLocales.indexOf(signupLanguage())];
  return '<details class="signup-locale"><summary class="guest-account-row">'+icon('settings')+'<span>'+signupText('languageSetting')+'</span><span class="value">'+activeName+'</span><span class="arrow" aria-hidden="true">'+icon('chevronRight')+'</span></summary><div>'+links+'</div></details>';
 }
 return '<details class="signup-locale"><summary class="signup-language" aria-label="'+signupText('language')+'">'+signupText('languageSetting')+' · '+names[signupLocales.indexOf(signupLanguage())]+' ▾</summary><div>'+links+'</div></details>';
}

const memberSessionKey = 'reeltrip-signup-preview-member';
let previewMember = false;
try { previewMember = sessionStorage.getItem(memberSessionKey) === 'yes'; } catch {}
function isGuest(){ return !window.ReelAccess.isAdmin && !previewMember; }
const sharedNicknameKey='reeltrip-preview-nickname-v1';
function ensureMemberNickname(){
 let directory={};
 let shared='';
 try{
  shared=localStorage.getItem(sharedNicknameKey)||'';
  directory=readNicknameDirectory();
 }catch{}
 let nickname=shared || state.profile?.nickname;
 if(!nickname){
  const bases=window.ReelNicknameBases[signupLanguage()];
  const count=bases.length*10000;
  const start=Math.floor(Math.random()*count);
  for(let offset=0;offset<count;offset++){
   const slot=(start+offset)%count;
   const candidate=bases[Math.floor(slot/10000)]+' '+String(slot%10000).padStart(4,'0');
   if(!nicknameProblem(candidate,directory)){nickname=candidate;break;}
  }
 }
 if(!nickname)return;
 state.profile={...state.profile,nickname};
 if(shared===nickname)return;
 try{
  directory[normalizeNickname(nickname)]=nicknameOwner;
  localStorage.setItem(nicknameDirectoryKey,JSON.stringify(directory));
  localStorage.setItem(sharedNicknameKey,nickname);
 }catch{}
}
if(previewMember && !window.ReelAccess.isAdmin)ensureMemberNickname();
function setPreviewMember(value){
 previewMember=value;
 if(value)ensureMemberNickname();
 try { if(value) sessionStorage.setItem(memberSessionKey,'yes'); else sessionStorage.removeItem(memberSessionKey); } catch {}
}
let lastBrowseRoute='home';
let pendingRestaurant=null,pendingEstimate=false,pendingRequestRoute=null;
function guestBoard(){
 return title('','저장한 장소')+`<section class="rt-empty-card rt-empty-plain" aria-labelledby="guest-places-title"><img class="rt-empty-card-illustration" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><h2 id="guest-places-title">장소를 저장하고 내 여행을 만들어보세요</h2><p>가고 싶은 장소를 모아 나만의 여행 일정을 만들 수 있어요.</p>${isGuest()?btn('가입하고 장소 저장하기','signup'):action('장소 저장하기','board-add')}</section>`;
}
function guestTrips(){return `<div class="guest-trips"><div class="my-trips-heading">${tripWorkspace()}</div><section class="rt-empty-card rt-empty-plain" aria-labelledby="guest-trip-title"><img class="rt-empty-card-illustration" src="../assets/illustrations/trip-planning.png" width="180" height="180" alt=""><h2 id="guest-trip-title">나만의 여행을 만들어보세요</h2><p>여행별로 장소와 일정을 모아 관리해요.</p>${btn('가입하고 여행 만들기','signup')}</section></div>`;}

function guestAccount(){
 return `<section class="guest-account">
  <div class="guest-account-intro">
   <span class="guest-account-avatar" aria-hidden="true">${icon('account')}</span>
   <div><h2>${signupText('guestAccountTitle')}</h2><p>${signupText('guestAccountNote')}</p></div>
   <div class="guest-account-actions rt-card-actions rt-card-actions-equal">
    ${btn(signupText('signInTitle'),'signup?mode=signin')}
    ${btn(signupText('title'),'signup','secondary')}
   </div>
  </div>
  <div class="guest-account-menu">
   ${signupLanguageLink(true)}
  </div>
 </section>`;
}

function guestGate(){
 return `<section class="guest-invite rt-card-actions-centered rt-card-inset" aria-labelledby="guest-invite-title">
  <div class="guest-route-art" aria-hidden="true">
   <svg class="guest-route-illustration" viewBox="0 0 220 94" width="220" height="94" fill="none" focusable="false">
    <path d="m23 42 44-18 46 12 48-17 29 49-49 19-50-12-48 14z" fill="#d7e9e9"/>
    <path d="m19 38 45-18 46 12 48-17 29 49-49 19-50-12-48 14z" fill="#fafffd" stroke="#adcfce" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="m64 21 23 49 51 12-28-50z" fill="#dceeea"/>
    <path d="m24 39 31-13 8 16-16 10-13-4zM125 30l29-11 9 14-24 12zM95 56l15-7 12 21-19-4z" fill="#a9d9bd"/>
    <path d="M34 66c28-23 42-14 62-11s50-8 78-24" stroke="#9ad7e9" stroke-width="6"/>
    <path d="m39 30 25 49m54-48 26 48M30 51l42-17 46 12 47-17" stroke="white" stroke-width="3"/>
    <path d="M51 65c9-11 24-17 38-14s18 14 31 8 9-14 19-20" stroke="#188197" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 5"/>
    <circle cx="51" cy="65" r="4" fill="white" stroke="#188197" stroke-width="2"/>
   </svg>
   <span class="guest-route-pin">${brandLogo()}</span>
  </div>
  <h1 id="guest-invite-title">${signupText('needMember')}</h1>
  <p>${signupText('memberFeatures')}</p>
  <div class="guest-invite-actions">${btn(signupText('joinTrip'),'signup')}<a class="signup-note" href="#${esc(lastBrowseRoute)}">${signupText('keepBrowsing')}</a></div>
 </section>`;
}
function guestPlaces(){
 return `<section class="rt-campaign" aria-labelledby="guest-discovery-title"><div class="rt-campaign-poster"><img class="rt-campaign-background" src="../assets/photos/global-mate-travel-v1.png" alt="맑은 하늘 아래 여행자와 현지 메이트가 함께 걷는 이미지" width="1122" height="1402"><div class="rt-campaign-type" aria-hidden="true"><span>Your next stop,</span><strong>ANYWHERE</strong></div><span class="rt-campaign-signature">REELTRIP — FROM REEL TO REAL</span></div><div class="rt-campaign-message"><h1 id="guest-discovery-title">화면 속 세상을,<br>당신의 다음 여행으로.</h1><p>영상으로 발견하고, 내 일정으로 만들고,<br>현지 메이트와 함께 떠나보세요.</p></div><div class="rt-campaign-action">${btn('가입하고 내 여행 시작하기','signup')}</div></section>`;
}

function guestGuides(){
 return guides();
}

function signupBrandLogo(){return brandLogo();}

function signup(){
 return `<section class="signup-screen">
  ${signupLanguageLink()}
  <div class="signup-heading">${signupBrandLogo()}<h1>${signupText('title')}</h1><p>${signupText('choose')}</p></div>
  <a class="btn signup-primary" href="#signup-email${isSignIn()?'?mode=signin'+(pendingDeletionEntry?'&intent=delete-account':''):''}">${signupText('emailAction')}</a>
  <div class="signup-divider">${signupText('social')}</div>
  <div class="signup-options">
   <button class="signup-provider signup-provider--google" type="button" data-action="signup-provider" data-provider="google">${signupText('google')}</button>
   <button class="signup-provider signup-provider--apple" type="button" data-action="signup-provider" data-provider="apple">${signupText('apple')}</button>
   <button class="signup-provider signup-provider--kakao" type="button" data-action="signup-provider" data-provider="kakao">${signupText('kakao')}</button>
  </div>
  <p class="signup-note" style="text-align:center">${signupText(isSignIn()?'newMember':'existingMember')} <a href="#signup${isSignIn()?'':'?mode=signin'}">${signupText(isSignIn()?'signUpLink':'signInTitle')}</a></p>
  <button type="button" class="signup-secondary" data-action="auth-recovery">${signupText('flowRecovery')}</button>
  <a class="signup-secondary" data-action="browse-guest" href="#home">${signupText('guest')}</a>
 </section>`;
}

function signupEmail(){
 const heading=(title,description)=>`<div class="signup-heading"><h1>${title}</h1><p>${description}</p></div>`;
 let content;
 if(signupEmailStep==='code'){
  content=`${heading(signupText('verify'),signupText('codeIntro'))}

   <form id="signup-code-form">
    <label for="signup-code">${signupText('code')}</label>
    <input id="signup-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required aria-describedby="signup-code-error">
    <p id="signup-code-error" class="signup-feedback error" role="alert"></p>
    <button class="btn signup-primary" type="submit">${signupText('submit')}</button>
   </form>
   <p class="hint">${signupText('flowCodeHelp')}</p><button class="signup-secondary" type="button" data-action="email-resend">${signupText('flowResend')}</button>
   <button class="signup-secondary" type="button" data-action="signup-edit-email">${signupText('edit')}</button>`;
 }else{
  content=`${heading(signupText('emailTitle'),signupText('emailIntro'))}
   <form id="signup-email-form">
    <label for="signup-address">${signupText('address')}</label>
    <input id="signup-address" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="traveler@example.com" maxlength="254" required>

    ${signupNotificationConsent()}
    <p id="signup-consent-error" class="error" role="alert"></p>
    <button class="btn signup-primary" type="submit">${signupText('send')}</button>
   </form>`;
 }
 return `<section class="signup-screen">${signupLanguageLink()}${content}</section>`;
}

function showSignupEmailStep(step){
 signupEmailStep=step;
 render();
 window.scrollTo(0,0);
 $('#main')?.focus({preventScroll:true});
}


// Local interaction model; authentication, email delivery and deletion workers are server contracts.
const exercisedFlows=new Set();
let restoredDraft=null;
let emailChallenge=null,authProvider='google',resumeForm=null,pendingDeletionEntry=new URLSearchParams(location.hash.split('?')[1]||'').get('intent')==='delete-account';
function flowScenario(name){const p=new URLSearchParams(location.search),preview=window.ReelStatePreview?.fixture?.scenario===name;if((!preview&&(p.get('tools')!=='1'||p.get('flow')!==name))||exercisedFlows.has(name))return false;exercisedFlows.add(name);return true;}
function flowOffline(){return (typeof navigator!=='undefined'&&navigator.onLine===false)||flowScenario('offline');}
function flowError(form,message){let output=form.querySelector?.('[data-flow-error]');if(!output&&typeof document.createElement==='function'&&form.append){output=document.createElement('p');output.dataset.flowError='';output.className='error';output.setAttribute('role','alert');form.append(output);}if(output)output.textContent=message;else toast(message);}
function authRecovery(){modal(`<h2>${signupText('flowRecovery')}</h2><p>${signupText('flowRecoveryBody')}</p><p>${signupText('flowRecoveryNote')}</p><div class="buttons">${action(signupText('flowClose'),'close','secondary')}${action(signupText('flowRecoveryEmail'),'auth-email')}</div>`);}
function beginSocialAuth(provider=authProvider){
 authProvider=['google','apple','kakao'].includes(provider)?provider:'google';
 if(flowScenario('auth-cancel')){toast(signupText('flowAuthCancel'));return;}
 if(flowScenario('account-mismatch')){modal(`<h2>${signupText('flowAccountMismatch')}</h2><p>${signupText('flowAccountMismatchBody')}</p><div class="buttons">${action(signupText('flowClose'),'close','secondary')}${action(signupText('flowRecovery'),'auth-recovery')}</div>`);return;}
 if(flowOffline()||flowScenario('auth-error')){modal(`<h2>${signupText('flowAuthError')}</h2><p>${signupText('flowAuthErrorBody')}</p><div class="buttons">${action(signupText('flowCancel'),'close','secondary')}${action(signupText('flowRetry'),'auth-retry')}</div>`);return;}
 if($('#dialog').open)$('#dialog').close();
 if(isSignIn())completeSocialSignup();else socialSignupConsent();
}
function issueEmailChallenge(resend=false){
 const now=Date.now();
 if(emailChallenge?.email===signupPendingEmail&&now<emailChallenge.resendAt){toast(signupText('flowCooldown'));return false;}
 if(flowOffline()||flowScenario('email-send-failed')){toast(signupText('flowSendFailed'));return false;}
 emailChallenge={email:signupPendingEmail,expires:now+1800000,resendAt:now+60000,attempts:0,code:emailChallenge?.email===signupPendingEmail?String((Number(emailChallenge?.code||demoSignupCode)+1)%1000000).padStart(6,'0'):demoSignupCode};
 if(flowScenario('email-expired'))emailChallenge.expires=now-1;
 if(flowScenario('email-limited'))emailChallenge.attempts=5;
 showSignupEmailStep('code');return true;
}
function verifyEmailChallenge(code){
 if(flowOffline())return signupText('flowOffline');
 if(!emailChallenge||emailChallenge.email!==signupPendingEmail||Date.now()>=emailChallenge.expires)return signupText('flowExpired');
 if(emailChallenge.attempts>=5)return signupText('flowAttempts');
 if(code!==emailChallenge.code){emailChallenge.attempts++;if(emailChallenge.attempts>=5){emailChallenge.resendAt=Date.now()+60000;return signupText('flowAttempts');}return signupText('wrong');}
 return '';
}
const deletionRequestKey='reeltrip-account-deletion-request-v1';
function deletionRequest(){try{return JSON.parse(localStorage.getItem(deletionRequestKey)||'null');}catch{return null;}}
function deletionStatus(){const request=deletionRequest();if(!request)return;modal(`<h2>${signupText('flowDeletePending')}</h2><p>${signupText('flowDeleteStatusBody')}</p><p>${signupText('flowDeleteBody')}</p><dl><dt>${signupText('flowDeleteRequested')}</dt><dd>${esc(new Date(request.at).toLocaleDateString())}</dd><dt>${signupText('flowDeleteReview')}</dt><dd>${esc(new Date(request.reviewBy).toLocaleDateString())}</dd></dl><div class="buttons">${action(signupText('flowClose'),'close','secondary')}${action(signupText('flowDeleteFinish'),'withdraw-account')}</div>`);}
function deletionBanner(){return deletionRequest()?`<section class="card pad"><h2>${signupText('flowDeleteStatus')}</h2><p>${signupText('flowDeleteStatusBody')}</p><div class="rt-card-actions">${action(signupText('flowDeleteFinish'),'withdraw-account','secondary small')}${action(signupText('flowDeleteWithdraw'),'deletion-withdraw','secondary small')}</div></section>`:'';}
function requestDeletion(){const old=deletionRequest();try{if(!old){const at=Date.now();localStorage.setItem(deletionRequestKey,JSON.stringify({at,reviewBy:at+7*86400000,status:'requested'}));}}catch{$('#withdraw-account-error').textContent=signupText('flowSaveError');return;}deletionStatus();}
function captureResumeForm(form){return {route:location.hash,fields:Array.from(form.elements||[]).filter(e=>e.name&&e.type!=='file'&&e.type!=='password').map(e=>({name:e.name,value:e.value,checked:e.checked,type:e.type}))};}
function resumeAccountForm(){if(pendingDeletionEntry){pendingDeletionEntry=false;go('settings');render();withdrawalDialog();return true;}if(!resumeForm)return false;const saved=resumeForm;resumeForm=null;restoredDraft=saved;location.hash=saved.route;render();restoreAccountDraft();return true;}
function restoreAccountDraft(){if(!restoredDraft||location.hash!==restoredDraft.route)return;for(const item of restoredDraft.fields){const el=Array.from(document.querySelectorAll('[name]')).find(e=>e.name===item.name);if(el){el.value=item.value;if(item.type==='checkbox'||item.type==='radio')el.checked=item.checked;}}}
function sessionExpired(form){resumeForm=captureResumeForm(form);setPreviewMember(false);modal(`<h2>${signupText('flowSession')}</h2><p>${signupText('flowSessionBody')}</p><div class="buttons">${action(signupText('flowClose'),'close','secondary')}${action(signupText('flowSignIn'),'session-signin')}</div>`);}
function publicActor(){return window.ReelAccess.mode()==='guide'?'guide:mina':'customer:local';}
function publicContent(type,id){
 if(type==='profile'&&['mina','jun'].includes(id)){const q=proposals().find(q=>q.guideId===id);return {type,id,target:'guide:'+id,name:q?.guide||(id==='mina'?'미나':'준'),snapshot:q?.guide||signupText(id+'Intro')};}
 if(type==='request'){const r=matchingContexts().map(x=>x.request).find(r=>r.id===id);if(r)return {type,id,target:r.customerId||'customer:local',name:r.customer||'여행자',snapshot:[r.tripTitle,r.region,r.notes].filter(Boolean).join('\n')};}
 return null;
}
function contentHidden(type,id,target){try{if(localStorage.getItem('reeltrip-content-hidden:'+type+':'+id))return true;}catch{}return (state.userBlocks||[]).some(b=>b.actor===publicActor()&&b.target===target);}
function contentSafetyButton(type,id){return action(signupText('flowSafety'),'content-safety','secondary small',`data-type="${esc(type)}" data-id="${esc(id)}"`);}
let safetyContent=null;
function openContentSafety(type,id){const c=publicContent(type,id);if(!c||isGuest()||window.ReelAccess.isAdmin||c.target===publicActor())return;safetyContent=c;modal(`<h2>${signupText('flowSafety')}</h2><p>${esc(c.name)}</p><p>${signupText('flowReportBody')}</p><div class="rt-action-menu-list">${action(signupText('flowReport'),'content-report','secondary')}${action(signupText('flowBlock'),'content-block','secondary')}</div><div class="buttons">${action(signupText('flowClose'),'close','secondary')}</div>`);}
function contentReportDialog(){if(!safetyContent)return;modal(`<form id="content-report-form"><h2>${signupText('flowReport')}</h2><p>${esc(safetyContent.name)}</p><label>${signupText('flowReportReason')}<select name="reason" required><option value="">—</option>${Object.entries(reportReasons).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label><label>${signupText('flowReportDetails')}<textarea name="details" maxlength="1000"></textarea></label><p data-flow-error class="error" role="alert"></p><div class="buttons">${action(signupText('flowCancel'),'close','secondary')}<button type="submit" class="btn">${signupText('flowReportSend')}</button></div></form>`);}
function submitContentReport(form,data){const c=safetyContent;if(!c||isGuest()||window.ReelAccess.isAdmin||!Object.hasOwn(reportReasons,data.reason))return;const details=String(data.details||'').trim();if(details.length>1000||(data.reason==='other'&&!details)){flowError(form,signupText('flowReportDetails'));return;}safetyRecords();if(state.userReports.some(r=>r.actor===publicActor()&&r.contentType===c.type&&r.contentId===c.id)){flowError(form,signupText('flowReportDuplicate'));return;}const report={id:'content-'+Date.now(),actor:publicActor(),actorName:state.profile?.nickname||'여행자',actorRole:window.ReelAccess.mode(),target:c.target,targetName:c.name,contentType:c.type,contentId:c.id,snapshot:c.snapshot,reason:data.reason,details,at:Date.now(),status:'local'};state.userReports.push(report);if(!save()){state.userReports.pop();flowError(form,signupText('flowSaveError'));return;}$('#dialog').close();toast(signupText('flowReportDone'));}
function hideReportedContent(form){if(!window.ReelAccess.isAdmin)return;const r=adminSafetyRecords().reports.find(r=>reportRecord(r)===adminQuery().get('record'));const note=String(new FormData(form).get('note')||'').trim();if(!r?.contentType||!note||note.length>1000)return;try{const result={outcome:'hidden',note,at:Date.now(),contentType:r.contentType,contentId:r.contentId};localStorage.setItem('reeltrip-content-hidden:'+r.contentType+':'+r.contentId,JSON.stringify(result));localStorage.setItem('reeltrip-admin-report:'+reportRecord(r),JSON.stringify(result));}catch{flowError(form,signupText('flowSaveError'));return;}$('#dialog').close();render();}
// Illustrative text filter only; production moderation needs server-side text/image checks and human review.
function prohibitedContent(value){return /(?:씨발|시발놈|개새끼|죽여버|\bkill yourself\b)/iu.test(String(value||'').normalize('NFKC'));}
function flowSubmitGuard(form){
 if(restoredDraft&&location.hash===restoredDraft.route)restoredDraft=null;
 if(flowOffline()){flowError(form,signupText('flowOffline'));return false;}
 if(flowScenario('save-error')){flowError(form,signupText('flowSaveError'));return false;}
 if(!isGuest()&&flowScenario('session-expired')){sessionExpired(form);return false;}
 if(['request-form','quote-form','mate-form','mate-edit-form','profile-form','chat-form'].includes(form.id)&&Array.from(form.elements||[]).some(e=>['TEXTAREA','INPUT'].includes(e.tagName)&&prohibitedContent(e.value))){flowError(form,signupText('flowContentRejected'));return false;}
 return true;
}

function deletionEntry(){return `<section class="card pad"><h1>${signupText('flowDeleteTitle')}</h1><p>${signupText('flowDeleteBody')}</p><p>${signupText('flowDeleteKeep')}</p><div class="rt-card-actions">${action(signupText('flowDeleteTitle'),'deletion-start')}</div>${btn(signupText('privacyPolicyLabel'),'policies?section=privacy','secondary')}</section>`;}
const views={'delete-account':deletionEntry,'guide-activity':guideActivity,'mate-register':mateRegistration,signup,'signup-email':signupEmail,'guide-fee':guideFee,settings:settingsPage,notifications,home,processing,results,manual,board,planner,trips,account,support,policies,guides,guide:guidePage,request,requested,quote,checkout,booking,messages,chat,cancel,'guide-desk':guideDesk,'guide-quote':guideQuote,admin,'admin-support':adminSupport,'admin-guides':mateAdmin,'admin-bookings':adminBookings};
function render(){if(window.ReelAccess.isAdmin&&operatorAccess!=='active'){$('#app').innerHTML=layout(operatorLogin());return;}if(recoveryState){$('#app').innerHTML=layout(recoveryView(recoveryState));return;}scheduleSuspensionRefresh();if(ensureBookingReferences()||ensureTicketReferences())save();expireAllMateFees();closeStartedRequests();const routeParams=new URLSearchParams(location.hash.split('?')[1]||'');const matchingId=routeParams.get('request')||matchingContexts().find(x=>x.booking?.id===routeParams.get('record'))?.request.id;if(!window.ReelAccess.isAdmin&&matchingId&&state.request?.id!==matchingId)activateMatching(matchingId,false);
 expireMateFee();
 clearTimeout(feeExpiryTimer);
 if(!isGuest()){const remaining=Math.min(scheduleTravelNotices(),...allBookings().filter(b=>b.status==='awaiting_mate_fee').map(feeDeadline))-Date.now();if(remaining>0&&remaining<2147483647)feeExpiryTimer=setTimeout(()=>render(),remaining);}
 markChatRead();
 if(!['member-required','signup','signup-email'].includes(current())){pendingRestaurant=null;pendingEstimate=false;}
 const route=current();
 if(isGuest() && route!=='signup' && route!=='signup-email'){
  clearTimeout(timer);
  document.body.dataset.route=route;
  document.documentElement.lang=signupLanguage();
  const skip=$('.skip');if(skip)skip.textContent=signupText('skip');
  const publicViews={'delete-account':deletionEntry,home,messages,chat,board:guestBoard,trips:guestTrips,account:guestAccount,results:guestPlaces,guides:guestGuides,policies};
  if(route==='request')pendingRequestRoute=location.hash.slice(1);
  const canBrowse=Object.hasOwn(publicViews,route);
  if(canBrowse)lastBrowseRoute=route;
  const content=canBrowse?publicViews[route]():guestGate();
  $('#app').innerHTML=interfaceMarkup(layout(content,!canBrowse));
  document.title=canBrowse?(byRoute(route)?.name||'Reeltrip'):signupText('needMember');
  return;
 }
 if(['requested','quote','checkout','booking','chat','cancel','review'].includes(current()))guidesTab='requests';if(fillExampleCoordinates())save();clearTimeout(timer);const r=current();document.body.dataset.route=r;const signingUp=r==='signup'||r==='signup-email';document.documentElement.lang=signupLanguage();const skipLink=$('.skip');if(skipLink)skipLink.textContent=signupText('skip');$('#app').innerHTML=interfaceMarkup(layout(r==='delete-account'?deletionEntry():byRoute(r)?(window.ReelAccess.allowed(byRoute(r).role,r)?(views[r]()+providerCredits()):window.ReelAccess.blocked()):empty('화면을 찾을 수 없어요.','메뉴에서 다시 이동해 주세요.')));document.title=signingUp?signupText(r==='signup'?'title':'emailTitle'):`${byRoute(r)?.name||'릴트립'}`;mountMaps();window.ReelRevenue.mount();if(r==='processing'&&state.extraction!=='failed'&&(!window.ReelStatePreview||previewExtractionStarted)){timer=setTimeout(()=>{state.extraction='partial';save();go('results');},1400);}if(r==='chat'){$('#chat-log')?.scrollTo(0,99999);const context=chatContext();if(context&&conversationOpen(context.room)){const delay=conversationEndsAt(context.room)-Date.now();if(delay>0&&delay<2147483647)timer=setTimeout(()=>render(),delay);}}}
function modal(html,kind=''){html=interfaceMarkup(html);const d=$('#dialog');delete d.dataset.mateEditRegion;d.oncancel=null;d.dataset.kind=kind;d.classList?.toggle('rt-admin-dialog',window.ReelAccess.isAdmin);d.classList?.toggle('booking-dialog',kind==='booking');d.classList?.toggle('rt-bottom-sheet',kind==='mate-region');if(kind==='chat-policy')d.setAttribute('aria-labelledby','chat-policy-title');else d.removeAttribute('aria-labelledby');d.innerHTML=html;
 // Shared dialog contract: title, secondary action first, and safe initial focus.
 const heading=d.querySelector?.('h2');if(heading){if(!heading.id)heading.id='dialog-title';d.setAttribute('aria-labelledby',heading.id);}
 d.querySelectorAll?.('.buttons').forEach(group=>{const buttons=[...group.children];if(buttons.length===2){const secondary=buttons.find(button=>button.classList.contains('secondary'));if(secondary)group.prepend(secondary);}});
 if(!d.open)d.showModal();
 if(d.querySelector?.('.btn.danger'))d.querySelector('.buttons .secondary')?.focus();
}
function snapshot(){return state.board.map(place).filter(Boolean).map(p=>({...p}));}
function makeQuote(amount,plan,reason,pricing,sender='mina',message=''){const r=state.request;if(!r||bookingStarted(r)||!['requested','quoted'].includes(r.status)||state.booking)return false;if((sender==='mina'&&(!mateSupportsRequest(r)||activitySuspended(mateApplication())))||mateConflict(r,sender)){toast('메이트가 함께할 수 없는 날짜입니다. 다른 날짜를 선택하세요.');return false;}if(amount===undefined)amount=destinationOf(r).sampleAmount*(r.dayCount||1);if(!Number.isFinite(amount)||amount<minimumQuoteAmount(r)||amount>100000000||roundMoney(amount,r)!==amount||matchingFee({...r,amount})<=0||!['mina','jun'].includes(sender))return false;const existing=proposals().find(q=>q.guideId===sender);if(existing?.expires>Date.now())return false;plan=r.requestType==='free'?String(plan||'').trim():requestPlan(r);if(r.requestType==='free'&&(plan.length<10||plan.length>2000))return false;message=String(message||'').trim();if(message.length>1000)return false;state.quote={...destinationMeta(r.destinationId),language:r.language,nationalities:[...(r.nationalities||[])],notes:r.notes||'',message,requestId:r.id,guideId:sender,pricingPolicyVersion:"2026-11-23-mvp",feeRate:.1,feeVatIncluded:null,pricing:{hours:4*(r.dayCount||1)},id:'QT-'+r.id+'-'+sender,version:(existing?.version||0)+1,guide:sender==='jun'?'준':'미나',requestType:r.requestType||'itinerary',tripTitle:r.tripTitle,region:r.region,endDate:r.endDate||r.date,dayCount:r.dayCount||1,days:JSON.parse(JSON.stringify(r.days||[])),date:r.date,time:r.time,party:r.party,amount,plan:plan||requestPlan(r),reason:r.requestType==='free'?'요청한 날짜와 인원에 맞춘 여행 코스예요.':'요청한 일정 그대로 함께해요.',expires:Date.now()+86400000};state.proposals=[...proposals().filter(q=>q.guideId!==sender),state.quote];state.request.status='quoted';recordBookingNotice('proposal',state.quote,['customer']);save();return true;}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function sample(){previewExtractionStarted=true;state.source='성수의 카페와 산책';state.filter='전체';state.selected=['forest','cafe','shop'];state.extraction='processing';save();go('processing');}
function loadScenario(kind){
 state=initial();state.board=['forest','cafe','shop'];state.saved=true;
 if(guided&&kind!=='plan'){
  state.request={id:'RQ-DEMO-SAMPLE',status:'requested',date:state.date,time:state.time,party:2,notes:'사진을 찍을 여유가 있는 느긋한 일정을 원해요.',guide:'미나',guideId:'mina',stops:snapshot(),must:[],createdAt:Date.now()};
  if(kind!=='request')makeQuote();
  if(['booking','cancel','completed'].includes(kind)){state.request.status=kind==='cancel'?'cancelled':'booked';state.booking={...JSON.parse(JSON.stringify(state.quote)),id:'RT-DEMO-SAMPLE',quoteVersion:state.quote.version,status:kind==='completed'?'completed':kind==='cancel'?'cancelled':'confirmed',customer:'제이미',email:'jamie@example.com',requestedAt:Date.now(),confirmedAt:Date.now(),feePaidAt:Date.now(),feeAmount:Math.round(state.quote.amount*.1),feeRate:.1,feeStatus:'paid',paymentMethod:'cash',cashStatus:'uncollected',policyVersion:'CASH-MATCH-10-V1',refundStatus:kind==='cancel'?'review':'없음'};
   if(kind==='cancel'){state.booking.estimatedRefund=refundEstimate();state.booking.cancelReason='여행 일정 변경';state.booking.cancelledAt=Date.now();}
  }
 }
 save();$('#dialog').close();go(({plan:'planner',request:'requested',quote:'quote',booking:'booking',cancel:'admin-bookings',completed:'booking'})[kind]||'planner');toast('선택한 상태를 불러왔습니다.');
}
// Dismiss every shared dialog from its backdrop, using the same cancel path as Escape.
let dialogBackdropPressed=false;
function isDialogBackdrop(e){const d=$('#dialog');if(!d?.open||e.target!==d)return false;const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;}
document.addEventListener('pointerdown',e=>{dialogBackdropPressed=e.button===0&&isDialogBackdrop(e);});
document.addEventListener('pointercancel',()=>{dialogBackdropPressed=false;});
document.addEventListener('click',e=>{const dismiss=dialogBackdropPressed&&isDialogBackdrop(e);dialogBackdropPressed=false;if(!dismiss)return;const d=$('#dialog');if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();});
document.addEventListener('error',e=>{if(e.target.matches?.('.provider-photo img')){e.target.parentElement.innerHTML=art();}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.closest?.('.rt-choice-picker details[open]')){e.preventDefault();const picker=e.target.closest('details');picker.open=false;picker.querySelector('summary').focus();return;}if(e.key==='Escape'){document.querySelectorAll('.place-menu[open],.rt-context-menu[open]').forEach(menu=>{menu.open=false;menu.querySelector('summary').focus();});}});
document.addEventListener('change',e=>{const control=e.target;
 if(control.name==='markDispute'&&control.form?.id.startsWith('operations-ticket-form-')){
  control.form.querySelector('#ticket-dispute-booking').hidden=!control.checked;
  control.form.elements.disputeReference.disabled=!control.checked;
  if(control.checked)control.form.elements.disputeReference.focus();
  return;
 }
 if(control.name==='reasonCode'&&control.form?.id.startsWith('operations-booking-form-')){
  updateCancellationRefund(control);return;
 }
 if(control.form?.id==='report-decision-form'&&control.name==='decision'){control.form.querySelector('button[type="submit"]').disabled=false;return;}
 if(control.form?.id==='admin-filter-form'&&control.name==='status'&&control.form.elements.route.value===reportsRoute){control.form.requestSubmit();return;}
 if(e.target.id==='support-files')readSupportFiles(e.target);if(e.target.id==='support-type'||e.target.name==='refundReason'){const group=$('#support-refund-reason'),select=group.querySelector('select'),refund=$('#support-type').value==='fee_refund';group.hidden=!refund;select.disabled=!refund;const incident=$('#support-refund-date');incident.hidden=!refund;incident.disabled=!refund;if(!refund)select.value='';const fields=$('#support-no-show'),active=['no_show','late_no_show'].includes(select.value);fields.hidden=!active;fields.disabled=!active;fields.querySelector('[name=waited]').checked=false;$('#support-wait-label').textContent=select.value==='late_no_show'?'지각 연락 후 60분을 기다렸지만 만나지 못했어요.':'30분을 기다리고 채팅을 두 번 이상 보냈지만 답변이 없었어요.';if(!active){supportLocation=null;$('#support-location-status').textContent='';}}});
document.addEventListener('click',e=>{document.querySelectorAll('.rt-choice-picker details[open]').forEach(picker=>{if(!picker.contains(e.target))picker.open=false;});const choiceSummary=e.target.closest?.('[data-profile-choice-summary]');if(choiceSummary)setTimeout(()=>{if(choiceSummary.parentElement.open)choiceSummary.parentElement.querySelector('input[type=search]').focus();},0);if(e.target===$('#dialog')&&e.target.dataset.kind==='floating-menu'){e.target.close();return;}const languageLink=e.target.closest?.('a[lang]');if(languageLink&&!isGuest()&&!save()){e.preventDefault();return;}document.querySelectorAll('.place-menu[open],.rt-context-menu[open]').forEach(menu=>{if(!menu.contains(e.target)||e.target.closest('[data-action]'))menu.open=false;});if(e.target.closest('.skip')){e.preventDefault();$('#main')?.focus();return;}const b=e.target.closest('[data-action]');if(!b)return;e.preventDefault();const a=b.dataset.action,id=b.dataset.id;
 if(a==='mate-language-remove'){const group=b.closest('.rt-choice-picker'),input=group.querySelector('input[value="'+id+'"]');input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}));group.querySelector('summary').focus();return;}
 if(a==='profile-choice-close'){const picker=b.closest('details');picker.open=false;picker.querySelector('summary').focus();return;}
 if(a==='operator-logout'){operatorAccess='login';sessionStorage.setItem('reeltrip-operator-access-v1',operatorAccess);render();return;}if(window.ReelAccess.isAdmin&&operatorAccess!=='active')return;
 if(a==='recovery-retry'){recoveryState='';render();return;}if(a==='payment-recheck'){recheckPayment(id);return;}
 if(a==='open-matching'){if(activateMatching(id))go(window.ReelAccess.mode()==='guide'?'guide-quote':b.dataset.route==='booking'&&state.booking?'booking':'requested');return;}
 if(a==='withdraw-proposal'){const context=matchingContexts().find(x=>x.proposals?.some(q=>q.id===id)),q=context?.proposals.find(q=>q.id===id);if(!canWithdrawProposal(q))return;modal(`<h2>이 제안을 철회할까요?</h2><p>철회하면 여행자가 이 제안을 선택할 수 없어요.</p><div class="buttons">${action('취소','close','secondary')}${action('제안 철회','confirm-withdraw-proposal','danger',`data-id="${esc(id)}"`)}</div>`);return;}
 if(a==='confirm-withdraw-proposal'){const context=matchingContexts().find(x=>x.proposals?.some(q=>q.id===id));if(context)activateMatching(context.request.id);if(withdrawProposal(id)){$('#dialog').close();go('guide-activity?tab=sent');}return;}
 if(a==='mate-email-send'||a==='mate-email-verify'){mateEmailAction(a==='mate-email-send'?'send':'verify');return;}
 if(a==='support-location'){captureSupportLocation();return;}
 if(a==='withdrawal-support'){$('#dialog').close();go('support');return;}
 if(a==='withdraw-account'){withdrawalDialog();return;}
 if(a==='board-add'){boardAddMenu();return;}
 if(a==='board-search'){$('#dialog').close();go('manual');return;}
 if(a==='library-filter'){libraryFilter=id==='must'?'must':'all';render();return;}
 if(a==='board-video'){boardVideoDialog();return;}
 if(a==='mate-edit-profile'||a==='mate-edit-activity'){editMate(a==='mate-edit-profile'?'profile':'activity');return;}
 if(a==='mate-edit-photo-remove'){if(!canEditMate()||!mateEditDraft)return;captureMate($('#mate-edit-form'),mateEditDraft);matePhotoRead++;mateEditPhotoLoading=false;mateEditDraft.fields.photo='';editMate('profile',true);return;}
 if(a==='mate-edit-region-remove'){if(!canEditMate()||!mateEditDraft)return;captureMate($('#mate-edit-form'),mateEditDraft);mateEditDraft.fields.regions.splice(Number(id),1);editMate('activity',true);return;}
 if(a==='mate-edit-region'){if(!canEditMate()||!mateEditDraft)return;captureMate($('#mate-edit-form'),mateEditDraft);mateRegionDraft=JSON.parse(JSON.stringify(mateEditDraft.fields.regions||[]));mateRegionCity=mateRegionDraft[0]?.city||0;mateRegionSheet();$('#dialog').dataset.mateEditRegion='true';$('#dialog').oncancel=e=>{e.preventDefault();editMate('activity',true);};return;}
 if(a==='mate-region-done'&&$('#dialog').dataset.mateEditRegion==='true'){if(!canEditMate()||!validMateRegions(mateRegionDraft))return;mateEditDraft.fields.regions=JSON.parse(JSON.stringify(mateRegionDraft));delete $('#dialog').dataset.mateEditRegion;editMate('activity',true);return;}
 if(a==='close'&&$('#dialog').dataset.mateEditRegion==='true'){delete $('#dialog').dataset.mateEditRegion;editMate('activity',true);return;}
 if(a==='mate-region-open'){const m=mateApplication();mateRegionDraft=JSON.parse(JSON.stringify(m.fields.regions||[]));mateRegionCity=mateRegionDraft[0]?.city||0;mateRegionSheet();return;}
 if(a==='mate-region-toggle'){toggleMateRegion(id);return;}
 if(a==='mate-region-done'){const m=mateApplication();if(!validMateRegions(mateRegionDraft)||['pending','approved'].includes(m.status))return;m.fields.regions=mateRegionDraft;m.fields.region=mateRegionText(mateRegionDraft);delete m.fields.range;if(saveMate(m)){$('#dialog').close();render();}return;}
 if(a==='mate-photo-remove'){matePhotoRead++;const m=mateApplication();if(['pending','approved'].includes(m.status))return;m.fields.photo='';if(saveMate(m))render();return;}
 if(a==='mate-phone-send'||a==='mate-phone-verify'){matePhoneAction(a==='mate-phone-send'?'send':'verify');return;}
 if(a==='mate-contact-support'){const form=$('#mate-form');if(form&&!saveMate(captureMate(form,mateApplication())))return;go('support');return;}
 if(a==='mate-back'){const m=mateApplication();if(!['pending','approved'].includes(m.status)){m.step=Math.max(1,(m.step||1)-1);if(saveMate(m)){render();resetMateScroll();}}return;}
 if(a==='mate-review'){confirmMateReview(id);return;}
 if(a==='save-recommendation'){saveRecommendation(recommendationRows[Number(id)]);return;}
 if(a==='recommendation-retry'){loadRecommendations(recommendationQuery,true);return;}
 if(a==='discover-query'){startDiscovery(b.dataset.query);return;}
 if(a==='mate-preview-profile'){if(canEditMate())modal(mateProfileDialog(mateApplication().fields));return;}
 if(a==='home-mate-start'){guidesTab='discover';go('guides');return;}
 if(a==='browse-guest'){setPreviewMember(false);go('home');return;}

 if(a==='deletion-start'){if(isGuest()){pendingDeletionEntry=true;go('signup?mode=signin&intent=delete-account');}else withdrawalDialog();return;}
 if(a==='auth-recovery'){authRecovery();return;}
 if(a==='auth-email'){$('#dialog').close();go('signup-email?mode=signin'+(pendingDeletionEntry?'&intent=delete-account':''));return;}
 if(a==='auth-retry'){beginSocialAuth();return;}
 if(a==='session-signin'){$('#dialog').close();go('signup?mode=signin');return;}
 if(a==='email-resend'){if(issueEmailChallenge(true))toast(signupText('flowResent'));return;}
 if(a==='deletion-withdraw'){modal(`<h2>${signupText('flowDeleteWithdraw')}</h2><p>${signupText('flowDeleteWithdrawBody')}</p><div class="buttons">${action(signupText('flowCancel'),'close','secondary')}${action(signupText('flowDeleteWithdraw'),'deletion-withdraw-confirm')}</div>`);return;}
 if(a==='deletion-withdraw-confirm'){if(isGuest())return;try{localStorage.removeItem(deletionRequestKey);}catch{toast(signupText('flowSaveError'));return;}$('#dialog').close();render();return;}
 if(a==='content-safety'){openContentSafety(b.dataset.type,id);return;}
 if(a==='content-report'){contentReportDialog();return;}
 if(a==='content-block'){if(!safetyContent||isGuest())return;modal(`<h2>${signupText('flowBlock')}</h2><p>${signupText('flowBlockBody')}</p><div class="buttons">${action(signupText('flowCancel'),'close','secondary')}${action(signupText('flowBlock'),'content-block-confirm','danger')}</div>`);return;}
 if(a==='content-block-confirm'){if(!safetyContent||isGuest())return;safetyRecords();const before=state.userBlocks.slice();if(!state.userBlocks.some(b=>b.actor===publicActor()&&b.target===safetyContent.target))state.userBlocks.push({actor:publicActor(),target:safetyContent.target,name:safetyContent.name,at:Date.now()});if(!save()){state.userBlocks=before;toast(signupText('flowSaveError'));return;}$('#dialog').close();render();return;}
 if(a==='hide-content'){if(!window.ReelAccess.isAdmin)return;modal(`<form id="hide-content-form"><h2>${signupText('flowHideContent')}</h2><p>${signupText('flowHideBody')}</p><label>${signupText('flowHideReason')}<textarea name="note" required maxlength="1000"></textarea></label><div class="buttons">${action(signupText('flowCancel'),'close','secondary')}<button class="btn danger" type="submit">${signupText('flowHideContent')}</button></div></form>`);return;}
 if(isGuest() && !['signup-provider','signup-edit-email','guides-tab','close'].includes(a)){
  if(a==='sample'){go('results');return;}
  pendingRestaurant=a==='save-restaurant'?id:null;pendingEstimate=a==='guest-trip-estimate';
  go('member-required');return;
 }
 if(a==='preview-example-pin'){previewAPIPlace(pickerPlaces().findIndex(p=>p.id===id));return;}
 if(a==='place-picker-tab'){placePickerTab=id==='saved'?'saved':'search';placeSelectionVersion++;pendingAPIPlace=null;placePickerSelected='';render();return;}
 if(a==='preview-api-place'){previewAPIPlace(Number(id),b);return;}
 if(a==='save-api-place'){saveAPIPlace();return;}
 if(a==='resolve-place'){resolvePlace(id,addingToTrip());return;}
 if(a==='save-restaurant'){saveRestaurant(id);return;}
 if(a==='open-proposal-chat'){const q=proposals().find(q=>q.id===id);if(!q||!state.request?.id)return;if(!state.booking){state.quote=q;save();go('checkout');return;}const room=syncConversations().find(c=>conversationBooking(c)?.id===state.booking?.id);if(room)go(conversationRoute(room));return;}
 if(a==='reopen-matching'){if(reopenMatching())go('requested');else toast('다시 선택할 수 없는 요청이에요. 새 여행 요청을 만들어 주세요.');return;}
 if(a==='mate-complete'){const booking=state.booking;if(window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='guide'||!booking)return;const valid=booking.status==='confirmed'&&Date.now()>=eventTime(booking,booking.endDate||booking.date)+4*3600000;if(!valid){toast('여행 일정이 끝난 뒤 완료할 수 있어요.');return;}modal(`<form id="mate-progress-form"><input type="hidden" name="kind" value="${a}"><h2>여행 완료 확인</h2><label class="check"><input type="checkbox" name="ack" required>전체 동행을 마쳤습니다.</label><button class="btn" type="submit">확인</button></form>`);return;}
 if(a==='check-mate-name'){checkMateName();return;}
 if(a==='check-nickname'){checkNickname();return;}
 if(a==='signup-provider'){beginSocialAuth(b.dataset.provider);return;}
 if(a==='push-enable'){enablePush();return;}
 if(a==='push-later'){if(savePushPreferences(false,'later'))$('#dialog').close();else pushFeedback(signupText('notificationError'));return;}
 if(a==='push-disable'){if(savePushPreferences(false,'settings')){refreshPushSettings();pushFeedback(signupText('pushSaved'));}else pushFeedback(signupText('notificationError'));return;}
 if(a==='signup-edit-email'){showSignupEmailStep('address');return;}
 if(a==='logout'){logoutDialog();return;}
 if(a==='confirm-logout'){logout();return;}
 if(a==='notification-settings'){notificationSettings();return;}
 if(a==='edit-profile'){editProfile();return;}
 if(a==='remove-profile-photo'){profileDraftPhoto='';$('#profile-photo').value='';$('#profile-photo-preview').innerHTML=profileAvatar('');$('#profile-photo-clear').hidden=true;$('#profile-camera-button').hidden=false;return;}
 if(a==='my-proposals'){guidesTab='requests';go('guides');return;}
 if(a==='select-proposal'){if(b.dataset.request&&!activateMatching(b.dataset.request))return;const q=proposals().find(q=>q.id===id);if(q){state.viewedProposals=[...new Set([...(state.viewedProposals||[]),q.id+':'+q.version])];state.quote=q;save();go('quote');}return;}
 if(a==='guides-tab'){if(['discover','requests'].includes(id)){guidesTab=id;render();}return;}
 if(a==='notification-filter'){if(['all','trip','guide'].includes(id)){notificationFilter=id;render();}return;}
 if(a==='notifications-read-all'){markNotificationsRead(notificationItems().map(n=>n.id));render();return;}
 if(a==='notification-open'){const item=notificationItems().find(n=>n.id===id);if(item){markNotificationsRead([id]);if(item.requestId&&!matchingContexts().some(x=>x.request.id===item.requestId)&&!allBookings().some(b=>b.id===item.bookingId)){render();toast('연결된 내역을 찾을 수 없어요.');return;}if(item.role&&window.ReelAccess.mode()!==item.role&&!window.ReelAccess.switchMode(item.role)){render();toast('현재 열 수 없는 내역이에요.');return;}go(item.route);}return;}

 if(a==='trip-stop-menu'){tripStopMenu(id);return;}
 if(a==='trip-day-settings'){tripDaySettings();return;}
 if(a==='trip-stop-move'||a==='trip-stop-remove'){const changed=a==='trip-stop-move'?moveTripPlace(id,Number(b.dataset.dir)):removeTripPlace(id);if(changed){$('#dialog').close();render();}return;}
 if(a==='trip-add-menu'){tripAddMenu();return;}
 if(a==='trip-pick-places'){tripPlacePicker();return;}
 if(a==='trip-add-place'){if(addTripPlace(id)){render();tripPlacePicker();}else toast('하루에 20곳까지 담을 수 있어요.');return;}
 if(a==='trip-manual'){$('#dialog').close();go('manual?from=trips');return;}
 if(a==='delete-trip'){deleteTripDialog(id);return;}
 if(a==='confirm-delete-trip'){if(deleteTrip(id)){$('#dialog').close();go('trips');toast('여행을 삭제했어요.');}return;}
 if(a==='edit-trip'){if(id&&id!==state.activeTripId&&!selectTrip(id))return;editTripInfo();return;}
 if(a==='trip-date'){chooseTripDate(b.dataset.value);renderTripCalendar();$('#dialog').querySelector(`[data-value="${b.dataset.value}"]`)?.focus({preventScroll:true});return;}
 if(a==='trip-more-months'){tripDraft.months+=12;renderTripCalendar();return;}
 if(a==='trip-dates-next'){tripDetailsDialog();return;}
 if(a==='trip-dates-back'){const f=$('#new-trip-form');tripDraft.title=f.elements.title.value;tripDraft.destinationId=f.elements.destinationId.value;renderTripCalendar();return;}
 if(a==='trip-actions'){tripActions();return;}
 if(a==='trip-saved-places'){$('#dialog').close();go('board');return;}
 if(a==='new-trip'){newTripDialog();return;}
 if(a==='request-trip'){if(selectTrip(id))go('request?trip='+encodeURIComponent(id));return;}
 if(a==='open-trip'){if(selectTrip(id))go(tripDetailRoute());return;}

 if(a==='overview-day'){switchDay(Number(b.dataset.value));go(tripDetailRoute());}
 else if(a==='day'){switchDay(Number(b.dataset.value));}
 else if(a==='add-day'){ensureDays();if(state.days.length>=7)return;stashDay();const date=new Date(state.days[state.days.length-1].date+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+1);state.days.push({date:date.toISOString().slice(0,10),time:'10:00',ids:[],durations:{}});switchDay(state.days.length-1);}
 else if(a==='quote-map-day'){updateQuoteMap(Number(b.dataset.value));}
 else if(a==='quote-map-focus'){updateQuoteMap(null,id);}
 else if(a==='focus-place'){if(!place(id))return;state.focus=id;save();render();}
 else if(a==='scenarios')modal(`<h2>화면 상태 선택</h2><div class="stack">${action('일정 편집 준비','load-scenario','secondary','data-kind="plan"')}${guided?`${action('메이트 응답 대기','load-scenario','secondary','data-kind="request"')}${action('제안 도착 · 결제 전','load-scenario','secondary','data-kind="quote"')}${action('예약 확정','load-scenario','secondary','data-kind="booking"')}${action('취소 완료 · 수수료 반환 검토','load-scenario','secondary','data-kind="cancel"')}${action('여행 완료 · 후기 작성','load-scenario','secondary','data-kind="completed"')}`:''}</div><div class="buttons">${action('돌아가기','close','secondary')}</div>`);
 else if(a==='load-scenario')loadScenario(b.dataset.kind);
 else if(a==='home-category'){state.source='성수의 카페와 산책';state.filter=b.dataset.value;save();go('results');}
 else if(a==='sample')sample();
 else if(a==='sample-results'){state.source='성수의 카페와 산책';state.filter='전체';save();go('results');}
 else if(a==='extract-fail'){clearTimeout(timer);state.extraction='failed';save();render();}
 else if(a==='filter'){state.filter=b.dataset.value;save();render();}
 else if(a==='save-result-place'){const p=place(id);if(!p)return;const saved=libraryIds().includes(id);state.library=saved?state.library.filter(x=>x!==id):[...state.library,id];save();b.setAttribute('aria-pressed',String(!saved));b.setAttribute('aria-label',`${p.name} · ${saved?'장소 저장':'저장 해제'}`);b.title=saved?'장소 저장':'저장 해제';toast(saved?'저장을 해제했어요.':'저장되었어요.');}
 else if(a==='save-places'){if(!saveSelectedPlaces(state.selected))return;go('board');toast('선택한 장소를 저장했어요.');}
 else if(a==='add-board'){const unresolved=state.selected.find(id=>!pinEligible(place(id)));if(unresolved){resolvePlace(unresolved,true);return;}if(state.selected.some(id=>!place(id)?.verified)){toast('같은 이름의 다른 지점에 가지 않도록, 확인이 필요한 장소에서 주소를 먼저 확인해 주세요.');return;}const ids=[...new Set([...state.board,...state.selected])];if(ids.length>20){toast('하루에 20곳까지 담을 수 있어요.');return;}state.library=[...new Set([...libraryIds(),...state.selected])];state.board=ids;state.saved=false;save();go(tripDetailRoute());}
 else if(a==='correct'){resolvePlace(id,isTripDetail()||current()==='planner');}
 else if(a==='mate-suspension'){openSuspensionDialog(false);}
 else if(a==='user-safety'){safetyMenu();}
 else if(a==='blocked-users'){blockedUsers();}
 else if(a==='user-report'){const room=chatContext()?.room;if(!safetyAllowed(room))return;if(state.userReports?.some(r=>r.actor===safetyActor(room)&&r.threadId===room.id)){modal(`<h2>이미 신고를 저장했어요.</h2>${action('닫기','close','secondary')}`);return;}modal(`<form id="user-report-form"><input type="hidden" name="thread" value="${esc(room.id)}"><h2>사용자 신고</h2><p>${esc(safetyName(room))}</p><p class="hint">신고 후에도 예약 내역과 대화 기록은 남아요. 예약 취소는 예약 상세에서 확인하고, 상대방을 차단하려면 채팅 메뉴를 이용해 주세요.</p><label>신고 사유<select name="reason" required><option value="">선택해 주세요</option>${Object.entries(reportReasons).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label>상세 내용 (기타 선택 시 필수)<textarea name="details" maxlength="1000"></textarea></label><p id="report-error" role="alert" class="error"></p><div class="buttons">${action('취소','close','secondary')}<button type="submit" class="btn">신고 저장</button></div></form>`);}
 else if(a==='user-block'){const room=chatContext()?.room;if(!safetyAllowed(room))return;const blocked=!!ownBlock(room);modal(`<h2>${blocked?'차단을 해제할까요?':'이 사용자를 차단할까요?'}</h2><p>${blocked?unblockNotice():'차단하면 이 상대와 메시지를 주고받을 수 없어요. 기존 대화와 예약은 유지돼요.'}</p><div class="buttons">${action('취소','close','secondary')}${action(blocked?'차단 해제':'차단','user-block-confirm','danger',`data-id="${esc(room.id)}" data-block="${!blocked}"`)}</div>`);}
 else if(a==='user-block-confirm'){const room=chatContext()?.room;if(room?.id!==id||!setUserBlock(room,b.dataset.block==='true'))return;$('#dialog').close();render();toast(b.dataset.block==='true'?'사용자를 차단했어요.':'차단을 해제했어요.');}
 else if(a==='user-unblock'){const block=(state.userBlocks||[]).find(x=>x.actor===publicActor()&&x.actor===b.dataset.actor&&x.target===id);if(!block)return;modal(`<h2>차단을 해제할까요?</h2><p>${esc(block.name)}</p><p>${unblockNotice()}</p><div class="buttons">${action('취소','blocked-users','secondary')}${action('차단 해제','user-unblock-confirm','',`data-id="${esc(id)}" data-actor="${esc(b.dataset.actor)}"`)}</div>`);}
 else if(a==='user-unblock-confirm'){if(b.dataset.actor!==publicActor())return;const before=state.userBlocks||[];state.userBlocks=before.filter(x=>x.actor!==publicActor()||x.target!==id);if(!save()){state.userBlocks=before;return;}render();blockedUsers();toast('차단을 해제했어요.');}
 else if(a==='chat-policy'){modal(chatPolicy(),'chat-policy');}
 else if(a==='close')$('#dialog').close();
 else if(a==='must'){state.must=state.must.includes(id)?state.must.filter(x=>x!==id):[...state.must,id];save();render();}
 else if(a==='remove'&&current()==='board'){state.library=libraryIds().filter(x=>x!==id);save();render();}
 else if(a==='remove'){state.board=state.board.filter(x=>x!==id);state.must=state.must.filter(x=>x!==id);state.saved=false;save();render();}
 else if(a==='move'){const i=state.board.indexOf(id),j=i+Number(b.dataset.dir);if(j>=0&&j<state.board.length){[state.board[i],state.board[j]]=[state.board[j],state.board[i]];state.saved=false;save();render();}}
 else if(a==='save-trip'){state.saved=true;save();render();toast('모든 날짜의 여행을 저장했어요.');}
 else if(a==='download-trip'){download('reeltrip-itinerary.json',{title:state.title,date:state.date,time:state.time,timezone:state.timeZone||destinationOf(state).timeZone,currency:state.currency||destinationOf(state).currency,stops:snapshot().map(({name,address})=>({name,address})),day:state.day+1,demo:true});toast('일정 파일을 내려받았습니다.');}
 else if(a==='print')window.print();
 else if(a==='export-data'){download(`reeltrip-data.json`,state);toast('저장 정보를 내보냈습니다.');}
 else if(a==='reset')modal(`<h2>저장 정보 삭제?</h2><p>릴트립의 저장 장소, 일정과 이용 기록을 삭제합니다. </p><div class="buttons">${action('저장 정보 삭제','confirm-reset','danger')}${action('데이터 유지','close','secondary')}</div>`);
 else if(a==='confirm-reset'){try{localStorage.removeItem(key);localStorage.removeItem(sharedNicknameKey);}catch{}state=initial();$('#dialog').close();go('home');toast('앱의 저장 정보를 삭제했습니다.');}
 else if(a==='guide-filter'){state.guideFilter=b.dataset.value;save();render();}
 else if(a==='choose-guide'){state.guide=id;save();go('guide');}
 else if(a==='withdraw'){if(state.request&&['requested','quoted'].includes(state.request.status)&&!state.booking)modal(`<h2>정말 제안을 받지 않으시겠어요?</h2><p>종료하면 이 여행 요청으로 더 이상 메이트의 제안을 받을 수 없어요.</p><div class="buttons">${action('취소','close','secondary')}${action('종료하기','confirm-withdraw','danger',`data-id="${esc(state.request.id)}"`)}</div>`);}
 else if(a==='confirm-withdraw'){if(state.request&&String(state.request.id)===id&&['requested','quoted'].includes(state.request.status)&&!state.booking){state.request.status='withdrawn';delete state.request.rematchReason;save();$('#dialog').close();render();}}
 else if(a==='renew-quote'){if(makeQuote(state.quote?.amount||240000,state.quote?.plan,state.quote?.reason,state.quote?.pricing,state.quote?.guideId||'mina',state.quote?.message))render();else toast('이 요청은 갱신할 수 없습니다.');}
 else if(a==='expire-quote'){if(state.quote){state.quote.expires=Date.now()-1;save();render();}}

 else if(a==='decline'){if(state.request&&['requested','quoted'].includes(state.request.status)&&!state.booking)modal(`<h2>요청 거절</h2><form id="decline-form"><label>사유<textarea name="reason" required minlength="5" maxlength="500"></textarea></label><div class="buttons"><button class="btn danger" type="submit">요청 거절</button>${action('돌아가기','close','secondary')}</div></form>`);}
 else if(a==='refund-fail')toast('환불 결과를 확인하지 못했어요. PG 처리 내역을 확인해 주세요.');
});
document.addEventListener('input',e=>{if(e.target.hasAttribute?.('data-profile-choice-search')){const group=e.target.closest('.rt-choice-picker'),query=e.target.value.trim().toLocaleLowerCase();let count=0;group.querySelectorAll('[data-profile-choice-option]').forEach(option=>{option.hidden=!option.dataset.search.includes(query);if(!option.hidden)count++;});group.querySelector('[data-profile-choice-empty]').hidden=count>0;return;}if(e.target.id==='mate-phone-code')e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,6);if(e.target.name==='contact'&&e.target.closest?.('#mate-form')){matePhoneDemo.verified=false;const status=$('#mate-phone-status');if(status)status.textContent='';const send=$('[data-action="mate-phone-send"]');if(send)send.disabled=false;}if(e.target.matches?.('input[name="party"]'))e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,2);if(e.target.closest?.('#mate-form')&&!isGuest()){const a=mateApplication();if(!['pending','approved'].includes(a.status))saveMate(captureMate(e.target.closest('#mate-form'),a));}if(e.target.id==='mate-name'){const message=$('#mate-name-status');if(message)message.textContent='';e.target.setAttribute('aria-invalid','false');}if(e.target.id==='profile-nickname'){checkedNickname='';setNicknameStatus();}});
document.addEventListener('change',e=>{const t=e.target;if(t.closest?.('.rt-choice-picker')&&t.type==='checkbox'){const group=t.closest('.rt-choice-picker');if(group.querySelector('[data-language-chips]')){group.querySelector('[data-language-chips]').innerHTML=mateEditLanguageChips(Array.from(group.querySelectorAll('input[type=checkbox]:checked'),input=>input.value));return;}group.querySelector('[data-profile-choice-summary]').textContent=Array.from(group.querySelectorAll('input[type=checkbox]:checked'),input=>input.nextElementSibling.textContent).join(', ')||'선택 안 함';return;}if(t.dataset?.destinationCountry){updateDestinationFields(t);return;}if(t.id==='new-trip-destination-city'){if(tripDraft)tripDraft.destinationId=t.value;const hint=$('#new-trip-destination-hint');if(hint)hint.textContent=timeZoneLabel(t.value)+' · '+destinationOf(t.value).currency;return;}if(t.id==='mate-phone-country'){matePhoneDemo.verified=false;const form=$('#mate-form');if(form)saveMate(captureMate(form,mateApplication()));render();return;}if(t.id==='signup-marketing'){signupMarketing=t.checked;return;}if(t.dataset.tripDayField){if(!updateTripDay(t.dataset.tripDayField,t.value)){t.value=state[t.dataset.tripDayField];return;}render();return;}if(t.id==='mate-edit-photo'){readMateEditPhoto(t);return;}if(t.id==='mate-photo'){readMatePhoto(t);return;}if(t.id==='mate-city'){mateRegionCity=Number(t.value);mateRegionSheet(false);return;}if(t.id==='profile-photo'){const file=t.files?.[0];if(!file)return;const error=$('#profile-error');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1048576){error.textContent='1MB 이하의 JPG·PNG·WebP 사진을 선택해 주세요.';t.value='';return;}error.textContent='';const reader=new FileReader();$('#profile-save').disabled=true;reader.onload=()=>{profileDraftPhoto=reader.result;$('#profile-photo-preview').innerHTML=profileAvatar(profileDraftPhoto);$('#profile-photo-clear').hidden=false;$('#profile-camera-button').hidden=true;$('#profile-save').disabled=false;};reader.onerror=()=>{error.textContent='사진을 불러오지 못했어요. 다시 선택해 주세요.';$('#profile-save').disabled=false;};reader.readAsDataURL(file);return;}if(t.id==='screen-jump')go(t.value);else if(t.dataset.select){const id=t.dataset.select;state.selected=t.checked?[...new Set([...state.selected,id])]:state.selected.filter(x=>x!==id);save();render();}else if(['trip-title','trip-date','trip-time'].includes(t.id)){if(!t.value)return;state[t.id==='trip-title'?'title':t.id==='trip-date'?'date':'time']=t.value;state.saved=false;save();if(t.id==='trip-time')render();}});
document.addEventListener('submit',e=>{const f=e.target;if(!(f instanceof HTMLFormElement))return;e.preventDefault();if(f.id==='operator-login-form'&&window.ReelAccess.isAdmin){if(!validEmail(f.elements.email.value))return;operatorAccess='active';sessionStorage.setItem('reeltrip-operator-access-v1','active');render();return;}if(window.ReelAccess.isAdmin&&operatorAccess!=='active')return;if(f.id==='deletion-review-form'){reviewDeletion(f,Object.fromEntries(new FormData(f)));return;}if(!flowSubmitGuard(f))return;if(f.id==='content-report-form'){submitContentReport(f,Object.fromEntries(new FormData(f)));return;}if(f.id==='hide-content-form'){hideReportedContent(f);return;}if(window.ReelAccess.isAdmin&&f.id.startsWith('operations-'))restoreSharedState(localStorage.getItem(key));if(f.id==='report-decision-form'){selectReportDecision(f);return;}if(f.id==='resolve-chat-report'){resolveChatReport(f);return;}if(f.id==='confirm-report-restriction'){resolveChatReport(f,'confirm');return;}if(f.id==='admin-filter-form' &&window.ReelAccess.isAdmin){const data=new FormData(f),params=new URLSearchParams();for(const key of ['query','type','status']){const value=String(data.get(key)||'').trim();if(value)params.set(key,value);}go(String(data.get('route'))+(params.size?(data.get('route')===reportsRoute?'&':'?')+params.toString():''));return;}if(f.id==='discover-search-form'){startDiscovery(f.elements.query.value);return;}if(isGuest() && !['signup-code-form','signup-email-form','signup-social-consent-form'].includes(f.id)){go('member-required');return;}
 if(f.id==='mate-edit-form'){saveMateEdit(f);return;}
 if(f.id==='mate-form'){submitMate(f);return;}
 if(f.id==='mate-review-form'){confirmMateReview('approved');return;}
 if(f.id==='mate-review-confirm-form'){const values=new FormData(f),reason=String(values.get('reason')||'').trim();if(!f.checkValidity())return;if(reviewMate(String(values.get('decision')),reason,String(values.get('record')))){$('#dialog').close();const q=adminQuery();q.delete('record');go('admin-guides'+(q.size?'?'+q.toString():''));}else $('#mate-review-confirm-error').textContent='처리할 수 없어요. 신청 상태와 사유를 확인해 주세요.';return;}
 if(f.id==='withdraw-account-form'){withdrawAccount(f);return;}
 const d=Object.fromEntries(new FormData(f));
 if(f.id==='activity-restriction-form'){const record=adminQuery().get('record')||'application';if(d.record===record&&changeActivityRestriction(record,d.transition,d.note,{endDate:d.endDate})){$('#dialog').close();render();}else toast('현재 상태와 사유를 확인해 주세요.');return;}
 if(f.id.startsWith('operations-ticket-form-')){if(!window.ReelAccess.isAdmin)return;const t=state.tickets.find(x=>x.id===d.ticketId);if(d.expectedUpdate!==undefined&&String(t?.updatedAt||0)!==String(d.expectedUpdate)){render();toast('처리 기록이 변경됐어요. 최신 내용을 확인해 주세요.');return;}const note=String(d.note||'').trim(),replySent=d.replySent==='on',evidenceDate=t?.type==='fee_refund'?String(d.evidenceDate??t.evidenceDate??''):'';
  if(evidenceDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(evidenceDate)||dateAfter(evidenceDate,0)!==evidenceDate||evidenceDate>refundIncidentRange().today||t.createdAt&&evidenceDate<new Date(t.createdAt).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}))){toast('자료 접수 완료일을 확인해 주세요.');return;}
  if(!t||!note||note.length>1000)return;
  d.status='resolved';
  if(!replySent){toast('이메일 안내 완료를 확인해 주세요.');return;}
  let booking;
  if(d.markDispute){
   if(allBookings().some(row=>row.disputeStatus==='open'&&row.disputeTicketId===t.id)){toast('이미 운영 확인 중인 예약입니다.');return;}
   const reference=String(d.disputeReference||'').trim().toUpperCase().replace(/^RS-/,'');
   booking=allBookings().find(row=>bookingReference(row)===reference);
   if(!booking){toast('일치하는 예약번호가 없습니다.');return;}
   if(booking.disputeStatus==='open'){toast('이미 운영 확인 중인 예약입니다.');return;}
  }
  let refundBooking;
  if(t.type==='fee_refund'&&!t.refundBookingId&&String(d.refundReference||'').trim()){
   const reference=d.refundReference.trim().toUpperCase().replace(/^RS-/,'');
   refundBooking=allBookings().find(row=>bookingReference(row)===reference);
   if(!refundBooking){toast('일치하는 예약번호가 없습니다.');return;}
   if(!hasPaidFee(refundBooking)||!['cancelled','completed'].includes(refundBooking.status)){toast('결제된 수수료가 있는 취소 또는 완료 예약을 확인해 주세요.');return;}
  }
  if(!booking&&!refundBooking&&t.status===d.status&&t.note===note&&!!t.replySent===replySent&&(t.evidenceDate||'')===evidenceDate)return;
  const at=Math.max(Date.now(),(Number(t.updatedAt)||0)+1);
  const entry={at,status:d.status,note,replySent,replyEmail:t.email};
  if(booking){
   booking.disputeStatus='open';booking.disputeOpenedAt=at;booking.disputeTicketId=t.id;
   t.disputeBookingId=booking.id;entry.disputeBookingNumber=bookingReferenceLabel(booking);
   (booking.operationsLog||=[]).push({at,operation:'open_dispute',ticketId:t.id,note,bookingStatus:booking.status});
  }
  if(refundBooking){
   t.refundBookingId=refundBooking.id;
   const status=refundBooking.refundStatus;
   const unreviewedDenial=status==='not_eligible'&&!refundBooking.refundReviewedAt;
   if(!status||['none','없음'].includes(status)||unreviewedDenial){
    refundBooking.refundStatus='review';refundBooking.refundRequestedAt=at;
    refundBooking.refundRequestedAmount=refundBooking.feeAmount;
   }
  }
  if(t.type==='fee_refund'){t.evidenceDate=evidenceDate;if(evidenceDate)entry.evidenceDate=evidenceDate;}
  if(!t.history?.length)t.history=t.note?[{at:t.updatedAt,status:t.status,note:t.note}]:[];
  t.status=entry.status;t.note=note;t.replySent=replySent;t.updatedAt=at;t.history.push(entry);
  if(saveOperationsRecord()){render();toast('처리 기록을 저장했어요.');}
  return;
 }
 if(f.id.startsWith('operations-booking-form-')){
  if(d.operation==='refund_review')d.decision=e.submitter?.value;
  if(f.checkValidity())confirmOperationsBooking(d);
  return;
 }
 if(f.id==='operations-booking-confirm-form'){
  if(!saveOperationsBooking(d)){$('#operations-booking-error').textContent='예약 상태가 변경되었거나 저장할 수 없습니다. 예약 정보를 다시 확인해 주세요.';return;}
  $('#dialog').close();render();
  const b=allBookings().find(row=>row.id===d.bookingId);
  const requestedRefund=['cancel','refund'].includes(d.operation)||(d.operation==='refund_review'&&d.decision==='approved');
  if(requestedRefund&&b?.refundStatus==='failed')toast('수수료 환불에 실패했어요. 예약 상세에서 다시 시도해 주세요.');
  else if(requestedRefund&&b?.refundStatus==='completed')toast('매칭 수수료 전액을 환불했어요.');
  else if(d.operation==='cancel'&&b?.refundStatus==='review')toast('예약을 취소하고 수수료 환불 심사를 접수했어요.');
  else if(d.operation==='cancel'&&b?.status==='cancelled')toast('환불 없이 예약을 취소했어요.');
  else toast('처리 기록을 저장했어요.');
  return;
 }

 if(f.id==='place-search-form'){searchPlaces(f,d);return;}
 if(f.id==='notification-settings-form'){if(saveNotificationPreferences(!!d.serviceEmail,!!d.marketingEmail,'settings')){$('#dialog').close();toast(signupText('notificationSaved'));}else $('#notification-settings-error').textContent=signupText('notificationError');return;}
 if(f.id==='signup-social-consent-form'){if(!d.terms||!d.privacy){$('#signup-consent-error').textContent=signupText('legalRequired');return;}signupLegalAccepted=true;if(!saveSignupNotificationConsent(!!d.marketingEmail)){$('#signup-consent-error').textContent=signupText('notificationError');return;}$('#dialog').close();completeSocialSignup();return;}
 if(f.id==='signup-email-form'){if(!isSignIn()){signupLegalAccepted=!!d.terms&&!!d.privacy;if(!signupLegalAccepted){$('#signup-consent-error').textContent=signupText('legalRequired');return;}signupMarketing=!!d.marketingEmail;}signupPendingEmail=String(d.email||'').trim().toLowerCase();if(!validEmail(signupPendingEmail))return;issueEmailChallenge();return;}
 if(f.id==='signup-code-form'){
  const challengeError=verifyEmailChallenge(d.code);
  if(!challengeError){if(!saveSignupNotificationConsent()){$('#signup-code-error').textContent=signupText('notificationError');return;}setPreviewMember(true);if(validEmail(signupPendingEmail)){state.accountEmail={address:signupPendingEmail,verified:true,demo:true};save();}emailChallenge=null;if(resumeAccountForm())return;if(!resumeSignupAction())go(window.ReelAccess.home());return;}
  f.elements.code.setAttribute('aria-invalid','true');
  $('#signup-code-error').textContent=challengeError;
  f.elements.code.focus();
  return;
 }
 if(f.id==='profile-form'){const nickname=(d.nickname||'').normalize('NFKC').trim(),canonical=normalizeNickname(nickname);try{const directory=readNicknameDirectory(),problem=nicknameProblem(nickname,directory);if(problem){setNicknameStatus(problem,false);$('#profile-nickname').focus();checkedNickname='';return;}if(canonical!==normalizeNickname(state.profile?.nickname)&&checkedNickname!==canonical){setNicknameStatus('닉네임 중복 확인을 먼저 해주세요.',false);$('#profile-nickname').focus();return;}const updated=Object.fromEntries(Object.entries(directory).filter(([name,owner])=>owner!==nicknameOwner));updated[canonical]=nicknameOwner;localStorage.setItem(nicknameDirectoryKey,JSON.stringify(updated));localStorage.setItem(sharedNicknameKey,nickname);state.profile={...state.profile,nickname,photo:profileDraftPhoto,nationalities:selectedProfileValues(f,'nationalities'),preferredLanguages:selectedProfileValues(f,'preferredLanguages')};save();$('#dialog').close();render();toast('프로필을 저장했어요.');}catch{$('#profile-error').textContent='중복 확인을 완료하지 못했어요. 다시 시도해 주세요.';}}
 else if(f.id==='board-video-form'){let url;try{url=new URL(d.url.trim());}catch{}const ok=url&&url.protocol==='https:'&&((['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)&&/^\/shorts\/[A-Za-z0-9_-]+\/?$/.test(url.pathname))||(['instagram.com','www.instagram.com'].includes(url.hostname)&&/^\/reels?\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)));if(!ok){$('#board-video-error').textContent='공개된 유튜브 쇼츠 또는 인스타그램 릴스의 보안 연결 링크(https)를 입력하세요.';return;}$('#dialog').close();startVideoSearch(url.href);}
 else if(f.id==='extract-form'){let url;try{url=new URL($('#video-url').value.trim());}catch{}const ok=url&&url.protocol==='https:'&&((['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)&&/^\/shorts\/[A-Za-z0-9_-]+\/?$/.test(url.pathname))||(['instagram.com','www.instagram.com'].includes(url.hostname)&&/^\/reels?\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)));if(!ok){$('#url-error').textContent='공개된 유튜브 쇼츠 또는 인스타그램 릴스의 보안 연결 링크(https)를 입력하세요.';return;}startVideoSearch(url.href);}

 else if(f.id==='suggest-place-form'){
  const name=d.name.trim(),address=d.address.trim();
  if(!name||!address){toast('장소 이름과 주소를 입력해 주세요.');return;}
  state.tickets.push({id:'TK-'+Date.now(),type:'장소 제안하기',body:name+' · '+address,status:'open'});
  save();render();toast('제안을 저장했어요.');
 }
 else if(f.id==='edit-trip-form'){if(!updateTripInfo(d)){$('#edit-trip-error').textContent='여행 이름과 날짜를 확인해 주세요.';return;}$('#dialog').close();render();}
 else if(f.id==='new-trip-form'){const dayCount=tripRangeDays(tripDraft?.start,tripDraft?.end);if(!dayCount||tripDraft.start<tripToday()||!createTrip({...d,date:tripDraft.start,dayCount})){$('#new-trip-error').textContent='여행 이름과 날짜를 확인해 주세요.';return;}$('#dialog').close();go(tripDetailRoute());}
 else if(f.id==='support-form'){if(storeSupport(d)){const reference=ticketReferenceLabel(state.tickets.at(-1));render();toast('문의가 저장됐어요. '+reference);}}
 else if(f.id==='request-form'){const params=new URLSearchParams(location.hash.split('?')[1]||'');const result=submitTravelRequest(d,{free:params.get('mode')==='free',example:params.get('sample')==='1'});if(result.error){$('#request-error').textContent=result.error;return;}go(result.route);promptTripPush();}
 else if(f.id==='quote-form'){if(!requestAvailable()){ $('#quote-error').textContent='해당 날짜가 수락 불가입니다. 가능 일정부터 변경해주세요.';return;}if(!d.ack){$('#quote-error').textContent='요청 일정과 전체 금액을 확인해 주세요.';return;}if(makeQuote(Number(d.amount),d.plan,undefined,undefined,'mina',d.message)){go('guide-activity');toast('제안을 보냈어요.');}else $('#quote-error').textContent='금액과 코스를 확인해 주세요. 이미 보냈거나 마감된 요청에는 보낼 수 없어요.';}

 else if(f.id==='checkout-form'){if(!d.terms||!d.pendingAck||!d.adult)return;if(requestBooking(d.name.trim(),d.email)){go('booking');}else{go(state.booking?'booking':'quote');}}
 else if(f.id==='mate-cancel-form'){if(cancelBooking('guide',d.reason))go('guide-activity?tab=bookings');else toast('시작 이후 중단·취소는 별도 CS로 문의해 주세요.');}
 else if(f.id==='mate-progress-form'){const b=state.booking;if(window.ReelAccess.isAdmin||window.ReelAccess.mode()!=='guide'||!b||!d.ack)return;if(d.kind==='mate-complete'&&(b.guideId||'mina')==='mina'&&b.status==='confirmed'&&Date.now()>=eventTime(b,b.endDate||b.date)+4*3600000){b.status='completed';b.completedAt=Date.now();state.request.status='completed';}else return;save();$('#dialog').close();go('guide-fee');}
 else if(f.id==='mate-fee-form'){if(d.terms)startFeeCheck(d.outcome||'success');}
 else if(f.id==='user-report-form'){const room=chatContext()?.room;if(room?.id!==d.thread||!reportUser(room,d.reason,d.details)){$('#report-error').textContent='신고 사유를 선택하고 기타 사유는 상세 내용을 입력해 주세요. 중복 신고는 저장되지 않아요.';return;}$('#dialog').close();toast('신고를 저장했어요.');}
 else if(f.id==='chat-form'){if(sendChatMessage(d.text)){render();$('#chat-form textarea')?.focus();}else{render();}}
 else if(f.id==='cancel-form'){if(d.terms&&cancelBooking('customer',d.reason))go('booking');else toast('시작 이후 중단·취소는 별도 CS로 문의해 주세요.');}
 else if(f.id==='decline-form'){state.request.status='declined';state.request.reason=d.reason.trim();state.quote=null;save();$('#dialog').close();render();}

});
window.addEventListener('reeltrip-access-change',()=>render());
window.addEventListener('storage',e=>{
 if(e.key===mateKey){window.ReelAccess.syncMate?.();render();return;}
 if(e.key===key&&restoreSharedState(localStorage.getItem(key))){
  const editing=document.activeElement?.closest?.('form');
  if(!editing&&!$('#dialog')?.open)render();
 }
});
window.addEventListener('hashchange',()=>{recoveryState='';if(current()!=='manual'){placeSearchVersion++;placeSelectionVersion++;placeSearchResults=[];placePickerTab='search';placePickerQuery='';placePickerStatus='';placePickerSelected='';pendingAPIPlace=null;}if(current()!=='signup-email')signupEmailStep='address';if(current()!=='support'){supportEvidenceVersion++;supportFiles=[];supportLocation=null;supportFilesLoading=false;}render();restoreAccountDraft();window.scrollTo(0,0);$('#main')?.focus({preventScroll:true});});
if(comparison){
 state.saved=true;ensureDays();
 if(guided&&['quote','checkout','booking'].includes(current())){
 state.request={id:'RQ-COMPARE',status:'requested',date:state.date,time:state.time,party:2,notes:'영어 안내와 현지어 주문 도움이 필요해요.',guide:'미나',guideId:'mina',stops:snapshot(),must:[],createdAt:Date.now()};makeQuote();
 if(current()==='booking'){state.request.status='booked';state.booking={...JSON.parse(JSON.stringify(state.quote)),id:'RT-COMPARE',quoteVersion:state.quote.version,status:'confirmed',customer:'제이미',email:'jamie@example.com',policyVersion:'DRAFT-2026-11-16',refundStatus:'없음'};}
 }
}
window.ReelBookingTools.init({state:()=>state,save,render,toast,modal,icon});
window.ReelRevenue.init({state:()=>state,save});
if(needsTowerSeed)save();
// Only the isolated developer preview supplies fixtures; normal app startup is unchanged.
function seedGlobalPreviewTrips(){
 const rows={
  seoul:[['경복궁','Gyeongbokgung Palace',37.5796,126.977,90,'161 Sajik-ro, Jongno-gu, Seoul'],['국립민속박물관','National Folk Museum of Korea',37.5817,126.9789,60,'37 Samcheong-ro, Jongno-gu, Seoul'],['북촌한옥마을','Bukchon Hanok Village',37.5826,126.983,60,'Gyedong-gil, Jongno-gu, Seoul']],
  tokyo:[['가미나리몬','Kaminarimon Gate',35.7111,139.7963,30,'2-3-1 Asakusa, Taito City, Tokyo'],['나카미세 상점가','Nakamise Shopping Street',35.712,139.7965,45,'1 Chome Asakusa, Taito City, Tokyo'],['센소지','Senso-ji Temple',35.7148,139.7967,60,'2-3-1 Asakusa, Taito City, Tokyo']],
  bangkok:[['뮤지엄 시암','Museum Siam',13.7442,100.4941,60,'4 Sanam Chai Road, Phra Nakhon, Bangkok'],['왓 포','Wat Pho',13.7465,100.4933,90,'2 Sanam Chai Road, Phra Nakhon, Bangkok'],['왓 아룬','Wat Arun',13.7437,100.4889,60,'158 Wang Doem Road, Bangkok Yai, Bangkok']],
  paris:[['루브르 박물관','Louvre Museum',48.8606,2.3376,120,'Rue de Rivoli, 75001 Paris'],['팔레 루아얄 정원','Palais Royal Garden',48.8644,2.337,60,'8 Rue de Montpensier, 75001 Paris'],['튈르리 정원','Tuileries Garden',48.8635,2.3275,60,'Place de la Concorde, 75001 Paris']]
 };
 state.places=[];state.library=[];state.trips=[];state.activeTripId=null;
 Object.entries(rows).forEach(([destinationId,stops],index)=>{
  const meta=destinationMeta(destinationId),date=dateAfter(future(meta),index*3),title=({seoul:'서울 고궁 여행',tokyo:'도쿄 아사쿠사 여행',bangkok:'방콕 사원·문화 여행',paris:'파리 미술관·정원 여행'})[destinationId];
  const places=stops.map(([ko,en,lat,lng,duration,address],i)=>({id:`preview-${destinationId}-${i}`,name:localeIndex()?en:ko,lat,lng,duration,address,area:destinationName(destinationId),type:localeIndex()?'Sightseeing':'명소',previewDestination:destinationId,source:'itinerary-preview',verified:false}));
  state.places.push(...places);const ids=places.map(p=>p.id);state.library.push(...ids);
  state.trips.push({id:'trip-preview-'+destinationId,...meta,title,date,time:'10:00',party:2,days:[{date,time:'10:00',ids,durations:Object.fromEntries(places.map(p=>[p.id,p.duration]))}],day:0,board:ids,must:[],saved:true});
 });
 const first=state.trips[0];for(const key of tripFields)state[key]=JSON.parse(JSON.stringify(first[key]));state.activeTripId=first.id;state.focus=null;
}
if(window.ReelStatePreview){
 const fixture=window.ReelStatePreview.fixture||{},kind=fixture.flow||'none';
 state=initial();state.saved=fixture.saved??false;
 // Give video-result previews a source URL so the original-video card is visible.
 if(['results','processing'].includes(current()))state.source='https://www.youtube.com/shorts/example';
 if(!['none','default'].includes(kind)){
  state.request={id:'RQ-PREVIEW',status:'requested',nationalities:['US'],language:'en',notes:'사진을 찍을 여유가 있는 느긋한 일정을 원해요.',date:state.date,time:state.time,party:2,tripTitle:state.title,guide:'미나',guideId:'mina',stops:snapshot(),must:[],createdAt:Date.now()};
  if(kind==='closed')state.request.status='withdrawn';
  if(!['waiting','closed'].includes(kind)){
   makeQuote(240000,undefined,undefined,undefined,'mina','요청한 일정 그대로 함께해요.');
   makeQuote(210000,undefined,undefined,{rate:52500,hours:4,extra:10000},'jun','요청한 일정 그대로 함께해요.');
   if(kind==='expired')state.quote.expires=Date.now()-1000;
   if(['fee','failed','confirmed','cancel','cancelled','completed'].includes(kind)){
    const pending=['fee','failed'].includes(kind);
    if(window.ReelAccess.mode()==='guide')state.quote=proposals().find(q=>q.guideId==='mina')||state.quote;
    state.request.status=pending?'matching':['cancel','cancelled'].includes(kind)?'cancelled':'booked';
    state.booking={...JSON.parse(JSON.stringify(state.quote)),id:'RT-PREVIEW',proposalId:state.quote.id,requestId:state.request.id,quoteVersion:state.quote.version,status:({fee:'awaiting_mate_fee',failed:'awaiting_mate_fee',confirmed:'confirmed',cancel:'cancelled',cancelled:'cancelled',completed:'completed'})[kind],customer:'제이미',requestedAt:Date.now(),confirmedAt:pending?null:Date.now(),feeAmount:Math.round(state.quote.amount*.1),feeRate:.1,feeStatus:kind==='failed'?'failed':pending?'pending':'paid',paymentMethod:'cash',cashStatus:'uncollected',policyVersion:'CASH-MATCH-10-V1',refundStatus:'없음'};
    if(kind==='cancel')state.booking.cancelReason='여행 일정 변경';
   }
  }
 }
 if(fixture.activityMany&&state.booking){
  const now=Date.now(),base=JSON.parse(JSON.stringify(state.booking)),day=86400000;
  const samples=[['completed','한강 야경 산책',-2,'알렉스'],['confirmed','북촌 골목과 전통 찻집',3,'테일러'],['awaiting_mate_fee','홍대 음악과 로컬 맛집',6,'샘'],['cancelled','남산에서 보는 서울',-4,'조던'],['confirmed','광장시장 먹거리 산책',1,'크리스'],['completed','연남동 카페 투어',-8,'모건']];
  state.booking={...base,tripTitle:'성수에서 보내는 여유로운 오후',feeDeadline:now+2*3600000};
  state.bookingHistory=samples.map(([status,tripTitle,offset,customer],i)=>({...base,id:'RT-MANY-'+i,requestId:'RQ-MANY-'+i,tripTitle,customer,date:dateAfter(state.date,offset),endDate:dateAfter(state.date,offset),status,feeDeadline:now+8*3600000,feeStatus:status==='awaiting_mate_fee'?'pending':'paid',amount:180000+i*20000,feeAmount:18000+i*2000,cancelReason:status==='cancelled'?'여행 일정 변경':''}));
  restoreSampleBookingContexts();
  state.proposals=[...state.proposals,...['인사동 공예와 찻집','을지로 로컬 산책','서울숲 피크닉','망원시장 맛집','경복궁 역사 산책','잠실 야경'].map((tripTitle,i)=>({...base,id:'QP-MANY-'+i,requestId:'RQ-SENT-'+i,version:1,tripTitle,region:'서울',date:dateAfter(state.date,i+2),endDate:dateAfter(state.date,i+2),amount:140000+i*30000,expires:now+(i<4?(4-i)*3600000:-(i-3)*day),activityStatus:i===5?'not_selected':i<4?'waiting':'expired'}))];
 }
 if(fixture.concurrentRequest&&state.booking){state.request={...state.request,id:'RQ-PREVIEW-NEXT',status:'quoted',tripTitle:'새 여행 메이트 요청'};}
 if(fixture.unpaidCancellation&&state.booking){state.booking.feeStatus='pending';state.booking.confirmedAt=null;}
 if(fixture.ended&&state.booking){state.booking.date='2020-01-01';state.booking.endDate='2020-01-01';}
 if(fixture.emptyBoard)state.board=[];
 if(fixture.emptyLibrary)state.library=[];
 if(fixture.noPlaces){state.places=[];state.board=[];state.library=[];}
 if(fixture.unselected)state.selected=[];
 if(fixture.resultFilter)state.filter=fixture.resultFilter;
 if(fixture.past)state.date='2020-01-01';
 // Rebuild trip snapshots after fixture overrides, before the first render.
 state.days=[{date:state.date,time:state.time,ids:[...state.board],durations:{}}];state.day=0;
 if(fixture.multiDay)state.days.push({date:dateAfter(state.date,1),time:'10:00',ids:['food'],durations:{}});
 state.trips=[];state.activeTripId='trip-preview';stashTrip();
 if(fixture.emptyTrips){state.trips=[];state.activeTripId=null;state.board=[];state.must=[];state.days=[];state.day=0;ensureDays();}
 if(fixture.ticket)state.tickets=[{id:'TK-PREVIEW',type:'예약·환불',body:'여행 일정 변경에 따른 취소 절차를 확인하고 싶어요.',status:fixture.ticket}];
 // Mate previews must keep their account data consistent when navigating to My.
 const previewMateApplication=fixture.mateApplication||(!isGuest()&&window.ReelAccess.mode()==='guide'?{status:'approved',step:4,fields:{}}:null);
 if(previewMateApplication){
  const application=JSON.parse(JSON.stringify(previewMateApplication));
  if(application.step>=2||application.status!=='draft')application.fields={specialty:1,regions:[{city:0,district:3},{city:0,district:0}],languages:['ko','en'],name:'하늘',nameChecked:normalizeNickname('하늘'),bio:'서울 성수와 종로의 카페, 동네 맛집을 함께 둘러봐요. 영어로 주문을 돕고 여행자의 속도에 맞춰 여유롭게 산책해요.',contact:'010-0000-0000',...application.fields};
  saveMate(application);
 }
 if(fixture.adminSamples&&window.ReelAccess.isAdmin)seedAdminSamples();
 if(fixture.available!==undefined)state.available=fixture.available;
 if(fixture.approved!==undefined)state.guideApproved=fixture.approved;
 if(fixture.adminReview)state.adminReview=fixture.adminReview;
 if(fixture.guide)state.guide=fixture.guide;
 if(fixture.placeStatus)state.places.forEach(p=>{p.verified=fixture.placeStatus==='verified';p.rejected=fixture.placeStatus==='rejected';});
 if(fixture.viewedProposals)state.viewedProposals=proposals().map(q=>q.id+':'+q.version);
 if(fixture.review)state.review={rating:5,body:'약속한 장소에서 만나 즐겁게 여행했어요.'};
 if(fixture.extraction)state.extraction=fixture.extraction;
 if(fixture.picker)placePickerTab=fixture.picker;
 if(fixture.emailStep)signupEmailStep=fixture.emailStep;
 if(fixture.notificationFilter)notificationFilter=fixture.notificationFilter;
 // Sample history belongs only to the isolated screen preview.
 if(fixture.notificationHistory){
  const now=Date.now(),day=86400000;
  const samples=[
   ['메이트의 제안이 도착했어요','준','quote',2*3600000],
   ['여행 요청 상태를 확인하세요','미나','guides',day],
   ['메이트의 제안이 도착했어요','미나','quote',2*day],
   ['예약이 확정됐어요','준','trips',3*day],
   ['여행이 완료됐어요','미나','trips',5*day],
   ['예약이 취소됐어요','준','trips',7*day],
   ['여행이 완료됐어요','미나','trips',10*day]
  ];
  state.previewNotifications=samples.map(([title,name,route,age],i)=>({id:`preview:notification:${i}`,category:'guide',title,body:`${name} · ${state.title}`,route,time:now-age}));
  state.readNotifications=state.previewNotifications.slice(3).map(n=>n.id);
 }
 if(fixture.readNotifications)state.readNotifications=notificationItems().map(n=>n.id);
 if(fixture.recommendation){recommendationStatus=fixture.recommendation==='empty'?'ready':fixture.recommendation;recommendationRows=[];
  if(['ready','saved'].includes(fixture.recommendation)){
   recommendationStatus='ready';
   recommendationRows=state.places.filter(p=>sampleStopIds.includes(p.id)).map(p=>({...p,id:'preview-'+p.id,placeId:'preview-'+p.id,source:'google',demoCoordinates:false,photoURL:undefined,attributions:[]}));
   if(fixture.recommendation==='saved'){state.places.push(...recommendationRows);state.library.push(...recommendationRows.map(p=>p.id));}
  }
 }
 if(fixture.destination&&destinations[fixture.destination]){
  const d=destinationOf(fixture.destination),meta=destinationMeta(d.id),region=destinationName(d.id),title=region+' · Local walk';
  Object.assign(state,meta,{title,board:[],days:[{date:state.date,time:state.time,ids:[],durations:{}}]});
  state.places=[];state.library=[];state.trips=[];stashTrip();
  const entities=new Set([state.request,state.quote,...proposals(),state.booking].filter(Boolean));
  for(const entity of entities){Object.assign(entity,meta,{region,tripTitle:title,language:'en',requestType:'free',stops:[],days:[],dayCount:1,endDate:entity.date,plan:'Local walk and food stops with your mate.'});if(entity.amount!==undefined)entity.amount=d.sampleAmount;if(entity.feeAmount!==undefined)entity.feeAmount=matchingFee(entity);}
  state.serviceNotifications=[];state.matchingContexts=[];stashMatching();
  saveMate({status:'approved',fields:{name:'미나',regions:[{city:({seoul:0,tokyo:17,bangkok:18,paris:19})[d.id],district:0}],languages:['en']}});
 }
 if(fixture.globalTrips)seedGlobalPreviewTrips();
 if(fixture.eligibility){const a=mateApplication();if(fixture.eligibility==='region-mismatch')a.fields.regions=[{city:0,district:0}];else a.fields.languages=['ko'];saveMate(a);}
 if(fixture.contentReport){state.userReports=[{id:'REPORT-PREVIEW',actor:'customer:local',actorName:'Alex',target:'guide:mina',targetName:'미나',contentType:'profile',contentId:'mina',reason:'spam',details:'프로필에 여행과 관계없는 광고가 있어요.',snapshot:'Local mate profile',at:Date.now()}];save();}
 if(fixture.paymentCheck&&state.booking){state.booking.paymentCheck=fixture.paymentCheck;state.booking.paymentPreviewOutcome=fixture.paymentOutcome||'success';}
 if(fixture.refundStatus&&state.booking){state.booking.refundStatus=fixture.refundStatus;state.booking.refundAmount=state.booking.feeAmount;state.booking.refundPublicNote=fixture.refundNote||'';}
 if(fixture.operatorAccess)operatorAccess=fixture.operatorAccess;
 if(fixture.recovery)recoveryState=fixture.recovery;
 if(fixture.deletions)state.adminDeletionRequests=JSON.parse(JSON.stringify(fixture.deletions)).map(r=>({...r,at:Date.now()-86400000}));
 if(fixture.searchState){placePickerQuery='Local cafe';placeSearchResults=[];placePickerStatus=gapText(fixture.searchState);}
 if(fixture.emailStep){signupPendingEmail='traveler@example.com';emailChallenge={email:signupPendingEmail,code:demoSignupCode,expires:Date.now()+(fixture.emailState==='email-expired'?-1:1800000),resendAt:Date.now()+60000,attempts:fixture.emailState==='email-limited'?5:0};}
 if(fixture.phoneState){const a=mateApplication();matePhoneDemo={phone:matePhoneDigits(a.fields.contact,a.fields.phoneCountry),sentAt:Date.now(),verified:fixture.phoneState==='verified',attempts:0};}
 if(fixture.deletionPending)localStorage.setItem(deletionRequestKey,JSON.stringify({at:Date.now(),reviewBy:Date.now()+7*86400000,status:'requested'}));
 if(fixture.blocked)state.userBlocks=[{actor:'customer:local',target:'guide:mina',name:'미나',at:Date.now()}];
 if(fixture.hiddenProfile)localStorage.setItem('reeltrip-content-hidden:profile:mina','true');
 if(fixture.storageWarning){fillExampleCoordinates();storageWarning=true;}
 if(fixture.chat){
  const room=syncConversations()[0];
  if(room){room.messages=[{sender:'guide',text:'안녕하세요! 여행 당일 만날 장소를 확인해 주세요.',at:Date.now()-60000},{sender:'customer',text:'네, 약속한 시간에 도착할게요.',at:Date.now()-30000}];room.read={customer:fixture.chat==='read'?2:0,guide:2};}
 }
 if(fixture.chat==='mixed'){
  const room=syncConversations()[0];
  if(room){
   room.read={customer:0,guide:0};
   state.conversations.unshift({...room,id:'preview-closed-conversation',requestId:'preview-closed-request',bookingId:'preview-closed-booking',guideId:'mina',guide:'미나',customer:'알렉스',status:'cancelled',messages:room.messages.map(m=>({...m,at:m.at+20000})),read:{customer:0,guide:0}});
  }
 }
 guidesTab=fixture.guidesTab||'requests';
}
// Prevent another open app tab from saving the deleted member's in-memory data.
window.addEventListener('storage',event=>{
 if(event.key!=='reeltrip-prototype-access-v1'||event.newValue!==null||window.ReelAccess.isAdmin)return;
 clearTimeout(timer);setPreviewMember(false);state=initial();window.ReelAccess.reset();
 pendingRestaurant=null;pendingEstimate=false;pendingRequestRoute=null;pendingRecommendation=null;profileDraftPhoto='';checkedNickname='';
 $('#dialog')?.close();go('home');render();
});
migrateBookingNotices();
if(window.ReelAccess.isAdmin&&!window.ReelStatePreview)seedAdminSamples();
if(!location.hash)location.hash=window.ReelAccess.home();
render();
if(window.ReelStatePreview?.fixture?.emailState){const output=$('#signup-code-error');if(output)output.textContent=verifyEmailChallenge('');}
if(window.ReelStatePreview?.fixture?.dialog){
 const dialogs={'social-auth':()=>beginSocialAuth('google'),'auth-recovery':authRecovery,logout:logoutDialog,withdraw:withdrawalDialog,'deletion-status':deletionStatus,blocked:blockedUsers,'content-report':()=>{openContentSafety('profile','mina');contentReportDialog();},session:()=>sessionExpired({elements:[]})};
 dialogs[window.ReelStatePreview.fixture.dialog]?.();
}
window.ReelPlaceAPI?.hydrate(state).then(changed=>{if(changed)render();});
})();
