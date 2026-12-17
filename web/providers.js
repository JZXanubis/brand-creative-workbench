const css = [
  '.mdl-panel{color:#183b33;font-size:14px;line-height:1.65;overflow-wrap:anywhere}',
  '.mdl-panel [hidden]{display:none!important}',
  '.mdl-panel .mdl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:18px}',
  '.mdl-panel .mdl-engine{background:#f5f6f1;padding:18px;border:1px solid #dfe5da;border-radius:10px;min-width:0}',
  '.mdl-panel .mdl-photo{max-height:50vh;overflow:auto;background:#ebefe9}',
  '.mdl-panel .mdl-photo img{display:block;width:100%;max-width:none;max-height:46vh;object-fit:contain;cursor:zoom-in}',
  '.mdl-panel .mdl-photo img.zoom{width:auto;max-height:none;cursor:zoom-out}',
  '.mdl-panel textarea{resize:vertical;width:100%;box-sizing:border-box;line-height:1.75;font:inherit}',
  '.mdl-panel :is(input[type=password],input[type=text],select){display:block;width:100%;margin:7px 0;box-sizing:border-box;height:38px}',
  '.mdl-panel .mdl-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-top:12px}',
  '.mdl-panel .mdl-spread{justify-content:space-between;margin:0 0 12px}',
  '.mdl-panel .mdl-badge{color:#27624c;font-size:12px}',
  '.mdl-panel .mdl-note{color:#51645d;font-size:13px;margin:10px 0}',
  '.mdl-panel .mdl-danger{color:#984a2e}',
  '.mdl-panel .mdl-model{font:12px/1.65 Consolas,monospace;color:#456457;margin:4px 0 12px}',
  '.mdl-panel .mdl-out:not(:empty){margin-top:14px;padding:16px;border:1px solid #d9e2d8;border-radius:7px}',
  '.mdl-panel .mdl-out pre{white-space:pre-wrap;font-family:inherit;font-size:14px;line-height:1.75;max-height:32vh;overflow:auto;background:#f5f6f1;padding:14px;border-radius:6px}',
  '.mdl-panel .mdl-out input{accent-color:#164c3e;vertical-align:middle;margin-right:6px}',
  '.mdl-panel button{height:auto;white-space:normal}',
  '.mdl-panel .mdl-work{container-type:inline-size;min-width:0}',
  '.mdl-panel .mdl-split{display:grid;grid-template-columns:minmax(245px,35%) minmax(0,1fr);gap:20px;align-items:start}',
  '.mdl-panel .mdl-mode{display:flex;align-items:center;flex-wrap:wrap;gap:6px 22px;margin-bottom:15px}',
  '.mdl-panel .mdl-mode b{color:#194d3e}',
  '.mdl-panel .mdl-work[aria-busy=true]{pointer-events:none;opacity:.72}',
  '.mdl-panel [aria-pressed=true]{font-weight:600;background:#134f3e;color:#fff;border-color:#134f3e}',
  '.mdl-panel .mdl-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(142px,100%),1fr));gap:7px;max-height:33vh;overflow:auto}',
  '.mdl-panel .mdl-pick{cursor:pointer;border:1px solid #dbe0da;display:grid;grid-template-columns:20px 1fr;gap:4px;align-items:start;font-size:12px;line-height:1.5;border-radius:8px;padding:6px}',
  '.mdl-panel .mdl-pick:has(:checked){border-color:#367b62;background:#e6f1e9}',
  '.mdl-panel .mdl-pick:has(:disabled){opacity:.58;cursor:default}',
  '.mdl-panel .mdl-pick img{grid-column:1/-1;width:100%;height:84px;object-fit:contain;background:#e9eae6;border-radius:4px}',
  '.mdl-panel .mdl-pick img[data-kind=logo]{background:#63776f}',
  '.mdl-panel .mdl-pick span{overflow-wrap:anywhere}',
  '.mdl-panel .mdl-pick small{display:block;color:#597064}',
  '.mdl-panel .mdl-pick input{width:15px;height:15px;margin:2px 0 0;padding:0}',
  '.mdl-panel .mdl-split h4{font-size:13px;margin:10px 0 6px}',
  '.mdl-panel .mdl-brief{border-radius:8px;padding:14px;background:#f5f6f1}',
  '.mdl-panel .mdl-brief textarea{margin:8px 0 0;line-height:1.7;font-size:14px}',
  '.mdl-panel .mdl-brief [data-suffix]{white-space:pre-wrap}',
  '.mdl-panel .mdl-checks label:has([data-word]){white-space:pre-wrap}',
  '.mdl-panel .mdl-boundary{background:#fbf2e5;color:#8b4d20;font-size:13px;padding:8px 12px;border-radius:5px;margin:8px 0}',
  '.mdl-panel .mdl-receipt{border:1px solid #d0ddd2;border-radius:7px;padding:16px;margin:15px 0 0}',
  '.mdl-panel .mdl-receipt label{display:block;margin:8px 0}',
  '.mdl-panel .mdl-receipt ul{padding-left:20px;margin:6px 0}',
  '.mdl-panel .mdl-small{font-size:12px;color:#566b5e}',
  '.mdl-panel .mdl-checks{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(254px,100%),1fr));margin:14px 0 8px}',
  '@container(max-width:760px){.mdl-panel .mdl-split{grid-template-columns:1fr}.mdl-panel .mdl-choices{max-height:26vh}.mdl-panel .mdl-brief{padding:10px}}',
].join('')

const engines = {analysis:'需求智能拆解引擎',copy:'文案生成引擎',image:'视觉生图引擎'}
const local = {analysis:'本地拆解',copy:'本地撰写',image:'本地照片 / 网页协同'}
const description = {
  analysis:'在「放需求」中选择在线拆解。只在核对文字并确认费用后发送。',
  copy:'根据当前品牌的已确认信息切换文案角度，选稿后可继续编辑。',
  image:'在摄影素材中生成无字提示词，再把获准的照片拖回画布。'
}

