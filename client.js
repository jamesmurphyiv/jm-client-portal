const $=s=>document.querySelector(s);const SLUGS={'kellyssa-vincent':'jde24sk4dwfs9r'};const t=new URLSearchParams(location.search).get('t')||SLUGS[(location.pathname.match(/^\/cid\/([^\/]+)/)||[])[1]];
let L=[],c=-1,pid='',out='',SEL={photos:{}},TK=t,sub=false;
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
fetch('/api/g/'+encodeURIComponent(t||'x')).then(r=>r.json()).then(d=>{
if(d.error){$('#ti').textContent='Link not valid';$('#no').textContent=d.error;$('#outtakes').style.display='none';return}
pid=d.id;SEL=d.sel||{photos:{}};sub=!!SEL.submittedAt;document.title=d.title+' · James Murphy';{const n=(d.client||d.title).split(' ');$('#ti').innerHTML=esc(n.slice(0,-1).join(' '))+(n.length>1?' <b>':'<b>')+esc(n[n.length-1])+'</b>'}$('#eb').textContent=d.title;
let note=d.note||'';const m=note.match(/outtakes:([a-z0-9]+)/);if(m){out=m[1];note=note.replace(m[0],'').trim()}$('#no').textContent=note;
const secs={},order=[];
d.photos.forEach(p=>{const i=p.name.indexOf('|');const s=i>0?p.name.slice(0,i):'Photos';if(!secs[s]){secs[s]=[];order.push(s)}p.sec=s;secs[s].push(p)});
const fi=order.indexOf('MY FAVS');if(fi>0){order.splice(fi,1);order.unshift('MY FAVS')}
let html='';
order.forEach(s=>{const arr=secs[s];const fav=s==='MY FAVS';const sid=fav?'favs':(html.includes('id="sets"')?'':'sets');
const cell=p=>{const idx=L.length;L.push(p);return `<div class="ph" data-i="${idx}"><span class="mk"></span><img loading="lazy" src="/api/img/${pid}/${p.id}/${fav?'f':'t'}" ${p.w?`width="${p.w}" height="${p.h}"`:''} alt=""></div>`};
if(fav){html+=`<section class="sec" id="favs"><div class="sec-h favs-h" style="border:0;margin-top:0"><h2>My Favs</h2><span>${arr.length} photos</span></div><div class="fav-grid">${arr.map((p,j)=>{const w=p.w>p.h&&j%5===0;return cell(p).replace('class="ph"',w?'class="ph wide"':'class="ph"')}).join('')}</div></section>`}
else{html+=`<section class="sec" ${sid?`id="${sid}"`:''}><div class="sec-h"><h2>${esc(s)}</h2><span>${arr.length} photos</span></div><div class="set-grid">${arr.map(cell).join('')}</div></section>`}});
$('#app').innerHTML=html;refreshAll();
});
document.addEventListener('click',e=>{const k=e.target.closest('.ph');if(k)show(+k.dataset.i)});
function show(i){if(i<0||i>=L.length)return;c=i;paint();$('#lb').classList.add('open');document.body.classList.add('modal-open');$('#im').src='/api/img/'+pid+'/'+L[i].id+'/f'}
function hide(){c=-1;$('#lb').classList.remove('open');document.body.classList.remove('modal-open')}
$('#x').onclick=hide;$('#p').onclick=()=>show(c-1);$('#n').onclick=()=>show(c+1);
document.addEventListener('keydown',e=>{if(c<0)return;if(e.key==='Escape')hide();if(e.key==='ArrowRight')show(c+1);if(e.key==='ArrowLeft')show(c-1)});
$('#ob').onclick=()=>{if(out)location.href='/client?t='+out;else $('#ot').textContent='Outtakes are being added. Check back soon.'};

