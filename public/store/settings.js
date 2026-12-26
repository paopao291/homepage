const prefs={english:true,wide:true,music:true,effects:true,zone:'local'}
try{
 const old=JSON.parse(localStorage.getItem('pigment.preferences')||'{}')
 for(const key of Object.keys(prefs))if(typeof old[key]===typeof prefs[key])prefs[key]=old[key]
 if(old.sound===false)prefs.music=prefs.effects=false
}catch{}
const cities=[
 ['local','Local time','端末の時刻'],['Asia/Tokyo','Tokyo','東京'],['Asia/Seoul','Seoul','ソウル'],['Asia/Shanghai','Shanghai','上海'],['Asia/Hong_Kong','Hong Kong','香港'],['Asia/Taipei','Taipei','台北'],
 ['Asia/Singapore','Singapore','シンガポール'],['Asia/Bangkok','Bangkok','バンコク'],['Asia/Kolkata','New Delhi','ニューデリー'],['Asia/Dubai','Dubai','ドバイ'],['Australia/Sydney','Sydney','シドニー'],['Pacific/Auckland','Auckland','オークランド'],
 ['Europe/London','London','ロンドン'],['Europe/Paris','Paris','パリ'],['Europe/Berlin','Berlin','ベルリン'],['Europe/Istanbul','Istanbul','イスタンブール'],['Africa/Cairo','Cairo','カイロ'],['Africa/Johannesburg','Johannesburg','ヨハネスブルグ'],
 ['America/New_York','New York','ニューヨーク'],['America/Chicago','Chicago','シカゴ'],['America/Los_Angeles','Los Angeles','ロサンゼルス'],['America/Mexico_City','Mexico City','メキシコシティ'],['America/Sao_Paulo','São Paulo','サンパウロ'],['Pacific/Honolulu','Honolulu','ホノルル']
]
if(!cities.some(row=>row[0]===prefs.zone))prefs.zone='local'
const cityName=i=>cities[i][prefs.english?1:2],selectedCity=()=>cities.findIndex(row=>row[0]===prefs.zone)
const clocks=cities.map(([zone])=>new Intl.DateTimeFormat('en-GB',{timeZone:zone==='local'?undefined:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}))
const clock=(i,now)=>clocks[i].format(now)
const tr=(jp,en)=>prefs.english?en:jp
const mix=(()=>{
 let ctx,master,bed,intro,cache={},serial=0
 const sources={start:'assets/start.mp3',ambient:'assets/ambient.mp3',click:'assets/click.wav'}
 const files=Object.fromEntries(Object.entries(sources).map(([k,url])=>[k,fetch(url).then(r=>r.arrayBuffer()).catch(()=>null)]))
 function enable(){
  if(!(prefs.music||prefs.effects)||!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination)
   for(const key in files)cache[key]=files[key].then(data=>data?ctx.decodeAudioData(data):null).catch(()=>null)
  }
  ctx.resume();master.gain.value=1
 }
 function stop(){serial++;for(const n of [bed,intro])if(n)n.stop();bed=intro=null;if(master)master.gain.value=0}
 function source(buf){let n=ctx.createBufferSource();n.buffer=buf;return n}
 const allowed=key=>key==="ambient"?prefs.music:prefs.effects
 async function play(key){
  if(!allowed(key)||!ctx)return
  const id=serial,buf=await cache[key]
  if(!buf||id!==serial||!allowed(key))return
  const n=source(buf)
  if(key==='ambient'){
   if(bed)return
   bed=n;n.loop=true;let g=ctx.createGain();g.gain.value=0;g.gain.linearRampToValueAtTime(.65,ctx.currentTime+1.9);n.connect(g).connect(master)
  }else{
   if(key==='start'){if(!boot||ctx.state!=='running')return;intro=n}
   n.connect(master)
  }
  n.start()
 }
 return {stop,enable,click(){if(!boot)play('click')},start(){stop();enable();play('start')},bg(){if(intro){intro.stop();intro=null}play('ambient')},toggle(){enable();if(!prefs.music&&bed){bed.stop();bed=null}if(prefs.music&&!boot)play('ambient');if(!prefs.music&&!prefs.effects)stop()}}
})()
function applyPrefs(){
 try{localStorage.setItem('pigment.preferences',JSON.stringify(prefs))}catch{}
 document.documentElement.lang=tr('ja','en')
 document.body.classList.toggle('wide',prefs.wide)
 $('#screen').dataset.language=tr('ja','en')
 $('#homeLink').textContent=tr('ホーム','Home')
 $('#policyLink').textContent=tr('プライバシーポリシー','Privacy Policy')
 $('#contactLink').textContent=tr('お問い合わせ','Contact')
 updateCount()
 $('#stills small').textContent=tr('スチール　/　3Dモデルによる仮カット','STILL STUDY  /  Preview renders')
 $('#card').textContent=tr('プロダクト','Products')
 all('.object').forEach((e,i)=>{e.setAttribute('aria-label',itemName(i)+(sold.has(i)?tr(' 売り切れ',' sold out'):''));if(sold.has(i))e.querySelector('.sold').textContent=tr('売り切れ','sold out')})
 $('#intro').setAttribute('aria-label',tr('プロダクト、アバウト、テーマ設定。上下で選択、Enterで決定、Tで本体設定','Products, About, Themes. Use arrows to select, Enter to confirm, T for System Configuration.'))
 title()
}
for(const event of ['pointerdown','touchend','keydown','click']){
 addEventListener(event,()=>mix.enable(),{capture:true,once:true,passive:true})
}
addEventListener('click',()=>mix.click(),true)
addEventListener('keydown',e=>{if(!e.repeat&&['Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','t','x','o'].includes(e.key))mix.click()},true)
