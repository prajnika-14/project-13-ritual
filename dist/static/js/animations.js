/**
 * Project 13 — Atmospheric Animations & Cinematic Burning Controller
 */
(function (window) {
    "use strict";

    function prefersReducedMotion() {
        return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    function initScrollReveals() {
        const elements = document.querySelectorAll(".fade-in-up");
        if (!elements.length) return;

        if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
            elements.forEach((el) => el.classList.add("is-visible"));
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        elements.forEach((el) => observer.observe(el));
    }

    function spawnGoldenEmbers(container, count) {
        if (!container || prefersReducedMotion()) return;
        const total = count || 28;
        for (let i = 0; i < total; i++) {
            const ember = document.createElement("span");
            ember.className = "golden-ember";
            const leftPct = 28 + Math.random() * 44;
            const driftPx = (Math.random() - 0.5) * 90;
            const durationSec = 2.2 + Math.random() * 2.1;
            const delaySec = Math.random() * 1.1;

            ember.style.left = `${leftPct}%`;
            ember.style.setProperty("--drift-x", `${driftPx}px`);
            ember.style.setProperty("--duration", `${durationSec}s`);
            ember.style.animationDelay = `${delaySec}s`;

            container.appendChild(ember);
            window.setTimeout(() => {
                if (ember.parentNode) ember.parentNode.removeChild(ember);
            }, (durationSec + delaySec + 0.3) * 1000);
        }
    }

    /**
     * Runs the multi-stage cinematic burning animation on the folded parchment artifact.
     * Returns a Promise that resolves once the paper has dissolved into embers.
     */
    function runDigitalBurningSequence(artifactEl, embersContainerEl) {
        if (prefersReducedMotion() || !artifactEl) {
            return new Promise((resolve) => window.setTimeout(resolve, 450));
        }

        return new Promise((resolve) => {
            artifactEl.classList.remove("is-igniting", "is-burning", "is-embers");
            void artifactEl.offsetWidth; // Force reflow

            // Stage 1: Edges catch fire
            artifactEl.classList.add("is-igniting");
            spawnGoldenEmbers(embersContainerEl, 12);

            // Stage 2: Parchment chars & curls upward
            window.setTimeout(() => {
                artifactEl.classList.add("is-burning");
                spawnGoldenEmbers(embersContainerEl, 26);
            }, 950);

            // Stage 3: Paper transforms into rising golden embers
            window.setTimeout(() => {
                artifactEl.classList.add("is-embers");
                spawnGoldenEmbers(embersContainerEl, 22);
            }, 2700);

            // Stage 4: Complete
            window.setTimeout(() => {
                resolve();
            }, 4100);
        });
    }

    document.addEventListener("DOMContentLoaded", initScrollReveals);

    window.Project13Animations = {
        prefersReducedMotion,
        spawnGoldenEmbers,
        runDigitalBurningSequence
    };
})(window);
