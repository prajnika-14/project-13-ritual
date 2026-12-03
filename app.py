import os
import secrets
from datetime import datetime, timezone
from flask import Flask, render_template, jsonify, request
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", secrets.token_hex(32))

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")


def get_public_config():
    return {
        "supabase_enabled": bool(SUPABASE_URL and SUPABASE_ANON_KEY),
        "supabase_url": SUPABASE_URL,
        "supabase_anon_key": SUPABASE_ANON_KEY,
        "server_time_utc": datetime.now(timezone.utc).isoformat(),
    }


@app.context_processor
def inject_globals():
    return {
        "app_config": get_public_config(),
        "current_year": datetime.now().year,
    }


# --- Core Ritual Routes ---

@app.route("/")
def index():
    return render_template("index.html", page="landing")


@app.route("/begin")
def begin():
    return render_template("begin.html", page="begin")


@app.route("/wishes")
def wishes():
    return render_template("wishes.html", page="wishes")


@app.route("/ritual")
def ritual():
    return render_template("ritual.html", page="ritual")


@app.route("/nightly")
def nightly():
    return render_template("nightly.html", page="nightly")


@app.route("/reveal")
def reveal():
    return render_template("reveal.html", page="reveal")


@app.route("/vault")
def vault():
    return render_template("vault.html", page="vault")


@app.route("/share")
def share():
    return render_template("share.html", page="share")


# --- Support & Legal Pages ---

@app.route("/about")
def about():
    return render_template("info.html", page="about", section="about")


@app.route("/privacy")
def privacy():
    return render_template("info.html", page="privacy", section="privacy")


@app.route("/terms")
def terms():
    return render_template("info.html", page="terms", section="terms")


@app.route("/contact")
def contact():
    return render_template("info.html", page="contact", section="contact")


# --- Lightweight API Endpoints ---

@app.route("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "Project 13 — The 13 Wishes Ritual",
        "supabase_configured": bool(SUPABASE_URL and SUPABASE_ANON_KEY),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


@app.route("/api/draw", methods=["POST"])
def cryptographically_random_draw():
    """
    Provides a cryptographically secure random selection from remaining unburned indices
    without ever receiving or inspecting the plaintext text of any wish.
    """
    data = request.get_json(silent=True) or {}
    remaining_indices = data.get("remaining_indices", [])
    if not isinstance(remaining_indices, list) or len(remaining_indices) <= 1:
        return jsonify({
            "error": "At least two unburned wishes are required to release one."
        }), 400

    chosen_index = secrets.choice(remaining_indices)
    return jsonify({
        "selected_index": chosen_index,
        "released_at": datetime.now(timezone.utc).isoformat()
    })


@app.errorhandler(404)
def not_found(_error):
    return render_template("info.html", page="404", section="404"), 404


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_ENV") == "development"
    app.run(host="0.0.0.0", port=port, debug=debug)
