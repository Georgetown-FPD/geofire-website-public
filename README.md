# Georgetown Fire website

The public website and online employment application front end for fire and emergency services in Georgetown, California, on the Georgetown Divide in El Dorado County. Maintained by the **Georgetown Volunteer Fire Department**, a 501(c)(3) volunteer fire association, for the community it serves.

- Live site: https://geofire.org
- Employment and volunteer applications: https://apply.geofire.org

## What's here

| Path | What it is |
|---|---|
| `src/templates/` | Page templates (Jinja2) for the site, the application and its help pages |
| `src/static/` | CSS, scripts and images |
| `data/pages.json` | Content of the site's public pages |
| `data/positions.json`, `data/careers-page.json` | Open positions and the Careers page content |
| `build.py` | Builds the static site into `dist/` |
| `staticwebapp.config.json` | Routing and headers for Azure Static Web Apps |
| `tools_scrape.py`, `tools_prep_positions.py` | Helpers used to prepare the content |

The application's server side (the API that stores applications) is not in this repository.

## Build

```
python -m venv .venv && . .venv/bin/activate
pip install beautifulsoup4 jinja2
python build.py        # output in dist/
```

Deployment is done by our IT team; this repository does not deploy anything on its own.

## Proposing changes

Spotted a typo, outdated information or an accessibility problem? Open an issue or a pull request, or email itsupport@geofire.org.

## License

Code (templates, scripts, styles) is under the MIT License; written content and images are under Creative Commons Attribution 4.0 (CC BY 4.0), except logos and patches, which remain the property of Georgetown Volunteer Fire Department. See `LICENSE`.
