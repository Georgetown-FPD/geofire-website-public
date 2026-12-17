"""Copies geofire.org content (the district's own public pages) into content/pages.json for the prototype. Read-only, polite (0.3 s between requests)."""
import json, os, re, time, hashlib, urllib.parse, requests
from bs4 import BeautifulSoup
BASE = "https://www.geofire.org"
H = {"User-Agent": "GEO-IT site prototype (itsupport@geofire.org)"}
os.makedirs("content/img", exist_ok=True)
urls = re.findall(r"<loc>([^<]+)</loc>", open("sitemap.xml").read())
home = BeautifulSoup(open("raw/home.html", encoding="utf-8"), "html.parser")
nav = []
for a in home.select("a[href^='/']"):
    h = a["href"].split("#")[0].split("?")[0]
    if h and not h.startswith("/files/") and BASE + h not in urls: urls.append(BASE + h)
urls = list(dict.fromkeys([BASE + "/"] + urls))
pages, imgs = {}, {}

def img(src):
    src = urllib.parse.urljoin(BASE, src)
    if src in imgs: return imgs[src]
    ext = os.path.splitext(urllib.parse.urlparse(src).path)[1][:5] or ".jpg"
    name = hashlib.sha1(src.encode()).hexdigest()[:12] + ext
    try:
        r = requests.get(src, headers=H, timeout=30)
        if r.ok and len(r.content) < 6_000_000: open("content/img/" + name, "wb").write(r.content); imgs[src] = "/img/" + name; return imgs[src]
    except Exception: pass
    imgs[src] = src; return src

for i, u in enumerate(urls):
    try: r = requests.get(u, headers=H, timeout=30)
    except Exception as e: print("ERR", u, e); continue
    if not r.ok: print(r.status_code, u); continue
    s = BeautifulSoup(r.text, "html.parser"); m = s.select_one("main")
    if not m: continue
    for t in m(["script", "style", "noscript", "iframe", "form", "button"]): t.decompose()
    for t in m.select("[aria-hidden=true], .breadcrumb, nav"): t.decompose()
    for a in m.find_all("a", href=True):
        h = a["href"]
        if h.startswith("/files/") or h.startswith("/docs/"): a["href"] = BASE + h
    for im in m.find_all("img"):
        src = im.get("src") or im.get("data-src")
        if src: im["src"] = img(src)
        for k in list(im.attrs):
            if k not in ("src", "alt"): del im[k]
    for t in m.find_all(True):
        for k in list(t.attrs):
            if k not in ("href", "src", "alt", "colspan", "rowspan"): del t[k]
    title = (s.title.string or "").split("|")[0].strip() if s.title else ""
    h1 = m.find("h1"); title = h1.get_text(" ", strip=True) if h1 else title
    if h1: h1.decompose()
    path = urllib.parse.urlparse(u).path or "/"
    date = re.match(r"/(\d{4}-\d{2}-\d{2})-", path)
    kind = "meeting" if date and ("meeting" in path or "board" in path) else ("news" if date else "page")
    html = re.sub(r"\n\s*\n+", "\n", str(m)); html = re.sub(r"^<main>|</main>$", "", html.strip())
    pages[path] = {"title": title, "kind": kind, "date": date.group(1) if date else None, "html": html, "source": u}
    if i % 25 == 0: print(i, len(urls), path)
    time.sleep(0.3)
json.dump(pages, open("content/pages.json", "w"), indent=1)
print("pages", len(pages), "images", sum(1 for v in imgs.values() if v.startswith("/img/")))