export async function providersPanel(root,ctx){
  const {p,i,api,edit,esc,toast,close}=ctx
  const panel=document.createElement('div')
  panel.className='mdl-panel'
  panel.textContent='正在读取本机设置…'
  root.replaceChildren(panel)
  const dialog=root.closest('dialog')
  const visible=()=>panel.isConnected && (!dialog || dialog.open)
  const $=s=>panel.querySelector(s)
  dialog?.addEventListener('close',()=>panel.replaceChildren(),{once:true})
  let status,working=false
  try{
    status=await api('model-status',{})
  }catch(e){
    panel.textContent=e.message+' 可以继续使用本地功能。'
    return
  }
  if(!visible())return
  ctx.runtime?.(status.online)
  panel.innerHTML='<style>'+css+'</style><p>需求拆解、视觉生图与文案使用独立配置，保存不会联网。每次发送前请核对文字、附件与费用。</p>'+
    '<div class="mdl-grid"></div><div class="mdl-out" aria-live="polite"></div>'+
    '<p class="mdl-note">密钥由当前 Windows 账户加密保管，不写入项目和导出包。切回本地会保留密钥，需要移除时可单独清除。</p>'
  const out=$('.mdl-out')
  const cards={}
  function message(msg,bad=false){
    const note=document.createElement('div')
    note.className=bad?'mdl-danger':''
    note.textContent=msg
    out.replaceChildren(note)
  }
  function lock(locked){
    working=locked
    for(const el of panel.querySelectorAll('.mdl-engine fieldset'))el.disabled=locked
  }
  function act(handler){
    return async()=>{
      if(working||!visible())return
      lock(true)
      try{await handler()}
      catch(e){if(visible())message('操作失败 · '+e.message+'。原稿未改动。',true)}
      finally{lock(false)}
    }
  }
  for(const kind of Object.keys(engines)){
    const block=document.createElement('div')
    block.className='mdl-engine'
    $('.mdl-grid').append(block)
    const items=Object.entries(status.services).filter(([,s])=>s.kind===kind)
    block.innerHTML='<fieldset style="padding:0;border:0;min-width:0;margin:0">'+
      '<div class="mdl-row mdl-spread"><strong>'+engines[kind]+'</strong><span class="mdl-badge"></span></div>'+
      '<select aria-label="'+engines[kind]+'"><option value="local">'+local[kind]+'</option>'+
      items.map(([id,s])=>'<option value="'+esc(id)+'">'+esc(s.label)+'</option>').join('')+'</select>'+
      '<div class="mdl-note"></div><div class="mdl-model"></div>'+
      '<label>API Key<input type="password" autocomplete="new-password" autocorrect="off" spellcheck="false" maxlength="1024"></label>'+
      '<div class="mdl-row"><button data-app="save">保存并启用</button><button data-app="clear" class="mdl-danger">清除密钥</button>'+
      '<button data-app="local">切回本地</button></div><div class="mdl-row"><button data-app="run" class="primary"></button></div></fieldset>'
    const sel=block.querySelector('select'), input=block.querySelector('input[type=password]')
    const btn=action=>block.querySelector('[data-app="'+action+'"]')
    const isImage=kind==='image',analysis=kind==='analysis',configurable=isImage||analysis
    const remote=analysis?'astra':'gpt',fallback=''
    block.dataset.engine=kind
    if(configurable){
      input.parentNode.insertAdjacentHTML('afterend','<div data-gpt><label>HTTPS 域名<input type="text" list="mdl-list-'+kind+'" data-host autocomplete="off" spellcheck="false"></label>'+
        '<datalist id="mdl-list-'+kind+'"></datalist><div data-extra><p class="mdl-danger">新域名会接收此域专用密钥与提示词。仅在核实运营方后，重新输入完整域名加入允许列表。</p>'+
        '<input type="text" data-confirm aria-label="重新输入完整域名" autocomplete="off"><button data-app="allow">确认允许该域名</button></div>'+
        '<label>模型名<input type="text" data-model maxlength="96" autocomplete="off" spellcheck="false"></label>'+
        (analysis?'<small>仅发送核对后的需求与结构要求。配置仅用于拆解，不会调用文案或视觉配置。</small>':'<small>纯文字使用 /v1/images/generations。带图功能需使用支持附件的服务和型号，经单次授权后通过 /v1/images/edits 发送。密钥按域名分别保存。</small>')+
        '<div><button data-app="config">仅保存域名与型号，切回本地</button></div></div>')
    }
    const host=block.querySelector('[data-host]'),model=block.querySelector('[data-model]')
    const confirm=block.querySelector('[data-confirm]')
    const domain=()=>host.value.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'')
    const chosen=()=>status.services[remote].domains.find(d=>d.host===domain())
    function resetDomain(){
      if(!configurable)return
      block.querySelector('datalist').innerHTML=status.services[remote].domains.map(d=>'<option value="'+esc(d.host)+'"></option>').join('')
      host.value=status.services[remote].host
      model.value=status.services[remote].model
      confirm.value=''
    }
    function update(){
      const current=status.active[kind],id=sel.value,s=status.services[id],gpt=id===remote
      const saved=gpt?chosen():s
      const dirty=gpt&&(domain()!==s.host || model.value!==s.model)
      if(configurable){
        block.querySelector('[data-gpt]').hidden=!gpt
        block.querySelector('[data-extra]').hidden=!gpt||!!saved
        btn('config').disabled=!saved
      }
      block.querySelector('.mdl-badge').textContent='当前 · '+(status.services[current]?.label || local[kind])
      block.querySelector('.mdl-note').textContent=status.errors?.[kind]||(!s?description[kind]:!saved?.saved?'未配置':saved.checked&&(!gpt||saved.model===model.value)?'已保存，曾收到可用结果':'已保存，尚未验证')
      block.querySelector('.mdl-model').textContent=gpt?(saved?'https://'+saved.host+(analysis?'/v1/chat/completions': '/v1/images/generations'):'域名尚未允许'):s?s.model+' · '+s.host:''
      input.parentNode.hidden=!s
      input.disabled=gpt&&!saved
      input.placeholder=saved?.saved?'••••••••　留空沿用，输入新值可更新':'仅在本机保存'
      btn('save').hidden=!s || current===id && !input.value && !dirty
      btn('save').disabled=gpt&&!saved
      btn('save').textContent=current===id&&!dirty?'更新密钥':'保存并启用'
      btn('clear').hidden=!saved?.saved
      btn('local').hidden=current==='local'
      btn('run').hidden=analysis?true:isImage?current!==id && current!=='local':!s||current!==id
      btn('run').disabled=!!input.value||!!dirty
      btn('run').textContent=isImage?'AI 生成本页无字配图':'预览文案请求'
    }
    cards[kind]=update
    sel.value=status.active[kind]
    resetDomain()
    sel.onchange=()=>{input.value='';out.replaceChildren();resetDomain();update()}
    input.oninput=()=>{out.replaceChildren();update()}
    if(configurable){
      host.oninput=()=>{
        input.value='';confirm.value=''
        model.value=chosen()?.model||fallback
        out.replaceChildren();update()
      }
      model.oninput=()=>{out.replaceChildren();update()}
      btn('allow').onclick=act(async()=>{
        status=await api('model-allow',{kind,host:host.value.trim(),confirmation:confirm.value.trim()})
        const added=domain()
        resetDomain()
        host.value=added
        host.oninput()
        message('已加入本机允许列表。此域需单独配置密钥。')
      })
      btn('config').onclick=act(()=>save(remote,false,true))
    }
    async function save(provider,clear=false,configureOnly=false){
      const key=clear||provider==='local'||configureOnly?'':input.value
      const extras=provider===remote?{host:host.value.trim(),model:model.value.trim(),configureOnly}:{}
      input.value=''
      update()
      status=await api('model-save',{kind,provider,key,clear,...extras})
      ctx.runtime?.(status.online)
      if(!visible())return
      sel.value=clear||configureOnly?provider:status.active[kind]
      if(!clear)resetDomain()
      update()
      message(clear?'已清除此服务的密钥。':provider==='local'?'已切回本地。':'本机设置已保存，本次未请求在线服务。')
    }
    btn('save').onclick=act(()=>save(sel.value))
    btn('local').onclick=act(()=>save('local'))
    btn('clear').onclick=act(async()=>{
      if(window.confirm('清除 '+(sel.value===remote?domain():status.services[sel.value].label)+' 在本机保存的密钥？'))await save(sel.value,true)
    })
    btn('run').onclick=act(()=>isImage?imageFlow(out,ctx):preview(kind,sel.value))
    update()
  }

  async function preview(kind,provider){
    const s=status.services[provider]
    const version=JSON.stringify(p)
    const check=()=>{if(version!==JSON.stringify(p))throw Error('项目已变化，请重新预览')}
    const d={kind,p,i}
    const view=await api('model-preview',d)
    if(!visible())return
    if(view.provider!==provider)throw Error('设置已变化，请重新打开面板')
    check()
    out.innerHTML='<strong>'+esc(s.label)+' · '+esc(s.model)+'</strong>'+
      '<p class="mdl-note">仅将以下文字发送到 '+esc(s.host)+'，不上传原件、照片或参考图。服务商可能扣除额度或收取费用。</p>'+
      '<pre></pre><label><input type="checkbox">内容已脱敏且获准发送，我了解可能产生费用</label>'+
      '<div class="mdl-row"><button class="primary" disabled>确认并发送一次</button><button data-cancel>取消</button></div>'
    out.querySelector('pre').textContent=view.prompt
    out.querySelector('[data-cancel]').onclick=()=>out.replaceChildren()
    const approve=out.querySelector('input'),send=out.querySelector('.primary')
    approve.onchange=()=>{send.disabled=!approve.checked}
    out.scrollIntoView({block:'nearest'})
    send.onclick=act(async()=>{
      if(!approve.checked)return
      check()
      message(s.label+' 调用中，请稍候。关闭窗口会放弃回填，已发出的请求仍可能计费。')
      const result=await api('model-send',{...d,approved:true,ticket:view.ticket})
      if(!visible())return
      check()
      if(result.provider!==provider || result.project!==p.id || (kind==='image' && result.page!==p.pages[i]?.uid)){
        throw Error('返回结果与当前页面不匹配')
      }
      status.services[provider].checked=true
      cards[kind]()
      reviewCopy(result.copy,check)
    })
  }

  function reviewCopy(copy,check){
    out.innerHTML='<strong>核对新稿</strong><p class="mdl-note">请复核事实并检查发布风险。采用后可在文案区继续编辑。</p><pre></pre>'+
      '<div class="mdl-row"><button class="primary">采用新稿</button><button data-cancel>保留原稿</button></div>'
    out.querySelector('pre').textContent=[copy.title,copy.body,copy.tags,copy.comment].join('\n\n')
    out.querySelector('[data-cancel]').onclick=()=>out.replaceChildren()
    out.querySelector('.primary').onclick=act(()=>{
      check()
      edit(()=>{
        p.copy=copy
        p.copyPreset=''
        p.copyHook=''
        p.copySource='live'
        p.copyApproved=false
      })
      close()
      toast('Gemini 调用成功，新稿已应用，请复核后保存。')
    })
  }

}

