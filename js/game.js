/**
 * 游戏核心逻辑控制模块
 * 负责游戏状态管理、用户交互、游戏流程控制
 */

const GAME_STATE = {
    IDLE: 'idle',
    PLAYING: 'playing',
    WON: 'won',
    LOST: 'lost'
};

const FACE_EMOJIS = {
    NORMAL: '😊',
    WORRIED: '😮',
    WIN: '😎',
    LOSE: '😵',
    HURT: '😣'
};

const RANDOM_EVENTS = {
    CAVE_IN: 'cave_in',
    TREASURE: 'treasure',
    GAS_LEAK: 'gas_leak'
};

const ITEMS = {
    LAMP: 'lamp',
    SHIELD: 'shield',
    RADAR: 'radar'
};

class GameController {
    constructor(difficulty, menuManager) {
        this.board = new window.Minesweeper.Board(difficulty);
        this.timer = null;
        this.menuManager = menuManager;
        this.state = GAME_STATE.IDLE;
        this.finalTime = 0;
        
        this.health = 3;
        this.maxHealth = 3;
        this.activeShield = 0;
        
        this.items = {
            lamp: 3,
            shield: 2,
            radar: 1
        };
        
        this.selectedItem = null;
        this.radarActive = false;
        this.radarTimeout = null;
        
        this.uncoveredSafeCount = 0;
        this.lastEventTriggerCount = 0;
        this.gasLeakActive = false;
        this.gasLeakSteps = 0;
        
        this.initialize();
    }

    initialize() {
        this.board.initialize();
        
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            this.timer = new window.Minesweeper.Timer(timerElement);
        }

