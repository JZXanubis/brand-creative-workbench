// 仅本机批量实拍。输入列表和排版先在面板中保留，确认保存才改项目。
const css=`
.pg-work{color:#184134;line-height:1.55;font-size:13px}
.pg-work *{box-sizing:border-box;min-width:0}
.pg-work [hidden]{display:none!important}
.pg-work h3{margin:0;font-size:17px}
.pg-work fieldset{padding:0;border:0;margin:0}
.pg-work :is(input,select,button){font:inherit;max-width:100%;background:white;border-radius:6px;border:1px solid #cdd9d2;padding:7px 10px;height:auto;color:inherit}
.pg-work :is(select,button){cursor:pointer}
.pg-work button:hover{background:#eff5ee}
.pg-work button.primary{background:#154736;color:white;border-color:#154736}
.pg-work button:disabled{opacity:.5;cursor:default}
.pg-work :is(input[type=checkbox],input[type=range],progress){accent-color:#204d39;vertical-align:middle}
.pg-work :is(input[type=color]){width:100%;height:36px;padding:3px}
.pg-work select,.pg-work input:not([type=checkbox]){display:block;width:100%;margin-top:4px}
.pg-work input[type=range]{border:0;padding:0}
.pg-work small,.pg-caption{color:#61756d;font-size:12px}
.pg-work p{margin:5px 0}
.pg-work .pg-row{display:flex;align-items:center;flex-wrap:wrap;gap:7px 12px}
.pg-work .pg-drop{padding:18px 20px;background:#f3f6f0;border:1px dashed #aebeb3;border-radius:9px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.pg-work .pg-drop.over{border-color:#174a3a;background:#e0ebe2}
.pg-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));gap:10px 15px}
.pg-work .pg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,218px),1fr));gap:12px;margin:10px 0}
.pg-card{padding:9px 10px;border:1px solid #dce4de;border-radius:8px;display:grid;gap:6px;overflow:hidden}
.pg-card .pg-photo{height:196px;display:flex;justify-content:center;align-items:center;background:#f3f4ef;cursor:grab}
.pg-frame{position:relative;overflow:hidden;max-width:100%;height:100%;background:#dbe6e1}
.pg-frame img{width:100%;height:100%;display:block;object-fit:cover;pointer-events:none}
.pg-work .pg-card small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.pg-card .pg-sort{display:flex;gap:4px;flex-wrap:wrap}
.pg-sort button{padding:4px 7px;flex:auto}
.pg-work .pg-card label{display:grid;grid-template-columns:45px minmax(45px,1fr) 42px;align-items:center;font-size:12px;gap:6px}
.pg-work output{text-align:right;font-variant-numeric:tabular-nums}
.pg-work .pg-warn{color:#824b18;background:#fff4e1;border-left:3px solid #b77d45;padding:9px 12px}
.pg-work .pg-note{padding:7px 0}
.pg-work .pg-bottom{position:sticky;bottom:0;background:#fff;border-top:1px solid #d6e1da;padding:12px 0;z-index:1}
.pg-work progress{width:100%;height:9px;margin:9px 0 3px}
.pg-work .pg-save{margin:8px 0;background:#f1f5f1;padding:12px}
`

const targets={'4:3':'4:3 横版','3:4':'3:4 竖版','1:1':'1:1 方图','2:3':'2:3 长竖','9:16':'9:16 长竖'}
const corners={tr:'右上',tl:'左上',br:'右下',bl:'左下'}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const focus=()=>({x:50,y:50,zoom:100})

