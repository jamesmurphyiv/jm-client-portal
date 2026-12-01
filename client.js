const $=s=>document.querySelector(s);const t=new URLSearchParams(location.search).get('t');
let L=[],c=-1,pid='',out='';
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
fetch('/api/g/'+encodeURIComponent(t||'x')).then(r=>r.json()).then(d=>{
if(d.error){$('#ti').textContent='Link not valid';$('#no').textContent=d.error;$('#outtakes').style.display='none';return}
pid=d.id;document.title=d.title+' · James Murphy';{const n=(d.client||d.title).split(' ');$('#ti').innerHTML=esc(n.slice(0,-1).join(' '))+(n.length>1?' <b>':'<b>')+esc(n[n.length-1])+'</b>'}$('#eb').textContent=d.title;
let note=d.note||'';const m=note.match(/outtakes:([a-z0-9]+)/);if(m){out=m[1];note=note.replace(m[0],'').trim()}$('#no').textContent=note;
const secs={},order=[];
d.photos.forEach(p=>{const i=p.name.indexOf('|');const s=i>0?p.name.slice(0,i):'Photos';if(!secs[s]){secs[s]=[];order.push(s)}p.sec=s;secs[s].push(p)});
const fi=order.indexOf('MY FAVS');if(fi>0){order.splice(fi,1);order.unshift('MY FAVS')}
let html='';
order.forEach(s=>{const arr=secs[s];const fav=s==='MY FAVS';const sid=fav?'favs':(html.includes('id="sets"')?'':'sets');
const cell=p=>{const idx=L.length;L.push(p);return `<div class="ph" data-i="${idx}"><img loading="lazy" src="/api/img/${pid}/${p.id}/${fav?'f':'t'}" ${p.w?`width="${p.w}" height="${p.h}"`:''} alt=""></div>`};
if(fav){html+=`<section class="sec" id="favs"><div class="sec-h favs-h" style="border:0;margin-top:0"><h2>My Favs</h2><span>${arr.length} photos</span></div><div class="fav-grid">${arr.map((p,j)=>{const w=p.w>p.h&&j%5===0;return cell(p).replace('class="ph"',w?'class="ph wide"':'class="ph"')}).join('')}</div></section>`}
else{html+=`<section class="sec" ${sid?`id="${sid}"`:''}><div class="sec-h"><h2>${esc(s)}</h2><span>${arr.length} photos</span></div><div class="set-grid">${arr.map(cell).join('')}</div></section>`}});
$('#app').innerHTML=html;
});
document.addEventListener('click',e=>{const k=e.target.closest('.ph');if(k)show(+k.dataset.i)});
function show(i){if(i<0||i>=L.length)return;c=i;$('#lb').classList.add('open');document.body.classList.add('modal-open');$('#im').src='/api/img/'+pid+'/'+L[i].id+'/f'}
function hide(){c=-1;$('#lb').classList.remove('open');document.body.classList.remove('modal-open')}
$('#x').onclick=hide;$('#p').onclick=()=>show(c-1);$('#n').onclick=()=>show(c+1);
document.addEventListener('keydown',e=>{if(c<0)return;if(e.key==='Escape')hide();if(e.key==='ArrowRight')show(c+1);if(e.key==='ArrowLeft')show(c-1)});
$('#ob').onclick=()=>{if(out)location.href='/client?t='+out;else $('#ot').textContent='Outtakes are being added. Check back soon.'};
