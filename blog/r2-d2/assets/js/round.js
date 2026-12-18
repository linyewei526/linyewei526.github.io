'use strict';
(() => {
  const {$,t,buttons,key,reduce}=R2;
  const D1=[8,7,6,4,3,2,1,0], D2=[8,7,6,5,4,3,2,1], prob=[99,98,94,27,88,54,83,94];
  const row=(label,caption,content,kind,stamp) =>
    '<div class="round-row '+kind+'"><div class="row-label"><b>'+label+'</b><small>'+caption+'</small></div><div class="eight">'+content+'</div><div class="stamp">'+stamp+'</div></div>';
  const map = f => D1.map(f).join('');
  const tile=(i,val,cls='')=>'<span class="tile '+cls+'" style="--i:'+i+'">'+val+'</span>';
  const fixed=t('Keep prefix','保留前缀'),repair=t('Repair suffix','修复后缀');
  $('round-art').innerHTML =
    row('','', '<div class="over fixed">'+fixed+'</div><div class="over repair">'+repair+'</div>', 'groups','')+
    row(t('First draft','第一轮草稿'),t('Token · probability','Token · 概率'),
      map((v,i)=>tile(i,v+'<small>.'+prob[i]+'</small>',i===3?'uncertain':'')), 'first', '<span>'+t('Propose','提出草稿')+'</span><strong>3 + 1</strong>')+
    row(t('Remask','重新遮蔽'),t('Input tokens','输入 token'),
      map((v,i)=>tile(i,i<3?v:'M',i<3?'':'mask')), 'remask', 'b = 3')+
    row(t('Reuse states','复用状态'),t('Fusion weights','融合系数'),
      map((v,i)=>'<div class="coeff">'+(i<3?'E('+v+')':'<span style="width:'+prob[i]+'%"></span>')+'</div>'), 'coeffs', '<div>'+key('blue','H₁')+key('purple','MASK')+'</div>')+
    row(t('Second draft','第二轮草稿'),t('One repair','一条修复分支'),
      map((v,i)=>tile(i,D2[i],i<3?'':'new')), 'second', '<span>'+t('Revise','修正草稿')+'</span><strong>8 + 1</strong>')+
    row(t('Target','目标模型'),t('Verify together','一起验证'),
      map((v,i)=>tile(i,'<span>✓</span> '+D2[i],'accepted')), 'target',t('Bonus','补出')+' <b>0</b>');
  const labels=[t('Draft','起草'),t('Remask','遮蔽'),t('Fuse & repair','融合与修复'),t('Verify','验证')];
  const descriptions=[
    t('The first draft gives 4 a probability of 0.27. The target has not seen this draft yet.','第一轮选中 4 的概率只有 0.27。此时还没有提交目标模型。'),
    t('Keep 8, 7, 6. Replace the five tokens from position 3 onward with MASK.','保留 8、7、6。从位置 3 开始，把后面五个 token 换成 MASK。'),
    t('Mix each masked input with its first-pass state. The new draft restores the missing 5.','每个遮蔽位置按本身的概率融合两路输入。第二轮草稿补回了漏掉的 5。'),
    t('<b>4 → 9 tokens.</b> Three matches become eight. The target supplies one more token, the digit 0.','<b>4 → 9 个输出 token。</b>目标模型接受整条修复分支，再补出 0。')];
  $('steps').innerHTML=labels.map((s,i)=>'<button><i>'+(i+1)+'</i>'+s+'</button>').join('');
  let stage=3, timer=0;
  const show=buttons($('steps'),stage,i=>go(i));
  function draw(){
    $('round-art').dataset.stage=stage;
    $('prev').disabled=stage===0;
    $('next').disabled=stage===3;
    $('round-caption').innerHTML=descriptions[stage];
    $('play').innerHTML=timer?t('Ⅱ Pause','Ⅱ 暂停'):t('▶ Play round','▶ 播放一轮');
    show(stage);
  }
  function go(i){
    clearInterval(timer);timer=0;stage=(i+4)%4;draw();
  }
  $('play').onclick=()=>{
    if(timer) return go(stage);
    if(stage===3)stage=0;
    timer=setInterval(()=>{if(stage===2)return go(3);stage++;draw();},2400);
    draw();
  };
  $('prev').onclick=()=>go(stage-1);$('next').onclick=()=>go(stage+1);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer)go(stage);});
  draw();
  // Play once as the reader reaches the example. Manual controls always take precedence.
  if('IntersectionObserver' in window && !reduce.matches) {
    const io=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.intersectionRatio>=.74)) {
        io.disconnect();
        if(!document.hidden && !reduce.matches) $('play').click();
      }
    },{threshold:.74});
    io.observe($('demo'));
    $('demo').addEventListener('pointerdown',()=>io.disconnect(),{once:true});
    $('demo').addEventListener('focusin',()=>io.disconnect(),{once:true});
  }

  let pos=3;
  const values=prob.slice(), slider=$('mix-p');
  $('mix-cells').innerHTML=map((v,i)=>'<button aria-label="'+t('Position ','位置 ')+i+'"><small>i = '+i+'</small><b>'+v+'</b></button>');
  const select=buttons($('mix-cells'),pos,i=>{pos=i;mix();});
  function mix(){
    const p=values[pos], fix=pos<3;
    slider.disabled=fix;
    slider.value=p;
    $('mix-label').textContent=t('Probability','候选概率')+' p'+String.fromCharCode(8320+pos);
    $('mix-p-value').textContent=(p/100).toFixed(2);
    const card=(name,expr,w,cls)=>'<div class="term '+cls+'"><small>'+name+'</small><b>'+expr+'</b><strong>'+w+'</strong></div>';
    const board=$('mix-rail');
    if(fix) board.innerHTML='<div class="terms">'+card(t('Fixed token','固定 token'),D1[pos],t('Keep','保留'),'blue')+'<span>→</span>'+card(t('Shared embedding','共享嵌入'),'E('+D1[pos]+')','100%','blue')+'</div><div class="mixbar"><div style="width:100%"></div></div>';
    else {
      if(!board.querySelector('#coef1'))board.innerHTML='<div class="terms">'+card(t('First hidden state','第一轮隐藏状态'),'H₁','<span id="coef1"></span>','blue')+'<span>+</span>'+card(t('Projected MASK','投影后的 MASK'),'P(RMSNorm(C))','<span id="coef2"></span>','violet')+'</div><div class="mixbar"><div></div></div>';
      $('coef1').textContent=p+'%';$('coef2').textContent=(100-p)+'%';
      board.querySelector('.mixbar div').style.width=p+'%';
    }
    $('mix-caption').textContent=fix?t('This position is fixed. Its embedding enters the second drafter directly. Select a position from 3 to 7 to adjust the mixture.','固定区直接使用 token 嵌入。点选位置 3 到 7 可调混合系数。'):t('Position '+pos+' receives MASK in place of '+D1[pos]+'. Move the slider to change the two coefficients.','位置 '+pos+' 把 '+D1[pos]+' 换成 MASK。拖动滑块可以改变两路系数。');
  }
  slider.oninput=()=>{values[pos]=Number(slider.value);mix();};
  $('reset-mix').onclick=()=>{values.splice(0,8,...prob);pos=3;select(pos);mix();};mix();

  const ks=$('train-k');
  function sample(init=false){
    const k=+ks.value,b=init?3:k===0?0:1+Math.floor(Math.random()*k);
    $('train-k-value').textContent=k;
    $('weights').innerHTML=Array.from({length:16},(_,i)=>{
      const w=i<b?0:Math.exp(-(i-b)/4);
      const label=(i===b&&i===k)?'b=k':i===k?'k':i===b?'b':'';
      return '<div class="'+(i===k?'at-k':'')+'" title="'+i+' · '+w.toFixed(3)+'"><b>'+label+'</b><div><i style="height:'+100*w+'%"></i></div><small>'+i+'</small></div>';
    }).join('');
    $('train-note').textContent=t('Cut b = '+b+'. The weight is 1 at the cut and '+Math.exp(-(k-b)/4).toFixed(3)+' at the first error. No loss before the cut.','切点 b = '+b+'。切点处的权重为 1，真实首错处为 '+Math.exp(-(k-b)/4).toFixed(3)+'。切点之前不计算损失。');
  }
  $('draw-cut').onclick=()=>sample();ks.oninput=()=>sample();sample(true);
})();
