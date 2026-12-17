import {analyzeText} from './providers.js'

const kinds=['','官宣与倒计时','课程、产品或课表','真人名片','插画与商业平面','干货教学卡','拼版与分段叙事','文字宣言','实拍纪实 Plog']
const ratios={'4:3':'4:3 横版','3:4':'3:4 竖版','1:1':'1:1 方图','2:3':'2:3 长竖画报','9:16':'9:16 长竖攻略'}
const roles=['封面主图','系列分页','人物或产品介绍','自由单页']
const styles={dark:'暗调静奢大片',sun:'温润日光画报',minimal:'极简纯字海报',gallery:'居中画廊展签',magazine:'纪实杂志',lesson:'白框插图与要点',collage:'上下拼版',story:'分段横线叙事',countdown:'大数字官宣'}
const variants={illustration:'主题插画',grid:'虚线宫格',wire:'几何线框',map:'复古地图'}
const cores={A:'AI 设计与改图',B:'精排与拼版',C:'实拍批量快发'}
const corners={tr:'右上',tl:'左上',br:'右下',bl:'左下'}
const purposes=['构图','光影','字体','人物','配色']
const photoSlot=()=>({id:'',x:50,y:50,zoom:100})
const css=`
.pl-work{color:#173b32;line-height:1.58;container-type:inline-size;font-size:13px}
.pl-work *{box-sizing:border-box;min-width:0}
.pl-work [hidden]{display:none!important}
.pl-work :is(input,textarea,select,button){font:inherit;border:1px solid #cbd8d2;border-radius:6px;padding:7px 10px;background:white;color:#163f34;max-width:100%;height:auto}
.pl-work :is(input:not([type=checkbox]),textarea,select){display:block;width:100%;margin-top:4px}
.pl-work textarea{resize:vertical;line-height:1.7}
.pl-work :is(select,button){cursor:pointer}
.pl-work button:hover{background:#edf4f0}
.pl-work button.primary{background:#134638;color:white;border-color:#134638}
.pl-work button.primary:hover{background:#205b47}
.pl-work button:disabled{opacity:.48;cursor:default}
.pl-work :focus-visible{outline:2px solid #a98041;outline-offset:2px}
.pl-work label{display:block;color:#304e45;font-size:13px;margin:0}
.pl-work input[type=checkbox]{accent-color:#14523d;vertical-align:middle;margin:0 5px 1px 0}
.pl-work h3{font-size:17px;line-height:1.4;margin:0 0 7px}
.pl-work small,.pl-muted{color:#60736b;font-size:12px;line-height:1.55;overflow-wrap:anywhere}
.pl-work p{margin:5px 0}
.pl-work summary{font-weight:600;font-size:14px;cursor:pointer}
.pl-work details{border-top:1px solid #dce4df;padding:12px 0}
.pl-work details[open]>summary{margin-bottom:12px}
.pl-row{display:flex;align-items:center;gap:7px 12px;flex-wrap:wrap}
.pl-row.pl-edge{justify-content:space-between}
.pl-row .pl-grow{flex:1 1 120px}
.pl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:9px 12px;margin:8px 0}
.pl-span{grid-column:1/-1}
.pl-work .pl-banner{background:#f3f6f1;padding:16px 18px;border-radius:10px;margin-bottom:14px}
.pl-work .pl-banner label{font-size:14px}
.pl-work .pl-banner textarea{font-size:15px;min-height:100px}
.pl-work .pl-warn{margin:8px 0;background:#fff4df;color:#844e18;border-left:3px solid #c6914c;padding:8px 12px;white-space:pre-line}
.pl-work .pl-guide{color:#426c57;white-space:pre-line;margin:6px 0 10px}
.pl-work .pl-question{border:1px solid #e8dbc0;background:#fffdf6;border-radius:8px;padding:12px;margin:8px 0}
.pl-work .pl-question select{max-width:215px}
.pl-work .pl-fields{border-top:1px solid #e0e6e0;padding:12px 0}
.pl-work .pl-sources{padding:9px 12px;border-left:3px solid #ac9878;background:#f9f7f0;white-space:pre-wrap;max-height:220px;overflow:auto;overflow-wrap:anywhere}
.pl-work .pl-split{display:grid;grid-template-columns:minmax(185px,24%) minmax(0,1fr);gap:18px;align-items:start}
.pl-pages{display:grid;gap:6px;max-height:550px;overflow:auto;padding:1px 4px 3px 1px}
.pl-work .pl-pages button{display:block;width:100%;text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.5;padding:10px}
.pl-pages button[aria-current=true]{border-color:#3a7257;background:#ecf4ef;box-shadow:inset 3px 0 #367351}
.pl-work .pl-pages small{display:block}
.pl-preview{padding:12px 14px;background:#f1f6f2;border-left:3px solid #416e59;white-space:pre-line;overflow-wrap:anywhere}
.pl-bottom{position:sticky;bottom:0;background:white;padding:12px 1px;border-top:1px solid #dce3dd;z-index:1}
.pl-work .pl-refs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,155px),1fr));gap:10px;margin:10px 0}
.pl-ref{border:1px solid #dce4df;padding:8px;border-radius:7px}
.pl-ref img{width:100%;height:125px;display:block;object-fit:contain;background:#f4f4ef}
.pl-work .pl-ref button{padding:0;border:0;width:100%}
.pl-ref b{display:block;font-size:12px;margin:3px 0}
.pl-danger{color:#8c411d!important}
@container(max-width:720px){.pl-work .pl-split{grid-template-columns:1fr}.pl-pages{display:flex;max-height:none;overflow-x:auto}.pl-pages button{flex:0 0 160px}.pl-bottom{position:static}}
`

