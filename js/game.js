const GAME_STATES = {
    IDLE: 'idle',
    PLAYING: 'playing',
    GAMEOVER: 'gameover'
};

class Game {
    constructor() {
        this.state = GAME_STATES.IDLE;
        this.difficulty = 'easy';
        this.board = new Board(9, 9);
        this.timer = new Timer();
        this.health = 3;
        this.score = 0;
        this.items = {
            lamp: 3,
            shield: 2,
            radar: 1
        };
        this.hasShieldActive = false;
        this.lampCells = [];
        this.radarCells = [];
        this.lampTimeout = null;
        this.radarTimeout = null;
        this.trapShuffleInterval = null;
        this.inventory = {
            gold: 0,
            iron: 0,
            trap: 0
        };
        this.collected = {
            gold: 0,
            iron: 0
        };
        this.dugCount = 0;
        this.eventModalShowing = false;
        this.$board = null;
        this.$timer = null;
        this.$score = null;
        this.$lampCount = null;
        this.$shieldCount = null;
        this.$radarCount = null;
        this.$shieldIndicator = null;
        this.$minerPos = null;
        this.$minerStatus = null;
        this.$levelIcon = null;
        this.$levelName = null;
        this.$goldCount = null;
        this.$ironCount = null;
        
        this.initDOM();
        this.bindEvents();
    }

    initDOM() {
        this.$board = document.getElementById('game-board');
        this.$timer = document.getElementById('timer');
        this.$score = document.getElementById('score');
        this.$lampCount = document.getElementById('lamp-count');
        this.$shieldCount = document.getElementById('shield-count');
        this.$radarCount = document.getElementById('radar-count');
        this.$shieldIndicator = document.getElementById('shield-indicator');
        this.$minerPos = document.getElementById('miner-pos');
        this.$minerStatus = document.getElementById('miner-status');
        this.$levelIcon = document.getElementById('level-icon');
        this.$levelName = document.getElementById('level-name');
        this.$goldCount = document.getElementById('gold-count');
        this.$ironCount = document.getElementById('iron-count');
    }

    bindEvents() {
        const self = this;
        
        this.timer.onTick = function(seconds) {
            self.updateTimerDisplay();
        };

        document.addEventListener('keydown', function(e) {
            if (self.state !== GAME_STATES.PLAYING) return;
            if (self.eventModalShowing) return;
            
            const key = e.key.toLowerCase();
            let moved = false;
            
            switch (key) {
                case 'w':
                case 'arrowup':
                    moved = self.moveMiner(-1, 0);
                    break;
                case 's':
                case 'arrowdown':
                    moved = self.moveMiner(1, 0);
                    break;
                case 'a':
                case 'arrowleft':
                    moved = self.moveMiner(0, -1);
                    break;
                case 'd':
                case 'arrowright':
                    moved = self.moveMiner(0, 1);
                    break;
                case '1':
                    self.useItem('lamp');
                    break;
                case '2':
                    self.useItem('shield');
                    break;
                case '3':
                    self.useItem('radar');
                    break;
            }
            
            if (moved) {
                e.preventDefault();
            }
        });
    }

    newGame(difficulty) {
        this.difficulty = difficulty || this.difficulty;
        const config = DIFFICULTIES[this.difficulty];
        
        this.state = GAME_STATES.PLAYING;
        this.board.init(this.difficulty);
        this.timer = new Timer();
        this.timer.onTick = () => { this.updateTimerDisplay(); };
        this.health = 3;
        this.score = 0;
        this.items = { lamp: 3, shield: 2, radar: 1 };
        this.hasShieldActive = false;
        this.inventory = { gold: 0, iron: 0, trap: 0 };
        this.collected = { gold: 0, iron: 0 };
        this.dugCount = 0;
        
        this.clearTimeouts();
        
        if (config.movingTraps) {
            this.startTrapShuffle();
        }
        
        if (this.$levelIcon) {
            this.$levelIcon.textContent = config.icon;
        }
        if (this.$levelName) {
            this.$levelName.textContent = config.name;
        }
        
        this.updateAllDisplays();
        this.render();
        this.timer.start();
    }

