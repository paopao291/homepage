
const face=getComputedStyle(document.documentElement).getPropertyValue('--type').trim()
document.fonts.load('400 22px "Pigment JP"','プロダクト').catch(()=>{})
const P=1,{sin,cos,PI,pow,exp}=Math,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>cl(x)**2*(3-2*cl(x)),tau=PI*2;

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],app=$('#app'),modal=$('dialog'),pad=n=>String(n).padStart(2,'0'),yen=n=>'¥'+n.toLocaleString('ja-JP'),groups=['2026 SS','2026 AW','All Objects'],brands=['','System Store','Object Archive','DEEP SPACE','OS / PRODUCT SYSTEM','Memory Store','Object Store'],ids=models.map((_,i)=>i),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let page,group=2,sel=0,bag={},c,frame=0,mouse=[0,0],last=0
const count=()=>Object.values(bag).reduce((a,b)=>a+b,0),total=()=>Object.keys(bag).reduce((a,i)=>a+price[i]*bag[i],0),startPage=[1,6].includes(P)?'home':P===5?'cards':'shop'
function draw(el,i,t=0,size=256,spin=false,vertical=0){
 if(!el)return
 if(el.width!==size)el.width=el.height=size
 let ctx=el.getContext('2d');ctx.clearRect(0,0,size,size);ctx.drawImage(raster(models[i],t,size,spin,vertical),0,0)
}
function openBox(title,html){
 modal.innerHTML='<div class="panel"><div class="bar"><small>'+title+'</small><button aria-label="'+tr('閉じる','Close')+'" onclick="modal.close()">×</button></div>'+html+'</div>'
 if(!modal.open)modal.showModal();modal.scrollTop=0
 updateCount()
}
function change(i,n){
 if(sold.has(+i))return
 const scroll=modal.open?modal.scrollTop:0
 bag[i]=(bag[i]||0)+n
 if(!bag[i])delete bag[i]
 cart()
 modal.scrollTop=scroll
}
function cart(review=false){
 const rows=Object.keys(bag).map(i=>`<div class="row"><canvas data-row="${i}"></canvas><span class="item-name">${itemName(i)}</span><b>${yen(price[i]*bag[i])}</b><span class="quantity">${review?' × '+bag[i]:`<button aria-label="${tr('減らす','Decrease')}" onclick="change(${i},-1)">−</button>${bag[i]}<button aria-label="${tr('増やす','Increase')}" onclick="change(${i},1)">＋</button>`}</span></div>`).join('')
 const more=tr('買い物を続ける','Continue shopping')
 const label=tr('カート','Cart')
 openBox(label+'　/　'+pad(count()),!rows?
 `<h2>${tr('カートは空です','Your cart is empty')}</h2><button class="cta" onclick="modal.close()">${more}</button>`:
 `<h2>${review?tr('注文内容の確認','Review order'):label}</h2>${rows}
 <p class="total">${tr('合計（税込）','Total incl. tax')} <strong>${yen(total())}</strong></p>
 <small>${demoNotice()}</small>
 <button class="cta" onclick="${review?'done()':'cart(true)'}">${review?tr('デモ決済する','Pay in demo')+'　'+yen(total()):tr('注文内容を確認する','Checkout')}</button>
 <button onclick="${review?'cart()':'modal.close()'}">${review?tr('カートに戻る','Back to cart'):more}</button>`)
 all('[data-row]').forEach(e=>draw(e,+e.dataset.row))
}
function updateCount(){
 $('#qty').textContent=pad(count())
 $('#basket').setAttribute('aria-label',tr('カート','Cart')+' '+count())
}
function demoNotice(){return tr('デモ決済です。請求や商品の発送はありません。','Demo checkout only. No charge or shipment.')}
function done(){
 if(!count())return
 const amount=yen(total())
 bag={}
 openBox('pig:ment',`<h2>${tr('デモ決済が完了しました','Demo payment complete')}</h2><p>${tr('合計（税込）','Total incl. tax')}　${amount}</p><small>${demoNotice()}</small><button class="cta" onclick="modal.close();reloadProducts()">${tr('一覧に戻る','Return to products')}</button>`)
}
const mailLink='<a class="email" href="mailto:pigmentarchives26@gmail.com">pigmentarchives26@gmail.com</a>'
function contact(){
 openBox('pig:ment archives',`<h2>${$('#contactLink').textContent}</h2><p>${tr('商品やプロジェクトについてのお問い合わせは、こちらのメールアドレスまで。商品については、商品名もお知らせください。','For product questions or project enquiries, email us below. If you’re asking about an item, please include its name.')}</p>${mailLink}`)
}
function privacy(){
 openBox('pig:ment archives',`<h2>${$('#policyLink').textContent}</h2>
 <p>${tr('このサイトはデモストアです。カートはページを閉じるか再読み込みすると消えます。決済情報や配送先の入力はなく、注文は送信されません。','This is a demo store. Reloading or closing the page clears your cart. We don’t collect payment or shipping details or submit orders.')}</p>
 <p>${tr('言語、テーマ、時刻の地域、画面、音の設定はブラウザに保存します。ブラウザのサイトデータを消去すると初期化できます。','Your browser saves your language, theme, time zone, screen and sound preferences. Clear site data in your browser to reset them.')}</p>
 <p>${tr('サイトの配信事業者が、運用やセキュリティのためにIPアドレスなどのアクセス情報を処理する場合があります。','Our hosting provider may process technical data such as your IP address to operate and secure the site.')}</p>
 <p>${tr('メールでいただいた連絡先と内容は、お問い合わせへの対応に使用します。個人情報に関するご相談もこちらまで。','We use your email address and message to respond to your enquiry. For privacy questions, contact us at')}</p>${mailLink}`)
}
function goHome(){
 if(returning)return
 drag=null;focused=false;styleOf(type);scrollTo(0,0);point(sel,false);home()
}
function reloadProducts(){
 if(returning)return
 if(focused)return back()
 point(0,false);scrollTo(0,0)
 if(!reduced)all('.object').forEach((el,i)=>{
  el.getAnimations().forEach(a=>a.cancel())
  el.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:370,delay:22*i,fill:'backwards',easing:'ease-out'})
 })
}
modal.onclick=e=>{if(e.target===modal)modal.close()}
let seed=452,random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
function layer(n){let a=document.createElement('canvas');a.width=a.height=n;return a}
function paint(x,y,r,col,a=1){c.save();c.globalAlpha*=cl(a);let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.32,col+'83');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()}
function poly(ps,fill){c.beginPath();ps.forEach(p=>c.lineTo(...p));c.closePath();c.fillStyle=fill;c.fill()}
let fog=layer(768),fc=fog.getContext('2d')
for(let n of [5,10,20,40,80,160,320]){
 let a=layer(n),d=a.getContext('2d'),b=d.createImageData(n,n)
 for(let i=0;i<b.data.length;i+=4){let v=random()*255;b.data.set([v,v,v,255],i)}
 d.putImageData(b,0,0);fc.globalAlpha=(5/n)**.66;fc.drawImage(a,0,0,768,768)
}
let data=fc.getImageData(0,0,768,768)
for(let i=0;i<data.data.length;i+=4){let x=i/4%768-384,y=Math.floor(i/3072)-384,k=cl((data.data[i]-45)/150)**2*exp(-(x*x+y*y*1.35)/43000);data.data.set([50*k,94*k,225*k,255],i)}
fc.putImageData(data,0,0)
let towers=[]
for(let i=-7;i<=7;i++)for(let j=-6;j<=6;j++)if(random()<.37&&(i||j))towers.push([i*57,j*57,random()**2*142+9,random()])
towers.sort((a,b)=>Math.hypot(b[0],b[1])-Math.hypot(a[0],a[1]))
let dust=Array.from({length:750},()=>[random()*880-440,random()*640-320,random()])
function field(t){
 let rush=cl((t-4.15)/2.15)**3,zoom=.89+.045*t+rush*3,rot=-.52+t*.095+rush*.68
 let fade=c.globalAlpha;c.save();c.translate(298+22*rush,219);c.rotate(rot);c.scale(zoom,zoom)
 c.globalCompositeOperation='lighter'
 for(let i of [-1,1]){c.save();c.rotate(t*i*.047);c.globalAlpha=i==1?.85:.59;c.drawImage(fog,-420+i*40,-384,806,768);c.restore()}
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
 for(let [x,y,h,k] of towers){
 let z=450-350*rush;if(h>=z-8)continue
 let face=s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[(x+u*13)*s,(y+v*13)*s])
 let a=face(1),b=face(z/(z-h))
 c.globalAlpha=cl(1-Math.hypot(x,y)/405)*(.35+.62*k)
 for(let i of [x>0?3:1,y>0?0:2]){let j=(i+1)%4,g=c.createLinearGradient(...a[i],...b[i]);g.addColorStop(0,'#0c164400');g.addColorStop(1,i%2?'#06091a':'#343e60');poly([a[i],a[j],b[j],b[i]],g)}
 c.globalAlpha*=.35+k*.6;poly(b,k>.86?'#afb8d1':k>.64?'#444965':'#121832')
 }
 c.globalCompositeOperation='lighter'
 for(let [x,y,k] of dust){c.globalAlpha=k*.24;c.fillStyle='#b0cdff';c.fillRect(x,y,k*1.5,k*1.5)}
 c.restore()
 c.save();c.globalCompositeOperation='lighter'
 ;['#5682ff','#ff3745','#55fc68','#db69ff'].forEach((color,i)=>{
 for(let j=45;j>=0;j--){let u=t-j*.008,ang=u*(1.24+i*.12)+i*1.65,r=(1-.86*ease((u-4)/1.8))*(178+65*sin(u*1.52+i)),x=317+cos(ang)*r,y=229+r*.64*sin(ang*1.39+i)
 paint(x,y,2.2,color,(1-j/46)*.42)
 if(!j){paint(x,y,23,color,.42);paint(x,y,6,color);paint(x,y,2.8,'#ffffff')}}
 });c.restore()
 let v=c.createRadialGradient(320,226,80,320,226,326);v.addColorStop(0,'#00000000');v.addColorStop(1,'black');c.fillStyle=v;c.fillRect(0,0,640,480)
 c.globalAlpha=1-fade;c.fillStyle="black";c.fillRect(0,0,640,480)
}
const mark=document.createElement('canvas');mark.width=768;mark.height=576
const ink=mark.getContext('2d');ink.scale(1.2,1.2)
function wordmark(t){
 if(t<=1.82||t>=4.85)return
 const c=ink;c.clearRect(0,0,640,480)
 c.save();c.globalAlpha=ease((t-1.82)/.73)*ease((4.85-t)/.6)
 c.shadowColor='black';c.shadowBlur=6;c.lineWidth=3.6;c.textAlign='center';c.translate(320,232);c.scale(prefs.wide?.75:1,1)
 c.font='600 28px '+face;c.lineWidth=2;c.strokeText('pig:ment',0,9);c.fillStyle='white';c.fillText('pig:ment',0,9)
 c.restore()
}
function raster(m,t,N,spin=false,vertical=0){
 let a=layer(N),d=a.getContext('2d'),im=d.createImageData(N,N),z=new Float32Array(N*N).fill(Infinity),r=spin?t:.59*sin(t*1.6),co=cos(r),si=sin(r)
 let points=m.pts.map(([x,y,w,u,v,nx,ny,nz,R,G,B])=>{
  let X=x*co+w*si,Z=w*co-x*si,Y=y*cos(.16+vertical)-Z*sin(.16+vertical);Z=Z*cos(.16+vertical)+y*sin(.16+vertical)
  let scale=N*(m.scale||.86)/(1+.24*Z),light=.77+.38*Math.max(0,-.35*(nx*co+nz*si)-.45*ny-.82*(nz*co-nx*si))
  return [N*.5+X*scale,N*.5+Y*scale,Z,u,v,light*R/127,light*G/127,light*B/127]})
 for(let i=0;i<points.length;i+=3){
  let A=points[i],B=points[i+1],C=points[i+2],X=B[0]-A[0],Y=B[1]-A[1],U=C[0]-A[0],V=C[1]-A[1],det=X*V-Y*U
  if(Math.abs(det)<.00001)continue
  let l=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))),right=Math.min(N,Math.ceil(Math.max(A[0],B[0],C[0]))),bottom=Math.min(N,Math.ceil(Math.max(A[1],B[1],C[1])))
  for(let y=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])));y<bottom;y++)for(let x=l;x<right;x++){
   let dx=x+.5-A[0],dy=y+.5-A[1],b=(dx*V-dy*U)/det,g=(dy*X-dx*Y)/det,f=1-b-g
   if(Math.min(f,b,g)<-.00001)continue
   let j=y*N+x,mix=k=>A[k]*f+B[k]*b+C[k]*g,depth=mix(2)
   if(depth>=z[j])continue
   let col=m.tex[Math.floor(cl(mix(4)/128)*127.999)*128+Math.floor(cl(mix(3)/128)*127.999)]
   if(m.imported&&col===32768)continue
   z[j]=depth
   for(let k=0;k<3;k++)im.data[j*4+k]=((col>>(5*k))&31)*8.22*mix(5+k)
   im.data[j*4+3]=255
  }
 }
 d.putImageData(im,0,0);return a
}
let sound;
let homeVisible=false,homeTime=0
const bios=(()=>{
let mode='home',sel=0,sub=0,lang=0,settings=[0,0,0,0],clockOffset=0,icons={},elapsed=0,transition=0
let font,atlas=new Map()
function drawType(s,align,size){
 let col=c.fillStyle
 if(!atlas.has(col)){
 let a=layer(512),d=a.getContext('2d');d.drawImage(font,0,0);d.globalCompositeOperation='source-in';d.fillStyle=col;d.fillRect(0,0,256,512);atlas.set(col,a)}
 const advance=l=>size*(/[ilI.!' :]/.test(l)?.29:/[mwMW]/.test(l)?.82:/[A-Z]/.test(l)?.68:.55)
 let w=[...s].reduce((v,l)=>v+advance(l),0),x=align==='right'?-w:align==='center'?-w/2:0
 for(let l of s){let j=l.charCodeAt(0)-32,h=advance(l)
 c.drawImage(atlas.get(col),j%8*32,Math.floor(j/8)*40,32,40,x+h/2-size*.48,-size*.64,size*.96,size*1.2);x+=h}
}
{let a=new Image;a.onload=()=>{font=a};a.src='assets/font.png'}
{let a=new Image;a.onload=()=>{icons={tri:[a,32,0],o:[a,32,32],x:[a,0,32],sq:[a,0,0]}};a.src='assets/buttons.png'}
const themes=[['Blue','#51ccff','#2680ff'],['Violet','#d5a2ff','#a062ff'],['Amber','#ffce78','#ff8925']]
let theme=2
try{const saved=localStorage.getItem('pigment.theme');if(saved!==null&&themes[Number(saved)])theme=Number(saved)}catch{}
function applyTheme(){document.body.dataset.theme=theme;try{localStorage.setItem('pigment.theme',theme)}catch{}}
applyTheme()
const mesh=paths.map(path=>path.map(([x,y])=>[[x,y,-6],[x,y,6]]))
function trace(t,cx,cy,size){c.save();c.translate(cx,0);c.scale(prefs.wide?.75:1,1);c.translate(-cx,0);traceMesh(t,cx,cy,size);c.restore()}
function traceMesh(t,cx,cy,size){
 const variant=2
 const [,ice,blue]=themes[mode==='themes'?sub:theme],phase=(t-5)*tau/11,lock=reduced?1:ease((cos(phase)-.29)/.61)
 let yaw=phase-.85*sin(phase),pitch=.55*sin(phase*2)*(1-lock),ca=cos(yaw),sa=sin(yaw)
 function proj(x,y,z){
 let X=x*ca+z*sa,Z=z*ca-x*sa,Y=y*cos(pitch)-Z*sin(pitch),D=Z*cos(pitch)+y*sin(pitch),s=size*330/(330-D)
 return [cx+X*s,cy-Y*s,s]
 }
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=ease(t/.8)
 mesh.forEach((ring,k)=>{
 let n=ring.length,stars=k+2
 for(let j=0;j<stars;j++){
 let seed=3.74*j+7.41*k,align=variant===1?1:variant===3?ease((cos(phase+.45*(k-1))-.2)/.79):lock
 let len=variant===1?.32:.055+align*(k===0?.43:.34)
 for(let h=86;h>=0;h--){
 let f=h/86,dt=t-f*len*4,theta=dt*(.27-.054*k)+j/stars+.16*k
 let idx=(theta%1+1)%1*n,i=Math.floor(idx),a=idx-i,p=ring[i][0],q=ring[(i+1)%n][0],z=ring[i][1][2]*sin(theta*tau*2+t)
 let free=1-align
 let [x,y,s]=proj((p[0]*(1-a)+q[0]*a)*(1-.72*free)+free*62*sin(dt*1.37+seed),(p[1]*(1-a)+q[1]*a)*(1-.77*free)+free*65*cos(dt*1.81+seed*2),z+free*64*sin(seed+dt*1.57))
 let v=(1-f)**(1.7-align)
 paint(x,y,3.6*s,blue,.12*v);paint(x,y,1.1*s,ice,.32*v)
 if(!h){paint(x,y,19*s,blue,.56);paint(x,y,8*s,ice,.83);paint(x,y,4*s,'#ffffff');c.fillStyle='white';c.beginPath();c.arc(x,y,1.75*s,0,tau);c.fill()}
 }
 }
 })
 c.restore()
}
const jp=(a,b)=>lang?b:a
function label(s,x,y,size,active=false,align='center',color){
 c.save();c.translate(x,y);c.textAlign=align;c.textBaseline='middle'
 c.font='400 '+size+'px '+face
 c.fontKerning='normal';c.letterSpacing=(/[ぁ-龥]/.test(s)?.005:-.018)*size+'px'
 c.fillStyle=color||(active?themes[theme][1]:'#b0b0ba')
 c.shadowColor=active?themes[theme][2]:'transparent';c.shadowBlur=active?9:0
 c.fillText(s,0,0);c.restore()
}
function button(x,id,s){
 let y=418;c.save();c.translate(x,y);c.scale(prefs.wide?.75:1,1)
 if(icons[id])c.drawImage(...icons[id],32,32,-11,-11,22,22)
 else{
 c.beginPath();c.arc(0,0,10,0,tau);c.fillStyle='#202027';c.fill()
 c.strokeStyle={o:'#ff727c',tri:'#46e4ba',x:'#939cff'}[id];c.lineWidth=1.8;c.shadowBlur=4;c.shadowColor=c.strokeStyle;c.beginPath()
 if(id==='o')c.arc(0,0,6.6,0,tau)
 if(id==='tri'){c.moveTo(0,-7);c.lineTo(7,5.6);c.lineTo(-7,5.6);c.closePath()}
 if(id==='x'){c.moveTo(-5,-5);c.lineTo(5,5);c.moveTo(5,-5);c.lineTo(-5,5)}
 c.stroke()}
 c.restore();label(s,x+17,y+1,17,false,'left','#d4d2d7')
}
const choices=()=>[tr('プロダクト','Products'),tr('アバウト','About'),tr('テーマ設定','Themes')]
const themeName=i=>tr(['ブルー','バイオレット','アンバー'][i],themes[i][0])
function systemRows(){
 const state=b=>b?tr('オン','On'):tr('オフ','Off')
 return [
  [tr('時刻','Clock'),clock(selectedCity())],
  [tr('画面サイズ','Screen Size'),prefs.wide?'16:9':'4:3'],
  [tr('言語','Language'),tr('日本語','English')],
  [tr('BGM','Background Music'),state(prefs.music)],
  [tr('操作音','Sound Effects'),state(prefs.effects)]
 ]
}

// Keep the animated canvas, but give small screens real, independently sized controls.
const compact=matchMedia('(max-width: 900px) and (orientation: portrait), (max-height: 530px), (max-width: 760px)')
const touchMenu=$('#touchMenu'),intro=$('#intro')
function syncTouchMenu(){
 const visible=homeVisible&&compact.matches
 const restoreFocus=touchMenu.contains(document.activeElement)
 touchMenu.hidden=!visible
 intro.inert=visible
 if(!visible){delete intro.dataset.menu;return}

 touchMenu.dataset.menu=intro.dataset.menu=mode
 const active=mode==='home'?sel:sub
 const [,color,glow]=themes[mode==='themes'?sub:theme]
 touchMenu.style.setProperty('--accent',color)
 touchMenu.style.setProperty('--glow',glow)
 const row=(i,html)=>`<button data-key="${i}" aria-current="${i===active}">${html}</button>`
 const action=(key,icon,text)=>`<button data-key="${key}"><span class="pad-icon ${icon}" aria-hidden="true"></span>${text}</button>`
 const back=action('back','cross',tr('戻る','Back'))
 let heading='',rows='',actions=back
 if(mode==='home'){
  rows=choices().map((text,i)=>row(i,text)).join('')
  actions=action('ok','circle',tr('決定','Select'))+action('tri','triangle',tr('本体設定','System Configuration'))
 }else if(mode==='themes'){
  heading=choices()[2]
  rows=themes.map(([,hue],i)=>row(i,`<span class="swatch" style="background:${hue}"></span>${themeName(i)}`)).join('')
 }else if(mode==='about'){
  rows=tr('準備中','Now Preparing')
 }else if(mode==='system'){
  heading=tr('本体設定','System Configuration')
  rows=systemRows().map(([name,value],i)=>{
   if(i===0)value=`<time data-city="${selectedCity()}">${value}</time> ›`
   return row(i,`<span>${name}</span><span>${value}</span>`)
  }).join('')
 }else if(mode==='cities'){
  const page=Math.floor(sub/6)
  heading=tr('エリア選択','World Clock')
  rows=cities.slice(page*6,page*6+6).map((_,j)=>{
   const i=page*6+j
   return row(i,`<span>${cityName(i)}${i===selectedCity()?' •':''}</span><time data-city="${i}">${clock(i)}</time>`)
  }).join('')
  actions=`<div class="city-pages"><button data-key="left" aria-label="${tr('前へ','Previous')}">‹</button>${page+1} / 4<button data-key="right" aria-label="${tr('次へ','Next')}">›</button></div>`+back
 }
 touchMenu.innerHTML=`<div class="menu-list">${heading?'<h2>'+heading+'</h2>':''}${rows}</div><div class="menu-actions">${actions}</div>`
 if(restoreFocus){
  const target=touchMenu.querySelector('[aria-current=true]')||touchMenu.querySelector('button')
  target.focus({preventScroll:true})
 }
}
compact.addEventListener('change',syncTouchMenu)
setInterval(()=>{
 if(touchMenu.hidden)return
 const now=Date.now()
 for(const time of touchMenu.querySelectorAll('time'))time.textContent=clock(+time.dataset.city,now)
},1000)
touchMenu.onclick=e=>{
 const key=e.target.closest('button')?.dataset.key
 if(!key)return
 if(!Number.isInteger(+key))return act(key)
 if(mode==='home')sel=+key
 else sub=+key
 act('ok')
}
function menu(t){
 const en=prefs.english,accent=themes[theme][1]
 c.save()
 if(mode==='home'){
  trace(t,195,219,1);c.globalAlpha=ease((t-.18)/.6)
  choices().forEach((s,i)=>label(s,390,180+i*40,en?26:24,i===sel))
  button(en?194:225,'o',tr('決定','Select'));button(en?308:352,'tri',tr('本体設定','System Configuration'))
 }else if(mode==='cities'){
  const now=Date.now(),page=Math.floor(sub/6)
  label(tr('エリア選択','World Clock'),320,64,24,false,'center','#f7da66')
  for(let j=0;j<6;j++){
   const i=page*6+j,y=119+39*j
   label(cityName(i),302,y,en?20:18,i===sub,'right')
   label(clock(i,now),346,y,19,i===sub,'left')
   if(i===selectedCity())label('●',466,y,10,false,'center',accent)
  }
  label('‹      '+(page+1)+' / 4      ›',320,366,19)
  button(220,'o',tr('決定','Select'));button(373,'x',tr('戻る','Back'))
 }else if(mode==='system'){
  trace(t+1,136,79,.33)
  label(tr('本体設定','System Configuration'),340,78,en?23:22,false,'center','#f7da66')
  systemRows().forEach(([a,b],i)=>{let y=152+44*i;label(a,308,y,en?21:19,i===sub,'right');label(b,349,y,20,i===sub,'left')})
  label(cityName(selectedCity())+'  ›',451,152,15,sub===0,'left')
  button(220,'o',tr('変更','Change'));button(373,'x',tr('戻る','Back'))
 }else{
  trace(t+1,155,215,.78)
  if(mode==='about')label(tr('準備中','Now Preparing'),390,218,23,true)
  else{
   label(choices()[2],380,119,21,false,'center','#f4f4fa')
   themes.forEach(([s,hue],i)=>{let y=181+i*43;paint(306,y,10,hue);label(themeName(i),331,y,en?21:17,i===sub,'left',i===sub?hue:'#96969f');if(i===theme)label('●',480,y,11,false,'center',hue)})
   button(230,'o',tr('決定','Select'))
  }
  button(mode==='themes'?368:300,'x',tr('戻る','Back'))
 }
 c.restore()
}
function act(k){
 perform(k)
 syncTouchMenu()
}
function perform(k){
 if(k==='r')return play()
 if(mode==='cities'){
  if(k==='ok') {prefs.zone=cities[sub][0];applyPrefs()}
  if(k==='back'||k==='ok'){mode='system';sub=0;return}
  sub=(sub+({up:-1,down:1,left:-6,right:6}[k]||0)+cities.length)%cities.length;return
 }
 if(k==='back'){mode='home';return}
 if(mode==='home'){
  if(k==='up'||k==='down')sel=(sel+(k==='up'?2:1))%3
  if(k==='tri'){mode='system';sub=0;return}
  if(k==='ok'){
   if(sel===1){mode='about';return}
   if(sel===2){mode='themes';sub=theme;return}
   homeVisible=false;$('#intro').hidden=true;$('#screen').inert=false;document.activeElement?.blur()
   if(!reduced)$('#screen').animate([{opacity:0},{opacity:1}],{duration:350})
  }
 }else if(mode==='system'){
  if(k==='up'||k==='down'){sub=(sub+(k==='up'?4:1))%5;return}
  if(!['ok','left','right'].includes(k))return
  if(sub===0){mode='cities';sub=selectedCity();return}
  if(sub===1)prefs.wide=!prefs.wide
  if(sub===2)prefs.english=!prefs.english
  if(sub===3){prefs.music=!prefs.music;mix.toggle()}
  if(sub===4){prefs.effects=!prefs.effects;mix.toggle()}
  applyPrefs()
 }else if(mode==='themes'){
  if(k==='up'||k==='down')sub=(sub+(k==='up'?2:1))%3
  if(k==='ok'){theme=sub;applyTheme();mode='home'}
 }else if(k==='ok')mode='home'
}
function hit(e,move=false){
 let rect=$('#intro canvas').getBoundingClientRect(),x=(e.clientX-rect.left)*640/rect.width,y=(e.clientY-rect.top)*480/rect.height
 if(y>386&&y<459&&!move)return act(mode==='about'?'back':x>300?(mode==='home'?'tri':'back'):'ok')
 if(mode==='cities'){
  if(y>=100&&y<334&&x>125&&x<510){sub=Math.floor(sub/6)*6+Math.floor((y-100)/39);if(!move)act('ok')}
  else if(!move&&y>=343&&y<386)act(x<320?'left':'right')
  return
 }
 if(mode==='home'&&y>=160&&y<280&&x>274&&x<515){sel=Math.floor((y-160)/40);if(!move)act('ok')}
 else if(mode==='themes'&&y>=160&&y<289&&x>269&&x<510){sub=Math.floor((y-160)/43);if(!move)act('ok')}
 else if(mode==='system'&&y>=130&&y<350&&x>130&&x<530){sub=Math.floor((y-130)/44);if(!move)act(sub===0&&x<320?'left':'ok')}
}
return {act,hit,syncTouchMenu,reset(){
 mode='home';sel=0;transition=0
 syncTouchMenu()
},draw(t){
 elapsed=t;c.fillStyle='black';c.fillRect(0,0,640,480)
 if(touchMenu.hidden)menu(reduced?5:t)
 else if(mode!=='system'&&mode!=='cities')trace(reduced?5:t,320,240,1.55)
}}
})()
function home(){
 homeVisible=true;bios.reset();homeTime=performance.now();$('#screen').inert=true;$('#intro').hidden=false;applyPrefs();bios.draw(0)
}
$('#intro').onclick=e=>{if(boot)skip();else bios.hit(e)}
$('#intro').onpointermove=e=>{if(homeVisible&&e.pointerType==='mouse')bios.hit(e,true)}

let type=1,focused=false,hover=-1,angle=0,boot=false,began=0
const cards=['Products','Products','Products'],ja=['塊魂','ペルソナ4','クラッシュ・バンディクー','スポンジ・ボブ','ウイニングイレブン','ニトロカート','レミー','SEGA Superstars','シャーク・テイル','Crash of the Titans']
function styleOf(n){type=n;document.body.classList.add('b');document.body.classList.toggle('focus',focused);all('nav button').forEach((x,i)=>x.classList.toggle('chosen',i===n));$('#card').textContent=tr('プロダクト','Products');title()}
function itemName(i){return tr(ja[i],names[i])}
function title(){$('#name').textContent=pad(sel+1)+'　'+itemName(sel)+(sold.has(sel)?'':'　'+yen(price[sel]))}
function point(i,rotate=true){
 if(focused||returning)return
 if(rotate&&hover===i)return; if(hover>=0)draw(all('.object canvas')[hover],hover,0,360)
 sel=i;hover=rotate?i:-1;angle=0;title()
 all('.object').forEach((x,j)=>x.classList.toggle('on',j===i))
}
const sold=new Set()
while(sold.size<Math.min(ids.length,soldCount))sold.add(Math.floor(Math.random()*ids.length))
for(let i of ids){
 let el=document.createElement('button');el.className='object';el.dataset.num=pad(i+1);el.setAttribute('aria-label',names[i]);el.innerHTML='<canvas></canvas>';if(sold.has(i)){el.innerHTML+='<span class="sold">sold out</span>';el.setAttribute('aria-label',names[i]+' sold out')}
 $('#grid').append(el)
 draw(el.firstChild,i,0,360);el.onpointerenter=e=>{if(e.pointerType==='mouse')point(i)};el.onpointerleave=()=>{if(hover===i&&!focused)point(i,false)};el.onfocus=()=>point(i);el.onclick=()=>zoom(i)
}
function zoom(i){
 if(focused||returning)return
 tilt=0;resume=0;drag=null
 const add=$('#buy button');add.disabled=sold.has(i);add.textContent=add.disabled?tr('売り切れ','sold out'):tr('カートに追加 ＋','Add to cart +')
 const from=all('.object canvas')[i].getBoundingClientRect();sel=i;focused=true;hover=-1;styleOf(type);$('#buy span').hidden=add.disabled;$('#buy span').textContent=add.disabled?'':yen(price[i])+tr('　税込','　incl. tax')
 const el=$('#large canvas');draw(el,i,angle,600,true);let to=el.getBoundingClientRect()
 if(!reduced)el.animate([{transform:'translate('+(from.left+from.width/2-to.left-to.width/2)+'px,'+(from.top+from.height/2-to.top-to.height/2)+'px) scale('+from.width/to.width+')'},{transform:'none'}],{duration:570,easing:'cubic-bezier(.2,.76,.21,1)'})
 all('#stills canvas').forEach((a,j)=>{
 a.width=1024;a.height=840;let d=a.getContext('2d');d.fillStyle=j?'#22232a':'#deddd9';d.fillRect(0,0,1024,840)
 let size=j?1440:740;d.drawImage(raster(models[i],j?-.98:.55,1024,true),(1024-size)/2,(840-size)/2,size,size)
 })
 if(!reduced)$('#stills').animate([{opacity:0,transform:'translateY(32px)'},{opacity:1,transform:'none'}],{delay:0,duration:570,fill:'backwards'})
}
let returning=false,drag=null,resume=0,tilt=0
const viewer=$('#large canvas')
viewer.onpointerdown=e=>{
 if(returning||drag||e.button!==0)return
 viewer.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,r:angle,v:tilt}
}
viewer.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 let f=4/viewer.clientWidth
 angle=drag.r-(e.clientX-drag.x)*f
 tilt=Math.max(-1.46,Math.min(1.28,drag.v+(e.clientY-drag.y)*f))
 draw(viewer,sel,angle,560,true,tilt)
}
viewer.onlostpointercapture=()=>{drag=null;resume=performance.now()+1200}
function back(){
 if(modal.open)return modal.close()
 if(returning)return
 if(!focused)return home()
 drag=null
 const dest=all('.object canvas')[sel],start=viewer.getBoundingClientRect()
 const end=dest.getBoundingClientRect(),dx=end.left+end.width/2-start.left-start.width/2,dy=end.top+end.height/2-start.top-start.height/2+scrollY
 const turn=angle%tau,initial=turn>PI?turn-tau:turn
 const targets=all('#stills,#buy,footer,header')
 function finish(){
  focused=false;styleOf(type);scrollTo(0,0);returning=false
  $('#grid').removeAttribute('style');dest.style.visibility=''
  $('#large').removeAttribute('style');viewer.style.filter=''
  for(let el of targets)el.style.opacity=''
  point(sel,false);draw(dest,sel,0,360)
  if(!reduced)for(let e of all('footer,header'))e.animate([{opacity:0},{opacity:1}],{duration:180})
 }
 if(reduced)return finish()
 returning=true;let startScroll=scrollY
 viewer.getAnimations().forEach(a=>a.cancel())
 $('#stills').getAnimations().forEach(a=>a.cancel())
 $('#grid').style.cssText='visibility:visible;pointer-events:none;opacity:0'
 dest.style.visibility='hidden'
 const big=$('#large');big.style.zIndex=3
 const begin=performance.now()
 function step(ms){
  let p=cl((ms-begin)/640),f=ease(p)
  if(startScroll)scrollTo(0,startScroll*(1-f))
  big.style.transform='translate('+dx*f+'px,'+(dy-startScroll)*f+'px) scale('+(1+(end.width/start.width-1)*f)+')'
  big.style.setProperty('--halo',1-f)
  $('#grid').style.opacity=ease((p-.1)/.82)
  for(let el of targets)el.style.opacity=1-ease(p/.46)
  draw(viewer,sel,initial*(1-f),420,true,tilt*(1-f))
  if(p<1)requestAnimationFrame(step);else finish()
 }
 requestAnimationFrame(step)
}
function play(){homeVisible=false;bios.syncTouchMenu();seed=452;$('#screen').inert=true;boot=true;began=performance.now();$('#intro').hidden=false;$('#intro').setAttribute('aria-label',tr('スキップ','Skip'));mix.start()}
function skip(){boot=false;mix.bg();home()}
const low=document.createElement('canvas');low.width=512;low.height=384;const lcd=low.getContext('2d');lcd.scale(.8,.8)
function tick(ms){
 requestAnimationFrame(tick);if(ms-last<33)return;let dt=Math.min(.06,(ms-last)/1000);last=ms
 if(boot){let t=(ms-began)*.001;let display=c;c=lcd;c.fillStyle='black';c.fillRect(0,0,640,480);c.save();c.globalAlpha=ease(t/.6)*ease((6.3-t)/.68);field(Math.max(0,t));c.restore();c=display;c.save();c.imageSmoothingEnabled=false;c.drawImage(low,0,0,640,480);if(t>1.82&&t<4.85){wordmark(t);c.imageSmoothingEnabled=true;c.drawImage(mark,0,0,640,480)}c.restore();if(t>6.3)skip();return}
 if(homeVisible){bios.draw(Math.max(0,(ms-homeTime)/1000));return}
 if(modal.open||reduced||returning||drag)return
 if(focused||hover!==-1){angle+=dt*(focused?.32*ease((ms-resume)/500):1.1);draw(focused?$('#large canvas'):all('.object canvas')[sel],sel,angle,focused?560:360,true,focused?tilt:0)}
}
onkeydown=e=>{
 if(returning||modal.open||e.metaKey||e.ctrlKey)return
 if(boot){e.preventDefault();return skip()}
 let k=e.key
 if(homeVisible&&$('#touchMenu').contains(e.target)&&(k==='Enter'||k===' '))return
 if(homeVisible){const action={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',' ':'ok',Escape:'back',x:'back',o:'ok',t:'tri',l:'l',r:'r'}[k];if(action){e.preventDefault();bios.act(action)}return}
 if(k==='Escape')back()
 if(k==='b')cart()
 if(k.toLowerCase()==='r'&&!focused)return play(true)
 if(!focused&&k.startsWith('Arrow')){e.preventDefault();let step=getComputedStyle($('#grid')).gridTemplateColumns.split(' ').length;all('.object')[(sel+10+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-step,ArrowDown:step}[k]))%10].focus()}
 if(!focused&&k==='Enter'&&(!document.activeElement.matches('button,a')||document.activeElement.matches('.object'))){e.preventDefault();zoom(sel)}
}
c=$('#intro canvas').getContext('2d');c.scale(2,2);styleOf(1);point(1,false)
applyPrefs();if(reduced){mix.enable();skip()}else play()
requestAnimationFrame(tick)