export async function analyzeText(ctx,text){
  const {api,esc}=ctx
  const data={kind:'analysis',text}
  const view=await api('model-preview',data)
  if(view.provider!=='astra'||view.prompt!==text||!view.ticket)throw Error('拆解预览已变化，请重新核对')
  const dialog=document.createElement('dialog')
  dialog.className='mdl-panel'
  dialog.style.cssText='width:min(760px,92vw);max-height:88vh;overflow:auto;padding:24px;border:1px solid #dfe5da;border-radius:12px'
  dialog.innerHTML=`<style>${css}</style><h2>核对在线拆解</h2>
    <p class="mdl-model">${esc(view.endpoint)} · ${esc(view.model)}</p>
    <p>仅发送以下文字与结构要求。不会发送文档、附件、历史资料或其他项目。结果需人工核对。</p>
    <pre data-analysis-text>${esc(view.prompt)}</pre>
    <details><summary>查看结构要求</summary><pre>${esc(view.system)}</pre></details>
    <label><input type="checkbox" data-authorize>已脱敏并获准发送以上文字，我了解本次请求可能计费</label>
    <div class="mdl-row"><button class="primary" disabled data-go>确认计费并拆解一次</button><button data-cancel>取消</button></div>
    <p role="status"></p>`
  document.body.append(dialog)
  const send=dialog.querySelector('[data-go]'),ok=dialog.querySelector('[data-authorize]')
  let working=false
  return new Promise((resolve,reject)=>{
    const finish=value=>{dialog.close();dialog.remove();resolve(value)}
    dialog.oncancel=e=>{e.preventDefault();finish(null)}
    dialog.querySelector('[data-cancel]').onclick=()=>finish(null)
    ok.onchange=()=>{send.disabled=working||!ok.checked}
    send.onclick=async()=>{
      if(working||!dialog.open||!ok.checked||send.disabled)return
      working=true
      send.disabled=ok.disabled=true
      dialog.querySelector('[role=status]').textContent='等待在线拆解结果。关闭窗口将放弃回填，已发送的请求仍可能计费。'
      try{
        const result=await api('model-send',{...data,approved:true,ticket:view.ticket,provider:view.provider,model:view.model,host:view.host,endpoint:view.endpoint})
        if(!dialog.open)return
        if(!result.plan?.pages?.length||result.plan.raw!==text)throw Error('未收到与本次需求相符的建议')
        finish(result.plan)
      }catch(e){
        if(!dialog.open)return
        dialog.close()
        dialog.remove()
        reject(e)
      }
    }
    dialog.showModal()
  })
}

export function localEditPanel(root,ctx){
  return generatePanel(root,ctx,true)
}

