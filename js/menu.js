class Menu {
    constructor() {
        this.currentDifficulty = 'easy';
        this.currentTheme = 'classic';
        this.initElements();
        this.bindEvents();
        this.loadSettings();
        this.updateDifficultyDisplay();
    }

    initElements() {
        this.$screens = {
            main: document.getElementById('main-menu'),
            difficulty: document.getElementById('difficulty-screen'),
            leaderboard: document.getElementById('leaderboard-screen'),
            settings: document.getElementById('settings-screen'),
            help: document.getElementById('help-screen'),
            game: document.getElementById('game-screen')
        };
        
        this.$difficultyDisplay = document.getElementById('difficulty-display');
        this.$levelIcon = document.getElementById('level-icon');
        this.$levelName = document.getElementById('level-name');
        
        this.$playerName = document.getElementById('player-name');
    }

    bindEvents() {
        document.getElementById('btn-start')?.addEventListener('click', () => {
            this.showScreen('game');
            window.game?.newGame(this.currentDifficulty);
        });

        document.getElementById('btn-difficulty')?.addEventListener('click', () => {
            this.showScreen('difficulty');
        });

        document.getElementById('btn-leaderboard')?.addEventListener('click', () => {
            this.showScreen('leaderboard');
            this.loadLeaderboard(this.currentDifficulty);
        });

        document.getElementById('btn-settings')?.addEventListener('click', () => {
            this.showScreen('settings');
        });

        document.getElementById('btn-help')?.addEventListener('click', () => {
            this.showScreen('help');
        });

        document.getElementById('btn-back-from-diff')?.addEventListener('click', () => {
            this.showScreen('main');
        });

        document.getElementById('btn-back-from-leader')?.addEventListener('click', () => {
            this.showScreen('main');
        });

        document.getElementById('btn-back-from-settings')?.addEventListener('click', () => {
            this.showScreen('main');
        });

        document.getElementById('btn-back-from-help')?.addEventListener('click', () => {
            this.showScreen('main');
        });

        document.getElementById('btn-back-to-menu')?.addEventListener('click', () => {
            this.showScreen('main');
        });

        document.getElementById('btn-new-game')?.addEventListener('click', () => {
            window.game?.newGame(this.currentDifficulty);
        });

        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.currentDifficulty = btn.dataset.difficulty;
                this.updateDifficultyDisplay();
                this.saveSettings();
                this.showScreen('main');
            });
        });

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.loadLeaderboard(btn.dataset.difficulty);
            });
        });

        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.setTheme(btn.dataset.theme);
            });
        });

        document.getElementById('btn-save-score')?.addEventListener('click', () => {
            this.saveScore();
            document.getElementById('gameover-modal')?.classList.remove('active');
            this.showScreen('main');
        });

        document.getElementById('btn-skip-save')?.addEventListener('click', () => {
            document.getElementById('gameover-modal')?.classList.remove('active');
            this.showScreen('main');
        });

        document.getElementById('btn-event-ok')?.addEventListener('click', () => {
            document.getElementById('event-modal')?.classList.remove('active');
            if (window.game) {
                window.game.eventModalShowing = false;
            }
        });
    }

    showScreen(screenName) {
        Object.values(this.$screens).forEach(screen => {
            screen?.classList.remove('active');
        });
        this.$screens[screenName]?.classList.add('active');
    }

    updateDifficultyDisplay() {
        const difficulties = {
            easy: { name: '浅层矿洞', icon: '🌿' },
            medium: { name: '中层矿洞', icon: '🔥' },
            hard: { name: '深层矿洞', icon: '💀' }
        };
        
        const config = difficulties[this.currentDifficulty] || difficulties.easy;
        
        if (this.$difficultyDisplay) {
            this.$difficultyDisplay.textContent = config.name;
        }
        if (this.$levelIcon) {
            this.$levelIcon.textContent = config.icon;
        }
        if (this.$levelName) {
            this.$levelName.textContent = config.name;
        }
    }

    setTheme(theme) {
        this.currentTheme = theme;
        document.body.classList.remove('theme-dark', 'theme-eye-care');
        
        if (theme === 'dark') {
            document.body.classList.add('theme-dark');
        } else if (theme === 'eye-care') {
            document.body.classList.add('theme-eye-care');
        }
        
        this.saveSettings();
    }

    saveSettings() {
        const settings = {
            difficulty: this.currentDifficulty,
            theme: this.currentTheme
        };
        localStorage.setItem('minerAdventureSettings', JSON.stringify(settings));
    }

    loadSettings() {
        try {
            const saved = localStorage.getItem('minerAdventureSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                this.currentDifficulty = settings.difficulty || 'easy';
                this.currentTheme = settings.theme || 'classic';
                
                document.querySelectorAll('.theme-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.theme === this.currentTheme);
                });
                
                this.setTheme(this.currentTheme);
            }
        } catch (e) {
            console.error('Failed to load settings:', e);
        }
    }

    saveScore() {
        if (!window.game) return;
        
        const name = this.$playerName?.value?.trim() || '匿名探险者';
        const score = window.game.score;
        const time = window.game.timer.getTime();
        const difficulty = this.currentDifficulty;
        
        const entry = {
            name: name,
            score: score,
            time: time,
            date: new Date().toISOString()
        };
        
        try {
            const key = `minerLeaderboard_${difficulty}`;
            let leaderboard = JSON.parse(localStorage.getItem(key) || '[]');
            leaderboard.push(entry);
            leaderboard.sort((a, b) => b.score - a.score);
            leaderboard = leaderboard.slice(0, 10);
            localStorage.setItem(key, JSON.stringify(leaderboard));
        } catch (e) {
            console.error('Failed to save score:', e);
        }
    }

    loadLeaderboard(difficulty) {
        try {
            const key = `minerLeaderboard_${difficulty}`;
            const leaderboard = JSON.parse(localStorage.getItem(key) || '[]');
            const tbody = document.getElementById('leaderboard-body');
            const noRecords = document.getElementById('no-records');
            
            if (leaderboard.length === 0) {
                if (tbody) tbody.innerHTML = '';
                if (noRecords) noRecords.style.display = 'block';
                return;
            }
            
            if (noRecords) noRecords.style.display = 'none';
            
            if (tbody) {
                tbody.innerHTML = leaderboard.map((entry, index) => `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${entry.name}</td>
                        <td>${entry.score}</td>
                        <td>${entry.time}</td>
                    </tr>
                `).join('');
            }
        } catch (e) {
            console.error('Failed to load leaderboard:', e);
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.menu = new Menu();
});
