const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
class Node {
 constructor(tag='div',text=''){this.tagName=tag;this.textContent=text;this.children=[];this.dataset={};this.events={};this.attrs={};this.value='';this.parent=null;this.open=false;this.hidden=false;this.classList={add(){},remove(){}};this.scrollHeight=0;this.clientHeight=0;this.scrollTop=0;}
 get isConnected(){return !!this.root||!!this.parent?.isConnected;}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}}
 contains(n){return this===n||this.children.some(c=>c.contains(n));}
 addEventListener(name,fn){this.events[name]=fn;}
 setAttribute(k,v){this.attrs[k]=v;}
 querySelector(sel){return this.find(n=>sel.startsWith('.')?n.className?.split(' ').includes(sel.slice(1)):n.tagName===sel);}
 find(fn){if(fn(this))return this;for(const c of this.children){const f=c.find(fn);if(f)return f;}return null;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 click(){return this.events.click?.({target:this});}
}
const ids=new Map();for(const id of ['messagesDialog','messagesContent','guestUnread','openMessages','closeMessages']){const n=new Node();n.root=true;ids.set(id,n);}
const storage=new Map(),calls=[];let conversations=[],messages=[];const id='thread-1';
const ctx={console,URL,crypto:webcrypto,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setInterval(){},document:{getElementById:k=>ids.get(k),createElement:k=>new Node(k),createTextNode:t=>new Node('#text',t),body:new Node(),addEventListener(){},visibilityState:'visible'},addEventListener(){},ShowcaseCloud:{async chat(action,token,args){assert.match(token,/^[a-f0-9]{64}$/);calls.push({action,args});if(action==='list')return conversations;if(action==='start'){conversations=[{id,item_id:args.p_item,watch_title:'Seiko',visitor_name:args.p_name,unread:0,preview:args.p_body}];messages=[{id:1,sender:'visitor',body:args.p_body,created_at:'2026-12-31T12:00:00Z'}];}if(action==='send')messages.push({id:messages.length+1,sender:'visitor',body:args.p_body,created_at:'2026-12-31T12:01:00Z'});return {...conversations[0],messages:[...messages]};}}};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['chat-ui.js','messages.js'])vm.runInContext(fs.readFileSync(__dirname+'/../'+f,'utf8'),ctx);
(async()=>{
 await ctx.ShowcaseMessages.open({id:'watch-1',listing_title:'Seiko'});
 const content=ids.get('messagesContent');let form=content.querySelector('form');assert(form);form.querySelector('input').value='Camille';form.querySelector('textarea').value='<img src=x onerror=alert(1)> Bonjour';await form.events.submit({preventDefault(){}});
 assert.equal(calls.find(c=>c.action==='start').args.p_item,'watch-1');assert.equal(storage.size,1);
 assert(content.find(n=>n.textContent.includes('<img src=x')));assert(!content.querySelector('img'));
 form=content.querySelector('form');form.querySelector('textarea').value='Merci';await form.events.submit({preventDefault(){}});assert.equal(calls.filter(c=>c.action==='send').length,1);
 ids.get('closeMessages').click();await ctx.ShowcaseMessages.open({id:'watch-1',listing_title:'Seiko'});assert(calls.some(c=>c.action==='read'));
 // A response containing a Vinted listing creates one safe, clickable HTTPS link.
 const body=new Node();const transcript=new Node();ctx.ShowcaseChatUI.transcript(transcript,{visitor_name:'Camille',messages:[{id:10,sender:'bruno',body:'Voici https://www.vinted.fr/items/12345-test. <script>alert(1)</script>',created_at:new Date().toISOString()}]},'visitor');
 const link=transcript.querySelector('a');assert.equal(link.href,'https://www.vinted.fr/items/12345-test');assert.equal(link.rel,'noopener noreferrer');assert(!transcript.querySelector('script'));
 const index=fs.readFileSync(__dirname+'/../index.html','utf8');const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');assert(index.includes('messages.js?v=1'));assert(sw.includes('messages.js?v=1'));console.log('OK : conversation sans compte, référence montre, envoi, reprise locale, texte sûr, lien Vinted.');
})().catch(err=>{console.error(err);process.exitCode=1;});
