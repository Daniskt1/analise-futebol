// Placar, estatísticas, escalação oficial e números dos jogadores ao vivo (ESPN).
// Só funciona com a página aberta no computador ou em site próprio: o link do Claude bloqueia a busca.
{
const {pega,rodada,ler,situ,EV}=window.FONTE,{s,nm,esc,set}=window.CONF,$=i=>document.getElementById(i);
let jogos=[],det={},erro=false,funcionou=false,tJ,tD,hora='',vez=0;
const doDia=()=>jogos.find(j=>j.h==s.h&&j.a==s.a);
async function lista(){clearTimeout(tJ);
 try{jogos=(await rodada()).filter(j=>window.CONF.times.includes(j.h)&&window.CONF.times.includes(j.a));erro=false;funcionou=true}catch{erro=true}
 pintar();if(!funcionou&&erro&&++vez>=2)return;
 const vivo=jogos.some(j=>j.st=='in'),logo=jogos.some(j=>j.st=='pre'&&Date.parse(j.d)-Date.now()<9e5);
 tJ=setTimeout(lista,erro?3e4:vivo||logo?3e4:3e5)}
async function detalhe(){clearTimeout(tD);const j=doDia();if(!j){return}
 const falta=Date.parse(j.d)-Date.now();
 if(j.st!='pre'||falta<54e5){try{const m=await pega('summary?event='+encodeURIComponent(j.id));det[j.id]=ler(m,j);hora=new Date().toLocaleTimeString('pt-BR');erro=false}catch{erro=true}
  if(doDia()?.id==j.id){pintar();window.desenharCampo?.()}}
 const k=det[j.id]?.st||j.st;if(k!='post')tD=setTimeout(detalhe,k=='in'?3e4:12e4)}
const nu=x=>String(x).replace('.',',');
const EST=[['possessionPct','Posse (%)'],['totalShots','Chutes','S'],['shotsOnTarget','Chutes no alvo','T'],['wonCorners','Escanteios','C'],['foulsCommitted','Faltas','F'],['totalTackles','Desarmes','D'],['offsides','Impedimentos'],['yellowCards','Amarelos'],['redCards','Vermelhos']];
function pintar(){
 const q=$('av'),v=$('hoje');
 if(!funcionou){v.innerHTML=erro?'<p class="soft">O ao vivo não funciona aqui. Abra o index.html da pasta no computador, com internet.</p>':'';q.innerHTML='';return}
 v.innerHTML=jogos.length?`<div class="scroll jd">${jogos.map(j=>`<button data-h="${esc(j.h)}" data-a="${esc(j.a)}" aria-pressed="${j.h==s.h&&j.a==s.a}"><span class="${j.st=='in'?'on':''}">${esc(situ(j))}</span>${[j.h,j.a].map((t,i)=>`<b>${nm(t)}${j.st=='pre'?'':`<i>${esc(j.g[i]??'')}</i>`}</b>`).join('')}</button>`).join('')}</div>`:'';
 const j=doDia(),d=j&&det[j.id];if(!d||d.st=='pre'){q.innerHTML=d&&d.esc[0]&&d.esc[1]?'<p class="avl"><b>A escalação oficial saiu.</b> Ela já está no campo.</p>':'';return}
 const cor=window.CONF.cores.map(c=>c=='#17191d'?'light-dark(#17191d,#8b919b)':c),x=window.CONF.esperado;
 q.innerHTML=`<div class="avp"><div class="pl2"><b>${nm(j.h)}</b><strong>${esc(d.g[0])} a ${esc(d.g[1])}</strong><b>${nm(j.a)}</b></div>
<p class="soft ce">${esc(situ({...j,...d}))}. Atualizado às ${esc(hora)}${erro?'. Sem resposta da fonte agora, tentando de novo':''}.</p>
${EST.map(([k,n,e])=>{const a=d.est[0][k]??0,b=d.est[1][k]??0,t=a+b,z=e&&window.CONF.tem(e)&&x(e);return `<div class="vl"><b>${nu(a)}</b><span>${n}${z?`<small>esperado no jogo todo: ${z[0].toFixed(1).replace('.',',')} e ${z[1].toFixed(1).replace('.',',')}</small>`:''}</span><b>${nu(b)}</b><div class="bar">${t?`<i style="width:${a/t*100}%;background:${cor[0]}"></i><i style="flex:1;background:${cor[1]}"></i>`:'<i style="flex:1;background:var(--line)"></i>'}</div></div>`}).join('')}
${d.ev.length?`<h3>Lances</h3><div class="ev">${[...d.ev].reverse().map(e=>`<div><b>${esc(e.m)}</b><span>${EV(e.t)}${e.i<0?'':', '+nm([j.h,j.a][e.i])}: ${esc(EV(e.t)=='Troca'&&e.n.length>1?`entra ${e.n[0]}, sai ${e.n[1]}`:e.n[0]||'')}</span></div>`).join('')}</div>`:''}</div>`}
$('hoje').onclick=e=>{const b=e.target.closest('button');if(b)set({h:b.dataset.h,a:b.dataset.a},1)};
let par='';
// chamado a cada redesenho da página: se mudou o confronto, busca o jogo novo
window.aoVivo=()=>{const k=s.h+'|'+s.a;pintar();if(k!=par){par=k;detalhe()}};
// usado pelo campo: escalações oficiais e números do jogo escolhido
window.oficial=()=>{const j=doDia(),d=j&&det[j.id];return d&&d.esc[0]&&d.esc[1]?d:null};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&funcionou){lista();detalhe()}});
(async()=>{await lista();if(!funcionou)return;par=s.h+'|'+s.a;detalhe()})();
}