export async function generatePanel(root,ctx,editing=false){
  const panel=document.createElement('div')
  panel.className='mdl-panel'
  panel.innerHTML='<style>'+css+'</style><div class="mdl-out" aria-live="polite"></div>'
  root.replaceChildren(panel)
  await imageFlow(panel.querySelector('.mdl-out'),ctx,editing)
}

const modes={edit:'基于当前画面让 AI 局部修改',photo:'高质感无字照片 + 工作台精排',direct:'AI 参考样图整图直出'}
const roles={current:'当前成图',reference:'风格参考',portrait:'本人或产品原照',logo:'官方 Logo'}
const withoutNames=list=>list.map(({id,role})=>({id,role}))
const sameFiles=(a,b,names=false)=>{
  const keys=items=>JSON.stringify(items.map(({id,role,name,filename})=>[id,role,names?name:'',names?filename:'']))
  return keys(a)===keys(b)
}
const thumbUrl=s=>/^\/(?:logo|(?:thumb|img)\/[\w-]+)$/.test(s||'')?s:''

// 页面与设置中的入口共用此状态。候选、票据和本轮授权只活在本次弹窗中。
async function imageFlow(out,ctx,editing=false){
  const {api,p,i,esc,request,edit,close,toast}=ctx
  const q=p.pages[i], stamp=JSON.stringify(p), dialog=out.closest('dialog')
  const box=document.createElement('div')
  box.className='mdl-work'
  out.replaceChildren(box)
  const $=selector=>box.querySelector(selector)
  const visible=()=>box.isConnected&&(!dialog||dialog.open)
  const check=()=>{
    const live=ctx.current?.()||ctx
    if(live.p!==p||live.i!==i||JSON.stringify(p)!==stamp)throw Error('页面或项目已变化，请回原页重新预览')
  }
  if(!q){box.textContent='请先导入并确认需求，再选中要配图的页面。';return}
  const ratio=q.ratio||p.ratio
  const page='第 '+(i+1)+' 页 · '+(q.name||q.role)+' · '+ratio
  const graphic=[4,7].includes(Number(q.kind))
  const retainStyle=()=>graphic||styleLocked()||['countdown','lesson','story','collage'].includes(q.layout[ratio].style)
  const current={id:'current',role:'current'}
  let editText='',changeKey='',newValue='',baseURL=''
  const changeOptions=[]
  const add=(key,label,v)=>{if(v)changeOptions.push({key,label,before:v})}
  add('title','标题',q.title)
  add('body','正文',q.body)
  add('number','大数字',q.number)
  add('unit','单位',q.unit)
  for(const k of q.fields||[])if(!['skip','pending'].includes(p.fields[k]?.status))add('field:'+k,p.fields[k]?.label||'字段',p.fields[k]?.value)
  for(const [i,step] of (q.steps||[]).entries())for(const k of ['title','body'])add('step:'+i+':'+k,'第 '+(i+1)+' 段'+(k==='title'?'标题':'正文'),step[k])
  const changeNow=()=>changeOptions.find(x=>x.key===changeKey)
  function writeChange(trial,row,diff){
    if(!diff)return
    const [key,n,part]=diff.key.split(':')
    if(key==='field'){
      const index=Number(n), prior=trial.fields[index]
      const revised={...prior,value:diff.after}
      if(trial.pages.some(other=>other!==row&&other.fields?.includes(index))){
        const own=trial.fields.push(revised)-1
        row.fields=row.fields.map(k=>k===index?own:k)
      }else trial.fields[index]=revised
    }else if(key==='step')row.steps[Number(n)][part]=diff.after
    else row[key]=diff.after
  }
  function textChanges(){
    return `<h4>本轮修改范围</h4>
      <div class="mdl-photo"><img alt="本轮基图" src="${esc(baseURL)}"></div>
      <p class="mdl-small">第 ${i+1} 页 · v${p.rev??0} 当前画面含原有文字和图片。仅在本轮确认后发送。</p>
      <label>如需改字，选择一处已确认文字
      <select data-diff><option value="">只改图标或配色，文字不变</option>
      ${changeOptions.map(x=>`<option value="${esc(x.key)}" ${x.key===changeKey?'selected':''}>${esc(x.label)} · ${esc(x.before.slice(0,36))}</option>`).join('')}</select></label>
      <div data-before></div>
      <label data-new-label>更改后的完整文字<textarea rows="3" data-new maxlength="6000"></textarea></label>
      <p class="mdl-small">仅在目检并确认采用后回写本页。其他页使用的共用字段保留原值。</p>`
  }
  const edits=new Map()
  let settings,plan,mode=editing?'edit':'photo',reshape=false,chosen=editing?[current]:[],originalId='',epoch=0,attempt=0,sending=false
  const promptKey=()=>mode+':'+reshape+':'+originalId+':'+JSON.stringify(withoutNames(chosen))
  // 只把本轮临时指定的身份依据传给本机预览。未经勾选、计费和目检不改画布。
  const requestData=()=>{
    const draft=originalId?{...p,pages:p.pages.map((row,n)=>n===i?{...row,person:originalId}:row)}:p
    return {kind:'image',p:draft,i,mode,reshape,attachments:withoutNames(chosen),
      ...(editing?{prompt:editText,change:changeKey&&newValue.trim()&&changeNow()?.before!==newValue?{key:changeKey,value:newValue}:null}:{})}
  }
  const hide=()=>{
    epoch++
    attempt++
    if(out.closest('.mdl-panel')?.querySelector('.mdl-engine'))out.replaceChildren()
    else close()
  }
  function fail(e){
    if(!visible())return
    attempt++
    sending=false
    box.innerHTML='<div class="mdl-boundary"></div><div class="mdl-row"><button data-retry>重新核对</button><button data-local>摄影素材</button><button data-cancel>取消</button></div>'
    $('.mdl-boundary').textContent='本次未应用 · '+e.message+'。原稿已保留，不会自动重试。'
    $('[data-retry]').onclick=()=>imageFlow(out,ctx,editing)
    $('[data-local]').onclick=()=>ctx.media()
    $('[data-cancel]').onclick=hide
  }
  function targetLabel(){
    if(editing)return '局部改图 · 对照基图检查未改区域，采用后可继续下一轮'
    if(mode==='direct')return '整张成图，不重复叠加本地文字和标识'
    if(reshape&&!chosen.some(x=>x.role==='portrait'))return '真人或产品保真重塑 · 等待选择原照'
    if(plan.target==='bg')return '仅替换本页无人背景，保留人物'
    if(chosen.some(x=>x.role==='portrait'))return '真人或产品保真重塑 · 无字照片，保留原片'
    return '仅替换本页无字照片'
  }
  const effectiveLocks=()=>({...q.locks})
  const styleLocked=()=>[effectiveLocks(),p.groups['g'+q.group]?.locks].some(locks=>Object.values(locks||{}).some(Boolean))
  function lockReason(){
    const layer=p.groups['g'+q.group]?.locks||{},locks=effectiveLocks()
    if(styleLocked()&&q.layout[ratio].style==='minimal')return '当前为锁定的纯字版式，请先切换到带图版式。'
    if(plan.target==='bg'){
      if(layer.bg)return '背景已锁定，请先在专业微调中解锁。'
      if(p.pages.some(x=>x!==q&&x.group===q.group&&x.mode!=='photo'))return '背景与其他页面共用，请先将本页单独分组。'
    } else {
      if(locks.photo||locks.fg||q.mode!=='photo'&&layer.bg)return '本页摄影素材已锁定，请先在专业微调中解锁。'
      if(mode!=='photo'&&styleLocked())return '本页有锁定图层，请先解锁再替换整张成图。'
    }
    return ''
  }
  function panelInfo(service){
    return `<div class="mdl-row mdl-spread"><strong>${esc(page)}</strong><span class="mdl-small">${esc(p.brand?.name)} · ${esc(p.name)} · 版本 ${esc(p.rev)}</span></div>
      <div>${esc(service.label)} · ${esc(plan.model)} · 请求 ${esc(plan.size)} · 导出 ${esc(plan.exportSize)}${['2:3','9:16'].includes(ratio)?' · 原片等比置入长竖画幅':''}</div>
      <div class="mdl-model" data-endpoint>${esc(plan.endpoint)}</div>`
  }
  function picker(){
    if(!plan.canUpload)return '<div class="mdl-note">当前组合仅允许发送文字。带图功能需使用支持附件的服务和型号。</div>'
    const available=plan.available||[]
    const order=mode==='direct'?['logo','portrait','reference']:['portrait','reference','logo']
    const uses=new Map((p.inspiration||[]).map(a=>[a.id,a.uses||[]]))
    return order.map(role=>{
      const choices=available.map((a,n)=>({...a,n})).filter(x=>x.role===role)
      if(!choices.length)return ''
      const count=chosen.filter(x=>x.role===role).length
      const limit=role==='reference'?3:1
      const label=role==='portrait'?'本人或产品保真重塑 · 仅选授权原照':roles[role]
      return `<h4>${label}　<small>已选 ${count} / ${limit}</small></h4>
        ${count===limit&&choices.length>limit?`<p class="mdl-boundary">最多选 ${limit} 张，取消一张后可更换。</p>`:''}
        <div class="mdl-choices" data-list="${role}">${choices.map(a=>{
          const src=thumbUrl(a.url)
          const selected=chosen.some(x=>x.id===a.id&&x.role===role)
          const disabled=!selected&&count>=limit
          const source=role==='reference'?(uses.has(a.id)?'灵感板 · '+uses.get(a.id).join('、'):q.refs?.[a.id]?'本页参考 · '+q.refs[a.id]:'参考库'):''
          return `<label class="mdl-pick" title="${esc(a.name)}">
            ${src?`<img data-kind="${role}" src="${esc(src)}" alt="${esc(a.name)}" loading="lazy">`:''}
            <input type="checkbox" data-attachment="${a.n}" data-role="${role}" ${selected?'checked':''} ${disabled?'disabled':''}>
            <span>${source?'<small>'+esc(source)+'</small>':''}${esc(a.name)}</span></label>`
        }).join('')}</div>`
    }).join('')||'<div class="mdl-note">本页暂无适用附件。可以先在灵感板或参考库中选图。</div>'
  }
  function originals(){
    if(!plan.canUpload)return ''
    const available=(plan.available||[]).filter(a=>a.role==='portrait')
    const items=plan.originals||available
    const selected=originalId||available[0]?.id
    const message='指定身份或实物依据后，还需勾选图片。只在采用候选后保留关联。'
    return `<details ${selected||reshape?'open':''}>
      <summary>指定真人或产品原照</summary>
      ${items.length?`<select aria-label="本次真人或产品原照" data-original-choice>
        <option value="">沿用本页原照设置</option>
        ${items.map(a=>`<option value="${esc(a.id)}" ${a.id===selected?'selected':''}>${esc(a.name)}</option>`).join('')}
      </select><div class="mdl-small">${message}</div>`:
      `<div class="mdl-small">请先在摄影素材中导入并审核获准原照。</div>`}
    </details>`
  }
  async function refreshPlan(){
    const current=++epoch
    attempt++
    const position=[...box.querySelectorAll('[data-list]')].map(x=>[x.dataset.list,x.scrollTop])
    if(!box.hasChildNodes())box.textContent='正在本机准备提示词与附件清单…'
    box.setAttribute('aria-busy','true')
    box.inert=true
    $('[data-checkout]')?.replaceChildren()
    try{
      check()
      const next=await api('model-plan',requestData())
      if(current!==epoch||!visible())return
      check()
      if(!sameFiles(next.attachments||[],chosen)||next.mode&&next.mode!==mode)throw Error('本次附件或生成方式已变化，请重新选择')
      plan=next
      chosen=plan.attachments||[]
      if(!editing&&chosen.length&&( !plan.canUpload||!plan.model||!plan.endpoint?.startsWith('https://')))throw Error('该地址不允许接收图片')
      draw()
      for(const [role,top] of position){
        const list=$('[data-list="'+role+'"]')
        if(list)list.scrollTop=top
      }
    }catch(e){if(current===epoch)fail(e)}
    finally{
      if(current===epoch){
        box.removeAttribute('aria-busy')
        box.inert=false
      }
    }
  }
  function draw(){
    const service=settings.services[plan.provider]
    const heading=dialog?.querySelector('#mt')
    if(heading&&!out.closest('.mdl-panel')?.querySelector('.mdl-engine'))
      heading.textContent=editing?modes.edit:mode==='direct'?'AI 参考样图整图直出':'AI 生成本页无字配图'
    const configured=settings.active.image===plan.provider&&service?.saved
    const reason=lockReason()||(!plan.supported&&!(editing&&plan.reason==='请填写本轮一句话局部指令')?(plan.reason||'本次生成条件尚未满足，请检查附件与画幅。'):'')
    const ready=configured&&!reason
    const description=editing?'当前成图为本轮必需附件。可另选原照、标识或风格参考。':mode==='photo'
      ?(graphic?'生成无字平面主视觉。如需模型完成图文排版，请选整张直出。':'先生成无字照，再由本地排版叠加原文和标识。参考图最多 3 张。')
      :'由模型绘制照片、文字和标识。需勾选参考海报、官方 Logo 和适用原照，逐字核对后才能采用。'
    box.innerHTML=`<div class="mdl-mode">
        <b data-mode-label>${modes[mode]}</b>
        <label><input type="checkbox" data-mode="direct" ${mode==='direct'?'checked':''} ${plan.canUpload?'':'disabled'}>连同参考图的平面版式与文字直接生成整张海报</label>
      </div>
      <div class="mdl-split">
        <div><strong>本次附件</strong><div class="mdl-note">${description}</div>
          ${editing?textChanges():''}
          ${originals()}
          ${plan.canUpload&&mode==='photo'&&((plan.available||[]).some(x=>x.role==='portrait')||q.person||q.kind===3)
            ?`<label><input type="checkbox" data-reshape ${reshape?'checked':''}>保留真人或产品，重塑场景与光影</label>` : ''}
          ${picker()}
          <p class="mdl-small">在灵感板或参考库勾选用途后，可在这里选择参考图。仅选本次获准使用的文件，发送前还需确认。更换附件将更新提示词并清除确认。</p>
        </div>
        <div class="mdl-brief">
          ${panelInfo(service)}
          <b data-target>${targetLabel()}</b>
          ${mode==='photo'?'<div class="mdl-small">'+(retainStyle()?'保留本页现有版式。':'采用候选后，本页将切换为「纪实杂志」版式。')+'</div>':''}
          ${!configured?'<div class="mdl-boundary">在线生图未配置或未启用。当前仅在本机预览，可复制提示词或导入照片。</div>':''}
          ${reason?`<div class="mdl-boundary" data-reason>${esc(reason)}</div>`:''}
          <div class="mdl-note">${chosen.length?'已选 '+chosen.length+' 个附件。照片等比缩至长边不超过 1024 像素，JPEG 质量 90，官方标识保留 PNG。':'未选择附件。'}</div>
          <label>${editing?'本轮局部修改指令':'本次提示词'}<textarea rows="${editing?4:10}" data-prompt maxlength="6000" spellcheck="false"></textarea></label>
          <div class="mdl-note" data-suffix></div>
          <div class="mdl-row"><button data-copy>复制提示词</button>
            <button data-download>保存提示词 TXT</button><button data-local>导入本地照片</button>
            ${ctx.importDirect?'<button data-import-direct>导入整张海报</button>':''}<button data-settings>模型与接口设置</button></div>
          <div class="mdl-row">
            <button data-preview class="primary" ${ready?'':'disabled'}>预览本次请求</button>
            <button data-cancel>取消</button>
          </div><div class="mdl-small">预览在本机完成。仅在最终确认时调用一次，服务商可能计费。</div>
        </div>
      </div>
      <div data-checkout></div>`
    const field=$('[data-prompt]'),preview=$('[data-preview]'),checkout=$('[data-checkout]')
    field.value=editing?editText:(edits.get(promptKey())??plan.prompt)
    $('[data-suffix]').textContent=plan.suffix?'固定要求　'+plan.suffix.trim():''
    $('[data-mode]').onchange=e=>{
      if(sending||!e.target.isConnected)return
      mode=e.target.checked?'direct':'photo'
      reshape=false
      chosen=[]
      refreshPlan()
    }
    if(editing){
      $('[data-mode]').closest('label').remove()
      const before=$('[data-before]'),after=$('[data-new]')
      function updateDiff(){
        const item=changeNow()
        before.textContent=item?'原文　'+item.before:''
        $('[data-new-label]').hidden=!item
        after.value=newValue
        checkout.replaceChildren()
        attempt++
        preview.disabled=!ready||!field.value.trim()||!!item&&(!newValue.trim()||newValue===item.before)
      }
      $('[data-diff]').onchange=e=>{changeKey=e.target.value;newValue='';updateDiff()}
      after.oninput=()=>{newValue=after.value;updateDiff()}
      $('[data-prompt]').placeholder='输入一句话，例如只调整指定图标或配色。修改文字时，请先逐项核对新旧原文。'
      updateDiff()
    }
    if($('[data-original-choice]'))$('[data-original-choice]').onchange=e=>{
      if(sending||!e.target.isConnected)return
      originalId=e.target.value
      reshape=mode==='photo'&&!!originalId
      chosen=chosen.filter(x=>x.role!=='portrait'&&x.id!==originalId)
      refreshPlan()
    }
    if($('[data-reshape]'))$('[data-reshape]').onchange=e=>{
      if(sending||!e.target.isConnected)return
      reshape=e.target.checked
      if(!reshape)chosen=chosen.filter(x=>x.role!=='portrait')
      refreshPlan()
    }
    for(const input of box.querySelectorAll('[data-attachment]'))input.onchange=()=>{
      if(sending||!input.isConnected)return
      chosen=[...box.querySelectorAll('[data-attachment]:checked')].map(x=>plan.available[+x.dataset.attachment])
      if(editing)chosen.unshift(current)
      if(mode==='photo'&&chosen.some(x=>x.role==='portrait'))reshape=true
      refreshPlan()
    }
    field.oninput=()=>{
      attempt++
      if(editing)editText=field.value
      edits.set(promptKey(),field.value)
      checkout.replaceChildren()
      preview.disabled=!ready||!field.value.trim()||!!changeKey&&(!newValue.trim()||changeNow()?.before===newValue)
    }
    $('[data-local]').onclick=()=>ctx.media()
    if(ctx.importDirect)$('[data-import-direct]').onclick=()=>ctx.importDirect()
    $('[data-settings]').onclick=()=>ctx.panel('模型与接口设置',providersPanel)
    $('[data-cancel]').onclick=hide
    $('[data-download]').onclick=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob(['\uFEFF'+field.value+(plan.suffix||'')],{type:'text/plain;charset=utf-8'}))
      a.download='第'+(i+1)+'页_'+modes[mode]+'_提示词.txt'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1500)
    }
    $('[data-copy]').onclick=async()=>{
      const text=field.value+(plan.suffix||'')
      try{await navigator.clipboard.writeText(text);toast('已复制本页提示词，未包含附件')}
      catch{
        const manual=$('[data-manual]')||document.createElement('textarea')
        manual.dataset.manual='copy'
        manual.readOnly=true
        manual.value=text
        box.append(manual)
        manual.select()
        toast('请按 Ctrl+C 复制所选内容')
      }
    }
    preview.onclick=async()=>{
      if(!ready||sending||preview.disabled||!visible())return
      const current=++attempt
      preview.disabled=true
      checkout.textContent='正在本机核对本次请求…'
      const {provider,host,model,size,endpoint,target,page:uid}=plan
      const binding={...requestData(),provider,host,model,size,endpoint,target,page:uid,prompt:field.value}
      try{
        check()
        if(editing){
          const updated=await api('model-plan',binding)
          if(current!==attempt||!visible())return
          if(!updated.supported)throw Error(updated.reason)
          plan=updated
          $('[data-suffix]').textContent=plan.suffix
        }
        const view=await api('model-preview',binding)
        if(current!==attempt||!visible())return
        check()
        if(!view.ticket||['provider','host','model','size','endpoint','target','page','prompt','mode'].some(k=>view[k]!==binding[k])
            ||view.suffix!==plan.suffix||view.literal!==plan.literal||view.project!==p.id||view.rev!==(p.rev??0)||!sameFiles(view.attachments||[],chosen,true)||field.value!==binding.prompt)
          throw Error('模型、发送内容或附件已变化，请重新核对')
        confirm(view,binding,checkout,current,field)
      }catch(e){if(current===attempt)fail(e)}
      finally{if(current===attempt&&preview.isConnected)preview.disabled=false}
    }
  }

  function confirm(view,binding,checkout,current,field){
    const attachments=view.attachments||[], direct=mode==='direct'
    if(direct&&(!view.literal?.trim()||!attachments.some(a=>a.role==='logo')||!attachments.some(a=>a.role==='reference')))
      throw Error('整稿缺少已确认文字、参考图或官方 Logo，请补齐后重试')
    if(attachments.length&&attachments.some(a=>!a.name||!a.filename||!roles[a.role]))
      throw Error('附件名称或用途无效，请重新选择')
    checkout.innerHTML=`<section class="mdl-receipt" aria-label="本次请求预览">
      <h3>确认本次请求 · ${modes[mode]}</h3>
      ${panelInfo(settings.services[view.provider])}
      <strong>${attachments.length?'将发送 '+attachments.length+' 张图片':'无图片，仅发送文字'}</strong>
      <ol data-files>${attachments.map(a=>`<li>${roles[a.role]}　${esc(a.name)} <span class="mdl-small">上传名　${esc(a.filename)}</span></li>`).join('')}</ol>
      ${editing?`<strong>基图 v${p.rev??0} · 本轮指令</strong><pre>${esc(view.prompt)}</pre>`:''}
      ${view.diff?`<strong>本页锁定原文变更</strong><pre>原文　${esc(view.diff.before)}\n改后　${esc(view.diff.after)}</pre><label><input type="checkbox" data-change-yes>已核对差异，仅在采用后将新文字回写至当前页</label>`:''}
      ${direct||editing?`<strong>本页逐字内容</strong><pre data-literal>${esc(view.literal)}</pre>`:''}
      <strong>完整提示词</strong><pre data-full>${esc(view.prompt+view.suffix)}</pre>
      <div class="mdl-boundary">当前在本机预览。发送后服务商可能收取费用，关闭窗口无法撤回已发请求。</div>
      ${attachments.length?'<label><input type="checkbox" data-permission>已逐项核对图片与用途，确认均已获准，仅同意本次向上述服务发送清单内图片</label>':''}
      ${direct?'<label><input type="checkbox" data-exact>已逐字核对本页原文，确认连同图片发送并生成完整海报</label>':''}
      <label><input type="checkbox" data-fee>已核对目标页、文字、地址、模型、尺寸和费用，同意本次发送并计费</label>
      <div class="mdl-row"><button class="primary" data-send disabled>确认计费并发送一次</button>
      <button data-revise>返回修改</button><button data-abort>取消</button></div>
    </section>`
    const permission=$('[data-permission]'), exact=$('[data-exact]'), fee=$('[data-fee]'),send=$('[data-send]')
    function approved(){return (!permission||permission.checked)&&(!exact||exact.checked)&&(!view.diff||$('[data-change-yes]')?.checked)}
    function update(){
      fee.disabled=!approved()
      if(fee.disabled)fee.checked=false
      send.disabled=fee.disabled||!fee.checked||sending
    }
    for(const node of checkout.querySelectorAll('input'))node.onchange=update
    update()
    $('[data-abort]').onclick=hide
    $('[data-revise]').onclick=()=>{attempt++;checkout.replaceChildren();field.focus()}
    send.onclick=async()=>{
      if(current!==attempt||!visible()||!send.isConnected||sending||!approved()||!fee.checked||send.disabled)return
      const started=performance.now()
      send.disabled=true
      sending=true
      try{
        check()
        if(field.value!==binding.prompt||!sameFiles(chosen,attachments,true))throw Error('请求已变化，请重新预览')
        const changeApproved=!!$('[data-change-yes]')?.checked
        box.innerHTML=`<strong>正在等待服务返回 · ${esc(page)}</strong>
          <p>已发出的请求仍可能计费。关闭窗口将放弃本次回填，不会自动重试。</p><button data-abandon>放弃回填</button>`
        $('[data-abandon]').onclick=hide
        const result=await api('model-send',{...binding,ticket:view.ticket,approved:true,
          attachmentsApproved:!!permission?.checked,directApproved:!!exact?.checked,changeApproved})
        if(current!==attempt||!visible())return
        check()
        if(result.provider!==view.provider||result.project!==p.id||result.page!==q.uid||result.target!==view.target||
           !/^a[0-9a-f]{64}$/.test(result.asset?.id)||![result.asset.w,result.asset.h].every(x=>Number.isInteger(x)&&x>0))
          throw Error('候选与原页不匹配，已停止替换')
        await review(result,view)
      }catch(e){if(current===attempt)fail(Error(e.message+' · 总计 '+((performance.now()-started)/1000).toFixed(1)+' 秒'))}
    }
    checkout.scrollIntoView({block:'start'})
  }

  async function review(result,view,repair=false){
    const {conflict}=await import('./assets.js')
    if(!visible())return
    check()
    const role=view.target,direct=role==='direct',original=chosen.find(a=>a.role==='portrait')
    const {id,w,h,alpha}=result.asset
    const meta={id,w,h,alpha,name:settings.services[view.provider].label+' · '+page,source:view.model,checked:true,generated:true}
    if(direct)meta.direct=true
    if(original){meta.original=original.id;meta.aiPortrait=true}
    if(editing){
      const inputId=q.directRatio===ratio&&q.printMode?q.direct:q.mode==='photo'?q.photo:q.fg
      const previous=p.assets.find(a=>a.id===inputId)
      const identity=original?.id||previous?.original||q.person
      if(identity){meta.original=identity;meta.aiPortrait=true}
    }
    const trial=structuredClone(p)
    const layout=trial.pages[i].layout[ratio]
    const row=trial.pages[i]
    const prior=trial.assets.find(a=>a.id===id)
    if(prior&&original&&prior.original!==original.id)throw Error('候选与已有原片或来源不一致，已停止替换')
    if(!prior)trial.assets.push(meta)
    else if(!prior.checked)Object.assign(prior,meta)
    if(meta.original)row.person=meta.original
    if(view.diff)writeChange(trial,row,view.diff)
    if(direct){
      row.core='A'
      delete row.savedPrintMode
      row.direct=id
      row.directRatio=ratio
      row.directText=view.literal
      row.printMode=repair?'repair':'direct'
      row.logoClean=false
      const corner=q.corner||q.logoCorner||'tr'
      row.corner=row.logoCorner=corner
      row.logoRect=['3:4','2:3','9:16'].includes(ratio)?
        {x:corner.endsWith('l')?2:81,y:corner.startsWith('b')?89:2,w:17,h:9}:
        {x:corner.endsWith('l')?2:78,y:corner.startsWith('b')?82:1,w:20,h:17}
    }else{
      delete row.savedPrintMode
      row.printMode=''
      if(role==='photo')row.mode='photo'
      const error=conflict(trial,row,role,meta)
      if(error)throw Error(error)
      if(role==='bg')trial.groups['g'+row.group].bg=id
      else row.photo=id
      if(!retainStyle())layout.style='magazine'
    }
    row.final=false
    box.textContent='正在本机预览候选与版式…'
    const preview=await request('preview',{p:trial,i})
    const warnings=JSON.parse(preview.headers.get('X-Render')||'{}').warnings||[]
    const image=await preview.blob()
    if(!visible())return
    check()
    const url=URL.createObjectURL(image)
    const release=()=>{
      URL.revokeObjectURL(url)
      dialog?.removeEventListener('close',release)
    }
    dialog?.addEventListener('close',release,{once:true})
    const scans=[
      graphic?'网格、线条、编号与阅读顺序正确，无多余内容':'光向、色温和投影一致，肤质或材质自然',
      ...(editing?['已对照原稿，非目标区域、人物、图标与锁定内容没有误改']:[]),
      ...(view.diff?['再次确认回写本页新原文　'+view.diff.after]:[]),
      ...(original?['已对照原照，人物五官、神态、姿态与衣着或产品外形、用色与细节一致']:[]),
      role==='bg'?'新背景无人，保留本页原主体':'主体完整，画幅和清晰度合适',
      direct?'无额外文字、水印或标识，只保留一枚准确的官方 Logo':'原片无新增字标或水印，套版文字清晰，单标无误',
      '已获准使用并脱敏'
    ]
    const frames=[
      ...(editing?[['本轮基图',baseURL]]:[]),
      ...(original?[['授权原照','/img/'+encodeURIComponent(original.id)]]:[]),
      [direct?'候选整稿':'候选原片','/img/'+encodeURIComponent(id)],
      [repair?'本地修标预览':direct?'整稿导出预览':'本地套版预览',url]
    ]
    const checklist=(items,attr)=>`<div class="mdl-checks">${items.map(text=>`<label><input type="checkbox" ${attr}>${esc(text)}</label>`).join('')}</div>`
    box.innerHTML=`<strong>目检候选 · ${esc(page)}</strong>
      <p>${targetLabel()} · 目标 ${ratio} · 请求 ${esc(view.size)} · 返回 ${w} × ${h} · 导出 ${esc(view.exportSize)} · 请求及解码 ${esc(result.seconds)} 秒</p>
      ${warnings.length?`<div class="mdl-boundary">套版检查 · ${esc(warnings.join('，'))}。请先修正后再定稿。</div>`:''}
      <div class="mdl-grid">${frames.map(([title])=>`<div>${title}<div class="mdl-photo"><img alt="${title}"></div></div>`).join('')}</div>
      <p class="mdl-small">点击图片切换原尺寸。原稿仍保留，采用后可撤销。发现错字、重影或身份偏差时请放弃。</p>
      ${direct?`<div class="mdl-row"><button data-repair>${repair?'退回原候选':'用官方 Logo 修正'}</button>
        <span class="mdl-small">${repair?'已在本机清理指定角落并叠加官方标识，请检查有无残影或误遮。':'仅在本机处理，不会再次计费。'}</span></div>
        <h4>逐项核对整稿原文</h4>${checklist(view.literal.split(/\r?\n/).filter(t=>t.trim()),'data-word')}`:''}
      ${checklist(scans,'data-check')}
      <div class="mdl-row"><button data-apply class="primary" disabled>${warnings.length?'采用为待修草稿 · ':'目检通过，确认替换'}第 ${i+1} 页${direct?'整稿':role==='bg'?'背景':'照片'}</button>
      ${editing?'<button data-continue disabled>采用并继续下一轮</button>':''}
      <button data-reject>放弃候选，保留原稿</button></div>`
    const images=[...box.querySelectorAll('img')],apply=$('[data-apply]')
    const next=$('[data-continue]')
    function ready(){
      apply.disabled=images.some(x=>!x.naturalWidth)||!!$('input:not(:checked)')
      if(next)next.disabled=apply.disabled||!!warnings.length
    }
    box.onchange=ready
    images.forEach((img,n)=>{
      img.onload=ready
      img.onerror=()=>{if(img.isConnected){release();fail(Error('候选或原照预览不可读'))}}
      img.onclick=()=>img.classList.toggle('zoom')
      img.src=frames[n][1]
    })
    if(direct)$('[data-repair]').onclick=async e=>{
      e.currentTarget.disabled=true
      release()
      try{await review(result,view,!repair)}catch(err){fail(err)}
    }
    $('[data-reject]').onclick=()=>{release();close();toast('已保留原稿')}
    if(next)next.onclick=()=>adopt(true)
    apply.onclick=()=>adopt(false)
    function adopt(again){
      try{
        check();ready()
        if(apply.disabled||!visible()||!apply.isConnected)return
        apply.disabled=true
        edit(()=>{
          p.assets=trial.assets
          if(view.diff)Object.assign(p,{fields:trial.fields,copyApproved:false,copyPreset:'',copyDrafts:{},copySource:''})
          p.pages[i]=row
          if(role==='bg')p.groups['g'+row.group].bg=id
        })
        release()
        if(again){
          URL.revokeObjectURL(baseURL)
          box.onchange=null
          imageFlow(out,ctx,true)
        }else close()
        toast('已采用第 '+(i+1)+' 页候选。可撤销或保存版本。')
      }catch(e){release();fail(e)}
    }
    box.scrollIntoView({block:'start'})
  }
  try{
    if(editing){
      const base=await (await request('preview',{p,i})).blob()
      if(!visible())return
      baseURL=URL.createObjectURL(base)
      dialog?.addEventListener('close',()=>URL.revokeObjectURL(baseURL),{once:true})
    }
    settings=await api('model-status',{})
    if(!visible())return
    await refreshPlan()
    if(visible())box.scrollIntoView({block:'start'})
  }catch(e){fail(e)}
}
