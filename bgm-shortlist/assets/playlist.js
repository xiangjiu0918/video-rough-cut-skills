const $ = selector => document.querySelector(selector);
const groups = globalThis.bgmPlaylist?.groups || [];
const template = id => $(id).content.firstElementChild.cloneNode(true);
let timer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $('#toast').hidden = true, 3200);
}

// Draw local artwork so opening a playlist needs no external image service.
function landscape(canvas, index) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const hero = !index;
  const colors = [
    ['#f6eddc','#f4bf8c','#eb6738','#e4a979','#bc7857','#805348','#403d36','#222e2b'],
    ['#ffdfaa','#f99652','#fff1ba','#ea8341','#bb5031','#88332c','#4d282b','#281f28'],
    ['#c6dfe4','#ffe4ba','#fff6ce','#91b1b6','#608b99','#396375','#254254','#102e39'],
    ['#ecdfb6','#ded89e','#fff5d1','#abaf83','#738963','#47665a','#26423b','#152c29']
  ][hero ? 0 : 1+(index-1)%3];
  let seed = 135+index*179;
  const rand = () => (seed = seed*16807%2147483647)/2147483647;
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,colors[0]);sky.addColorStop(1,colors[1]);
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=colors[2];ctx.beginPath();
  const radius = h * (hero ? .205 : .135);
  const stretch = hero ? (canvas.clientHeight / canvas.clientWidth) * (w / h) : 1;
  ctx.ellipse(w * (hero ? .733 : .34 + rand()*.34), h*.36, radius, radius/stretch, 0, 0, Math.PI*2);ctx.fill();
  for(let layer=0;layer<5;layer++){
    ctx.fillStyle=colors[layer+3];
    let drift=0;
    const phase=rand()*10;
    for(let x=0;x<w;x++){
      const t=x/w;
      drift=drift*.97+(rand()-.5)*.012;
      const ridge=.49+layer*.127 + .082*Math.sin(16*t+phase)+.034*Math.sin(31*t+phase)+.018*Math.sin(77*t+phase)+drift;
      const y=Math.round(h*(ridge-(hero ? Math.max(0,t-.74)*1.65 : 0)));
      ctx.fillRect(x,y,1,h);
      if(layer>=3 && rand()<.28){
        const size=h*(.012+rand()**3*(layer===4?.23:.07));
        for(let k=0;k<18;k++){
          const a=(rand()+.25)*k*size*.007;
          ctx.fillRect(x-a,y-size+k*size/17,a*2+1,size/12+1);
        }
      }
    }
  }
  if(hero){
    const fade=ctx.createLinearGradient(0,0,w*.68,0);
    fade.addColorStop(0,'#f6eddc');fade.addColorStop(.43,'#f6eddcfa');fade.addColorStop(1,'#f6eddc00');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#44352b';ctx.lineWidth=2.6;
    for(const [x,y,s] of [[.596,.30,15],[.621,.23,11],[.638,.31,8],[.574,.26,7],[.655,.2,6]]){
      ctx.beginPath();ctx.moveTo(x*w-s,y*h-s*.35);ctx.quadraticCurveTo(x*w-s*.4,y*h-s*.35,x*w,y*h+s*.22);
      ctx.quadraticCurveTo(x*w+s*.4,y*h-s*.5,x*w+s,y*h-s*.6);ctx.stroke();
    }
  }
  const img=ctx.getImageData(0,0,w,h);
  for(let i=0;i<img.data.length;i+=4){
    const noise=(rand()-.5)*24;
    for(let j=0;j<3;j++)img.data[i+j]+=noise;
  }
  ctx.putImageData(img,0,0);
}

// Keep the illustration in place until the photo has loaded successfully.
function artwork(canvas, index, url) {
  const observer = index ? null : new ResizeObserver(() => landscape(canvas, 0));
  if (observer) observer.observe(canvas);
  else landscape(canvas, index);

  if (!url) return;
  const image = new Image();
  image.alt = '';
  image.className = canvas.className;
  image.referrerPolicy = 'no-referrer';
  image.onload = () => {
    observer?.disconnect();
    canvas.replaceWith(image);
  };
  image.src = url;
}

function player(row,track,index){
  const audio=row.querySelector('audio'), play=row.querySelector('button');
  const slider=row.querySelector('[type=range]'), duration=row.querySelector('.duration');
  const canvas=row.querySelector('.bar canvas'), ctx=canvas.getContext('2d');
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  // Decorative progress ticks, independent of the audio stream.
  function progress(){
    const ratio=audio.duration ? audio.currentTime/audio.duration : 0;
    slider.value=ratio*1000;
    duration.textContent=audio.currentTime ? clock(audio.currentTime) : audio.duration ? clock(audio.duration) : track.duration;
    slider.setAttribute('aria-valuetext',clock(audio.currentTime)+' / '+(audio.duration?clock(audio.duration):track.duration));
    ctx.clearRect(0,0,800,80);
    const n=Math.max(24,Math.round(canvas.clientWidth/4));
    for(let i=0;i<n;i++){
      const h=9+Math.abs(Math.sin(i*.14+index)*25+Math.cos(i*.31)*12)+22*Math.abs(Math.sin(i*17+index));
      ctx.fillStyle=i/n<ratio?'#dc572a':'#b7bcb5';
      ctx.fillRect(i*800/n,40-h/2,420/n,h);
    }
  }
  new ResizeObserver(progress).observe(canvas);
  function state(){
    play.classList.toggle('active',!audio.paused);
    play.setAttribute('aria-label',(audio.paused?'播放 ':'暂停 ')+track.title);
    play.querySelector('path').setAttribute('d',audio.paused?'M6 4L20 12 6 20Z':'M6 5h4v14H6zM14 5h4v14h-4z');
  }
  state();
  play.onclick=async()=>{
    if(!audio.paused)return audio.pause();
    try{await audio.play()}catch(e){if(e.name!=='AbortError')toast('无法播放，请检查网络或打开曲库来源')}
  };
  audio.onplay=()=>{
    document.querySelectorAll('audio').forEach(a=>{if(a!==audio)a.pause()});
    state();
  };
  audio.onpause=state;
  audio.ontimeupdate=audio.onloadedmetadata=progress;
  slider.setAttribute('aria-label','调整播放进度 '+track.title);
  slider.oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*slider.value/1000};
  audio.src=track.audioUrl;
}

