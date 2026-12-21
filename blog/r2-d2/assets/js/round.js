'use strict';
(() => {
  const {$,t,buttons,key,reduce,example}=R2;
  const {first:D1,repaired:D2,probability:prob,cut}=example;
  const art=$('round-art');
  const row=(label,caption,content,kind,stamp) =>
    '<div class="round-row '+kind+'"><div class="row-label"><b>'+label+'</b><small>'+caption+'</small></div><div class="eight">'+content+'</div><div class="stamp">'+stamp+'</div></div>';
  const map = f => D1.map(f).join('');
  const tile=(i,val,cls='')=>'<span class="tile '+cls+'" style="--i:'+i+'">'+val+'</span>';
  const fixed=t('Keep prefix','保留前缀'),repair=t('Repair suffix','修复后缀');
  const coefficient=(v,i)=>i<cut
    ? '<div class="coeff embed">E('+v+')</div>'
    : '<div class="coeff blend" style="--p:'+prob[i]+'%"><div class="ratio"><span>'+prob[i]+'</span><i>:</i><span>'+(100-prob[i])+'</span></div><div class="parts"><b></b><b></b></div></div>';
  art.innerHTML =
    row('','', '<div class="over fixed">'+fixed+'</div><div class="over repair">'+repair+'</div>', 'groups','')+
    row(t('First draft','第一轮草稿'),t('Token · probability','Token · 概率'),
      map((v,i)=>tile(i,'<b>'+v+'</b><small>.'+prob[i]+'</small>',i===cut?'uncertain':'')), 'first', '<span>'+t('Propose','提出草稿')+'</span><strong>3 + 1</strong>')+
    row(t('Remask','重新遮蔽'),t('Input tokens','输入 token'),
      map((v,i)=>tile(i,i<cut?v:'<span>MASK</span>',i<cut?'':'mask')), 'remask', 'b = 3')+
    row(t('Reuse states','复用状态'),t('Second input','第二轮输入'),
      map(coefficient), 'coeffs', '<div>'+key('blue','H₁')+key('purple','MASK')+'</div>')+
    row(t('Second draft','第二轮草稿'),t('One repair','一条修复分支'),
      map((v,i)=>tile(i,D2[i],i<cut?'':'new')), 'second', '<span>'+t('Revise','修正草稿')+'</span><strong>8 + 1</strong>')+
    row(t('Target','目标模型'),t('Verify together','一起验证'),
      map((v,i)=>tile(i,'<span aria-hidden="true">✓</span> '+D2[i],'accepted')), 'target',t('Bonus','补出')+' <b>.</b>');

  const labels=[t('Draft','起草'),t('Remask','遮蔽'),t('Reuse states','复用状态'),t('Second draft','二次起草'),t('Verify','验证')];
  const descriptions=[
    t('The first drafter assigns <b>are</b> a probability of 0.27. The target has not verified any tokens yet.','第一轮草稿对 <b>are</b> 的置信度只有 0.27。此时目标模型还没有验证任何 token。'),
    t('Keep <b>R2 - D2</b>. Mask the suffix starting at <b>are</b>, including the high-confidence word <b>good</b>.','保留 <b>R2 - D2</b>。从 <b>are</b> 开始遮蔽整个后缀，包括置信度很高的 <b>good</b>。'),
    t('Keep the prefix embeddings. At <b>are</b>, mix <em>27% first state</em> with <strong>73% projected MASK</strong>. At <b>good</b>, the split is 88:12.','前缀直接取词嵌入。<b>are</b> 这一列混合 <em>27% 第一轮隐藏状态</em>和 <strong>73% 投影后的 MASK</strong>，<b>good</b> 则按 88:12 混合。'),
    t('The second drafter changes <b>are</b> to <b>is</b>, recovers <b>good</b> and continues with <b>for speculative decoding</b>.','第二轮把 <b>are</b> 改成 <b>is</b>，重新生成 <b>good</b>，再接上 <b>for speculative decoding</b>。'),
    t('<b>4 → 9 tokens.</b> The target accepts “R2 - D2 is good for speculative decoding” and adds a period.','<b>4 → 9 个 token。</b>目标模型接受“R2 - D2 is good for speculative decoding”，再补出英文句点。')
  ];
  $('steps').innerHTML=labels.map((s,i)=>'<button><i>'+(i+1)+'</i>'+s+'</button>').join('');
  const duration = [2050,2000,3650,2300,0], last=labels.length-1;
  const show=buttons($('steps'),last,i=>seek(i));
  const cells=selector=>Array.from(art.querySelectorAll(selector));
  const first=cells('.first .tile'), masks=cells('.remask .tile'), inputs=cells('.coeff');
  const overlay=document.createElement('div');
  overlay.className='transfers';
  overlay.setAttribute('aria-hidden','true');
  art.append(overlay);
  let stage=last, timer=0, due=0, remaining=0, paused=false, animations=[];
  function clearMotion(){
    animations.forEach(a=>a.cancel());
    animations=[];
    overlay.replaceChildren();
  }
  function motion(el,frames,delay,ms) {
    const animation=el.animate(frames,{duration:ms,delay,fill:'both',easing:el.closest('.lane,.row-label,.stamp')?'linear':'cubic-bezier(.33,0,.21,1)'});
    animations.push(animation);
  }
  // Measure real cells so that the two sources always meet in their own column.
  function transfer() {
    const bounds=art.getBoundingClientRect(), rect=el=>el.getBoundingClientRect();
    const slots=inputs.map((el,i)=>({
      source:rect(first[i]), mask:rect(masks[i]), dest:rect(el.querySelector('.parts')||el)
    }));
    function fly(src,dest,offset,endpoint,text,kind,delay,ms){
      const lane=document.createElement('span'), chip=document.createElement('b'), line=document.createElement('i');
      lane.className='lane '+kind;
      const x=src.left+src.width*offset, y=src.bottom-4;
      const dx=dest.left+dest.width*endpoint-x,dy=dest.top+dest.height/2-y;
      lane.style.cssText='left:'+(x-bounds.left)+'px;top:'+(y-bounds.top)+'px;height:'+dy+'px';
      chip.textContent=text;
      lane.append(line,chip);overlay.append(lane);
      motion(line,[
        {transform:'scaleY(0)',opacity:0},
        {transform:'scaleY(.65)',opacity:.75,offset:.52},
        {transform:'scaleY(1)',opacity:.5,offset:.83},
        {transform:'scaleY(1)',opacity:0}
      ],delay,ms);
      const at=(a,b,s)=>'translate(-50%,-50%) translate('+a+'px,'+b+'px) scale('+s+')';
      motion(chip,[
        {transform:at(0,-7,.52),opacity:0},
        {transform:at(0,3,1),opacity:1,offset:.15},
        {transform:at(0,dy*.68,1),opacity:1,offset:.7},
        {transform:at(dx,dy,.75),opacity:1,offset:.91},
        {transform:at(dx,dy,.15),opacity:0}
      ],delay,ms);
    }
    // On narrow screens the row captions sit between rows. Clear the route as the chips pass.
    if(matchMedia('(max-width:720px)').matches){
      const dim=[{opacity:1},{opacity:0,offset:.12},{opacity:0,offset:.87},{opacity:1}];
      cells('.remask .row-label,.remask .stamp').forEach(el=>motion(el,dim,0,1550));
      cells('.coeffs .row-label,.coeffs .stamp').forEach(el=>motion(el,dim,500,1950));
    }
    slots.forEach(({source,mask,dest},i)=>{
      const fix=i<cut, start=80+i*85, travel=fix?1330:1710, land=start+travel-165;
      const pulse=[{boxShadow:'0 0 0 0 transparent'},{boxShadow:'0 0 0 3px var(--blue)'},{boxShadow:'0 0 0 0 transparent'}];
      motion(first[i],pulse,start,600);
      if(fix) {
        fly(source,dest,.5,.5,D1[i],'token',start,travel);
      } else {
        const p=prob[i]/100;
        const small=source.width<35;
        fly(source,dest,.255,p/2,small?'H':'H₁','state',start,travel);
        motion(masks[i],[{opacity:1},{opacity:.2,offset:.28},{opacity:.2,offset:.79},{opacity:1}],start+280,1100);
        fly(mask,dest,.745,(1+p)/2,'M','projected',start+400,travel-400);
        const parts=inputs[i].querySelectorAll('.parts b');
        parts.forEach(el=>motion(el,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],land,375));
        motion(inputs[i].querySelector('.ratio'),[{opacity:0},{opacity:1}],land+120,270);
      }
      motion(inputs[i],[{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],land,300);
    });
  }
  function animateStage(){
    if(reduce.matches)return;
    if(stage===2){transfer();return;}
    if(stage===1 && matchMedia('(max-width:720px)').matches){
      motion(art.querySelector('.remask .row-label'),[{opacity:0},{opacity:0,offset:.76},{opacity:1}],0,795);
    }
    const targets=[first,masks,[],cells('.second .tile'),cells('.target .tile')][stage];
    targets.forEach((el,i)=>{
      const keep=stage===1&&i<cut;
      const origin=keep?first[i].getBoundingClientRect().top-el.getBoundingClientRect().top:-6;
      motion(el,[{transform:'translateY('+origin+'px)',opacity:keep ? .5 : 0},{transform:'none',opacity:1}],i*68,keep?640:380);
    });
  }
  function controls(){
    $('play').textContent=timer?t('Ⅱ Pause','Ⅱ 暂停'):paused?t('▶ Resume','▶ 继续'):t('▶ Play round','▶ 播放一轮');
  }
  function schedule(ms) {
    due=performance.now()+ms;
    timer=setTimeout(()=>seek(stage+1,true),ms);
    controls();
  }
  function seek(i,playing=false,initial=false){
    clearTimeout(timer);timer=0;paused=false;
    clearMotion();
    stage=i;
    art.dataset.stage=stage;
    [first,masks,inputs,cells('.second .tile'),cells('.target .tile')].forEach((items,j)=>{
      const row=items[0].closest('.round-row');
      row.classList.toggle('pending',stage<j);
      row.setAttribute('aria-hidden',String(stage<j));
    });
    $('prev').disabled=stage===0;
    $('next').disabled=stage===last;
    $('round-caption').innerHTML=descriptions[stage];
    show(stage);
    if(!initial)animateStage();
    if(playing&&stage<last)schedule(duration[stage]);
    else controls();
  }
  function pause(){
    remaining=Math.max(0,due-performance.now());
    clearTimeout(timer);timer=0;paused=true;
    animations.forEach(a=>{if(a.playState==='running')a.pause();});controls();
  }
  $('play').onclick=()=>{
    if(timer)return pause();
    if(paused){
      paused=false;
      animations.forEach(a=>{if(a.playState==='paused')a.play();});
      schedule(remaining);return;
    }
    seek(stage===last?0:stage,true);
  };
  $('prev').onclick=()=>seek(stage-1);
  $('next').onclick=()=>seek(stage+1);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer)pause();});
  let width=art.clientWidth;
  new ResizeObserver(()=>{
    if(width!==art.clientWidth){width=art.clientWidth;clearMotion();}
  }).observe(art);
  reduce.addEventListener('change',()=>{if(reduce.matches)seek(stage);});
  seek(last,false,true);
  if('IntersectionObserver' in window && !reduce.matches) {
    const io=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.intersectionRatio>=.72)) {
        io.disconnect();
        if(!document.hidden && !reduce.matches) seek(0,true);
      }
    },{threshold:.72});
    io.observe($('demo'));
    $('demo').addEventListener('pointerdown',()=>io.disconnect(),{once:true});
    $('demo').addEventListener('focusin',()=>io.disconnect(),{once:true});
  }

  let pos=cut;
  const values=prob.slice(), slider=$('mix-p');
  $('mix-cells').innerHTML=map((v,i)=>'<button aria-label="'+t('Position ','位置 ')+i+' · '+v+'"><small><span>i = </span>'+i+'</small><b>'+v+'</b></button>');
  const select=buttons($('mix-cells'),pos,i=>{pos=i;mix();});
  function mix(){
    const p=values[pos], fix=pos<cut;
    slider.disabled=fix;
    slider.value=p;
    const sub=String.fromCharCode(8320+pos);
    $('mix-label').textContent=t('Probability','候选概率')+' p'+sub;
    $('mix-p-value').textContent=(p/100).toFixed(2);
    const card=(name,expr,w,cls)=>'<div class="term '+cls+'"><small>'+name+'</small><b>'+expr+'</b><strong>'+w+'</strong></div>';
    const board=$('mix-rail');
    if(fix) board.innerHTML='<div class="terms">'+card(t('Fixed token','固定 token'),D1[pos],t('Keep','保留'),'blue')+'<span>→</span>'+card(t('Shared embedding','共享嵌入'),'E('+D1[pos]+')','100%','blue')+'</div><div class="mixbar"><div style="width:100%"></div></div>';
    else {
      if(!board.querySelector('#coef1'))board.innerHTML='<div class="terms">'+card(t('First hidden state','第一轮隐藏状态'),'H₁','<span id="coef1"></span>','blue')+'<span>+</span>'+card(t('Projected MASK','投影后的 MASK'),'P(RMSNorm(C))','<span id="coef2"></span>','violet')+'</div><div class="mixbar"><div></div></div>';
      $('coef1').textContent=p+'%';$('coef2').textContent=(100-p)+'%';
      board.querySelector('.mixbar div').style.width=p+'%';
    }
    const lookup='C'+sub+' = E('+(fix?D1[pos]:'MASK')+')';
    $('mix-caption').textContent=fix
      ? t(lookup+'. This prefix embedding goes directly into the second drafter.',lookup+'。这个位置在固定前缀中，词嵌入直接送入第二轮起草器。')
      : t('We mask “'+D1[pos]+'”, so '+lookup+'. Move the slider to change the two weights.',
          '将“'+D1[pos]+'”替换为 MASK，得到 '+lookup+'。拖动滑块可以改变两路系数。');
  }
  slider.oninput=()=>{values[pos]=Number(slider.value);mix();};
  $('reset-mix').onclick=()=>{values.splice(0,8,...prob);pos=cut;select(pos);mix();};mix();

  const ks=$('train-k');
  function sample(init=false){
    const k=+ks.value,b=init?k:k===0?0:1+Math.floor(Math.random()*k);
    $('train-k-value').textContent=k;
    $('weights').innerHTML=Array.from({length:16},(_,i)=>{
      const w=i<b?0:Math.exp(-(i-b)/4);
      const label=(i===b&&i===k)?'b=k':i===k?'k':i===b?'b':'';
      return '<div class="'+(i===k?'at-k':'')+'" title="'+i+' · '+example.block[i]+' · '+w.toFixed(3)+'"><b>'+label+'</b><div><i style="height:'+100*w+'%"></i></div><small>'+i+'</small></div>';
    }).join('');
    const where=k===cut?t('First error: “are” at position 3. ','首错在位置 3 的“are”。'):'';
    $('train-note').textContent=where+t('Cut b = '+b+'. The weight is 1 at the cut and '+Math.exp(-(k-b)/4).toFixed(3)+' at the first error. No loss before the cut.','切点 b = '+b+'。切点处的权重为 1，真实首错处为 '+Math.exp(-(k-b)/4).toFixed(3)+'。切点之前不计算损失。');
  }
  $('draw-cut').onclick=()=>sample();ks.oninput=()=>sample();sample(true);
})();
