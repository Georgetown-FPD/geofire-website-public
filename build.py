"""Builds the Georgetown Fire preview site into dist/ from data/pages.json (copied from geofire.org), data/positions.json and src/.
Usage: python build.py"""
import datetime, html, json, os, re, shutil
from bs4 import BeautifulSoup
from jinja2 import Environment, FileSystemLoader

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist")
PAGES = json.load(open(os.path.join(ROOT, "data/pages.json")))
POSITIONS = [p for p in json.load(open(os.path.join(ROOT, "data/positions.json"))) if p.get("open", True)]   # "open": false pulls a posting everywhere
BUILD = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M")
BUILD_SITE = os.environ.get("BUILD_SITE") == "1"  # app-only by default; BUILD_SITE=1 builds the full website (demo).
APPLY_BASE = os.environ.get("APPLY_BASE", "")  # where Apply buttons point (e.g. https://apply.geofire.org); empty = local /apply/
TURNSTILE_SITEKEY = "0x4AAAAAAGTsNtfkHFofK_Ar"  # public Cloudflare Turnstile site key
WEBSITE_CONFIG = """{
  "routes": [
    { "route": "/not-invited/*", "allowedRoles": ["anonymous", "authenticated"] },
    { "route": "/*", "allowedRoles": ["preview"] }
  ],
  "responseOverrides": {
    "401": { "redirect": "/.auth/login/aad?post_login_redirect_uri=.referrer", "statusCode": 302 },
    "403": { "rewrite": "/not-invited/index.html", "statusCode": 403 },
    "404": { "rewrite": "/404/index.html", "statusCode": 404 }
  },
  "globalHeaders": { "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY" }
}"""

NAV = [
    {"title": "Home", "href": "/"},
    {"title": "Careers", "href": "/careers/"},
    {"title": "About", "href": "/about-georgetown-fire/", "children": [
        ("About Georgetown Fire", "/about-georgetown-fire/"), ("Personnel", "/personnel/"), ("Station Information", "/station-information/"),
        ("Our Mission & Values", "/our-mission-values/"), ("Department History", "/department-history/"), ("Services & Service Area", "/services-service-area/"), ("Calendar of Events", "/calendar/")]},
    {"title": "Resources", "href": "/resources/", "children": [
        ("Burn Permit Information", "/burn-day-information-burn-permits/"), ("Residential Plans Approval", "/residential-plans-approval/"),
        ("Rural Water Supply Guidelines", "/rural-water-supply-guidelines/"), ("Business License Certification", "/business-license-certification-statement/"),
        ("Address & Street Signs", "/address-street-signs/"), ("Scanner Reference", "/scanner/"), ("Links", "/links/")]},
    {"title": "Safety", "href": "/safety-resources/", "children": [
        ("Defensible Space", "/defensible-space/"), ("Home Fire Safety Checklist", "/home-fire-safety-checklist/"), ("Fire Extinguishers", "/fire-extinguishers/")]},
    {"title": "Governance", "href": "/governance/", "children": [
        ("Board Meetings", "/board-meetings/"), ("Board Members", "/board-members/"), ("Transparency", "/district-transparency/"),
        ("Request for Public Information", "/request-for-public-information/"), ("Privacy Policy", "/privacy-policy/")]},
    {"title": "Latest News", "href": "/latest-news/"},
    {"title": "Contact Us", "href": "/contact-us/"},
]
for n in NAV:
    if "children" in n: n["children"] = [{"title": t, "href": h} for t, h in n["children"]]
SECTION_OF = {c["href"]: n for n in NAV if "children" in n for c in n["children"]}

def href(path): return "/" if path in ("", "/") else "/" + path.strip("/") + "/"
def date_long(d): return datetime.date.fromisoformat(d).strftime("%B %-d, %Y") if d else ""
def date_short(d): return datetime.date.fromisoformat(d).strftime("%b %-d") if d else ""

def fix_links(body):
    """Internal links point at the new pages; old Jotform links point at the new application."""
    s = BeautifulSoup(body, "html.parser")
    for a in s.find_all("a", href=True):
        h = a["href"]
        m = re.match(r"https?://(?:www\.)?geofire\.org(/[^?#]*)?$", h)
        if m: h = m.group(1) or "/"
        if "form.jotform.com/230200823838046" in h:
            pid = re.search(r"positionId=([A-Z0-9-]+)", h); a["href"] = APPLY_BASE + "/apply/" + (f"?positionId={pid.group(1)}" if pid else ""); continue
        if h.startswith("/") and not h.startswith("//") and not h.startswith("/files/"):
            p = h.split("#")[0].rstrip("/") or "/"
            if p == "/careers": a["href"] = "/careers/"
            elif p == "/volunteer-firefighter": a["href"] = "/careers/volunteer-firefighter/"
            elif p in PAGES or p == "/": a["href"] = href(p)
    for t in s.find_all(["p", "div", "span"]):
        if not t.get_text(strip=True) and not t.find(["img", "a", "iframe", "table"]): t.decompose()
    return str(s)

