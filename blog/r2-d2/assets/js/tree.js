'use strict';
// A synthetic example. Children share a target state iff their complete prefixes match.
(() => {
  const {$,t,buttons,key}=R2;
  const {first:draft,repaired,block}=R2.example;
  const paths=[
    block,
    draft.concat('and can edit text'.split(' ')),
    draft.slice(0,5).concat('for fast drafts . It can fix a typo .'.split(' ')),
    repaired.concat('. Try it now .'.split(' ')),
    repaired.slice(0,5).concat('at fixing a draft too .'.split(' '))
  ];
  // Default cuts 3, 5, 2, 1 are drawn in prefix order to avoid crossing edges.
  const cuts=[0,2,5,3,1];
  const first=paths[0], mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  // Construct conditional probabilities at each available Markov predecessor.
  // Differing labels at one transition share the remaining probability mass.
  let confidence=.95;
  function reviews(text,j) {
    const prev=text[j-1];
    const nexts=new Set(paths.filter(x=>x[j]&&x[j-1]===prev).map(x=>x[j]));
    const votes=paths.map((path,v)=>{
      const b=cuts[v];
      if(j<b||j>=path.length||path[j-1]!==prev||text.slice(0,b).some((word,i)=>word!==first[i])) return null;
      const top=nexts.size===1?confidence-((j+v)%3)*0.04:0.53+((j+v)%4)*0.045;
      return text[j]===path[j]?top:(1-top)*0.91/(nexts.size-1);
    });
    const fill=mean(votes.filter(q=>q!==null));
    return votes.map(q=>q??fill);
  }
  const nodes=new Map(),rows=[],connections=[];
  // Reserve more room for columns containing a long word.
  const narrow=matchMedia('(max-width: 860px)');
  const widths=Array.from({length:first.length+1},(_,d)=>{
    const chars=Math.max(...paths.map(path=>path[d-1]?.length||0));
    return Math.max(36,chars*6.5+24);
  });
  const span=widths.reduce((a,b)=>a+b,0);
  const depth=widths.map((w,i)=>(widths.slice(0,i).reduce((a,b)=>a+b,0)+w/2)/span);
  const verticalLanes=[.09,.27,.45,.69,.91];
  const plot=$('tree-art'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 850 250');svg.setAttribute('aria-hidden','true');plot.append(svg);
  paths.forEach((path,r)=>{
    const chain=[];
    for(let d=0;d<=path.length;d++){
      const id=path.slice(0,d).join(' ');

      const parent=chain[d-1];
      const b=document.createElement('button');
      b.textContent=d?path[d-1]:'◆';

      b.className='node '+(!r?'base':'alt');
      b.title=id||t('Anchor','锚点');
      b.setAttribute('aria-label',t('Prefix ','前缀 ')+b.title);
      b.onclick=()=>{chosen=id;render();};
      plot.append(b);
      if(!nodes.has(id))nodes.set(id,{id,d,r,parent,copies:0});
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
      const {parent,d}=node;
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
  let mode=4,chosen=repaired.join(' ');
  const isPart=node=>!node.d||chosen===node.id||chosen.startsWith(node.id+' ');
  function render(){
    const vertical=narrow.matches;
    svg.setAttribute('viewBox',vertical?'0 0 250 850':'0 0 850 250');
    svg.setAttribute('preserveAspectRatio','none');
    const raw=mode===0,cap=[Infinity,Infinity,24,32,auto][mode];
    const along=d=>vertical?(d+.5)/17:depth[d];
    const across=r=>vertical?verticalLanes[r]:(r+.5)/5;
    const keep=n=>!n.r||n.rank<=cap-17;
    for(const {node:n,b,r} of rows){
      const hidden=!raw&&r!==n.r;
      const x=along(n.d)*100+'%',y=across(raw?r:n.r)*100+'%';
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
      const x=along(n.d)*850, start=along(parent.d)*850, mid=(x+start)/2;
      const y=across(r)*250,from=across(raw?r:parent.r)*250;
      const point=(a,b)=>vertical?b+' '+a:a+' '+b;
      line.setAttribute('d','M'+point(start,from)+' C'+point(mid,from)+' '+point(mid,y)+' '+point(x,y));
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
