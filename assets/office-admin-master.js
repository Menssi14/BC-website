// Optional Office Admin module. No business records, external calls, or AI credits.
// Keep its paths synchronized with assets/brand/manifest.json and docs/AI-GUIDE.md.
const manifestURL='/assets/brand/manifest.json';
const allowedRootFiles=new Set(['AGENTS.md','AUTOMATION.md','README.md','broch-email-logo.png','broch-og.jpg','favicon.png']);
export function validAssetPath(path){
  return typeof path==='string'&&!path.includes('..')&&
    (allowedRootFiles.has(path)||/^assets\/(?:brand|qr)\/[\w-]+(?:\/[\w-]+)*\.[a-z0-9]+$/i.test(path)||/^docs\/[A-Z][A-Z0-9-]*\.md$/.test(path));
}
function element(tag,className,text){
  const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=text;return e;
}
function button(text,className,fn){
  const b=element('button',className,text);b.type='button';b.addEventListener('click',fn);return b;
}
function download(path){
  if(!validAssetPath(path))return;
  const a=element('a');a.href='/'+path;a.download=path.split('/').pop();a.hidden=true;
  document.body.append(a);a.click();a.remove();
}
function fileButton(file){
  if(!file||!validAssetPath(file.path)||typeof file.name!=='string')return null;
  const b=button('', 'bc-master-file',()=>download(file.path));
  const text=element('span','bc-master-file-name',file.name);
  const ext=element('span','bc-master-extension',file.path.split('.').pop().toUpperCase()+' ↓');
  b.append(text,ext);b.title=file.purpose||file.path;b.setAttribute('aria-label','Download '+file.name+' ('+ext.textContent.replace(' ↓','')+')');return b;
}
function groupSection(group){
  const section=element('section','bc-master-group'),items=element('div','bc-master-files');
  items.hidden=true;
  const toggle=button('', 'bc-master-group-toggle',()=>{
    items.hidden=!items.hidden;toggle.setAttribute('aria-expanded',String(!items.hidden));indicator.textContent=items.hidden?'›':'⌄';
  });
  toggle.setAttribute('aria-expanded','false');
  toggle.append(element('span','',group.name));
  const indicator=element('span','bc-master-indicator','›');indicator.setAttribute('aria-hidden','true');toggle.append(indicator);
  for(const f of group.files||[]){const b=fileButton(f);if(b)items.append(b);}
  section.append(toggle,items);return section;
}
async function renderFolder(panel,overlay){
  const list=element('div','bc-master-groups'),status=element('p','bc-master-status','Loading files…');status.setAttribute('role','status');panel.append(status,list);
  async function load(){
    status.hidden=false;status.textContent='Loading files…';list.replaceChildren();
    try{
      const res=await fetch(manifestURL,{cache:'no-cache'});if(!res.ok)throw Error('Could not read folder');
      const data=await res.json();if(data.schemaVersion!==1||!Array.isArray(data.groups))throw Error('Invalid folder');
      if(!panel.isConnected||overlay.hidden)return;
      for(const group of data.groups){if(!group||typeof group.name!=='string'||!Array.isArray(group.files))continue;list.append(groupSection(group));}
      status.hidden=true;
    }catch{
      if(!panel.isConnected||overlay.hidden)return;
      status.replaceChildren(element('span','','Could not load files. '),button('Retry','cx-button cx-quiet',load));
    }
  }
  await load();
}
function openFolder(overlay,body,trigger){
  // Move existing menu nodes rather than rebuilding Admin or modifying its state.
  // The app's existing Done / Escape behavior remains authoritative.
  const old=Array.from(body.childNodes),panel=element('div','bc-master-panel');
  const top=element('div','bc-master-top'),back=button('‹ Admin','cx-button cx-quiet',()=>{
    body.replaceChildren(...old);trigger.focus();
  });
  top.append(back,element('h2','','Master folder'));panel.append(top);
  panel.append(button('Asset index · JSON ↓','bc-master-index',()=>download('assets/brand/manifest.json')));
  body.replaceChildren(panel);back.focus();renderFolder(panel,overlay);
}
function attach(overlay){
  const body=overlay.querySelector('.em-content');if(!body)return;
  const add=()=>{
    // Only add to the actual Admin menu, never to Storage, Employees, or
    // another dialog. emAdmin() replaces its children each time it opens.
    if(body.querySelector('.bc-master-entry')||!Array.from(body.children).some(x=>x.classList.contains('em-admin-row')&&x.textContent.trim()==='Health Check'))return;
    const trigger=button('Master folder','cx-person em-admin-row bc-master-entry',()=>openFolder(overlay,body,trigger));
    body.append(trigger);
  };
  new MutationObserver(add).observe(body,{childList:true});add();
}
export function installMasterFolder(){
  if(!document.body||document.documentElement.dataset.bcMasterInstalled)return;
  document.documentElement.dataset.bcMasterInstalled='true';
  const style=element('link');style.rel='stylesheet';style.href='/assets/office-admin-master.css';document.head.append(style);
  const attached=new WeakSet();
  const scan=()=>{
    for(const overlay of document.body.querySelectorAll('[role="dialog"][aria-label="Admin"]')){
      if(attached.has(overlay)||!overlay.querySelector('.em-content'))continue;
      attached.add(overlay);attach(overlay);
    }
  };
  // The existing Admin overlay is a direct child of body. Observe only those
  // insertions, not the entire busy Orders/Office subtree.
  new MutationObserver(scan).observe(document.body,{childList:true});scan();
}
if(typeof document!=='undefined'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installMasterFolder,{once:true});
  else installMasterFolder();
}
