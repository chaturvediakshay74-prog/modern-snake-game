// Cyberpunk Snake Game - Modular JavaScript Structure

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    GRID_SIZE: 20,
    INITIAL_SPEED: 100,
    SPEED_MULTIPLIER: 0.98,
    MIN_SPEED: 50,
    PARTICLE_COUNT: 15,
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 600,
};

// ============================================
// SOUND MANAGER
// ============================================
class SoundManager {
    constructor() {
        this.soundEnabled = true;
        this.audioContext = null;
        this.oscillator = null;
    }

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Web Audio API not supported');
        }
    }

    playBeep(frequency = 800, duration = 100) {
        if (!this.soundEnabled || !this.audioContext) return;

        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.value = frequency;
            oscillator.type = 'square';

            gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration / 1000);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration / 1000);
        } catch (e) {
            console.log('Sound playback failed');
        }
    }

    playFoodSound() {
        this.playBeep(1200, 80);
        setTimeout(() => this.playBeep(1600, 80), 100);
    }

    playCollisionSound() {
        this.playBeep(200, 200);
    }

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        return this.soundEnabled;
    }
}

// ============================================
// PARTICLE SYSTEM
// ============================================
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.life = 1;
        this.decay = Math.random() * 0.03 + 0.02;
        this.size = Math.random() * 3 + 2;
        this.color = `hsl(${Math.random() * 60 + 150}, 100%, 50%)`;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.98;
        this.vy *= 0.98 + 0.1; // gravity
        this.life -= this.decay;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    isAlive() {
        return this.life > 0;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count = CONFIG.PARTICLE_COUNT) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x, y));
        }
    }

    update() {
        this.particles = this.particles.filter(p => {
            p.update();
            return p.isAlive();
        });
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }
}

// ============================================
// SNAKE CLASS
// ============================================
class Snake {
    constructor(startX, startY) {
        this.body = [
            { x: startX, y: startY },
            { x: startX - 1, y: startY },
            { x: startX - 2, y: startY },
        ];
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
    }

    update() {
        this.direction = this.nextDirection;

        const head = this.body[0];
        const newHead = {
            x: head.x + this.direction.x,
            y: head.y + this.direction.y,
        };

        this.body.unshift(newHead);
        this.body.pop();
    }

    grow() {
        const tail = this.body[this.body.length - 1];
        this.body.push({ ...tail });
    }

    setDirection(x, y) {
        // Prevent reverse direction
        if (this.direction.x + x === 0 && this.direction.y + y === 0) return;
        this.nextDirection = { x, y };
    }

    getHead() {
        return this.body[0];
    }

    checkSelfCollision() {
        const head = this.getHead();
        for (let i = 1; i < this.body.length; i++) {
            if (head.x === this.body[i].x && head.y === this.body[i].y) {
                return true;
            }
        }
        return false;
    }

    checkWallCollision() {
        const head = this.getHead();
        const gridCols = CONFIG.CANVAS_WIDTH / CONFIG.GRID_SIZE;
        const gridRows = CONFIG.CANVAS_HEIGHT / CONFIG.GRID_SIZE;
        return head.x < 0 || head.x >= gridCols || head.y < 0 || head.y >= gridRows;
    }

    draw(ctx) {
        this.body.forEach((segment, index) => {
            const x = segment.x * CONFIG.GRID_SIZE;
            const y = segment.y * CONFIG.GRID_SIZE;
            const size = CONFIG.GRID_SIZE - 2;

            // Head is glowing green, body fades to blue
            if (index === 0) {
                ctx.fillStyle = '#00ff88';
                ctx.shadowColor = '#00ff88';
                ctx.shadowBlur = 20;
            } else {
                const hue = 180 - (index / this.body.length) * 50;
                ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
                ctx.shadowColor = `hsl(${hue}, 100%, 50%)`;
                ctx.shadowBlur = 10;
            }

            ctx.fillRect(x + 1, y + 1, size, size);

            // Neon outline
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.shadowBlur = 0;
            ctx.strokeRect(x + 1, y + 1, size, size);
        });

        ctx.shadowBlur = 0;
    }
}

// ============================================
// FOOD CLASS
// ============================================
class Food {
    constructor() {
        this.spawn();
    }

    spawn() {
        const gridCols = CONFIG.CANVAS_WIDTH / CONFIG.GRID_SIZE;
        const gridRows = CONFIG.CANVAS_HEIGHT / CONFIG.GRID_SIZE;
        this.x = Math.floor(Math.random() * gridCols);
        this.y = Math.floor(Math.random() * gridRows);
        this.rotation = 0;
    }

    update() {
        this.rotation += 0.1;
    }

