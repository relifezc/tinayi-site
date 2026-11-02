#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""部活の記憶 · 图片与文档上传服务
--------------------------------------------------
用户登录后把文件直接传到本机磁盘（/var/www/tinayi/uploads），
不再占用 Supabase 的 1GB 存储额度。

POST /api/upload
  Header: Authorization: Bearer <supabase access token>
  Body:   multipart/form-data，字段名 file
  返回:   {"url": "/uploads/<uid>/<name>", "path": "uploads/<uid>/<name>",
           "size": 12345, "name": "<显示名>", "doc": true/false}

支持格式
  图片：jpg / png / webp（前端已压缩，这里按原样存）
  文档：pdf / doc / docx / xls / xlsx / ppt / pptx / zip / txt
文档保留原文件名，存成「时间戳-随机_原文件名.ext」，
这样用户下载时看到的是「2021观影会总结.docx」而不是一串随机码。
"""
import json
import os
import random
import re
import ssl
import string
import sys
import time
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SUPABASE = 'https://rslmvoocyvaufddstijy.supabase.co'
ANON = 'sb_publishable_gKtwk_GgLG5P8sZ5FaxO_g_7tdMFJha'
ROOT = '/var/www/tinayi/uploads'
PORT = 8099
MAX_BYTES = 12 * 1024 * 1024

IMG_EXT = {'.jpg', '.jpeg', '.png', '.webp'}
DOC_EXT = {'.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip', '.txt'}
ALL_EXT = IMG_EXT | DOC_EXT

ALLOW = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'application/vnd.ms-powerpoint': '.ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
    'application/zip': '.zip',
    'application/x-zip-compressed': '.zip',
    'text/plain': '.txt',
}

ALLOWED_ORIGIN = 'https://tinayi.com'


def verify(token):
    """拿 token 去 Supabase 问一句这是谁；顺便保证是真人登录。"""
    req = urllib.request.Request(
        SUPABASE + '/auth/v1/user',
        headers={'apikey': ANON, 'Authorization': 'Bearer ' + token})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=15, context=ctx) as r:
        data = json.loads(r.read().decode())
    uid = data.get('id')
    if not uid or not re.fullmatch(r'[0-9a-fA-F-]{36}', str(uid)):
        raise ValueError('bad uid')
    return str(uid)


def parse_multipart(body, boundary):
    """极简 multipart 解析：只取第一个 file 字段，同时取出文件名。"""
    marker = b'--' + boundary
    parts = body.split(marker)
    for part in parts:
        if b'name="file"' not in part:
            continue
        head, _, payload = part.partition(b'\r\n\r\n')
        ctype = ''
        m = re.search(rb'Content-Type:\s*([^\r\n;]+)', head)
        if m:
            ctype = m.group(1).decode().strip().lower()
        fname = ''
        m = re.search(rb'filename="([^"]*)"', head)
        if m:
            try:
                fname = m.group(1).decode('utf-8')
            except UnicodeDecodeError:
                fname = m.group(1).decode('latin-1', 'ignore')
        if payload.endswith(b'\r\n'):
            payload = payload[:-2]
        return ctype, fname, payload
    return '', '', b''


def safe_stem(raw, ext):
    """把原文件名收拾干净：只留中英文数字和 -_. ，限长 48。"""
    base = os.path.basename((raw or '').replace('\\', '/'))
    if base.lower().endswith(ext):
        base = base[:-len(ext)]
    base = re.sub(r'[^\w.\-]', '_', base).strip(' ._')
    if not base:
        base = 'file'
    return base[:48]


class Handler(BaseHTTPRequestHandler):
    server_version = 'club-upload/2.0'
    protocol_version = 'HTTP/1.1'

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Vary', 'Origin')

    def _json(self, code, obj):
        raw = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self._cors()
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        if self.path.startswith('/health'):
            self._json(200, {'ok': True, 'time': int(time.time())})
        else:
            self._json(404, {'error': 'not found'})

    def do_POST(self):
        if not self.path.startswith('/api/upload'):
            self._json(404, {'error': 'not found'})
            return

        auth = self.headers.get('Authorization', '')
        if not auth.startswith('Bearer '):
            self._json(401, {'error': '请先登录再上传'})
            return

        try:
            uid = verify(auth[7:].strip())
        except Exception as e:
            self._json(401, {'error': '登录已过期，刷新页面再试', 'detail': str(e)[:120]})
            return

        try:
            length = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            length = 0
        if length <= 0:
            self._json(400, {'error': '没有收到文件'})
            return
        if length > MAX_BYTES:
            self._json(413, {'error': '文件太大，单个不要超过 12MB'})
            return

        ctype_h = self.headers.get('Content-Type', '')
        m = re.search(r'boundary=([^;]+)', ctype_h)
        if 'multipart/form-data' not in ctype_h or not m:
            self._json(400, {'error': '格式不对，需要用 multipart 上传'})
            return
        boundary = m.group(1).strip('"').encode()

        body = self.rfile.read(length)
        ftype, fname, payload = parse_multipart(body, boundary)

        ext = ALLOW.get(ftype)
        if not ext:
            # 有些浏览器传 docx / xlsx 时给的是 application/octet-stream，按后缀兜底
            guess = os.path.splitext(os.path.basename((fname or '').replace('\\', '/')))[1].lower()
            if guess in ALL_EXT:
                ext = '.jpg' if guess == '.jpeg' else guess
        if not ext:
            self._json(415, {'error': '不支持这种格式，只收图片和 pdf / word / excel / ppt / zip / txt'})
            return
        if len(payload) < 16:
            self._json(400, {'error': '空文件'})
            return

        folder = os.path.join(ROOT, uid)
        os.makedirs(folder, exist_ok=True)
        stamp = int(time.time() * 1000)
        rand = ''.join(random.choice(string.ascii_lowercase + string.digits) for _ in range(6))
        is_doc = ext in DOC_EXT
        if is_doc:
            name = '%d-%s_%s%s' % (stamp, rand, safe_stem(fname, ext), ext)
            display = safe_stem(fname, ext) + ext
        else:
            name = '%d-%s%s' % (stamp, rand, ext)
            display = name

        path = os.path.join(folder, name)
        with open(path, 'wb') as f:
            f.write(payload)
        os.chmod(path, 0o644)
        try:
            os.chown(path, 33, 33)   # www-data
            os.chown(folder, 33, 33)
        except PermissionError:
            pass

        rel = 'uploads/%s/%s' % (uid, name)
        self._json(200, {'url': '/' + rel, 'path': rel, 'size': len(payload),
                         'name': display, 'doc': is_doc})

    def log_message(self, fmt, *args):
        sys.stderr.write('%s - %s\n' % (self.address_string(), fmt % args))


if __name__ == '__main__':
    os.makedirs(ROOT, exist_ok=True)
    httpd = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print('club-upload listening on 127.0.0.1:%d' % PORT, flush=True)
    httpd.serve_forever()
