const secs=[...document.querySelectorAll('.sec')],MAIN=secs.length;
let cur=0,lock=false;

/* ---------- 3D scene ---------- */
const st=[[0,0,30],[-26,-16,8],[8,-38,-12],[38,-28,-34],[28,2,-56],[0,16,-78],[-34,-6,-98],[-44,-44,-30],[62,-46,-56]];
const rolls=[0,.08,-.06,.1,-.08,0,.07,.12,-.1];
let cam,renderer,scene,objs=[],mx=0,my=0;
(function(){
  if(!window.THREE)return;
  const canvas=document.getElementById('bg');
  if(!canvas.getContext('webgl2')&&!canvas.getContext('webgl'))return;
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  scene=new THREE.Scene();scene.fog=new THREE.Fog(0x070b1a,40,140);
  cam=new THREE.PerspectiveCamera(60,1,.1,300);cam.position.set(...st[0]);
  const P=2600,pos=new Float32Array(P*3);
  for(let i=0;i<P;i++){pos[i*3]=(Math.random()-.4)*190-10;pos[i*3+1]=(Math.random()-.7)*120;pos[i*3+2]=40-Math.random()*150}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(g,new THREE.PointsMaterial({size:.24,color:0x5eead4,transparent:true,opacity:.65})));
  function orb(c1){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    const gr=x.createRadialGradient(128,128,0,128,128,128);gr.addColorStop(0,c1);gr.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=gr;x.fillRect(0,0,256,256);return new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.45})}
  const mats=[orb('rgba(94,234,212,.65)'),orb('rgba(167,139,250,.65)')];
  const wf=c=>new THREE.MeshBasicMaterial({color:c,wireframe:true,transparent:true,opacity:.38});
  const geos=[new THREE.TorusKnotGeometry(5.5,1.4,140,16,2,3),new THREE.IcosahedronGeometry(5.5,1),new THREE.OctahedronGeometry(6.5,1),new THREE.TorusGeometry(4.8,1.1,14,48),new THREE.DodecahedronGeometry(5.5,0),new THREE.TorusKnotGeometry(4.8,1.1,120,14,3,5),new THREE.TorusKnotGeometry(4.6,1.1,120,14,2,5),new THREE.IcosahedronGeometry(5.5,0),new THREE.TorusKnotGeometry(4.8,1.2,120,14,3,2)];
  const wide=innerWidth>900;
  st.forEach((s,i)=>{
    const m=new THREE.Mesh(geos[i],wf(i%2?0xa78bfa:0x5eead4));
    m.position.set(s[0]+(wide?16:9),s[1]+(wide?0:-8),s[2]-26);
    if(!wide)m.scale.setScalar(.72);
    scene.add(m);objs.push(m);
    const sp=new THREE.Sprite(mats[i%2]);sp.scale.setScalar(wide?32:22);sp.position.copy(m.position);scene.add(sp);
  });
  function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
  addEventListener('resize',resize);resize();
  addEventListener('mousemove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5});
  const tgt=new THREE.Vector3();
  (function loop(t){
    t*=.001;
    objs.forEach((o,i)=>{o.rotation.x=t*.15*(i%2?-1:1)+i;o.rotation.y=t*.22});
    const s=st[cur];tgt.set(s[0]+mx*4,s[1]-my*3,s[2]);
    cam.position.lerp(tgt,.045);
    cam.rotation.z+=(rolls[cur]-cam.rotation.z)*.04;
    renderer.render(scene,cam);requestAnimationFrame(loop);
  })(0);
})();

