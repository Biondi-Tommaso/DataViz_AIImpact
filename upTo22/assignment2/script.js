const secs=[...document.querySelectorAll('.sec')],MAIN=secs.length;
let cur=0,lock=false;

/* ---------- 3D scene ---------- */
const st=[[0,0,30],[-26,-16,8],[8,-38,-12],[38,-28,-34],[28,2,-56],[0,16,-78],[-44,-44,-30],[62,-46,-56]];
const rolls=[0,.08,-.06,.1,-.08,0,.12,-.1];
let cam,renderer,scene,objs=[],sprites=[],mx=0,my=0;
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
  const geos=[new THREE.TorusKnotGeometry(5.5,1.4,140,16,2,3),new THREE.IcosahedronGeometry(5.5,1),new THREE.OctahedronGeometry(6.5,1),new THREE.TorusGeometry(4.8,1.1,14,48),new THREE.DodecahedronGeometry(5.5,0),new THREE.TorusKnotGeometry(4.8,1.1,120,14,3,5),new THREE.IcosahedronGeometry(5.5,0),new THREE.TorusKnotGeometry(4.8,1.2,120,14,3,2)];
  const wide=innerWidth>900;
  st.forEach((s,i)=>{
    const m=new THREE.Mesh(geos[i],wf(i%2?0xa78bfa:0x5eead4));
    m.position.set(s[0]+(wide?16:9),s[1]+(wide?0:-8),s[2]-26);
    if(!wide)m.scale.setScalar(.72);
    scene.add(m);objs.push(m);
    const sp=new THREE.Sprite(mats[i%2]);sp.scale.setScalar(wide?32:22);sp.position.copy(m.position);scene.add(sp);sprites.push(sp);
  });
  function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
  addEventListener('resize',resize);resize();
  addEventListener('mousemove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5});
  const tgt=new THREE.Vector3();
  (function loop(t){
    t*=.001;
    objs.forEach((o,i)=>{o.rotation.x=t*.15*(i%2?-1:1)+i;o.rotation.y=t*.22});
    const hideSmall=cur===2;if(objs[6])objs[6].visible=!hideSmall;if(sprites[6])sprites[6].visible=!hideSmall;
    const s=st[cur];tgt.set(s[0]+mx*4,s[1]-my*3,s[2]);
    cam.position.lerp(tgt,.03);
    cam.rotation.z+=(rolls[cur]-cam.rotation.z)*.04;
    renderer.render(scene,cam);requestAnimationFrame(loop);
  })(0);
})();

/* ---------- Page-by-page storytelling ---------- */
const dots=document.getElementById('dots');
for(let i=0;i<MAIN;i++){const b=document.createElement('b');b.onclick=()=>go(i);b.setAttribute('aria-label',`Go to section ${i+1}`);dots.appendChild(b)}
function go(i){
  if(i<0||i>=secs.length||i===cur||lock)return;
  lock=true;cur=i;render();setTimeout(()=>lock=false,900);
}
let scatterData=null,scatterStarted=false;
function render(){
  secs.forEach((s,i)=>{s.classList.toggle('active',i===cur);s.classList.toggle('run',i===cur)});
  const navSection=cur>=3&&cur<=5?3:cur===6?1:cur;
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
  const values=data.global,firstYear=values[0]?.year??2000,lastYear=values[values.length-1]?.year??2026;
  const svg=chartSvg('line-chart',`Annual mathematics research works from ${firstYear} to ${lastYear}`,760,310);
  const left=92,right=28,top=18,bottom=44,max=Math.max(...values.map(d=>d.works));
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
    if((i%5===0&&values.length-1-i>=3)||i===values.length-1)label(svg,x(i),296,String(d.year));
  });
  label(svg,18,150,'Works').setAttribute('transform','rotate(-90 18 150)');
}
function drawRidge(data){
  const allYears=data.universities.flatMap(u=>u.years.map(d=>d.year));
  const minYear=Math.min(...allYears),maxYear=Math.max(...allYears);
  const svg=chartSvg('ridge-chart',`Ridgeline comparison of annual university publication counts, ${minYear} to ${maxYear}`,760,330);
  const left=182,right=30,plot=760-left-right,max=Math.max(...data.universities.flatMap(u=>u.years.map(d=>d.works)));
  const x=year=>left+(year-minYear)/Math.max(1,maxYear-minYear)*plot,baseline=index=>68+index*92;
  const legend=document.getElementById('ridge-legend');legend.replaceChildren();
  data.universities.forEach((uni,index)=>{
    const color=COLORS[index%COLORS.length],base=baseline(index),smoothed=[];
    for(let year=minYear;year<=maxYear+.001;year+=.1){
      const value=uni.years.reduce((sum,d)=>sum+d.works*Math.exp(-.5*((year-d.year)/.68)**2),0);
      smoothed.push({year:Math.min(year,maxYear),value});
    }
    const path=smoothed.map((d,i)=>`${i?'L':'M'}${x(d.year)} ${base-d.value/max*58}`).join(' ');
    const area=`${path} L${x(maxYear)} ${base} L${x(minYear)} ${base} Z`;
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
  for(let year=minYear;year<=maxYear;year++)label(svg,x(year),316,String(year));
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
    if(year!==maxYear&&maxYear-year<3)continue;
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
  const allYears=data.universities.flatMap(u=>u.years.map(d=>d.year));
  const minYear=Math.min(...allYears),maxYear=Math.max(...allYears);
  const svg=chartSvg('box-chart',`Boxplot of annual publication counts by university, ${minYear} to ${maxYear}`,760,320);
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