def clean_title(path, v):
    t = re.sub(r"\s*[-|–]\s*Georgetown Fire Protection District\s*$", "", v["title"] or "").strip()
    if v["kind"] == "meeting":  # every meeting post is titled "Board Meeting"; name it from its address instead
        words = re.sub(r"^/\d{4}-\d{2}-\d{2}-", "", path).split("-")
        t = " ".join(w if w in ("of", "and", "for", "to") else w.capitalize() for w in words)
        t = t.replace("Board Of Directors", "Board of Directors")
    return t or path.strip("/").replace("-", " ").title()

def drop_repeat_heading(body, title):
    s = BeautifulSoup(body, "html.parser"); h = s.find(["h2", "h3"])
    if h and h.get_text(" ", strip=True).lower() == title.lower(): h.decompose()
    return str(s)

def first_img(path):
    p = PAGES.get(path)
    if not p: return None
    m = re.search(r'<img[^>]+src="(/img/[^"]+)"', p["html"]); return m.group(1) if m else None

env = Environment(loader=FileSystemLoader(os.path.join(ROOT, "src/templates")), autoescape=True)
env.globals.update(nav=NAV, build=BUILD, year=datetime.date.today().year, apply_base=APPLY_BASE, turnstile_sitekey=TURNSTILE_SITEKEY, img_for=lambda p, fb: first_img(p) or fb)

