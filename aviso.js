// Aviso dos 15 minutos (tela de live): jogo 0 a 0 com os três sinais de gol no 1º tempo, somando os dois times:
// 3,0 ou mais gols esperados, 2 ou mais chutes de dentro da área e 1 ou mais chute no alvo.
// Teste em 5 ligas, 25/26 e 26/27: gol no 1º tempo em 71% dos 160 jogos com os sinais, contra 60% dos 0 a 0 aos 15'.
{
const LIM={esperado:3,area:2,alvo:1};
// gols esperados: média entre a conta por gols e a conta por chutes no alvo, só com jogos anteriores da temporada
function esperado(J,h,a,antes){
 const S={};for(const p of Object.values(J.jog))for(const l of p.j){const s=S[l[0]]??=[0,0];s[l[1]]+=l[5]}
 const H=Object.entries(J.jogos).filter(([i,g])=>g[0]<antes&&g[7]!=null&&g[8]!=null&&S[i]).map(([i,g])=>({t:[g[1],g[2]],v:[[g[7],g[8]],S[i]]}));
 const T=t=>H.filter(g=>g.t.includes(t));if(Math.min(T(h).length,T(a).length)<5)return null;
 const e=k=>{const M=H.reduce((n,g)=>n+g.v[k][0]+g.v[k][1],0)/H.length/2,r=(t,ced)=>{const L=T(t);return (8+L.reduce((n,g)=>n+g.v[k][g.t.indexOf(t)^ced],0)/M)/(L.length+8)};return [M*(r(h,0)*r(a,1)+r(a,0)*r(h,1)),2*M]};
 const g=e(0),c=e(1);return (g[0]+c[0]*g[1]/c[1])/2}
// lances dos primeiros 15 minutos
function lances(m){const V=new Map();for(const x of m.commentary||[]){const p=x.play;if(!p?.id||p.period?.number!=1||!(p.clock?.value<=900))continue;
  const t=p.type?.text||'',tx=x.text||p.text||'';
  const gol=/^Goal|^Penalty - Scored|Own Goal/.test(t),alvo=/^Shot On Target$|^Penalty - Saved$/.test(t),ch=alvo||/^Shot (Off Target|Hit Woodwork|Blocked)$|^Penalty - Missed$/.test(t);
  if(gol||ch)V.set(p.id,{gol,alvo,area:!/outside the box|more than|long range/.test(tx)&&/box|close range|enalty/.test(tx)})}
 const L=[...V.values()];return {gol:L.some(x=>x.gol),area:L.filter(x=>x.area).length,alvo:L.filter(x=>x.alvo).length}}
function sinal(J,m,h,a,dia){const q=esperado(J,h,a,dia),l=lances(m);return {q,...l,ok:q!=null&&!l.gol&&q>=LIM.esperado&&l.area>=LIM.area&&l.alvo>=LIM.alvo}}
// só vale dos 15 aos 20 minutos do 1º tempo, com 0 a 0
const naHora=j=>{const n=parseInt(j.rel);return j.st=='in'&&!/HALFTIME|SECOND/.test(j.tipo)&&!/\+/.test(j.rel)&&n>=15&&n<=20&&+j.g[0]===0&&+j.g[1]===0};
if(typeof window!='undefined')window.AVISO={sinal,naHora};
if(typeof module!='undefined')module.exports={sinal,naHora,esperado};
}
