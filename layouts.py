"""结构化版式。所有字取自项目，图槽使用已导入原图，装饰和排字同步记录工程元素。"""
import math
from PIL import Image, ImageDraw, ImageOps
import engine as e

STYLES = {'lesson','collage','story','countdown'}
GRAPHICS = {'illustration','grid','wire','map','schedule'}


class Page:
    def __init__(self,p,q,layout,conf,mode,warnings):
        self.p,self.q,self.layout,self.mode = p,q,layout,mode
        self.fx=conf['fx']
        self.size=e.SIZES[p['ratio']]
        self.w,self.h=self.size
        self.vertical=self.h>self.w
        self.photo=q.get('photo') if q.get('mode')=='photo' else conf.get('bg')
        self.slots=q.get('slots') or []
        self.ink=(p.get('brand') or {}).get('color') or '#18382d'
        self.accent='#a7763b'
        self.paper='#f6f2e8'
        self.boxes=[]
        self.warn=warnings
        self.parts=e.field_strings(p,q)
        self.title=self.parts['title'] or self.parts['theme']
        self.body=self.parts['body']
        self.steps=q.get('steps') or []
        if self.parts['theme'] and self.parts['title']:
            self.body=self.parts['theme']+'\n'+self.body
        self.details='\n'.join(t for t in (self.parts['date'],self.parts['place'],self.parts['info']) if t)
        self.style=q.get('variant') if q.get('variant') in GRAPHICS else layout.get('style')
        if self.style=='lesson' and q.get('kind')==2 and self.steps:
            self.style='schedule'
        self.corner=q.get('corner','tr')
        self.top_left=self.corner=='tl'
        self.im=Image.new('RGB',self.size,self.ink if self.style in ('wire','countdown') else self.paper)
        e._image('photo','paper',self.im)
        self.draw=ImageDraw.Draw(self.im)

    def line(self,x,y,r,b,color=None,width=2):
        if self.mode!='full':return
        a=(round(x*self.w),round(y*self.h),round(r*self.w),round(b*self.h))
        self.draw.line(a,fill=color or self.ink,width=width)
        e._line(*a,color or self.ink,width)

    def rect(self,x,y,w,h,color):
        if self.mode!='full':return
        x,y,w,h=round(x*self.w),round(y*self.h),max(1,round(w*self.w)),max(1,round(h*self.h))
        self.draw.rectangle((x,y,x+w-1,y+h-1),fill=color)
        if (records:=e._records.get()) is not None:
            records.append(dict(type='rect',key='block',x=x,y=y,width=w,height=h,color=color))

    def text(self,key,text,x,y,w,h,target,weight=480,color=None,leading=1.32,track=0):
        if self.mode!='full' or not text:return
        o=self.layout['text'].get(key,{})
        gap=track+o.get('tracking',0)
        ink=color or self.ink
        weight=int(o.get('weight') or weight)
        if any(ord(c) not in e.glyphs() for c in text if c!='\n'):
            self.warn.append('字体缺字，请检查上图文字')
        span=w*self.w
        def measure(size):
            f=e.font(size,weight)
            lines=e.wrap(text,f,gap,span,int(o.get('wrap',0)))
            return f,lines
        size=max(10,round(target*self.w))
        while True:
            f,lines=measure(size)
            if (1+(len(lines)-1)*leading)*size<=h*self.h or size<self.w*.016:break
            size-=max(1,round(size*.05))
        if o.get('zoom',100)!=100:
            size=max(10,round(size*o['zoom']/100))
            f,lines=measure(size)
        if size<self.w*.016:self.warn.append('内容过长，请拆分页面或放大文字区域')
        xx=(x+o.get('x',0)/100)*self.w
        yy=(y+o.get('y',0)/100)*self.h
        bounds=[]
        for line in lines:
            pos=[]
            left=xx
            for c in line:
                xy=round(left),round(yy+size*.87)
                pos.append(xy)
                bounds.append(self.draw.textbbox(xy,c,font=f,anchor='ls'))
                self.draw.text(xy,c,font=f,anchor='ls',fill=ink)
                left+=f.getlength(c)+gap
            e._row(key,line,f,weight,gap,ink,pos,bounds[-len(pos):])
            yy+=size*leading
        if not bounds:return
        a,b,c,d=zip(*bounds)
        l,t,r,b=min(a),min(b),max(c),max(d)
        if l<.015*self.w or r>.985*self.w or t<.015*self.h or b>.985*self.h:
            self.warn.append('超出安全区，请调整排版')
        self.boxes.append(dict(key=key,x=l/self.w*100,y=t/self.h*100,w=(r-l)/self.w*100,h=(b-t)/self.h*100))

    def picture(self,x,y,w,h,slot=None,key='photo',shade=False):
        slot=slot or dict(self.layout['crop'],id=self.photo)
        if not slot.get('id'):return
        x,y,w,h=round(x*self.w),round(y*self.h),round(w*self.w),round(h*self.h)
        with Image.open(e.asset(slot['id'])) as src:
            pic=ImageOps.exif_transpose(src).convert('RGB')
        a,b=pic.size
        scale=max(w/a,h/b)*max(1,min(5,slot.get('zoom',100)/100))
        u,v=min(a,w/scale),min(b,h/scale)
        fx,fy=[max(0,min(1,slot.get(k,50)/100)) for k in 'xy']
        l,t=(a-u)*fx,(b-v)*fy
        raw=pic.resize((w,h),e.LZ,box=(l,t,min(a,l+u),min(b,t+v)))
        e._image('photo',key,raw,x,y)
        out=raw
        if self.mode!='raw':
            fx=dict(self.fx,space=0,light=False)
            if shade:fx.update(space=78,edge=52,soft=31)
            out=e.darkroom(raw,fx)
            if e._records.get() is not None:
                e._image('effect',key+'-light',e._over(raw,out),x,y)
        self.im.paste(out,(x,y))

    def heading(self,color=None):
        self.text('title',self.title,.225 if self.top_left else .055,.047,.71,.085,
                  .051,570,color,1.12)
        self.line(.055,.151,.945,.151,color or self.ink)

    def footer(self,color=None):
        if not self.details:return
        x=.23 if self.corner=='bl' else .055
        span=.7 if self.corner.startswith('b') else .89
        items=self.details.splitlines()
        cols=min(3,len(items))
        rows=math.ceil(len(items)/cols)
        top=.84 if rows>1 else .895
        self.line(x,top,x+span,top,color or self.ink)
        for n,s in enumerate(items):
            self.text('info',s,x+n%cols*span/cols,top+.012+n//cols*.056,
                      span/cols-.009,.057,.024,515,color,1.14)

    def run(self):
        self.end=.82 if self.details else .944
        if self.corner.startswith('b'):self.end=min(self.end,.82)
        fn=getattr(self,'draw_'+self.style)
        fn()
        if self.mode=='full':
            logo=e._corner_logo(self.im,self.p,self.q)
            if logo:self.boxes.append(logo)
            for i,b in enumerate(self.boxes):
                for a in self.boxes[:i]:
                    if all(min(a[k]+a[v],b[k]+b[v])-max(a[k],b[k])>.16 for k,v in [('x','w'),('y','h')]):
                        self.warn.append('图层重叠，请调整位置或拆分内容')
        return self.im,dict(boxes=self.boxes,warnings=list(dict.fromkeys(self.warn)))

    def draw_collage(self):
        slots=self.slots
        if len(slots) not in (2,3) or any(not s.get('id') for s in slots):
            self.warn.append('请分配两张或三张独立拼版照片')
        count=max(2,len(slots))
        top=.17 if self.title else .037
        lower=self.end-(.104 if self.body else 0)
        pitch=(lower-top)/count
        if self.title:self.heading()
        for n in range(count):
            if n<len(slots) and slots[n].get('id'):
                self.picture(.035,top+n*pitch,.93,pitch-.011,slots[n],f'slot{n+1}')
            elif n==0 and self.photo:
                self.picture(.035,top,.93,pitch-.011)
            else:
                self.rect(.035,top+n*pitch,.93,pitch-.011,'#d9d7ca')
        self.text('body',self.body,.05,lower+.006,.90,.098,.027)
        self.footer()

    def draw_countdown(self):
        if self.photo:self.picture(0,0,1,1,shade=True)
        color=self.paper
        number=str(self.q.get('number',''))
        unit=str(self.q.get('unit',''))
        self.heading(color)
        if not number:self.warn.append('请先确认主数字及单位')
        split=.63 if not self.vertical else .61
        self.text('number',number,.047,.17,.52,.39,.285,370,color,1)
        self.text('unit',unit,.059,.581,.6,.065,.039,500,color)
        self.text('body',self.body,.059,split+.047,.86,.129,.027,490,color)
        self.footer(color)

    def _sections(self,start,end,x,width,numbered=False,table=False):
        steps=list(self.steps)
        if self.body:steps.insert(0,dict(body=self.body))
        height=(end-start)/max(1,len(steps))
        for i,step in enumerate(steps):
            y=start+i*height
            if i:self.line(x,y,x+width,y,'#959987')
            title,body=step.get('title',''),step.get('body','')
            offset=.077 if numbered else 0
            if numbered:
                self.text('index',f'{i+1:02}',x,y+height*.10,offset-.007,height*.33,.032,520,self.accent)
            l=x+offset
            span=width-offset
            if table:
                self.line(x+width*.37,y,x+width*.37,y+height,'#959987')
                self.text('step',title,l,y+height*.1,width*.345,height*.8,.028,610)
                self.text('body',body,x+width*.394,y+height*.1,width*.598,height*.8,.024)
            else:
                self.text('step',title,l,y+height*.076,span,height*.33,.032,615)
                self.text('body',body,l,y+height*(.457 if title else .09),
                          span,height*(.474 if title else .818),.025,440)
        self.footer()

    def draw_lesson(self):
        self.heading()
        if self.vertical:
            self.picture(.067,.187,.866,.28)
            frame=(.059,.179,.941,.475)
            self._sections(.493,self.end,.055,.89,True)
        else:
            self.picture(.065,.203,.377,self.end-.232)
            frame=(.057,.193,.450,self.end-.018)
            self._sections(.175,self.end,.489,.46,True)
        a,b,c,d=frame
        for l in ((a,b,c,b),(c,b,c,d),(a,d,c,d),(a,b,a,d)):
            self.line(*l,'#ffffff',max(4,round(self.w*.012)))

    def draw_story(self):
        self.heading()
        top=.176
        if self.photo:
            height=.233 if self.vertical else .168
            self.picture(.055,top,.89,height)
            top+=height+.021
        self._sections(top,self.end,.055,.89)

    def draw_schedule(self):
        self.heading()
        if self.photo:
            self.picture(.055,.181,.89,.138)
        self._sections(.347 if self.photo else .173,self.end,.055,.89,table=True)

    def draw_grid(self):
        self.heading()
        steps=self.steps or [{'body':s} for s in self.body.splitlines() if s]
        if self.steps and self.body:
            self.text('body',self.body,.055,.17,.89,.082,.028)
        top=.275 if self.steps and self.body else .184
        h=(self.end-top)/max(1,math.ceil(len(steps)/2))
        for j in range(28):
            y=top+(self.end-top)*j/28
            self.line(.5,y,.5,y+.011,'#909f8f',2)
        for i,t in enumerate(steps):
            x=.055+.466*(i%2)
            y=top+i//2*h
            if i and i%2==0:
                for k in range(30):
                    self.line(.055+k*.03,y,.07+k*.03,y,'#909f8f',2)
            self.text('index',f'NO.{i+1:02}',x,y+.012,.42,h*.174,.025,550,self.accent)
            self.text('step',t.get('title',''),x,y+.21*h,.414,.26*h,.029,610)
            self.text('body',t.get('body',''),x,y+.507*h,.414,.46*h,.024,450)
        self.footer()

    def draw_wire(self):
        self.heading(self.paper)
        color='#e7d8b3'
        bottom=self.end-.16
        # Nested frames provide a neutral geometric illustration.
        for i in range(9):
            t=i/8
            left, right=.085+.225*t, .915-.225*t
            top, base=.22+(bottom-.22)*.32*t, bottom-(bottom-.22)*.32*t
            offset=.025*math.sin(math.pi*t)
            corners=[(left+offset,top),(right,top+offset),
                     (right-offset,base),(left,base-offset)]
            for a,b in zip(corners,corners[1:]+corners[:1]):
                self.line(*a,*b,color,max(2,round(self.w*.0015)))
        self.text('body',self.body,.06,bottom+.029,.88,.107,.035,520,self.paper)
        self.footer(self.paper)

    def draw_map(self):
        self.heading()
        # 以给定原图承载真实地图。未上传时仅显示经确认的地点图例和方格纸，不生成路线。
        if self.photo:self.picture(.057,.192,.55,self.end-.224)
        else:
            for k in range(10):
                x=.059+.058*k
                self.line(x,.191,x,self.end-.025,'#c0b497',2)
            for k in range(10):
                y=.191+(self.end-.216)*k/9
                self.line(.059,y,.581,y,'#c0b497',2)
            for n in range(-3,4):
                self.line(.32+.017*n,.299+.034*abs(n),.32,.554,self.accent,8)
                self.line(.32-.017*n,.722-.034*abs(n),.32,.554,self.ink,8)
        self._sections(.19,self.end,.623,.324,True)

    def draw_illustration(self):
        self.heading()
        if self.photo:
            self.picture(.055,.192,.89,self.end-.296)
        else:
            # 主题插图可由原图替换，未选图时保留抽象几何装饰。
            for n in range(30):
                t=n/29
                self.line(.06+t*.44,.67-.22*math.sin(math.pi*t),.52+.39*t,.235+.23*t,
                          self.ink if n%5 else self.accent,max(3,round(self.w*.0045)))
        self.text('body',self.body,.055,self.end-.103,.89,.094,.03)
        self.footer()


def render(p,q,layout,conf,mode,warnings):
    return Page(p,q,layout,conf,mode,warnings).run()