    clearTimeouts() {
        if (this.lampTimeout) {
            clearTimeout(this.lampTimeout);
            this.lampTimeout = null;
        }
        if (this.radarTimeout) {
            clearTimeout(this.radarTimeout);
            this.radarTimeout = null;
        }
        if (this.trapShuffleInterval) {
            clearInterval(this.trapShuffleInterval);
            this.trapShuffleInterval = null;
        }
        if (this.lampCells.length > 0) {
            this.board.restoreLampCells(this.lampCells);
            this.lampCells = [];
        }
        if (this.radarCells.length > 0) {
            this.board.restoreRadarCells(this.radarCells);
            this.radarCells = [];
        }
    }

    moveMiner(dr, dc) {
        if (this.state !== GAME_STATES.PLAYING) return false;
        if (this.eventModalShowing) return false;
        
        const newRow = this.board.minerRow + dr;
        const newCol = this.board.minerCol + dc;
        
        if (newRow < 0 || newRow >= this.board.rows || newCol < 0 || newCol >= this.board.cols) {
            this.setEventText('不能走出矿洞边界！');
            return false;
        }
        
        const result = this.board.moveMiner(newRow, newCol);
        
        if (!result.success) {
            this.setEventText(result.message);
            return false;
        }
        
        this.updateMinerDisplay();
        
        if (result.wasHidden) {
            this.dugCount++;
            this.handleCellContent(result.cell);
        }
        
        if (result.isExit) {
            this.handleExit();
            return true;
        }
        
        this.render();
        return true;
    }

    handleExit() {
        const config = DIFFICULTIES[this.difficulty];
        const nextLevel = this.getNextDifficulty(this.difficulty);
        
        if (nextLevel) {
            const nextConfig = DIFFICULTIES[nextLevel];
            this.showExitPopup(nextLevel, nextConfig.name, nextConfig.icon);
        } else {
            this.showVictoryPopup();
        }
    }

    getNextDifficulty(current) {
        switch (current) {
            case 'easy': return 'medium';
            case 'medium': return 'hard';
            case 'hard': return null;
            default: return null;
        }
    }

    showExitPopup(nextLevel, nextName, nextIcon) {
        const modal = document.getElementById('exit-modal');
        const exitTitle = document.getElementById('exit-modal-title');
        const exitText = document.getElementById('exit-modal-text');
        const exitBtn = document.getElementById('btn-exit-next');
        const cancelBtn = document.getElementById('btn-exit-cancel');
        
        if (exitTitle) {
            exitTitle.textContent = '🚪 发现出口！';
        }
        if (exitText) {
            exitText.textContent = '进入下一层：' + nextIcon + ' ' + nextName + '？';
        }
        
        if (modal) modal.classList.add('active');
        this.eventModalShowing = true;
        
        const self = this;
        
        const handleNext = function() {
            if (modal) modal.classList.remove('active');
            self.eventModalShowing = false;
            if (exitBtn) exitBtn.removeEventListener('click', handleNext);
            if (cancelBtn) cancelBtn.removeEventListener('click', handleCancel);
            self.enterNextLevel(nextLevel);
        };
        
        const handleCancel = function() {
            if (modal) modal.classList.remove('active');
            self.eventModalShowing = false;
            if (exitBtn) exitBtn.removeEventListener('click', handleNext);
            if (cancelBtn) cancelBtn.removeEventListener('click', handleCancel);
            self.render();
        };
        
        if (exitBtn) exitBtn.addEventListener('click', handleNext);
        if (cancelBtn) cancelBtn.addEventListener('click', handleCancel);
    }

    showVictoryPopup() {
        const modal = document.getElementById('victory-modal');
        const finalScore = document.getElementById('victory-score');
        const finalTime = document.getElementById('victory-time');
        const playAgainBtn = document.getElementById('btn-victory-again');
        
        if (finalScore) finalScore.textContent = this.score;
        if (finalTime) finalTime.textContent = this.timer.getTime() + ' 秒';
        
        if (modal) modal.classList.add('active');
        this.eventModalShowing = true;
        this.timer.pause();
        
        const self = this;
        const handlePlayAgain = function() {
            if (modal) modal.classList.remove('active');
            self.eventModalShowing = false;
            if (playAgainBtn) playAgainBtn.removeEventListener('click', handlePlayAgain);
            self.newGame('easy');
        };
        
        if (playAgainBtn) playAgainBtn.addEventListener('click', handlePlayAgain);
    }

