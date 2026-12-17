import sys, json, urllib.request, webbrowser
from server import ADDR
import os

def open_browser():
    if os.environ.get("BCW_NO_BROWSER") != "1":
        webbrowser.open(ADDR)

http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def service():
    try:
        return json.load(http.open(ADDR+'/health',timeout=2)).get('service')=='brand-creative-workbench'
    except Exception:
        return False

if __name__=='__main__':
    if '--stop' in sys.argv:
        if service(): http.open(urllib.request.Request(ADDR+'/api/stop',b'{}',{'X-Studio':'local'}),timeout=3).read()
    elif service(): open_browser()
    else:
        from server import ThreadingHTTPServer,Handler,HOST,PORT
        with ThreadingHTTPServer((HOST,PORT),Handler) as app:
            print('Brand Creative Workbench',ADDR,'Ctrl+C')
            open_browser()
            try: app.serve_forever()
            except KeyboardInterrupt: pass
