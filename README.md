# Project 13 — The 13 Wishes Ritual

> *"13 wishes. 12 entrusted to the universe. 1 entrusted to you."*

Project 13 is an intimate, editorial digital sanctuary for the traditional **13 Wishes New Year Ritual**. Built with **Python (Flask)**, **HTML5**, **CSS3**, and **Vanilla JavaScript**, with optional **Supabase PostgreSQL + Row Level Security** cloud syncing.

---

## Ritual Architecture & User Journey

1. **Landing Sanctuary (`/`)**: Introduces the folklore, the 12-night rhythm, and the three participation modes in a deep plum, warm ivory, and champagne gold editorial palette.
2. **Quiet Preparation (`/begin`)**: Welcomes users without requiring registration and offers optional reflective prompts.
3. **The 13-Slip Handwritten Journal (`/wishes`)**: Thirteen individual parchment slips with progress tracking, editing, full review modal, and wax-sealing validation.
4. **Choose Your Ritual (`/ritual`)**: Supports **Physical**, **Digital**, and **Hybrid** modes alongside configurable 12-night start dates (Winter Solstice, Rauhnächte, New Year's Eve, or custom).
5. **The Nightly Ritual (`/nightly`)**:
   - **Digital Mode**: Cryptographically blind random selection (`/api/draw` + WebCrypto fallback), interactive candle ignition, burning paper animation, rising golden embers, and duplicate-release protection.
   - **Physical Mode**: Fire-safety guidance and blind physical release confirmation.
   - **Hybrid Mode**: Per-night selection between digital flame and physical paper.
6. **Final Wish Reveal (`/reveal`)**: Unlocks after 12 releases with an interactive wax-seal breaking and parchment-unfolding reveal of the 13th wish.
7. **Personal Wish Vault (`/vault`)**: Year-round reflection journal, milestone tracker, goal progress slider, and optional fortnightly gentle whispers.
8. **9:16 Keepsake Studio (`/share`)**: Client-side HTML5 Canvas generator for Instagram Story cards that never expose private wishes unless explicitly requested.

---

## Local Installation & Running

### 1. Create a Virtual Environment & Install Dependencies
```bash
cd project-13
python3 -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment Variables (Optional)
```bash
cp .env.example .env
```
The application runs immediately in **Guest Sanctuary Mode** (`localStorage`) with zero external keys required. To enable optional Supabase cloud sync, set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env` and run `database/schema.sql` in your Supabase SQL Editor.

### 3. Start the Flask Application
```bash
python app.py
```
Open `http://localhost:5000` in your browser.