    enterNextLevel(nextLevel) {
        const config = DIFFICULTIES[nextLevel];
        
        this.difficulty = nextLevel;
        this.state = GAME_STATES.PLAYING;
        this.board.init(this.difficulty);
        
        if (config.movingTraps) {
            this.startTrapShuffle();
        }
        
        if (this.$levelIcon) {
            this.$levelIcon.textContent = config.icon;
        }
        if (this.$levelName) {
            this.$levelName.textContent = config.name;
        }
        
        this.updateAllDisplays();
        this.render();
        this.setEventText('欢迎来到 ' + config.icon + ' ' + config.name + '！');
    }

    startTrapShuffle() {
        const self = this;
        
        if (this.trapShuffleInterval) {
            clearInterval(this.trapShuffleInterval);
        }
        
        this.trapShuffleInterval = setInterval(function() {
            if (self.state === GAME_STATES.PLAYING && !self.eventModalShowing) {
                self.board.shuffleTraps();
                self.render();
                self.setEventText('⚠️ 陷阱正在移动...');
            }
        }, 15000);
    }

    moveToCell(row, col) {
        const dr = row - this.board.minerRow;
        const dc = col - this.board.minerCol;
        
        if (Math.abs(dr) + Math.abs(dc) !== 1) {
            this.setEventText('只能移动到相邻格子！');
            return;
        }
        
        this.moveMiner(dr, dc);
    }

    handleCellContent(cell) {
        const type = cell.type;
        let title = '';
        let text = '';
        let isTrap = false;
        let synthesized = false;
        let synthItem = '';
        
        switch (type) {
            case CELL_TYPE.GOLD:
                this.score += 50;
                this.inventory.gold++;
                this.collected.gold++;
                title = '🥇 发现金矿！';
                text = '挖到了珍贵的金矿！获得 50 分！';
                if (this.$minerStatus) this.$minerStatus.textContent = '挖到金矿！';
                const synthResult = this.trySynthesize();
                if (synthResult.synthesized) {
                    synthesized = true;
                    synthItem = synthResult.item;
                }
                break;
            case CELL_TYPE.IRON:
                this.score += 20;
                this.inventory.iron++;
                this.collected.iron++;
                title = '🥈 发现银矿！';
                text = '挖到了优质银矿！获得 20 分！';
                if (this.$minerStatus) this.$minerStatus.textContent = '挖到银矿！';
                const synthIronResult = this.trySynthesize();
                if (synthIronResult.synthesized) {
                    synthesized = true;
                    synthItem = synthIronResult.item;
                }
                break;
            case CELL_TYPE.TRAP:
                this.inventory.trap++;
                isTrap = true;
                if (this.hasShieldActive) {
                    this.hasShieldActive = false;
                    title = '🛡️ 护盾抵消！';
                    text = '触发了陷阱！幸好护盾保护了你！';
                    if (this.$minerStatus) this.$minerStatus.textContent = '护盾抵消！';
                } else {
                    this.health--;
                    title = '⚠️ 触发陷阱！';
                    text = '踩到陷阱了！生命值 -1！';
                    if (this.$minerStatus) this.$minerStatus.textContent = '触发陷阱！';
                }
                break;
            case CELL_TYPE.EMPTY:
                if (this.$minerStatus) this.$minerStatus.textContent = '继续探索...';
                return;
        }
        
        this.updateAllDisplays();
        
        if (synthesized) {
            if (synthItem === 'lamp') {
                text = '收集的矿石已合成 🔦 探照灯！道具数量 +1';
            } else if (synthItem === 'shield') {
                text = '收集的矿石已合成 🛡️ 护盾！道具数量 +1';
            }
        }
        
        if (type !== CELL_TYPE.EMPTY) {
            this.showEventPopup(title, text);
        }
        
        if (isTrap && !this.hasShieldActive && this.health <= 0) {
            const self = this;
            setTimeout(function() {
                self.gameOver();
            }, 500);
        }
    }