    draw(ctx) {
        const x = this.x * CONFIG.GRID_SIZE;
        const y = this.y * CONFIG.GRID_SIZE;
        const size = CONFIG.GRID_SIZE - 2;

        ctx.save();
        ctx.translate(x + size / 2 + 1, y + size / 2 + 1);
        ctx.rotate(this.rotation);

        // Glowing neon square
        ctx.fillStyle = '#ff00ff';
        ctx.shadowColor = '#ff00ff';
        ctx.shadowBlur = 20;
        ctx.fillRect(-size / 2, -size / 2, size, size);

        // Inner glow
        ctx.fillStyle = '#ffff00';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(-size / 3, -size / 3, size / 1.5, size / 1.5);

        ctx.restore();
    }
}

// ============================================
// GAME STATE MANAGER
// ============================================
class GameStateManager {
    constructor() {
        this.state = 'menu'; // menu, playing, paused, gameOver
        this.score = 0;
        this.level = 1;
        this.highScore = this.loadHighScore();
        this.speed = CONFIG.INITIAL_SPEED;
        this.soundEnabled = true;
    }

    setState(state) {
        this.state = state;
    }

    getState() {
        return this.state;
    }

    addScore(points) {
        this.score += points;
        if (this.score > this.highScore) {
            this.highScore = this.score;
            this.saveHighScore();
        }
    }

    updateLevel() {
        this.level = Math.floor(this.score / 10) + 1;
        this.speed = Math.max(CONFIG.MIN_SPEED, CONFIG.INITIAL_SPEED * Math.pow(CONFIG.SPEED_MULTIPLIER, this.score));
    }

    resetGame() {
        this.score = 0;
        this.level = 1;
        this.speed = CONFIG.INITIAL_SPEED;
    }

    saveHighScore() {
        localStorage.setItem('snakeHighScore', this.highScore);
    }

    loadHighScore() {
        return parseInt(localStorage.getItem('snakeHighScore')) || 0;
    }

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
    }
}

// ============================================
// INPUT HANDLER
// ============================================
class InputHandler {
    constructor(snake) {
        this.snake = snake;
        this.keys = {};
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.setupListeners();
    }

    setupListeners() {
        // Keyboard
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));

        // Touch
        document.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        document.addEventListener('touchend', (e) => this.handleTouchEnd(e));
    }

    handleKeyDown(e) {
        this.keys[e.key.toLowerCase()] = true;

        const key = e.key.toLowerCase();
        switch (key) {
            case 'arrowup':
            case 'w':
                this.snake.setDirection(0, -1);
                break;
            case 'arrowdown':
            case 's':
                this.snake.setDirection(0, 1);
                break;
            case 'arrowleft':
            case 'a':
                this.snake.setDirection(-1, 0);
                break;
            case 'arrowright':
            case 'd':
                this.snake.setDirection(1, 0);
                break;
        }
    }

    handleKeyUp(e) {
        this.keys[e.key.toLowerCase()] = false;
    }

    handleTouchStart(e) {
        const touch = e.touches[0];
        this.touchStartX = touch.clientX;
        this.touchStartY = touch.clientY;
    }

    handleTouchEnd(e) {
        if (!e.changedTouches.length) return;

        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - this.touchStartX;
        const deltaY = touch.clientY - this.touchStartY;

        const minSwipeDistance = 50;

        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            if (deltaX > minSwipeDistance) {
                this.snake.setDirection(1, 0); // Right
            } else if (deltaX < -minSwipeDistance) {
                this.snake.setDirection(-1, 0); // Left
            }
        } else {
            if (deltaY > minSwipeDistance) {
                this.snake.setDirection(0, 1); // Down
            } else if (deltaY < -minSwipeDistance) {
                this.snake.setDirection(0, -1); // Up
            }
        }
    }
}

// ============================================
// MAIN GAME ENGINE
// ============================================
class GameEngine {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.gameState = new GameStateManager();
        this.soundManager = new SoundManager();
        this.particleSystem = new ParticleSystem();

        this.snake = null;
        this.food = null;
        this.inputHandler = null;

        this.lastUpdateTime = 0;
        this.gameLoopId = null;

