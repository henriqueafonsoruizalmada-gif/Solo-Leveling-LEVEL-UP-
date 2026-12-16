import server,unittest,threading,tempfile,json
from http.client import HTTPConnection
class Test(unittest.TestCase):
 def test_private(self):
    with tempfile.TemporaryDirectory() as tmp:
        server.DB=tmp+'/db'
        server.KEY=''
        server.TOKEN='x'*32
        with server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler) as app:
            threading.Thread(target=app.serve_forever,daemon=True).start()
            for path,token,status in [('save','',401),('save',server.TOKEN,200),('load',server.TOKEN,200),('tutor',server.TOKEN,503)]:
                c=HTTPConnection(*app.server_address)
                c.request('POST','/api/'+path,'{"test":1}',{'Authorization':'Bearer '+token})
                r=c.getresponse()
                self.assertEqual(r.status,status)
                if path=='load': self.assertEqual(json.load(r),{'test':1})
                c.close()
            app.shutdown()
if __name__=='__main__':unittest.main()
