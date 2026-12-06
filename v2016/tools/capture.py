#!/usr/bin/env python3
"""One-shot read-only public web snapshot. No PHP source, database, POST or login access."""
import hashlib, json, re, time, sys, urllib.request, urllib.parse, urllib.robotparser
from collections import deque
from pathlib import Path
from html.parser import HTMLParser
from datetime import datetime, timezone

ORIGIN = "https://www.eckhard-besuden.de"
HOSTS = {"eckhard-besuden.de","www.eckhard-besuden.de"}
ROOT = Path(__file__).resolve().parents[1] / "snapshot"
RAW = ROOT / "original"
VIEW = ROOT / "site"
MAX_PAGES, MAX_FILES, MAX_TOTAL, MAX_SINGLE = 100, 1800, 150*1024*1024, 8*1024*1024
UA = "Besuden-Project-Archive/1.0 (read-only client-site preservation)"
SEEDS = ["/", "/index.php", "/deutsch/kunst.php", "/deutsch/biografie.php", "/deutsch/werke.php", "/deutsch/kontakt.php", "/deutsch/datenschutz.php", "/english/index.php", "/english/art.php"]
DENY = re.compile(r"(?:^|/)(?:admin|login|logout|wp-admin|cgi-bin|private|backup|config|send|submit|register|edit|delete|upload|gastbuch|guestbook|counter|statistik)(?:[./_-]|$)", re.I)
BLOCK_EXT = {".sql",".zip",".tar",".gz",".bak",".ini",".env",".log",".exe",".sh",".py",".asp"}
IMG_EXT = {".jpg",".jpeg",".png",".gif",".webp",".svg",".ico",".bmp",".avif"}
ASSET_EXT = IMG_EXT | {".css",".js",".mjs",".woff",".woff2",".ttf",".otf",".pdf"}
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if normalize(newurl,req.full_url) is None: raise ValueError("Redirect outside allowed public site")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
opener=urllib.request.build_opener(SafeRedirect())
def normalize(value,base):
    if not value or value.startswith(("#","data:","javascript:","mailto:","tel:")): return None
    u=urllib.parse.urlsplit(urllib.parse.urljoin(base,value.strip()))
    if u.scheme not in ("http","https") or u.hostname not in HOSTS or u.username or u.password: return None
    if u.port not in (None,80,443): return None
    p=urllib.parse.unquote(u.path or "/")
    if "\\" in p or "\x00" in p or any(x in ("..",".") for x in p.split("/")): return None
    if DENY.search(p) or Path(p).suffix.lower() in BLOCK_EXT: return None
    # Only links discovered on publicly served pages; deny action-like query parameters.
    for k,v in urllib.parse.parse_qsl(u.query,keep_blank_values=True):
        if re.search(r"pass|token|auth|session|csrf|action|delete|send|submit|edit|login",k,re.I) or re.search(r"[\r\n]",v): return None
    return urllib.parse.urlunsplit(("https","www.eckhard-besuden.de",urllib.parse.quote(p,safe="/%:@!$&'()*+,;=-._~"),u.query,""))
def local_name(url,html=False):
    u=urllib.parse.urlsplit(url); p=urllib.parse.unquote(u.path).lstrip("/")
    if not p or p.endswith("/"): p+="index.php"
    path=Path(p)
    if u.query:
        path=path.with_name(path.stem+"--"+hashlib.sha256(u.query.encode()).hexdigest()[:12]+path.suffix)
    if html: path=path.with_suffix(".html") if path.suffix else Path(str(path)+".html")
    return path.as_posix()
def read(url):
    req=urllib.request.Request(url,headers={"User-Agent":UA,"Accept":"*/*"})
    with opener.open(req,timeout=12) as resp:
        body=resp.read(MAX_SINGLE+1)
        if len(body)>MAX_SINGLE: raise ValueError("individual byte limit")
        return body,resp.headers.get_content_type(),resp.headers.get_content_charset(),resp.geturl(),resp.status
def text_decode(body,charset):
    for enc in (charset,"utf-8","windows-1252"):
        if not enc: continue
        try: return body.decode(enc)
        except (UnicodeError,LookupError): pass
    return body.decode("windows-1252",errors="replace")