export async function plannerPanel(root,ctx){
  const {api,p,esc:e,toast}=ctx
  const wrap=document.createElement('div')
  wrap.className='pl-work'
  root.replaceChildren(wrap)
  const dialog=root.closest('dialog')
  const $=sel=>wrap.querySelector(sel)
  const active=()=>wrap.isConnected&&(!dialog||dialog.open)
  const hasLibrary=p.brand?.id==='bcw'&&!!ctx.db?.notes?.length
  let draft=null,index=0,working=false,committed=false,source='',stale=false,online=false,changing=false
  let feed=null,more=false,offset=0,requestNumber=0
  const clean=s=>String(s??'').trim()
  const opt=(map,current)=>Object.entries(map).map(([key,label])=>`<option value="${e(key)}" ${String(current)===key?'selected':''}>${e(label)}</option>`).join('')
  const select=(key,map,current,label,extra='')=>`<label>${label}<select ${key} ${extra}>${opt(map,current)}</select></label>`
  const input=(key,v,label,extra='')=>`<label>${label}<input ${key} value="${e(v??'')}" ${extra}></label>`
  const area=(key,v,label,rows=2)=>`<label>${label}<textarea ${key} rows="${rows}">${e(v??'')}</textarea></label>`
  const btn=(action,label,extra='')=>`<button type="button" data-action="${action}" ${extra}>${label}</button>`
  const q=()=>draft.pages[index]
  const ui=(action)=>wrap.querySelector(`[data-action="${action}"]`)
  const currentRatio=()=>q()?.ratio||draft.ratio
  const currentMethod=()=>online&&$('[data-analysis]')?.value==='online'
  const fields=()=>draft.fields
  const pages=()=>draft.pages
  function status(message='',error=false){
    const target=$('[data-message]')
    target.className=message?(error?'pl-warn':'pl-guide'):''
    target.textContent=message
  }
  function pending(){
    $('[data-check]')&&($('[data-check]').checked=false)
    if(ui('accept'))ui('accept').disabled=true
  }
  function lock(now){
    working=now
    for(const f of wrap.querySelectorAll('fieldset'))f.disabled=now
    wrap.setAttribute('aria-busy',String(now))
  }
  function preparePage(row,i){
    row.name??='第 '+(i+1)+' 页'
    row.role??='自由单页'
    row.fields??=[]
    row.refs??={}
    row.kind=Number(row.kind||1)
    row.steps??=[]
    row.slots??=[]
    row.variant??=''
    row.ratio??=''
    row.core??='B'
    row.group=String(row.group||i+1)
    row.corner??='tr'
    row.style??='magazine'
    align(row)
    return row
  }
  function sync(){
    index=Math.max(0,Math.min(index,pages().length-1))
    pages().forEach((r,i)=>{r.order=i+1})
    more=false;offset=0
    render()
    $('[data-page-pane]')?.scrollIntoView({block:'nearest'})
  }
  function form(){
    wrap.innerHTML=`<style>${css}</style>
      <fieldset style="padding:0;border:0;margin:0">
      <div class="pl-banner">
        <div class="pl-row pl-edge"><h3>这次要做什么？</h3><small>当前品牌　${e(p.brand?.name||'未设置')}</small></div>
        <label>直接写需求、粘贴原话或导入 Word
          <textarea data-raw rows="5" placeholder="写下目的、画面内容、张数和要保留的原文。暂时没定的内容可以留空。"></textarea></label>
        <div class="pl-row" style="margin-top:10px">
          ${btn('docx','导入 DOCX')}<input type="file" accept=".docx" hidden data-file>
          <div class="pl-grow">${select('data-analysis',{local:'本地拆解',online:'在线拆解 · 发送前确认'},'local','')}</div>
          ${btn('parse','拆解为逐页计划','class="primary"')}
        </div>
        <p class="pl-muted" data-modehint>本地处理，不上传原始文档。建立项目不会自动生图。</p>
      </div>
      <div data-message role="status"></div><div data-result></div>
      </fieldset>`
    $('[data-analysis] option[value=online]').disabled=true
    $('[data-analysis]').onchange=()=>{
      $('[data-modehint]').textContent=currentMethod()?'在线拆解仅在预览原话并确认费用后发送文字，不发送文件或图片。':'本地处理，不上传原始文档。建立项目不会自动生图。'
    }
    $('[data-raw]').oninput=()=>{
      if(!draft)return
      stale=$('[data-raw]').value!==source
      pending()
      status(stale?'输入已更改。请重新拆解，或恢复上次原话后继续核对。':'',stale)
      if(ui('restore'))ui('restore').hidden=!stale
    }
    $('[data-file]').onchange=async event=>{
      const file=event.target.files[0]
      event.target.value=''
      if(!file||working)return
      lock(true)
      try{
        const result=await api('docx',file)
        if(!active())return
        $('[data-raw]').value=result.raw
        $('[data-raw]').oninput()
        status('Word 原文已在本机读入，请核对后选择拆解方式。')
      }catch(error){status(error.message,true)}finally{lock(false)}
    }
    api('model-status',{}).then(state=>{
      if(!active())return
      online=state.active.analysis==='astra'&&state.services.astra?.saved
      $('[data-analysis] option[value=online]').disabled=!online
      if(!online)$('[data-modehint]').textContent='已选本地拆解。在线拆解尚未启用，可在模型与接口设置中单独配置。'
    }).catch(()=>status('在线服务不可用，仍可本地拆解。'))
  }
  async function parse(){
    const text=$('[data-raw]').value
    if(!clean(text)){status('请先填写需求原话。',true);return}
    if(draft&&!window.confirm('重新拆解会替换当前尚未建项的逐页调整。继续吗？'))return
    const useOnline=currentMethod()
    lock(true)
    status(useOnline?'正在本机准备发送预览…':'正在本机拆解并匹配参考。首次分析历史图可能需要一些时间。')
    try{
      const suggested=useOnline?await analyzeText(ctx,text):null
      if(!active())return
      if(useOnline&&!suggested){status('已取消在线拆解，原话和已有调整均保留。');return}
      const next=await api('plan',{text,brand:p.brand,...(suggested?{online:suggested}:{})})
      if(!active())return
      if(!Array.isArray(next?.pages)||!Array.isArray(next?.fields))throw Error('未收到可核对的逐页计划')
      next.pages.forEach(preparePage)
      next.refs??={}
      next.missing??=[]
      next.warnings??=[]
      source=text;draft=next;stale=false;index=0;more=false
      $('[data-raw]').rows=3
      ui('parse').textContent='重新拆解'
      status((useOnline?'在线结构建议，待核对':'本地拆解完成')+' · '+next.pages.length+' 页。请检查原文、归属与待补项。')
      render()
      $('[data-result]').scrollIntoView({block:'start'})
    }catch(error){status(error.message+'。原话和已有调整均保留，可切回本地继续。',true)}
    finally{lock(false)}
  }

  function fieldRow(f,k,card){
    const heading=clean(f.label)||'字段 '+(k+1)
    const mode=f.status||'pending'
    const reason=draft.missing.find(m=>m.label===f.label)?.reason
    const selected=pages().flatMap((r,n)=>r.fields.includes(k)?[n+1]:[])
    return `<div class="${card?'pl-question':'pl-fields'}" data-field-row="${k}">
      ${card?`<b>${e(heading)}</b><p class="pl-muted">${e(reason||'原话中尚未明确，可补填、留待确认或跳过。')}</p>`:''}
      <div class="pl-grid">
        ${input('data-field="label"',f.label,'字段名称')}
        ${input('data-field="value"',f.value,'完整原文')}
        ${select('data-field="status"',{pending:'留空待补',confirmed:'确认并上图',skip:'此项不上画面，跳过'},mode,'处理方式')}
      </div>
      <div class="pl-row">
        <label><input type="checkbox" data-field="show" ${f.show?'checked':''}>同时显示字段名称</label>
        ${btn('every','应用至全部页面')}${btn('one','仅用于当前页')}
      </div>
      <small>原句　${e(f.source||'未提供')}　·　${selected.length?'用于第 '+selected.join('、')+' 页':'尚未分配页面'}</small>
    </div>`
  }
  function questions(){
    const open=fields().flatMap((f,k)=>f.status==='pending'?[fieldRow(f,k,true)]:[])
    const unresolved=draft.missing.filter(m=>!fields().some(f=>f.label===m.label))
      .filter(m=>!/画幅|比例|张数|页数/.test(m.label))
      .filter(m=>!/真人|原片|实拍|人物照片|产品照片/.test(m.label))
    const photos=pages().filter(row=>row.requiredPhoto&&!row.photo&&!row.person)
    if(!draft.ratio)open.unshift('<p>需要哪种画幅？请在上方选择全套比例，单页可以覆盖。</p>')
    if(!draft.expected||draft.expected!==pages().length)
      open.unshift(`<p>一共要多少张？当前计划有 ${pages().length} 页。${btn('match','以当前页数为准')}</p>`)
    if(photos.length)open.push(`<div class="pl-question"><b>待上传原片</b>
      <p>${e(photos.map(r=>r.name).join('、'))} 需要授权原片，可先建立草稿。未绑定原片前不能定稿。</p></div>`)
    for(const m of unresolved)open.push(`<div class="pl-question"><b>${e(m.label)}</b>　${e(m.reason||'请核对')}
      ${btn('convert','补填或跳过','data-label="'+e(m.label)+'"')}</div>`)
    return open.length?`<details open><summary>待你确认的几个小问题</summary>${open.join('')}</details>`:''
  }
  function pageForm(row){
    const k=row.kind,style=row.style
    const photo=(k===3||k===8||row.requiredPhoto)
    const slots=style==='collage'
    const stepTypes=[2,4,5,6,7].includes(k)||row.steps.length
    const roleList=[...new Set([row.role,...roles])]
    return `<div data-detail>
      <div class="pl-row pl-edge"><h3>第 ${index+1} 页</h3>
        <div class="pl-row">
          ${btn('up','上移',index===0?'disabled':'')}${btn('down','下移',index+1===pages().length?'disabled':'')}
          ${btn('remove','删除本页','class="pl-danger"')}
        </div>
      </div>
      <div class="pl-grid">
        ${input('data-page-field="name"',row.name,'页名')}
        ${select('data-page-field="role"',Object.fromEntries(roleList.map(v=>[v,v])),row.role,'角色')}
        ${select('data-page-field="kind"',Object.fromEntries(kinds.map((n,i)=>[i,n]).slice(1)),k,'创作类型')}
        ${k===4?select('data-page-field="variant"',variants,row.variant,'平面类型'):k===2?select('data-page-field="variant"',{'':'系列页',schedule:'课表'},row.variant,'结构'):''}
        ${select('data-page-field="core"',cores,row.core,'制作方式')}
        ${select('data-page-field="style"',styles,style,'版式')}
        ${select('data-page-field="ratio"',{'':'跟随全套',...ratios},row.ratio,'本页画幅')}
        ${select('data-page-field="corner"',corners,row.corner,'标识角落')}
        ${input('data-page-field="group"',row.group,'系列组号')}
        ${slots?select('data-slot-count',{'2':'上下两联','3':'上下三联'},row.slots.length,'图片槽'):''}
      </div>
      ${photo?'<p class="pl-warn">本人、产品或现场原片请在建项后到摄影素材中绑定。缺少原片时保留待上传状态。</p>':''}
      ${row.source?`<div class="pl-sources">原句　${e(row.source)}</div>`:''}
      <div class="pl-grid">
        ${area('data-page-field="title"',row.title,'标题')}
        ${area('data-page-field="body"',row.body,'副标或正文',3)}
        ${k===1||style==='countdown'||row.number?input('data-page-field="number"',row.number,'大数字 · 只用已确认值')+input('data-page-field="unit"',row.unit,'单位'):''}
      </div>
      <div class="pl-row"><strong>本页共用字段</strong>${fields().length?'':'暂无字段'}</div>
      <div class="pl-row" style="margin:6px 0 12px">${fields().map((f,n)=>`<label><input type="checkbox" data-scope="${n}" ${row.fields.includes(n)?'checked':''} ${f.status==='skip'?'disabled':''}>${e(f.label||'字段 '+(n+1))}${f.status==='skip'?' · 已跳过':f.status==='pending'?' · 待补':''}</label>`).join('')}</div>
      ${stepTypes?`<details ${row.steps.length?'open':''}><summary>${k===2?'课表或课程行':k===4?'编号与亮点':'分段或步骤'} · ${row.steps.length} 项</summary>
       ${row.steps.map((step,n)=>`<div data-step="${n}"><div class="pl-grid">
         ${input('data-part="title"',step.title,'第 '+(n+1)+' 项标题')}
         ${area('data-part="body"',step.body,'说明或时间')}</div>
         <div class="pl-row">${btn('step-up','上移',n?'':'disabled')}${btn('step-down','下移',n+1===row.steps.length?'disabled':'')}${btn('step-delete','移除')}</div></div>`).join('')}
       ${btn('step-add','添加一项')}</details>`:''}
      <div class="pl-grid">
        ${area('data-page-field="instruction"',row.instruction,'设计说明 · 不上图')}
        ${area('data-page-field="pose"',row.pose,'动作或构图 · 不上图')}
      </div>
      <strong>本页逐字上图清单</strong><div class="pl-preview" data-literal></div>
      ${hasLibrary?'<section data-refs style="margin-top:14px"></section>':'<p class="pl-muted">当前品牌独立制作，请在建项后选择本品牌参考。</p>'}
    </div>`
  }
  function literal(){
    if(!q()||!$('[data-literal]'))return
    const row=q()
    const values=row.fields.map(i=>fields()[i]).filter(f=>f&&f.status==='confirmed'&&f.value)
      .map(f=>(f.show&&f.label?f.label+'：':'')+f.value)
    values.push(row.title,row.body,(row.number||'')+(row.unit||''))
    for(const step of row.steps)values.push(step.title,step.body)
    $('[data-literal]').textContent=values.filter(Boolean).join('\n')||'未指定上图文字'
  }
  function list(){
    const target=$('[data-pages]')
    if(!target)return
    target.innerHTML=pages().map((row,n)=>`<button type="button" data-open="${n}" aria-current="${n===index}">
      <b>${String(n+1).padStart(2,'0')}　${e(row.name||'未命名')}</b>
      <small>${e(kinds[row.kind])}</small><small>${e(cores[row.core])} · ${e(row.ratio||draft.ratio||'待选比例')}</small>
    </button>`).join('')
    const selected=target.querySelector('[aria-current=true]')
    if(selected)target.scrollTop=Math.max(0,selected.offsetTop-target.offsetTop-60)
  }
  function render(){
    const warnings=(draft.warnings||[]).filter(x=>typeof x==='string')
    $('[data-result]').innerHTML=`
      ${btn('restore','恢复上次原话',stale?'':'hidden')}
      <h3>核对整套项目</h3>
      <div class="pl-grid">
       ${input('data-project="name"',draft.name,'项目名')}
       ${input('data-project="goal"',draft.goal,'目的')}
       ${select('data-project="ratio"',{'':'请选择比例',...ratios},draft.ratio,'全套画幅')}
       ${input('data-project="expected"',draft.expected||'','确认张数 · 1–18','type="number" min="1" max="18"')}
      </div>
      ${warnings.length?`<div class="pl-warn">${e(warnings.join('\n'))}</div>`:''}
      ${questions()}
      <details data-shared ${changing?'open':''}><summary>共用字段 · ${fields().length} 项</summary>
        ${fields().map((f,k)=>f.status!=='pending'?fieldRow(f,k,false):'').join('')}
        <div class="pl-muted">待补内容在上方问题区核对。已跳过内容保留原句，不进入上图清单。</div>
        ${btn('field-add','增加共用字段')}
      </details>
      <details open><summary>逐页安排 · ${pages().length} / ${draft.expected||'待确认'}</summary>
        <div class="pl-split" data-page-pane>
          <div><div class="pl-pages" data-pages></div><div class="pl-row" style="margin-top:8px">
            ${btn('add','增加一页',pages().length>=18?'disabled':'')}
            ${btn('match','按当前页数确认')}${btn('expand','按总张数补空白页')}
          </div></div>
          ${q()?pageForm(q()):'<p>请添加至少一页。</p>'}
        </div>
      </details>
      <div class="pl-bottom"><div data-invalid role="alert"></div><div class="pl-row pl-edge">
       <label><input data-check type="checkbox">已核对原话、页序、画幅与上图内容，待补项先留空</label>
       ${btn('accept','确认并建立整套项目','class="primary" disabled')}
      </div><small>只创建当前计划，不自动上传图片、生图或计费。</small></div>`
    list();literal();references()
    if(draft.expected>18||pages().length>18)problem('一套最多 18 页，请调整张数或拆成多套。原文和当前计划均已保留。')
  }

  function collected(){
    return Object.assign({},...pages().map(r=>r.refs))
  }
  function references(){
    const node=$('[data-refs]')
    if(!node||!q())return
    const suggested=q().suggestions||[],assigned=q().refs
    const refName=id=>suggested.find(a=>a.id===id)?.name||feed?.find(a=>a.id===id)?.name||id.slice(-6)
    const matches=more&&feed?feed.filter(a=>a.kind===q().kind&&!a.missing):[]
    const selected=(more?matches.slice(offset,offset+9):suggested).filter(a=>/^x[0-9a-f]{16}$/.test(a.id))
    node.innerHTML=`<div class="pl-row pl-edge"><strong>本页参考 ${Object.keys(assigned).length} 张 · 全套已选 ${Object.keys(collected()).length} 张</strong>
      ${btn('suggest','本页重新匹配')}${btn('more',more?'返回推荐':'换一组同类参考')}</div>
      <p class="pl-muted">按本页类型从本机图库推荐。选定用途后加入本页参考和项目收藏，不会自动上传。</p>
      <div class="pl-refs">${selected.map((a,n)=>`<div class="pl-ref">
        <button type="button" data-view="${e(a.id)}"><img loading="lazy" src="/thumb/${e(a.id)}" alt="${e(a.name)}"></button>
        <b>${e(a.name)}</b><small>${e(a.usage)}<br>${e(a.reason)}</small>
        <select aria-label="参考用途 ${n+1}" data-reference="${e(a.id)}">${opt({'':'不选用',...Object.fromEntries(purposes.map(x=>[x,x]))},assigned[a.id]||'')}</select>
      </div>`).join('')||'<small>暂无匹配。可点击重新匹配，也可建项后再选。</small>'}</div>
      ${more?`<div class="pl-row">${btn('prior','上一组',offset===0?'disabled':'')}${btn('later','下一组',offset+9>=matches.length?'disabled':'')}</div>`:''}
      <div class="pl-row">${Object.entries(assigned).map(([id,use])=>`<button data-drop="${e(id)}">移除 ${e(use)} · ${e(refName(id))}</button>`).join('')}</div>`
  }
  async function match(){
    if(!hasLibrary||!q())return
    const item=q(),generation=++requestNumber
    const node=$('[data-refs]')
    if(node)node.textContent='正在本机匹配同类型参考…'
    try{
      const found=await api('suggest',{kind:item.kind,ratio:currentRatio(),brand:p.brand})
      if(!active()||item!==q()||generation!==requestNumber)return
      item.suggestions=Array.isArray(found)?found:[]
      more=false;references()
    }catch(err){if(node)node.textContent='暂时无法匹配同类参考。仍可继续核对。'}
  }
  function problem(message){
    const node=$('[data-invalid]')
    if(!node)return status(message,true)
    node.className=message?'pl-warn':''
    node.textContent=message
  }
  function validate(){
    if(stale||source!==$('[data-raw]').value)return '需求原话已变化，请重新拆解或恢复上次原话。'
    if(!Number.isInteger(draft.expected)||draft.expected<1||draft.expected>18)return '总张数需为 1 到 18 的整数。'
    if(!Object.hasOwn(ratios,draft.ratio))return '请选择全套画幅。'
    if(draft.expected!==pages().length)return '计划中有 '+pages().length+' 页，与已确认张数不符，请调整后再建立。'
    for(const [i,f] of fields().entries()){
      if(f.status==='confirmed'&&!clean(f.value))return '第 '+(i+1)+' 项还没有原文。请填写或选择待补或跳过。'
      if(f.status==='confirmed'&&!pages().some(row=>row.fields.includes(i)))return '字段「'+f.label+'」尚未分配页面。请选择适用范围或跳过。'
    }
    for(const [i,item] of pages().entries()){
      const prefix='第 '+(i+1)+' 页'
      if(!kinds[item.kind]||!cores[item.core]||!styles[item.style])
        return prefix+'的类型、画幅、版式或制作方式不完整。'
      if(!ratios[item.ratio||draft.ratio])return prefix+'的比例不可用。'
      if(!clean(item.group))return prefix+'缺少组号。'
      if(item.kind===4&&!variants[item.variant])return prefix+'请选择平面类型。'
      if(item.style==='collage'&&![2,3].includes(item.slots.length))return prefix+'拼版需两个或三个图片槽。'
      if(item.fields.some(k=>!Number.isInteger(k)||!fields()[k])||new Set(item.fields).size!==item.fields.length)
        return prefix+'字段归属无效或有重复，请重新核对。'
    }
    return ''
  }
  function align(row){
    if(row.kind===2)row.variant=row.variant==='schedule'?'schedule':''
    else if(row.kind!==4)row.variant=''
    else if(!row.variant)row.variant='illustration'
    if(row.style==='collage'){
      if(![2,3].includes(row.slots.length))row.slots=[photoSlot(),photoSlot()]
    }
  }
  function action(name,button){
    if(name==='docx')return $('[data-file]').click()
    if(name==='parse')return parse()
    if(!draft)return
    if(name==='accept')return submit()
    if(name==='restore'){
      $('[data-raw]').value=source
      $('[data-raw]').oninput()
      return
    }
    const row=q(),field=button.closest('[data-field-row]'),step=button.closest('[data-step]')
    if(name==='suggest')return match()
    if(name==='more'){
      if(!more&&!feed){
        const previous=row
        button.disabled=true
        button.textContent='正在读取本机图库…'
        return api('index',{}).then(result=>{
          feed=result.images
          if(active()&&previous===q()){more=true;offset=0;references()}
        }).catch(error=>{toast(error.message);references()})
      }
      more=!more;offset=0;return references()
    }
    if(name==='later'||name==='prior'){offset+=name==='later'?9:-9;return references()}
    pending()
    changing=$('[data-shared]')?.open
    if(name==='field-add'||name==='convert'){
      const label=button.dataset.label||''
      const k=fields().push({value:'',label,source:'',status:'pending',show:false})-1
      if(name==='convert')for(const page of pages())page.fields.push(k)
      else if(row)row.fields.push(k)
      render()
      const el=wrap.querySelector(`[data-field-row="${k}"] input`)
      el?.focus()
      return
    }
    if(name==='every'||name==='one'){
      const k=+field.dataset.fieldRow
      for(const page of pages()){
        page.fields=page.fields.filter(n=>n!==k)
        if(name==='every'||page===row)page.fields.push(k)
        page.fields.sort((a,b)=>a-b)
      }
      return render()
    }
    if(name==='match'){draft.expected=pages().length;return render()}
    if(name==='expand'&&(!Number.isInteger(draft.expected)||draft.expected<=pages().length||draft.expected>18)){
      return problem('请输入 1–18 中大于现有页数的张数。减少页数请逐页删除，以免移除已填写的内容。')
    }
    if((name==='add'||name==='expand')&&pages().length<18){
      const first=pages().length,total=name==='expand'?draft.expected:first+1
      for(let n=first;n<total;n++){
        const common=fields().flatMap((f,j)=>f.status!=='skip'&&n&&pages().every(r=>r.fields.includes(j))?[j]:[])
        pages().push(preparePage({kind:1,role:'自由单页',name:'第 '+(n+1)+' 页',title:'',body:'',fields:common,
          instruction:'',number:'',unit:'',pose:'',requiredPhoto:false},n))
      }
      index=first
      if(draft.expected===first)draft.expected=total
      sync();return match()
    }
    if(name==='remove'){
      if(!window.confirm('从当前计划移除此页？原话会保留。'))return
      if(draft.expected===pages().length)draft.expected=pages().length-1
      pages().splice(index,1)
    }
    if(name==='up'||name==='down'){
      const next=index+(name==='up'?-1:1)
      pages().splice(index,1)
      pages().splice(next,0,row)
      index=next
    }
    if(name==='step-add')row.steps.push({title:'',body:''})
    if(step){
      const n=+step.dataset.step
      const item=row.steps.splice(n,1)[0]
      if(name!=='step-delete')row.steps.splice(n+(name==='step-up'?-1:1),0,item)
    }
    sync()
  }
  async function submit(){
    if(working||committed||!$('[data-check]')?.checked)return
    const invalid=validate()
    if(invalid){problem(invalid);return}
    lock(true)
    committed=true
    try{
      const data=structuredClone(draft)
      data.raw=source
      data.refs=collected()
      data.pages.forEach((r,n)=>{r.order=n+1;if(r.style!=='collage')r.slots=[]})
      await ctx.acceptPlan(data)
    }catch(err){committed=false;lock(false);problem(err.message+'。本次计划和手工修改均已保留。')}
  }
  wrap.onclick=event=>{
    const button=event.target.closest('button')
    if(!button||working||button.disabled||!active())return
    const {action:name,open,view,drop}=button.dataset
    if(name)return action(name,button)
    if(open!=null){changing=$('[data-shared]')?.open;index=+open;sync();return}
    if(drop){delete q().refs[drop];pending();references();return}
    if(view){
      const dialog=document.createElement('dialog')
      dialog.style.cssText='max-width:95vw;max-height:94vh;border:0;border-radius:8px'
      dialog.innerHTML=`<button style="float:right;margin:4px">关闭原图</button><img style="display:block;max-width:86vw;max-height:82vh" src="/img/${e(view)}" alt="本机参考原图">`
      dialog.querySelector('button').onclick=()=>dialog.close()
      dialog.onclose=()=>dialog.remove()
      document.body.append(dialog)
      dialog.showModal()
    }
  }
  wrap.oninput=event=>{
    const el=event.target
    if(!draft||working||el.matches('[data-raw],[data-check],[data-analysis],[data-file],select,[type=checkbox]'))return
    pending()
    const {project,pageField,part,field}=el.dataset
    if(project)draft[project]=project==='expected'?Number(el.value):el.value
    if(pageField){q()[pageField]=el.value;if(pageField==='name')list()}
    if(part)q().steps[+el.closest('[data-step]').dataset.step][part]=el.value
    if(field)fields()[+el.closest('[data-field-row]').dataset.fieldRow][field]=el.value
    literal()
  }
  wrap.onchange=event=>{
    const el=event.target
    if(!draft||working||el.matches('[data-file],[data-raw],[data-analysis]'))return
    if(el.matches('[data-check]')){
      const invalid=el.checked?validate():''
      problem(invalid)
      ui('accept').disabled=!!invalid||!el.checked
      return
    }
    if(!el.matches('select,[type=checkbox]'))return
    const row=q(),{project,pageField,field,scope,part,slotCount,reference}=el.dataset
    pending()
    changing=$('[data-shared]')?.open
    if(reference){
      if(el.value)row.refs[reference]=el.value
      else delete row.refs[reference]
      references();return
    }
    if(project){draft[project]=el.value;render();if(project==='ratio')match();return}
    if(field){
      const f=fields()[+el.closest('[data-field-row]').dataset.fieldRow]
      f[field]=field==='show'?el.checked:el.value
      if(field==='status')changing=true
      render();return
    }
    if(scope!=null){
      const k=+scope
      if(el.checked&&!row.fields.includes(k))row.fields.push(k)
      else if(!el.checked)row.fields=row.fields.filter(n=>n!==k)
      row.fields.sort((a,b)=>a-b)
      literal();return
    }
    if(slotCount!=null){
      const count=+el.value
      row.slots=Array.from({length:count},(_,n)=>row.slots[n]||photoSlot())
      return
    }
    if(pageField){
      row[pageField]=pageField==='kind'?+el.value:el.value
      if(pageField==='variant'&&row.kind===2)row.style=row.variant?'lesson':'magazine'
      if(pageField==='style'&&row.kind===2&&row.style!=='lesson')row.variant=''
      if(pageField==='kind'){
        row.style=['','countdown','magazine','magazine','dark','lesson','collage','minimal','gallery'][row.kind]
        row.core=row.kind===4?'A':row.kind===8?'C':'B'
        row.requiredPhoto=[3,8].includes(row.kind)
        row.suggestions=[]
      }
      align(row)
      render()
      if(['kind','ratio'].includes(pageField))match()
    }
  }
  form()
}