    trySynthesize() {
        if (this.collected.gold >= 3) {
            this.collected.gold -= 3;
            this.items.shield++;
            this.updateItemDisplay();
            this.updateOreDisplay();
            return { synthesized: true, item: 'shield' };
        }
        
        if (this.collected.iron >= 5) {
            this.collected.iron -= 5;
            this.items.lamp++;
            this.updateItemDisplay();
            this.updateOreDisplay();
            return { synthesized: true, item: 'lamp' };
        }
        
        if (this.collected.gold >= 1 && this.collected.iron < 5) {
            const goldAsIron = this.collected.gold * 5;
            const totalIron = goldAsIron + this.collected.iron;
            
            if (totalIron >= 5) {
                let needed = 5 - this.collected.iron;
                const goldNeeded = Math.ceil(needed / 5);
                
                if (this.collected.gold >= goldNeeded) {
                    this.collected.gold -= goldNeeded;
                    this.collected.iron = 0;
                    this.items.lamp++;
                    this.updateItemDisplay();
                    this.updateOreDisplay();
                    return { synthesized: true, item: 'lamp' };
                }
            }
        }
        
        return { synthesized: false };
    }

    updateOreDisplay() {
        if (this.$goldCount) {
            this.$goldCount.textContent = '×' + this.collected.gold;
        }
        if (this.$ironCount) {
            this.$ironCount.textContent = '×' + this.collected.iron;
        }
    }

    useItem(itemType) {
        if (this.state !== GAME_STATES.PLAYING) return;
        if (this.eventModalShowing) return;
        
        switch (itemType) {
            case 'lamp':
                if (this.items.lamp <= 0) {
                    this.setEventText('探照灯已用完！');
                    return;
                }
                this.items.lamp--;
                this.useLamp();
                break;
            case 'shield':
                if (this.items.shield <= 0) {
                    this.setEventText('护盾已用完！');
                    return;
                }
                if (this.hasShieldActive) {
                    this.setEventText('护盾已激活！');
                    return;
                }
                this.items.shield--;
                this.hasShieldActive = true;
                if (this.$shieldIndicator) {
                    this.$shieldIndicator.classList.add('active');
                }
                this.setEventText('🛡️ 护盾已激活，可抵挡下一次陷阱伤害！');
                break;
            case 'radar':
                if (this.items.radar <= 0) {
                    this.setEventText('雷达已用完！');
                    return;
                }
                this.items.radar--;
                this.useRadar();
                break;
        }
        
        this.updateItemDisplay();
        this.render();
    }

    useLamp() {
        if (this.lampCells.length > 0) {
            this.board.restoreLampCells(this.lampCells);
            this.lampCells = [];
        }
        if (this.lampTimeout) {
            clearTimeout(this.lampTimeout);
        }
        
        this.lampCells = this.board.reveal8Around(this.board.minerRow, this.board.minerCol);
        this.setEventText('🔦 探照灯照亮周围 8 格，持续 5 秒！');
        this.render();
        
        const self = this;
        this.lampTimeout = setTimeout(function() {
            self.board.restoreLampCells(self.lampCells);
            self.lampCells = [];
            self.render();
            self.setEventText('探照灯效果结束');
        }, 5000);
    }

    useRadar() {
        if (this.radarCells.length > 0) {
            this.board.restoreRadarCells(this.radarCells);
            this.radarCells = [];
        }
        if (this.radarTimeout) {
            clearTimeout(this.radarTimeout);
        }
        
        this.radarCells = this.board.highlightAllTraps();
        const trapCount = this.radarCells.length;
        this.setEventText('📡 雷达扫描完成！发现 ' + trapCount + ' 个隐藏陷阱，持续 3 秒！');
        this.render();
        
        const self = this;
        this.radarTimeout = setTimeout(function() {
            self.board.restoreRadarCells(self.radarCells);
            self.radarCells = [];
            self.render();
            self.setEventText('雷达效果结束');
        }, 3000);
    }

