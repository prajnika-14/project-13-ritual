/**
 * Project 13 — Global Navigation, Toast Feedback, & Sanctuary Modal Controls
 */
(function (window) {
    "use strict";

    const Storage = window.Project13Storage;

    function showToast(message, durationMs) {
        const toast = document.getElementById("ritualToast");
        if (!toast) return;
        toast.textContent = message;
        toast.hidden = false;
        window.clearTimeout(toast._hideTimer);
        toast._hideTimer = window.setTimeout(() => {
            toast.hidden = true;
        }, durationMs || 3800);
    }

    function describeStage(state) {
        const released = state.releases.length;
        if (state.status === "revealed" || released >= 12) {
            return "All 12 released — Final wish unlocked";
        }
        if (state.status === "sealed" || state.status === "active") {
            return `Sealed (${released} of 12 nights released)`;
        }
        const filled = state.wishes.filter((w) => w.text && w.text.trim().length > 0).length;
        return `Writing journal (${filled} of 13 wishes)`;
    }

    function refreshGlobalIndicators() {
        const state = Storage.loadState();
        const modeDisplay = document.getElementById("modalModeDisplay");
        const stageDisplay = document.getElementById("modalStageDisplay");
        const navLabel = document.getElementById("accountNavLabel");

        if (modeDisplay) {
            modeDisplay.textContent = state.cloud && state.cloud.userEmail
                ? `Synced (${state.cloud.userEmail})`
                : `Guest (${state.mode.charAt(0).toUpperCase() + state.mode.slice(1)} Mode)`;
        }
        if (stageDisplay) {
            stageDisplay.textContent = describeStage(state);
        }
        if (navLabel && state.cloud && state.cloud.userEmail) {
            navLabel.textContent = "Synced Sanctuary";
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        // Mobile navigation toggle
        const navToggle = document.getElementById("navToggle");
        const primaryNav = document.getElementById("primaryNav");
        if (navToggle && primaryNav) {
            navToggle.addEventListener("click", function () {
                const isOpen = primaryNav.classList.toggle("open");
                navToggle.setAttribute("aria-expanded", String(isOpen));
            });
        }

        // Sanctuary Account & Data Modal
        const accountModal = document.getElementById("accountModal");
        const openModalBtn = document.getElementById("openAccountModalBtn");
        const closeModalBtn = document.getElementById("closeAccountModalBtn");

        function openAccountModal() {
            if (!accountModal) return;
            refreshGlobalIndicators();
            accountModal.hidden = false;
        }

        function closeAccountModal() {
            if (!accountModal) return;
            accountModal.hidden = true;
        }

        if (openModalBtn) openModalBtn.addEventListener("click", openAccountModal);
        if (closeModalBtn) closeModalBtn.addEventListener("click", closeAccountModal);
        if (accountModal) {
            accountModal.addEventListener("click", function (e) {
                if (e.target === accountModal) closeAccountModal();
            });
        }

        // Export JSON backup buttons
        [document.getElementById("footerExportBtn"), document.getElementById("modalExportBtn")].forEach((btn) => {
            if (btn) {
                btn.addEventListener("click", function () {
                    Storage.exportBackupJson();
                    showToast("Your ritual ledger backup has been downloaded.");
                });
            }
        });

        // Import JSON backup
        const importInput = document.getElementById("modalImportInput");
        if (importInput) {
            importInput.addEventListener("change", async function (e) {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                try {
                    await Storage.importBackupFile(file);
                    refreshGlobalIndicators();
                    showToast("Ritual backup restored successfully.");
                    window.setTimeout(() => window.location.reload(), 700);
                } catch (err) {
                    showToast(err.message || "Could not restore backup file.");
                }
            });
        }

        // Delete / Reset all local data
        [document.getElementById("footerDeleteBtn"), document.getElementById("modalResetBtn")].forEach((btn) => {
            if (btn) {
                btn.addEventListener("click", function () {
                    const confirmed = window.confirm(
                        "Are you sure you want to permanently erase all 13 wishes, nightly releases, and reflections from this browser?"
                    );
                    if (!confirmed) return;
                    Storage.resetAllData();
                    refreshGlobalIndicators();
                    showToast("All local ritual data has been erased.");
                    window.setTimeout(() => {
                        window.location.href = "/";
                    }, 700);
                });
            }
        });

        // Optional Cloud Auth Form (when Supabase credentials are configured)
        const cloudAuthForm = document.getElementById("cloudAuthForm");
        if (cloudAuthForm) {
            cloudAuthForm.addEventListener("submit", async function (e) {
                e.preventDefault();
                const email = document.getElementById("authEmail").value.trim();
                const pass = document.getElementById("authPassword").value;
                if (!email || !pass) return;
                const state = Storage.loadState();
                await Storage.encryptPayloadForCloud(state.wishes, pass);
                Storage.updateState((s) => {
                    s.cloud.userEmail = email;
                    s.cloud.lastSyncedAt = new Date().toISOString();
                    return s;
                });
                refreshGlobalIndicators();
                showToast("Encrypted ritual ledger linked to " + email + ".");
            });
        }

        refreshGlobalIndicators();
        window.addEventListener("project13:stateUpdated", refreshGlobalIndicators);
    });

    window.Project13UI = {
        showToast,
        refreshGlobalIndicators
    };
})(window);
