'use strict';
// JS reference of the four-mask selector. All scores use First proposals only.
function selectMasks(p) {
  const ix=p.map((_,i)=>i), rank=(a,b)=>s[b]-s[a] || a-b;
  let survive=1;
  const s=p.map(x=>{const error=survive*(1-x);survive*=x;return error;});
  const w=s.slice();
  let sum=0;
  for(let i=15;i>0;i--){sum+=s[i]/i;w[i]=sum;}
  const norm=w.reduce((a,b)=>a+b,0);
  ix.forEach(i=>w[i]=norm?w[i]/norm:1/16);
  const order=ix.slice().sort(rank);
  const locked=order.filter(i=>i<8).slice(0,2);
  const free=order.filter(i=>!locked.includes(i));
  const kernel=ix.map(a=>ix.map(b=>p.slice(Math.min(a,b),Math.max(a,b)).reduce((x,y)=>x*y,1)));
  const m=kernel.map(row=>row.reduce((sum,k,i)=>sum+k*w[i],0));
  // Conditional projection onto a 1-D product kernel only needs the adjacent chosen cuts.
  function utility(S) {
    return ix.reduce((value,i)=>{
      const l=S.filter(j=>j<=i).pop(), r=S.find(j=>j>i);
      if(l===undefined)return value+w[i]*m[r]*kernel[i][r];
      if(r===undefined)return value+w[i]*m[l]*kernel[i][l];
      const u=kernel[l][i],v=kernel[i][r],d=1-u*u*v*v;
      return value+w[i]*(d<=1e-12?m[l]:(m[l]*u*(1-v*v)+m[r]*v*(1-u*u))/d);
    },0);
  }
  const choices=[];
  for(let a=0;a<13;a++)for(let b=a+1;b<14;b++){
    const added=[free[a],free[b]],set=locked.concat(added).sort((a,b)=>a-b);
    choices.push({added,utility:utility(set),score:set.reduce((v,i)=>v+s[i],0)});
  }
  const max=Math.max(...choices.map(c=>c.utility));
  const pair=choices.filter(c=>c.utility>=max-1e-12).sort((a,b)=>b.score-a.score)[0];
  return {s,w,locked,added:pair.added,standard:order.slice(0,4)};
}
R2.example.blockProbabilities=R2.example.probability.map(p=>p/100).concat([.96,.87,.62,.95,.79,.90,.85,.65]);
(() => {
  const {$,t,buttons,key}=R2;
  const initial=R2.example.blockProbabilities;
  const p=initial.slice(),slider=$('cut-p');
  let current=3,ours=true;
  $('cut-key').innerHTML=key('blue',t('First-error score','首错分数'))+key('purple',t('Cut weight','切点权重'));
  const cols=p.map((_,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<span><i></i><i></i></span><b>'+i+'</b>';
    b.onclick=()=>{current=i;render();};
    $('cut-grid').appendChild(b);
    return b;
  });
  const pct=x=>(100*x).toFixed(1)+'%';
  const show=buttons($('cut-mode'),1,i=>{ours=!!i;render();});
  function render(){
    const {s,w,locked,added,standard}=selectMasks(p);
    const scale=Math.max(...s,...w);
    cols.forEach((b,i)=>{
      b.className=(ours?locked:standard).includes(i)?'locked':ours&&added.includes(i)?'added':'';
      b.setAttribute('aria-pressed',String(current===i));
      b.title=t('Position ','位置 ')+i+' · '+R2.example.block[i]+' · p = '+p[i].toFixed(2)+' · s = '+pct(s[i])+' · w = '+pct(w[i]);
      b.setAttribute('aria-label',b.title);
      b.querySelector('i').style.height=100*s[i]/scale+'%';
      b.querySelector('i+i').style.height=100*w[i]/scale+'%';
    });
    slider.value=Math.round(p[current]*100);
    $('cut-value').textContent=p[current].toFixed(2);
    $('cut-label').textContent=t('Position ','位置 ')+current+' · '+R2.example.block[current]+' · p';
    $('cut-facts').innerHTML=(ours?
      '<b class="blue">'+t('Locked ','锁定 ')+locked.join(', ')+'</b>　<b class="violet">'+t('Complementary ','互补 ')+added.join(', ')+'</b>':
      '<b class="blue">Top 4　'+standard.join(', ')+'</b>')+
      '<small>i = '+current+'　'+t('Error ','首错 ')+pct(s[current])+'　'+t('Weight ','权重 ')+pct(w[current])+'</small>';
  }
  slider.oninput=()=>{p[current]=slider.value/100;render();};
  $('reset-cuts').onclick=()=>{p.splice(0,16,...initial);current=3;ours=true;show(1);render();};
  render();
})();