        this.renderBoard();
        this.updateMineCounter();
        this.updateFace(FACE_EMOJIS.NORMAL);
        this.updateHealthDisplay();
        this.updateItemsDisplay();
        this.updateLevelDisplay();
        this.updateEventText('准备开始探险...');
        this.hideGasStatus();
        this.bindGameEvents();
    }

    updateLevelDisplay() {
        const config = this.board.getDifficultyConfig();
        const levelIcon = document.getElementById('level-icon');
        const levelName = document.getElementById('level-name');
        
        if (levelIcon) {
            switch (config.difficulty) {
                case 'easy':
                    levelIcon.textContent = '🌿';
                    break;
                case 'medium':
                    levelIcon.textContent = '🔥';
                    break;
                case 'hard':
                    levelIcon.textContent = '💀';
                    break;
            }
        }
        
        if (levelName) {
            levelName.textContent = config.name;
        }
    }

    renderBoard() {
        const boardElement = document.getElementById('game-board');
        if (!boardElement) return;

        const config = this.board.getDifficultyConfig();
        
        boardElement.innerHTML = '';
        boardElement.style.gridTemplateRows = `repeat(${config.rows}, 1fr)`;
        boardElement.style.gridTemplateColumns = `repeat(${config.cols}, 1fr)`;

        for (let row = 0; row < config.rows; row++) {
            for (let col = 0; col < config.cols; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = row;
                cell.dataset.col = col;
                boardElement.appendChild(cell);
            }
        }
    }

    bindGameEvents() {
        const boardElement = document.getElementById('game-board');
        if (!boardElement) return;

        boardElement.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });

        boardElement.addEventListener('mousedown', (e) => {
            if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

            const cell = e.target.closest('.cell');
            if (!cell) return;

            const row = parseInt(cell.dataset.row);
            const col = parseInt(cell.dataset.col);

            if (e.button === 0) {
                this.handleLeftMouseDown(row, col);
            } else if (e.button === 1) {
                this.handleMiddleMouseDown(row, col);
            } else if (e.button === 2) {
                this.handleRightClick(row, col);
            }

            if (e.buttons === 3) {
                this.handleMiddleMouseDown(row, col);
            }
        });

        boardElement.addEventListener('mouseup', (e) => {
            if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

            const cell = e.target.closest('.cell');
            if (!cell) return;

            const row = parseInt(cell.dataset.row);
            const col = parseInt(cell.dataset.col);

            if (e.button === 0) {
                this.handleLeftClick(row, col);
            } else if (e.button === 1) {
                this.handleMiddleMouseUp(row, col);
            }

            this.updateFace(FACE_EMOJIS.NORMAL);
            this.clearChordHighlight();
        });

        document.addEventListener('mouseup', () => {
            this.updateFace(FACE_EMOJIS.NORMAL);
            this.clearChordHighlight();
        });

        document.addEventListener('keydown', (e) => {
            if (this.state !== GAME_STATE.PLAYING) return;

            if (e.key === '1') {
                this.useItem(ITEMS.LAMP);
            } else if (e.key === '2') {
                this.useItem(ITEMS.SHIELD);
            } else if (e.key === '3') {
                this.useItem(ITEMS.RADAR);
            }
        });

        document.querySelectorAll('.item-slot').forEach(slot => {
            slot.addEventListener('click', () => {
                const itemType = slot.dataset.item;
                if (itemType) {
                    this.useItem(itemType);
                }
            });
        });
    }

    handleLeftMouseDown(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state === window.Minesweeper.CELL_STATE.COVERED) {
            this.updateFace(FACE_EMOJIS.WORRIED);
            this.pressCell(row, col);
        }
    }

    handleLeftClick(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state !== window.Minesweeper.CELL_STATE.COVERED) {
            return;
        }

        if (this.state === GAME_STATE.IDLE) {
            this.state = GAME_STATE.PLAYING;
            if (this.timer) {
                this.timer.start();
            }
            this.startMineMovement();
        }

        if (this.selectedItem === ITEMS.LAMP) {
            this.executeLamp(row, col);
            this.selectedItem = null;
            this.updateItemSelection();
            return;
        }

        const result = this.board.revealCell(row, col);

        if (!result.success) return;

        this.menuManager.playSound('click');

        if (result.isMine) {
            this.handleMineHit(result.cell);
        } else if (result.isLava) {
            this.handleLavaHit(result.cell);
        } else {
            this.revealCells(result.cells);
            this.checkRandomEvent();
            
            if (this.board.checkWin()) {
                this.gameOver(true);
            }
        }
    }

    handleRightClick(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        if (this.gasLeakActive) {
            this.updateEventText('⚠️ 毒气泄漏中，无法插旗！');
            return;
        }

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state === window.Minesweeper.CELL_STATE.UNCOVERED) {
            return;
        }

        if (this.state === GAME_STATE.IDLE) {
            this.state = GAME_STATE.PLAYING;
            if (this.timer) {
                this.timer.start();
            }
            this.startMineMovement();
        }

        const result = this.board.toggleFlag(row, col);

        if (!result.success) return;

        this.menuManager.playSound('flag');
        this.updateCellState(row, col, result.newState);
        this.updateMineCounter();
    }

    handleMiddleMouseDown(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state === window.Minesweeper.CELL_STATE.UNCOVERED && cellData.adjacentMines > 0) {
            this.updateFace(FACE_EMOJIS.WORRIED);
            this.highlightChordArea(row, col);
        }
    }

    handleMiddleMouseUp(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state !== window.Minesweeper.CELL_STATE.UNCOVERED) {
            return;
        }

        if (cellData.adjacentMines === 0) {
            return;
        }

        if (this.state === GAME_STATE.IDLE) {
            this.state = GAME_STATE.PLAYING;
            if (this.timer) {
                this.timer.start();
            }
            this.startMineMovement();
        }

        const result = this.board.chordReveal(row, col);

        if (!result.success) return;

        this.menuManager.playSound('click');

        if (result.hitMine) {
            this.handleMineHit(result.mineLocation);
        } else if (result.hitLava) {
            this.handleLavaHit(result.lavaLocation);
        } else {
            this.revealCells(result.cells);
            this.checkRandomEvent();
            
            if (this.board.checkWin()) {
                this.gameOver(true);
            }
        }
    }

    highlightChordArea(row, col) {
        const neighbors = this.board.getNeighbors(row, col);
        
        neighbors.forEach(({ row: r, col: c }) => {
            const cellData = this.board.getCell(r, c);
            if (cellData && cellData.state === window.Minesweeper.CELL_STATE.COVERED) {
                const cellElement = this.getCellElement(r, c);
                if (cellElement) {
                    cellElement.classList.add('chord-highlight');
                }
            }
        });
    }

    clearChordHighlight() {
        document.querySelectorAll('.cell.chord-highlight').forEach(cell => {
            cell.classList.remove('chord-highlight');
        });
    }

    pressCell(row, col) {
        const cellElement = this.getCellElement(row, col);
        if (cellElement) {
            cellElement.classList.add('chord-highlight');
        }
    }

    revealCells(cells) {
        if (!cells || cells.length === 0) return;

        cells.forEach(cell => {
            this.updateCellRevealed(cell.row, cell.col, cell.adjacentMines, cell.adjacentLavas);
        });
    }

    updateCellRevealed(row, col, adjacentMines, adjacentLavas) {
        const cellElement = this.getCellElement(row, col);
        if (!cellElement) return;

        cellElement.classList.add('uncovered');
        cellElement.classList.remove('flagged', 'question');

        const totalHazards = adjacentMines + adjacentLavas;
        if (totalHazards > 0) {
            cellElement.textContent = totalHazards;
            cellElement.dataset.count = totalHazards;
        }
    }

    updateCellState(row, col, state) {
        const cellElement = this.getCellElement(row, col);
        if (!cellElement) return;

        cellElement.classList.remove('uncovered', 'flagged', 'question');

        switch (state) {
            case window.Minesweeper.CELL_STATE.FLAGGED:
                cellElement.classList.add('flagged');
                break;
            case window.Minesweeper.CELL_STATE.QUESTION:
                cellElement.classList.add('question');
                cellElement.textContent = '?';
                break;
            case window.Minesweeper.CELL_STATE.COVERED:
                cellElement.textContent = '';
                break;
        }
    }

    getCellElement(row, col) {
        return document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    }

    updateMineCounter() {
        const counter = document.getElementById('mine-counter');
        if (!counter) return;

        let remaining = this.board.getRemainingMines();
        
        if (remaining < 0) {
            remaining = 0;
        }
        
        counter.textContent = remaining.toString().padStart(3, '0');
    }

    updateFace(emoji) {
        const faceBtn = document.getElementById('face-btn');
        if (faceBtn) {
            faceBtn.textContent = emoji;
        }
    }

    updateHealthDisplay() {
        for (let i = 1; i <= this.maxHealth; i++) {
            const segment = document.getElementById(`health-${i}`);
            if (segment) {
                if (i <= this.health) {
                    segment.classList.add('active');
                } else {
                    segment.classList.remove('active');
                }
            }
        }

        const shieldIndicator = document.getElementById('shield-indicator');
        if (shieldIndicator) {
            if (this.activeShield > 0) {
                shieldIndicator.classList.add('active');
            } else {
                shieldIndicator.classList.remove('active');
            }
        }
    }

    updateItemsDisplay() {
        const lampCount = document.getElementById('lamp-count');
        const shieldCount = document.getElementById('shield-count');
        const radarCount = document.getElementById('radar-count');

        if (lampCount) lampCount.textContent = `×${this.items.lamp}`;
        if (shieldCount) shieldCount.textContent = `×${this.items.shield}`;
        if (radarCount) radarCount.textContent = `×${this.items.radar}`;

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
    }

    updateItemSelection() {
        document.querySelectorAll('.item-slot').forEach(slot => {
            slot.classList.remove('selected');
            if (this.selectedItem && slot.dataset.item === this.selectedItem) {
                slot.classList.add('selected');
            }
        });
    }

    updateEventText(text) {
        const eventText = document.getElementById('event-text');
        if (eventText) {
            eventText.textContent = text;
            eventText.classList.add('event-flash');
            setTimeout(() => {
                eventText.classList.remove('event-flash');
            }, 500);
        }
    }

    showGasStatus(steps) {
        const gasStatus = document.getElementById('gas-status');
        const gasCountdown = document.getElementById('gas-countdown');
        
        if (gasStatus) {
            gasStatus.style.display = 'flex';
        }
        if (gasCountdown) {
            gasCountdown.textContent = steps;
        }
    }

    hideGasStatus() {
        const gasStatus = document.getElementById('gas-status');
        if (gasStatus) {
            gasStatus.style.display = 'none';
        }
    }

    useItem(itemType) {
        if (this.state !== GAME_STATE.PLAYING) return;
        if (this.items[itemType] <= 0) return;

        if (itemType === ITEMS.LAMP) {
            if (this.selectedItem === ITEMS.LAMP) {
                this.selectedItem = null;
                this.updateEventText('取消使用探照灯');
            } else {
                this.selectedItem = ITEMS.LAMP;
                this.updateEventText('🔦 选择一个格子使用探照灯');
            }
            this.updateItemSelection();
        } else if (itemType === ITEMS.SHIELD) {
            this.executeShield();
        } else if (itemType === ITEMS.RADAR) {
            this.executeRadar();
        }
    }

    executeLamp(row, col) {
        if (this.items.lamp <= 0) return;

        this.items.lamp--;
        this.updateItemsDisplay();
        this.updateEventText('🔦 探照灯揭示了周围区域！');
        this.menuManager.playSound('click');

        const result = this.board.reveal3x3Area(row, col);

        if (result.isMine) {
            this.handleMineHit(result.cell);
        } else if (result.isLava) {
            this.handleLavaHit(result.cell);
        } else {
            this.revealCells(result.cells);
            this.checkRandomEvent();
            
            if (this.board.checkWin()) {
                this.gameOver(true);
            }
        }
    }

    executeShield() {
        if (this.items.shield <= 0) return;

        this.items.shield--;
        this.activeShield++;
        this.updateItemsDisplay();
        this.updateHealthDisplay();
        this.updateEventText('🛡️ 护盾已激活！可抵御一次伤害');
        this.menuManager.playSound('flag');
    }

    executeRadar() {
        if (this.items.radar <= 0) return;

        this.items.radar--;
        this.updateItemsDisplay();
        this.updateEventText('📡 雷达扫描中...所有地雷位置显示 3 秒');
        this.menuManager.playSound('click');

        this.radarActive = true;
        this.showAllMinesHighlight();

        const boardContainer = document.querySelector('.board-container');
        if (boardContainer) {
            boardContainer.classList.add('radar-scanning');
        }

        if (this.radarTimeout) {
            clearTimeout(this.radarTimeout);
        }

        this.radarTimeout = setTimeout(() => {
            this.radarActive = false;
            this.hideAllMinesHighlight();
            if (boardContainer) {
                boardContainer.classList.remove('radar-scanning');
            }
            this.updateEventText('雷达扫描结束');
        }, 3000);
    }

    showAllMinesHighlight() {
        const mines = this.board.getAllMines();
        mines.forEach(mine => {
            const cellElement = this.getCellElement(mine.row, mine.col);
            if (cellElement) {
                cellElement.classList.add('radar-highlight');
            }
        });
    }

    hideAllMinesHighlight() {
        document.querySelectorAll('.cell.radar-highlight').forEach(cell => {
            cell.classList.remove('radar-highlight');
        });
    }

    handleMineHit(location) {
        if (this.activeShield > 0) {
            this.activeShield--;
            this.updateHealthDisplay();
            this.updateEventText('🛡️ 护盾抵御了地雷伤害！');
            this.updateFace(FACE_EMOJIS.HURT);
            setTimeout(() => this.updateFace(FACE_EMOJIS.NORMAL), 500);
            this.menuManager.playSound('flag');
            return;
        }

        this.health--;
        this.animateHealthLoss();
        this.updateHealthDisplay();
        this.updateEventText(`💥 踩到地雷！剩余 ${this.health} 格生命值`);
        this.updateFace(FACE_EMOJIS.HURT);
        this.menuManager.playSound('lose');

        if (this.health <= 0) {
            this.gameOver(false, location);
        } else {
            setTimeout(() => this.updateFace(FACE_EMOJIS.NORMAL), 500);
        }
    }

    handleLavaHit(location) {
        if (this.activeShield > 0) {
            this.activeShield--;
            this.updateHealthDisplay();
            this.updateEventText('🛡️ 护盾抵御了岩浆伤害！');
            this.updateFace(FACE_EMOJIS.HURT);
            setTimeout(() => this.updateFace(FACE_EMOJIS.NORMAL), 500);
            this.menuManager.playSound('flag');
            return;
        }

        this.health--;
        this.animateHealthLoss();
        this.updateHealthDisplay();
        this.updateEventText(`🔥 踩到岩浆！剩余 ${this.health} 格生命值`);
        this.updateFace(FACE_EMOJIS.HURT);
        this.menuManager.playSound('lose');

        const cellElement = this.getCellElement(location.row, location.col);
        if (cellElement) {
            cellElement.classList.add('uncovered', 'lava');
            cellElement.textContent = '🔥';
        }

        if (this.health <= 0) {
            this.gameOver(false, location);
        } else {
            setTimeout(() => this.updateFace(FACE_EMOJIS.NORMAL), 500);
        }
    }

    animateHealthLoss() {
        const lostHealth = this.health + 1;
        const segment = document.getElementById(`health-${lostHealth}`);
        if (segment) {
            segment.classList.add('losing');
            setTimeout(() => {
                segment.classList.remove('losing');
            }, 500);
        }
    }

    checkRandomEvent() {
        const currentCount = this.board.getUncoveredSafeCount();
        const eventsTriggered = Math.floor(currentCount / 10);
        const lastEventsTriggered = Math.floor(this.lastEventTriggerCount / 10);

        if (eventsTriggered > lastEventsTriggered) {
            this.lastEventTriggerCount = currentCount;
            this.triggerRandomEvent();
        }
    }

    triggerRandomEvent() {
        const events = [RANDOM_EVENTS.CAVE_IN, RANDOM_EVENTS.TREASURE, RANDOM_EVENTS.GAS_LEAK];
        const randomEvent = events[Math.floor(Math.random() * events.length)];

        this.showEventModal(randomEvent);
    }

    showEventModal(eventType) {
        const modal = document.getElementById('event-modal');
        const title = document.getElementById('event-modal-title');
        const text = document.getElementById('event-modal-text');
        const okBtn = document.getElementById('btn-event-ok');

        if (!modal || !title || !text) return;

        switch (eventType) {
            case RANDOM_EVENTS.CAVE_IN:
                title.textContent = '⛰️ 矿洞坍塌！';
                text.textContent = '矿洞发生坍塌，随机封锁了 5 个未揭开的格子。如果被封锁的格子包含地雷，已自动标记。';
                break;
            case RANDOM_EVENTS.TREASURE:
                const choice = Math.random() > 0.5 ? 'time' : 'lamp';
                if (choice === 'time' && this.timer) {
                    const currentTime = this.timer.getTime();
                    this.timer.setTime(Math.max(0, currentTime - 30));
                    title.textContent = '💎 宝藏发现！';
                    text.textContent = '你发现了一个古老的计时装置！游戏时间减少 30 秒。';
                } else {
                    this.items.lamp++;
                    this.updateItemsDisplay();
                    title.textContent = '💎 宝藏发现！';
                    text.textContent = '你发现了一个探照灯！道具数量 +1。';
                }
                break;
            case RANDOM_EVENTS.GAS_LEAK:
                this.gasLeakActive = true;
                this.gasLeakSteps = 5;
                this.showGasStatus(this.gasLeakSteps);
                title.textContent = '☠️ 毒气泄漏！';
                text.textContent = '矿洞发生毒气泄漏！在接下来的 5 步操作内，你将无法进行插旗标记。';
                break;
        }

        if (okBtn) {
            okBtn.onclick = () => {
                modal.classList.remove('active');
                this.executeEvent(eventType);
            };
        }

        modal.classList.add('active');
    }

    executeEvent(eventType) {
        if (eventType === RANDOM_EVENTS.CAVE_IN) {
            const result = this.board.blockCells(5);
            this.renderBlockedCells(result.blockedCells, result.autoFlaggedCells);
            this.updateEventText(`⛰️ ${result.blockedCells.length} 个格子被封锁`);
        } else if (eventType === RANDOM_EVENTS.GAS_LEAK) {
            this.updateEventText('☠️ 毒气泄漏中... 无法插旗');
        }
    }

    renderBlockedCells(blockedCells, autoFlaggedCells) {
        blockedCells.forEach(({ row, col }) => {
            const cellElement = this.getCellElement(row, col);
            if (cellElement) {
                cellElement.classList.add('blocked');
            }
        });

        autoFlaggedCells.forEach(({ row, col }) => {
            const cellElement = this.getCellElement(row, col);
            if (cellElement) {
                cellElement.classList.add('flagged');
            }
        });
    }

    decrementGasSteps() {
        if (!this.gasLeakActive) return;

        this.gasLeakSteps--;
        const gasCountdown = document.getElementById('gas-countdown');
        if (gasCountdown) {
            gasCountdown.textContent = this.gasLeakSteps;
        }

        if (this.gasLeakSteps <= 0) {
            this.gasLeakActive = false;
            this.hideGasStatus();
            this.updateEventText('毒气已消散，可以正常插旗了');
        }
    }

    startMineMovement() {
        const config = this.board.getDifficultyConfig();
        if (!config.moveMines) return;

        this.board.startMineMovement(() => {
            this.updateEventText('⚠️ 地雷正在移动！小心！');
            this.refreshBoardDisplay();
            if (this.radarActive) {
                this.hideAllMinesHighlight();
                this.showAllMinesHighlight();
            }
        });
    }

    refreshBoardDisplay() {
        for (let row = 0; row < this.board.rows; row++) {
            for (let col = 0; col < this.board.cols; col++) {
                const cellData = this.board.getCell(row, col);
                const cellElement = this.getCellElement(row, col);
                
                if (!cellElement) continue;

                if (cellData.state === window.Minesweeper.CELL_STATE.UNCOVERED && !cellData.isMine && !cellData.isLava) {
                    const totalHazards = cellData.adjacentMines + cellData.adjacentLavas;
                    if (totalHazards > 0) {
                        cellElement.textContent = totalHazards;
                        cellElement.dataset.count = totalHazards;
                    }
                }
            }
        }
    }

    gameOver(won, explodedLocation = null) {
        this.board.stopMineMovement();

        if (this.timer) {
            this.timer.pause();
            this.finalTime = this.timer.getTime();
        }

        if (won) {
            this.state = GAME_STATE.WON;
            this.updateFace(FACE_EMOJIS.WIN);
            this.menuManager.playSound('win');
            this.updateEventText('🎉 探险成功！');
            
            setTimeout(() => {
                this.menuManager.showVictoryModal(this.finalTime);
            }, 500);
        } else {
            this.state = GAME_STATE.LOST;
            this.updateFace(FACE_EMOJIS.LOSE);
            this.menuManager.playSound('lose');
            this.updateEventText('💀 探险失败...');
            
            this.revealAllMines(explodedLocation);
            this.revealWrongFlags();
        }
    }

    revealAllMines(explodedMine) {
        const mines = this.board.getAllMines();

        mines.forEach(mine => {
            const cellElement = this.getCellElement(mine.row, mine.col);
            if (!cellElement) return;

            cellElement.classList.add('uncovered');
            
            if (explodedMine && mine.row === explodedMine.row && mine.col === explodedMine.col) {
                cellElement.classList.add('exploded');
                cellElement.textContent = '💣';
            } else if (!mine.isFlagged) {
                cellElement.textContent = '💣';
            }
        });
    }

    revealWrongFlags() {
        const wrongFlags = this.board.getWrongFlags();

        wrongFlags.forEach(({ row, col }) => {
            const cellElement = this.getCellElement(row, col);
            if (cellElement) {
                cellElement.textContent = '❌';
                cellElement.classList.add('uncovered');
            }
        });
    }

    stopGame() {
        this.board.stopMineMovement();
        if (this.radarTimeout) {
            clearTimeout(this.radarTimeout);
            this.radarTimeout = null;
        }
        if (this.timer) {
            this.timer.pause();
            this.timer.reset();
        }
        this.state = GAME_STATE.IDLE;
    }

    getFinalTime() {
        return this.finalTime;
    }
}

window.Minesweeper = window.Minesweeper || {};
window.Minesweeper.GameController = GameController;
window.Minesweeper.GAME_STATE = GAME_STATE;
window.Minesweeper.RANDOM_EVENTS = RANDOM_EVENTS;
window.Minesweeper.ITEMS = ITEMS;
