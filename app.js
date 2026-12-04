/* ==========================================================================
   Anish Kharal, B. Optom., Ph.D. — Interactive Eye & Glaucoma Research JS
   ========================================================================== */

(function () {
  // 1. Spectral Scroll Bar
  const scrollSpectrum = document.getElementById("scrollSpectrum");
  window.addEventListener("scroll", () => {
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - doc.clientHeight;
    const pct = maxScroll > 0 ? (doc.scrollTop / maxScroll) * 100 : 0;
    scrollSpectrum.style.width = `${pct.toFixed(1)}%`;
  }, { passive: true });

  // 2. Interactive Ocular Visualizer (Hero Canvas)
  const eyeCanvas = document.getElementById("eyeCanvas");
  const eyeCtx = eyeCanvas.getContext("2d");
  const telemetry = document.getElementById("eyeTelemetry");
  const modeCaption = document.getElementById("eyeModeCaption");

  let eyeMode = "iris";
  let pointerX = 0.5;
  let pointerY = 0.5;
  let blinkAmount = 0; // 0 = open, 1 = closed
  let irisPaletteIndex = 0;
  let blinkAnimId = null;

  const irisPalettes = [
    ["#6F95EA", "#FFFFFF", "#8FB0FF", "#003893", "#00123A"],
    ["#9DB8F5", "#FF4A68", "#F4EFE6", "#2F5FC4", "#00123A"],
    ["#FFFFFF", "#8FB0FF", "#5B8DEF", "#1F4FB5", "#031235"]
  ];

  const modeDescriptions = {
    iris: "Move your cursor to make the eye follow you—or click the eye to blink and shift its spectral iris palette.",
    retina: "Move across the optic nerve head to inspect the circumpapillary RNFL OCT scan ring and TSNIT axonal thickness profile.",
    refraction: "Move vertically or horizontally to shift refractive power and inspect spectral light rays focusing onto the retina."
  };

  function triggerBlink(cycleColor) {
    if (blinkAnimId) cancelAnimationFrame(blinkAnimId);
    const start = performance.now();
    const duration = 260;
    let swapped = false;

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      blinkAmount = Math.sin(t * Math.PI);
      if (cycleColor && !swapped && t >= 0.45) {
        swapped = true;
        irisPaletteIndex = (irisPaletteIndex + 1) % irisPalettes.length;
      }
      drawEyeVisualizer();
      if (t < 1) {
        blinkAnimId = requestAnimationFrame(step);
      } else {
        blinkAmount = 0;
        drawEyeVisualizer();
      }
    }
    blinkAnimId = requestAnimationFrame(step);
  }

  eyeCanvas.addEventListener("click", () => {
    if (eyeMode === "iris") {
      triggerBlink(true);
    } else {
      triggerBlink(false);
    }
  });

  const blinkEyeBtn = document.getElementById("blinkEyeBtn");
  blinkEyeBtn.addEventListener("click", () => {
    if (eyeMode !== "iris") {
      eyeMode = "iris";
      document.querySelectorAll(".eye-mode-btn").forEach((b) => {
        const active = b.dataset.eyeMode === "iris";
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      modeCaption.textContent = modeDescriptions.iris;
      updateTelemetry();
    }
    triggerBlink(true);
  });

  eyeCanvas.addEventListener("mousemove", (e) => {
    const rect = eyeCanvas.getBoundingClientRect();
    pointerX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    pointerY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    updateTelemetry();
    drawEyeVisualizer();
  });

  eyeCanvas.addEventListener("mouseleave", () => {
    pointerX = 0.5;
    pointerY = 0.5;
    updateTelemetry();
    drawEyeVisualizer();
  });

  document.querySelectorAll(".eye-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      eyeMode = btn.dataset.eyeMode;
      document.querySelectorAll(".eye-mode-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      modeCaption.textContent = modeDescriptions[eyeMode];
      updateTelemetry();
      drawEyeVisualizer();
    });
  });

  function updateTelemetry() {
    const gx = Math.round((pointerX - 0.5) * 32);
    const gy = Math.round((pointerY - 0.5) * -24);
    const nm = Math.round(420 + pointerX * 260);
    if (eyeMode === "refraction") {
      const diopter = ((pointerY - 0.5) * -6).toFixed(2);
      telemetry.textContent = `${diopter >= 0 ? "+" : ""}${diopter} D • ${nm} nm`;
    } else if (eyeMode === "retina") {
      const deg = Math.round(pointerX * 360);
      telemetry.textContent = `RNFL Ring ${deg}° • OCT Scan`;
    } else {
      telemetry.textContent = `Gaze ${gx}°, ${gy}° • ${nm} nm`;
    }
  }

  function drawEyeVisualizer() {
    const w = eyeCanvas.width;
    const h = eyeCanvas.height;
    const ctx = eyeCtx;
    ctx.clearRect(0, 0, w, h);

    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.72);
    bgGrad.addColorStop(0, "#0B2557");
    bgGrad.addColorStop(1, "#010818");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    if (eyeMode === "iris") {
      drawSpectralIris(ctx, w, h);
    } else if (eyeMode === "refraction") {
      drawOpticalRefraction(ctx, w, h);
    } else {
      drawOnhRnflOct(ctx, w, h);
    }
  }

  function drawSpectralIris(ctx, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const gazeX = (pointerX - 0.5) * 34;
    const gazeY = (pointerY - 0.5) * 22;
    const lidHeight = Math.max(4, 148 * (1 - blinkAmount * 0.96));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(46, cy);
    ctx.quadraticCurveTo(cx, cy - lidHeight, w - 46, cy);
    ctx.quadraticCurveTo(cx, cy + lidHeight, 46, cy);
    ctx.closePath();

    const scleraGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 220);
    scleraGrad.addColorStop(0, "#f8fafc");
    scleraGrad.addColorStop(0.72, "#e2e8f0");
    scleraGrad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = scleraGrad;
    ctx.fill();
    ctx.clip();

    const ix = cx + gazeX;
    const iy = cy + gazeY;
    const irisR = 88;

    ctx.beginPath();
    ctx.arc(ix, iy, irisR + 4, 0, Math.PI * 2);
    ctx.fillStyle = "#031235";
    ctx.fill();

    const pal = irisPalettes[irisPaletteIndex];
    const irisBase = ctx.createRadialGradient(ix, iy, 22, ix, iy, irisR);
    irisBase.addColorStop(0, pal[0]);
    irisBase.addColorStop(0.32, pal[1]);
    irisBase.addColorStop(0.68, pal[2]);
    irisBase.addColorStop(0.92, pal[3]);
    irisBase.addColorStop(1, pal[4]);
    ctx.beginPath();
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
    ctx.fillStyle = irisBase;
    ctx.fill();

    const colors = ["#8FB0FF", "#FFFFFF", "#9DB8F5", "#E8EEF9", "#FF4A68"];
    for (let i = 0; i < 72; i++) {
      const ang = (i / 72) * Math.PI * 2;
      const inner = 30 + (i % 3) * 4;
      const outer = irisR - 4 - (i % 4) * 3;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(ang) * inner, iy + Math.sin(ang) * inner);
      ctx.lineTo(ix + Math.cos(ang + 0.02) * outer, iy + Math.sin(ang + 0.02) * outer);
      ctx.strokeStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const dist = Math.hypot(pointerX - 0.5, pointerY - 0.5);
    const pupilR = 26 + dist * 16;
    ctx.beginPath();
    ctx.arc(ix, iy, pupilR, 0, Math.PI * 2);
    ctx.fillStyle = "#030712";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ix + 24, iy - 22, 11, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ix - 18, iy + 18, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(143, 176, 255, 0.55)";
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(46, cy);
    ctx.quadraticCurveTo(cx, cy - lidHeight, w - 46, cy);
    ctx.quadraticCurveTo(cx, cy + lidHeight, 46, cy);
    const rimGrad = ctx.createLinearGradient(46, cy, w - 46, cy);
    rimGrad.addColorStop(0, "#8FB0FF");
    rimGrad.addColorStop(0.35, "#F4EFE6");
    rimGrad.addColorStop(0.7, "#DC143C");
    rimGrad.addColorStop(1, "#6F95EA");
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawOpticalRefraction(ctx, w, h) {
    const cy = h * 0.5;
    const globeX = w * 0.56;
    const globeR = 128;

    ctx.beginPath();
    ctx.arc(globeX, cy, globeR, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(3, 18, 53, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 3;
    ctx.stroke();

    const corneaX = globeX - globeR + 10;
    ctx.beginPath();
    ctx.arc(corneaX, cy, 58, Math.PI * 0.62, Math.PI * 1.38);
    ctx.strokeStyle = "#8FB0FF";
    ctx.lineWidth = 4;
    ctx.stroke();

    const lensX = globeX - globeR + 54;
    ctx.beginPath();
    ctx.ellipse(lensX, cy, 14, 42, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(143, 176, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "#8FB0FF";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(globeX, cy, globeR - 6, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.strokeStyle = "#9DB8F5";
    ctx.lineWidth = 5;
    ctx.stroke();

    const focalShift = (pointerY - 0.5) * 84;
    const focalX = globeX + globeR - 8 + focalShift;
    const beamSpread = 28 + (pointerX - 0.5) * 16;
    const rayOffsets = [-beamSpread, -beamSpread * 0.5, 0, beamSpread * 0.5, beamSpread];
    const spectrum = ["#F4EFE6", "#8FB0FF", "#FFFFFF", "#6F95EA", "#DC143C"];

    rayOffsets.forEach((off, idx) => {
      ctx.beginPath();
      ctx.moveTo(16, cy + off);
      ctx.lineTo(lensX, cy + off * 0.85);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(lensX, cy + off * 0.85);
      ctx.lineTo(focalX, cy + (idx - 2) * 2.5);
      ctx.strokeStyle = spectrum[idx];
      ctx.lineWidth = 2.4;
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.arc(focalX, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#9DB8F5";
    ctx.fill();

    ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
    ctx.font = "12px monospace";
    ctx.fillText("Cornea", corneaX - 44, cy - 66);
    ctx.fillText("Lens", lensX - 14, cy - 52);
    ctx.fillText("Retina / ONH", globeX + 34, cy - 110);
  }

  function drawOnhRnflOct(ctx, w, h) {
    const cx = w * 0.42;
    const cy = h * 0.48;
    const r = 132;

    // Retinal Fundus Sphere
    const fundusGrad = ctx.createRadialGradient(cx + 24, cy, 12, cx, cy, r);
    fundusGrad.addColorStop(0, "#B01030");
    fundusGrad.addColorStop(0.5, "#8E0E28");
    fundusGrad.addColorStop(0.86, "#3A0612");
    fundusGrad.addColorStop(1, "#031235");

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fundusGrad;
    ctx.fill();

    // Optic Disc & Cup
    const discX = cx - 22;
    const discY = cy;
    ctx.beginPath();
    ctx.ellipse(discX, discY, 24, 28, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#F4EFE6";
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(discX, discY, 11, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    // Retinal Nerve Fiber Layer (RNFL) Radial Striations
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(discX + Math.cos(ang) * 28, discY + Math.sin(ang) * 30);
      ctx.lineTo(discX + Math.cos(ang) * 95, discY + Math.sin(ang) * 95);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Peripapillary Capillary Arcades
    ctx.strokeStyle = "rgba(254, 205, 211, 0.78)";
    ctx.lineCap = "round";
    const vessels = [
      [[discX, discY - 6], [cx + 8, cy - 62], [cx + 84, cy - 68]],
      [[discX, discY + 6], [cx + 8, cy + 62], [cx + 84, cy + 68]],
      [[discX - 8, discY - 10], [cx - 72, cy - 54], [cx - 102, cy - 22]],
      [[discX - 8, discY + 10], [cx - 72, cy + 54], [cx - 102, cy + 22]]
    ];
    vessels.forEach((pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });

    // Circumpapillary OCT Scan Circle
    ctx.beginPath();
    ctx.arc(discX, discY, 64, 0, Math.PI * 2);
    ctx.strokeStyle = "#8FB0FF";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active Scan Angle Cursor Indicator
    const scanAngle = pointerX * Math.PI * 2;
    const sx = discX + Math.cos(scanAngle) * 64;
    const sy = discY + Math.sin(scanAngle) * 64;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#8FB0FF";
    ctx.fill();

    // Mini RNFL TSNIT Wave Panel on Right Side of Canvas
    const px = 315;
    const py = 74;
    const pw = 180;
    const ph = 220;
    ctx.fillStyle = "rgba(3, 18, 53, 0.84)";
    ctx.strokeStyle = "rgba(143, 176, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = "#8FB0FF";
    ctx.font = "11px monospace";
    ctx.fillText("RNFL vs Axon Profile", px + 14, py + 24);

    // TSNIT double-hump curve (Superior & Inferior peaks)
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const thickness = 42 + 44 * Math.sin(t * Math.PI * 2 - 0.5) ** 2 + 12 * Math.cos(t * Math.PI * 4);
      const x = px + 20 + i;
      const y = py + 175 - thickness;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#8FB0FF";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Non-axonal baseline floor
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const nonAxon = 18 + 8 * Math.sin(t * Math.PI * 2) ** 2;
      const x = px + 20 + i;
      const y = py + 175 - nonAxon;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#6F95EA";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cursor marker along TSNIT profile
    const mx = px + 20 + pointerX * 140;
    ctx.beginPath();
    ctx.moveTo(mx, py + 42);
    ctx.lineTo(mx, py + 185);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#8FB0FF";
    ctx.fillText("— Total OCT RNFL", px + 14, py + 196);
    ctx.fillStyle = "#9DB8F5";
    ctx.fillText("— Non-axonal Floor", px + 14, py + 211);
  }

  // 4. Plain Summary <-> Technical Abstract Switch
  document.querySelectorAll(".aud-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.aud;
      document.querySelectorAll(".aud-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".pillar-text").forEach((p) => {
        p.textContent = mode === "tech" ? p.dataset.tech : p.dataset.plain;
      });
    });
  });

  // 5. Interactive Eye Lab Tabs
  document.querySelectorAll(".lab-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.lab;
      document.querySelectorAll(".lab-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".lab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === `lab-${target}`);
      });
    });
  });

  // Lab 1: ONH Cupping & RNFL Simulator
  const onhSlider = document.getElementById("onhSlider");
  const onhLabCanvas = document.getElementById("onhLabCanvas");
  const onhStageLabel = document.getElementById("onhStageLabel");
  const cdrReadout = document.getElementById("cdrReadout");
  const axonReadout = document.getElementById("axonReadout");
  const nonAxonReadout = document.getElementById("nonAxonReadout");
  const capillaryReadout = document.getElementById("capillaryReadout");

  function updateOnhLab() {
    const pct = parseInt(onhSlider.value, 10);
    const ratio = pct / 100;

    const cdr = (0.28 + ratio * 0.6).toFixed(2);
    const axonPct = Math.max(18, Math.round(98 - ratio * 76));
    cdrReadout.textContent = cdr;
    axonReadout.textContent = `${axonPct}%`;

    if (pct < 25) {
      onhStageLabel.textContent = "Healthy Baseline";
      nonAxonReadout.textContent = "Low Floor";
      capillaryReadout.textContent = "Intact";
    } else if (pct < 65) {
      onhStageLabel.textContent = "Early Experimental Glaucoma";
      nonAxonReadout.textContent = "Glial Remodeling";
      capillaryReadout.textContent = "Early Shift";
    } else {
      onhStageLabel.textContent = "Advanced RNFL Thinning";
      nonAxonReadout.textContent = "Dominant Floor";
      capillaryReadout.textContent = "Reduced Density";
    }

    drawOnhSimulator(ratio);
  }

  function drawOnhSimulator(ratio) {
    const ctx = onhLabCanvas.getContext("2d");
    const w = onhLabCanvas.width;
    const h = onhLabCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#020C22";
    ctx.fillRect(0, 0, w, h);

    // Left: Optic Nerve Head Cupping Illustration
    const cx = 104;
    const cy = 128;
    const discR = 68;
    const cupR = 20 + ratio * 38;

    // Peripapillary halo
    ctx.beginPath();
    ctx.arc(cx, cy, discR + 14, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(220, 20, 60, 0.2)";
    ctx.fill();

    // Neuroretinal Rim (Coral/Amber)
    ctx.beginPath();
    ctx.arc(cx, cy, discR, 0, Math.PI * 2);
    ctx.fillStyle = "#FF8FA0";
    ctx.fill();

    // Expanding Optic Cup
    ctx.beginPath();
    ctx.arc(cx, cy, cupR, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    // Vessels bending over cup edge
    ctx.strokeStyle = "#DC143C";
    ctx.lineWidth = 2.4;
    [
      [[cx - 6, cy], [cx - 12, cy - cupR], [cx + 22, cy - 82]],
      [[cx - 6, cy], [cx - 10, cy + cupR], [cx + 26, cy + 82]],
      [[cx - 8, cy], [cx - cupR, cy - 12], [cx - 76, cy - 42]]
    ].forEach((pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
      ctx.stroke();
    });

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px monospace";
    ctx.fillText("Optic Disc & Cup", 44, 232);

    // Right: Axonal vs Non-Axonal OCT Curve
    const gx = 202;
    const gy = 48;
    const gw = 160;
    const gh = 165;

    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.strokeRect(gx, gy, gw, gh);

    // Total OCT RNFL curve (drops with glaucoma, but retains non-axonal floor)
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const axon = (1 - ratio * 0.78) * (76 * Math.sin(t * Math.PI * 2 - 0.4) ** 2 + 16);
      const nonAxon = 22 + ratio * 12;
      const y = gy + gh - 12 - (axon + nonAxon);
      if (i === 0) ctx.moveTo(gx + 10 + i, y);
      else ctx.lineTo(gx + 10 + i, y);
    }
    ctx.strokeStyle = "#8FB0FF";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Non-Axonal Cellular Fraction (Amber)
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const nonAxon = 22 + ratio * 12 + 4 * Math.sin(t * Math.PI * 2);
      const y = gy + gh - 12 - nonAxon;
      if (i === 0) ctx.moveTo(gx + 10 + i, y);
      else ctx.lineTo(gx + 10 + i, y);
    }
    ctx.strokeStyle = "#9DB8F5";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = "#8FB0FF";
    ctx.fillText("OCT RNFL Profile", gx + 8, gy - 10);
    ctx.fillText("— Total OCT", gx + 10, gy + gh + 20);
    ctx.fillStyle = "#9DB8F5";
    ctx.fillText("— Non-Axonal", gx + 10, gy + gh + 36);
  }

  onhSlider.addEventListener("input", updateOnhLab);

  const resetOnhBtn = document.getElementById("resetOnhBtn");
  resetOnhBtn.addEventListener("click", () => {
    onhSlider.value = "10";
    updateOnhLab();
  });

  // Lab 2: Procedural Ishihara-Inspired Plate ("42") + Cone Filters
  const ishiharaCanvas = document.getElementById("ishiharaCanvas");
  const ishiharaTarget = document.getElementById("ishiharaTarget");

  function drawIshiharaPlate() {
    const ctx = ishiharaCanvas.getContext("2d");
    const size = ishiharaCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const plateR = size / 2 - 6;

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = size;
    maskCanvas.height = size;
    const mctx = maskCanvas.getContext("2d");
    mctx.fillStyle = "#000000";
    mctx.fillRect(0, 0, size, size);
    mctx.fillStyle = "#ffffff";
    mctx.font = "900 120px sans-serif";
    mctx.textAlign = "center";
    mctx.textBaseline = "middle";
    mctx.fillText("42", cx, cy + 4);
    const maskData = mctx.getImageData(0, 0, size, size).data;

    ctx.clearRect(0, 0, size, size);

    let seed = 4219;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    const bgPalette = ["#10b981", "#34d399", "#06b6d4", "#84cc16", "#65a30d"];
    const fgPalette = ["#f43f5e", "#ef4444", "#f97316", "#fb7185", "#f59e0b"];

    const placed = [];
    for (let attempt = 0; attempt < 2500; attempt++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * (plateR - 10);
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const r = 3.4 + rand() * 5;

      let overlaps = false;
      for (let j = 0; j < placed.length; j++) {
        const dx = x - placed[j].x;
        const dy = y - placed[j].y;
        if (dx * dx + dy * dy < (r + placed[j].r + 1.4) ** 2) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      placed.push({ x, y, r });
      const px = Math.min(size - 1, Math.max(0, Math.round(x)));
      const py = Math.min(size - 1, Math.max(0, Math.round(y)));
      const insideDigit = maskData[(py * size + px) * 4] > 128;

      const palette = insideDigit ? fgPalette : bgPalette;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fill();
    }
  }

  document.querySelectorAll(".cone-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cone-btn").forEach((b) => b.classList.toggle("active", b === btn));
      const cone = btn.dataset.cone;
      ishiharaTarget.style.filter = cone === "normal" ? "none" : `url(#filter-${cone})`;
    });
  });

  // Lab 3: Pupil Reflex & LogMAR Refraction
  const luxSlider = document.getElementById("luxSlider");
  const sphereSlider = document.getElementById("sphereSlider");
  const luxReadout = document.getElementById("luxReadout");
  const blurReadout = document.getElementById("blurReadout");
  const pupilMm = document.getElementById("pupilMm");
  const acuityScore = document.getElementById("acuityScore");
  const acuityFunNote = document.getElementById("acuityFunNote");
  const dynamicPupil = document.getElementById("dynamicPupil");
  const pupilStage = document.getElementById("pupilStage");
  const snellenChart = document.getElementById("snellenChart");

  function updatePupilOpticsLab() {
    const lux = parseInt(luxSlider.value, 10);
    const norm = Math.log10(lux) / Math.log10(1000);
    const mm = (7.6 - norm * 5.3).toFixed(1);
    const svgRadius = 9 + (parseFloat(mm) - 2.2) * 4.2;

    dynamicPupil.setAttribute("r", svgRadius.toFixed(1));
    pupilMm.textContent = `${mm} mm`;

    if (lux < 60) {
      luxReadout.textContent = `${lux} lx (Dark Room)`;
      pupilStage.style.backgroundColor = "#020A1F";
    } else if (lux < 450) {
      luxReadout.textContent = `${lux} lx (Clinic)`;
      pupilStage.style.backgroundColor = "#0B2150";
    } else {
      luxReadout.textContent = `${lux} lx (Daylight)`;
      pupilStage.style.backgroundColor = "#475569";
    }

    const d = parseFloat(sphereSlider.value);
    blurReadout.textContent = d === 0 ? "0.00 D" : `-${d.toFixed(2)} D`;
    snellenChart.style.filter = `blur(${(d * 1.4).toFixed(2)}px)`;

    if (d === 0) {
      acuityScore.textContent = "20 / 20";
      acuityFunNote.textContent = "Eagle-eye clarity";
    } else if (d <= 0.75) {
      acuityScore.textContent = "20 / 32";
      acuityFunNote.textContent = "Slight soft focus";
    } else if (d <= 1.75) {
      acuityScore.textContent = "20 / 70";
      acuityFunNote.textContent = "Squint territory";
    } else if (d <= 2.75) {
      acuityScore.textContent = "20 / 160";
      acuityFunNote.textContent = "Time for a refraction check";
    } else {
      acuityScore.textContent = "20 / 250";
      acuityFunNote.textContent = "Where did my glasses go?";
    }
  }

  // Color Lab Reveal Answer Toggle
  const revealPlateBtn = document.getElementById("revealPlateBtn");
  const plateAnswer = document.getElementById("plateAnswer");
  let plateRevealed = false;
  revealPlateBtn.addEventListener("click", () => {
    plateRevealed = !plateRevealed;
    plateAnswer.textContent = plateRevealed ? "Hidden number: 42" : "";
    revealPlateBtn.textContent = plateRevealed ? "Hide Answer" : "Reveal Hidden Number";
  });

  // Playful "Did Your Eyes Know?" Fact Cycler
  const eyeFacts = [
    "Your optic nerve head has zero light receptors—creating a natural blind spot in every eye that your brain seamlessly paints over.",
    "Modern OCT light scans resolve retinal layers down to ~5 micrometers—nearly 15 times thinner than a single strand of hair.",
    "Non-nerve cells like astrocytes and blood vessels also occupy the retinal nerve fiber layer, which is why separating axons from glia matters in glaucoma.",
    "In a dark exam room, your pupil can expand more than 3× in diameter—letting in roughly 10× more light than in bright noon sun."
  ];
  let factIndex = 0;
  const eyeFactText = document.getElementById("eyeFactText");
  const nextFactBtn = document.getElementById("nextFactBtn");
  nextFactBtn.addEventListener("click", () => {
    factIndex = (factIndex + 1) % eyeFacts.length;
    eyeFactText.style.opacity = "0";
    setTimeout(() => {
      eyeFactText.textContent = eyeFacts[factIndex];
      eyeFactText.style.opacity = "1";
    }, 150);
  });

  luxSlider.addEventListener("input", updatePupilOpticsLab);
  sphereSlider.addEventListener("input", updatePupilOpticsLab);

  // 6. Dynamic Publications Loader, Filter & Copy Citation Toast
  const toast = document.getElementById("toast");
  const pubList = document.getElementById("pubList");
  const scholarStatsBar = document.getElementById("scholarStatsBar");
  const heroPubCount = document.getElementById("heroPubCount");
  const pubFilters = document.getElementById("pubFilters");
  let toastTimer = null;
  let activeTopicFilter = "all";
  let loadedPublications = [];

  const topicMeta = {
    rnfl: { label: "RNFL & Glaucoma", color: "#8FB0FF" },
    vascular: { label: "Vascular & IOP", color: "#FF4A68" },
    transcriptomics: { label: "Transcriptomics", color: "#FFFFFF" },
    clinical: { label: "Choroid, Myopia & VEP", color: "#9DB8F5" }
  };

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function formatCitation(pub) {
    const yearPart = pub.year ? ` (${pub.year}).` : ".";
    const venuePart = pub.venue ? ` ${pub.venue}.` : "";
    return `${pub.authors || "Kharal, A."}${yearPart} ${pub.title}.${venuePart}`.trim();
  }

  function renderStats(payload) {
    scholarStatsBar.innerHTML = "";
    const chips = [
      `${payload.count ?? loadedPublications.length} Publications`
    ];
    if (payload.stats && typeof payload.stats.totalCitations === "number") {
      chips.push(`${payload.stats.totalCitations} Total Citations`);
      chips.push(`h-index ${payload.stats.hIndex}`);
      chips.push(`i10-index ${payload.stats.i10Index}`);
    }
    if (payload.updatedAt) {
      chips.push(`Synced ${payload.updatedAt.slice(0, 10)}`);
    }
    chips.forEach((text) => {
      const span = document.createElement("span");
      span.className = "stat-chip";
      span.textContent = text;
      scholarStatsBar.appendChild(span);
    });
  }

  function updateFilterCounts() {
    const counts = { all: loadedPublications.length, rnfl: 0, vascular: 0, transcriptomics: 0, clinical: 0 };
    loadedPublications.forEach((p) => {
      if (counts[p.topic] !== undefined) counts[p.topic] += 1;
    });
    pubFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const key = pill.dataset.filter;
      const baseLabel = key === "all" ? "All" : (topicMeta[key]?.label || key);
      pill.textContent = `${baseLabel} (${counts[key] ?? 0})`;
    });
  }

  function renderPublications() {
    pubList.innerHTML = "";
    const filtered = loadedPublications.filter((p) => activeTopicFilter === "all" || p.topic === activeTopicFilter);

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "pub-card";
      empty.textContent = "No publications in this category yet.";
      pubList.appendChild(empty);
      return;
    }

    filtered.forEach((pub) => {
      const meta = topicMeta[pub.topic] || topicMeta.rnfl;
      const card = document.createElement("article");
      card.className = "pub-card";
      card.dataset.topic = pub.topic;

      const main = document.createElement("div");
      main.className = "pub-main";

      const metaRow = document.createElement("div");
      metaRow.className = "pub-meta";

      const badge = document.createElement("span");
      badge.className = "topic-badge";
      badge.style.setProperty("--badge", meta.color);
      badge.textContent = meta.label;
      metaRow.appendChild(badge);

      const yearVenue = document.createElement("span");
      yearVenue.className = "pub-year";
      const parts = [];
      if (pub.year) parts.push(String(pub.year));
      if (pub.venue) parts.push(pub.venue);
      else parts.push("Google Scholar Entry");
      yearVenue.textContent = parts.join(" • ");
      metaRow.appendChild(yearVenue);

      if (pub.citations > 0) {
        const citePill = document.createElement("span");
        citePill.className = "cite-pill";
        citePill.textContent = `Cited by ${pub.citations}`;
        metaRow.appendChild(citePill);
      }

      const h3 = document.createElement("h3");
      h3.textContent = pub.title;

      const authors = document.createElement("p");
      authors.className = "pub-authors";
      authors.textContent = pub.authors || "Anish Kharal";

      main.appendChild(metaRow);
      main.appendChild(h3);
      main.appendChild(authors);

      const actions = document.createElement("div");
      actions.className = "pub-actions";

      if (pub.url) {
        const link = document.createElement("a");
        link.className = "btn-mini";
        link.href = pub.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Scholar ↗";
        actions.appendChild(link);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn-mini copy-cite";
      copyBtn.textContent = "Copy Citation";
      copyBtn.addEventListener("click", () => {
        const cite = formatCitation(pub);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cite).then(() => {
            showToast("Citation copied to clipboard");
          }).catch(() => {
            showToast("Citation ready");
          });
        } else {
          showToast("Citation ready");
        }
      });
      actions.appendChild(copyBtn);

      card.appendChild(main);
      card.appendChild(actions);
      pubList.appendChild(card);
    });
  }

  async function loadDynamicPublications() {
    const todayStamp = new Date().toISOString().slice(0, 10);
    try {
      const res = await fetch(`/data/publications.json?v=${todayStamp}`, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      loadedPublications = Array.isArray(payload.publications) ? payload.publications : [];
      heroPubCount.textContent = String(loadedPublications.length);
      renderStats(payload);
      updateFilterCounts();
      renderPublications();
    } catch (_err) {
      scholarStatsBar.innerHTML = "";
      const note = document.createElement("span");
      note.className = "stat-chip";
      note.textContent = "Serve over HTTP or view on drkharal.github.io to load /data/publications.json";
      scholarStatsBar.appendChild(note);
      pubList.innerHTML = "";
      const fallback = document.createElement("div");
      fallback.className = "pub-card";
      fallback.textContent = "Unable to fetch /data/publications.json in local file mode. Open via GitHub Pages or a local server to load the live synced publications.";
      pubList.appendChild(fallback);
    }
  }

  pubFilters.querySelectorAll(".filter-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      activeTopicFilter = pill.dataset.filter;
      pubFilters.querySelectorAll(".filter-pill").forEach((p) => p.classList.toggle("active", p === pill));
      renderPublications();
    });
  });

  // 7. Segmented Collaboration Track & Form Submit
  const inquiryTopic = document.getElementById("inquiryTopic");
  document.querySelectorAll(".track-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".track-btn").forEach((b) => b.classList.toggle("active", b === btn));
      inquiryTopic.value = btn.dataset.track;
    });
  });

  const collabForm = document.getElementById("collabForm");
  const formFeedback = document.getElementById("formFeedback");
  collabForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("senderName").value.trim();
    formFeedback.textContent = `Thank you, ${name || "colleague"} — your ${inquiryTopic.value} inquiry draft is ready to connect to your mail or backend endpoint.`;
    collabForm.reset();
    inquiryTopic.value = document.querySelector(".track-btn.active").dataset.track;
  });

  // Initialize Visualizers & Dynamic Publications
  drawEyeVisualizer();
  updateOnhLab();
  drawIshiharaPlate();
  updatePupilOpticsLab();
  loadDynamicPublications();
})();
