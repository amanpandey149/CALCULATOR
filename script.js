class PremiumCalculator {
    constructor(previewElement, currentElement) {
        this.previewElement = previewElement;
        this.currentElement = currentElement;
        this.clear();
    }

    clear() {
        this.currentInput = '0';
        this.expression = [];
        this.isResultDisplayed = false;
        this.isTyping = false;
        this.updateDisplay();
    }

    delete() {
        if (this.isResultDisplayed) { 
            this.clear(); 
            return; 
        }
        if (this.currentInput === 'Error') { 
            this.clear(); 
            return; 
        }
        if (!this.isTyping && this.expression.length > 0) return; // Don't delete if we just entered an operator

        this.currentInput = this.currentInput.toString().slice(0, -1);
        if (this.currentInput === '') {
            this.currentInput = '0';
            this.isTyping = false;
        }
        this.updateDisplay();
    }

    appendNumber(number) {
        if (this.isResultDisplayed) {
            this.clear();
            this.currentInput = '';
        }
        
        // Prevent multiple decimals
        if (number === '.' && this.currentInput.includes('.')) return;
        
        // Length check to prevent overflow
        if (this.currentInput.length > 15 && this.isTyping) return;

        if (!this.isTyping) {
            this.currentInput = number === '.' ? '0.' : number.toString();
            this.isTyping = true;
        } else {
            this.currentInput += number.toString();
        }
        this.updateDisplay();
    }

    chooseOperator(operator) {
        if (this.currentInput === 'Error') return;
        
        // Normalize visual operators
        let opSymbol = operator;
        if (operator === '*') opSymbol = '×';
        if (operator === '/') opSymbol = '÷';

        if (this.isResultDisplayed) {
            this.expression = [this.currentInput, opSymbol];
            this.isResultDisplayed = false;
            this.isTyping = false;
        } else {
            if (this.isTyping) {
                // Typed a number, now adding operator
                this.expression.push(this.currentInput);
                this.expression.push(opSymbol);
                this.isTyping = false;
            } else if (this.expression.length > 0) {
                // Change the last operator if no new number was typed
                this.expression[this.expression.length - 1] = opSymbol;
            } else {
                // Starting right away with an operator (e.g. 0 +)
                this.expression.push(this.currentInput);
                this.expression.push(opSymbol);
            }
        }
        this.updateDisplay();
    }

    applyPercent() {
        if (this.currentInput === 'Error') return;
        const current = parseFloat(this.currentInput);
        if (isNaN(current)) return;
        
        // Avoid precision issues
        const result = current / 100;
        this.currentInput = (Math.round(result * 10000000000) / 10000000000).toString();
        this.isTyping = true;
        this.updateDisplay();
    }

    calculate() {
        if (this.expression.length === 0 || this.isResultDisplayed) return;
        
        if (this.isTyping) {
            this.expression.push(this.currentInput);
        } else {
            // Drop trailing operator if user hits equals immediately after operator
            this.expression.pop();
        }
        
        if(this.expression.length === 0) return;

        const fullExpression = this.expression.join(' ');
        let result = this.evaluate(this.expression);
        
        if (result === 'Error') {
            this.currentInput = 'Error';
        } else {
            // Handle precision
            result = Math.round(result * 10000000000) / 10000000000;
            this.currentInput = result.toString();
            this.addToHistory(fullExpression, this.currentInput);
        }
        
        this.expression = [];
        this.isResultDisplayed = true;
        this.isTyping = false;
        this.updateDisplay(fullExpression);
    }

    evaluate(tokens) {
        // Prepare string for evaluation
        let str = tokens.join(' ').replace(/×/g, '*').replace(/÷/g, '/');
        try {
            // Basic division by zero check
            if (str.includes('/ 0')) return 'Error';
            
            // Safe evaluation using Function
            let res = new Function('return ' + str)();
            if (!isFinite(res) || isNaN(res)) return 'Error';
            return res;
        } catch (e) {
            return 'Error';
        }
    }

    getLivePreview() {
        if (this.expression.length === 0) return '';
        let tempExpr = [...this.expression, this.currentInput];
        let res = this.evaluate(tempExpr);
        return res === 'Error' ? '' : res;
    }

    updateDisplay(finishedExpression = null) {
        // Update top preview
        if (finishedExpression) {
            this.previewElement.innerText = finishedExpression + ' =';
        } else {
            if (this.expression.length > 0 && this.isTyping && this.currentInput !== '0' && this.currentInput !== '') {
                // Show live preview if currently building expression
                let liveRes = this.getLivePreview();
                if (liveRes !== '' && liveRes.toString() !== this.currentInput) {
                    this.previewElement.innerText = this.expression.join(' ') + ' ' + this.currentInput + ' = ' + liveRes;
                } else {
                    this.previewElement.innerText = this.expression.join(' ');
                }
            } else {
                this.previewElement.innerText = this.expression.join(' ');
            }
        }

        // Format current input with commas
        let displayStr = this.currentInput;
        if (displayStr !== 'Error') {
            const parts = displayStr.split('.');
            parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
            displayStr = parts.join('.');
        }
        
        // Dynamic font size scaling
        if (displayStr.length > 14) {
            this.currentElement.style.fontSize = '1.4rem';
        } else if (displayStr.length > 10) {
            this.currentElement.style.fontSize = '1.8rem';
        } else if (displayStr.length > 7) {
            this.currentElement.style.fontSize = '2.2rem';
        } else {
            this.currentElement.style.fontSize = '3rem';
        }

        this.currentElement.innerText = displayStr;
        
        // Trigger neon update animation
        this.currentElement.classList.remove('glow-pulse');
        void this.currentElement.offsetWidth; // Reflow
        this.currentElement.classList.add('glow-pulse');
    }

    addToHistory(expr, res) {
        const historyList = document.getElementById('history-list');
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `<div class="history-expr">${expr} =</div><div class="history-res">${res}</div>`;
        
        // Clicking history item restores the result
        item.addEventListener('click', () => {
            this.clear();
            this.currentInput = res;
            this.isResultDisplayed = true;
            this.updateDisplay();
            playClickSound();
            
            // Auto close history on mobile
            if(window.innerWidth <= 500) {
                document.getElementById('history-panel').classList.remove('open');
            }
        });
        
        // Prepend to show newest first
        historyList.prepend(item);
    }
}

