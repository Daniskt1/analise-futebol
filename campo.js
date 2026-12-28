// Escalação provável e confrontos diretos. Usa window.JOGADORES (jogadores.js).
{
// linha de jogo no formato: 0 id,1 lado,2 posição,3 minutos,4..12 estatísticas,13 sigla da posição ('' = reserva),14 desarmes
const RANK={CD:0,LB:0,RB:0,D:0,LWB:0,RWB:0,DM:1,SW:1,CM:2,LM:2,RM:2,M:2,AM:3,CF:4,LF:5,RF:5,F:5};
const lado=a=>/^L/.test(a)?-2:/^R/.test(a)?2:a.endsWith('-L')?-1:a.endsWith('-R')?1:0;
const X={1:[.5],2:[.33,.67],4:[.11,.37,.63,.89],5:[.08,.29,.5,.71,.92]};
// Formação "4-2-3-1" vira 11 vagas com x (0 = esquerda do time) e d (0 = próprio gol, 1 = ataque)
function vagas(f){const L=f.split('-').map(Number),n=L.length;return [{x:.5,d:0,g:1}].concat(L.flatMap((q,i)=>{const d=i==0?.25:i==n-1?.95:.25+.7*i/(n-1),xs=q==3?(i==0?[.24,.5,.76]:i>=n-2&&(i==n-1||n>3)?[.14,.5,.86]:[.26,.5,.74]):X[q]||Array.from({length:q},(_,k)=>(k+.5)/q);return xs.map(x=>({x,d}))}))}
const okF=f=>/^\d(-\d){1,4}$/.test(f)&&f.split('-').reduce((a,b)=>a+ +b,0)==10;
// Descobre a vaga de cada titular de um jogo pela sigla da posição
function encaixe(f,tit){const g=tit.find(t=>t.a=='G'),o=tit.filter(t=>t!=g).sort((a,b)=>(RANK[a.a.split('-')[0]]??2)-(RANK[b.a.split('-')[0]]??2)),v=vagas(f),r={};if(g)r[g.id]=v[0];let i=0,k=1;for(const q of f.split('-').map(Number)){o.slice(i,i+q).sort((a,b)=>lado(a.a)-lado(b.a)).forEach((t,j)=>r[t.id]=v[k+j]);i+=q;k+=q}return r}
// Jogos de um time, do mais novo ao mais antigo, com os titulares e suas vagas
function historico(J,t){const G={};for(const [id,p] of Object.entries(J.jog))for(const l of p.j){const j=J.jogos[l[0]];if(j[1+l[1]]!=t)continue;const o=G[l[0]]??={d:j[0],f:j[3+l[1]],tit:[],min:{}};o.min[id]=l[3];if(l[13])o.tit.push({id,a:l[13]})}
 return Object.values(G).filter(g=>okF(g.f)&&g.tit.length==11).sort((a,b)=>b.d.localeCompare(a.d)).map(g=>({...g,v:encaixe(g.f,g.tit)}))}
// dec: peso dos jogos recentes; len: memória da temporada; s: rigor com a posição
const P={dec:.5,len:.05,sub:.12,s:.13};
function prever(H,fora={},forma,fixo={},par=P){
 const F={};H.slice(0,6).forEach((g,i)=>F[g.f]=(F[g.f]||0)+.8**i);
 const fs=Object.entries(F).sort((a,b)=>b[1]-a[1]).map(x=>x[0]),f=forma&&okF(forma)?forma:fs[0],V=vagas(f),S={},af={};
 // afinidade: quanto cada vaga parece com as que o jogador já ocupou como titular
 const sim=(v,q)=>!!v.g!=!!q.g?0:Math.exp(-(((v.x-q.x)**2+.7*(v.d-q.d)**2)/par.s**2));
 for(const g of H)for(const id in g.v){const o=af[id]??=V.map(()=>0);V.forEach((q,k)=>o[k]=Math.max(o[k],sim(g.v[id],q)))}
 H.forEach((g,i)=>{const w=par.dec**i+par.len*.9**i;for(const id in g.min){const v=g.v[id],o=S[id]??=V.map((q,k)=>.01*(af[id]?.[k]||0)+(q.g?0:1e-4));V.forEach((q,k)=>o[k]+=v?w*sim(v,q):w*par.sub*g.min[id]/45*(af[id]?.[k]??(q.g?0:.1)))}});
 for(const id in S){const c=fora[id]?fora[id][0]/100:1;S[id]=S[id].map(x=>x*(c==0?0:c<.6?c*.6:c))}
 const pre=new Set(Object.values(fixo)),at=V.map((_,k)=>fixo[k]||null),ids=Object.keys(S).filter(i=>!pre.has(i)&&S[i].some(x=>x>0)),val=(i,k)=>i?S[i]?.[k]||0:0,us=new Set(pre);
 const L=ids.flatMap(i=>V.map((_,k)=>[S[i][k],i,k])).sort((a,b)=>b[0]-a[0]);for(const [z,i,k] of L)if(z>0&&!at[k]&&!us.has(i)){at[k]=i;us.add(i)}
 for(let m=1,n=0;m&&n<60;n++){m=0;for(let k=0;k<11;k++){if(fixo[k])continue;for(const i of ids)if(!us.has(i)&&val(i,k)>val(at[k],k)+1e-9){us.delete(at[k]);us.add(i);at[k]=i;m=1}for(let q=k+1;q<11;q++)if(!fixo[q]){if(val(at[k],q)+val(at[q],k)>val(at[k],k)+val(at[q],q)+1e-9){[at[k],at[q]]=[at[q],at[k]];m=1}
   for(const i of ids)if(!us.has(i)){const now=val(at[k],k)+val(at[q],q);if(val(at[q],k)+val(i,q)>now+1e-9){us.delete(at[k]);us.add(i);at[k]=at[q];at[q]=i;m=1}else if(val(i,k)+val(at[k],q)>now+1e-9){us.delete(at[q]);us.add(i);at[q]=at[k];at[k]=i;m=1}}}}}
 return {f,fs,vagas:V,ids:at,banco:Object.keys(S).filter(i=>!at.includes(i)),S}}
// Chance relativa de dois jogadores se encontrarem: mesma faixa (lado espelhado) e alturas que se completam
const duelo=(a,b)=>Math.exp(-(((a.x-(1-b.x))/.24)**2))*Math.exp(-(((a.d+b.d-1.1)/.36)**2));
function rivais(v,V){const r=V.map((b,k)=>({k,w:b.g?0:duelo(v.g?{x:.5,d:.15}:v,b)})).sort((a,b)=>b.w-a.w);return r.filter((x,i)=>i<2||(i<3&&x.w>.3))}
// escalação oficial (com substituições) no mesmo formato da prevista
function oficialTime(J,e,t){if(!e||!okF(e.f))return null;const V=vagas(e.f),r=encaixe(e.f,e.tit),ids=V.map(v=>e.tit.find(x=>r[x.id]?.x==v.x&&r[x.id].d==v.d)?.id);if(ids.some(x=>!x))return null;
 const ent={};for(const x of e.subs){const k=ids.indexOf(x.por);if(k>=0){ids[k]=x.id;ent[x.id]=x.m}}
 for(const x of ids)J.jog[x]??={n:e.nome[x]||'Jogador',p:'Sem jogos na temporada',t,j:[]};
 return {t,f:e.f,fs:[e.f],vagas:V,ids,banco:[],S:{},ent,of:true}}
const PART=new Set('van von de der den di da dos do el al le la mac st'.split(' ')),APELIDO={'Alisson Becker':'Alisson','Gabriel Magalhães':'Gabriel','Bruno Guimarães':'Bruno G.','Bruno Fernandes':'Bruno F.'};
const curto=n=>{if(APELIDO[n])return APELIDO[n];const w=n.split(' ');let i=w.length-1;if(/^(jr\.?|júnior|junior)$/i.test(w[i])&&i)i--;while(i>1&&PART.has(w[i-1].toLowerCase()))i--;return w.slice(i).join(' ')};
if(typeof window!='undefined')window.FUT={vagas,historico,prever,rivais,oficialTime,curto};
if(typeof module!='undefined')module.exports={vagas,encaixe,historico,prever,rivais,P};
else if(window.CONF){
const {s,nm,esc,set}=window.CONF,J=window.JOGADORES,$=i=>document.getElementById(i),f2=x=>x.toFixed(2).replace('.',',');
const EST=[['4','Chutes'],['5','No alvo'],['6','Faltas feitas'],['7','Faltas sofridas'],['14','Desarmes'],['8','Impedimentos'],['9','Amarelos'],['10','Vermelhos'],['11','Gols'],['12','Assistências']];
let of=null,prov=false,foco=null,preso=false,jogo='',forma=[null,null],fixo=[{},{}],T=[],est='4',modo='j';
const vivo=(id,k)=>{if(k==14)return '–';for(const e of of?.esc||[])if(e.num[id])return e.num[id][k-4];return 0};
const med=(id,t)=>{const j=(J.jog[id]?.j||[]).filter(l=>J.jogos[l[0]][1+l[1]]==t),min=j.reduce((a,l)=>a+l[3],0),o={g:j.length,min};for(const [k] of EST)o[k]=j.length?j.reduce((a,l)=>a+(l[k]||0),0)/(modo=='m'?min/90:j.length):0;return o};
function montar(){const k=s.h+'|'+s.a;if(k!=jogo){jogo=k;forma=[null,null];fixo=[{},{}];foco=null;preso=false;prov=false}
 const o0=of;of=window.oficial?.()||null;if(of&&!o0&&of.st!='pre'&&!prov)modo='v';if(modo=='v'&&(!of||of.st=='pre'||prov))modo='j';
 if(of&&!prov&&of.esc.every(e=>okF(e.f))){T=[s.h,s.a].map((t,i)=>{return oficialTime(J,of.esc[i],t)});if(T[0]&&T[1])return}
 T=[s.h,s.a].map((t,i)=>{const H=historico(J,t);return H.length?{t,...prever(H,J.fora||{},forma[i],fixo[i])}:null})}
function ponto(i,v){const c=v.x,d=v.d;return {hx:i?96-d*44:4+d*44,hy:6+(i?1-c:c)*88,vx:6+(i?1-c:c)*88,vy:i?4+d*43:96-d*43}}
function marcar(){
 const nos=[...document.querySelectorAll('#cp .jg')],R=foco?rivais(T[foco.i].vagas[foco.k],T[1-foco.i].vagas):[];
 for(const n of nos){const i=+n.dataset.i,k=+n.dataset.k,x=foco&&i!=foco.i?R.findIndex(r=>r.k==k):-1,eu=foco&&foco.i==i&&foco.k==k;n.className='jg'+(eu?' eu':x==0?' r1':x>0?' r2':foco?' off':'');n.setAttribute('aria-pressed',!!eu)}
 const V=matchMedia('(max-width:760px)').matches,sv=$('cl');
 if(foco){const a=ponto(foco.i,T[foco.i].vagas[foco.k]),q=p=>V?[p.vx,p.vy]:[p.hx,p.hy],[x,y]=q(a);
  sv.innerHTML=(T[foco.i].vagas[foco.k].g?'':V?`<rect x="${x-11}" y="0" width="22" height="100"/>`:`<rect x="0" y="${y-11}" width="100" height="22"/>`)+R.map((r,n)=>{const [u,w]=q(ponto(1-foco.i,T[1-foco.i].vagas[r.k]));return `<line x1="${x}" y1="${y}" x2="${u}" y2="${w}" ${n?'stroke-dasharray="5 6"':''}/>`}).join('')}else sv.innerHTML='';
 painel(R)}
function painel(R){
 if(!foco){$('ci').innerHTML='<h3>Escolha um jogador</h3><p>Passe o mouse, ou toque, em alguém no campo. Aparecem as médias dele e os adversários que devem cair no mesmo lado do campo. Clique para fixar.</p>';return}
 const A=T[foco.i],B=T[1-foco.i],id=A.ids[foco.k],p=J.jog[id],L=[[id,A.t],...R.map(r=>[B.ids[r.k],B.t])],m=L.map(([i,t])=>med(i,t)),f=(J.fora||{})[id];
 const nome=(i,n)=>`${esc(curto(J.jog[i].n))}<small>${n==0?'':n==1?'principal':'também cruza'}</small>`;
 const cand=A.banco.filter(i=>J.jog[i].t==A.t&&A.vagas[foco.k].g==(J.jog[i].p=='Goleiro'?1:undefined)).sort((a,b)=>(A.S[b]?.[foco.k]||0)-(A.S[a]?.[foco.k]||0));
 if(document.activeElement?.id=='ct'&&$('ci').dataset.id==id)return;$('ci').dataset.id=id;
 const a0=m[0],b0=m[1],n0=esc(curto(p.n)),n1=esc(curto(J.jog[L[1][0]].n));
 $('ci').innerHTML=`<h3>${esc(p.n)}</h3><p class="soft">${esc(p.p)}, ${nm(A.t)}. ${a0.g} jogos, ${a0.min} minutos.${f?` <b>${esc(f[1])}</b>`:''}</p>
<div class="scroll"><table class="du"><thead><tr><th></th>${L.map((l,n)=>`<th>${nome(l[0],n)}</th>`).join('')}</tr></thead><tbody>${EST.map(([k,n])=>`<tr><td>${n}</td>${m.map((x,q)=>`<td>${A.of&&of.st!='pre'?`${vivo(L[q][0],k)}<small>média ${f2(x[k])}</small>`:f2(x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="dz">${n0} faz ${f2(a0[6])} faltas e ${n1} sofre ${f2(b0[7])}. No sentido contrário, ${n1} faz ${f2(b0[6])} e ${n0} sofre ${f2(a0[7])}.</p>
${A.of?'':`<label>Trocar ${n0} por<select id="ct"><option value="">Manter</option>${cand.map(i=>`<option value="${esc(i)}">${esc(J.jog[i].n)}${(J.fora||{})[i]?' ('+esc(J.fora[i][1])+')':''}</option>`).join('')}</select></label>`}`;
 if($('ct'))$('ct').onchange=e=>{const v=e.target.value;if(!v)return;const i=foco.i;fixo[i]=Object.fromEntries(T[i].ids.map((x,k)=>[k,x]));fixo[i][foco.k]=v;desenhar()}}
const val=(id,t)=>modo=='v'?String(vivo(id,est)):f2(med(id,t)[est]);
function desenhar(){
 const at=document.activeElement?.closest?.('.jg'),volta=at&&[at.dataset.i,at.dataset.k];
 const on=location.hash=='#campo';document.body.classList.toggle('campo',on);if(!on)return;
 if(!J||!J.jog){$('cp').textContent='Os dados dos jogadores não carregaram.';return}
 montar();if(!T[0]||!T[1]){$('cp').textContent='Ainda não há escalações suficientes para estes times.';return}
 const cor=window.CONF.cores;
 $('cb').innerHTML=EST.map(e=>`<option value="${e[0]}">${e[1]}</option>`).join('');$('cb').value=est;$('cmv').hidden=$('cmv').disabled=!of||of.st=='pre'||prov;$('cm').value=modo;$('cr').hidden=!!T[0].of;
 $('ce').innerHTML=(T[0].of?'<b>Escalação oficial.</b> Quem entrou aparece no lugar de quem saiu.':'É uma previsão, não a escalação oficial.')+(modo=='v'?' O número em cada jogador é o deste jogo, ao vivo.'+(est=='14'?' <b>Desarmes por jogador não saem ao vivo:</b> escolha "Por jogo" para ver a média.':''):' O número em cada jogador é a média dele na temporada.')+(of?` <button id="cp0">${prov?'Ver a oficial':'Ver a prevista'}</button>`:'');if($('cp0'))$('cp0').onclick=()=>{prov=!prov;foco=null;preso=false;if(!prov&&of?.st!='pre')modo='v';desenhar()};
 $('cf').innerHTML=T.map((x,i)=>x.of?'':`<label>Formação do ${nm(x.t)}<select data-f="${i}" id="cf${i}">${[...new Set([...x.fs,'4-2-3-1','4-3-3','4-4-2','3-4-2-1','3-5-2','5-3-2'])].map((f,n)=>`<option ${f==x.f?'selected':''} value="${f}">${f}${f==x.fs[0]?' (provável)':''}</option>`).join('')}</select></label>`).join('');
 $('cp').querySelectorAll('.jg').forEach(n=>n.remove());
 $('cp').insertAdjacentHTML('beforeend',T.map((x,i)=>x.ids.map((id,k)=>{const o=ponto(i,x.vagas[k]),p=J.jog[id],f=(J.fora||{})[id];return `<button class="jg" data-i="${i}" data-k="${k}" style="--hx:${o.hx}%;--hy:${o.hy}%;--vx:${o.vx}%;--vy:${o.vy}%;--c:${cor[i]}" aria-label="${esc(p.n)}, ${val(id,x.t)} ${EST.find(e=>e[0]==est)[1]}"><i>${val(id,x.t)}</i><span>${esc(curto(p.n))}${f&&!x.of?' <em>?</em>':''}${x.ent?.[id]?` <u>entrou ${esc(x.ent[id])}</u>`:''}${x.of&&vivo(id,10)?' <u>expulso</u>':''}</span></button>`}).join('')).join(''));
 $('cn').innerHTML=T.map((x,i)=>{const F=Object.entries(J.fora||{}).filter(([id,f])=>J.jog[id]?.t==x.t&&!/^saiu/.test(f[1])).sort((a,b)=>a[1][0]-b[1][0]);return `<div><h3>${nm(x.t)}</h3>${F.length?F.map(([id,f])=>`<div class="au"><b>${esc(J.jog[id].n)}</b><span>${esc(f[1])}</span></div>`).join(''):`<p>${J.foraEm?'Nenhuma ausência informada.':'Lista de ausências indisponível hoje.'}</p>`}</div>`}).join('');
 $('cd').textContent=J.foraEm?`Lista de ${J.foraEm.split('-').reverse().join('/')}. Quem está em dúvida aparece com "?" no campo.`:'';
 if(volta)$('cp').querySelector(`.jg[data-i="${+volta[0]}"][data-k="${+volta[1]}"]`)?.focus({preventScroll:true});
 marcar()}
const alvo=e=>{const n=e.target.closest?.('.jg');return n&&{i:+n.dataset.i,k:+n.dataset.k}},igual=(a,b)=>a&&b&&a.i==b.i&&a.k==b.k;
$('cp').addEventListener('pointerover',e=>{if(e.pointerType!='mouse'||preso)return;const a=alvo(e);if(a&&!igual(a,foco)){foco=a;marcar()}});
$('cp').addEventListener('focusin',e=>{const a=alvo(e);if(a&&!preso&&e.target.matches(':focus-visible')){foco=a;marcar()}});
$('cp').addEventListener('click',e=>{const a=alvo(e);if(!a){preso=false;foco=null}else if(preso&&igual(a,foco)){preso=false}else{foco=a;preso=true}marcar()});
$('cb').onchange=e=>{est=e.target.value;desenhar()};$('cm').onchange=e=>{modo=e.target.value;desenhar()};
$('cf').onchange=e=>{const i=+e.target.dataset.f;forma[i]=e.target.value;fixo[i]={};foco=null;preso=false;desenhar()};
$('cr').onclick=()=>{jogo='';desenhar()};
addEventListener('hashchange',()=>{desenhar();scrollTo(0,0)});addEventListener('resize',()=>{if(T[0]&&location.hash=='#campo')marcar()});
window.desenharCampo=desenhar;desenhar();
}
}
