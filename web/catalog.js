// 人工更正在本机跨项目复用，收藏仅写入当前项目。
const kinds=['全部类型','官宣与倒计时','课程产品与课表','真人名片','插画与平面','干货教学卡','多图拼版与叙事','文字宣言','实拍纪实']
const ratios=['全部画幅','4:3','3:4','1:1','2:3','9:16','全部长竖','相邻长竖']
const pageSize=24
const css=`
.cat-ui{font-size:13px;line-height:1.55;color:#153e33;container-type:inline-size;max-width:100%;min-width:0}
.cat-ui [hidden]{display:none!important}.cat-ui *{box-sizing:border-box;min-width:0}
.cat-ui button,.cat-ui select,.cat-ui input{max-width:100%;font:inherit;padding:6px 10px;border:1px solid #cddbd6;background:#fff;color:#183d34;border-radius:6px;min-height:34px;cursor:pointer}
.cat-ui input{cursor:text}.cat-ui button:hover,.cat-ui button[aria-pressed=true]{background:#e8f1ea;border-color:#7f998a}
.cat-ui .cat-go{color:white;background:#164939;border-color:#164939}.cat-ui .cat-go:hover{color:white;background:#103628}
.cat-ui :focus-visible{outline:2px solid #987846;outline-offset:1px}.cat-ui :disabled{opacity:.5;cursor:default}
.cat-top,.cat-tools,.cat-nav,.cat-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
.cat-top{justify-content:space-between;margin-bottom:12px}.cat-top strong{font-size:20px;letter-spacing:.02em}
.cat-tools{margin:10px 0}.cat-tools input{flex:auto;max-width:255px}
.cat-tags{gap:6px}.cat-tags span{opacity:.7;margin-left:6px}.cat-hint{color:#596c64;font-size:12px;margin:5px 0}
.cat-nav{justify-content:space-between;margin:11px 0}.cat-nav button{margin-left:6px}
.cat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,158px),1fr));gap:12px}
.cat-card{text-align:left!important;height:auto!important;overflow:hidden;white-space:normal!important;display:block;padding:6px!important}
.cat-card img,.cat-lost{display:block;width:100%;height:154px;object-fit:contain;background:#f2f2ea;border-radius:4px}
.cat-card strong,.cat-card small{display:block;line-height:1.5;margin-top:4px}.cat-card small{color:#607369}
.cat-card b,.cat-flag{color:#966426;font-size:11px;font-weight:500}.cat-card i{font-style:normal;font-size:11px;color:#2e674e}
.cat-detail{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(295px,.85fr);gap:24px}
.cat-preview{max-height:62vh;background:#eff1eb;overflow:auto;display:grid;align-items:center;border-radius:8px}
.cat-preview img{width:100%;height:auto;max-height:62vh;object-fit:contain;cursor:zoom-in}
.cat-preview img.full{width:auto;max-width:none;height:auto;max-height:none;cursor:zoom-out}
.cat-side h3{font-size:19px;margin:0 0 7px}.cat-side label{display:block;margin:10px 0}
.cat-side label input,.cat-side label select{display:block;width:100%;margin-top:4px}
.cat-side section{border-top:1px solid #dce4df;margin-top:14px;padding-top:10px}
@container(max-width:675px){.cat-detail{grid-template-columns:minmax(0,1fr)}.cat-preview{max-height:32vh}.cat-preview img{max-height:32vh}.cat-top strong{font-size:17px}}
`