// ---------------- Audio Synthesizer for UI Sounds ----------------
function playClickSound() {
    try {
        if (!window.audioCtx) {
            window.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        const ctx = window.audioCtx;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine'; // Smooth electronic tap
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.05);
        
        gain.gain.setValueAtTime(0.08, ctx.currentTime); // Low volume
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
    } catch(e) {
        // Silently fail if audio not supported
    }
}

// ---------------- Ripple Effect Generator ----------------
function createRipple(event, button) {
    const circle = document.createElement('span');
    const diameter = Math.max(button.clientWidth, button.clientHeight);
    const radius = diameter / 2;

    circle.style.width = circle.style.height = `${diameter}px`;
    
    const rect = button.getBoundingClientRect();
    let clientX = rect.left + radius;
    let clientY = rect.top + radius;

    // Use actual click coordinates if available
    if (event && event.clientX) {
        clientX = event.clientX;
        clientY = event.clientY;
    }

    circle.style.left = `${clientX - rect.left - radius}px`;
    circle.style.top = `${clientY - rect.top - radius}px`;
    circle.classList.add('ripple');

    const existingRipple = button.querySelector('.ripple');
    if (existingRipple) {
        existingRipple.remove();
    }

    button.appendChild(circle);
}

// ---------------- Initialization & DOM Elements ----------------
const previewElement = document.getElementById('expression-preview');
const currentElement = document.getElementById('current-operand');
const calculator = new PremiumCalculator(previewElement, currentElement);

