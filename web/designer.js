const css = [
  '.handoff{container-type:inline-size;font-size:14px;color:#1c3e34;line-height:1.65}',
  '.handoff .box{display:grid;grid-template-columns:minmax(215px,25%) minmax(0,1fr);gap:18px}',
  '.handoff .left{min-width:0}',
  '.handoff label,.handoff textarea,.handoff select{display:block;width:100%;box-sizing:border-box}',
  '.handoff label{font-weight:600;margin-bottom:14px}',
  '.handoff textarea,.handoff select{font-weight:400;line-height:1.55;margin-top:6px}',
  '.handoff textarea{min-height:96px}',
  '.handoff .tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px}',
  '.handoff .note{font-size:13px;color:#526b61;overflow-wrap:anywhere}',
  '.handoff .pad{background:#f3f5f0;padding:11px 13px;margin-top:12px;border-radius:6px}',
  '.handoff .feedback{max-height:18vh;overflow:auto}',
  '.handoff .msg{flex:1 1 235px;font-weight:500}',
  '.handoff .issue{color:#944326}',
  '.handoff iframe{border:1px solid #e3e5db;border-radius:6px;background:#f6f5f0;width:100%;height:66vh;box-sizing:border-box}',
  '.handoff button{height:auto;white-space:normal}',
  '@container(max-width:710px){.handoff .box{grid-template-columns:1fr}.handoff textarea{min-height:65px}.handoff iframe{height:70vh}}',
].join('')

export function designerPanel(root,ctx){
  const {p,i,edit,request,api,esc,toast}=ctx
  if(!p?.pages?.length){
    root.innerHTML='<p>请先在需求核对中添加页面。无需定稿即可交接。</p>'
    return
  }
  const el=document.createElement('div')
  el.className='handoff'
  root.replaceChildren(el)
  const $=s=>el.querySelector(s)
  const num=n=>String(n+1).padStart(2,'0')
  const dialog=root.closest('dialog')
  const visible=()=>el.isConnected&&(!dialog||dialog.open)
  el.innerHTML='<style>'+css+'</style><div class="tools"><div class="msg" role="status"></div>'+
    '<button data-do="preview">刷新执行单</button><button data-do="zip" class="primary">下载设计师交接 ZIP 包</button></div>'+
    '<div class="box"><div class="left"><label>逐页精修意见<select>'+
    p.pages.map((q,n)=>'<option value="'+n+'">'+num(n)+' · '+esc(q.name)+'</option>').join('')+
    '</select></label><label>满意、保留<textarea rows="3" name="keep" placeholder="哪些细节请保持原样？"></textarea></label>'+
    '<label>待改<textarea rows="3" name="change" placeholder="什么位置需要怎样调整？"></textarea></label>'+
    '<button data-do="save">保存项目版本</button>'+
    '<div class="pad"><strong>画布红点</strong><div class="note feedback"></div>'+
    '<div class="note">回到画布点「批注」可添加或编辑位置意见。</div></div>'+
    '<p class="note">执行单包含当前初稿、意见、标识与所选原图。仅下载到本机，请解压后打开「设计执行需求单.html」。</p>'+
    '</div><iframe title="设计执行需求单预览" sandbox="" referrerpolicy="no-referrer"></iframe></div>'
  const sel=$('select'),keep=$('[name=keep]'),change=$('[name=change]'),frame=$('iframe'),msg=$('.msg')
  let page=p.pages[i]||p.pages[0], busy=false, generation=0
  const say=(text,bad=false)=>{msg.textContent=text;msg.classList.toggle('issue',bad)}
  function show(){
    sel.value=String(p.pages.indexOf(page))
    keep.value=page.keep||''
    change.value=page.change||''
    const pins=p.annotations?.filter(a=>a.uid===page.uid&&a.ratio===p.ratio)||[]
    $('.feedback').innerHTML=pins.map((a,n)=>'<p>'+esc((n+1)+' · '+a.x+'% / '+a.y+'% · v'+a.rev)+'<br>'+esc(a.note)+'</p>').join('')||'当前画幅暂无红点'
  }
  function changed(){
    return (page.keep||'')!==keep.value || (page.change||'')!==change.value
  }
  function flush(){
    if(!changed())return
    edit(()=>{page.keep=keep.value;page.change=change.value;page.feedbackRev=p.rev})
  }
  function stale(){
    generation++
    say('意见已修改。请刷新执行单，下载会自动使用最新内容。',true)
  }
  sel.onchange=()=>{flush();page=p.pages[Number(sel.value)];show()}
  keep.oninput=change.oninput=stale
  keep.onchange=change.onchange=flush
  dialog?.addEventListener('close',flush,{once:true})
  show()

  async function run(action){
    if(busy||!visible())return
    flush()
    busy=true
    const version=++generation
    for(const btn of el.querySelectorAll('button'))btn.disabled=true
    const exporting=action==='zip'
    if(exporting)sel.disabled=keep.disabled=change.disabled=true
    try{
      if(exporting){
        say('正在整理高清初稿和已选原图…')
        const response=await request('designer',{p})
        const blob=await response.blob()
        if(!visible())return
        const link=document.createElement('a')
        link.href=URL.createObjectURL(blob)
        link.download='设计师交接包-v'+p.rev+'-'+p.ratio.replace(':','x')+'.zip'
        el.append(link)
        link.click()
        link.remove()
        setTimeout(()=>URL.revokeObjectURL(link.href),60000)
        say('已发起 ZIP 下载。请核对执行单中的缺失提示。')
        toast('设计师交接包仅保存在本机')
      }else{
        if(action==='save')await ctx.save('设计师精修意见')
        say('正在生成设计执行需求单…')
        const html=await api('design',{p})
        if(!visible()||generation!==version)return
        frame.srcdoc=html
        const missing=Number(/data-missing="(\d+)"/.exec(html)?.[1]||0)
        say(missing?'执行单有 '+missing+' 项待处理，请核对缺失清单。':'执行单已更新 · '+p.pages.length+' 页 · '+p.ratio,!!missing)
      }
    }catch(e){
      if(visible())say(e.message||'生成失败，请检查图片和页面后重试',true)
    }finally{
      busy=false
      for(const item of el.querySelectorAll('textarea,select,button'))item.disabled=false
    }
  }
  for(const button of el.querySelectorAll('button'))button.onclick=()=>run(button.dataset.do)
  run('preview')
}
