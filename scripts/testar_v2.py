#!/usr/bin/env python3
"""Teste do BI v2 (página única) no Chrome headless, com os dados reais de data/.

Sobe um servidor local na raiz do repo, abre /v2/ no Chrome headless (DevTools Protocol, só stdlib)
e percorre os cenários da issue #5: modo contínuo e APLs, troca de UF, hachura, pontos, booleanas,
escolher municípios, zoom, tema escuro e larguras 1280/1550/1920 px. Falha com qualquer erro de JS.
Também abre o v1 (raiz) para conferir que ele continua carregando sem erro.

Precisa de data/local/imoveis.parquet (fora do git). Não imprime linhas de imóveis, só contagens.
Capturas de tela vão para data/local/teste_v2/ (fora do git).
Uso:  python3 scripts/testar_v2.py            (CHROME=/caminho/do/chrome para outro navegador)
"""
import base64
import functools
import http.server
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "data" / "local" / "teste_v2"
CHROME = os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"


class WS:
    """Cliente WebSocket mínimo (texto, sem extensões), suficiente para o DevTools Protocol."""

    def __init__(self, url):
        hostport, path = url[len("ws://"):].split("/", 1)
        host, port = hostport.split(":")
        self.s = socket.create_connection((host, int(port)), timeout=120)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /{path} HTTP/1.1\r\nHost: {hostport}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.s.recv(4096)
        assert b" 101 " in buf.split(b"\r\n", 1)[0], buf[:200]
        self.rest = buf.split(b"\r\n\r\n", 1)[1]

    def _read(self, n):
        while len(self.rest) < n:
            d = self.s.recv(1 << 20)
            if not d:
                raise ConnectionError("websocket fechado")
            self.rest += d
        out, self.rest = self.rest[:n], self.rest[n:]
        return out

    def send(self, obj):
        data = json.dumps(obj).encode()
        n = len(data)
        head = bytes([0x81]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n) if n < 65536 else bytes([0x80 | 127]) + struct.pack(">Q", n))
        mask = os.urandom(4)
        self.s.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self):
        msg = b""
        while True:
            b0, b1 = self._read(2)
            n = b1 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(n)
            op = b0 & 0x0F
            if op == 9:  # ping
                continue
            msg += payload
            if b0 & 0x80:
                return json.loads(msg)


