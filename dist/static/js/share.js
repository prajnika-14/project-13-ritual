/**
 * Project 13 — 9:16 Instagram Story Keepsake Generator (HTML5 Canvas)
 * Includes mobile native share sheet, WebView fallback, and in-app browser warning.
 */
(function (window) {
    "use strict";

    const Storage = window.Project13Storage;
    const UI = window.Project13UI;

    let activeTemplate = "released12";

    function isInAppBrowser() {
        const ua = navigator.userAgent || navigator.vendor || window.opera || "";
        return /FBAN|FBAV|Instagram|TikTok|BytedanceWebview|Musical_ly|Snapchat|Line\/|MicroMessenger/i.test(ua);
    }

    function showInAppBrowserBanner() {
        if (!isInAppBrowser()) return;
        if (document.getElementById("webview-warning-banner")) return;

        const banner = document.createElement("div");
        banner.id = "webview-warning-banner";
        banner.style.cssText = [
            "position: sticky",
            "top: 0",
            "z-index: 9999",
            "background: rgba(41, 26, 43, 0.97)",
            "color: #F6F0E6",
            "border-bottom: 1px solid rgba(216, 199, 160, 0.4)",
            "padding: 10px 16px",
            "font-size: 0.86rem",
            "display: flex",
            "align-items: center",
            "justify-content: space-between",
            "gap: 12px"
        ].join(";");

        banner.innerHTML = `
            <span>Open in <strong>Safari</strong> or <strong>Chrome</strong> (tap <strong>•••</strong> &rarr; Open in Browser) so your 13 days stay saved.</span>
            <button type="button" aria-label="Dismiss" style="background:none;border:none;color:#D8C7A0;font-size:1.2rem;cursor:pointer;padding:0 4px;">&times;</button>
        `;

        banner.querySelector("button").addEventListener("click", () => banner.remove());
        document.body.prepend(banner);
    }

    function wrapCanvasText(ctx, text, maxWidth) {
        const words = text.split(/\s+/);
        const lines = [];
        let current = "";
        for (const word of words) {
            const test = current ? `${current} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && current) {
                lines.push(current);
                current = word;
            } else {
                current = test;
            }
        }
        if (current) lines.push(current);
        return lines;
    }

    function drawStoryCard(templateName) {
        const canvas = document.getElementById("storyCanvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const state = Storage.loadState();

        const W = canvas.width;   // 1080
        const H = canvas.height;  // 1920

        // Background Plum Gradient
        const grad = ctx.createRadialGradient(W * 0.5, H * 0.35, 80, W * 0.5, H * 0.5, H * 0.75);
        grad.addColorStop(0, "#4B2B48");
        grad.addColorStop(0.55, "#40243D");
        grad.addColorStop(1, "#291A2B");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Fine Gold Border Frame
        ctx.strokeStyle = "rgba(216, 199, 160, 0.45)";
        ctx.lineWidth = 3;
        ctx.strokeRect(64, 64, W - 128, H - 128);

        ctx.strokeStyle = "rgba(216, 199, 160, 0.18)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(86, 86, W - 172, H - 172);

        // Top Brand Mark
        ctx.fillStyle = "#D8C7A0";
        ctx.textAlign = "center";
        ctx.font = "600 34px 'Cormorant Garamond', Georgia, serif";
        ctx.fillText("XIII  |  PROJECT 13", W / 2, 195);

        // Decorative Candle Glow
        const glow = ctx.createRadialGradient(W / 2, 520, 10, W / 2, 520, 220);
        glow.addColorStop(0, "rgba(247, 190, 86, 0.35)");
        glow.addColorStop(1, "rgba(247, 190, 86, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(W / 2, 520, 220, 0, Math.PI * 2);
        ctx.fill();

        // Wax Seal Circle
        ctx.fillStyle = "#4E2341";
        ctx.beginPath();
        ctx.arc(W / 2, 520, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#B99A62";
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = "#D8C7A0";
        ctx.font = "600 36px 'Cormorant Garamond', Georgia, serif";
        ctx.fillText("XIII", W / 2, 532);

        // Template-Specific Main Typography
        ctx.fillStyle = "#F6F0E6";
        let headline = "I released my 12 wishes.";
        let subcopy = "Twelve entrusted to the universe. One remains for me to nurture.";

        if (templateName === "countdown") {
            const nightNum = Math.min(12, Math.max(1, state.releases.length || 1));
            headline = `Night ${String(nightNum).padStart(2, "0")} of 12`;
            subcopy = "One folded wish released into candlelight. Quietly letting go.";
        } else if (templateName === "invitation") {
            headline = "13 wishes.\nOne beautiful year.";
            subcopy = "12 entrusted to the universe. 1 entrusted to you.";
        } else if (templateName === "finalWish") {
            const finalText = Storage.getFinalWishText(state);
            headline = "One wish remains.";
            subcopy = finalText
                ? `“${finalText}”`
                : "Complete your 12 nights to reveal your guiding wish.";
        }

        ctx.font = "500 84px 'Cormorant Garamond', Georgia, serif";
        const headlineLines = headline.split("\n");
        let yCursor = 780;
        headlineLines.forEach((line) => {
            ctx.fillText(line, W / 2, yCursor);
            yCursor += 102;
        });

        // Gold Hairline Divider
        ctx.strokeStyle = "#B99A62";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 140, yCursor + 20);
        ctx.lineTo(W / 2 + 140, yCursor + 20);
        ctx.stroke();

        // Subcopy (wrapped)
        ctx.fillStyle = "#D8C7A0";
        ctx.font = "italic 46px 'Lora', Georgia, serif";
        const wrapped = wrapCanvasText(ctx, subcopy, W - 240);
        let subY = yCursor + 115;
        wrapped.slice(0, 7).forEach((line) => {
            ctx.fillText(line, W / 2, subY);
            subY += 66;
        });

        // Bottom Tagline
        ctx.fillStyle = "rgba(246, 240, 230, 0.72)";
        ctx.font = "400 30px 'DM Sans', sans-serif";
        ctx.fillText("THE 13 WISHES RITUAL", W / 2, H - 155);
    }

    async function saveOrShareStoryCanvas(canvas, filename) {
        const dataUrl = canvas.toDataURL("image/png");

        // 1. Mobile native share sheet (lets iOS/Android users tap "Save Image")
        if (navigator.canShare && navigator.share) {
            try {
                const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
                if (blob) {
                    const file = new File([blob], filename, { type: "image/png" });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            files: [file],
                            title: "Project 13 Ritual",
                            text: "13 wishes. One beautiful year."
                        });
                        return;
                    }
                }
            } catch (err) {
                if (err && err.name === "AbortError") return;
            }
        }

        // 2. In-app browser fallback (Instagram / TikTok / WhatsApp WebView)
        if (isInAppBrowser()) {
            const win = window.open();
            if (win) {
                win.document.write(
                    `<title>${filename}</title><body style="margin:0;background:#291A2B;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;color:#F6F0E6;font-family:sans-serif;"><p style="padding:14px;text-align:center;">Press and hold the image below to save to Photos</p><img src="${dataUrl}" style="max-width:92vw;max-height:82vh;border:1px solid #B99A62;" /></body>`
                );
                win.document.close();
            } else {
                window.location.href = dataUrl;
            }
            return;
        }

        // 3. Standard desktop/mobile browser download
        const link = document.createElement("a");
        link.download = filename;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (UI && UI.showToast) UI.showToast("9:16 story image downloaded.");
    }

    document.addEventListener("DOMContentLoaded", function () {
        showInAppBrowserBanner();

        const params = new URLSearchParams(window.location.search);
        if (params.get("card") === "final") {
            activeTemplate = "finalWish";
        }

        const buttons = document.querySelectorAll(".template-choice-btn");
        buttons.forEach((btn) => {
            if (btn.dataset.template === activeTemplate) {
                buttons.forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
            }
            btn.addEventListener("click", () => {
                buttons.forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                activeTemplate = btn.dataset.template;
                drawStoryCard(activeTemplate);
            });
        });

        const canvas = document.getElementById("storyCanvas");
        if (canvas) {
            canvas.style.cursor = "pointer";
            canvas.title = "Tap to save or share story image";
            canvas.addEventListener("click", function () {
                saveOrShareStoryCanvas(canvas, `project13-${activeTemplate}-story.png`);
            });
        }

        const downloadBtn = document.getElementById("downloadStoryPngBtn");
        if (downloadBtn) {
            downloadBtn.addEventListener("click", function () {
                if (!canvas) return;
                saveOrShareStoryCanvas(canvas, `project13-${activeTemplate}-story.png`);
            });
        }

        const copyBtn = document.getElementById("copyRitualLinkBtn");
        if (copyBtn && navigator.clipboard) {
            copyBtn.addEventListener("click", async function () {
                await navigator.clipboard.writeText(window.location.origin);
                if (UI && UI.showToast) UI.showToast("Ritual sanctuary link copied to clipboard.");
            });
        }

        drawStoryCard(activeTemplate);
    });
})(window);