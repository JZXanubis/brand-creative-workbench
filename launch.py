"""本地工作台入口。防止误打开仍在监听的旧版本。"""
import sys, json, urllib.request, webbrowser, os
from server import ADDR, ThreadingHTTPServer, Handler, HOST, PORT

http=urllib.request.build_opener(urllib.request.ProxyHandler({}))

def service():
    try:
        with http.open(ADDR+'/health',timeout=2) as r:
            health=json.load(r)
        if health.get('service')=='brand-creative-workbench': return health
    except (OSError,ValueError):
        pass
    return {}

def show():
    if '--quiet' not in sys.argv and os.getenv('BCW_NO_BROWSER')!='1':
        webbrowser.open(ADDR)

if __name__=='__main__':
    current=service()
    if '--stop' in sys.argv:
        if current:
            http.open(urllib.request.Request(ADDR+'/api/stop',b'{}',{'X-Studio':'local'}),timeout=3).read()
    elif current:
        if current.get('build')!=os.getenv('BCW_BUILD','dev'):
            sys.exit('有其他版本正在运行。请先保存项目，关闭原工作台后再启动。')
        show()
    else:
        with ThreadingHTTPServer((HOST,PORT),Handler) as app:
            print('Brand Creative Workbench',ADDR,'Ctrl+C')
            show()
            try: app.serve_forever()
            except KeyboardInterrupt: pass
