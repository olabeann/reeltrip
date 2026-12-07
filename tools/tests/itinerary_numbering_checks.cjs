const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const lang of ['ko','en']){
 const source=fs.readFileSync(`src/assets/app${lang==='en'?'.en':''}.js`,'utf8');
 const start=source.indexOf('function journeyPlan(plan)'),end=source.indexOf('\nfunction guidePage',start);
 const ctx={esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')};vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 for(const headings of [['1일차 · 2026-12-14','2일차 · 2026-12-15'],['Day 1 · 2026-12-14','Day 2 · 2026-12-15']]){
  const html=ctx.journeyPlan(`${headings[0]}\n서울숲\n성수동 카페\n\n${headings[1]}\n1. 공원\n2) <script>`);
  for(const heading of headings)assert(html.includes(`<h3>${heading}</h3>`));
  assert.equal((html.match(/<b>1<\/b>/g)||[]).length,2);assert.equal((html.match(/<b>2<\/b>/g)||[]).length,2);assert(!html.includes('<b>3</b>'));assert(!html.includes('<script>'));assert(html.includes('&lt;script&gt;'));
 }
 const plain=ctx.journeyPlan('1. Museum\n2) Cafe');assert(!plain.includes('<h3>'));assert(plain.includes('<b>1</b><span>Museum</span>'));assert(plain.includes('<b>2</b><span>Cafe</span>'));
 assert.equal(ctx.journeyPlan(' \n '),'');
}
console.log('PASS: KO/EN day headings excluded from numbering, daily restart, plain plans, blank lines and HTML escaping.');
