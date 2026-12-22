const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let document;
class Node{
 constructor(classes=''){this.classes=new Set(classes.split(' ').filter(Boolean));this.children=[];this.attrs={};this.listeners={};this.hidden=false;this.classList={add:v=>this.classes.add(v),remove:v=>this.classes.delete(v),contains:v=>this.classes.has(v)};}
 append(...nodes){for(const n of nodes){if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(c=>c!==n);n.parentNode=this;this.children.push(n);}}
 prepend(n){this.append(n);this.children.unshift(this.children.pop());}after(n){const p=this.parentNode;if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(c=>c!==n);n.parentNode=p;p.children.splice(p.children.indexOf(this)+1,0,n);}
 get firstElementChild(){return this.children[0];}setAttribute(k,v){this.attrs[k]=v;}querySelector(q){for(const n of this.children){if(n.classes.has(q.slice(1)))return n;const found=n.querySelector(q);if(found)return found;}return null;}
 contains(n){return n===this||this.children.some(c=>c.contains(n));}focus(){document.activeElement=this;}
 addEventListener(type,fn,capture=false){(this.listeners[type]||=[]).push({fn,capture});}
 emit(type,props={}){let stop=false;const e={button:0,isPrimary:true,detail:1,pointerId:1,clientX:0,clientY:0,preventDefault(){},stopImmediatePropagation(){stop=true;},...props};const all=this.listeners[type]||[];for(const x of all.filter(x=>x.capture)){x.fn(e);if(stop)return;}if(type==='click'&&this.onclick)this.onclick(e);for(const x of all.filter(x=>!x.capture)){x.fn(e);if(stop)return;}}
 click(){this.emit('click',{detail:0});}
}
const events={},docEvents={},timers=new Map();let next=0,holds=0,taps=0;
document={hidden:false,activeElement:null,addEventListener:(k,fn)=>{docEvents[k]=fn;},getElementById:()=>tab};
const window={addEventListener:(k,fn)=>events[k]=fn};const ctx={window,document,MutationObserver:class{observe(){}disconnect(){}},setTimeout:(fn,ms)=>{assert.equal(ms,650);timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id)};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('assets/office-controls.js','utf8'),ctx);const api=window.BrochOfficeControls;
const tab=new Node();tab.addEventListener('click',()=>taps++);api.hold(tab,()=>holds++,'Shop. Press and hold for Admin');api.hold(tab,()=>holds++,'Duplicate');
function fire(){const f=[...timers.values()];timers.clear();f.forEach(fn=>fn());}
tab.emit('pointerdown');tab.emit('pointerup');fire();tab.emit('click');assert.equal(taps,1);assert.equal(holds,0);
tab.emit('pointerdown');fire();tab.emit('pointerup');tab.emit('click');assert.equal(holds,1);assert.equal(taps,1,'A hold release must not trigger section navigation');
tab.emit('pointerdown');tab.emit('pointermove',{clientX:11});fire();tab.emit('click');assert.equal(holds,1);assert.equal(taps,1);
tab.emit('keydown',{key:'Enter'});tab.emit('keyup',{key:'Enter'});assert.equal(taps,2);tab.emit('keydown',{key:' '});fire();tab.emit('keyup',{key:' '});assert.equal(holds,2);assert.equal(taps,2);
tab.emit('keydown',{key:'F10',shiftKey:true});assert.equal(holds,3);
for(const shop of [false,true]){
 const root=new Node(),head=new Node(shop?'ix-header':'cx-head'),title=new Node(),actions=new Node(shop?'ix-header-actions':'cx-head-actions'),search=new Node(),add=new Node(),assistant=new Node(),panel=new Node();
 panel.hidden=true;let searches=0,adds=0;search.onclick=()=>{panel.hidden=!panel.hidden;searches++;};add.onclick=()=>adds++;head.append(title,actions);root.append(head,panel);actions.append(search,add);
 api.bar(root,{shop,search,add,assistant,panel,searchIcon:'search-svg',plusIcon:'plus-svg'});
 assert.deepEqual(actions.children,[search,add,assistant]);assert(title.classes.has('office-heading'));assert(panel.classes.has('office-search'));assert.equal(root.children[1],panel);
 search.click();assert.equal(searches,1);assert.equal(panel.hidden,false);assert.equal(search.attrs['aria-expanded'],'true');assert.equal(search.attrs['aria-controls'],panel.id);add.click();assert.equal(adds,1);
}
const root=new Node(),box=new Node('cx-customer-workspace cx-hold-ready'),brand=new Node(),menu=new Node('cx-hold-options'),list=new Node('cx-more-menu'),contact=new Node(),existing=new Node();existing.onclick=()=>{};list.append(existing);menu.append(list);brand.append(menu,contact);box.append(brand);root.append(box);api.customerOptions(root,contact);assert.equal(menu.parentNode,box);assert.equal(list.children[0],contact);assert.equal(list.children[1],existing);assert.equal(contact.textContent,'Contact customer');
console.log('PASS: shared search/+ bars retain original actions and search state; tab holds preserve normal taps, cancel movement, support keyboard and suppress release clicks; customer options/contact actions retained.');
