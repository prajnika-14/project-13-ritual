/**
 * Project 13 — Privacy-First Persistent Storage Layer
 * Manages guest localStorage state, JSON export/import, client-side WebCrypto encryption,
 * and optional Supabase cloud synchronization.
 */
(function (window) {
    "use strict";

    const STORAGE_KEY = "project13_ritual_state_v1";
    const TOTAL_WISHES = 13;
    const TOTAL_NIGHTS = 12;

    function getDefaultState() {
        const todayIso = new Date().toISOString().split("T")[0];
        return {
            version: 1,
            status: "writing", // 'writing' | 'sealed' | 'active' | 'revealed'
            mode: "digital",   // 'physical' | 'digital' | 'hybrid'
            wishes: Array.from({ length: TOTAL_WISHES }, (_, i) => ({
                index: i,
                text: "",
                updatedAt: null
            })),
            sealedAt: null,
            startDate: todayIso,
            eveningHour: 20,
            flexibleTiming: true,
            // Array of { night: 1..12, wishIndex: number|null, releasedAt: ISOString, method: 'digital'|'physical' }
            releases: [],
            finalWishIndex: null,
            physicalFinalWishText: "",
            revealedAt: null,
            vault: {
                progress: 0,
                milestones: [],
                reflections: []
            },
            notifications: {
                enabled: false,
                channel: "browser",
                frequencyDays: 14,
                quietStart: "21:00",
                quietEnd: "09:00",
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
            },
            cloud: {
                userEmail: null,
                lastSyncedAt: null
            }
        };
    }

    function loadState() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return getDefaultState();
            }
            const parsed = JSON.parse(raw);
            const base = getDefaultState();
            return {
                ...base,
                ...parsed,
                wishes: Array.isArray(parsed.wishes) && parsed.wishes.length === TOTAL_WISHES
                    ? parsed.wishes
                    : base.wishes,
                releases: Array.isArray(parsed.releases) ? parsed.releases : [],
                vault: {
                    ...base.vault,
                    ...(parsed.vault || {})
                },
                notifications: {
                    ...base.notifications,
                    ...(parsed.notifications || {})
                },
                cloud: {
                    ...base.cloud,
                    ...(parsed.cloud || {})
                }
            };
        } catch (err) {
            console.error("Failed to read ritual storage:", err);
            return getDefaultState();
        }
    }

    function saveState(state) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            window.dispatchEvent(new CustomEvent("project13:stateUpdated", { detail: state }));
            return true;
        } catch (err) {
            console.error("Failed to save ritual state:", err);
            return false;
        }
    }

    function updateState(mutatorFn) {
        const current = loadState();
        const updated = mutatorFn(current) || current;
        saveState(updated);
        return updated;
    }

    function resetAllData() {
        window.localStorage.removeItem(STORAGE_KEY);
        const fresh = getDefaultState();
        window.dispatchEvent(new CustomEvent("project13:stateUpdated", { detail: fresh }));
        return fresh;
    }

    function exportBackupJson() {
        const state = loadState();
        const payload = {
            exportedFrom: "Project 13 — The 13 Wishes Ritual",
            exportedAt: new Date().toISOString(),
            ritualState: state
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `project13-ritual-backup-${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function importBackupFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = function (evt) {
                try {
                    const parsed = JSON.parse(evt.target.result);
                    const candidate = parsed.ritualState || parsed;
                    if (!candidate || !Array.isArray(candidate.wishes) || candidate.wishes.length !== TOTAL_WISHES) {
                        reject(new Error("Invalid Project 13 backup format."));
                        return;
                    }
                    saveState(candidate);
                    resolve(loadState());
                } catch (err) {
                    reject(new Error("Could not parse backup JSON file."));
                }
            };
            reader.onerror = () => reject(new Error("Failed to read file."));
            reader.readAsText(file);
        });
    }

    function getRemainingWishIndices(state) {
        const burnedSet = new Set(
            state.releases
                .map((r) => r.wishIndex)
                .filter((idx) => typeof idx === "number")
        );
        const remaining = [];
        for (let i = 0; i < TOTAL_WISHES; i++) {
            if (!burnedSet.has(i)) {
                remaining.push(i);
            }
        }
        return remaining;
    }

    function getFinalWishText(state) {
        if (state.mode === "physical" && state.physicalFinalWishText) {
            return state.physicalFinalWishText;
        }
        if (typeof state.finalWishIndex === "number" && state.wishes[state.finalWishIndex]) {
            return state.wishes[state.finalWishIndex].text || state.physicalFinalWishText;
        }
        return state.physicalFinalWishText || "";
    }

    // Client-side AES-GCM encryption helper for optional Supabase cloud sync
    async function encryptPayloadForCloud(plaintextObj, passphrase) {
        if (!window.crypto || !window.crypto.subtle) {
            return { unencryptedFallback: false, note: "WebCrypto unavailable" };
        }
        const enc = new TextEncoder();
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const keyMaterial = await window.crypto.subtle.importKey(
            "raw",
            enc.encode(passphrase),
            "PBKDF2",
            false,
            ["deriveKey"]
        );
        const key = await window.crypto.subtle.deriveKey(
            { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
            keyMaterial,
            { name: "AES-GCM", length: 256 },
            false,
            ["encrypt"]
        );
        const ciphertext = await window.crypto.subtle.encrypt(
            { name: "AES-GCM", iv },
            key,
            enc.encode(JSON.stringify(plaintextObj))
        );
        return {
            alg: "AES-GCM-256",
            salt: btoa(String.fromCharCode(...salt)),
            iv: btoa(String.fromCharCode(...iv)),
            ciphertext: btoa(String.fromCharCode(...new Uint8Array(ciphertext)))
        };
    }

    window.Project13Storage = {
        TOTAL_WISHES,
        TOTAL_NIGHTS,
        loadState,
        saveState,
        updateState,
        resetAllData,
        exportBackupJson,
        importBackupFile,
        getRemainingWishIndices,
        getFinalWishText,
        encryptPayloadForCloud
    };
})(window);
