#!/usr/bin/env python3
"""
VERIFICADOR DE LINKS — PROGRAMA DE FORMAÇÃO HI
Lê os links externos (http/https) de index.html e Assets/*.html e testa
cada um. Gera um relatório em Markdown.

Classificação:
  quebrado  → 404/410, vídeo do YouTube removido/privado, domínio inexistente
  verificar → bloqueio de robô (401/403/429), erro do servidor (5xx),
              tempo esgotado. Pode estar funcionando: confira no navegador.
  ok        → respondeu normalmente

Limitação: links do OneDrive que perderam o compartilhamento podem
responder 200 com uma página de erro e passar como "ok".

Uso: python3 verificar_links.py [pasta_do_site] [arquivo_relatorio]
Saída: código 0 sempre; escreve QUEBRADOS=n e VERIFICAR=n em
$GITHUB_OUTPUT quando existir.
"""
import concurrent.futures as cf
import glob
import html
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

TIMEOUT = 25
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")


class Coletor(HTMLParser):
    """Guarda cada <a href="http..."> com o título do passo (h3) mais próximo."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.h3 = ""
        self._em_h3 = False
        self._a = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h3":
            self._em_h3, self.h3 = True, ""
        if tag == "a" and re.match(r"https?://", (a.get("href") or "").strip()):
            self._a = {"url": a["href"].strip(), "texto": "", "passo": ""}

    def handle_endtag(self, tag):
        if tag == "h3":
            self._em_h3 = False
        if tag == "a" and self._a is not None:
            self._a["texto"] = " ".join(self._a["texto"].split())
            self._a["passo"] = " ".join(self.h3.split())
            self.links.append(self._a)
            self._a = None

    def handle_data(self, data):
        if self._em_h3:
            self.h3 += data
        if self._a is not None:
            self._a["texto"] += " " + data


def coletar(pasta):
    arquivos = [os.path.join(pasta, "index.html")] + sorted(glob.glob(os.path.join(pasta, "Assets", "*.html")))
    links = []
    for arq in arquivos:
        if not os.path.exists(arq):
            continue
        c = Coletor()
        with open(arq, encoding="utf-8") as f:
            c.feed(f.read())
        for l in c.links:
            l["arquivo"] = os.path.relpath(arq, pasta)
            links.append(l)
    return links


def pedir(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        r.read(2048)
        return r.status


def eh_video_youtube(url):
    u = urllib.parse.urlparse(url)
    host = u.netloc.lower()
    if host.endswith("youtu.be"):
        return True
    return host.endswith("youtube.com") and u.path == "/watch" and "v=" in u.query


def testar(url):
    """Devolve (situacao, detalhe)."""
    try:
        if eh_video_youtube(url):
            oembed = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe="")
            try:
                pedir(oembed)
                return "ok", "vídeo disponível"
            except urllib.error.HTTPError as e:
                if e.code == 401:
                    return "ok", "vídeo disponível (incorporação desativada)"
                if e.code in (400, 403, 404):
                    return "quebrado", "vídeo removido, privado ou inexistente"
                return "verificar", "YouTube respondeu %d" % e.code
        status = pedir(url)
        return "ok", "HTTP %d" % status
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return "quebrado", "HTTP %d (não encontrado)" % e.code
        if e.code in (401, 403, 429):
            return "verificar", "HTTP %d (o site pode bloquear robôs)" % e.code
        return "verificar", "HTTP %d" % e.code
    except urllib.error.URLError as e:
        motivo = str(getattr(e, "reason", e))
        if re.search(r"Name or service not known|nodename nor servname|getaddrinfo", motivo):
            return "quebrado", "domínio não encontrado"
        return "verificar", "sem resposta (%s)" % motivo[:80]
    except Exception as e:  # tempo esgotado e afins
        return "verificar", "sem resposta (%s)" % str(e)[:80]


def relatorio(resultados):
    quebrados = [r for r in resultados if r["situacao"] == "quebrado"]
    verificar = [r for r in resultados if r["situacao"] == "verificar"]
    ok = len(resultados) - len(quebrados) - len(verificar)
    linhas = [
        "## Verificação de links do site",
        "",
        "| Situação | Quantidade |",
        "|---|--:|",
        "| ❌ Quebrados | %d |" % len(quebrados),
        "| ⚠️ Verificar no navegador | %d |" % len(verificar),
        "| ✅ OK | %d |" % ok,
        "",
    ]

    def tabela(titulo, lista):
        if not lista:
            return
        linhas.extend([
            "### " + titulo, "",
            "| Arquivo | Passo | Botão | Link | Detalhe |",
            "|---|---|---|---|---|",
        ])
        for r in lista:
            celula = lambda s: html.escape(s or "—").replace("|", "\\|")
            linhas.append("| `%s` | %s | %s | %s | %s |" % (
                r["arquivo"], celula(r["passo"]), celula(r["texto"]), r["url"], celula(r["detalhe"])))
        linhas.append("")

    tabela("❌ Quebrados", quebrados)
    tabela("⚠️ Verificar no navegador", verificar)
    linhas.append("_Links do OneDrive que perderam o compartilhamento podem aparecer como OK._")
    return "\n".join(linhas), len(quebrados), len(verificar)


def main():
    pasta = sys.argv[1] if len(sys.argv) > 1 else "."
    saida = sys.argv[2] if len(sys.argv) > 2 else "relatorio-links.md"

    links = coletar(pasta)
    unicos = sorted({l["url"] for l in links})
    print("Testando %d links únicos (%d ocorrências)..." % (len(unicos), len(links)))

    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        res = dict(zip(unicos, ex.map(testar, unicos)))

    resultados = []
    for l in links:
        situacao, detalhe = res[l["url"]]
        resultados.append(dict(l, situacao=situacao, detalhe=detalhe))

    texto, nq, nv = relatorio(resultados)
    with open(saida, "w", encoding="utf-8") as f:
        f.write(texto + "\n")
    print(texto)

    gh = os.environ.get("GITHUB_OUTPUT")
    if gh:
        with open(gh, "a", encoding="utf-8") as f:
            f.write("QUEBRADOS=%d\nVERIFICAR=%d\n" % (nq, nv))
    resumo = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumo:
        with open(resumo, "a", encoding="utf-8") as f:
            f.write(texto + "\n")


if __name__ == "__main__":
    main()
