
const symbols = [
    { char: '🤓', weight: 10, payout: 2000, name: 'chi-gyu' },
    { char: '☣️', weight: 10, payout: 500, name: 'biohazard' },
    { char: '💯', weight: 15, payout: 100, name: '100' },
    { char: '🐄', weight: 25, payout: 50, name: 'cow' },
    { char: '🎉', weight: 25, payout: 50, name: 'cracker' },
    { char: '🖕', weight: 15, payout: 0, name: 'middle' }
];

// --- Sound Manager ---
const Sound = {
    ctx: null,

    init: function () {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    playTone: function (freq, type, duration, startTime = 0) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime + startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    },

    playSpin: function () {
        this.init();
        // Rising pitch "charging" sound
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(800, this.ctx.currentTime + 0.3);

        gain.gain.value = 0.05;
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    },

    playStop: function () {
        this.init();
        // Heavy thud
        this.playTone(100, 'square', 0.1);
    },

    playWin: function () {
        this.init();
        // Arpeggio
        const now = 0;
        this.playTone(523.25, 'square', 0.1, now);
        this.playTone(659.25, 'square', 0.1, now + 0.1);
        this.playTone(783.99, 'square', 0.1, now + 0.2);
        this.playTone(1046.50, 'square', 0.4, now + 0.3);
    },

    playLoss: function () {
        this.init();
        this.playTone(200, 'sawtooth', 0.2);
        this.playTone(150, 'sawtooth', 0.4, 0.2);
    },

    playBorrow: function () {
        this.init();
        // Coin sound
        this.playTone(1200, 'sine', 0.1);
        this.playTone(1800, 'sine', 0.4, 0.05);
    },

    playGameOver: function () {
        this.init();
        // Doom drone
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 2);

        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 2);
    }
};

// Weighted random selection
function getRandomSymbol() {
    const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);
    let random = Math.random() * totalWeight;
    for (const symbol of symbols) {
        if (random < symbol.weight) {
            return symbol;
        }
        random -= symbol.weight;
    }
    return symbols[symbols.length - 1]; // Fallback
}

let coins = 100;
let debt = 0;
let borrowCount = 0;
let isSpinning = false;
const STRIP_LENGTH = 30; // Number of symbols in the animation "strip" per spin
const SYMBOL_HEIGHT = 100; // Assuming reel container is roughly square, we will set this dynamically or just use %

const pointsEl = document.getElementById('points');
const debtEl = document.getElementById('debt');
const messageEl = document.getElementById('message');
const reelContainers = [
    document.getElementById('reel-1'),
    document.getElementById('reel-2'),
    document.getElementById('reel-3')
];
const spinBtn = document.getElementById('spin-btn');
const borrowBtn = document.getElementById('borrow-btn');

// Initialize Reels with a random symbol
function initReels() {
    reelContainers.forEach(container => {
        container.innerHTML = '';
        const symbolDiv = document.createElement('div');
        symbolDiv.className = 'reel-symbol';
        symbolDiv.textContent = getRandomSymbol().char;
        // We wrap it in a strip just so it structure matches
        const strip = document.createElement('div');
        strip.className = 'reel-strip';
        strip.style.transform = 'translateY(0px)';
        strip.appendChild(symbolDiv);
        container.appendChild(strip);
    });
}

function updateUI() {
    pointsEl.textContent = coins;
    debtEl.textContent = borrowCount;
    spinBtn.disabled = coins < 10 || isSpinning || (borrowCount >= 11);

    // Debt text logic
    if (coins === -10000) {
        messageEl.textContent = "人生終了。 (借金しすぎで破産)";
        messageEl.style.color = 'var(--debt-color)';
        borrowBtn.disabled = true;
        borrowBtn.textContent = "破産";
    } else if (coins < 10 && !isSpinning) {
        if (borrowCount >= 11) {
            messageEl.textContent = "もう借金できません...";
        } else {
            messageEl.textContent = "ポイント不足！借金して続けよう (あと" + (11 - borrowCount) + "回)";
        }
        messageEl.style.color = 'var(--debt-color)';
    } else if (!isSpinning) {
        messageEl.style.color = 'var(--text-color)';
    }
}

// Create a strip of symbols - Helper not strictly needed but good for refactor
// Included inline