    showEventPopup(title, text) {
        const modal = document.getElementById('event-modal');
        const titleEl = document.getElementById('event-modal-title');
        const textEl = document.getElementById('event-modal-text');
        const okBtn = document.getElementById('btn-event-ok');
        
        if (titleEl) titleEl.textContent = title;
        if (textEl) textEl.textContent = text;
        if (modal) modal.classList.add('active');
        this.eventModalShowing = true;
        
        const self = this;
        const closeModal = function() {
            if (modal) modal.classList.remove('active');
            self.eventModalShowing = false;
            if (okBtn) okBtn.removeEventListener('click', closeModal);
        };
        
        if (okBtn) okBtn.addEventListener('click', closeModal);
    }

    gameOver() {
        this.state = GAME_STATES.GAMEOVER;
        this.timer.pause();
        this.clearTimeouts();
        
        this.showGameOverModal();
    }

    showGameOverModal() {
        const modal = document.getElementById('gameover-modal');
        const finalScore = document.getElementById('final-score');
        const finalTime = document.getElementById('final-time');
        const finalDug = document.getElementById('final-dug');
        const inventoryList = document.getElementById('inventory-list');
        const playAgainBtn = document.getElementById('btn-play-again');
        
        if (finalScore) finalScore.textContent = this.score;
        if (finalTime) finalTime.textContent = this.timer.getTime() + ' 秒';
        if (finalDug) finalDug.textContent = this.dugCount;
        
        let inventoryHTML = '';
        if (this.inventory.gold > 0) {
            inventoryHTML += '<div class="inv-item"><span class="inv-icon">🥇</span><span>金矿 ×' + this.inventory.gold + '</span></div>';
        }
        if (this.inventory.iron > 0) {
            inventoryHTML += '<div class="inv-item"><span class="inv-icon">🥈</span><span>铁矿 ×' + this.inventory.iron + '</span></div>';
        }
        if (this.inventory.trap > 0) {
            inventoryHTML += '<div class="inv-item"><span class="inv-icon">⚠️</span><span>陷阱 ×' + this.inventory.trap + '</span></div>';
        }
        if (inventoryHTML === '') {
            inventoryHTML = '<div class="inv-empty">这次运气不太好...</div>';
        }
        if (inventoryList) inventoryList.innerHTML = inventoryHTML;
        
        if (modal) modal.classList.add('active');
        
        const self = this;
        const handlePlayAgain = function() {
            if (modal) modal.classList.remove('active');
            if (playAgainBtn) playAgainBtn.removeEventListener('click', handlePlayAgain);
            self.newGame(self.difficulty);
        };
        
        if (playAgainBtn) playAgainBtn.addEventListener('click', handlePlayAgain);
    }

    setEventText(text) {
        const $eventText = document.getElementById('event-text');
        if ($eventText) {
            $eventText.textContent = text;
            $eventText.classList.add('flash');
            setTimeout(function() {
                $eventText.classList.remove('flash');
            }, 1000);
        }
    }

    updateAllDisplays() {
        this.updateTimerDisplay();
        this.updateScoreDisplay();
        this.updateHealthDisplay();
        this.updateItemDisplay();
        this.updateMinerDisplay();
        this.updateOreDisplay();
    }

    updateTimerDisplay() {
        if (this.$timer) {
            const time = this.timer.getTime();
            this.$timer.textContent = String(time).padStart(3, '0');
        }
    }

    updateScoreDisplay() {
        if (this.$score) {
            this.$score.textContent = this.score;
        }
    }

    updateHealthDisplay() {
        for (let i = 1; i <= 3; i++) {
            const segment = document.getElementById('health-' + i);
            if (segment) {
                if (i <= this.health) {
                    segment.classList.add('active');
                } else {
                    segment.classList.remove('active');
                }
            }
        }
    }