export async function catalogPanel(root,ctx){
  const {p,api,esc:e,edit,toast}=ctx
  if (p?.brand?.id !== 'bcw' || !ctx.db?.notes?.length) {
    root.textContent='当前品牌未配置本地图库。可直接导入已授权的品牌参考图。'
    return
  }
  const box=document.createElement('div')
  box.className='cat-ui'
  root.replaceChildren(box)
  const $=selector=>box.querySelector(selector)
  const dialog=root.closest('dialog')
  const active=()=>box.isConnected&&(!dialog||dialog.open)
  const opts=(list,selected)=>list.map((v,i)=>`<option value="${i}" ${selected===i?'selected':''}>${e(v)}</option>`).join('')
  const flags=['全部状态','低置信','待复核','已人工更正','已收藏','缺图']
  let data,filtered=[],kind=0,ratio=0,status=0,term='',page=0,busy=false,detailId=''
  const result=()=>data.images.find(r=>r.id===detailId)
  const favorite=r=>['构图','人物','光影','字体','配色'].includes(p.refs?.[r.id])
  const top=()=>{const scroller=box.closest('#modal');if(scroller)scroller.scrollTop=0}
  async function refresh(args={}){
    if(busy||!active())return
    busy=true
    if(args.correction)box.inert=true
    else box.innerHTML='<div class="cat-hint" role="status">正在本机核对每一张原图的尺寸、图序与画面结构。首次建库或重建需要一些时间。</div>'
    try{
      const next=await api('index',args)
      if(!active())return
      data=next
      if(detailId&&result())detail()
      else list()
    }catch(error){
      if(args.correction)toast(error.message)
      else if(active()){
        box.innerHTML='<p></p><button>重新建立本地索引</button>'
        $('p').textContent=error.message
        $('button').onclick=()=>refresh({rebuild:true})
      }
    }finally{busy=false;box.inert=false}
  }
  function list(){
    detailId=''
    const s=data.stats
    box.innerHTML=`<style>${css}</style>
      <div class="cat-top"><div><strong>${s.notes} 篇笔记 · ${s.available} 张本地图片</strong>
      <div class="cat-hint">${s.long} 张长竖，含 2:3 共 ${s.exact['2:3']} 张，9:16 共 ${s.exact['9:16']} 张，相邻画幅 ${s.adjacent} 张</div></div>
      <button data-rebuild>重建索引</button></div>
      <div class="cat-tags">${kinds.map((name,k)=>`<button data-cat="${k}" aria-pressed="${k===kind}">${name}<span>${k?s.counts[k]:s.total}</span></button>`).join('')}</div>
      <div class="cat-tools">
        <select aria-label="画幅筛选" data-ratio>${opts(ratios,ratio)}</select>
        <select aria-label="状态筛选" data-status>${opts(flags,status)}</select>
        <input type="search" placeholder="搜账号、笔记序号或素材编号" aria-label="图库搜索" value="${e(term)}">
      </div>
      <p class="cat-hint">自动判断可能有误。低置信 ${s.low} 张，缺图 ${s.missing} 张，待复核 ${s.review} 张，已人工更正 ${s.manual} 张。每图只计一个主类。长竖按高宽比 ≥ 1.45 计算。</p>
      <div class="cat-nav"></div><div class="cat-grid"></div><div class="cat-nav"></div>`
    $('[data-rebuild]').onclick=()=>refresh({rebuild:true})
    for(const button of box.querySelectorAll('[data-cat]'))button.onclick=()=>{
      kind=+button.dataset.cat;page=0;list()
    }
    $('[data-ratio]').onchange=event=>{ratio=+event.target.value;page=0;grid()}
    $('[data-status]').onchange=event=>{status=+event.target.value;page=0;grid()}
    $('input').oninput=event=>{term=event.target.value;page=0;grid()}
    grid()
  }
  function grid(){
    filtered=data.images.filter(r=>{
      if(kind&&r.kind!==kind)return false
      if(ratio===6&&!r.long||ratio===7&&(!r.long||['2:3','9:16'].includes(r.original)))return false
      if(ratio>0&&ratio<6&&r.ratio!==ratios[ratio])return false
      if(![true,r.low&&!r.missing,r.review,r.manual,favorite(r),r.missing][status])return false
      const value=term.trim().toLowerCase()
      return /^\d+$/.test(value)?+value===r.seq:(r.name+' '+r.id+' '+r.noteId).toLowerCase().includes(value)
    })
    const max=Math.max(1,Math.ceil(filtered.length/pageSize))
    page=Math.min(max-1,page)
    for(const nav of box.querySelectorAll('.cat-nav')){
      nav.innerHTML=`<span>${filtered.length} 张 · 第 ${page+1} / ${max} 页</span>
        <div><button data-prev ${page<=0?'disabled':''}>上一页</button>
        <button data-next ${page+1>=max?'disabled':''}>下一页</button></div>`
      nav.querySelector('[data-prev]').onclick=()=>{page--;grid();top()}
      nav.querySelector('[data-next]').onclick=()=>{page++;grid();top()}
    }
    $('.cat-grid').innerHTML=filtered.slice(page*pageSize,(page+1)*pageSize).map(r=>`
      <button class="cat-card" data-card="${e(r.id)}">
        ${r.missing?'<span class="cat-lost">缺少原图</span>':`<img loading="lazy" src="/thumb/${e(r.id)}" alt="${e(r.name)}">`}
        <strong>${e(r.label)||'待定位'} ${r.review?'<b>待复核</b>':r.manual?'<i>已更正</i>':''} ${favorite(r)?' · 已收藏':''}</strong>
        <small>${e(r.account)} · #${e(r.seq)} · ${r.page}/${r.pages}<br>
        ${r.w} × ${r.h} · ${r.ratio===r.original?'':'近似 '}${e(r.ratio)}</small>
      </button>`).join('')||'<p>没有匹配项，请调整筛选。</p>'
    for(const card of box.querySelectorAll('[data-card]'))card.onclick=()=>{
      detailId=card.dataset.card;detail();top()
    }
  }
  function detail(){
    const r=result(),j=filtered.findIndex(x=>x.id===detailId)
    const uses=['未收藏','构图','光影','人物','字体','配色']
    const excluded=['排除','exclude','excluded'].includes(p.refs?.[r.id])
    box.innerHTML=`<style>${css}</style><div class="cat-nav"><button data-back>返回列表</button><div>
        <button data-prev ${j<1?'disabled':''}>上一张</button>
        <button data-next ${j<0||j+1>=filtered.length?'disabled':''}>下一张</button>
      </div></div>
      <div class="cat-detail">
        <div class="cat-preview">${r.missing?'缺少原图，请核对来源后重建索引':`<img src="/img/${e(r.id)}" alt="${e(r.name)}">`}</div>
        <div class="cat-side"><h3>${e(r.label)||'待定位'}</h3><strong>${e(r.name)}</strong>
          <div class="cat-hint">${r.video?'视频封面或配图':'图文'} · ${r.page}/${r.pages} · ${r.w} × ${r.h} · 原比例 ${e(r.original)} · 近似 ${e(r.ratio)}</div>
          <p>${e(r.reason)}</p>
          ${r.manual?`<p class="cat-hint">原自动分类 ${e(kinds[r.autoKind])} · ${e(r.autoReason)}</p>`:''}
          ${r.secondary?`<p class="cat-hint">次类建议　${e(kinds[r.secondary])}</p>`:''}
          ${r.review?'<p class="cat-flag">待人工复核，请对照原图检查归类。</p>':''}
          <div ${r.missing?'hidden':''}><section>借鉴用途　${e(r.usage)}
          <label>收藏到当前项目<select data-favorite ${excluded?'disabled':''}>${opts(uses,Math.max(0,uses.indexOf(p.refs?.[r.id])))}</select></label>
          <div class="cat-hint">${excluded?'本图已排除，请在参考库恢复后使用。':'点击原图可切换原尺寸。收藏后请保存项目版本。'}</div>
          </section><section><strong>更正本地图库分类</strong>
          <label>主类<select data-choose>${opts(kinds,r.kind)}</select></label>
          <label>结构依据<input data-reason maxlength="120" placeholder="说明版式或图文依据，请勿填私人信息"></label>
          <div class="cat-tools"><button class="cat-go" data-correct>保存更正</button>${r.manual?'<button data-reset>恢复自动判断</button>':''}</div>
          <div class="cat-hint">更正保存在应用本机，重建后保留。来源原图保持只读。</div>
          </section></div>
        </div>
      </div>`
    $('[data-back]').onclick=()=>{list();top()}
    for(const [sel,n] of [['[data-prev]',j-1],['[data-next]',j+1]])$(sel).onclick=()=>{detailId=filtered[n].id;detail();top()}
    if(r.missing)return
    $('img').onclick=event=>event.target.classList.toggle('full')
    $('[data-choose] option').disabled=true
    $('[data-favorite]').onchange=event=>{
      if(excluded||!active())return
      const use=uses[+event.target.value]
      edit(()=>{p.refs??={};if(use===uses[0])delete p.refs[r.id];else p.refs[r.id]=use})
      toast(use===uses[0]?'已取消收藏':'已加入本项目收藏')
    }
    $('[data-correct]').onclick=()=>{
      const reason=$('[data-reason]').value.trim()
      if(!reason)return toast('请先填写归类依据')
      refresh({correction:{id:r.id,kind:+$('[data-choose]').value,reason}})
    }
    if($('[data-reset]'))$('[data-reset]').onclick=()=>refresh({correction:{id:r.id,reset:true}})
  }
  await refresh()
}
