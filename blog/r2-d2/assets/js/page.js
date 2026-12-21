'use strict';
window.R2 = (() => {
  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const cn = root.lang === 'zh-CN';
  const t = (en, zh) => cn ? zh : en;
  const buttons = (el, index, handler) => {
    const items = Array.from(el.querySelectorAll('button'));
    function show(i) {
      items.forEach((item,j) => item.setAttribute('aria-pressed', String(i === j)));
    }
    show(index);
    items.forEach((item,i) => item.onclick = () => {show(i);handler(i);});
    return show;
  };
  const prefersDark = matchMedia('(prefers-color-scheme: dark)');
  function themeChange() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : prefersDark.matches;
    root.classList.toggle('dark', dark);
    $('theme').setAttribute('aria-label',dark?t('Use light theme','切换到浅色'):t('Use dark theme','切换到深色'));
  }
  themeChange();
  prefersDark.addEventListener('change',themeChange);
  $('theme').onclick = () => {
    root.dataset.theme = root.classList.contains('dark') ? 'light' : 'dark';
    try {localStorage.setItem('theme',root.dataset.theme);} catch (_) {}
    themeChange();
  };
  // Language switches retain the section, including on a static file preview.
  const lang = document.querySelector('.lang'), alt = lang.getAttribute('href');
  const anchors = [...document.querySelectorAll('.sections a,nav .cite')];
  const reverse = anchors.slice().reverse();
  const file = location.protocol === 'file:';
  if (file) document.querySelectorAll('.back,footer a:first-child').forEach(a => a.href+='index.html');
  let queued = false;
  function activeSection() {
    queued = false;
    const current = reverse.find(a => $(a.hash.slice(1)).getBoundingClientRect().top <= 140);
    let section = current?.hash || '';
    if ($('references').getBoundingClientRect().top <= 140) section = '#references';
    // A short citation section may never reach the top of the viewport.
    if ($('citation').getBoundingClientRect().top <= 140 ||
        window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) section = '#citation';
    anchors.forEach(a => {
      if (a.hash === section) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
    // Keep the selected reference when switching languages.
    const target = document.querySelector(':target:is(.refs li, sup.ref a)');
    const box = target?.getBoundingClientRect();
    const hash = box && box.top < innerHeight && box.bottom > 90 ? '#'+target.id : section;
    lang.setAttribute('href', alt + (file?'index.html':'') + hash);
  }
  activeSection();
  window.addEventListener('hashchange',activeSection);
  window.addEventListener('scroll',()=>{if(!queued) requestAnimationFrame(activeSection);queued=true;},{passive:true});
  $('copy').onclick=async()=>{
    let copied = false;
    try {await navigator.clipboard.writeText($('bib').textContent);copied=true;}catch(_){
      const r=document.createRange(); r.selectNodeContents($('bib'));
      const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
      try {copied=document.execCommand('copy');}catch(_){}
    }
    $('copy-label').textContent=copied?t('Copied','已复制'):t('Select and copy','选中后复制');
    setTimeout(()=>$('copy-label').textContent=t('Copy','复制'),2100);
  };
  const key = (color,name)=>'<span><i style="background:var(--'+color+')"></i>'+name+'</span>';
  // The diagrams use whitespace-separated units, independent of model tokenization.
  const example = {
    first: 'R2 - D2 are good with hidden states'.split(' '),
    repaired: 'R2 - D2 is good for speculative decoding'.split(' '),
    probability: [99,98,94,27,88,54,36,44],
    continuation: '. It can edit a draft in place'.split(' '),
    cut: 3
  };
  example.block = example.first.concat(example.continuation);
  return {$,cn,t,buttons,key,example,reduce:matchMedia('(prefers-reduced-motion: reduce)')};
})();