    updateItemDisplay() {
        if (this.$lampCount) {
            this.$lampCount.textContent = '×' + this.items.lamp;
        }
        if (this.$shieldCount) {
            this.$shieldCount.textContent = '×' + this.items.shield;
        }
        if (this.$radarCount) {
            this.$radarCount.textContent = '×' + this.items.radar;
        }
        
        const lampSlot = document.getElementById('item-lamp');
        const shieldSlot = document.getElementById('item-shield');
        const radarSlot = document.getElementById('item-radar');
        
        if (lampSlot) {
            lampSlot.classList.toggle('disabled', this.items.lamp <= 0);
        }
        if (shieldSlot) {
            shieldSlot.classList.toggle('disabled', this.items.shield <= 0);
        }
        if (radarSlot) {
            radarSlot.classList.toggle('disabled', this.items.radar <= 0);
        }
        
        if (this.$shieldIndicator) {
            this.$shieldIndicator.classList.toggle('active', this.hasShieldActive);
        }
    }

    updateMinerDisplay() {
        if (this.$minerPos) {
            this.$minerPos.textContent = '位置: (' + this.board.minerRow + ', ' + this.board.minerCol + ')';
        }
    }

    render() {
        if (!this.$board) return;
        
        const config = DIFFICULTIES[this.difficulty];
        const cellSize = Math.min(45, Math.floor(550 / Math.max(config.rows, config.cols)));
        
        this.$board.innerHTML = '';
        this.$board.style.display = 'grid';
        this.$board.style.gridTemplateColumns = 'repeat(' + this.board.cols + ', ' + cellSize + 'px)';
        this.$board.style.gridTemplateRows = 'repeat(' + this.board.rows + ', ' + cellSize + 'px)';
        this.$board.style.gap = '2px';
        this.$board.style.width = 'auto';
        this.$board.style.height = 'auto';
        
        for (let r = 0; r < this.board.rows; r++) {
            for (let c = 0; c < this.board.cols; c++) {
                const cell = this.board.grid[r][c];
                const $cell = document.createElement('div');
                $cell.className = 'cell';
                $cell.dataset.row = r;
                $cell.dataset.col = c;
                $cell.style.width = cellSize + 'px';
                $cell.style.height = cellSize + 'px';
                $cell.style.minWidth = cellSize + 'px';
                $cell.style.minHeight = cellSize + 'px';
                $cell.style.fontSize = Math.max(14, cellSize * 0.5) + 'px';
                $cell.style.display = 'flex';
                $cell.style.alignItems = 'center';
                $cell.style.justifyContent = 'center';
                
                const isMinerHere = (r === this.board.minerRow && c === this.board.minerCol);
                
                if (cell.type === CELL_TYPE.WALL) {
                    $cell.classList.add('wall');
                    $cell.textContent = '🧱';
                } else if (cell.type === CELL_TYPE.EXIT) {
                    $cell.classList.add('exit');
                    $cell.textContent = '🚪';
                } else if (cell.state === CELL_STATE.REVEALED || cell.state === CELL_STATE.LAMP_REVEALED) {
                    $cell.classList.add('revealed');
                    
                    if (cell.type === CELL_TYPE.GOLD) {
                        $cell.classList.add('gold');
                        $cell.textContent = '🥇';
                    } else if (cell.type === CELL_TYPE.IRON) {
                        $cell.classList.add('iron');
                        $cell.textContent = '🥈';
                    } else if (cell.type === CELL_TYPE.TRAP) {
                        $cell.classList.add('trap');
                        $cell.textContent = '⚠️';
                    } else {
                        $cell.classList.add('empty');
                    }
                    
                    if (cell.state === CELL_STATE.LAMP_REVEALED) {
                        $cell.classList.add('lamp-revealed');
                    }
                } else if (cell.state === CELL_STATE.RADAR_HIGHLIGHTED) {
                    $cell.classList.add('radar-highlighted');
                    $cell.textContent = '⚠️';
                } else {
                    $cell.classList.add('hidden');
                }
                
                if (isMinerHere) {
                    $cell.classList.add('miner');
                    $cell.innerHTML = '<span class="miner-icon">🧑‍🌾</span>';
                }
                
                const row = r;
                const col = c;
                const self = this;
                $cell.addEventListener('click', function() {
                    if (self.state !== GAME_STATES.PLAYING) return;
                    if (self.eventModalShowing) return;
                    self.moveToCell(row, col);
                });
                
                this.$board.appendChild($cell);
            }
        }
    }
}

window.addEventListener('DOMContentLoaded', function() {
    window.game = new Game();
});
