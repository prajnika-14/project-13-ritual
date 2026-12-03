import os
import shutil
from app import app

DIST_DIR = "dist"

# Routes to render into static HTML pages
# Automatically grab all static GET routes from app.py
ROUTES = {}
for rule in app.url_map.iter_rules():
    if "GET" in rule.methods and not rule.arguments and not rule.rule.startswith("/static"):
        out_file = "index.html" if rule.rule == "/" else f"{rule.rule.strip('/')}/index.html"
        ROUTES[rule.rule] = out_file

def build():
    if os.path.exists(DIST_DIR):
        shutil.rmtree(DIST_DIR)
    os.makedirs(DIST_DIR, exist_ok=True)

    # Copy all static assets (CSS, JS, images)
    shutil.copytree("static", os.path.join(DIST_DIR, "static"))

    # Render each Flask route into static HTML
    with app.test_client() as client:
        for route, out_rel_path in ROUTES.items():
            resp = client.get(route)
            if resp.status_code != 200:
                print(f"Warning: {route} returned {resp.status_code}")
                continue
            html = resp.get_data(as_text=True)
            out_path = os.path.join(DIST_DIR, out_rel_path)
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            with open(out_path, "w", encoding="utf-8") as f:
                f.write(html)
            print(f"Built {out_path}")

    # Copy 404 page if route exists
    with app.test_client() as client:
        resp404 = client.get("/non-existent-page-404")
        with open(os.path.join(DIST_DIR, "404.html"), "w", encoding="utf-8") as f:
            f.write(resp404.get_data(as_text=True))

    print("\nDone! Static site ready in ./dist")

if __name__ == "__main__":
    build()