export async function plogPanel(root,ctx){
 const {p,api,request,esc:e,db,toast}=ctx
 const dialog=root.closest('dialog')
 const pane=document.createElement('div')
 pane.className='pg-work'
 root.replaceChildren(pane)
 const $=sel=>pane.querySelector(sel)
 const active=()=>pane.isConnected&&(!dialog||dialog.open)
 const assets=new Map((p.assets||[]).map(a=>[a.id,a]))
 const plog=p.pages.length>=3&&p.pages.length<=18&&p.pages.every(row=>row.plog&&row.kind===8&&row.core==='C'&&row.mode==='photo')
 const first=plog?p.pages[0]:{}
 const slots=plog?p.pages.map(row=>({id:row.photo,meta:assets.get(row.photo),row,focus:structuredClone(row.layout[row.ratio||p.ratio].crop)})):[]
 const direction=Object.keys(db.presets||{})
 const select=(key,label,options,value)=>`<label>${label}<select data-setting="${key}">${Object.entries(options).map(([k,v])=>`<option value="${e(k)}" ${k===value?'selected':''}>${e(v)}</option>`).join('')}</select></label>`
 const option=key=>$('[data-setting="'+key+'"]')
 const config=key=>option(key).value
 const btn=(key,title,extra='')=>`<button type="button" data-pg="${key}" ${extra}>${title}</button>`
 const control=key=>$('[data-pg="'+key+'"]')
 let job='',working=false,progress=null,ready=null,elapsed=0,importSeconds=0,drag=-1,generation=0
 let stop=false,urls=[]
 const locked=!!plog&&p.pages.some(q=>Object.values(q.locks||{}).some(Boolean)||Object.values(p.groups['g'+q.group]?.locks||{}).some(Boolean))
 pane.innerHTML=`<style>${css}</style><fieldset>
   <div class="pg-drop" data-dropzone>
     <div><h3>实拍快发 · 3–18 张</h3>
       <p>拖入一组原片，按顺序一图一页。统一调色和角标，保留每一页的焦点。</p>
       <small>${e(p.brand.name)} · 图片只保存在本机 · 不自动生成文字或请求模型</small></div>
     ${btn('pick','选择照片','class="primary"')}<input type="file" data-import accept="image/png,image/webp,image/jpeg" multiple hidden>
   </div>
   <div class="pg-controls">
     <label>项目名<input data-setting="name" value="${e(plog?p.name:'实拍快发')}" maxlength="150"></label>
     ${select('ratio','整套画幅',targets,plog?p.ratio:'3:4')}
     ${select('direction','统一预设',Object.fromEntries(direction.map(d=>[d,d])),p.direction)}
     <label>品牌调色<input type="color" data-setting="color" value="${e(first.palette?.[0]||p.brand.color)}"></label>
     ${select('corner','标识角落',corners,first.corner||'tr')}
     <label>标识宽度 %<input type="number" data-setting="markSize" min="4" max="30" value="${first.markSize||11}"></label>
     <label>安全边距 %<input type="number" data-setting="margin" min="2" max="20" value="${first.margin||4}"></label>
   </div>
   <p class="pg-caption">${p.brand.logo?'使用当前品牌透明标识。':'本品牌还没有标识，请先在品牌设置中绑定透明 PNG。'} 拖动照片换序。开始前的缩略图仅展示裁切位置，处理后显示实际成图。</p>
   <div class="pg-row" style="justify-content:space-between"><strong data-count></strong>
     ${btn('clear','清空本次列表')}</div>
   <div class="pg-list" data-list></div></fieldset>
   <div class="pg-bottom">
     <div data-status role="status"></div><progress hidden max="1" value="0"></progress>
     <div class="pg-row">
       <label><input type="checkbox" data-consent> 已核对每张原片均为已获准使用的脱敏实拍，且没有需清理的旧标识</label>
       ${btn('start','批量处理','class="primary" disabled')}${btn('stop','取消处理','hidden')}
     </div>
     <div data-result hidden class="pg-save">
       <div class="pg-row">${btn('zip','下载有序高清图 ZIP','class="primary"')}
       ${btn('save',plog?'应用到当前项目 · 可撤销':'保存为独立项目')}
       ${plog?btn('new','另存为新项目'):''}</div>
       <p class="pg-caption">请逐页点击成图看原尺寸，核对焦点、色调和标识。本次调整不会自动定稿。结果仅短期保留，请及时下载或保存。</p>
     </div>
   </div>`
 const report=(msg,bad=false)=>{
   $('[data-status]').className=bad?'pg-warn':'pg-note'
   $('[data-status]').textContent=msg
 }
 const shown=n=>String(n+1).padStart(2,'0')
 const allowed=()=>slots.length>=3&&slots.length<=18&&slots.every(a=>a.meta)&&$('[data-consent]').checked
 const toggle=busy=>{
   working=busy
   $('fieldset').disabled=busy
   control('start').disabled=busy||!allowed()
   $('[data-consent]').disabled=busy
   for(const el of $('[data-result]').querySelectorAll('button'))el.disabled=busy
   if(plog&&locked)control('save').disabled=true
 }
 function release(){
   for(const u of urls)URL.revokeObjectURL(u)
   urls=[]
 }
 function abandon(){
   stop=true
   generation++
   release()
   if(job&&working&&!progress?.done)api('plog-cancel',{job}).catch(()=>{})
 }
 dialog?.addEventListener('close',abandon,{once:true})
 function invalidate(changedPhotos=false){
   release()
   progress=null; ready=null; job='';generation++
   $('[data-result]').hidden=true
   $('progress').hidden=true
   if(changedPhotos)$('[data-consent]').checked=false
   toggle(false)
   report(slots.length<3?'再添加 '+(3-slots.length)+' 张实拍即可开始。':locked?'当前页有图层锁定，可另存为新项目。':'已准备 '+slots.length+' 张照片。请核对后开始。')
 }
 function range(key,label,item){
   const min=key==='zoom'?100:0,max=key==='zoom'?300:100
   return `<label>${label}<input type="range" min="${min}" max="${max}" value="${item.focus[key]}" data-focus="${key}"><output>${item.focus[key]}%</output></label>`
 }
 function position(card,index){
   const img=card.querySelector('.pg-frame img')
   const {x,y,zoom}=slots[index].focus
   img.style.cssText='object-position:'+x+'% '+y+'%;transform-origin:'+x+'% '+y+'%;transform:scale('+zoom/100+')'
 }
 function list(){
   $('[data-count]').textContent=slots.length+' 张 · 已用 '+slots.length+' / 18 个位置'
   control('pick').disabled=slots.length>=18
   control('clear').disabled=!slots.length
   $('[data-list]').innerHTML=slots.map((a,i)=>`
     <div class="pg-card" data-item="${i}">
       <div class="pg-photo" draggable="true"><div class="pg-frame" style="aspect-ratio:${config('ratio').replace(':','/')}">
       <img draggable="false" src="/thumb/${e(a.id)}" alt="实拍 ${i+1}"></div></div>
       <small title="${e(a.meta?.name)}">${shown(i)} · ${e(a.meta?.name||'缺少原片')} · ${a.meta?.w||0}×${a.meta?.h||0}</small>
       ${range('x','水平',a)}${range('y','垂直',a)}${range('zoom','缩放',a)}
       <div class="pg-sort">${btn('up','前移',i?'':'disabled')}${btn('down','后移',i+1<slots.length?'':'disabled')}${btn('reset','居中')}${btn('remove','移除')}</div>
       <div class="pg-sort" data-download></div>
     </div>`).join('')
   pane.querySelectorAll('[data-item]').forEach((card,i)=>position(card,i))
 }
 async function ingest(files){
   if(working||!files.length)return
   if(files.length+slots.length>18){report('一次最多 18 张。请调整数量后重新添加，本次未导入。',true);return}
   invalidate(true);list();toggle(true)
   const start=performance.now()
   const incoming=Array(files.length),errors=[]
   let counted=0,n=0
   const worker=async()=>{
     while(n<files.length&&active()){
       const i=n++,file=files[i]
       try{
         const a=await api('import',file)
         incoming[i]={id:a.id,meta:{...a,name:file.name,source:'本机实拍',checked:true,checkedSource:true},focus:focus()}
       }catch{errors.push('第 '+(i+1)+' 个文件不可读或过大')}
       counted++
       report('本机导入 '+counted+' / '+files.length)
     }
   }
   await Promise.all(Array.from({length:Math.min(3,files.length)},worker))
   if(!active())return
   importSeconds+=(performance.now()-start)/1000
   for(const [i,a] of incoming.entries()){
     if(!a)continue
     if(slots.some(b=>b.id===a.id)){errors.push('第 '+(i+1)+' 个文件重复');continue}
     slots.push(a)
   }
   list()
   toggle(false)
   report('已导入 '+slots.length+' 张 · 导入累计 '+importSeconds.toFixed(2)+' 秒。'+errors.join('。'),!!errors.length)
 }
 async function prepare(){
   const direction=config('direction'),ratio=config('ratio')
   const brand=structuredClone(p.brand)
   if(!brand.logo)throw Error('请在品牌设置中先绑定透明 PNG 标识')
   const pages=slots.map((a,i)=>({...(a.row?structuredClone(a.row):{}),name:'实拍 '+shown(i),kind:8,core:'C',plog:true,role:'自由单页',
     group:'实拍',order:i+1,ratio:'',style:'gallery',mode:'photo',photo:a.id,fg:'',printMode:'',direct:'',
     title:'',body:'',instruction:'',source:'',fields:[],number:'',unit:'',slots:[],steps:[],final:false,requiredPhoto:true,
     markSize:Number(config('markSize')),margin:Number(config('margin')),corner:config('corner'),palette:[config('color')]}))
   const body={name:config('name').trim()||'实拍快发',ratio,direction,brand,fields:[],pages,expected:pages.length,
      assets:slots.map(a=>a.meta),raw:'',confirmed:true,plog:true,warnings:[],copy:{title:'',body:'',tags:'',comment:''}}
   const project=await api('init',{p:body})
   project.pages.forEach((row,i)=>{
     for(const layout of Object.values(row.layout))layout.style='gallery'
     row.layout[ratio].crop=structuredClone(slots[i].focus)
   })
   return project
 }
 async function blob(i){
   const response=await request('plog-file',{job,i})
   return response.blob()
 }
 async function show(i){
   const pic=await blob(i)
   if(!active())return
   const preview=document.createElement('dialog')
   const url=URL.createObjectURL(pic)
   preview.style.cssText='max-width:94vw;width:1120px;max-height:94vh;overflow:auto;border:0;padding:12px'
   preview.innerHTML=`<div style="position:sticky;top:0;background:white;padding:8px"><button>关闭</button>　<a href="${url}" download="${shown(i)}.png">下载第 ${i+1} 张</a>　点击图片查看原尺寸</div>
     <img src="${url}" style="max-width:100%;cursor:zoom-in" alt="高清成图">`
   const im=preview.querySelector('img')
   im.onclick=()=>{im.style.maxWidth=im.style.maxWidth==='none'?'100%':'none'}
   preview.querySelector('button').onclick=()=>preview.close()
   preview.onclose=()=>{URL.revokeObjectURL(url);preview.remove()}
   document.body.append(preview);preview.showModal()
 }
 async function resultView(){
   const token=generation
   for(const {i,w,h} of progress.pages){
     if(!active()||token!==generation)return
     const pic=await blob(i)
     if(!active()||token!==generation)return
     const src=URL.createObjectURL(pic)
     urls.push(src)
     const card=$('[data-item="'+i+'"]')
     const image=card.querySelector('img')
     image.src=src
     image.style.cssText='object-fit:contain;cursor:zoom-in'
     card.querySelector('[data-download]').innerHTML=btn('view','查看与下载 · '+w+'×'+h)
   }
 }
 async function batch(){
   if(!allowed()||working)return
   invalidate();list();toggle(true)
   stop=false
   $('progress').hidden=false
   $('progress').max=slots.length
   $('progress').value=0
   report('正在准备 '+slots.length+' 张图片…')
   const started=performance.now()
   try{
     ready=await prepare()
     if(!active()||stop)return
     progress=await api('plog-start',{p:ready})
     job=progress.job
     if(!active()||stop){await api('plog-cancel',{job});return}
     control('stop').hidden=false
     while(active()&&!progress.done&&!stop){
       await delay(90)
       progress=await api('plog-progress',{job})
       $('progress').value=progress.ready+progress.errors.length
       report('已完成 '+progress.ready+' / '+progress.total+' 张　'+progress.seconds.toFixed(1)+' 秒')
     }
     elapsed=(performance.now()-started)/1000
     if(!active())return
     if(stop||progress.cancelled){report('已取消，原片和项目未改变。');return}
     if(progress.errors.length){
       report(progress.errors.map(a=>'第 '+(a.i+1)+' 张 · '+a.reason).join('。')+'。可调整后重试。',true)
     }else{
       $('[data-result]').hidden=false
       report('已完成 '+slots.length+' 张 · 导入 '+importSeconds.toFixed(2)+' 秒 · 从点击到全部高清图可取 '+elapsed.toFixed(2)+' 秒')
     }
     const token=generation
    resultView().catch(err=>{if(token===generation&&active())report('高清预览读取失败，请重试。'+err.message,true)})
   }catch(err){report(err.message+'。原片和项目均保留。',true)}
   finally{control('stop').hidden=true;toggle(false)}
 }
 async function exportZip(){
   const started=performance.now()
   toggle(true)
   try{
     const zip=await (await request('plog-zip',{job})).blob()
     const zipSeconds=(performance.now()-started)/1000
     if(!active())return
     const a=document.createElement('a')
     a.download='实拍快发-'+slots.length+'张.zip'
     a.href=URL.createObjectURL(zip);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
     report('导入 '+importSeconds.toFixed(2)+' 秒 · 批处理 '+elapsed.toFixed(2)+' 秒 · 打包与下载准备 '+zipSeconds.toFixed(2)+' 秒 · 合计 '+(importSeconds+elapsed+zipSeconds).toFixed(2)+' 秒，不含人工等待。')
   }finally{toggle(false)}
 }
 async function save(fresh){
   if(!ready||!progress?.done||progress.errors.length||working)return
   toggle(true)
   try{
     if(fresh){
       await ctx.createProject(ready)
     }else{
       if(locked)throw Error('项目包含锁定图层，请另存新项目。')
       ctx.edit(()=>{
         const assets=new Map(p.assets.map(a=>[a.id,a]))
         for(const a of ready.assets)assets.set(a.id,a)
         const adopted=structuredClone(ready)
         Object.assign(p,{pages:adopted.pages,ratio:adopted.ratio,expected:adopted.expected,groups:adopted.groups,
           direction:adopted.direction,name:adopted.name,assets:[...assets.values()],copyApproved:false})
       })
       ctx.close();ctx.pick?.(0);toast('批处理已应用，可撤销。请保存新版本。')
     }
   }finally{toggle(false)}
 }
 pane.onclick=async ev=>{
   const button=ev.target.closest('button')
   const key=button?.dataset.pg
   const card=ev.target.closest('[data-item]')
   const i=Number(card?.dataset.item)
   if(working&&key!=='stop')return
   try{
     if(key==='pick')return $('[data-import]').click()
     if(key==='start')return await batch()
     if(key==='stop'){stop=true;control('stop').disabled=true;try{return await api('plog-cancel',{job})}finally{control('stop').disabled=false}}
     if(key==='view'||(card&&ev.target.closest('.pg-photo')&&progress?.done&&card.querySelector('[data-pg=view]')))return await show(i)
     if(key==='zip')return await exportZip()
     if(key==='save'||key==='new')return await save(!plog||key==='new')
     if(!key)return
     if(key==='clear'){slots.length=0;importSeconds=0}
     if(key==='reset')slots[i].focus=focus()
     if(key==='remove')slots.splice(i,1)
     if(key==='up'||key==='down')slots.splice(i+(key==='up'?-1:1),0,slots.splice(i,1)[0])
     invalidate(true);list()
   }catch(err){report(err.message,true)}
 }
 pane.oninput=ev=>{
   if(working)return
   const input=ev.target
   if(input.matches('[data-consent]')){toggle(false);return}
   if(input.matches('[data-setting]')){invalidate();list();return}
   if(input.dataset.focus){
     const card=input.closest('[data-item]'),i=+card.dataset.item
     const hasOutput=!!job
     slots[i].focus[input.dataset.focus]=Number(input.value)
     input.nextElementSibling.textContent=input.value+'%'
     invalidate()
     if(hasOutput){
       pane.querySelectorAll('[data-item]').forEach((el,n)=>{
         el.querySelector('img').src='/thumb/'+slots[n].id
         el.querySelector('[data-download]').innerHTML=''
         position(el,n)
       })
     }
     position(card,i)
   }
 }
 $('[data-import]').onchange=ev=>{
   const files=[...ev.target.files]
   ev.target.value=''
   ingest(files)
 }
 pane.ondragstart=ev=>{
   drag=Number(ev.target.closest('[data-item]')?.dataset.item)
   if(!Number.isInteger(drag)||working)return ev.preventDefault()
   ev.dataTransfer.setData('text/plain',String(drag))
 }
 pane.ondragover=ev=>{ev.preventDefault();if(!working&&ev.dataTransfer.types.includes('Files'))$('[data-dropzone]').classList.add('over')}
 pane.ondragleave=()=>$('[data-dropzone]').classList.remove('over')
 pane.ondragend=()=>{drag=-1}
 pane.ondrop=ev=>{
   ev.preventDefault()
   $('[data-dropzone]').classList.remove('over')
   if(working)return
   if(ev.dataTransfer.files.length)return ingest([...ev.dataTransfer.files])
   const i=Number(ev.target.closest('[data-item]')?.dataset.item)
   if(Number.isInteger(i)&&drag>=0&&drag!==i){slots.splice(i,0,slots.splice(drag,1)[0]);invalidate(true);list()}
   drag=-1
 }
 list();invalidate()
}
