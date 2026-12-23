    const file = document.getElementById("file");
    const audio = document.getElementById("audio");
    const canvas = document.getElementById("canvas");
    const ctx = canvas.getContext("2d");
    const presetButtons = document.querySelectorAll(".preset-btn");

    // ADDING FILES AND STUFF
    function setActivePreset(activeBtn) {
    presetButtons.forEach((btn) => {
    btn.classList.toggle("active", btn === activeBtn);
    });
    }

    presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
    const src = btn.dataset.src;
    if (!src) return;
    setActivePreset(btn);
    audio.src = src;
    audio.play().catch(() => {});
    });
    });

    file.onchange = () => {
    if (!file.files.length) return;
    setActivePreset(null);
    audio.src = URL.createObjectURL(file.files[0]);
    audio.play().catch(() => {});
    };

    // WEB AUDIO STUFF
    let audioCtx;
    let analyzer;
    let data;
    let isDrawing = false;

    audio.addEventListener("play", () => {
    if (!audioCtx) {
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaElementSource(audio);
    analyzer = audioCtx.createAnalyser();

    source.connect(analyzer);
    analyzer.connect(audioCtx.destination);

    analyzer.fftSize = 512;
    analyzer.smoothingTimeConstant = 0.75;
    data = new Uint8Array(analyzer.frequencyBinCount);
    }

    audioCtx.resume();

    if (!isDrawing) {
    isDrawing = true;
    draw();
    }
    });

    // CIRCULAR THINGY
    const POINTS = 128;
    const offsets = new Array(POINTS).fill(0);
    const targets = new Array(POINTS).fill(0);
    let baseHue = Math.random() * 360;

    function draw() {
    requestAnimationFrame(draw);

    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!analyzer || !data) return;
    analyzer.getByteFrequencyData(data);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const baseRadius = 85;

    baseHue = (baseHue + 0.35) % 360;

    const keepRatio = 0.75;
    const activeBins = Math.max(1, Math.floor(data.length * keepRatio));
    const coords = [];

    for (let i = 0; i < POINTS; i++) {
    const normalizedPos = i / POINTS;
    const binFloat = normalizedPos * (activeBins - 1);
    const binA = Math.floor(binFloat);
    const binB = Math.min(activeBins - 1, binA + 1);
    const frac = binFloat - binA;

    const interpolatedValue = data[binA] * (1 - frac) + data[binB] * frac;
    const rawIntensity = interpolatedValue / 255;
    const intensity = Math.pow(rawIntensity, 1.25);

    const bassBoost = Math.exp(-Math.pow(normalizedPos / 0.14, 2)) * 0.9;
    const midBell = Math.exp(-Math.pow((normalizedPos - 0.42) / 0.24, 2)) * 1.1;
    const freqMultiplier = 0.65 + bassBoost + midBell;

    const angle = normalizedPos * Math.PI * 2 - Math.PI / 2;

    if (Math.random() < 0.22) {
        const gentleRandom = (Math.random() * 2 - 1) * (3 + intensity * 10);
        targets[i] = intensity * 68 * freqMultiplier + gentleRandom;
    }

    offsets[i] += (targets[i] - offsets[i]) * 0.2;

    const radius = baseRadius + offsets[i];
    coords.push({
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        intensity: Math.min(1, intensity * freqMultiplier * 0.65)
    });
    }

    for (let i = 0; i < coords.length; i++) {
    const curr = coords[i];
    const next = coords[(i + 1) % coords.length];

    const hue = (baseHue + curr.intensity * 90 + (Math.random() - 0.5) * 20 + 360) % 360;
    const lightness = 52 + curr.intensity * 22;

    ctx.strokeStyle = `hsl(${hue}, 92%, ${lightness}%)`;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(curr.x, curr.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    }
    }

    // SNOWWWW
    const snowCanvas = document.getElementById("snow-canvas");
    const snowCtx = snowCanvas ? snowCanvas.getContext("2d") : null;

    function resizeSnowCanvas() {
    if (!snowCanvas) return;
    snowCanvas.width = window.innerWidth;
    snowCanvas.height = window.innerHeight;
    }

    resizeSnowCanvas();
    window.addEventListener("resize", resizeSnowCanvas);

    const SNOW_COUNT = 110;
    const snowflakes = Array.from({ length: SNOW_COUNT }, () => ({
    x: Math.random() * (snowCanvas ? snowCanvas.width : window.innerWidth),
    y: Math.random() * (snowCanvas ? snowCanvas.height : window.innerHeight),
    r: 1.5 + Math.random() * 2.5,
    vy: 2.2 + Math.random() * 2.4,
    vx: (Math.random() - 0.5) * 0.6,
    pushX: 0,
    pushY: 0,
    alpha: 0.4 + Math.random() * 0.5
    }));

    let prevBass = 0;

    function drawSnow() {
    requestAnimationFrame(drawSnow);
    if (!snowCanvas || !snowCtx) return;

    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);

    let beatStrength = 0;
    if (analyzer && data && !audio.paused) {
    const bassBins = Math.min(8, data.length);
    let bassSum = 0;
    for (let b = 0; b < bassBins; b++) {
        bassSum += data[b];
    }
    const bass = bassSum / (bassBins * 255);
    beatStrength = Math.max(0, bass - prevBass);
    prevBass = bass * 0.85 + prevBass * 0.15;
    }

    const rect = canvas.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    for (const flake of snowflakes) {
    const dx = flake.x - originX;
    const dy = flake.y - originY;
    const dist = Math.hypot(dx, dy) || 1;

    if (beatStrength > 0.04) {
        const push = beatStrength * 20 * Math.max(0.25, 1 - dist / 500);
        flake.pushX += (dx / dist) * push;
        flake.pushY += (dy / dist) * push;
    }

    flake.x += flake.vx + flake.pushX;
    flake.y += flake.vy + flake.pushY;

    flake.pushX *= 0.9;
    flake.pushY *= 0.9;

    if (flake.y > snowCanvas.height + 5) {
        flake.y = -5;
        flake.x = Math.random() * snowCanvas.width;
    }
    if (flake.x < -5) flake.x = snowCanvas.width + 5;
    if (flake.x > snowCanvas.width + 5) flake.x = -5;

    snowCtx.beginPath();
    snowCtx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    snowCtx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
    snowCtx.fill();
    }
    }

    drawSnow();