const sections=[];
const tabs=[];
function activate(index){
  sections.forEach((section,i)=>{
    section.hidden=i!==index;
    tabs[i].setAttribute('aria-pressed',i===index);
    if(section.hidden)section.querySelectorAll('audio').forEach(a=>a.pause());
  });
  tabs[index].scrollIntoView({block:'nearest',inline:'nearest'});
}
function update(){
  let count=0;
  sections.forEach((section,i)=>{
    const selected=section.querySelector(':checked');
    if(selected)count++;
    tabs[i].querySelector('small').textContent=selected?'✓':String(i+1).padStart(2,'0');
  });
  $('#count').textContent='已选 '+count+' / '+groups.length;
}
function addGroup(group,i){
  const section=template('#section'), tab=document.createElement('button');
  const id=group.id||'group-'+(i+1);
  section.dataset.id=id;
  tab.append(document.createElement('small'),group.title);
  tab.onclick=()=>activate(i);
  $('nav').append(tab);
  tabs.push(tab);
  section.querySelector('time').textContent=group.timeRange||'';
  section.querySelector('time').hidden=!group.timeRange;
  section.querySelector('h2 span').textContent=group.role||group.title;
  section.querySelector('p').textContent=[group.soundContext,group.criteria].filter(Boolean).join(' ');
  section.querySelector('input').name='choice-'+id;
  group.tracks.forEach((track,j)=>{
    const row=template('#track');
    artwork(row.querySelector('.cover'), j+1+i, track.coverUrl);
    row.querySelector('h3').textContent=track.title;
    row.querySelector('p').textContent=track.artist||track.source;
    row.querySelector('details p').textContent=[track.reason,track.use].filter(Boolean).join(' ');
    const [origin,license,download]=row.querySelectorAll('a');
    origin.href=track.sourceUrl;
    origin.textContent=track.source+' ↗';
    license.href=track.licenseUrl;
    license.textContent=track.license+' ↗';
    download.href='/download/'+encodeURIComponent(track.id);
    download.download=track.fileName;
    download.title='下载 '+track.title;
    download.setAttribute('aria-label',download.title);
    const choice=row.querySelector('.pick input');
    choice.name='choice-'+id;
    choice.value=track.id;
    choice.setAttribute('aria-label','选择 '+track.title);
    player(row,track,j+i);
    section.append(row);
  });
  section.onchange=e=>{if(e.target.type==='radio'){section.dataset.edited='true';update()}};
  sections.push(section);
  $('#groups').append(section);
}
async function restore(){
  try{
    const saved=await (await fetch('/selection',{cache:'no-store'})).json();
    for(const choice of saved.choices){
      const section=sections.find(s=>s.dataset.id===choice.groupId);
      if(!section||section.dataset.edited)continue;
      const input=[...section.querySelectorAll('[type=radio]')].find(r=>r.value===(choice.trackId??'none'));
      if(input)input.checked=true;
    }
    update();
  }catch{toast('未能读取已保存的选择')}
}
$('#save').onclick=async()=>{
  const choices=sections.map(section=>{
    const value=section.querySelector(':checked')?.value;
    return {groupId:section.dataset.id,trackId:value==='none'?null:value};
  });
  const missing=choices.findIndex(c=>c.trackId===undefined);
  if(missing>=0){
    activate(missing);
    return toast('请为该段选择声音，或仅保留原声');
  }
  $('#save').disabled=true;
  try{
    const result=await fetch('/selection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({choices})});
    if(!result.ok)throw Error();
    toast('选择已保存');
  }catch{toast('保存失败，请检查本地试听服务')}
  finally{$('#save').disabled=false}
};
artwork($('.hero canvas'), 0, globalThis.bgmPlaylist?.bannerUrl);
if(groups.length){
  document.title=$('h1').textContent=globalThis.bgmPlaylist.title||'声音方案试听单';
  $('.meta').textContent=groups.length+' 个段落　 /　 '+groups.reduce((n,g)=>n+g.tracks.length,0)+' 个候选';
  groups.forEach(addGroup);
  activate(0);
  update();
  restore();
}else{
  $('#save').disabled=true;
  $('#groups').textContent='暂无候选，请检查曲目列表。';
}