/* ---------- Page-by-page storytelling ---------- */
const dots=document.getElementById('dots');
for(let i=0;i<MAIN;i++){const b=document.createElement('b');b.onclick=()=>go(i);b.setAttribute('aria-label',`Go to section ${i+1}`);dots.appendChild(b)}
function go(i){
  if(i<0||i>=secs.length||i===cur||lock)return;
  lock=true;cur=i;render();setTimeout(()=>lock=false,500);
}
let scatterData=null,scatterStarted=false;
function render(){
  secs.forEach((s,i)=>{s.classList.toggle('active',i===cur);s.classList.toggle('run',i===cur)});
  const navSection=cur>=3&&cur<=5?3:cur===6?2:cur===7?1:cur;
  [...dots.children].forEach((d,i)=>d.classList.toggle('on',i===cur));
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',+a.dataset.go===navSection));
  document.getElementById('count').textContent=`0${cur+1} / 0${MAIN}`;
  document.getElementById('hint').style.opacity=cur===MAIN-1?0:1;
  if(cur===4&&scatterData&&!scatterStarted)drawScatter(scatterData);
}
function step(d){if(cur+d>=0&&cur+d<MAIN)go(cur+d)}
document.querySelectorAll('[data-go]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(+a.dataset.go)}));
addEventListener('wheel',e=>{if(matchMedia('(max-width:1024px),(max-height:740px)').matches)return;if(Math.abs(e.deltaY)>12)step(e.deltaY>0?1:-1)},{passive:true});
addEventListener('keydown',e=>{
  if(['ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();step(1)}
  if(['ArrowUp','PageUp'].includes(e.key)){e.preventDefault();step(-1)}
});
let ty=0;
addEventListener('touchstart',e=>ty=e.touches[0].clientY,{passive:true});
addEventListener('touchend',e=>{if(matchMedia('(max-width:1024px),(max-height:740px)').matches)return;const d=ty-e.changedTouches[0].clientY;if(Math.abs(d)>50)step(d>0?1:-1)},{passive:true});

/* ---------- Data-driven charts ---------- */
const NS='http://www.w3.org/2000/svg',COLORS=['#5eead4','#a78bfa','#f0c878'];
function svgEl(tag,attrs={},text=''){
  const node=document.createElementNS(NS,tag);
  Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,value));
  if(text)node.textContent=text;
  return node;
}
function chartSvg(id,label,width=760,height=300){
  const svg=svgEl('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':label});
  document.getElementById(id).replaceChildren(svg);
  return svg;
}
function label(svg,x,y,text,anchor='middle'){
  const node=svgEl('text',{x,y,'text-anchor':anchor,class:'lbl'},text);
  svg.append(node);
  return node;
}
function drawLine(data){
  const values=data.global,svg=chartSvg('line-chart','Annual mathematics research works from 2000 to 2025',760,310);
  const left=92,right=24,top=18,bottom=44,max=Math.max(...values.map(d=>d.works));
  const x=i=>left+i*(760-left-right)/(values.length-1),y=v=>top+(1-v/max)*(310-top-bottom);
  for(let tick=0;tick<=4;tick++){
    const value=max*tick/4,py=y(value);
    svg.append(svgEl('line',{x1:left,x2:760-right,y1:py,y2:py,class:'axis'}));
    label(svg,left-10,py+5,Math.round(value).toLocaleString('en'),'end');
  }
  const points=values.map((d,i)=>`${i?'L':'M'}${x(i)} ${y(d.works)}`).join(' ');
  svg.append(svgEl('path',{d:points,class:'series'}));
  values.forEach((d,i)=>{
    const dot=svgEl('circle',{cx:x(i),cy:y(d.works),r:3.5,class:'series-dot'});
    dot.append(svgEl('title',{},`${d.year}: ${d.works.toLocaleString('en')} works`));svg.append(dot);
    if(i%5===0||i===values.length-1)label(svg,x(i),296,String(d.year));
  });
  label(svg,18,150,'Works').setAttribute('transform','rotate(-90 18 150)');
}
function drawRidge(data){
  const svg=chartSvg('ridge-chart','Ridgeline comparison of annual university publication counts, 2019 to 2025',760,330);
  const left=182,right=28,plot=760-left-right,max=Math.max(...data.universities.flatMap(u=>u.years.map(d=>d.works)));
  const x=year=>left+(year-2019)/6*plot,baseline=index=>68+index*92;
  const legend=document.getElementById('ridge-legend');legend.replaceChildren();
  data.universities.forEach((uni,index)=>{
    const color=COLORS[index%COLORS.length],base=baseline(index),smoothed=[];
    for(let year=2019;year<=2025;year+=.1){
      const value=uni.years.reduce((sum,d)=>sum+d.works*Math.exp(-.5*((year-d.year)/.68)**2),0);
      smoothed.push({year,value});
    }
    const path=smoothed.map((d,i)=>`${i?'L':'M'}${x(d.year)} ${base-d.value/max*58}`).join(' ');
    const area=`${path} L${x(2025)} ${base} L${x(2019)} ${base} Z`;
    svg.append(svgEl('line',{x1:left,x2:760-right,y1:base,y2:base,class:'axis'}));
    svg.append(svgEl('path',{d:area,fill:color,class:'ridge-area'}),svgEl('path',{d:path,stroke:color,class:'ridge-line'}));
    label(svg,left-12,base-5,uni.name,'end');
    uni.years.forEach(d=>{
      const dot=svgEl('circle',{cx:x(d.year),cy:base-d.works/max*58,r:2.5,fill:color});
      dot.append(svgEl('title',{},`${uni.name}, ${d.year}: ${d.works} works`));svg.append(dot);
    });
    const item=document.createElement('span');item.className='legend-item';
    const swatch=document.createElement('i');swatch.className='legend-swatch';swatch.style.backgroundColor=color;
    item.append(swatch,document.createTextNode(uni.name));legend.append(item);
  });
  for(let year=2019;year<=2025;year++)label(svg,x(year),316,String(year));
}
function drawScatter(data){
  if(scatterStarted)return;
  scatterStarted=true;
  const svg=chartSvg('scatter-chart','Scatter plot of mathematics papers by year and number of authors',760,330);
  const left=78,right=28,top=20,bottom=54;
  const groups=data.paper_author_counts;
  const years=groups.map(group=>group.year);
  const minYear=Math.min(...years),maxYear=Math.max(...years);
  const maxAuthors=Math.max(1,...groups.map(group=>group.authors));
  const x=year=>left+(year-minYear+.5)/(maxYear-minYear+1)*(760-left-right);
  const y=authors=>top+(1-Math.log1p(authors)/Math.log1p(maxAuthors))*(330-top-bottom);
  const yearStep=Math.max(1,Math.ceil((maxYear-minYear)/8));
  const authorTicks=[0];
  for(let authors=1;authors<maxAuthors;authors*=10)authorTicks.push(authors);
  authorTicks.push(maxAuthors);
  for(const authors of [...new Set(authorTicks)]){
    const py=y(authors);
    svg.append(svgEl('line',{x1:left,x2:760-right,y1:py,y2:py,class:'axis'}));
    label(svg,left-10,py+5,String(authors),'end');
  }
  for(let year=minYear;year<=maxYear;year+=yearStep){
    if(year!==maxYear&&maxYear-year<2)continue;
    label(svg,x(year),300,String(year));
  }
  if((maxYear-minYear)%yearStep!==0)label(svg,x(maxYear),300,String(maxYear));
  label(svg,18,150,'Authors per paper').setAttribute('transform','rotate(-90 18 150)');
  label(svg,380,322,'Publication year');
  const canvas=document.createElement('canvas');
  canvas.className='scatter-points';
  canvas.setAttribute('aria-hidden','true');
  const pixelRatio=Math.min(window.devicePixelRatio||1,2);
  canvas.width=760*pixelRatio;
  canvas.height=330*pixelRatio;
  document.getElementById('scatter-chart').append(canvas);
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Could not render the paper-level scatter plot.');
  context.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  context.fillStyle='rgba(167,139,250,.32)';
  const jitterStep=.618033988749895;
  let groupIndex=0;
  function drawChunk(){
    const start=performance.now();
    while(groupIndex<groups.length){
      const group=groups[groupIndex++];
      const seed=(group.year*31+group.authors*17)%997;
      const draws=Math.min(group.papers,250);
      const py=y(group.authors)-.65;
      for(let index=0;index<draws;index++){
        const jitter=((index*jitterStep+seed/997)%1)-.5;
        context.fillRect(x(group.year+jitter*.8)-.65,py,1.3,1.3);
      }
      if(performance.now()-start>8)break;
    }
    if(groupIndex<groups.length)requestAnimationFrame(drawChunk);
  }
  requestAnimationFrame(drawChunk);
}
function quantile(values,fraction){
  const position=(values.length-1)*fraction,lower=Math.floor(position),upper=Math.ceil(position);
  return values[lower]+(values[upper]-values[lower])*(position-lower);
}
function drawBoxplot(data){
  const svg=chartSvg('box-chart','Boxplot of annual publication counts by university, 2019 to 2025',760,320);
  const left=76,right=24,top=18,bottom=54,group=(760-left-right)/data.universities.length;
  const max=Math.max(...data.universities.flatMap(u=>u.years.map(d=>d.works)));
  const y=value=>top+(1-value/max)*(320-top-bottom);
  for(let tick=0;tick<=4;tick++){
    const value=max*tick/4,py=y(value);svg.append(svgEl('line',{x1:left,x2:760-right,y1:py,y2:py,class:'axis'}));
    label(svg,left-8,py+4,Math.round(value).toLocaleString('en'),'end');
  }
  data.universities.forEach((uni,index)=>{
    const color=COLORS[index%COLORS.length],values=uni.years.map(d=>d.works).sort((a,b)=>a-b);
    const min=values[0],maxValue=values[values.length-1],q1=quantile(values,.25),median=quantile(values,.5),q3=quantile(values,.75);
    const center=left+group*(index+.5),boxWidth=76;
    svg.append(
      svgEl('line',{x1:center,x2:center,y1:y(maxValue),y2:y(min),stroke:color,class:'whisker'}),
      svgEl('line',{x1:center-15,x2:center+15,y1:y(maxValue),y2:y(maxValue),stroke:color,class:'whisker'}),
      svgEl('line',{x1:center-15,x2:center+15,y1:y(min),y2:y(min),stroke:color,class:'whisker'}),
      svgEl('rect',{x:center-boxWidth/2,y:y(q3),width:boxWidth,height:Math.max(y(q1)-y(q3),1),fill:color,stroke:color,class:'box'}),
      svgEl('line',{x1:center-boxWidth/2,x2:center+boxWidth/2,y1:y(median),y2:y(median),class:'median'})
    );
    const years=uni.years.map(d=>`${d.year}: ${d.works}`).join(', ');
    const name=svgEl('text',{x:center,y:296,'text-anchor':'middle',class:'lbl'},uni.name);
    name.append(svgEl('title',{},`${uni.name} annual works — ${years}`));svg.append(name);
  });
}
function decYear(iso){
  const d=new Date(iso+'T00:00:00Z'),y=d.getUTCFullYear(),start=Date.UTC(y,0,1);
  return y+(d-start)/(Date.UTC(y+1,0,1)-start);
}
function formatDate(iso){
  return new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
}
function drawMillennium(data){
  const W=760,H=340,left=78,right=28,top=24,plotBottom=250,stripY=278,x0=2000,x1=2027;
  const svg=chartSvg('millennium-chart','Timeline of Millennium Prize Problem resolutions and the years between them',W,H);
  const host=document.getElementById('millennium-chart');
  const origin=decYear(data.announcement.date);
  const events=data.events.map(e=>({...e,t:decYear(e.date)})).sort((a,b)=>a.t-b.t);
  let prev=origin;
  events.forEach((e,i)=>{
    e.gap=e.t-prev;
    e.since=i?events[i-1].title:'the announcement of the problems (24 May 2000)';
    prev=e.t;
  });
  const yMax=Math.max(5,Math.ceil(Math.max(...events.map(e=>e.gap))/5)*5);
  const x=t=>left+(t-x0)/(x1-x0)*(W-left-right),y=v=>top+(1-v/yMax)*(plotBottom-top);
  for(let v=0;v<=yMax;v+=5){
    svg.append(svgEl('line',{x1:left,x2:W-right,y1:y(v),y2:y(v),class:'axis'}));
    label(svg,left-10,y(v)+5,String(v),'end');
  }
  const mid=(top+plotBottom)/2;
  label(svg,18,mid,'Years since previous resolution').setAttribute('transform',`rotate(-90 18 ${mid})`);
  svg.append(svgEl('line',{x1:left,x2:W-right,y1:stripY,y2:stripY,class:'axis'}));
  label(svg,left-10,stripY+5,'Resolved','end');
  for(let yr=x0;yr<=2025;yr+=5)label(svg,x(yr),stripY+34,String(yr));

  const tip=document.createElement('div');
  tip.className='mil-tip';tip.setAttribute('role','tooltip');tip.hidden=true;host.append(tip);
  function show(anchor,title,lines){
    tip.replaceChildren();
    const b=document.createElement('b');b.textContent=title;tip.append(b);
    lines.forEach(l=>{const s=document.createElement('span');s.textContent=l;tip.append(s)});
    tip.hidden=false;
    const h=host.getBoundingClientRect(),r=anchor.getBoundingClientRect(),w=tip.offsetWidth;
    tip.style.left=Math.min(Math.max(r.left+r.width/2-h.left,w/2),h.width-w/2)+'px';
    tip.style.top=(r.top-h.top)+'px';
  }
  const hide=()=>{tip.hidden=true};
  function bind(el,anchor,title,lines){
    el.setAttribute('tabindex','0');
    el.setAttribute('aria-label',`${title}. ${lines.join('. ')}`);
    ['mouseenter','focus','click'].forEach(type=>el.addEventListener(type,()=>show(anchor,title,lines)));
    ['mouseleave','blur'].forEach(type=>el.addEventListener(type,hide));
  }
  const info=e=>[
    `Announced ${formatDate(e.date)} · ${e.solver}`,
    e.status==='official'?'Officially solved':'Claimed · under evaluation, no prize awarded',
    `${e.gap.toFixed(1)} years since ${e.since}`,
    e.note
  ];

  events.forEach(e=>svg.append(svgEl('line',{x1:x(e.t),x2:x(e.t),y1:y(e.gap),y2:stripY-9,class:'mil-drop'})));
  svg.append(svgEl('path',{d:events.map((e,i)=>`${i?'L':'M'}${x(e.t)} ${y(e.gap)}`).join(' '),class:'series gap-line'}));
  events.forEach(e=>{
    const dot=svgEl('circle',{cx:x(e.t),cy:y(e.gap),r:5,class:'series-dot mil-pt'});
    svg.append(dot);bind(dot,dot,e.title,info(e));
  });
  const originDot=svgEl('circle',{cx:x(origin),cy:stripY,r:4.5,class:'mil-origin mil-pt'});
  svg.append(originDot);
  bind(originDot,originDot,'Millennium Prize Problems announced',[formatDate(data.announcement.date),data.announcement.label]);
  events.forEach((e,i)=>{
    const tick=svgEl('rect',{x:x(e.t)-2,y:stripY-9,width:4,height:18,rx:1,class:`mil-tick ${e.status}`});
    svg.append(tick);
    const near=Math.min(...events.filter((_,j)=>j!==i).map(o=>Math.abs(x(o.t)-x(e.t))),24);
    const width=Math.max(4,Math.min(12,near-.5));
    const hit=svgEl('rect',{x:x(e.t)-width/2,y:stripY-14,width,height:28,class:'mil-hit'});
    svg.append(hit);bind(hit,tick,e.title,info(e));
  });

  const legend=document.getElementById('millennium-legend');legend.replaceChildren();
  [
    ['width:4px;height:14px;border-radius:1px;background:var(--a)','Officially solved'],
    ['width:4px;height:14px;border-radius:1px;border:2px solid var(--a);box-sizing:border-box','Claimed, under evaluation'],
    ['width:18px;height:3px;border-radius:2px;background:var(--b)','Years since previous resolution']
  ].forEach(([style,text])=>{
    const item=document.createElement('span');item.className='legend-item';
    const swatch=document.createElement('i');swatch.setAttribute('style',style);
    item.append(swatch,document.createTextNode(text));legend.append(item);
  });
}
async function loadMillennium(){
  try{
    const response=await fetch('data/millennium.json');
    if(!response.ok)throw new Error(`Millennium dataset request failed (${response.status}).`);
    const data=await response.json();
    if(!data.announcement||!Array.isArray(data.events)||!data.events.length)throw new Error('The Millennium dataset is incomplete.');
    drawMillennium(data);
  }catch(error){
    const host=document.getElementById('millennium-chart');
    const p=document.createElement('p');p.className='note';p.textContent=error.message;
    host.replaceChildren(p);
  }
}
async function loadData(){
  const status=document.getElementById('data-status');
  try{
    const response=await fetch('data/math_story.json');
    if(!response.ok)throw new Error(`Dataset request failed (${response.status}).`);
    const data=await response.json();
    if(!Array.isArray(data.global)||!Array.isArray(data.paper_author_counts)||!data.paper_author_counts.length||!Array.isArray(data.universities)||data.universities.length!==3)throw new Error('The dataset is missing its global, paper-level, or university series.');
    drawLine(data);drawRidge(data);drawBoxplot(data);
    scatterData=data;
    if(cur===4)drawScatter(data);
    else if('requestIdleCallback'in window)requestIdleCallback(()=>drawScatter(data),{timeout:1500});
    else setTimeout(()=>drawScatter(data),400);
    status.textContent=`OpenAlex data loaded · ${data.metadata.first_year}–${data.metadata.last_complete_year}`;
    status.classList.add('ready');
  }catch(error){
    status.textContent=`${error.message} Run “python download_data.py” from the assignment2 folder and reload.`;
    status.classList.add('error');
  }
}
render();
loadData();
loadMillennium();
