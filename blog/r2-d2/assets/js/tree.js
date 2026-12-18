'use strict';
// A synthetic example. Children share a target state iff their complete prefixes match.
(() => {
  const {$,t,buttons,key}=R2;
  const paths=['ABCDEFGHIJKLMNOP','ABCDEFGHXYKLMNOP','ABCDEQRSUVWXYZA','ABCXYZGHJKLMN','ABCXYTHIJQR'];
  const cuts=[0,8,5,3,1];
  const first=paths[0], mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  // Construct conditional probabilities at each available Markov predecessor.
  // Differing labels at one transition share the remaining probability mass.
  let confidence=.95;
  function reviews(text,j) {
    const prev=text[j-1];
    const nexts=new Set(paths.filter(x=>x[j]&&x[j-1]===prev).map(x=>x[j]));
    const votes=paths.map((path,v)=>{
      const b=cuts[v];
      if(j<b||j>=path.length||path[j-1]!==prev||text.slice(0,b)!==first.slice(0,b)) return null;
      const top=nexts.size===1?confidence-((j+v)%3)*0.04:0.53+((j+v)%4)*0.045;
      return text[j]===path[j]?top:(1-top)*0.91/(nexts.size-1);
    });
    const fill=mean(votes.filter(q=>q!==null));
    return votes.map(q=>q??fill);
  }
  const nodes=new Map(),rows=[],connections=[];
  const narrow=matchMedia('(max-width: 685px)');
  const plot=$('tree-art'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 850 250');svg.setAttribute('aria-hidden','true');plot.append(svg);
  paths.forEach((path,r)=>{
    const chain=[];
    for(let d=0;d<=path.length;d++){
      const id=path.slice(0,d);

      const parent=chain[d-1];
      const b=document.createElement('button');
      b.textContent=d?id[d-1]:'◆';

      b.className='node '+(!r?'base':'alt');
      b.title=id||t('Anchor','锚点');
      b.setAttribute('aria-label',t('Prefix ','前缀 ')+b.title);
      b.onclick=()=>{chosen=id;render();};
      plot.append(b);
      if(!nodes.has(id))nodes.set(id,{id,d,r,copies:0});
      const node=nodes.get(id);node.copies++;
      chain.push(node);rows.push({node,b,r});
      if(d){
        const line=document.createElementNS(svg.namespaceURI,'path');
        connections.push({node,line,parent,r});svg.append(line);
      }
    }
  });
  const extras=[...nodes.values()].filter(x=>x.r);
  const bits=x=>Math.floor(-Math.log2(x.value)*1024);
  let auto;
  // Prefix products update in parent-first insertion order.
  function rankPaths(){
    for (const node of nodes.values()) {
      const {id,d}=node;
      const parent=nodes.get(id.slice(0,-1));
      node.score=d?reviews(paths[node.r],d-1).map((q,v)=>parent.score[v]*q):paths.map(()=>1);
      node.value=mean(node.score);
    }
    extras.sort((a,b)=>bits(a)-bits(b)||a.r-b.r||a.d-b.d);
    extras.forEach((n,i)=>n.rank=i+1);
    const base=[...nodes.values()].filter(v=>!v.r);
    const net=paths.map((_,v)=>{
      const total=ns=>ns.reduce((a,n)=>a+n.score[v],0);
      return total(extras.slice(7,15))-0.015*(total(base)+total(extras.slice(0,7)));
    });
    auto=Math.max(0,...net)>Math.max(0,...net.map(v=>-v))?32:24;
    $('budget-votes').innerHTML=net.map((g,i)=>'<span>'+(i?'R'+i:'First')+'<b>'+(g>0?'+':'')+g.toFixed(3)+'</b></span>').join('');
  }
  rankPaths();
  $('tree-key').innerHTML=key('blue',t('Original','原草稿'))+key('purple',t('Repair','修复节点'))+key('line',t('Pruned','已裁剪'))+key('green',t('Selected path','选中路径'));
  let mode=4,chosen=extras[7].id;
  const isPart=node=>node.id.length<=chosen.length&&chosen.startsWith(node.id);
  function render(){
    const vertical=narrow.matches;
    svg.setAttribute('viewBox',vertical?'0 0 250 850':'0 0 850 250');
    svg.setAttribute('preserveAspectRatio','none');
    const raw=mode===0,cap=[Infinity,Infinity,24,32,auto][mode];
    const keep=n=>!n.r||n.rank<=cap-17;
    for(const {node:n,b,r} of rows){
      const hidden=!raw&&r!==n.r;
      const x=(n.d+.5)*100/17+'%',y=((raw?r:n.r)+.5)*20+'%';
      b.style.left=vertical?y:x;
      b.style.top=vertical?x:y;
      b.classList.toggle('merged',hidden);
      b.tabIndex=hidden?-1:0;
      b.setAttribute('aria-hidden',String(hidden));
      b.classList.toggle('off',!keep(n));
      b.classList.toggle('trail',isPart(n)&&keep(n));
      b.setAttribute('aria-pressed',String(chosen===n.id));
    }
    for(const {node:n,line,parent,r} of connections){
      const x=n.d*50+25,y=r*50+25,from=(raw?r:parent.r)*50+25;
      const point=(a,b)=>vertical?b+' '+a:a+' '+b;
      line.setAttribute('d','M'+point(x-50,from)+' C'+point(x-23,from)+' '+point(x-27,y)+' '+point(x,y));
      line.setAttribute('class',(!raw&&r!==n.r)?'merged':!keep(n)?'off':isPart(n)?'trail':n.r?'alt':'base');
    }
    const n=nodes.get(chosen);
    $('tree-count').innerHTML='<strong>'+(raw?rows.length:nodes.size>cap?cap:nodes.size)+'</strong> '+
      (raw?t('rows across five separate paths, counting the anchor on each','行，五条独立路径各计一次锚点'):mode===1?t('unique nodes, including one anchor','个唯一节点，包含一个锚点'):
      t('rows · 17 reserved + '+(cap-17)+' repairs · '+(nodes.size-cap)+' pruned','行 · 17 行保留 + '+(cap-17)+' 个修复节点 · 裁去 '+(nodes.size-cap)+' 个节点'))+
      (mode===4?' <b>'+t('Auto','自动')+'</b>':'');
    const reason=!n.r?t('Reserved','固定保留'):!keep(n)?t('Pruned','已裁剪'):t('Retained','已保留');
    $('node-info').innerHTML='<div><code>'+(chosen||'◆')+'</code> <span>'+(mode<2?t('Shared by '+n.copies+' path(s)',n.copies+' 条路径经过'):reason)+(n.r?t(' · repair rank ',' · 修复排名 ')+n.rank:'')+'</span></div>'+
      '<div>'+t('Path scores','路径得分')+' <code>'+n.score.map(x=>x.toFixed(3)).join(' · ')+'</code>　<b>'+t('Mean ','均值 ')+n.value.toFixed(3)+'</b></div>';
  }
  const showMode=buttons($('tree-mode'),mode,i=>{mode=i;render();});
  $('path-p').oninput=()=>{
    confidence=Number($('path-p').value)/100;
    $('path-p-value').textContent=confidence.toFixed(2);
    rankPaths();mode=4;showMode(mode);render();
  };
  render();
  narrow.addEventListener('change',render);
})();