class Links(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.links=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ("href","src","background","poster") and v:
                if tag not in ("form","base"):
                    self.links.append((v,tag in ("a","area","iframe","frame") and k in ("href","src")))
            elif k=="srcset" and v:
                for s in v.split(","):
                    if s.strip(): self.links.append((s.strip().split()[0],False))
    handle_startendtag=handle_starttag
CSS_URL=re.compile(r"url\(\s*['\"]?([^)'\"\s]+)['\"]?\s*\)",re.I)
ATTR_URL=re.compile(r"""(\b(?:src|href|background|poster)\s*=\s*)(["'])(.*?)\2""",re.I|re.S)
def save(path,body):
    path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(body)
def main():
    ROOT.mkdir(parents=True,exist_ok=True); RAW.mkdir(exist_ok=True); VIEW.mkdir(exist_ok=True)
    q=deque((normalize(p,ORIGIN),True) for p in SEEDS); queued={u for u,_ in q}; entries={}; errors=[]; total=0; pages=0
    robots=urllib.robotparser.RobotFileParser(); robots.set_url(ORIGIN+"/robots.txt")
    robots_state="not available"
    try:
        b,_,charset,_,_=read(ORIGIN+"/robots.txt"); robots.parse(text_decode(b,charset).splitlines()); robots_state="read"
    except Exception: robots.parse([])
    while q and len(entries)+len(errors)<MAX_FILES and total<MAX_TOTAL:
        url,page_hint=q.popleft()
        if not url: continue
        if page_hint and pages>=MAX_PAGES: errors.append({"url":url,"reason":"page limit"});continue
        if not robots.can_fetch(UA,url): errors.append({"url":url,"reason":"robots exclusion"});continue
        try:
            body,mime,charset,final,status=read(url)
            if total+len(body)>MAX_TOTAL: errors.append({"url":url,"reason":"total byte limit"});break
            html=mime in ("text/html","application/xhtml+xml")
            if not html and mime not in ("text/css","text/javascript","application/javascript","application/pdf","application/octet-stream","application/x-javascript") and not mime.startswith(("image/","font/")):
                raise ValueError("unexpected content type "+mime)
            if html and pages>=MAX_PAGES: raise ValueError("page limit")
            rel=local_name(url); view=local_name(url,html=html); save(RAW/rel,body)
            entries[url]={"original":rel,"view":view,"url":url,"final":final,"status":status,"type":mime,"charset":charset,"bytes":len(body),"sha256":hashlib.sha256(body).hexdigest()}
            total+=len(body)
            if html:
                pages+=1; parser=Links(); parser.feed(text_decode(body,charset)); links=parser.links
            elif mime=="text/css": links=[(v,False) for v in CSS_URL.findall(text_decode(body,charset))]
            else: links=[]
            for value,is_page in links:
                child=normalize(value,final)
                if not child or child in queued: continue
                ext=Path(urllib.parse.urlsplit(child).path).suffix.lower()
                if ext in ASSET_EXT: is_page=False
                elif not is_page: continue
                elif ext not in ("",".php",".html",".htm"): continue
                queued.add(child);q.append((child,is_page))
            print("Captured",status,rel,len(body),flush=True)
        except Exception as e:
            errors.append({"url":url,"reason":str(e)[:300]})
        time.sleep(.12)
    import posixpath
    for url,e in entries.items():
        body=(RAW/e["original"]).read_bytes(); out=VIEW/e["view"]; mime=e["type"]
        def target(v):
            if not v or v.startswith(("#","data:","mailto:","tel:","javascript:")): return v
            child=normalize(v,e["final"]); frag=urllib.parse.urlsplit(v).fragment
            if child in entries:
                dst=posixpath.relpath(entries[child]["view"],posixpath.dirname(e["view"]) or ".")
                return urllib.parse.quote(dst,safe="/-._~")+("#"+frag if frag else "")
            return urllib.parse.urljoin(e["final"],v)
        if mime in ("text/html","application/xhtml+xml"):
            html=text_decode(body,e["charset"])
            html=ATTR_URL.sub(lambda m:m[1]+m[2]+target(m[3])+m[2],html)
            # Archive viewer must not submit contact or guestbook requests to the old server.
            html=re.sub(r"<form\b[^>]*>",'<form action="#" method="get" onsubmit="return false">',html,flags=re.I)
            html=re.sub(r"<base\b[^>]*>","",html,flags=re.I)
            html=re.sub(r"<meta\b[^>]*(?:charset|http-equiv\s*=\s*['\"]?content-type)[^>]*>","",html,flags=re.I)
            html=re.sub(r"<head(\s[^>]*)?>",lambda m:m[0]+'<meta charset="utf-8"><meta name="robots" content="noindex,nofollow">',html,count=1,flags=re.I)
            save(out,html.encode("utf-8"))
        elif mime=="text/css":
            css=text_decode(body,e["charset"]);css=CSS_URL.sub(lambda m:"url("+json.dumps(target(m[1]))+")",css);save(out,css.encode())
        else: save(out,body)
    manifest={"captured_at":datetime.now(timezone.utc).isoformat(),"origin":ORIGIN,"label":"V2016 (project label, not verified launch date)","robots":robots_state,"pages":pages,"files":len(entries),"original_bytes":total,"pending_urls":len(q),"failed_or_excluded":errors,"entries":list(entries.values()),"scope":"Public response snapshot; no PHP backend, credentials, database or guestbook collection. Viewer links rewritten; some JS-driven routes may require live original."}
    save(ROOT/"manifest.json",json.dumps(manifest,indent=2,ensure_ascii=False).encode())
    print("ARCHIVE_RESULT",json.dumps({k:manifest[k] for k in ("pages","files","original_bytes","pending_urls")}),"failures",len(errors))
    if pages<1 or not (VIEW/"index.html").exists(): raise SystemExit("Home page missing; refuse to present an empty archive")
if __name__=="__main__": main()
