(async()=>{
 const gate=document.getElementById('gate'),input=document.getElementById('access'),msg=document.getElementById('msg')
 const storage='newsroom-mobile-device-v1'
 const invite=location.hash.match(/^#unlock=([a-f0-9]{32})$/)?.[1]
 if(invite)history.replaceState(null,'',location.pathname)
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 async function unlock(value){
  try{
   if(!crypto.subtle)throw Error('HTTPS 연결이 필요합니다.')
   const code=value.toLowerCase().replace(/[\s-]/g,'')
   if(!/^[a-f0-9]{32}$/.test(code))throw Error('전용 키 32자리를 확인해 주세요.')
   const key=await crypto.subtle.importKey('raw',Uint8Array.from(code.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
   const response=await fetch('./edition.bin',{cache:'no-store'})
   if(!response.ok)throw Error('자료를 불러올 수 없습니다. 잠시 후 다시 열어 주세요.')
   const raw=new Uint8Array(await response.arrayBuffer())
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))
   const {css,js,c,feed,records,reports}=JSON.parse(new TextDecoder().decode(bytes))
   const run=new Function('c','records','feed','ev','mobileReports','installMobileMenu',js+'\n;return typeof refreshBriefFeed==="function"?refreshBriefFeed:()=>{}')
   localStorage.setItem(storage,code)
   input.value=''
   gate.remove()
   const style=document.createElement('style');style.textContent=css;document.head.append(style)
   document.body.innerHTML='<header></header><main></main><nav aria-label="주 메뉴"></nav><div id="toast" role="status"></div>'
   const refreshBriefs=run(c,records,feed,null,reports,screens=>{
    const mine=screens['나의 기록']
    screens['나의 기록']=()=>mine()+'<button id="lockDevice">이 기기에서 잠그기</button>'
    document.addEventListener('click',e=>{if(e.target.id==='lockDevice'){localStorage.removeItem(storage);location.replace('./')}})
   })
   let lastCheck=Date.now(),checking=false
   async function syncBriefs(){
    if(document.hidden||checking||Date.now()-lastCheck<60000)return
    checking=true
    try{
     const res=await fetch('./edition.bin',{cache:'no-store'})
     if(!res.ok)return
     const data=new Uint8Array(await res.arrayBuffer())
     lastCheck=Date.now()
     if(data.slice(0,12).every((b,i)=>b===raw[i]))return
     const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
     const next=JSON.parse(new TextDecoder().decode(plain))
     refreshBriefs(next.feed)
     if(next.js!==js||next.css!==css||JSON.stringify([next.records,next.feed.ideas,next.reports])!==JSON.stringify([records,feed.ideas,reports])){
      if(['','#보도실','#기록실','#기자수첩','#투자 아이디어'].includes(decodeURIComponent(location.hash))){
       location.reload()
       return
      }
      if(!document.getElementById('refreshEdition')){
       const update=document.createElement('button')
       update.id='refreshEdition'
       update.textContent='새 발행본 보기 ↻'
       update.className='action'
       update.onclick=()=>location.reload()
       document.querySelector('header').after(update)
      }
     }
     raw.set(data.slice(0,12))
    }catch{/* Keep reading the last verified edition while offline. */}
    finally{checking=false}
   }
   document.addEventListener('visibilitychange',syncBriefs)
   if(typeof setInterval==='function')setInterval(syncBriefs,300000)
   document.addEventListener('click',e=>{
    if(['가담항설','기록실','보도실','기자수첩','투자 아이디어'].includes(e.target.closest('[data-to]')?.dataset.to))syncBriefs()
   })
   if(invite&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){
    const tip=document.createElement('aside')
    tip.style='padding:16px;border-radius:12px;background:var(--surface);margin-top:16px;word-break:keep-all'
    tip.innerHTML='<strong>홈 화면에 추가하기</strong><p>브라우저의 공유 또는 메뉴에서 홈 화면에 추가하세요. 앱에서 키를 다시 물으면 복사한 키를 붙여 넣으세요.</p><button class="action">전용 키 복사</button>　<button>닫기</button>'
    tip.querySelector('button').onclick=async e=>{
     const button=e.currentTarget
     try{await navigator.clipboard.writeText(code);button.textContent='복사됨'}catch{prompt('전용 키를 복사하세요.',code)}
    }
    tip.lastElementChild.onclick=()=>tip.remove()
    document.querySelector('header').after(tip)
   }
  }catch(error){
   if(!gate.isConnected)document.body.replaceChildren(gate)
   gate.hidden=false
   msg.textContent=error.name==='OperationError'?'전용 키가 맞지 않습니다.':error.message
  }
 }
 gate.onsubmit=e=>{e.preventDefault();unlock(input.value)}
 const saved=invite||localStorage.getItem(storage)
 if(saved)await unlock(saved);else gate.hidden=false
})()
