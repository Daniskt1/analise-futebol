// Partes comuns ao site (index.html) e à tela de live (live.html): nomes, cores e leitura da ESPN.
{
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const NOME={"Man City":"Manchester City","Man United":"Manchester United","Nott'm Forest":"Nottingham Forest",Hull:"Hull City"},nm=t=>esc(NOME[t]||t);
const COR={Arsenal:'#c8102e','Aston Villa':'#7a1f45',Bournemouth:'#b3122a',Brentford:'#c4161c',Brighton:'#0057b8',Chelsea:'#1a3fa3',Coventry:'#2f78b7','Crystal Palace':'#1b458f',Everton:'#1f3f9a',Fulham:'#4a4d55',Hull:'#b85a00',Ipswich:'#2a52a5',Leeds:'#2b58a8',Liverpool:'#b5121f','Man City':'#2d7fb0','Man United':'#c1121c',Newcastle:'#3f434a',"Nott'm Forest":'#c8102e',Sunderland:'#c8141f',Tottenham:'#2a3566'};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),dist=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
// cores dos dois times; se forem parecidas, o visitante muda
const cores=(h,a)=>{const ch=COR[h]||'#1a3fa3';let ca=COR[a]||'#b5121f';if(dist(ch,ca)<95)ca=dist(ch,'#17191d')<95?'#8a6a12':'#17191d';return [ch,ca]};
const BASE='https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/';
const TIMES={'AFC Bournemouth':'Bournemouth','Brighton & Hove Albion':'Brighton','Coventry City':'Coventry','Hull City':'Hull','Ipswich Town':'Ipswich','Leeds United':'Leeds','Manchester City':'Man City','Manchester United':'Man United','Newcastle United':'Newcastle','Nottingham Forest':"Nott'm Forest",'Tottenham Hotspur':'Tottenham','West Ham United':'West Ham','Wolverhampton Wanderers':'Wolves','Leicester City':'Leicester'};
const tm=n=>TIMES[n]||n,NOMES=['totalShots','shotsOnTarget','foulsCommitted','foulsSuffered','offsides','yellowCards','redCards','totalGoals','goalAssists'];
const pega=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(BASE+u,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}};
const min=c=>parseInt(c)||0;
const situ=j=>j.st=='in'?(/HALFTIME/.test(j.tipo)?'Intervalo':j.rel):j.st=='post'?(/FULL_TIME|FINAL/.test(j.tipo)?'Encerrado':'Não realizado'):new Date(j.d).toLocaleString('pt-BR',{weekday:'short',hour:'2-digit',minute:'2-digit'});
// jogos da rodada: em andamento, depois os próximos, depois os encerrados
async function rodada(){const d=await pega('scoreboard');return d.events.map(e=>{const c=e.competitions[0].competitors,l=x=>c.find(y=>y.homeAway==x);return {id:e.id,d:e.date,h:tm(l('home').team.displayName),a:tm(l('away').team.displayName),g:[l('home').score,l('away').score],st:e.status.type.state,tipo:e.status.type.name,rel:e.status.displayClock||''}}).sort((a,b)=>'in pre post'.indexOf(a.st)-'in pre post'.indexOf(b.st)||a.d.localeCompare(b.d))}
function ler(m,j){const c=m.header.competitions[0],o={st:c.status.type.state,rel:c.status.displayClock||j.rel,tipo:c.status.type.name},L=x=>c.competitors.find(y=>y.homeAway==x);
 o.g=['home','away'].map(x=>L(x).score??0);const ids=['home','away'].map(x=>L(x).team?.id||L(x).id);
 o.est=ids.map(id=>Object.fromEntries((m.boxscore?.teams?.find(t=>t.team.id==id)?.statistics||[]).map(x=>[x.name,parseFloat(x.displayValue)])));
 o.ev=(m.keyEvents||[]).filter(e=>/goal|penalty - scored|card|substitution/i.test(e.type?.text||'')).map(e=>({t:e.type.text,m:e.clock?.displayValue||'',i:ids.indexOf(e.team?.id),n:(e.participants||[]).map(p=>p.athlete?.displayName).filter(Boolean)}));
 o.esc=['home','away'].map(x=>{const r=(m.rosters||[]).find(r=>r.homeAway==x),R=r?.roster||[],tit=R.filter(p=>p.starter);if(tit.length!=11||!r.formation)return null;
  return {f:r.formation,tit:tit.map(p=>({id:String(p.athlete.id),a:p.position.abbreviation})),subs:R.filter(p=>p.subbedIn&&p.subbedInFor).map(p=>({id:String(p.athlete.id),por:String(p.subbedInFor.athlete.id),m:p.plays?.find(q=>q.substitution)?.clock?.displayValue||''})).sort((a,b)=>min(a.m)-min(b.m)),
   nome:Object.fromEntries(R.map(p=>[p.athlete.id,p.athlete.displayName])),num:Object.fromEntries(R.map(p=>{const v=Object.fromEntries((p.stats||[]).map(q=>[q.name,q.value||0]));return [p.athlete.id,NOMES.map(n=>v[n]||0)]}))}});
 return o}
const EV=t=>/own goal/i.test(t)?'Gol contra':/goal|scored/i.test(t)?'Gol':/red/i.test(t)?'Vermelho':/yellow/i.test(t)?'Amarelo':'Troca';
window.FONTE={esc,NOME,nm,cores,pega,rodada,ler,situ,EV};
}