// Load Screen logic
window.addEventListener('load', () => {
    setTimeout(() => {
        const loader = document.getElementById('loader');
        loader.style.opacity = '0';
        setTimeout(() => loader.style.display = 'none', 600);
    }, 1200);
});

// Button Click Event Listeners
document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        playClickSound();
        createRipple(e, btn);
        
        if (btn.classList.contains('number')) {
            calculator.appendNumber(btn.dataset.value);
        } else if (btn.classList.contains('operator')) {
            calculator.chooseOperator(btn.dataset.value);
        } else if (btn.dataset.action === 'calculate') {
            calculator.calculate();
        } else if (btn.dataset.action === 'clear') {
            calculator.clear();
        } else if (btn.dataset.action === 'delete') {
            calculator.delete();
        } else if (btn.dataset.action === 'percent') {
            calculator.applyPercent();
        }
    });
});

// ---------------- Keyboard Support ----------------
document.addEventListener('keydown', (e) => {
    let button;
    
    if ((e.key >= '0' && e.key <= '9') || e.key === '.') {
        button = document.querySelector(`.number[data-value="${e.key}"]`);
    } else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
        button = document.querySelector(`.operator[data-value="${e.key}"]`);
    } else if (e.key === '%') {
        button = document.querySelector(`[data-action="percent"]`);
    } else if (e.key === '=' || e.key === 'Enter') {
        e.preventDefault();
        button = document.querySelector('.equals');
    } else if (e.key === 'Backspace') {
        button = document.querySelector(`[data-action="delete"]`);
    } else if (e.key === 'Escape') {
        button = document.querySelector(`[data-action="clear"]`);
    }

    if (button) {
        button.click(); // Triggers logic, sound, and ripple
        
        // Add artificial hover/active state
        button.classList.add('active-sim');
        setTimeout(() => button.classList.remove('active-sim'), 100);
    }
});

// ---------------- Advanced 3D Hover & Mouse Follow Effects ----------------
const calcContainer = document.getElementById('calculator-3d');
const mouseGlow = document.getElementById('mouse-glow');

document.addEventListener('mousemove', (e) => {
    // Mouse follower glow
    mouseGlow.style.left = e.pageX + 'px';
    mouseGlow.style.top = e.pageY + 'px';

    // 3D Tilt effect only on desktop
    if (window.innerWidth > 768) {
        // Calculate axis rotations based on mouse position relative to center of screen
        const xAxis = (window.innerWidth / 2 - e.pageX) / 40;
        const yAxis = (window.innerHeight / 2 - e.pageY) / 40;
        
        // Limit max rotation
        const clampX = Math.max(-15, Math.min(15, xAxis));
        const clampY = Math.max(-15, Math.min(15, yAxis));
        
        calcContainer.style.transform = `rotateY(${clampX}deg) rotateX(${clampY}deg)`;
    }
});

// Reset tilt when mouse leaves window
document.addEventListener('mouseleave', () => {
    calcContainer.style.transform = `rotateY(0deg) rotateX(0deg)`;
});

// ---------------- History & Theme Toggles ----------------
const historyToggle = document.getElementById('history-toggle');
const historyClose = document.getElementById('history-close');
const historyPanel = document.getElementById('history-panel');
const clearHistoryBtn = document.getElementById('clear-history');
const themeToggle = document.getElementById('theme-toggle');

historyToggle.addEventListener('click', () => {
    historyPanel.classList.add('open');
    playClickSound();
});

historyClose.addEventListener('click', () => {
    historyPanel.classList.remove('open');
    playClickSound();
});

clearHistoryBtn.addEventListener('click', () => {
    document.getElementById('history-list').innerHTML = '';
    playClickSound();
});

// Theme Logic
let isDark = true;
themeToggle.addEventListener('click', () => {
    isDark = !isDark;
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    playClickSound();
});
