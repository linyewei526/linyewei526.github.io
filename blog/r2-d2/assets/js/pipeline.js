'use strict';
(() => {
  const {$,t,buttons,reduce,example}=R2;
  const box=$('flow'), art=$('flow-art'), play=$('flow-play'), note=$('flow-note');
  // Use exactly the same illustrated block and cut as the opening walkthrough.
  const {first:D1,repaired:D2,probability:prob,cut}=example;
  const labels=t(['Draft','Fuse','Repair','Verify'],['起草','融合','修复','送验']);
  const notes=[
    t('The five layers produce <b>H₁</b>. The shared LM head and Markov decoder give us eight tokens and their probabilities. The first drafter assigns <b>are</b> just 0.27.',
      '五层主干产生 <b>H₁</b>。共享 LM head 和 Markov 解码器给出八个 token 和各自的概率。第一轮对 <b>are</b> 的置信度只有 0.27。'),
    t('At <b>b = 3</b>, keep the embeddings of <b>R2 - D2</b>. Remask the last five tokens. At <b>are</b>, mix 27% of the first state with 73% of the projected mask.',
      '在 <b>b = 3</b> 处切开，保留 <b>R2 - D2</b> 的词嵌入，遮蔽后五个 token。<b>are</b> 这一列混合 27% 的首轮隐藏状态和 73% 的投影后 MASK。'),
    t('Three layers process all eight positions. Starting from <b>D2</b>, Markov decoding generates <b>is good for speculative decoding</b> and leaves the prefix intact.',
      '第二轮的三层依次处理全部八个位置。Markov 解码以 <b>D2</b> 为前一个 token，生成 <b>is good for speculative decoding</b>，保留原前缀。'),
    t('The target checks both drafts in <b>one pass</b>. They share the first three tokens and diverge at <b>are</b> and <b>is</b>. The target accepts all eight tokens on the repaired path and adds a period.',
      '目标模型<b>一次验证</b>两份草稿。它们共享前三个 token，在 <b>are</b> 和 <b>is</b> 处分叉。修复路径的八个 token 全部通过，目标模型再补一个英文句点。')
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
    const mixY=firstEnd+(narrow?66:78), draftH=narrow?35:43, inputH=narrow?39:46;
    const inputY=mixY+draftH+(narrow?6:9), mixEnd=inputY+inputH+5;
    const secondTop=mixEnd+(narrow?57:62), secondEnd=secondTop+headOffset+headH;
    const verifyY=secondEnd+(narrow?76:87), verifyH=narrow?70:84;
    const H=verifyY+verifyH+(narrow?63:3);
    let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><defs>';
    for(const color of ['blue','purple','green','muted']){
      svg+='<marker id="flow-'+color+'" markerWidth="5" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L5 3L0 6Z" fill="var(--'+color+')"/></marker>';
    }
    svg+='</defs>';
    function stack(y,n) {
      const first=n===5, c=first?'blue':'purple', bg=first?'sky':'lilac';
      const title=first?t('First drafter','第一轮起草器'):t('Second drafter','第二轮起草器');
      const sub=first?t('5 layers · 8 tokens','5 层 · 8 个 token'):t('3 layers · 1 repair','3 层 · 1 条修复分支');
      const delta=first?t(113,120):t(136,120);
      let html=txt(0,y-21,title,narrow?15:17,c,650,'start')+
        txt(narrow?right:delta,y-21,sub,fs,'muted',450,narrow?'end':'start');
      const lw=(layersW-(n-1)*gap)/n;
      const tick=first?245:360;
      for(let i=0;i<n;i++){
        const x=i*(lw+gap);
        let cell=rect(x,y,lw,h,9,bg,'stroke="var(--'+c+')" stroke-opacity=".26"')+
          txt(x+lw/2,y+h*.39,'L'+(i+1),fs,c,650);
        const dx=(lw-14)/D1.length;
        for(let k=0;k<D1.length;k++){
          cell+=rect(x+7+k*dx,y+h*.65,dx-1,narrow?6:8,1.1,c,'opacity="'+(first?.48+((i+k*3)%5)/10:k<cut?.33:.92)+'"');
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
    let first=stack(top,5);
    const busY=firstEnd+(narrow?32:39);
    let fusion='';
    // Both taps precede any target verification. H1 leaves the network before the LM head.
    [norm,markov].forEach((x,i)=>{
      first+=trace('M'+x+' '+(firstEnd+1)+'V'+(busY-1),'blue',i?2190:1630,400);
      first+=txt(x+(i?-7:7),firstEnd+(narrow?16:19),i?'D₁, p':'H₁',fs,'blue',600,i?'end':'start');
    });
    first+=rect(0,busY+2,right,narrow?25:28,7,'tile','stroke="var(--line)"');
    first+=txt(8,busY+(narrow?14:16),t(narrow?'Fusion':'Confidence-weighted fusion',narrow?'加权融合':'置信度加权融合')+' · b = '+cut,fs,'ink',600,'start');
    const legend=[[t('Fixed','固定'),'lavender'],['H₁','blue'],[t('Mask','遮蔽'),'purple']];
    legend.forEach(([name,c],i)=>{
      const x=right-(narrow?[166,100,55]:[225,138,74])[i];
      first+=rect(x,busY+(narrow?10:11),10,10,2,c,c==='lavender'?'opacity=".34"':'')+txt(x+14,busY+(narrow?15:16),name,fs-1,'muted',500,'start');
    });
    // Align the word, the remasked input and its state weight in each column.
    const labelW=narrow?21:42, gutter=narrow?2.5:6;
    const weights=narrow?[.76,.66,.76,.99,1.04,1,1.27,1.23]:D1.map(()=>1);
    const unit=(right-labelW-(D1.length-1)*gutter-4)/weights.reduce((a,b)=>a+b);
    let x=labelW;
    first+=txt(0,mixY+draftH/2,'D₁',fs,'blue',650,'start');
    fusion+=txt(0,inputY+inputH/2,'Z₀',fs,'purple',650,'start');
    D1.forEach((word,i)=>{
      if(i===cut){
        x+=4;
        const seam=x-(gutter+4)/2;
        fusion+=wave(path(line(seam,mixY-1,seam,mixEnd-4),'muted','stroke-dasharray="3 4"'),0);
      }
      const w=weights[i]*unit, cx=x+w/2, tokenFS=narrow?Math.min(12.5,w/(word.length*.54+.33)):14.5;
      const tile=rect(x,mixY,w,draftH,5,i===cut?'peach':'sky')+
        txt(cx,mixY+draftH*.31,word,tokenFS,i===cut?'red':'ink',600)+
        txt(cx,mixY+draftH*.74,'.'+prob[i],narrow?10.5:12.5,i===cut?'red':'blue',550);
      first+=wave(tile,2400+i*94,260);
      let cell=rect(x,inputY,w,inputH,5,i<cut?'lavender':'tile',i<cut?'opacity=".34"':'stroke="var(--line)"');
      if(i<cut) {
        cell+=txt(cx,inputY+inputH/2,narrow?word:'E('+word+')',narrow?11.5:13,'ink',600);
      }else{
        const bars=w-(narrow?3:12), left=cx-bars/2, a=bars*prob[i]/100;
        const y=inputY+inputH-(narrow?8:10);
        cell+=txt(cx,inputY+inputH*.25,'MASK',narrow?Math.min(10.5,w/3.1):12,'purple',600)+
          txt(cx,inputY+inputH*.59,prob[i]+':'+(100-prob[i]),narrow?Math.min(11,w/2.95):13,'ink',600)+
          rect(left,y,a,5,1,'blue')+rect(left+a,y,bars-a,5,1,'purple');
      }
      fusion+=wave(cell,170+i*100,400);
      x+=w+gutter;
    });
    const mid=right/2;
    fusion+=trace('M'+mid+' '+(mixEnd-3)+'v'+(narrow?21:26),'purple',1300,370);
    svg+=stage(0,first)+stage(1,fusion);
    const trackY=secondEnd+(narrow?27:31), baseY=secondEnd+(narrow?56:65);
    const prefixW=narrow?W*.22:W*.16, fork=narrow?16:30, branchX=prefixW+fork;
    const pathEnd=narrow?W:W*.72, targetX=pathEnd+fork;
    const x1=prefixW*.28, x2=prefixW*.72, cy=verifyY+verifyH/2, rowH=(verifyH-10)/2;
    const joinY=cy-rowH/2;
    const repaired=trace('M'+markov+' '+secondEnd+'V'+trackY+'H'+x1+'V'+(joinY-3),'purple',2110,800)+
      wave(txt((markov+x1)/2,trackY-11,t('Repaired draft · D₂','修复草稿 · D₂'),fs,'purple',600),2060);
    svg+=stage(2,stack(secondTop,3)+repaired);
    // D1 stays intact. The two paths share only the three tokens before the cut.
    const bypass=trace('M'+right+' '+(firstEnd-headH/2)+'H'+edge+'V'+baseY+'H'+x2+'V'+(joinY-3),'blue',0,890)+
      txt((edge+x2)/2,baseY-11,t('First draft · D₁','首轮草稿 · D₁'),fs,'blue',600);
    let verify=wave(rect(0,joinY,prefixW,rowH,7,'tile','stroke="var(--line)"')+
      txt(prefixW/2,cy,D1.slice(0,cut).join(' '),fs,'ink',650),650);
    const widths=[.81,.99,.81,1.71,1.45], space=narrow?2:5;
    const col=(pathEnd-branchX-(widths.length-1)*space)/widths.reduce((a,b)=>a+b);
    [D1,D2].forEach((tokens,j)=>{
      const y=verifyY+j*(rowH+10), yc=y+rowH/2, c=j?'purple':'blue';
      verify+=wave(path('M'+prefixW+' '+cy+'H'+(prefixW+fork/2)+'V'+yc+'H'+branchX,c),890);
      let left=branchX;
      tokens.slice(cut).forEach((word,i)=>{
        const w=col*widths[i], size=narrow?Math.min(12,w/(word.length*.53+.5)):fs;
        verify+=wave(rect(left,y,w,rowH,narrow?4:7,j?'lilac':'sky')+
          txt(left+w/2,yc,word,size,c,600),1050+i*140);
        left+=w+space;
      });
    });
    const tx=narrow?0:targetX, ty=narrow?verifyY+verifyH+20:verifyY, tw=W-tx, th=narrow?42:verifyH;
    const stem=narrow?'M'+mid+' '+(ty-19)+'V'+(ty-3):line(pathEnd+2,cy,targetX-3,cy);
    verify+=trace(stem,'green',1880,320);
    const target=t('Target · Qwen3-4B','目标模型 · Qwen3-4B');
    const accepted=t('8 + 1 = 9 tokens','8 + 1 = 9 个 token');
    verify+=wave(rect(tx,ty,tw,th,10,'mint','stroke="var(--green)" stroke-opacity=".44"')+
      txt(tx+tw*(narrow?.26:.5),ty+th*(narrow?.5:.33),target,narrow?12.5:16,'green',650)+
      txt(tx+tw*(narrow?.75:.5),ty+th*(narrow?.5:.7),accepted,narrow?12.5:fs,'green',600),2200,500);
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
