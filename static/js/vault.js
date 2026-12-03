/**
 * Project 13 — Personal Wish Vault & Fortnightly Gentle Reflections
 */
(function (window) {
    "use strict";

    const Storage = window.Project13Storage;
    const UI = window.Project13UI;

    function renderVault() {
        const state = Storage.loadState();

        const wishEl = document.getElementById("vaultFinalWishText");
        const dateBadge = document.getElementById("vaultCompletionDate");
        const progressSlider = document.getElementById("goalProgressRange");
        const progressPercent = document.getElementById("goalProgressPercent");
        const milestonesList = document.getElementById("vaultMilestonesList");
        const reflectionsFeed = document.getElementById("vaultReflectionsFeed");

        const finalWish = Storage.getFinalWishText(state);
        if (wishEl) {
            if (state.releases.length >= 12 && finalWish) {
                wishEl.textContent = `“${finalWish}”`;
            } else if (state.releases.length >= 12) {
                wishEl.textContent = "Your 12 nights are complete. Visit the Final Wish Reveal to unfold your surviving slip.";
            } else {
                wishEl.textContent = `Complete your 12 nights of release (${state.releases.length} of 12 released) to unlock your guiding wish here.`;
            }
        }

        if (dateBadge) {
            dateBadge.textContent = state.revealedAt
                ? `Completed ${new Date(state.revealedAt).toLocaleDateString()}`
                : `${state.releases.length} of 12 nights released`;
        }

        const pct = Number(state.vault.progress || 0);
        if (progressSlider) progressSlider.value = String(pct);
        if (progressPercent) progressPercent.textContent = `${pct}%`;

        // Render milestones
        if (milestonesList) {
            if (!state.vault.milestones.length) {
                milestonesList.innerHTML = `<li class="empty-list-note">No milestones yet. Add one small step above.</li>`;
            } else {
                milestonesList.innerHTML = "";
                state.vault.milestones.forEach((m) => {
                    const li = document.createElement("li");
                    li.className = "milestone-row" + (m.done ? " done" : "");

                    const label = document.createElement("label");
                    const cb = document.createElement("input");
                    cb.type = "checkbox";
                    cb.checked = Boolean(m.done);
                    cb.addEventListener("change", () => {
                        Storage.updateState((s) => {
                            const target = s.vault.milestones.find((item) => item.id === m.id);
                            if (target) target.done = cb.checked;
                            return s;
                        });
                        renderVault();
                    });

                    const span = document.createElement("span");
                    span.textContent = m.text;
                    label.appendChild(cb);
                    label.appendChild(span);

                    const delBtn = document.createElement("button");
                    delBtn.type = "button";
                    delBtn.className = "text-link-btn";
                    delBtn.textContent = "Remove";
                    delBtn.addEventListener("click", () => {
                        Storage.updateState((s) => {
                            s.vault.milestones = s.vault.milestones.filter((item) => item.id !== m.id);
                            return s;
                        });
                        renderVault();
                    });

                    li.appendChild(label);
                    li.appendChild(delBtn);
                    milestonesList.appendChild(li);
                });
            }
        }

        // Render reflections
        if (reflectionsFeed) {
            if (!state.vault.reflections.length) {
                reflectionsFeed.innerHTML = `<p class="empty-list-note">Your journal entries will gather here across the seasons.</p>`;
            } else {
                reflectionsFeed.innerHTML = state.vault.reflections.map((entry) => `
                    <article class="reflection-entry-card">
                        <div class="reflection-entry-header">
                            <span>${entry.month}</span>
                            <span>${entry.date}</span>
                        </div>
                        <p>${entry.text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
                    </article>
                `).join("");
            }
        }

        // Sync Fortnightly Preferences UI
        const enableToggle = document.getElementById("enableFortnightlyToggle");
        const detailsPanel = document.getElementById("fortnightlyDetailsPanel");
        if (enableToggle && detailsPanel) {
            enableToggle.checked = Boolean(state.notifications.enabled);
            detailsPanel.hidden = !enableToggle.checked;
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        const progressSlider = document.getElementById("goalProgressRange");
        if (progressSlider) {
            progressSlider.addEventListener("input", function () {
                const val = Number(progressSlider.value);
                Storage.updateState((s) => {
                    s.vault.progress = val;
                    return s;
                });
                const pctEl = document.getElementById("goalProgressPercent");
                if (pctEl) pctEl.textContent = `${val}%`;
            });
        }

        const milestoneForm = document.getElementById("addMilestoneForm");
        if (milestoneForm) {
            milestoneForm.addEventListener("submit", function (e) {
                e.preventDefault();
                const input = document.getElementById("newMilestoneInput");
                const text = input.value.trim();
                if (!text) return;
                Storage.updateState((s) => {
                    s.vault.milestones.push({ id: Date.now(), text, done: false });
                    return s;
                });
                input.value = "";
                renderVault();
                UI.showToast("Milestone added to your ledger.");
            });
        }

        const reflectionForm = document.getElementById("addReflectionForm");
        if (reflectionForm) {
            reflectionForm.addEventListener("submit", function (e) {
                e.preventDefault();
                const month = document.getElementById("reflectionMonthSelect").value;
                const textarea = document.getElementById("reflectionEntryText");
                const text = textarea.value.trim();
                if (!text) return;

                Storage.updateState((s) => {
                    s.vault.reflections.unshift({
                        id: Date.now(),
                        month,
                        date: new Date().toLocaleDateString(),
                        text
                    });
                    return s;
                });
                textarea.value = "";
                renderVault();
                UI.showToast("Reflection recorded.");
            });
        }

        // Fortnightly Gentle Messages
        const enableToggle = document.getElementById("enableFortnightlyToggle");
        const detailsPanel = document.getElementById("fortnightlyDetailsPanel");
        const saveNotifBtn = document.getElementById("saveNotificationPrefsBtn");

        if (enableToggle && detailsPanel) {
            enableToggle.addEventListener("change", function () {
                detailsPanel.hidden = !enableToggle.checked;
                if (!enableToggle.checked) {
                    Storage.updateState((s) => {
                        s.notifications.enabled = false;
                        return s;
                    });
                    UI.showToast("Fortnightly whispers paused.");
                }
            });
        }

        if (saveNotifBtn) {
            saveNotifBtn.addEventListener("click", async function () {
                const channel = document.getElementById("notifChannelSelect").value;
                const frequencyDays = Number(document.getElementById("notifFrequencySelect").value);
                const quietStart = document.getElementById("quietHoursStart").value;
                const quietEnd = document.getElementById("quietHoursEnd").value;
                const statusEl = document.getElementById("notifPermissionStatus");

                if (channel === "browser" && "Notification" in window) {
                    const perm = await Notification.requestPermission();
                    if (statusEl) {
                        statusEl.textContent = perm === "granted"
                            ? "Browser notifications permitted."
                            : "Browser permission was not granted; preferences saved without push alerts.";
                    }
                }

                Storage.updateState((s) => {
                    s.notifications.enabled = true;
                    s.notifications.channel = channel;
                    s.notifications.frequencyDays = frequencyDays;
                    s.notifications.quietStart = quietStart;
                    s.notifications.quietEnd = quietEnd;
                    return s;
                });

                UI.showToast("Gentle fortnightly check-in preferences saved.");
            });
        }

        renderVault();
    });
})(window);