def write(path, tpl, **ctx):
    out = os.path.join(DIST, path.strip("/"), "index.html") if path != "/" else os.path.join(DIST, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w").write(env.get_template(tpl).render(href=path, **ctx))


if os.path.exists(DIST): shutil.rmtree(DIST)
os.makedirs(DIST, exist_ok=True)
if BUILD_SITE:
    shutil.copytree(os.path.join(ROOT, "src/static"), DIST, dirs_exist_ok=True)
else:  # application only: just the assets the apply flow needs
    for sub in ("css", "js"):
        srcd = os.path.join(ROOT, "src/static", sub)
        if os.path.isdir(srcd): shutil.copytree(srcd, os.path.join(DIST, sub))
    os.makedirs(os.path.join(DIST, "img"), exist_ok=True)
    logo = os.path.join(ROOT, "src/static/img/logo.png")
    if os.path.exists(logo): shutil.copy(logo, os.path.join(DIST, "img", "logo.png"))
    ni = os.path.join(ROOT, "src/static/not-invited")
    if os.path.isdir(ni): shutil.copytree(ni, os.path.join(DIST, "not-invited"))
    # posting photos, for the careers embed that geofire.org's Careers and Volunteer pages load from here
    for p in json.load(open(os.path.join(ROOT, "data/positions.json"))):
        ph = os.path.join(ROOT, "src/static/img", p.get("photo") or "")
        if p.get("photo") and os.path.isfile(ph): shutil.copy(ph, os.path.join(DIST, "img", p["photo"]))
    cimg = os.path.join(ROOT, "src/static/img/careers")
    if os.path.isdir(cimg): shutil.copytree(cimg, os.path.join(DIST, "img", "careers"))
    et = os.path.join(ROOT, "src/static/embed-test")
    if os.path.isdir(et): shutil.copytree(et, os.path.join(DIST, "embed-test"))

for p in POSITIONS:
    p["closes_long"] = date_long(p["closes"]); p["closes_short"] = date_short(p["closes"])

if BUILD_SITE:
    for k, v in PAGES.items(): v["title"] = clean_title(k, v)
    meetings = sorted([dict(v, href=href(k), date_long=date_long(v["date"]), date_short=date_short(v["date"])) for k, v in PAGES.items() if v["kind"] == "meeting"],
                      key=lambda m: m["date"], reverse=True)
    today = datetime.date.today().isoformat()
    home_meetings = [m for m in reversed(meetings) if m["date"] >= today][:2] + [m for m in meetings if m["date"] < today][:3]
    write("/", "home.html", positions=POSITIONS, meetings=home_meetings)
    write("/careers/", "careers.html", title="Careers", positions=POSITIONS)
    vol = fix_links(PAGES.get("/volunteer-firefighter", {}).get("html", ""))
    vol = re.sub(r"<h2>Volunteer Firefighter</h2>|<p>Open Positions</p>", "", vol)
    for p in POSITIONS: write(f"/careers/{p['slug']}/", "position.html", title=p["title"], p=p, volunteer_html=vol)
    write("/search/", "search.html", title="Search")
    gov = next(n for n in NAV if n["title"] == "Governance")
    years = sorted({m["date"][:4] for m in meetings}, reverse=True)
    write("/board-meetings/", "listing.html", title="Board Meetings", section=gov, intro="Agendas, packets and minutes for meetings of the Board of Directors.",
          years=years, groups=[(y, [m for m in meetings if m["date"].startswith(y)]) for y in years])
    write("/meetings/", "listing.html", title="Meetings", section=gov, years=years, groups=[(y, [m for m in meetings if m["date"].startswith(y)]) for y in years])
    skip = {"/", "/careers", "/volunteer-firefighter", "/board-meetings", "/meetings"}
    index = []
    for path, v in PAGES.items():
        text = re.sub(r"\s+", " ", BeautifulSoup(v["html"], "html.parser").get_text(" ")).lower()[:4000]
        index.append({"h": href(path) if path not in ("/careers",) else "/careers/", "t": v["title"] or path, "x": text})
        if path in skip: continue
        write(href(path), "page.html", title=v["title"], body=drop_repeat_heading(fix_links(v["html"]), v["title"]), section=SECTION_OF.get(href(path)),
              date_long=date_long(v["date"]) if v["kind"] != "page" else "", source=v["source"])
    index += [{"h": f"/careers/{p['slug']}/", "t": p["title"] + " (job)", "x": p["summary"].lower()} for p in POSITIONS]
    json.dump(index, open(os.path.join(DIST, "search-index.json"), "w"))
    write("/404/", "page.html", title="Page not found", body="<p>Sorry, we couldn't find that page. Try the <a href='/search/'>search</a> or the menu above.</p>")

# the standalone application (always built)
write("/apply/", "apply.html", title="Apply", positions=POSITIONS, positions_json=json.dumps([dict({k: p[k] for k in ("id", "title", "type", "job_type")}, screening=p.get("screening", [])) for p in POSITIONS]))
# fallback copy of the postings for the API, used until the /manage/ portal's first save (api/ deploys from the repo)
if os.path.isdir(os.path.join(ROOT, "api/shared")):  # the application API is not part of the public repo
    open(os.path.join(ROOT, "api/shared/positions.json"), "w").write(json.dumps(json.load(open(os.path.join(ROOT, "data/positions.json"))), indent=1, ensure_ascii=False))
    shutil.copy(os.path.join(ROOT, "data/careers-page.json"), os.path.join(ROOT, "api/shared/careers-page.json"))   # served by /api/careers-page
    json.dump(sorted(f for f in os.listdir(os.path.join(ROOT, "src/static/img/careers")) if f.endswith(".jpg")), open(os.path.join(ROOT, "api/shared/careers-photos.json"), "w"))   # photos the editor can pick
write("/manage/careers-page/", "careers_editor.html", title="Careers page")
write("/rank/", "rank.html", title="Score candidates")
write("/manage/", "manage_home.html", title="Recruitment")
write("/manage/postings/", "manage.html", title="Job postings")
write("/manage/applications/", "applications.html", title="Applications")
write("/manage/templates/", "email.html", title="Email Templates")
write("/interview/", "interview.html", title="Your interview")
write("/score/", "score.html", title="Score sheet")
write("/manage/access/", "access.html", title="Access")
write("/apply/help/", "apply_help.html", title="How to Apply")
write("/manage/stats/", "itadmin.html", title="Application Stats", positions_json=json.dumps([{"id": p["id"], "title": p["title"]} for p in POSITIONS]))
if not BUILD_SITE:
    open(os.path.join(DIST, "index.html"), "w").write('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/apply/"><title>Georgetown Fire - Apply</title><p><a href="/apply/">Continue to the application</a></p>')
    if "/privacy-policy" in PAGES:
        _apppriv = ("<h3>Employment applications</h3>"
            "<p>When you apply for a position through this site, we collect the information you provide (such as your name, contact details, work history, certifications, references, and any documents you upload) to consider you for a position with the District. This information is stored in the District's Microsoft 365 and Azure environment and is accessible only to authorized recruitment and administrative staff.</p>"
            "<p>If you choose to upload a resume to help complete the form, the District uses an automated tool (Microsoft Azure OpenAI, running within the District's own Azure environment) to read the document and suggest entries for the application fields. This only assists you in filling out the form. The suggestions are not a hiring decision, and you can review and change any field before you submit. Your resume is not sent to any third party for this purpose, and it is not stored by the tool that reads it.</p>"
            "<p>By submitting an application you consent to the District verifying the information you provide, including as part of a background check. We retain application records as needed for recruitment and recordkeeping. Please use a personal email address rather than a work or shared account.</p>"
            "<p>To improve the application and troubleshoot problems, the District records basic, non-sensitive information about each application session, such as how you reached the application (the referring website or link), the time spent on each step and on each question, whether the resume helper was used and which fields it filled, your browser and device type, and any errors encountered. This is used only to improve the process, is visible only to authorized staff, and is kept for up to 12 months. It does not include the contents of your answers.</p>")
        write("/privacy/", "privacy.html", title="Privacy Policy", body=PAGES["/privacy-policy"]["html"] + _apppriv)
    os.makedirs(os.path.join(DIST, "404"), exist_ok=True)
    open(os.path.join(DIST, "404", "index.html"), "w").write('<!doctype html><meta charset="utf-8"><title>Page not found</title><body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>Page not found</h1><p><a href="/apply/">Go to the application</a></p></body>')
open(os.path.join(DIST, "robots.txt"), "w").write("User-agent: *\nDisallow: /\n")
open(os.path.join(DIST, "staticwebapp.config.json"), "w").write(WEBSITE_CONFIG) if BUILD_SITE else shutil.copy(os.path.join(ROOT, "staticwebapp.config.json"), DIST)
print("built", sum(len(f) for _, _, f in os.walk(DIST)), "files ->", DIST)