        this.setupUI();
        this.setupEventListeners();
    }

    setupUI() {
        // Get high score on load
        this.updateUI();
    }

    setupEventListeners() {
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('restartBtn').addEventListener('click', () => this.restartGame());
        document.getElementById('menuBtn').addEventListener('click', () => this.showMenu());
        document.getElementById('soundToggle').addEventListener('click', () => this.toggleSound());

        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                e.preventDefault();
                if (this.gameState.getState() === 'playing') {
                    this.togglePause();
                }
            }
        });
    }

    startGame() {
        this.gameState.setState('playing');
        this.gameState.resetGame();

        const startX = Math.floor(CONFIG.CANVAS_WIDTH / CONFIG.GRID_SIZE / 2);
        const startY = Math.floor(CONFIG.CANVAS_HEIGHT / CONFIG.GRID_SIZE / 2);

        this.snake = new Snake(startX, startY);
        this.food = new Food();
        this.inputHandler = new InputHandler(this.snake);

        this.showGameContainer();
        this.hideModals();
        this.soundManager.init();
        this.lastUpdateTime = Date.now();
        this.gameLoop();
    }

    restartGame() {
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
        }
        this.startGame();
    }

    togglePause() {
        const pauseOverlay = document.getElementById('pauseOverlay');
        if (this.gameState.getState() === 'playing') {
            this.gameState.setState('paused');
            pauseOverlay.classList.add('active');
        } else if (this.gameState.getState() === 'paused') {
            this.gameState.setState('playing');
            pauseOverlay.classList.remove('active');
            this.lastUpdateTime = Date.now();
        }
    }

    gameLoop() {
        const now = Date.now();
        const deltaTime = now - this.lastUpdateTime;

        if (this.gameState.getState() === 'playing' && deltaTime >= this.gameState.speed) {
            this.update();
            this.lastUpdateTime = now;
        }

        this.render();
        this.gameLoopId = requestAnimationFrame(() => this.gameLoop());
    }

    update() {
        // Update snake
        this.snake.update();

        // Check food collision
        const head = this.snake.getHead();
        if (head.x === this.food.x && head.y === this.food.y) {
            this.snake.grow();
            this.gameState.addScore(10);
            this.gameState.updateLevel();
            this.food.spawn();
            this.particleSystem.emit(this.food.x * CONFIG.GRID_SIZE, this.food.y * CONFIG.GRID_SIZE, 20);
            this.soundManager.playFoodSound();
            this.updateUI();
        }

        // Check collisions
        if (this.snake.checkSelfCollision() || this.snake.checkWallCollision()) {
            this.endGame();
        }

        // Update particles
        this.particleSystem.update();

        // Update food rotation
        this.food.update();
    }

    render() {
        // Clear canvas
        this.ctx.fillStyle = 'rgba(10, 14, 39, 0.9)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Grid effect
        this.ctx.strokeStyle = 'rgba(0, 255, 136, 0.05)';
        this.ctx.lineWidth = 0.5;
        for (let i = 0; i < this.canvas.width; i += CONFIG.GRID_SIZE) {
            this.ctx.beginPath();
            this.ctx.moveTo(i, 0);
            this.ctx.lineTo(i, this.canvas.height);
            this.ctx.stroke();
        }
        for (let i = 0; i < this.canvas.height; i += CONFIG.GRID_SIZE) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i);
            this.ctx.lineTo(this.canvas.width, i);
            this.ctx.stroke();
        }

        // Draw game objects
        this.food.draw(this.ctx);
        this.snake.draw(this.ctx);
        this.particleSystem.draw(this.ctx);
    }

    updateUI() {
        document.getElementById('score').textContent = this.gameState.score;
        document.getElementById('level').textContent = this.gameState.level;
        document.getElementById('highScore').textContent = this.gameState.highScore;
        document.getElementById('highScoreDisplay').textContent = this.gameState.highScore;
        document.getElementById('speed').textContent = ((10 - this.gameState.level) * 0.1 + 0.1).toFixed(1) + 'x';
    }

    endGame() {
        this.gameState.setState('gameOver');
        this.soundManager.playCollisionSound();
        document.getElementById('finalScore').textContent = this.gameState.score;
        this.showGameOverModal();

        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
        }
    }

    toggleSound() {
        const enabled = this.soundManager.toggleSound();
        const btn = document.getElementById('soundToggle');
        btn.textContent = enabled ? '🔊 SOUND ON' : '🔇 SOUND OFF';
        this.gameState.soundEnabled = enabled;
    }

    showMenu() {
        this.gameState.setState('menu');
        this.hideGameContainer();
        this.showStartMenu();
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
        }
    }

    // UI Helper Methods
    showStartMenu() {
        document.getElementById('startMenu').classList.add('active');
    }

    hideModals() {
        document.getElementById('startMenu').classList.remove('active');
        document.getElementById('gameOverModal').classList.remove('active');
    }

    showGameContainer() {
        document.getElementById('gameContainer').classList.add('active');
    }

    hideGameContainer() {
        document.getElementById('gameContainer').classList.remove('active');
    }

    showGameOverModal() {
        document.getElementById('gameOverModal').classList.add('active');
    }
}

// ============================================
// INITIALIZE GAME
// ============================================
window.addEventListener('DOMContentLoaded', () => {
    const game = new GameEngine();

    // Add background particles
    const particlesBg = document.querySelector('.particles-bg');
    for (let i = 0; i < 30; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle-bg';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 15 + 's';
        particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
        particlesBg.appendChild(particle);
    }
});
