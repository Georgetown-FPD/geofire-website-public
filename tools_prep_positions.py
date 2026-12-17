"""One-time: builds data/positions.json from the copied Careers page. Postings use the same IDs as the recruitment sync
(it-automation/recruitment-sync/positions.json); later the SharePoint Openings list replaces this file."""
import json, re
from bs4 import BeautifulSoup
h = json.load(open("data/pages.json"))["/careers"]["html"]
def cut(a, b):
    i = h.index(a); j = h.index(b, i + len(a)); return h[i:j]
ff_emt = cut("<h3>Firefighter/EMT</h3>", "<h3>Firefighter/Paramedic</h3>")
ff_pm = cut("<h3>Firefighter/Paramedic</h3>", "<h3>Benefits</h3>")
benefits = cut("<h3>Benefits</h3>", "<h2>SERVICE THAT MATTERS</h2>")
strip_h3 = lambda x: re.sub(r"^<h3>.*?</h3>", "", x)
def clean(x):  # drop empty tags left by the copy
    s = BeautifulSoup(x, "html.parser")
    for t in s.find_all(True):
        if not t.get_text(strip=True) and t.name not in ("img", "br"): t.decompose()
    return str(s)
P = [
 {"id": "PAID-FFPM-2027-01", "slug": "firefighter-paramedic", "title": "Firefighter/Paramedic", "type": "Paid", "typeA89": "Firefighter/Paramedic",
  "summary": "Full range of fire suppression, rescue and Advanced Life Support care under a California Paramedic license.",
  "salary": "$69,723.45 – $79,319.11 a year", "salary_note": "Includes 7.5% Paramedic incentive pay, plus wellness and no-tobacco incentives",
  "job_type": "Full-time, 48/96 schedule", "location": "Georgetown, California", "closes": "2027-01-08", "photo": "8b31a0788de4.jpg",
  "description": clean(strip_h3(ff_pm)), "benefits": clean(strip_h3(benefits))},
 {"id": "PAID-FFEMT-2027-01", "slug": "firefighter-emt", "title": "Firefighter/EMT", "type": "Paid", "typeA89": "Firefighter/EMT",
  "summary": "Entry-level sworn firefighter: fire suppression, rescue and Basic Life Support care as a California EMT.",
  "salary": "$65,012.41 – $73,959.71 a year", "salary_note": "Includes wellness and no-tobacco incentives",
  "job_type": "Full-time, 48/96 schedule", "location": "Georgetown, California", "closes": "2027-01-08", "photo": "55e3e907f8a1.jpg",
  "description": clean(strip_h3(ff_emt)), "benefits": clean(strip_h3(benefits))},
 {"id": "PAID-SRP-2027-01", "slug": "single-role-paramedic", "title": "Single Role Paramedic", "type": "Paid", "typeA89": "Single Role Paramedic",
  "summary": "Advanced Life Support patient care on the District's ambulance.", "salary": "To be announced", "salary_note": "",
  "job_type": "To be announced", "location": "Georgetown, California", "closes": None, "photo": "b840f42fdf4f.jpg",
  "description": "<p>Full posting details are coming soon. You can apply now and we'll contact you when the posting opens.</p>", "benefits": ""},
 {"id": "VOL-FF-2027", "slug": "volunteer-firefighter", "title": "Volunteer Firefighter", "type": "Volunteer", "typeA89": "Volunteer Firefighter",
  "summary": "2027 Divide Volunteer Academy with Garden Valley Fire: January to April 2027.", "salary": "Volunteer", "salary_note": "",
  "job_type": "One weeknight and one Saturday each week during the academy", "location": "Garden Valley Station 51 and Georgetown Station 62", "closes": None,
  "photo": "696baf0885d9.jpg", "description": "", "benefits": ""},
]
json.dump(P, open("data/positions.json", "w"), indent=1)
print([(p["id"], len(p["description"])) for p in P])
