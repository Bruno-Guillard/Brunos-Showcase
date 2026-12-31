(() => {
  'use strict';
  const UI=window.ShowcaseChatUI;
  const {el,button}=UI;
  const dialog=document.getElementById('messagesDialog');
  const content=document.getElementById('messagesContent');
  const badge=document.getElementById('guestUnread');
  const STORAGE='brunos-showcase-guest-messaging-v1';
  let view=null, generation=0, listRows=[], reading=false;
  function token(create=false) {
    try {
      let value=localStorage.getItem(STORAGE);
      if(!/^[a-f0-9]{64}$/.test(value||'')) {
        if(!create)return null;
        value=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(STORAGE,value);
        if(localStorage.getItem(STORAGE)!==value)throw new Error();
      }
      return value;
    } catch(_) {if(!create)return null;throw new Error('Autorisez le stockage de ce site pour conserver votre conversation.');}
  }
  const rpc=(action,args={})=>ShowcaseCloud.chat(action,token(true),args);
  function setView(kind,id=null) {
    const state={kind,id,gen:++generation};view=state;content.replaceChildren();return state;
  }
  const still=s=>dialog.open&&view===s;
  function header(title,back=false){
    const h=el('div','chat-heading');if(back)h.append(button('← Messages','chat-secondary',()=>showList()));h.append(el('h2','chat-title',title));content.append(h);
  }
  function help(){return el('p','chat-help','Conversation privée, sans compte. Revenez depuis ce même navigateur pour lire les réponses. Les achats se finalisent sur Vinted.');}
  function error(s,err,retry){if(!still(s))return;content.querySelector('.chat-loading')?.remove();const box=el('div','chat-error-box');box.append(el('p','chat-error',err.message||'Messagerie indisponible.'),button('Réessayer','chat-secondary',retry));content.append(box);}
  async function fetchList(){const key=token(false);if(!key){listRows=[];UI.updateBadge(badge,0);return [];}
    const rows=await ShowcaseCloud.chat('list',key);listRows=Array.isArray(rows)?rows:[];
    UI.updateBadge(badge,listRows.reduce((n,r)=>n+(Number(r.unread)||0),0));return listRows;
  }
  async function showList(){const s=setView('list');header('Mes messages');content.append(help());
    const list=el('div','chat-list');list.append(el('p','chat-loading','Chargement…'));content.append(list);
    content.append(button('Nouvelle question','chat-primary',()=>showNew(null)));
    s.list=list;
    try{const rows=await fetchList();if(still(s))paintList(s,rows);}catch(err){if(still(s)){list.replaceChildren(el('p','chat-error',err.message),button('Réessayer','chat-secondary',showList));}}
  }
  function paintList(s,rows){const sig=JSON.stringify(rows);if(s.list.dataset.signature===sig)return;s.list.dataset.signature=sig;UI.list(s.list,rows,{open:row=>showThread(row.id),empty:'Vous n’avez pas encore de conversation.'});}
  function showNew(item){const s=setView('new',item?.id||null);header('Contacter Bruno',true);content.append(el('strong','chat-subject',item?.listing_title||'Question générale'),help());
    content.append(UI.composer(async draft=>{
      const data=await rpc('start',{p_item:item?.id||null,p_name:draft.name,p_body:draft.body,p_request:draft.id});
      if(still(s))showThread(data.id,data);
    },{newConversation:true}));
  }
  function paintThread(s,data){if(!still(s))return;
    if(!s.transcript){content.replaceChildren();header('Conversation avec Bruno',true);content.append(el('strong','chat-subject',data.watch_title),el('p','chat-help','Les achats se finalisent sur Vinted. Vous pouvez revenir ici depuis ce même navigateur.'));
      const transcript=el('div','chat-transcript');transcript.setAttribute('role','log');transcript.setAttribute('aria-live','polite');s.transcript=transcript;content.append(transcript);
      content.append(UI.composer(async draft=>{const fresh=await rpc('send',{p_conversation:s.id,p_body:draft.body,p_request:draft.id});if(still(s))paintThread(s,fresh);}));
      s.status=el('p','chat-error');s.status.setAttribute('role','status');content.append(s.status);
    }
    UI.transcript(s.transcript,data,'visitor');s.status.textContent='';
  }
  async function showThread(id,initial=null){const s=setView('thread',id);header('Conversation avec Bruno',true);content.append(el('p','chat-loading','Chargement…'));
    if(initial)paintThread(s,initial);
    try{const data=initial||await rpc('read',{p_conversation:id});if(still(s))paintThread(s,data);fetchList().catch(()=>{});}catch(err){error(s,err,()=>showThread(id));}
  }
  async function open(item=null){if(!dialog.open){dialog.showModal();document.body.classList.add('modalOpen');}
    if(!item){await showList();return;}
    const s=setView('opening',item.id);header('Contacter Bruno',true);content.append(el('p','chat-loading','Chargement…'));
    try{const rows=await fetchList();if(!still(s))return;const found=rows.find(r=>r.item_id===item.id);if(found)await showThread(found.id);else showNew(item);}catch(err){error(s,err,()=>open(item));}
  }
  function close(){generation++;view=null;if(dialog.open)dialog.close();content.replaceChildren();document.body.classList.remove('modalOpen');}
  document.getElementById('closeMessages').addEventListener('click',close);
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});dialog.addEventListener('close',()=>{view=null;content.replaceChildren();document.body.classList.remove('modalOpen');});
  document.getElementById('openMessages').addEventListener('click',()=>open());
  async function poll(){if(reading||document.visibilityState==='hidden')return;reading=true;const s=view;
    try{
      if(s?.kind==='thread'&&still(s)&&s.transcript){const data=await rpc('read',{p_conversation:s.id});if(still(s))paintThread(s,data);}
      const rows=await fetchList();if(s?.kind==='list'&&still(s)&&s.list)paintList(s,rows);
    }catch(err){if(s?.kind==='thread'&&still(s)&&s.status)s.status.textContent='Actualisation indisponible. Réessayez dans quelques instants.';}
    finally{reading=false;}
  }
  setInterval(poll,12000);document.addEventListener('visibilitychange',poll);window.addEventListener('focus',poll);poll();
  window.ShowcaseMessages={open};
})();
