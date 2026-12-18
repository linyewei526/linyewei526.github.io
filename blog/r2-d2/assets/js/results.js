'use strict';
(() => {
  const {$,t,buttons,key,reduce}=R2;
  const {tasks,measured,dloop}=R2Data;
  const methods=['AR','DSpark',t('R2-D2 + D-Loop cuts','R2-D2 + D-Loop 切点'),'R2-D2'];
  const short=['AR','DSpark','R2-D2 (K=4)','R2-D2'];
  const colors=['muted','blue','lavender','purple'];
  const names=['TPF','TPOT',t('Round','轮耗时'),t('Speedup','加速比')];
  const units=['',' ms',' ms','×'];
  let temp=0,n=9,metric=3,focus=9;
  const format=(x,m=metric)=>x===null?'/':x.toFixed(2)+units[m];
  const tempSwitch=[...document.querySelectorAll('.temps')].map(el=>buttons(el,0,i=>{
    temp=i;tempSwitch.forEach(show=>show(i));render();
  }));
  buttons($('metric'),0,i=>{metric=[3,0,1,2][i];render();});
  $('alpaca').onchange=e=>{n=e.target.checked?9:8;focus=n;render();};
  $('chart-key').innerHTML=colors.slice(1).map((c,i)=>key(c,methods[i+1])).join('');
  $('race-key').innerHTML=key('blue','DSpark')+key('lavender',t('Full tree','完整树'))+key('purple',t('Budgeted','预算树'));
  function race(avg) {
    const times=avg.map(a=>a[2]*64/a[0]),max=Math.max(...times.slice(1));
    $('race').innerHTML=avg.slice(1).map((a,i)=>{
      const end=times[i+1];
      const label=['DSpark',t('R2-D2 · full tree','R2-D2 · 完整树'),t('R2-D2 · budgeted','R2-D2 · 预算树')][i];
      return '<div><div><b>'+label+'</b><span>'+a[2].toFixed(2)+' ms × '+(64/a[0]).toFixed(2)+' ≈ <strong>'+end.toFixed(1)+' ms</strong></span></div>'+
        '<div class="track"><div style="--ink:var(--'+colors[i+1]+');--step:'+(a[0]/64*100)+'%;width:'+(100*end/max)+'%;--duration:'+(end/max*3.5)+'s"></div></div></div>';
    }).join('');
  }
  $('replay').onclick=()=>{
    for (const el of $('race').querySelectorAll('.track>div')) {
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],{duration:reduce.matches?150:parseFloat(el.style.getPropertyValue('--duration'))*1000, easing:'linear'});
    }
  };
  function details(){
    const r=measured[temp][focus===n?n+1:focus];
    const ratio=focus===n?measured[temp].slice(0,n).reduce((s,a)=>s+a[1][1]/a[3][1],0)/n:r[1][1]/r[3][1];
    const name=focus===n?t('Mean','平均'):tasks[focus];
    $('result-note').innerHTML='<b>'+name+' · '+names[metric]+'</b>　'+r.map((v,i)=>methods[i]+' '+format(v[metric])).join('　')+
     '<br><b class="violet">'+t('R2-D2 vs. DSpark','R2-D2 相对 DSpark')+' '+ratio.toFixed(3)+'×</b> '+t('by client TPOT','按客户端 TPOT 计算');
    Array.from($('chart').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===focus)));
  }
  function table(data) {
    const ref=dloop[temp].slice(0,n);
    const methodsForTable=[methods[0],methods[1],t('D-Loop (paper)','D-Loop（论文）'),methods[2],methods[3]];
    let html='<table><thead><tr><th>'+t('Dataset','数据集')+'</th><th>'+t('Method','方法')+'</th>'+names.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>';
    data.forEach((row,j)=>{
      const r=row.slice();r.splice(2,0,[j===n?null:ref[j],null,null,null]);
      const best=names.map((_,k)=>Math[k===1||k===2?'min':'max'](...row.map(v=>v[k])));
      r.forEach((values,i)=>{
        if(j===n&&i===2)return;
        html+='<tr class="'+(j===n?'mean ':'')+(i===0?'topline':'')+'">'+(i?'':'<th scope="rowgroup" rowspan="'+(j===n?4:5)+'">'+(j===n?t('Mean','平均'):tasks[j])+'</th>')+
        '<th scope="row">'+methodsForTable[i]+'</th>'+values.map((x,k)=>'<td class="'+(x===best[k]&&i!==2?'best':'')+'">'+format(x,k)+'</td>').join('')+'</tr>';
      });
    });
    $('data-table').innerHTML=html+'</tbody></table>';
  }
  function render(){
    const avg=measured[temp][n+1], data=measured[temp].slice(0,n).concat([avg]);
    race(avg);
    const max=Math.max(...data.flatMap(r=>r.slice(1).map(a=>a[metric])));
    $('stats').innerHTML=avg.slice(1).map((v,i)=>'<div><span>'+methods[i+1]+'</span><b style="color:var(--'+colors[i+1]+')">'+format(v[metric])+'</b></div>').join('');
    $('chart').innerHTML=data.map((r,j)=>{
      const label=j===n?t('Mean ('+n+')',n+' 库平均'):tasks[j];
      const bars=r.slice(1).map((a,i)=>'<i style="--ink:var(--'+colors[i+1]+');width:'+a[metric]/max*100+'%"></i>').join('');
      const alt=r.slice(1).map((v,i)=>methods[i+1]+' '+format(v[metric])).join(' / ');
      return '<button class="chart-row" aria-label="'+label+' '+alt+'" title="'+alt+'"><span>'+label+'</span><span class="bars">'+bars+'</span><strong>'+format(r[3][metric])+'</strong></button>';
    }).join('');
    Array.from($('chart').children).forEach((b,i)=>{
      b.onclick=b.onfocus=()=>{focus=i;details();};
      b.onmouseenter=()=>{if(matchMedia('(hover:hover)').matches){focus=i;details();}};
    });
    details();table(data);
  }
  render();
})();
