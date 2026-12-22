const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Node{
 constructor(){this.classes=new Set();this.classList={add:v=>this.classes.add(v),remove:v=>this.classes.delete(v),contains:v=>this.classes.has(v),toggle:(v,on)=>on?this.classes.add(v):this.classes.delete(v)};this.attrs={};this.listeners={};this.hidden=true;this.inert=false;this.draft='';this.scrollTop=0;}
 setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}addEventListener(k,fn){this.listeners[k]=fn;}
}
(async()=>{
 const window={},context={window};vm.createContext(context);vm.runInContext(fs.readFileSync('assets/office-navigation.js','utf8'),context);
 const roots={},buttons={},mounts={},refreshes={},routes=[],remembered=[],exits=[];let back,allowed=false;
 const views={};for(const name of ['customers','shop','sales']){roots[name]=new Node();buttons[name]=new Node();mounts[name]=0;refreshes[name]=0;views[name]={node:()=>roots[name],mount:()=>{mounts[name]++;return roots[name];},refresh:()=>refreshes[name]++};}
 const nav=window.BrochOfficeNavigation.create({views,buttons,decorate(){},remember:n=>remembered.push(n),route:(...v)=>routes.push(v),onHistory:fn=>back=fn,canLeave:async()=>allowed,orders:trash=>exits.push(trash)});
 await nav.show('customers',{replace:true});assert.equal(nav.current(),'customers');assert.equal(roots.customers.attrs.role,'region');assert.equal(buttons.customers.attrs['aria-current'],'page');assert.deepEqual(mounts,{customers:1,shop:0,sales:0});
 roots.customers.draft='Fictional unsaved contact';roots.customers.scrollTop=240;
 await nav.show('shop');roots.shop.draft='Fictional stock entry';roots.shop.scrollTop=180;await nav.show('sales');roots.sales.draft='45.00';roots.sales.selectedView='payments';
 for(const section of ['customers','shop','sales','shop','customers','sales'])await nav.show(section);
 assert.deepEqual(mounts,{customers:1,shop:1,sales:1},'Tabs must reuse their mounted view');assert.equal(roots.customers.draft,'Fictional unsaved contact');assert.equal(roots.customers.scrollTop,240);assert.equal(roots.shop.draft,'Fictional stock entry');assert.equal(roots.shop.scrollTop,180);assert.equal(roots.sales.draft,'45.00');assert.equal(roots.sales.selectedView,'payments');
 assert.equal(Object.values(roots).filter(n=>!n.hidden).length,1);assert(roots.customers.inert&&roots.shop.inert);assert.equal(buttons.customers.attrs['aria-current'],undefined);assert.equal(buttons.sales.attrs['aria-current'],'page');
 nav.prepare('customers',true);roots.customers.hidden=false;assert(!roots.customers.classList.contains('office-root'));assert(!roots.customers.inert);assert.equal(roots.customers.attrs.role,'dialog');assert.equal(roots.customers.attrs['aria-modal'],'true');nav.restore('customers');assert(roots.customers.hidden&&roots.customers.inert);assert(!roots.sales.hidden,'Closing a picker must retain Sales');
 roots.sales.hidden=true;nav.restore('sales');assert(!roots.sales.hidden);assert.equal(roots.sales.attrs.role,'region');assert.equal(roots.sales.attrs['aria-modal'],undefined);
 assert.equal(await nav.leave(false),false);assert.equal(exits.length,0);allowed=true;assert.equal(await nav.leave(true),true);assert.deepEqual(exits,[true]);
 const before=routes.length;await back('shop');await new Promise(r=>setImmediate(r));assert.equal(nav.current(),'shop');assert.equal(routes.length,before,'Browser Back must not append another entry');
 for(const name of ['invalid','constructor','__proto__'])assert.equal(await nav.show(name),false);assert.equal(nav.current(),'shop');assert(remembered.includes('customers')&&remembered.includes('shop')&&remembered.includes('sales'));
 const html=fs.readFileSync('office.html','utf8'),bar=html.slice(html.indexOf('<nav class="bnav"'),html.indexOf('</nav>',html.indexOf('<nav class="bnav"')));assert.deepEqual([...bar.matchAll(/id="(nav\w+)"/g)].map(m=>m[1]).filter(x=>!x.endsWith('Badge')),['navBoard','navCustomers','navShop','navSales']);
 assert(html.includes("officeNavigation.show(hashSection()||(Object.prototype.hasOwnProperty.call(views,remembered)?remembered:'customers')"));assert(html.includes("[['dueCalendarOpen','Calendar'],['sizesOpen','Sizes'],['colorCodesOpen','Color codes'],['heatSettingsOpen','Heat-press settings']]"));
 const draft={dataset:{dirty:'true',editing:'true'}},guard={cxOverlay:{hidden:true},cxDetail:draft,officeNavigation:{prepare(){throw Error('Cancelled picker must not replace the draft');}},cxCanLeave:async()=>false};
 vm.createContext(guard);vm.runInContext(html.slice(html.indexOf('  async function cxOpen(id,pick){'),html.indexOf('  async function cxClose(){')),guard);
 assert.equal(await guard.cxOpen('',()=>{}),false,'A picker must review an unsaved contact even while its tab is hidden');assert.equal(draft.dataset.dirty,'true');assert.equal(draft.dataset.editing,'true');
 console.log('PASS: four direct sections, lazy mounting, retained searches/drafts/scroll/payment view, modal customer picker, guarded Orders exit, Trash exit, remembered section, browser Back and invalid routes; no live records.');
})().catch(e=>{console.error(e);process.exitCode=1;});
