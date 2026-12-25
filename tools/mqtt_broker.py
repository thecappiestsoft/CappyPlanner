"""Malutki broker MQTT 3.1.1 przez WebSocket – tylko do testów współpracy CappyPlanner (QoS 0, bez zapisywania wiadomości).
Użycie w testach: from mqtt_broker import start; port = start()"""
import socket, threading, hashlib, base64, struct

subs = {}  # topic -> set(klient)
lock = threading.Lock()

def ws_send(conn, data):
    n = len(data); h = bytearray([0x82])
    if n < 126: h.append(n)
    elif n < 65536: h.append(126); h += struct.pack('>H', n)
    else: h.append(127); h += struct.pack('>Q', n)
    try: conn.sendall(bytes(h) + data)
    except OSError: pass

def recv_exact(conn, n):
    b = b''
    while len(b) < n:
        c = conn.recv(n - len(b))
        if not c: raise ConnectionError
        b += c
    return b

def ws_frames(conn):
    while True:
        h = recv_exact(conn, 2); op = h[0] & 15; n = h[1] & 127
        if n == 126: n = struct.unpack('>H', recv_exact(conn, 2))[0]
        elif n == 127: n = struct.unpack('>Q', recv_exact(conn, 8))[0]
        mask = recv_exact(conn, 4) if h[1] & 128 else None; d = bytearray(recv_exact(conn, n))
        if mask:
            for i in range(n): d[i] ^= mask[i % 4]
        if op == 8: return
        if op in (0, 1, 2): yield bytes(d)

def vlen(n):
    o = bytearray()
    while True:
        b = n % 128; n //= 128
        if n: b |= 128
        o.append(b)
        if not n: return bytes(o)

def client(conn):
    try:
        req = b''
        while b'\r\n\r\n' not in req: req += conn.recv(4096)
        key = [l.split(b':', 1)[1].strip() for l in req.split(b'\r\n') if l.lower().startswith(b'sec-websocket-key')][0]
        acc = base64.b64encode(hashlib.sha1(key + b'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest())
        conn.sendall(b'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: mqtt\r\nSec-WebSocket-Accept: ' + acc + b'\r\n\r\n')
        buf = b''
        for fr in ws_frames(conn):
            buf += fr
            while len(buf) >= 2:
                n, mul, i = 0, 1, 1
                while True:
                    if i >= len(buf): break
                    c = buf[i]; i += 1; n += (c & 127) * mul; mul *= 128
                    if not c & 128: break
                if len(buf) < i + n: break
                t, body, buf = buf[0] >> 4, buf[i:i + n], buf[i + n:]
                if t == 1: ws_send(conn, b'\x20\x02\x00\x00')
                elif t == 8:
                    tl = (body[2] << 8) | body[3]; topic = body[4:4 + tl].decode()
                    with lock: subs.setdefault(topic, set()).add(conn)
                    ws_send(conn, b'\x90\x03' + body[:2] + b'\x00')
                elif t == 3:
                    tl = (body[0] << 8) | body[1]; topic = body[2:2 + tl].decode()
                    pkt = b'\x30' + vlen(len(body)) + body
                    with lock: targets = list(subs.get(topic, ()))
                    for c in targets: ws_send(c, pkt)
                elif t == 12: ws_send(conn, b'\xd0\x00')
                elif t == 14: return
    except Exception:
        pass
    finally:
        with lock:
            for s in subs.values(): s.discard(conn)
        try: conn.close()
        except OSError: pass

def start():
    srv = socket.socket(); srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); srv.bind(('127.0.0.1', 0)); srv.listen(16)
    def loop():
        while True:
            c, _ = srv.accept(); threading.Thread(target=client, args=(c,), daemon=True).start()
    threading.Thread(target=loop, daemon=True).start()
    return srv.getsockname()[1]