const api=(p,b)=>fetch('/api/g/'+TK+'/'+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})}).then(r=>r.json());
function refreshAll(){document.querySelectorAll('.ph').forEach(e=>{const s=SEL.photos[L[+e.dataset.i].id]||{};e.classList.toggle('k',s.decision==='check');e.classList.toggle('t',s.decision==='x');e.classList.toggle('f',!!s.fav);if(!e.querySelector('.hf')){const h=document.createElement('span');h.className='hf';h.textContent='\u2665';e.appendChild(h)}e.querySelector('.mk').textContent=s.decision==='x'?'\u2715':'\u2713'});const v=Object.values(SEL.photos);$('#cnt').textContent=v.filter(x=>x.decision==='check').length+' kept \u00b7 '+v.filter(x=>x.decision==='x').length+' tossed'+(v.filter(x=>x.fav).length?' \u00b7 '+v.filter(x=>x.fav).length+' \u2665':'');if(sub){$('#sb').textContent='Submitted. Tap to reopen';}}
function paint(){const s=SEL.photos[L[c].id]||{};{const q=L[c],a=$('#dl');let n=String(q.name||q.id).split('|').pop();if(!/\.(jpe?g|png)$/i.test(n))n+='.jpg';a.href='/api/img/'+pid+'/'+q.id+'/o?n='+encodeURIComponent(n);a.setAttribute('download',n)}$('#bf').classList.toggle('fav',!!s.fav);$('#bf').innerHTML=s.fav?'\u2665':'\u2661';$('#bk').classList.toggle('sel',s.decision==='check');$('#bx').classList.toggle('sel',s.decision==='x');$('#ed').style.display=s.decision==='check'?'flex':'none';document.querySelectorAll('#ed button').forEach(b=>b.classList.toggle('sel',(s.edit||SEL.defaultEdit||'edited')===b.dataset.e));$('#cm').value=s.comment||'';refreshAll()}
function dec(d){if(c<0)return;if(sub){alert('Already submitted. Reopen to change picks.');return}const id=L[c].id,s=SEL.photos[id]=SEL.photos[id]||{};s.decision=s.decision===d?null:d;api('photo/'+id,{decision:s.decision});paint()}
$('#bf').onclick=()=>{if(c<0)return;if(sub){alert('Already submitted. Reopen to change picks.');return}const id=L[c].id,s=SEL.photos[id]=SEL.photos[id]||{};s.fav=!s.fav;api('photo/'+id,{fav:s.fav});paint()};$('#bk').onclick=()=>dec('check');$('#bx').onclick=()=>dec('x');
document.querySelectorAll('#ed button').forEach(b=>b.onclick=()=>{const id=L[c].id,s=SEL.photos[id]=SEL.photos[id]||{};s.edit=b.dataset.e;api('photo/'+id,{edit:s.edit});paint()});
let ct;$('#cm').oninput=e=>{const id=L[c].id,s=SEL.photos[id]=SEL.photos[id]||{};s.comment=e.target.value;clearTimeout(ct);ct=setTimeout(()=>api('photo/'+id,{comment:s.comment}),500)};
$('#cm').onkeydown=e=>e.stopPropagation();
document.addEventListener('keydown',e=>{if(c<0||e.target.id==='cm')return;if(e.key==='y'||e.key==='Y')dec('check');if(e.key==='x'||e.key==='X')dec('x')});
$('#sb').onclick=async()=>{if(sub){await api('reopen');sub=false;SEL.submittedAt=null;$('#sb').textContent='Submit picks';$('#st').textContent='Reopened.';return}const n=Object.values(SEL.photos).filter(x=>x.decision==='check').length;if(!n&&!confirm('You have not kept any photos yet. Submit anyway?'))return;await api('submit',{});sub=true;$('#sb').textContent='Submitted. Tap to reopen';$('#st').textContent='Thank you! Your picks were sent.'};

(()=>{const w=$('#cm-modal');const open=()=>{w.classList.add('open');w.setAttribute('aria-hidden','false');setTimeout(()=>w.querySelector('input').focus(),250)};const close=()=>{w.classList.remove('open');w.setAttribute('aria-hidden','true')};
document.addEventListener('click',e=>{if(e.target.closest('[data-open-contact]')){e.preventDefault();open();return}if(e.target.closest('[data-close-contact]')||e.target===w)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&w.classList.contains('open'))close()});
const f=$('#contactForm'),st=$('#contactStatus'),b=w.querySelector('.modal-send');
f.addEventListener('submit',async e=>{e.preventDefault();if(!f.reportValidity())return;const d=Object.fromEntries(new FormData(f).entries());b.disabled=true;st.className='modal-status';st.textContent='Sending...';
try{const r=await fetch('https://formsubmit.co/ajax/jmurphy@appertfilms.com',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({name:d.name,email:d.email,subject:'Client page message: '+(document.title||''),message:d.message,_subject:'New message from '+d.name+' (client page)',_replyto:d.email,_captcha:'false',_template:'table'})});const o=await r.json().catch(()=>({}));
if(r.ok&&String(o.success)!=='false'){st.textContent="Sent. I'll get back to you soon.";st.classList.add('ok');f.reset()}else throw 0}catch(x){st.textContent='Could not send. Please try again in a moment.';st.classList.add('err')}finally{b.disabled=false}})})();