function spin() {
    if (coins < 10 || isSpinning) return;

    // Init sound context on user interaction
    Sound.init();
    Sound.playSpin();

    coins -= 10;
    isSpinning = true;
    messageEl.textContent = "スピン中...";
    updateUI();

    // Determine results ahead of time
    const results = [getRandomSymbol(), getRandomSymbol(), getRandomSymbol()];

    // Get container height for calculation
    const reelHeight = reelContainers[0].clientHeight;

    let completed = 0;

    reelContainers.forEach((container, index) => {
        const targetSymbol = results[index];
        // Clean up old strips, keep only what's visible or just rebuild
        const oldStrip = container.querySelector('.reel-strip');
        // The animation ended at translateY(0), so the top element (firstElementChild) is visible.
        const currentSymbolChar = oldStrip ? oldStrip.firstElementChild.textContent : '❓';

        const newStrip = document.createElement('div');
        newStrip.className = 'reel-strip';

        const stripContent = document.createDocumentFragment();

        // Strip Structure for DOWN motion (Symbols fall down):
        // [Target] (Top, Index 0)  <- End state
        // [Random]
        // ...
        // [Current] (Bottom, Index MAX) <- Start state

        // 1. Target Symbol (End state - Top)
        const endDiv = document.createElement('div');
        endDiv.className = 'reel-symbol';
        endDiv.style.height = reelHeight + 'px';
        endDiv.textContent = targetSymbol.char;
        stripContent.appendChild(endDiv);

        // 2. Middle Randoms
        for (let i = 0; i < STRIP_LENGTH; i++) {
            const div = document.createElement('div');
            div.className = 'reel-symbol';
            div.style.height = reelHeight + 'px';
            div.textContent = getRandomSymbol().char;
            stripContent.appendChild(div);
        }

        // 3. Current Symbol (Start state - Bottom)
        const startDiv = document.createElement('div');
        startDiv.className = 'reel-symbol';
        startDiv.style.height = reelHeight + 'px';
        startDiv.textContent = currentSymbolChar;
        stripContent.appendChild(startDiv);

        newStrip.appendChild(stripContent);

        // Replace old strip
        container.innerHTML = '';
        container.appendChild(newStrip);

        // Force Reflow
        void newStrip.offsetWidth;

        // Start Position: Connect [Current] (Bottom) to Viewport
        // Height of strip = (STRIP_LENGTH + 2) * h
        // We want the last element to be at Y=0.
        // So we translate Y by - (STRIP_LENGTH + 1) * h
        const totalItems = STRIP_LENGTH + 2;
        const startY = - (totalItems - 1) * reelHeight;

        newStrip.style.transform = `translateY(${startY}px)`;
        newStrip.style.transition = 'none'; // Instant setup

        // Force Reflow again to apply start position
        void newStrip.offsetWidth;

        // Animation to Y=0
        const duration = 2000 + (index * 500);
        newStrip.style.transition = `transform ${duration}ms cubic-bezier(0.25, 1, 0.5, 1)`;
        newStrip.style.transform = `translateY(0px)`;

        setTimeout(() => {
            Sound.playStop();
            completed++;
            if (completed === 3) {
                checkWin(results);
                isSpinning = false;
                updateUI();
            }
        }, duration);
    });
}

function checkWin(results) {
    const s1 = results[0];
    const s2 = results[1];
    const s3 = results[2];

    if (s1.char === s2.char && s2.char === s3.char) {
        const payout = s1.payout;
        coins += payout;
        if (payout > 0) {
            Sound.playWin();
            messageEl.textContent = `大当たり！ ${payout}ポイント獲得！`;
            // Flash effect or something could go here
        } else {
            Sound.playLoss(); // Technically a win condition but 0 payout is sad
            messageEl.textContent = `揃ったけど... ${payout}ポイント！残念！`;
        }
    } else {
        Sound.playLoss(); // Standard loss
        messageEl.textContent = "残念！";
    }
}

function borrow() {
    Sound.init(); // Ensure audio context is ready if they click this first

    if (borrowCount >= 11) return; // Should be disabled, but safety check

    borrowCount++;

    if (borrowCount === 11) {
        Sound.playGameOver();
        coins = -10000;
        // debt += 10; // Debt doesn't matter anymore
        updateUI();
        return;
    }

    Sound.playBorrow();

    coins += 10;
    // debt += 10; // Not tracking amount anymore
    messageEl.textContent = `借金しました (10pt追加)`;
    updateUI();
}

spinBtn.addEventListener('click', spin);
borrowBtn.addEventListener('click', borrow);

// Wait for layout to determine heights
window.onload = () => {
    initReels();
    updateUI();
};
