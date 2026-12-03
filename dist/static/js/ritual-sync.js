// static/js/ritual-sync.js

const RITUAL_STORAGE_KEY = "project13_ritual_state_v1"; // Match your existing localStorage key if different

function encodeStateToHash(stateObj) {
  const json = JSON.stringify(stateObj);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeStateFromHash(encoded) {
  try {
    let base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) base64 += "=";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return null;
  }
}

// 1. On page load, if URL contains #sanctuary=..., restore it into localStorage
(function restoreSanctuaryFromUrl() {
  const hash = window.location.hash || "";
  const match = hash.match(/sanctuary=([A-Za-z0-9\-_]+)/);
  if (match && match[1]) {
    const restored = decodeStateFromHash(match[1]);
    if (restored && typeof restored === "object") {
      localStorage.setItem(RITUAL_STORAGE_KEY, JSON.stringify(restored));
      // Clean URL hash slightly or keep it bookmarkable
      history.replaceState(null, "", window.location.pathname + "#sanctuary=" + match[1]);
    }
  }
})();

// 2. Build the guest's personal bookmarkable Sanctuary Link
function getMySanctuaryLink() {
  const raw = localStorage.getItem(RITUAL_STORAGE_KEY);
  const baseUrl = window.location.origin + window.location.pathname;
  if (!raw) return baseUrl;
  try {
    const parsed = JSON.parse(raw);
    return `${baseUrl}#sanctuary=${encodeStateToHash(parsed)}`;
  } catch {
    return baseUrl;
  }
}

// 3. One-tap Copy Sanctuary Link handler
async function copyMySanctuaryLink(buttonEl) {
  const link = getMySanctuaryLink();
  try {
    await navigator.clipboard.writeText(link);
    if (buttonEl) {
      const original = buttonEl.textContent;
      buttonEl.textContent = "✓ Sanctuary Link Copied!";
      setTimeout(() => (buttonEl.textContent = original), 2500);
    }
  } catch {
    window.prompt("Copy and bookmark your personal Sanctuary Link:", link);
  }
}

// 4. Generate and download 13-day .ics calendar reminders (Dec 21 – Jan 2, 8:30 PM local time)
function downloadRitualCalendar() {
  const now = new Date();
  // If we're already in January (e.g., Jan 1-2), anchor Dec 21 to the previous year
  const startYear = now.getMonth() === 0 && now.getDate() <= 5 ? now.getFullYear() - 1 : now.getFullYear();
  const sanctuaryUrl = getMySanctuaryLink();

  const pad = (n) => String(n).padStart(2, "0");
  const formatICSDate = (dateObj) =>
    `${dateObj.getFullYear()}${pad(dateObj.getMonth() + 1)}${pad(dateObj.getDate())}T${pad(dateObj.getHours())}${pad(dateObj.getMinutes())}00`;

  const events = [];
  for (let day = 1; day <= 13; day++) {
    const eventStart = new Date(startYear, 11, 21 + (day - 1), 20, 30, 0); // Dec 21 + (day-1) at 8:30 PM
    const eventEnd = new Date(startYear, 11, 21 + (day - 1), 20, 45, 0);
    const label = day === 13 ? "Day 13 — Final Wish & Intention" : `Day ${day} of 13 — Burn Tonight's Wish`;

    events.push(
      [
        "BEGIN:VEVENT",
        `UID:project13-day${day}-${startYear}@ritual`,
        `DTSTAMP:${formatICSDate(new Date())}`,
        `DTSTART:${formatICSDate(eventStart)}`,
        `DTEND:${formatICSDate(eventEnd)}`,
        `SUMMARY:🕯️ Project 13: ${label}`,
        `DESCRIPTION:Take 2 quiet minutes for tonight's ritual.\\n\\nOpen your saved sanctuary: ${sanctuaryUrl}`,
        `URL:${sanctuaryUrl}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:Time for Day ${day} of your 13-day wish ritual.`,
        "END:VALARM",
        "END:VEVENT"
      ].join("\r\n")
    );
  }

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Project 13 Ritual//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "project-13-ritual-reminders.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}