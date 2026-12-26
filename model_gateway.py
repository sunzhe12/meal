"""Optional local bridge for the meal journal. Python 3.10+, standard library only."""
import argparse
import html
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import secrets
from urllib import request
from urllib.parse import urlsplit

PAGE = Path(__file__).resolve().parent / 'release' / '小满食记.html'
LIMIT = 16 * 1024


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def provider(url, model, key):
    parts = urlsplit(url)
    if not parts.hostname or parts.username or parts.password or parts.fragment or not model.strip():
        raise ValueError('Set MEAL_API_URL to a full endpoint URL and MEAL_MODEL to a model ID.')
    if parts.scheme != 'https' and not (parts.scheme == 'http' and parts.hostname in {'localhost','127.0.0.1','::1'}):
        raise ValueError('Use HTTPS for remote models, or HTTP on loopback.')
    def complete(prompt):
        data = {'model':model, 'messages':[{'role':'user','content':prompt}], 'stream':False}
        headers = {'Content-Type':'application/json'}
        if key:
            headers['Authorization'] = 'Bearer ' + key
        req = request.Request(url, data=json.dumps(data, ensure_ascii=False).encode(), headers=headers)
        with request.build_opener(NoRedirect()).open(req, timeout=28) as resp:
            raw = resp.read(128 * 1024 + 1)
        if len(raw) > 128 * 1024:
            raise ValueError()
        text = json.loads(raw)['choices'][0]['message']['content']
        if not isinstance(text,str) or not 0 < len(text) <= 4096:
            raise ValueError()
        return text
    return complete


def make_server(port, complete, model_label):
    nonce = secrets.token_urlsafe(32)
    meta = '<meta name="meal-gateway" content="{}" data-label="{}">'.format(nonce,html.escape(model_label,quote=True))
    page = PAGE.read_text(encoding='utf-8').replace(
        "default-src 'none';", "default-src 'none'; connect-src 'self';", 1
    ).replace('</head>',meta + '</head>',1).encode()

    class Journal(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, code, data=b'', mime='application/json'):
            self.send_response(code)
            self.send_header('Content-Type',mime+'; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('X-Frame-Options','DENY')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.headers.get('Host') != host or self.path != '/':
                return self.reply(404)
            self.reply(200,page,'text/html')

        def do_POST(self):
            if (self.headers.get('Host') != host or self.headers.get('Origin') != 'http://'+host or
                    self.path != '/api/meal-ai' or self.headers.get('X-Meal-Request') != nonce):
                return self.reply(403)
            try:
                size = int(self.headers.get('Content-Length','0'))
                if not 0 < size <= LIMIT or self.headers.get_content_type() != 'application/json':
                    return self.reply(400)
                packet = json.loads(self.rfile.read(size))
                if not isinstance(packet,dict) or set(packet) != {'v','task','prompt'}:
                    return self.reply(400)
                prompt = packet['prompt']
                if (packet['v'] != 1 or packet['task'] not in ('next','week') or
                        not isinstance(prompt,str) or not 0 < len(prompt) <= 8000):
                    return self.reply(400)
            except (ValueError, TypeError, RecursionError):
                return self.reply(400)
            try:
                result = complete(prompt)
            except Exception:
                return self.reply(502,b'{"error":"provider_unavailable"}')
            self.reply(200,json.dumps({'answer':result}).encode())

    server = ThreadingHTTPServer(('127.0.0.1',port),Journal)
    host = '127.0.0.1:'+str(server.server_port)
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=8732)
    args = parser.parse_args()
    url, model, key = (os.environ.get(k,'').strip() for k in ('MEAL_API_URL','MEAL_MODEL','MEAL_API_KEY'))
    try:
        adapter = provider(url,model,key)
    except ValueError as e:
        parser.error(str(e))
    with make_server(args.port,adapter,f'{urlsplit(url).hostname} · {model}') as service:
        print(f'Open http://127.0.0.1:{service.server_port}/   Ctrl+C to stop',flush=True)
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass
