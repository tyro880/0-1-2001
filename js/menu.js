/**
 * 主菜单功能模块
 * 负责菜单界面切换、难度选择、排行榜、设置等功能
 */

class MenuManager {
    constructor() {
        this.currentDifficulty = 'easy';
        this.currentTheme = 'classic';
        this.soundEnabled = true;
        this.gameController = null;
        
        this.initialize();
    }

    initialize() {
        this.loadSettings();
        this.applyTheme(this.currentTheme);
        this.bindEvents();
        this.updateDifficultyDisplay();
        this.showScreen('main-menu');
    }

    bindEvents() {
        const btnStart = document.getElementById('btn-start');
        if (btnStart) btnStart.addEventListener('click', () => this.startGame());

        const btnDifficulty = document.getElementById('btn-difficulty');
        if (btnDifficulty) btnDifficulty.addEventListener('click', () => this.showScreen('difficulty-screen'));

        const btnLeaderboard = document.getElementById('btn-leaderboard');
        if (btnLeaderboard) btnLeaderboard.addEventListener('click', () => this.showLeaderboard());

        const btnSettings = document.getElementById('btn-settings');
        if (btnSettings) btnSettings.addEventListener('click', () => this.showScreen('settings-screen'));

        const btnHelp = document.getElementById('btn-help');
        if (btnHelp) btnHelp.addEventListener('click', () => this.showScreen('help-screen'));

        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const difficulty = btn.dataset.difficulty;
                if (difficulty) {
                    this.setDifficulty(difficulty);
                    this.showScreen('main-menu');
                }
            });
        });

        const btnBackFromDiff = document.getElementById('btn-back-from-diff');
        if (btnBackFromDiff) btnBackFromDiff.addEventListener('click', () => this.showScreen('main-menu'));

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const difficulty = btn.dataset.difficulty;
                if (difficulty) {
                    this.switchLeaderboardTab(difficulty);
                }
            });
        });

        const btnBackFromLeader = document.getElementById('btn-back-from-leader');
        if (btnBackFromLeader) btnBackFromLeader.addEventListener('click', () => this.showScreen('main-menu'));

        const soundCheckbox = document.getElementById('sound-checkbox');
        if (soundCheckbox) {
            soundCheckbox.checked = this.soundEnabled;
            soundCheckbox.addEventListener('change', (e) => {
                this.setSoundEnabled(e.target.checked);
            });
        }

        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const theme = btn.dataset.theme;
                if (theme) {
                    this.setTheme(theme);
                }
            });
        });

        const btnBackFromSettings = document.getElementById('btn-back-from-settings');
        if (btnBackFromSettings) btnBackFromSettings.addEventListener('click', () => this.showScreen('main-menu'));

        const btnBackFromHelp = document.getElementById('btn-back-from-help');
        if (btnBackFromHelp) btnBackFromHelp.addEventListener('click', () => this.showScreen('main-menu'));

        const btnBackToMenu = document.getElementById('btn-back-to-menu');
        if (btnBackToMenu) btnBackToMenu.addEventListener('click', () => this.returnToMenu());

        const btnNewGame = document.getElementById('btn-new-game');
        if (btnNewGame) btnNewGame.addEventListener('click', () => this.newGame());

        const faceBtn = document.getElementById('face-btn');
        if (faceBtn) faceBtn.addEventListener('click', () => this.newGame());

        const btnSaveScore = document.getElementById('btn-save-score');
        if (btnSaveScore) btnSaveScore.addEventListener('click', () => this.saveScore());

        const btnSkipSave = document.getElementById('btn-skip-save');
        if (btnSkipSave) btnSkipSave.addEventListener('click', () => this.hideVictoryModal());

        const btnEventOk = document.getElementById('btn-event-ok');
        if (btnEventOk) btnEventOk.addEventListener('click', () => this.hideEventModal());
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });

        const targetScreen = document.getElementById(screenId);
        if (targetScreen) {
            targetScreen.classList.add('active');
        }
    }

    setDifficulty(difficulty) {
        this.currentDifficulty = difficulty;
        this.updateDifficultyDisplay();
        this.saveSettings();
    }

    updateDifficultyDisplay() {
        const display = document.getElementById('difficulty-display');
        if (display) {
            const difficulties = window.Minesweeper.DIFFICULTIES;
            display.textContent = difficulties[this.currentDifficulty]?.name || '浅层矿洞';
        }
    }

    startGame() {
        this.showScreen('game-screen');
        
        if (this.gameController) {
            this.gameController.stopGame();
        }
        
        this.gameController = new window.Minesweeper.GameController(
            this.currentDifficulty,
            this
        );
    }

    newGame() {
        if (this.gameController) {
            this.gameController.stopGame();
        }
        
        this.gameController = new window.Minesweeper.GameController(
            this.currentDifficulty,
            this
        );
    }

    returnToMenu() {
        if (this.gameController) {
            this.gameController.stopGame();
            this.gameController = null;
        }
        this.hideVictoryModal();
        this.hideEventModal();
        this.showScreen('main-menu');
    }

    showLeaderboard() {
        this.showScreen('leaderboard-screen');
        this.switchLeaderboardTab(this.currentDifficulty);
    }

    switchLeaderboardTab(difficulty) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.difficulty === difficulty);
        });

        const leaderboard = this.getLeaderboard(difficulty);
        this.renderLeaderboard(leaderboard);
    }

    renderLeaderboard(leaderboard) {
        const tbody = document.getElementById('leaderboard-body');
        const noRecords = document.getElementById('no-records');
        const table = document.getElementById('leaderboard-table');

        if (!tbody || !noRecords || !table) return;

        tbody.innerHTML = '';

        if (leaderboard.length === 0) {
            noRecords.classList.add('active');
            table.style.display = 'none';
        } else {
            noRecords.classList.remove('active');
            table.style.display = 'table';

            leaderboard.forEach((record, index) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${this.escapeHtml(record.name)}</td>
                    <td>${record.time}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    }

    getLeaderboard(difficulty) {
        try {
            const key = `minesweeper_leaderboard_${difficulty}`;
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('获取排行榜失败:', e);
            return [];
        }
    }

    addToLeaderboard(difficulty, name, time) {
        try {
            const leaderboard = this.getLeaderboard(difficulty);
            const playerName = name.trim() || '匿名探险者';

            leaderboard.push({
                name: playerName,
                time: time,
                date: new Date().toISOString()
            });

            leaderboard.sort((a, b) => a.time - b.time);
            const topTen = leaderboard.slice(0, 10);

            const key = `minesweeper_leaderboard_${difficulty}`;
            localStorage.setItem(key, JSON.stringify(topTen));
        } catch (e) {
            console.error('保存排行榜失败:', e);
        }
    }

    saveScore() {
        const playerNameInput = document.getElementById('player-name');
        const playerName = playerNameInput ? playerNameInput.value : '';

        if (this.gameController) {
            const time = this.gameController.getFinalTime();
            this.addToLeaderboard(this.currentDifficulty, playerName, time);
        }

        this.hideVictoryModal();
    }

    showVictoryModal(time) {
        const modal = document.getElementById('victory-modal');
        const finalTime = document.getElementById('final-time');
        const playerNameInput = document.getElementById('player-name');

        if (finalTime) finalTime.textContent = time;
        if (playerNameInput) playerNameInput.value = '';
        if (modal) modal.classList.add('active');
    }

    hideVictoryModal() {
        const modal = document.getElementById('victory-modal');
        if (modal) modal.classList.remove('active');
    }

    hideEventModal() {
        const modal = document.getElementById('event-modal');
        if (modal) modal.classList.remove('active');
    }

    setTheme(theme) {
        this.currentTheme = theme;
        this.applyTheme(theme);
        
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });

        this.saveSettings();
    }

    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });
    }

    setSoundEnabled(enabled) {
        this.soundEnabled = enabled;
        this.saveSettings();
    }

    playSound(soundType) {
        if (!this.soundEnabled) return;

        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            switch (soundType) {
                case 'click':
                    oscillator.frequency.value = 800;
                    oscillator.type = 'sine';
                    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.1);
                    break;
                case 'flag':
                    oscillator.frequency.value = 600;
                    oscillator.type = 'triangle';
                    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.15);
                    break;
                case 'win':
                    oscillator.frequency.value = 523;
                    oscillator.type = 'sine';
                    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
                    
                    setTimeout(() => {
                        const osc2 = audioContext.createOscillator();
                        osc2.connect(gainNode);
                        osc2.frequency.value = 659;
                        osc2.type = 'sine';
                        osc2.start(audioContext.currentTime);
                        osc2.stop(audioContext.currentTime + 0.2);
                    }, 150);
                    
                    setTimeout(() => {
                        const osc3 = audioContext.createOscillator();
                        osc3.connect(gainNode);
                        osc3.frequency.value = 784;
                        osc3.type = 'sine';
                        osc3.start(audioContext.currentTime);
                        osc3.stop(audioContext.currentTime + 0.3);
                    }, 300);
                    
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.15);
                    break;
                case 'lose':
                    oscillator.frequency.value = 200;
                    oscillator.type = 'sawtooth';
                    gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.5);
                    break;
            }
        } catch (e) {
            console.log('音频播放失败:', e);
        }
    }

    saveSettings() {
        try {
            const settings = {
                difficulty: this.currentDifficulty,
                theme: this.currentTheme,
                soundEnabled: this.soundEnabled
            };
            localStorage.setItem('minesweeper_settings', JSON.stringify(settings));
        } catch (e) {
            console.error('保存设置失败:', e);
        }
    }

    loadSettings() {
        try {
            const data = localStorage.getItem('minesweeper_settings');
            if (data) {
                const settings = JSON.parse(data);
                this.currentDifficulty = settings.difficulty || 'easy';
                this.currentTheme = settings.theme || 'classic';
                this.soundEnabled = settings.soundEnabled !== false;
            }
        } catch (e) {
            console.error('加载设置失败:', e);
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.Minesweeper = window.Minesweeper || {};
    window.Minesweeper.MenuManager = MenuManager;
    
    window.minesweeperMenu = new MenuManager();
});
