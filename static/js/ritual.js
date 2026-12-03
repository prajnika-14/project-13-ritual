/**
 * Project 13 — Ritual Configuration, Nightly Ceremony, Blind Random Release & Final Reveal
 */
(function (window) {
    "use strict";

    const Storage = window.Project13Storage;
    const Animations = window.Project13Animations;
    const UI = window.Project13UI;

    let countdownInterval = null;
    let isBurningInProgress = false;
    let hybridTonightMethod = "digital";

    function pad2(n) {
        return String(n).padStart(2, "0");
    }

    function formatDateNice(dateObj) {
        return dateObj.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }

    function computeScheduleDates(startDateStr, eveningHour) {
        const [y, m, d] = (startDateStr || new Date().toISOString().split("T")[0]).split("-").map(Number);
        const nights = [];
        for (let i = 0; i < 12; i++) {
            const dt = new Date(y, m - 1, d + i, Number(eveningHour || 20), 0, 0);
            nights.push(dt);
        }
        const revealDate = new Date(y, m - 1, d + 12, 9, 0, 0);
        return { nights, revealDate };
    }

    /* ----------------------------------------------------------------------
       PAGE 4: CHOOSE YOUR RITUAL (/ritual)
       ---------------------------------------------------------------------- */
    function initRitualConfigPage() {
        const form = document.getElementById("ritualConfigForm");
        if (!form) return;

        const state = Storage.loadState();
        const params = new URLSearchParams(window.location.search);
        const directPhysical = params.get("directPhysical") === "1";

        const startDateInput = document.getElementById("ritualStartDate");
        const hourSelect = document.getElementById("ritualEveningHour");
        const flexToggle = document.getElementById("flexibleTimingToggle");
        const previewBox = document.getElementById("schedulePreview");

        const initialMode = directPhysical ? "physical" : (state.mode || "digital");
        const modeRadio = form.querySelector(`input[name="ritualMode"][value="${initialMode}"]`);
        if (modeRadio) modeRadio.checked = true;

        if (startDateInput) startDateInput.value = state.startDate || new Date().toISOString().split("T")[0];
        if (hourSelect) hourSelect.value = String(state.eveningHour ?? 20);
        if (flexToggle) flexToggle.checked = state.flexibleTiming !== false;

        function renderSchedulePreview() {
            if (!previewBox || !startDateInput) return;
            const { nights, revealDate } = computeScheduleDates(startDateInput.value, hourSelect.value);
            previewBox.innerHTML = `
                <strong>Your 12-Night Rhythm:</strong>
                Night 01 begins <strong>${formatDateNice(nights[0])}</strong> &middot;
                Night 12 concludes <strong>${formatDateNice(nights[11])}</strong> &middot;
                Final Wish Reveal on <strong>${formatDateNice(revealDate)}</strong>.
            `;
        }

        document.querySelectorAll(".preset-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
                const now = new Date();
                const year = now.getFullYear();
                const preset = chip.dataset.preset;
                let target;
                if (preset === "today") {
                    target = now;
                } else if (preset === "solstice") {
                    target = new Date(year, 11, 21);
                } else if (preset === "rauhnaechte") {
                    target = new Date(year, 11, 25);
                } else if (preset === "newyear") {
                    target = new Date(year, 11, 31);
                }
                if (target && startDateInput) {
                    const yyyy = target.getFullYear();
                    const mm = pad2(target.getMonth() + 1);
                    const dd = pad2(target.getDate());
                    startDateInput.value = `${yyyy}-${mm}-${dd}`;
                    renderSchedulePreview();
                }
            });
        });

        if (startDateInput) startDateInput.addEventListener("change", renderSchedulePreview);
        if (hourSelect) hourSelect.addEventListener("change", renderSchedulePreview);
        renderSchedulePreview();

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            const chosenMode = form.querySelector('input[name="ritualMode"]:checked')?.value || "digital";
            const current = Storage.loadState();

            if ((chosenMode === "digital" || chosenMode === "hybrid") && current.status === "writing") {
                const filled = current.wishes.filter((w) => w.text && w.text.trim()).length;
                if (filled < 13) {
                    UI.showToast("Please complete and seal all 13 wishes first for Digital or Hybrid mode.");
                    window.setTimeout(() => { window.location.href = "/wishes"; }, 700);
                    return;
                }
            }

            Storage.updateState((s) => {
                s.mode = chosenMode;
                s.status = s.releases.length >= 12 ? "revealed" : "active";
                if (!s.sealedAt) s.sealedAt = new Date().toISOString();
                s.startDate = startDateInput.value;
                s.eveningHour = Number(hourSelect.value);
                s.flexibleTiming = flexToggle.checked;
                return s;
            });

            window.location.href = "/nightly";
        });
    }

    /* ----------------------------------------------------------------------
       PAGE 5: THE NIGHTLY RITUAL (/nightly)
       ---------------------------------------------------------------------- */
    async function selectRandomUnburnedWishIndex(state) {
        const remaining = Storage.getRemainingWishIndices(state);
        if (remaining.length <= 1) {
            throw new Error("Only one wish remains; no further burning is permitted.");
        }

        // Attempt server-side CSPRNG endpoint first; fallback to window.crypto
        try {
            const resp = await fetch("/api/draw", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ remaining_indices: remaining })
            });
            if (resp.ok) {
                const data = await resp.json();
                if (typeof data.selected_index === "number" && remaining.includes(data.selected_index)) {
                    return data.selected_index;
                }
            }
        } catch (_err) {
            // Fallback to local CSPRNG
        }

        const randBuffer = new Uint32Array(1);
        window.crypto.getRandomValues(randBuffer);
        return remaining[randBuffer[0] % remaining.length];
    }

    function hasAlreadyReleasedToday(state) {
        if (!state.releases.length) return false;
        const last = state.releases[state.releases.length - 1];
        const lastDate = new Date(last.releasedAt).toDateString();
        const todayDate = new Date().toDateString();
        return lastDate === todayDate;
    }

    function startCountdownTo(targetDate) {
        const displayEl = document.getElementById("countdownTimerDisplay");
        const dateNoteEl = document.getElementById("nextNightDateLabel");
        if (dateNoteEl && targetDate) {
            dateNoteEl.textContent = `Scheduled for ${formatDateNice(targetDate)}`;
        }
        if (countdownInterval) window.clearInterval(countdownInterval);

        function tick() {
            if (!displayEl || !targetDate) return;
            const diff = targetDate.getTime() - Date.now();
            if (diff <= 0) {
                displayEl.textContent = "Ready now";
                return;
            }
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const mins = Math.floor((diff / (1000 * 60)) % 60);
            const secs = Math.floor((diff / 1000) % 60);
            displayEl.textContent = `${pad2(hours)}h ${pad2(mins)}m ${pad2(secs)}s`;
        }

        tick();
        countdownInterval = window.setInterval(tick, 1000);
    }

    function initNightlyPage() {
        const mainArea = document.getElementById("nightlyCeremonyMain");
        const unsealedGuard = document.getElementById("unsealedGuardCard");
        if (!mainArea) return;

        function renderNightlyUI(forceAllowNextNight) {
            const state = Storage.loadState();

            // Guard if digital/hybrid and unsealed
            if (state.mode !== "physical" && state.status === "writing" && !state.sealedAt) {
                if (unsealedGuard) unsealedGuard.hidden = false;
                mainArea.hidden = true;
                return;
            }

            if (unsealedGuard) unsealedGuard.hidden = true;
            mainArea.hidden = false;

            const releasedCount = state.releases.length;
            const currentNightNumber = Math.min(12, releasedCount + 1);

            const nightHeading = document.getElementById("nightCounterHeading");
            const modeBadge = document.getElementById("activeModeBadge");
            const trackerEl = document.getElementById("twelveNightsTracker");
            const historyList = document.getElementById("releaseHistoryList");

            if (nightHeading) {
                nightHeading.textContent = releasedCount >= 12
                    ? "12 of 12 Nights Complete"
                    : `Night ${pad2(currentNightNumber)} of 12`;
            }
            if (modeBadge) {
                const labels = {
                    digital: "Digital Ritual",
                    physical: "Physical Ritual",
                    hybrid: "Hybrid Ritual"
                };
                modeBadge.textContent = labels[state.mode] || "Digital Ritual";
            }

            // Render 12 night pips
            if (trackerEl) {
                trackerEl.innerHTML = "";
                for (let n = 1; n <= 12; n++) {
                    const pip = document.createElement("span");
                    pip.className = "night-pip"
                        + (n <= releasedCount ? " released" : "")
                        + (n === currentNightNumber && releasedCount < 12 ? " current" : "");
                    pip.textContent = pad2(n);
                    pip.title = n <= releasedCount ? `Night ${n}: Released` : `Night ${n}`;
                    trackerEl.appendChild(pip);
                }
            }

            // Render release ledger
            if (historyList) {
                if (!state.releases.length) {
                    historyList.innerHTML = `<li class="empty-history">No wishes released yet. Night 01 awaits.</li>`;
                } else {
                    historyList.innerHTML = state.releases.map((rel) => {
                        const dt = new Date(rel.releasedAt).toLocaleString(undefined, {
                            month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
                        });
                        return `<li>
                            <span>Night ${pad2(rel.night)} &middot; One wish released (${rel.method})</span>
                            <span>${dt}</span>
                        </li>`;
                    }).join("");
                }
            }

            const digitalStage = document.getElementById("digitalCeremonyStage");
            const physicalStage = document.getElementById("physicalCeremonyStage");
            const completedStage = document.getElementById("nightCompletedStage");
            const readyRevealStage = document.getElementById("readyForRevealStage");
            const hybridSelector = document.getElementById("hybridNightSelector");

            digitalStage.hidden = true;
            physicalStage.hidden = true;
            completedStage.hidden = true;
            readyRevealStage.hidden = true;
            hybridSelector.hidden = true;

            // Case 1: All 12 released -> unlock Final Reveal
            if (releasedCount >= 12) {
                readyRevealStage.hidden = false;
                return;
            }

            // Case 2: Already released tonight (prevent duplicate nightly releases)
            if (hasAlreadyReleasedToday(state) && !forceAllowNextNight) {
                completedStage.hidden = false;
                const { nights } = computeScheduleDates(state.startDate, state.eveningHour);
                const nextScheduled = nights[releasedCount] || new Date(Date.now() + 86400000);
                startCountdownTo(nextScheduled);

                const earlyBtn = document.getElementById("advanceNextNightEarlyBtn");
                if (earlyBtn) {
                    earlyBtn.hidden = !state.flexibleTiming;
                }
                return;
            }

            // Case 3: Active release ceremony for tonight
            const activeMethod = state.mode === "hybrid" ? hybridTonightMethod : state.mode;
            if (state.mode === "hybrid") {
                hybridSelector.hidden = false;
            }

            if (activeMethod === "physical") {
                physicalStage.hidden = false;
            } else {
                digitalStage.hidden = false;
                const artifact = document.getElementById("foldedWishArtifact");
                if (artifact) {
                    artifact.classList.remove("is-igniting", "is-burning", "is-embers");
                }
            }
        }

        // Hybrid toggle buttons
        const hybridDigBtn = document.getElementById("hybridDigitalBtn");
        const hybridPhyBtn = document.getElementById("hybridPhysicalBtn");
        if (hybridDigBtn && hybridPhyBtn) {
            hybridDigBtn.addEventListener("click", () => {
                hybridTonightMethod = "digital";
                hybridDigBtn.classList.add("active");
                hybridPhyBtn.classList.remove("active");
                renderNightlyUI(true);
            });
            hybridPhyBtn.addEventListener("click", () => {
                hybridTonightMethod = "physical";
                hybridPhyBtn.classList.add("active");
                hybridDigBtn.classList.remove("active");
                renderNightlyUI(true);
            });
        }

        // Digital Release Action
        async function handleDigitalRelease() {
            if (isBurningInProgress) return;
            const state = Storage.loadState();
            if (state.releases.length >= 12) return;

            isBurningInProgress = true;
            const releaseBtn = document.getElementById("releaseDigitalWishBtn");
            if (releaseBtn) releaseBtn.disabled = true;

            try {
                const chosenIndex = await selectRandomUnburnedWishIndex(state);
                const artifactEl = document.getElementById("foldedWishArtifact");
                const embersEl = document.getElementById("embersContainer");

                await Animations.runDigitalBurningSequence(artifactEl, embersEl);

                const updated = Storage.updateState((s) => {
                    if (s.releases.length >= 12) return s;
                    s.releases.push({
                        night: s.releases.length + 1,
                        wishIndex: chosenIndex,
                        releasedAt: new Date().toISOString(),
                        method: "digital"
                    });
                    if (s.releases.length === 12) {
                        const rem = Storage.getRemainingWishIndices(s);
                        s.finalWishIndex = rem.length === 1 ? rem[0] : null;
                        s.status = "revealed";
                    }
                    return s;
                });

                UI.showToast("One wish released. Let it go.");
                renderNightlyUI(false);
                if (updated.releases.length === 12) {
                    renderNightlyUI(false);
                }
            } catch (err) {
                UI.showToast(err.message || "Unable to complete tonight's release.");
            } finally {
                isBurningInProgress = false;
                if (releaseBtn) releaseBtn.disabled = false;
            }
        }

        const digitalBtn = document.getElementById("releaseDigitalWishBtn");
        const flameTrigger = document.getElementById("igniteCandleBtn");
        if (digitalBtn) digitalBtn.addEventListener("click", handleDigitalRelease);
        if (flameTrigger) flameTrigger.addEventListener("click", handleDigitalRelease);

        // Physical Release Confirmation
        const physicalBtn = document.getElementById("confirmPhysicalReleaseBtn");
        if (physicalBtn) {
            physicalBtn.addEventListener("click", async function () {
                const state = Storage.loadState();
                if (state.releases.length >= 12) return;

                let chosenIndex = null;
                if (state.mode === "hybrid") {
                    chosenIndex = await selectRandomUnburnedWishIndex(state);
                }

                Storage.updateState((s) => {
                    if (s.releases.length >= 12) return s;
                    s.releases.push({
                        night: s.releases.length + 1,
                        wishIndex: chosenIndex,
                        releasedAt: new Date().toISOString(),
                        method: "physical"
                    });
                    if (s.releases.length === 12) {
                        if (s.mode === "hybrid") {
                            const rem = Storage.getRemainingWishIndices(s);
                            s.finalWishIndex = rem.length === 1 ? rem[0] : null;
                        }
                        s.status = "revealed";
                    }
                    return s;
                });

                UI.showToast("One wish released. Let it go.");
                renderNightlyUI(false);
            });
        }

        // Flexible next-night advance
        const earlyBtn = document.getElementById("advanceNextNightEarlyBtn");
        if (earlyBtn) {
            earlyBtn.addEventListener("click", () => renderNightlyUI(true));
        }

        renderNightlyUI(false);
    }

    /* ----------------------------------------------------------------------
       PAGE 6: FINAL WISH REVEAL (/reveal)
       ---------------------------------------------------------------------- */
    function initRevealPage() {
        const unlockedStage = document.getElementById("revealUnlockedStage");
        const lockedCard = document.getElementById("revealLockedCard");
        if (!unlockedStage || !lockedCard) return;

        const state = Storage.loadState();
        const releasedCount = state.releases.length;

        if (releasedCount < 12) {
            lockedCard.hidden = false;
            unlockedStage.hidden = true;
            const countSpan = document.getElementById("revealReleasedCount");
            if (countSpan) countSpan.textContent = String(releasedCount);
            return;
        }

        lockedCard.hidden = true;
        unlockedStage.hidden = false;

        // Ensure finalWishIndex is resolved if digital/hybrid
        if (state.mode !== "physical" && typeof state.finalWishIndex !== "number") {
            const rem = Storage.getRemainingWishIndices(state);
            if (rem.length === 1) {
                Storage.updateState((s) => {
                    s.finalWishIndex = rem[0];
                    return s;
                });
            }
        }

        const refreshed = Storage.loadState();
        const envelope = document.getElementById("finalEnvelope");
        const breakSealBtn = document.getElementById("breakWaxSealBtn");
        const commitmentBox = document.getElementById("postRevealCommitment");
        const digitalBox = document.getElementById("digitalFinalWishDisplay");
        const physicalBox = document.getElementById("physicalFinalWishInputBox");
        const wishTextEl = document.getElementById("finalWishTextContent");

        function showOpenedLetter() {
            envelope.classList.add("opened");
            commitmentBox.hidden = false;

            const latest = Storage.loadState();
            const text = Storage.getFinalWishText(latest);

            if (latest.mode === "physical" && !text) {
                digitalBox.hidden = true;
                physicalBox.hidden = false;
            } else {
                digitalBox.hidden = false;
                physicalBox.hidden = true;
                if (wishTextEl) wishTextEl.textContent = text;
            }
        }

        if (refreshed.revealedAt) {
            showOpenedLetter();
        }

        if (breakSealBtn) {
            breakSealBtn.addEventListener("click", function () {
                Storage.updateState((s) => {
                    s.status = "revealed";
                    if (!s.revealedAt) s.revealedAt = new Date().toISOString();
                    return s;
                });
                showOpenedLetter();
            });
        }

        const savePhysicalBtn = document.getElementById("savePhysicalFinalWishBtn");
        if (savePhysicalBtn) {
            savePhysicalBtn.addEventListener("click", function () {
                const val = document.getElementById("physicalFinalWishTextarea").value.trim();
                if (!val) {
                    UI.showToast("Please write the wish from your remaining paper slip.");
                    return;
                }
                Storage.updateState((s) => {
                    s.physicalFinalWishText = val;
                    return s;
                });
                showOpenedLetter();
                UI.showToast("Your guiding wish has been saved to your Vault.");
            });
        }

        const initialGoalForm = document.getElementById("initialGoalForm");
        if (initialGoalForm) {
            initialGoalForm.addEventListener("submit", function (e) {
                e.preventDefault();
                const milestone = document.getElementById("firstMilestoneInput").value.trim();
                const reflection = document.getElementById("firstReflectionInput").value.trim();

                Storage.updateState((s) => {
                    if (milestone) {
                        s.vault.milestones.push({
                            id: Date.now(),
                            text: milestone,
                            done: false
                        });
                    }
                    if (reflection) {
                        const monthName = new Date().toLocaleString("en-US", { month: "long" });
                        s.vault.reflections.unshift({
                            id: Date.now() + 1,
                            month: monthName,
                            date: new Date().toLocaleDateString(),
                            text: reflection
                        });
                    }
                    return s;
                });

                UI.showToast("Saved to your Personal Wish Vault.");
                window.setTimeout(() => {
                    window.location.href = "/vault";
                }, 650);
            });
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        initRitualConfigPage();
        initNightlyPage();
        initRevealPage();
    });
})(window);
