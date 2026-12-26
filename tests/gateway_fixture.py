"""Start the real gateway against a disposable loopback model stub."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from threading import Thread

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from model_gateway import make_server, provider


class Stub(BaseHTTPRequestHandler):
    def log_message(self,*_):
        pass

    def do_POST(self):
        assert self.path == '/v1/chat/completions'
        assert self.headers['Authorization'] == 'Bearer test-only-not-a-key'
        data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert data['model'] == 'fixture'
        prompt = data['messages'][0]['content']
        assert 'simvastatin' not in prompt and '辛伐他汀' not in prompt and '花生' not in prompt
        if '测试错误' in prompt:
            self.send_error(503)
            return
        facts = json.loads(prompt[prompt.index('\n{\n'):])
        if 'candidates' in facts:
            value = {'id':facts['candidates'][1]['id'],'reason':'第二道候选搭配。'}
        else:
            value = {'summary':'周报接口已验证。','action':'记录早餐。'}
        result = json.dumps({'choices':[{'message':{'content':json.dumps(value)}}]}).encode()
        self.send_response(200)
        self.send_header('Content-Length',str(len(result)))
        self.end_headers()
        self.wfile.write(result)


with ThreadingHTTPServer(('127.0.0.1',0),Stub) as stub:
    Thread(target=stub.serve_forever,daemon=True).start()
    endpoint = f'http://127.0.0.1:{stub.server_port}/v1/chat/completions'
    with make_server(0,provider(endpoint,'fixture','test-only-not-a-key'),'本机模拟服务') as gateway:
        print(f'http://127.0.0.1:{gateway.server_port}/',flush=True)
        gateway.serve_forever()