class CDP:
    def __init__(self, ws):
        self.ws, self.n, self.ev = ws, 0, []

    def call(self, method, **params):
        self.n += 1
        my = self.n
        self.ws.send({"id": my, "method": method, "params": params})
        while True:
            m = self.ws.recv()
            if m.get("id") == my:
                if "error" in m:
                    raise RuntimeError(f"{method}: {m['error']}")
                return m.get("result", {})
            if "method" in m:
                self.ev.append(m)

    def js(self, expr):
        r = self.call("Runtime.evaluate", expression=expr, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in r:
            raise RuntimeError("JS: " + json.dumps(r["exceptionDetails"])[:800])
        return r["result"].get("value")

    def wait(self, expr, t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            if self.js(expr):
                return True
            time.sleep(0.25)
        raise TimeoutError(expr)

    def erros(self):
        out = []
        for e in self.ev:
            m, p = e["method"], e.get("params", {})
            if m == "Runtime.exceptionThrown":
                out.append("exceção: " + json.dumps(p["exceptionDetails"])[:600])
            elif m == "Runtime.consoleAPICalled" and p.get("type") in ("error", "assert"):
                out.append("console.error: " + " ".join(str(a.get("value", a.get("description", ""))) for a in p.get("args", []))[:600])
            elif m == "Log.entryAdded" and p["entry"]["level"] == "error":
                url = p["entry"].get("url", "")
                if "/api/feedback" in url or url.endswith("favicon.ico"):
                    continue  # sem receptor local: o botão de feedback fica escondido (esperado)
                out.append("log: " + p["entry"].get("text", "") + " " + url)
        return out

    def shot(self, nome):
        SAIDA.mkdir(parents=True, exist_ok=True)
        d = self.call("Page.captureScreenshot", format="png", captureBeyondViewport=False)["data"]
        (SAIDA / nome).write_bytes(base64.b64decode(d))


RECEBIDO = []  # feedbacks recebidos pelo receptor de mentira


class Quieto(http.server.SimpleHTTPRequestHandler):
    """Arquivos estáticos + um receptor de feedback de mentira (api/feedback), para conferir a visão salva."""

    def log_message(self, *a):
        pass

    def _json(self, obj):
        b = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith("/api/feedback/saude"):
            return self._json({"ok": True})
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/feedback"):
            RECEBIDO.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            return self._json({"ok": True})
        self.send_error(404)


# Ajudantes injetados na página: mudar campos e esperar o render (v2() é assíncrona)
AJUDA = r"""
window.T = {
  sel(el, v) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })) },
  chk(el, v) { el.checked = v; el.dispatchEvent(new Event('change', { bubbles: true })) },
  txt(el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) },
  q: s => document.querySelector(s), qa: s => [...document.querySelectorAll(s)],
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  nm: () => document.querySelectorAll('#m1 path.m').length,
};
true
"""

FALHAS = []


def ok(cond, msg):
    print(("  ok  " if cond else "  FALHOU  ") + msg)
    if not cond:
        FALHAS.append(msg)


def largura(c, w, h=1000):
    c.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=False)
    time.sleep(1.2)


def main():
    if not (RAIZ / "data" / "local" / "imoveis.parquet").exists():
        print("Falta data/local/imoveis.parquet (fora do git).")
        return 2
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quieto, directory=str(RAIZ)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    perfil = tempfile.mkdtemp(prefix="bi-v2-chrome-")
    porta = 9300 + os.getpid() % 500
    ch = subprocess.Popen([CHROME, "--headless=new", f"--remote-debugging-port={porta}", f"--user-data-dir={perfil}", "--no-first-run",
                           "--disable-gpu", "--window-size=1550,1000", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                alvos = json.load(urllib.request.urlopen(f"http://127.0.0.1:{porta}/json/list", timeout=2))
                pag = next(a for a in alvos if a["type"] == "page")
                break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Chrome não abriu a porta de depuração")
        c = CDP(WS(pag["webSocketDebuggerUrl"]))
        for d in ("Runtime", "Log", "Page"):
            c.call(d + ".enable")
        largura(c, 1550)

        print("v2: carregando /v2/ com os dados reais…")
        c.call("Page.navigate", url=base + "/v2/")
        c.wait("document.getElementById('load') && document.getElementById('load').hidden && document.querySelectorAll('#m1 path.m').length > 0", 180)
        c.js(AJUDA)
        n0 = c.js("T.nm()")
        ok(n0 > 1000, f"modo contínuo: mapa com {n0} municípios (Caatinga)")
        ok(c.js("T.q('#k-int').textContent.includes('Imóveis') && /\\d/.test(T.q('#k-int .kc b').textContent)"), "cards de imóveis com funil")
        ok(c.js("T.qa('#comp-int .cbb i').length >= 4"), "barras por tipologia")
        ok(c.js("T.q('#l1').textContent.includes('Imóveis (filtrados)') && T.q('#l1').textContent.includes('limite de UF')"), "legenda do contínuo com limite de UF")
        c.shot("01_continuo_1550.png")

        # filtro de imóvel: só elegíveis muda o card de imóveis
        antes = c.js("T.q('#k-int .kc:nth-child(2) b').textContent")
        c.js("T.q('[data-apt=s]').click()")
        time.sleep(2.5)
        depois = c.js("T.q('#k-int .kc:nth-child(2) b').textContent")
        ok(antes != depois and c.js("T.q('#chips-int').textContent.includes('Só elegíveis')"), f"filtro de imóvel (elegíveis): {antes} → {depois} imóveis, com etiqueta")
        c.js("T.q('[data-apt=t]').click()")
        time.sleep(1.5)

        # variável numérica no contínuo
        c.js("T.sel(T.q('[data-k=mv]'), 'pronafb')")
        time.sleep(1.5)
        ok(c.js("T.q('#l1').textContent.includes('Pronaf B no volume')"), "contínuo com variável numérica (Pronaf B no volume)")
        c.js("T.sel(T.q('[data-k=m]'), 'jk'); T.sel(T.q('[data-k=p]'), 'az')")
        time.sleep(1.5)
        ok(c.js("T.qa('#l1 > div').length >= 5"), "classificação (quebras naturais) e paleta")
        c.js("T.sel(T.q('[data-k=mv]'), 'vbp_sh')")
        time.sleep(1)
        ok(c.js("!T.q('[data-agw]').hidden"), "variável com agrupamento mostra o seletor de agrupamento")
        c.js("T.sel(T.q('[data-k=mag]'), 'caprinos_e_ovinos')")
        time.sleep(1.5)
        ok(c.js("T.q('#l1').textContent.includes('Caprinos e ovinos')"), "agrupamento aplicado na variável do mapa")
        c.js("T.sel(T.q('[data-k=mv]'), '__n')")
        time.sleep(1.5)

        # troca de UF
        c.js("T.sel(T.q('#uf'), 'PE')")
        time.sleep(3)
        n_pe = c.js("T.nm()")
        ok(0 < n_pe < n0 and c.js("T.q('#k-int').textContent.includes('PE ')"), f"troca de UF: PE com {n_pe} municípios")
        c.shot("02_uf_pe.png")
        c.js("T.sel(T.q('#uf'), '')")
        time.sleep(3)

        # booleanas no recorte: sem operador nem valor
        c.js("T.chk(T.q('[name=rc-int][value=sel]'), true)")
        time.sleep(0.5)
        ok(c.js("T.qa('#fl-int [data-k=v] option').some(o => o.value === 'tem_apl_setor_apicultura' && o.textContent.endsWith('?'))"), "rótulo da booleana termina em '?'")
        c.js("T.sel(T.q('#fl-int [data-i] [data-k=v]'), 'tem_apl_setor_apicultura')")
        time.sleep(2.5)
        ok(c.js("!T.q('#fl-int [data-i] [data-k=op]') && !T.q('#fl-int [data-i] [data-k=x]') && T.q('#fl-int [data-i] .bin').textContent === 'sim'"), "booleana no recorte não pede operador nem valor")
        nb = c.js("T.nm()")
        ok(0 < nb < n0 and c.js("T.q('#chips-int').textContent.includes('Tem APL — apicultura: sim')"), f"recorte booleano: {nb} municípios, etiqueta '…: sim'")
        c.js("T.q('#fl-int [data-add]').click()")
        time.sleep(0.3)
        c.js("T.sel(T.qa('#fl-int [data-i]')[1].querySelector('[data-k=v]'), 'pronafb')")
        c.js("T.sel(T.qa('#fl-int [data-i]')[1].querySelector('[data-k=op]'), '>')")
        c.js("T.txt(T.qa('#fl-int [data-i]')[1].querySelector('[data-k=x]'), '10')")
        time.sleep(2.5)
        n2 = c.js("T.nm()")
        ok(0 < n2 <= nb and c.js("/elimina \\d/.test(T.q('#fl-int [data-imp]').textContent)"), f"duas condições: {n2} municípios, com 'elimina N'")

        # hachura (booleana, padrão Tem APL)
        c.js("T.q('[data-addh]').click()")
        time.sleep(2.5)
        ok(c.js("!!T.q('#hm-int .hm') && T.q('#hm-int').textContent.includes('Tem APL (Observatório 2022): sim')"), "hachura com a conta recorte × hachura")
        ok(c.js("!T.q('#v2-h [data-i] [data-k=op]') && !!T.q('#v2-h [data-i] .bin')"), "booleana na hachura não pede operador nem valor")
        ok(c.js("T.qa('#m1 path[fill^=\"url(\"]').length > 0"), "municípios hachurados no mapa")
        c.shot("03_recorte_hachura.png")

        # escolher municípios
        c.js("T.chk(T.q('[name=rc-int][value=mun]'), true)")
        time.sleep(0.3)
        c.js("T.txt(T.q('[data-mq]'), 'petrolina')")
        time.sleep(0.3)
        c.js("T.chk(T.q('[data-mc]'), true)")
        time.sleep(2.5)
        ok(c.js("T.nm()") == 1 and c.js("T.q('#chips-int').textContent.includes('1 municípios escolhidos')"), "escolher municípios: 1 município no mapa")
        c.js("T.q('#fl-int [data-clr]').click()")
        time.sleep(2.5)
        ok(c.js("T.nm()") == n0, "limpar recorte volta a Todos")

        # pontos escolhidos no contínuo
        c.js("T.chk(T.q('[data-pp=out]'), true)")
        c.js("T.qa('[data-opi]').slice(0, 6).forEach(i => T.chk(i, true))")
        time.sleep(2.5)
        npts = c.js("T.qa('#m1 circle[data-pt]').length")
        ok(npts > 0 and c.js("T.qa('#m1 .pm text').length") > 0 and not c.js("T.q('#ptab').hidden"), f"pontos escolhidos no contínuo: {npts} locais, com número e tabela")
        ok(c.js("T.q('#k-apl').textContent.includes('dentro do recorte')"), "cards de pontos (dentro/fora do recorte)")
        c.js("T.q('[data-pc=cl]').click()")
        time.sleep(1.5)
        ok(c.js("T.q('#pdic-int').textContent.includes('Combinação explícita')"), "cor dos pontos por classe A–D")
        c.js("T.q('[data-pc=df]').click()")
        time.sleep(1)

        # modo APLs
        c.js("T.q('[data-mode=cat]').click()")
        time.sleep(3)
        ok(c.js("T.qa('[data-at] [data-as]').length") >= 5, "árvore setor → APLs")
        ok(c.js("T.q('#k-apl .kc .l').textContent.includes('apicultura')"), "card do APL (apicultura por padrão)")
        nmk = c.js("T.qa('#m1 path[data-mk]').length")
        ok(nmk > 0, f"cidades polo: {nmk} losangos")
        ok(c.js("/Cidade polo reconhecida em \\d+ de \\d+ APLs/.test(T.q('[data-ach]').textContent)"), "aviso de cidades polo não casadas: " + str(c.js("(T.q('[data-ach]').textContent.match(/Cidade polo reconhecida em \\d+ de \\d+/)||[''])[0]")))
        ok(c.js("T.qa('#ptab tbody tr').some(t => t.textContent.includes('cadeia principal'))"), "pontos da mesma cadeia (principal/citada) na tabela")
        ok(c.js("T.qa('#m1 circle[data-pt]').some(x => (x.getAttribute('style')||'').includes('dasharray'))"), "ponto de cadeia citada tracejado")
        c.shot("04_apls.png")
        c.js("window.scrollTo(0, 260); T.q('#m1').scrollIntoView({block: 'center'})")
        time.sleep(0.5)
        c.shot("04b_apls_mapa.png")
        c.js("window.scrollTo(0, 0)")
        c.js("T.q('[data-acor=apl]').click()")
        time.sleep(1.5)
        ok(c.js("T.q('#l1').textContent.includes('Apicultura -') || T.qa('#l1 > div').length > 3"), "cor por APL")
        c.js("T.q('[data-acor=u]').click()")
        time.sleep(1.5)
        ok(c.js("T.q('#l1').textContent.includes('município')"), "cor única")
        c.js("T.q('[data-acor=so]').click()")
        c.js("T.txt(T.q('[data-aq]'), 'mel')")
        time.sleep(2)
        ok(c.js("T.qa('[data-at] [data-ai]').length") > 0, "busca de APL")
        c.js("T.txt(T.q('[data-aq]'), '')")
        time.sleep(1)
        c.js("T.chk(T.q('[data-as=caprinovinocultura]'), true)")
        time.sleep(2.5)
        ok(c.js("/\\d+ APLs marcados/.test(T.q('#k-apl').textContent)"), "marcar setor inteiro (caprinovinocultura)")
        # desligar um ponto pela tabela
        c.js("T.q('#ptab').open = true")
        antes = c.js("T.qa('#m1 circle[data-pt]').length")
        c.js("T.chk(T.q('#ptab [data-on]:not([disabled])'), false)")
        time.sleep(2)
        ok(c.js("T.qa('#m1 circle[data-pt]').length") < antes, "caixa da tabela desliga o ponto no mapa")
        # APLs com troca de UF
        c.js("T.sel(T.q('#uf'), 'PI')")
        time.sleep(3)
        ok(c.js("T.nm()") > 0 and c.js("T.q('#k-apl').textContent.includes('em PI')"), "APLs com troca de UF (PI)")
        c.js("T.sel(T.q('#uf'), '')")
        time.sleep(3)

        # zoom
        c.js("T.q('#m1 [data-z=in]').click()")
        time.sleep(0.5)
        ok(c.js("T.q('#m1').classList.contains('zoomed') && T.q('#m1 .zg').getAttribute('transform').includes('scale(1.6')"), "zoom +")
        c.js("T.q('#m1 [data-z=\"0\"]').click()")
        time.sleep(0.3)
        ok(c.js("!T.q('#m1').classList.contains('zoomed')"), "zoom volta à seleção")
        c.js("T.sel(T.q('#uf'), 'SE')")
        time.sleep(3)
        c.js("T.q('#m1 [data-z=all]').click()")
        time.sleep(0.5)
        ok(c.js("parseFloat(T.q('#m1 .zg').getAttribute('transform').split('scale(')[1]) < 1"), "zoom out até o bioma (a partir de SE)")
        c.js("T.sel(T.q('#uf'), '')")
        time.sleep(3)

        # tema escuro e larguras
        c.js("T.q('[data-tema=dark]').click()")
        time.sleep(1)
        ok(c.js("document.documentElement.dataset.theme === 'dark'"), "tema escuro")
        for w in (1280, 1550, 1920):
            largura(c, w)
            time.sleep(1.5)
            sw, iw = c.js("document.documentElement.scrollWidth"), c.js("innerWidth")
            mw = c.js("T.q('#m1').clientWidth")
            ok(sw <= iw and mw > 300 and c.js("T.nm()") > 0, f"{w} px: sem rolagem horizontal (scrollWidth {sw}), mapa com {mw} px")
            c.shot(f"05_escuro_apls_{w}.png")
        c.js("T.q('[data-mode=cont]').click()")
        time.sleep(2)
        c.shot("06_escuro_continuo_1920.png")
        c.js("T.q('[data-tema=light]').click()")
        largura(c, 1550)

        # feedback: a visão salva é a do construtor v2
        c.js("T.q('[data-mode=cat]').click()")
        time.sleep(2)
        c.wait("!document.getElementById('fb-open').hidden", 10)
        c.js("T.q('#fb-open').click(); T.txt(T.q('#fb-nome'), 'Teste automático'); T.txt(T.q('#fb-txt'), 'teste do v2'); T.q('#fb-send').click()")
        c.wait("document.getElementById('fb-msg').textContent.includes('Recebido')", 15)
        vis = (RECEBIDO[-1]["contexto"] if RECEBIDO else {}).get("visao") or {}
        ok(vis.get("versao") == "v2" and vis.get("mapa", {}).get("modo") == "apls" and vis["mapa"].get("apls_marcados") and "pontos" in vis and "filtros_imovel" in vis,
           "feedback leva a visão do construtor v2 (recorte, filtros, modo do mapa, APLs marcados, pontos): " + ", ".join(sorted(vis)))
        c.js("T.q('#fb-x').click(); T.q('[data-mode=cont]').click()")
        time.sleep(1)
        erros_v2 = c.erros()
        ok(not erros_v2, "v2 sem erros de JS" + ("" if not erros_v2 else ": " + " | ".join(erros_v2[:5])))

        # v1 continua carregando
        print("v1: carregando / …")
        c.ev.clear()
        c.call("Page.navigate", url=base + "/")
        c.wait("document.getElementById('load') && document.getElementById('load').hidden", 180)
        time.sleep(2)
        erros_v1 = c.erros()
        ok(not erros_v1 and c.js("document.querySelectorAll('[role=tab]').length") == 5, "v1 (raiz) carrega sem erros, com as 5 abas" + ("" if not erros_v1 else ": " + " | ".join(erros_v1[:5])))
        c.call("Browser.close")
    finally:
        try:
            ch.wait(timeout=10)
        except Exception:
            ch.kill()
        srv.shutdown()
        shutil.rmtree(perfil, ignore_errors=True)
    print(f"\n{len(FALHAS)} falha(s). Capturas em {SAIDA.relative_to(RAIZ)}/")
    return 1 if FALHAS else 0


if __name__ == "__main__":
    sys.exit(main())
