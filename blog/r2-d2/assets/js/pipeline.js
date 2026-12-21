'use strict';
(() => {
  const {$,t,buttons,reduce,example}=R2;
  const box=$('flow'), art=$('flow-art'), play=$('flow-play'), note=$('flow-note');
  // Use the unedited example in the cut selector, independently of its slider.
  const p=example.blockProbabilities, {locked,added}=selectMasks(p);
  const cuts=locked.concat(added);
  const labels=t(['Draft','Fuse','Repair','Verify'],['起草','融合','修复','送验']);
  const notes=[
    t('Save <b>H₁</b> after RMSNorm. The shared LM head and Markov decoder produce the first draft <b>D₁</b> and its token probabilities <b>p</b>.',
      '在 RMSNorm 后取出 <b>H₁</b>。共享 LM head 和 Markov 解码器给出第一轮草稿 <b>D₁</b> 与逐位置概率 <b>p</b>。'),
    t('Each row uses a different cut. The fixed prefix takes token embeddings. In each suffix cell, blue shows the weight on <b>H₁</b> and purple the weight on the projected mask.',
      '每行对应一个切点。固定前缀直接用词嵌入。后缀每格的蓝色表示 <b>H₁</b> 的权重，紫色表示投影后 MASK 的权重。'),
    t('The four rows move through <b>three layers together</b>. The same LM head reads the new states. Markov decoding starts at each cut and preserves the earlier tokens.',
      '四行输入合批，依次通过<strong>三层</strong>。共享 LM head 读取新状态，Markov 解码从各自切点开始，切点前的 token 原样保留。'),
    t('Keep the <b>full first draft</b>, merge shared prefixes and select repair nodes within budget. The target checks the resulting tree in <b>one forward pass</b>.',
      '保留<strong>完整首轮草稿</strong>，合并共享前缀，按预算选取修复节点。目标模型只需<strong>一次前向</strong>就能验证整棵树。')
  ];
  const durations=[3600,3500,3600,3800];
  let index=3, playing=false, touched=false, timer=0, deadline=0, remaining=0, effects=[];
  const tabs=$('flow-steps');
  tabs.innerHTML=labels.map((name,i)=>'<button type="button"><i>'+(i+1)+'</i>'+name+'</button>').join('');
  const mark=buttons(tabs,index,i=>seek(i));
  const rect=(x,y,w,h,r,c,extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="var(--'+c+')" '+extra+'/>';
  const txt=(x,y,s,size=14,c='ink',weight=500,anchor='middle',mono=false)=>
    '<text x="'+x+'" y="'+y+'" dy=".34em" text-anchor="'+anchor+'" fill="var(--'+c+')" font-size="'+size+'" font-weight="'+weight+'"'+(mono?' class="flow-symbol"':'')+'>'+s+'</text>';
  const path=(d,c,extra='')=>'<path d="'+d+'" stroke="var(--'+c+')" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none" '+extra+'/>';
  const wire=(d,c,delay,ms=340)=>path(d,c,'data-run="wire" data-delay="'+delay+'" data-ms="'+ms+'" pathLength="1" marker-end="url(#flow-'+c+')"');
  // A moving marker traces long edges while the network itself stays in place.
  const trace=(d,c,delay,ms)=>wire(d,c,delay,ms)+
    '<circle r="4" fill="var(--'+c+')" stroke="var(--panel)" stroke-width="1.6" opacity="0" data-run="travel" data-delay="'+delay+'" data-ms="'+ms+'" style="offset-path:path(\''+d+'\')"/>';
  const wave=(html,delay=0,ms=360)=>'<g class="flow-wave" data-run="pop" data-delay="'+delay+'" data-ms="'+ms+'">'+html+'</g>';
  const stage=(n,html)=>'<g data-flow="'+n+'">'+html+'</g>';
  const line=(x,y,x2,y2)=>'M'+x+' '+y+'L'+x2+' '+y2;
  function diagram(width) {
    const narrow=width<625, W=narrow?Math.max(320,Math.round(width)):Math.max(784,Math.round(width));
    const right=W-(narrow?20:35), edge=W-(narrow?4:7), fs=narrow?12.5:14.5, gap=narrow?12:20;
    const h=narrow?43:57, headH=narrow?34:h;
    const hw=narrow?(right-2*gap)/3:Math.round(right*.132);
    const headsX=right-3*hw-2*gap, norm=headsX+hw/2, markov=right-hw/2;
    const layersW=narrow?right:headsX-gap;
    const headOffset=narrow?h+17:0;
    const top=32, firstEnd=top+headOffset+headH;
    const mixY=firstEnd+(narrow?68:81), stride=narrow?24:29, mixEnd=mixY+stride*4;
    const secondTop=mixEnd+(narrow?57:62), secondEnd=secondTop+headOffset+headH;
    const verifyY=secondEnd+(narrow?78:91), verifyH=narrow?62:75;
    const H=verifyY+verifyH+2;
    let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><defs>';
    for(const color of ['blue','purple','green','muted']){
      svg+='<marker id="flow-'+color+'" markerWidth="5" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3L0 6Z" fill="var(--'+color+')"/></marker>';
    }
    svg+='</defs>';
    function stack(y,n) {
      const first=n===5, c=first?'blue':'purple', bg=first?'sky':'lilac';
      const title=first?t('First drafter','第一轮起草器'):t('Second drafter','第二轮起草器');
      const sub=first?t('5 layers · 16 tokens','5 层 · 16 个 token'):t('3 layers · 4 branches','3 层 · 4 条分支');
      const delta=first?t(113,120):t(136,120);
      let html=txt(0,y-21,title,narrow?15:17,c,650,'start')+
        txt(narrow?right:delta,y-21,sub,fs,'muted',450,narrow?'end':'start');
      const lw=(layersW-(n-1)*gap)/n;
      const tick=first?245:360;
      for(let i=0;i<n;i++){
        const x=i*(lw+gap), rows=first?1:4;
        let cell=rect(x,y,lw,h,9,bg,'stroke="var(--'+c+')" stroke-opacity=".26"')+
          txt(x+lw/2,y+h*(first?.39:.30),'L'+(i+1),fs,c,650);
        // A single lane for First, four simultaneous repair lanes for Second.
        const count=first?6:10, dx=(lw-16)/count;
        for(let j=0;j<rows;j++)for(let k=0;k<count;k++){
          cell+=rect(x+8+k*dx,y+h*(first?.65:.51)+j*(narrow?4.2:5.8),dx-1.25,first?(narrow?6:8):(narrow?2.8:4),1.1,c,'opacity="'+(.48+((i+j+k*3)%5)/10)+'"');
        }
        html+=wave(cell,i*tick);
        if(i<n-1||!narrow)html+=wire(line(x+lw+2,y+h/2,x+lw+gap-3,y+h/2),c,(i+.64)*tick,160);
      }
      const hy=y+headOffset, delay=n*tick;
      if(narrow)html+=trace('M'+markov+' '+(y+h)+'v8H'+norm+'v6',c,delay-80,300);
      ['RMSNorm','LM head','Markov'].forEach((name,i)=>{
        const x=headsX+i*(hw+gap);
        let node=rect(x,hy,hw,headH,9,'tile','stroke="var(--line)"');
        if(narrow)node+=txt(x+hw/2,hy+headH/2,name,fs,'ink',600);
        else node+=txt(x+hw/2,hy+19,name,fs,'ink',600)+
          txt(x+hw/2,hy+39,[first?'H₁':'H₂',t('shared','共享'),t('decode','解码')][i],13,c,500);
        html+=wave(node,delay+i*300+(narrow?200:0));
        if(i<2)html+=wire(line(x+hw+2,hy+headH/2,x+hw+gap-3,hy+headH/2),c,delay+190+i*300+(narrow?200:0),180);
      });
      return html;
    }
    svg+=stage(0,stack(top,5));
    const start=narrow?37:53, pitch=(right-start)/16, bh=stride-7;
    const busY=firstEnd+(narrow?32:39);
    let fusion='';
    // Both taps precede any target verification. H1 leaves the network before the LM head.
    [norm,markov].forEach((x,i)=>{
      fusion+=trace('M'+x+' '+(firstEnd+1)+'V'+(busY-1),'blue',0,440);
      fusion+=txt(x+(i?-7:7),firstEnd+(narrow?16:19),i?'D₁, p':'H₁',fs,'blue',600,i?'end':'start');
    });
    fusion+=rect(0,busY+2,right,narrow?25:28,7,'tile','stroke="var(--line)"');
    fusion+=txt(9,busY+(narrow?14:16),t(narrow?'Fusion':'Confidence-weighted fusion',narrow?'加权融合':'置信度加权融合'),fs,'ink',600,'start');
    const legend=[[t('Fixed','固定'),'lavender'],['H₁','blue'],[t('Mask','遮蔽'),'purple']];
    legend.forEach(([name,c],i)=>{
      const x=right-(narrow?[166,100,55]:[225,138,74])[i];
      fusion+=rect(x,busY+(narrow?10:11),10,10,2,c,c==='lavender'?'opacity=".34"':'')+txt(x+14,busY+(narrow?15:16),name,fs-1,'muted',500,'start');
    });
    cuts.forEach((b,row)=>{
      const y=mixY+row*stride;
      fusion+=wave(txt(0,y+bh/2,'b='+b,fs,'purple',550,'start',true),420+row*45);
      for(let i=0;i<16;i++){
        const x=start+i*pitch, w=pitch-(narrow?2.6:4.8), a=bh*p[i];
        let cell='';
        if(i<b) cell=rect(x,y,w,bh,3,'lavender','opacity=".34"');
        else {
          cell=rect(x,y,w,bh,3,'purple')+rect(x,y,w,a,Math.min(3,a/2),'blue');
          if(a>3)cell+=rect(x,y+a-3,w,3,0,'blue');
        }
        if(!narrow){
          const word=i<b?example.block[i]:'MASK';
          cell+=txt(x+w/2,y+bh/2,word,i<b?12.5:10.5,i<b?'ink':'tile',650);
        }
        fusion+=wave(cell,460+row*45+i*50,340);
      }
      const notch=start+b*pitch-(narrow?1.3:2.4);
      fusion+=wave(path('M'+notch+' '+(y-2)+'v'+(bh+4),'ink'),570+b*50);
    });
    const mid=right/2;
    fusion+=trace('M'+mid+' '+(mixEnd-3)+'v'+(narrow?21:26),'purple',1440,370)+
      wave(txt(mid+10,mixEnd+8,'4 × Z₀',fs,'purple',600,'start'),1450);
    svg+=stage(1,fusion)+stage(2,stack(secondTop,3));

    const pathsW=right*(narrow?.16:.17), forkX=pathsW+gap, forkW=right*(narrow?.19:.25);
    const budgetX=forkX+forkW+gap, budgetW=right*(narrow?.21:.19), targetX=budgetX+budgetW+gap;
    const cy=verifyY+verifyH/2;
    const trackY=secondEnd+(narrow?29:32), baseY=secondEnd+(narrow?59:67);
    // The unmodified first path bypasses all repairs. Both sets meet at the tree.
    const x1=pathsW*.27, x2=pathsW*.73;
    let bypass=trace('M'+right+' '+(firstEnd-headH/2)+'H'+edge+'V'+baseY+'H'+x2+'V'+(verifyY-3),'blue',0,1100);
    bypass+=txt((edge+x2)/2,baseY-11,t('Full first draft · D₁','完整首轮草稿 · D₁'),fs,'blue',600);
    let verify=trace('M'+markov+' '+secondEnd+'V'+trackY+'H'+x1+'V'+(verifyY-3),'purple',0,740);
    verify+=txt((markov+x1)/2,trackY-11,t('Four repairs · 4 × D₂','四条修复分支 · 4 × D₂'),fs,'purple',600);
    verify+=wave(rect(0,verifyY,pathsW,verifyH,10,'tile','stroke="var(--line)"')+
      txt(pathsW/2,cy-9,'5',narrow?19:23,'ink',650)+txt(pathsW/2,cy+12,t('paths','条路径'),fs-1,'muted'),780);
    verify+=wire(line(pathsW+2,cy,forkX-2,cy),'muted',1020,120);
    const dx=(forkW-6)/6, dy=(verifyH-10)/4;
    const node=(i,j,c,delay)=>wave('<circle cx="'+(forkX+3+i*dx)+'" cy="'+(cy+j*dy)+'" r="'+(narrow?2.7:4.3)+'" fill="var(--'+c+')"/>',delay,240);
    verify+=node(0,0,'blue',1050);
    // Miniature trie. Dashed leaves are the tails that do not enter verification.
    const branches=[[0,0,1,0],[1,0,2,-1],[1,0,2,1],[2,-1,3,-1],[2,1,3,1],[3,-1,4,-2],[3,-1,4,0],[3,1,4,1],[4,-2,5,-2],[4,0,5,-1],[4,0,5,0],[4,1,5,1],[4,1,5,2],[5,-2,6,-2],[5,0,6,0],[5,1,6,1],[5,2,6,2]];
    for(const [i,j,k,l] of branches) {
      const delay=1050+k*100, c=l===-2||(k===1)||(k<=3&&l===-1)?'blue':'purple';
      const tail=k===6&&l>0, x=forkX+3+i*dx;
      verify+=wave(path(line(x,cy+j*dy,x+dx,cy+l*dy),tail?'sub':c,tail?'stroke-dasharray="2 3"':'')+
        '<circle cx="'+(x+dx)+'" cy="'+(cy+l*dy)+'" r="'+(narrow?2.6:4)+'" fill="var(--'+(tail?'line':c)+')"/>',delay,240);
    }
    verify+=wire(line(forkX+forkW+2,cy,budgetX-2,cy),'green',1750,150);
    verify+=wave(rect(budgetX,verifyY,budgetW,verifyH,10,'tile','stroke="var(--line)"')+
      txt(budgetX+budgetW/2,cy-9,narrow?'24/32':'24 / 32',narrow?15:20,'ink',650)+
      txt(budgetX+budgetW/2,cy+12,t(narrow?'rows':'tree rows','验证行数'),fs-1,'muted'),1810);
    verify+=wire(line(budgetX+budgetW+2,cy,targetX-2,cy),'green',2110,150);
    verify+=wave(rect(targetX,verifyY,W-targetX,verifyH,10,'mint','stroke="var(--green)" stroke-opacity=".44"')+
      txt((targetX+W)/2,cy-9,narrow?'Qwen3-4B':t('Target · Qwen3-4B','目标模型 · Qwen3-4B'),narrow?13:16,'green',650)+
      txt((targetX+W)/2,cy+12,t(narrow?'Verify once':'One verification pass','一次验证'),fs-1,'green'),2240,540);
    return svg+stage(3,bypass+verify)+'</svg>';
  }
  function display(animate) {
    effects.forEach(a=>a.cancel());
    effects=[];
    mark(index);
    note.innerHTML=notes[index];
    for(const g of art.querySelectorAll('[data-flow]')) {
      const n=Number(g.dataset.flow);
      g.style.opacity=n>index?'.32':'1';
      if(n!==index||!animate||reduce.matches)continue;
      for(const el of g.querySelectorAll('[data-run]')){
        const frames=el.dataset.run==='travel'
          ? [{offsetDistance:'0%',opacity:1},{offsetDistance:'97%',opacity:1},{offsetDistance:'100%',opacity:0}]
          : el.dataset.run==='wire'
          ? [{strokeDasharray:'1 1',strokeDashoffset:1},{strokeDasharray:'1 1',strokeDashoffset:0}]
          : [{opacity:.28,transform:'translateY(-4px)'},{opacity:1,transform:'translateY(0)'}];
        effects.push(el.animate(frames,{duration:+el.dataset.ms,delay:+el.dataset.delay,easing:'ease-out',fill:el.dataset.run==='travel'?'none':'backwards'}));
      }
    }
    play.textContent=playing?t('Ⅱ Pause','Ⅱ 暂停'):remaining?t('▶ Resume','▶ 继续'):index===3?t('↻ Replay','↻ 重播'):t('▶ Play','▶ 播放');
  }
  function schedule(ms) {
    deadline=performance.now()+ms;
    timer=setTimeout(()=>{
      if(index===3){
        playing=false;
        display(false);
        return;
      }
      index++;
      display(true);
      schedule(durations[index]);
    },ms);
  }
  function seek(i){
    touched=true;
    clearTimeout(timer);
    playing=false;
    remaining=0;
    index=(i+4)%4;
    display(true);
  }
  function toggle(){
    touched=true;
    if(playing){
      remaining=Math.max(1,deadline-performance.now());
      clearTimeout(timer);
      effects.forEach(a=>a.pause());
      playing=false;
      play.textContent=t('▶ Resume','▶ 继续');
    }else{
      playing=true;
      if(remaining){
        effects.forEach(a=>a.play());
        play.textContent=t('Ⅱ Pause','Ⅱ 暂停');
        schedule(remaining);
        remaining=0;
      }else{
        if(index===3)index=0;
        display(true);
        schedule(durations[index]);
      }
    }
  }
  play.onclick=toggle;
  $('flow-prev').onclick=()=>seek(index-1);
  $('flow-next').onclick=()=>seek(index+1);
  let drawn=0;
  function fit(){
    if(!art.clientWidth||drawn===art.clientWidth)return;
    drawn=art.clientWidth;
    art.innerHTML=diagram(drawn);
    display(false);
  }
  fit();
  new ResizeObserver(fit).observe(art);
  reduce.addEventListener('change',()=>{if(reduce.matches)seek(3);});
  const visible=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.48)){
      visible.disconnect();
      if(!touched&&!reduce.matches)toggle();
    }
  },{threshold:.48});
  visible.observe(box);
})();
