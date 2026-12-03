/**
 * Project 13 — The 13 Wishes Handwritten Journal Controller
 */
(function (window) {
    "use strict";

    const Storage = window.Project13Storage;
    const UI = window.Project13UI;

    const ROMAN_NUMERALS = [
        "I", "II", "III", "IV", "V", "VI", "VII",
        "VIII", "IX", "X", "XI", "XII", "XIII"
    ];

    const GENTLE_PROMPTS = [
        "What do I want to experience?",
        "What do I want to learn?",
        "What do I want to change?",
        "What do I want to let into my life?",
        "What would make me genuinely happy?"
    ];

    let activeIndex = 0;
    let promptIndex = 0;

    function countCompleted(state) {
        return state.wishes.filter((w) => w.text && w.text.trim().length > 0).length;
    }

    function renderFolioIndex(state) {
        const listEl = document.getElementById("folioSlipsList");
        if (!listEl) return;
        listEl.innerHTML = "";

        state.wishes.forEach((wish, idx) => {
            const isComplete = Boolean(wish.text && wish.text.trim().length > 0);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "folio-slip-tab"
                + (idx === activeIndex ? " active" : "")
                + (isComplete ? " completed" : "");
            btn.setAttribute("role", "tab");
            btn.setAttribute("aria-selected", String(idx === activeIndex));

            const titleSpan = document.createElement("span");
            titleSpan.textContent = `Wish ${ROMAN_NUMERALS[idx]}`;

            const statusSpan = document.createElement("span");
            statusSpan.className = "slip-check";
            statusSpan.textContent = isComplete ? "✓" : "·";

            btn.appendChild(titleSpan);
            btn.appendChild(statusSpan);
            btn.addEventListener("click", () => selectWishSlip(idx, true));
            listEl.appendChild(btn);
        });
    }

    function updateProgressAndThreshold(state) {
        const completed = countCompleted(state);
        const countEl = document.getElementById("wishesCompletedCount");
        const barEl = document.getElementById("wishesProgressBar");
        const fillEl = document.getElementById("wishesProgressFill");
        const thresholdCard = document.getElementById("sealingThresholdCard");
        const sealReviewBtn = document.getElementById("sealFromReviewBtn");

        if (countEl) countEl.textContent = String(completed);
        if (barEl) barEl.setAttribute("aria-valuenow", String(completed));
        if (fillEl) fillEl.style.width = `${Math.round((completed / 13) * 100)}%`;

        const allDone = completed === 13;
        if (thresholdCard) thresholdCard.hidden = !allDone;
        if (sealReviewBtn) sealReviewBtn.disabled = !allDone;
    }

    function selectWishSlip(index, animateTurn) {
        activeIndex = Math.max(0, Math.min(12, index));
        const state = Storage.loadState();
        const wish = state.wishes[activeIndex];

        const sheetEl = document.getElementById("activeWishSheet");
        const romanEl = document.getElementById("sheetRomanNumeral");
        const statusEl = document.getElementById("sheetStatusTag");
        const srNumEl = document.getElementById("srWishNumber");
        const textarea = document.getElementById("wishTextarea");
        const charCountEl = document.getElementById("wishCharCount");
        const prevBtn = document.getElementById("prevWishBtn");
        const nextBtn = document.getElementById("nextWishBtn");

        if (animateTurn && sheetEl) {
            sheetEl.classList.remove("sheet-turning");
            void sheetEl.offsetWidth;
            sheetEl.classList.add("sheet-turning");
        }

        if (romanEl) romanEl.textContent = `Wish ${ROMAN_NUMERALS[activeIndex]} of XIII`;
        if (srNumEl) srNumEl.textContent = String(activeIndex + 1);
        if (textarea) {
            textarea.value = wish.text || "";
            if (charCountEl) charCountEl.textContent = String(textarea.value.length);
        }
        if (statusEl) {
            statusEl.textContent = wish.text && wish.text.trim() ? "Inscribed" : "Unwritten";
        }
        if (prevBtn) prevBtn.disabled = activeIndex === 0;
        if (nextBtn) {
            nextBtn.textContent = activeIndex === 12 ? "Finish & Review Slips" : "Fold & Next Slip →";
        }

        renderFolioIndex(state);
        updateProgressAndThreshold(state);
    }

    function saveCurrentTextarea() {
        const textarea = document.getElementById("wishTextarea");
        if (!textarea) return;
        const val = textarea.value;
        const updated = Storage.updateState((state) => {
            state.wishes[activeIndex] = {
                index: activeIndex,
                text: val,
                updatedAt: new Date().toISOString()
            };
            return state;
        });

        const statusEl = document.getElementById("sheetStatusTag");
        if (statusEl) {
            statusEl.textContent = val.trim() ? "Inscribed" : "Unwritten";
        }
        renderFolioIndex(updated);
        updateProgressAndThreshold(updated);
    }

    function openReviewModal() {
        const state = Storage.loadState();
        const modal = document.getElementById("reviewWishesModal");
        const grid = document.getElementById("reviewSlipsGrid");
        if (!modal || !grid) return;

        grid.innerHTML = "";
        state.wishes.forEach((w, idx) => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "review-slip-item";
            const heading = document.createElement("strong");
            heading.textContent = `Wish ${ROMAN_NUMERALS[idx]}`;
            const body = document.createElement("span");
            body.textContent = w.text && w.text.trim() ? w.text.trim() : "(Not yet written — click to write)";
            card.appendChild(heading);
            card.appendChild(body);
            card.addEventListener("click", () => {
                modal.hidden = true;
                selectWishSlip(idx, true);
                const ta = document.getElementById("wishTextarea");
                if (ta) ta.focus();
            });
            grid.appendChild(card);
        });

        updateProgressAndThreshold(state);
        modal.hidden = false;
    }

    function sealAllWishes() {
        const state = Storage.loadState();
        const completed = countCompleted(state);
        if (completed < 13) {
            const firstMissing = state.wishes.findIndex((w) => !w.text || !w.text.trim());
            UI.showToast(`Please write all 13 wishes before sealing (${completed} of 13 completed).`);
            if (firstMissing >= 0) selectWishSlip(firstMissing, true);
            return;
        }

        Storage.updateState((s) => {
            s.status = "sealed";
            s.sealedAt = new Date().toISOString();
            return s;
        });

        UI.showToast("Your thirteen wishes have been folded and sealed.");
        window.setTimeout(() => {
            window.location.href = "/ritual";
        }, 650);
    }

    document.addEventListener("DOMContentLoaded", function () {
        const state = Storage.loadState();

        // Check if already sealed
        const sealedBanner = document.getElementById("alreadySealedBanner");
        const writingArea = document.getElementById("journalWritingArea");
        if (state.status !== "writing" && state.sealedAt) {
            if (sealedBanner) sealedBanner.hidden = false;
            if (writingArea) writingArea.hidden = true;
            return;
        }

        const textarea = document.getElementById("wishTextarea");
        const charCountEl = document.getElementById("wishCharCount");
        if (textarea) {
            textarea.addEventListener("input", function () {
                if (charCountEl) charCountEl.textContent = String(textarea.value.length);
                saveCurrentTextarea();
            });
        }

        const cyclePromptBtn = document.getElementById("cyclePromptBtn");
        const promptTextEl = document.getElementById("gentlePromptText");
        if (cyclePromptBtn && promptTextEl) {
            cyclePromptBtn.addEventListener("click", function () {
                promptIndex = (promptIndex + 1) % GENTLE_PROMPTS.length;
                promptTextEl.textContent = GENTLE_PROMPTS[promptIndex];
            });
        }

        const prevBtn = document.getElementById("prevWishBtn");
        const nextBtn = document.getElementById("nextWishBtn");
        if (prevBtn) {
            prevBtn.addEventListener("click", () => {
                saveCurrentTextarea();
                if (activeIndex > 0) selectWishSlip(activeIndex - 1, true);
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener("click", () => {
                saveCurrentTextarea();
                if (activeIndex < 12) {
                    selectWishSlip(activeIndex + 1, true);
                    if (textarea) textarea.focus();
                } else {
                    openReviewModal();
                }
            });
        }

        // Review modal triggers
        const reviewModal = document.getElementById("reviewWishesModal");
        [document.getElementById("openReviewDrawerBtn"), document.getElementById("reviewBeforeSealBtn")].forEach((btn) => {
            if (btn) btn.addEventListener("click", openReviewModal);
        });
        [document.getElementById("closeReviewModalBtn"), document.getElementById("closeReviewSecondaryBtn")].forEach((btn) => {
            if (btn && reviewModal) {
                btn.addEventListener("click", () => { reviewModal.hidden = true; });
            }
        });

        // Seal buttons
        [document.getElementById("sealWishesBtn"), document.getElementById("sealFromReviewBtn")].forEach((btn) => {
            if (btn) btn.addEventListener("click", sealAllWishes);
        });

        // Start on first incomplete slip if resuming
        const firstIncomplete = state.wishes.findIndex((w) => !w.text || !w.text.trim());
        selectWishSlip(firstIncomplete >= 0 ? firstIncomplete : 0, false);
    });
})(window);
