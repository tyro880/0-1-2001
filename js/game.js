/**
 * 游戏核心逻辑控制模块
 * 负责游戏状态管理、用户交互、游戏流程控制
 */

// 游戏状态枚举
const GAME_STATE = {
    IDLE: 'idle',           // 空闲/未开始
    PLAYING: 'playing',     // 游戏中
    WON: 'won',             // 已胜利
    LOST: 'lost'            // 已失败
};

// 笑脸表情
const FACE_EMOJIS = {
    NORMAL: '😊',
    WORRIED: '😮',
    WIN: '😎',
    LOSE: '😵'
};

class GameController {
    /**
     * 构造函数
     * @param {string} difficulty - 难度级别
     * @param {object} menuManager - 菜单管理器实例
     */
    constructor(difficulty, menuManager) {
        this.board = new window.Minesweeper.Board(difficulty);
        this.timer = null;
        this.menuManager = menuManager;
        this.state = GAME_STATE.IDLE;
        this.finalTime = 0;
        
        this.initialize();
    }

    /**
     * 初始化游戏控制器
     */
    initialize() {
        this.board.initialize();
        
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            this.timer = new window.Minesweeper.Timer(timerElement);
        }

        this.renderBoard();
        this.updateMineCounter();
        this.updateFace(FACE_EMOJIS.NORMAL);
        this.bindGameEvents();
    }

    /**
     * 渲染游戏棋盘
     */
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

    /**
     * 绑定游戏事件
     */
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
    }

    /**
     * 处理左键按下
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
    handleLeftMouseDown(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state === window.Minesweeper.CELL_STATE.COVERED) {
            this.updateFace(FACE_EMOJIS.WORRIED);
            this.pressCell(row, col);
        }
    }

    /**
     * 处理左键点击
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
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
        }

        const result = this.board.revealCell(row, col);

        if (!result.success) return;

        this.menuManager.playSound('click');

        if (result.isMine) {
            this.gameOver(false, result.cell);
        } else {
            this.revealCells(result.cells);
            
            if (this.board.checkWin()) {
                this.gameOver(true);
            }
        }
    }

    /**
     * 处理右键点击（标记地雷）
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
    handleRightClick(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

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
        }

        const result = this.board.toggleFlag(row, col);

        if (!result.success) return;

        this.menuManager.playSound('flag');
        this.updateCellState(row, col, result.newState);
        this.updateMineCounter();
    }

    /**
     * 处理中键按下（快速揭开准备）
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
    handleMiddleMouseDown(row, col) {
        if (this.state === GAME_STATE.WON || this.state === GAME_STATE.LOST) return;

        const cellData = this.board.getCell(row, col);
        if (!cellData) return;

        if (cellData.state === window.Minesweeper.CELL_STATE.UNCOVERED && cellData.adjacentMines > 0) {
            this.updateFace(FACE_EMOJIS.WORRIED);
            this.highlightChordArea(row, col);
        }
    }

    /**
     * 处理中键释放（快速揭开）
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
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
        }

        const result = this.board.chordReveal(row, col);

        if (!result.success) return;

        this.menuManager.playSound('click');

        if (result.hitMine) {
            this.gameOver(false, result.mineLocation);
        } else {
            this.revealCells(result.cells);
            
            if (this.board.checkWin()) {
                this.gameOver(true);
            }
        }
    }

    /**
     * 高亮快速揭开区域
     * @param {number} row - 中心行号
     * @param {number} col - 中心列号
     */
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

    /**
     * 清除快速揭开高亮
     */
    clearChordHighlight() {
        document.querySelectorAll('.cell.chord-highlight').forEach(cell => {
            cell.classList.remove('chord-highlight');
        });
    }

    /**
     * 按下单个格子（视觉效果）
     * @param {number} row - 行号
     * @param {number} col - 列号
     */
    pressCell(row, col) {
        const cellElement = this.getCellElement(row, col);
        if (cellElement) {
            cellElement.classList.add('chord-highlight');
        }
    }

    /**
     * 揭开多个格子
     * @param {Array} cells - 格子数组
     */
    revealCells(cells) {
        if (!cells || cells.length === 0) return;

        cells.forEach(cell => {
            this.updateCellRevealed(cell.row, cell.col, cell.adjacentMines);
        });
    }

    /**
     * 更新格子为已揭开状态
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @param {number} adjacentMines - 周围地雷数
     */
    updateCellRevealed(row, col, adjacentMines) {
        const cellElement = this.getCellElement(row, col);
        if (!cellElement) return;

        cellElement.classList.add('uncovered');
        cellElement.classList.remove('flagged', 'question');

        if (adjacentMines > 0) {
            cellElement.textContent = adjacentMines;
            cellElement.dataset.count = adjacentMines;
        }
    }

    /**
     * 更新格子状态
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @param {string} state - 新状态
     */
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

    /**
     * 获取格子DOM元素
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {HTMLElement|null} 格子元素
     */
    getCellElement(row, col) {
        return document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    }

    /**
     * 更新剩余雷数计数器
     */
    updateMineCounter() {
        const counter = document.getElementById('mine-counter');
        if (!counter) return;

        let remaining = this.board.getRemainingMines();
        
        if (remaining < 0) {
            remaining = 0;
        }
        
        counter.textContent = remaining.toString().padStart(3, '0');
    }

    /**
     * 更新笑脸表情
     * @param {string} emoji - 表情
     */
    updateFace(emoji) {
        const faceBtn = document.getElementById('face-btn');
        if (faceBtn) {
            faceBtn.textContent = emoji;
        }
    }

    /**
     * 游戏结束
     * @param {boolean} won - 是否胜利
     * @param {object} explodedMine - 爆炸的地雷位置（失败时）
     */
    gameOver(won, explodedMine = null) {
        if (this.timer) {
            this.timer.pause();
            this.finalTime = this.timer.getTime();
        }

        if (won) {
            this.state = GAME_STATE.WON;
            this.updateFace(FACE_EMOJIS.WIN);
            this.menuManager.playSound('win');
            
            setTimeout(() => {
                this.menuManager.showVictoryModal(this.finalTime);
            }, 500);
        } else {
            this.state = GAME_STATE.LOST;
            this.updateFace(FACE_EMOJIS.LOSE);
            this.menuManager.playSound('lose');
            
            this.revealAllMines(explodedMine);
            this.revealWrongFlags();
        }
    }

    /**
     * 显示所有地雷
     * @param {object} explodedMine - 爆炸的地雷位置
     */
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

    /**
     * 显示错误标记的旗帜
     */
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

    /**
     * 停止游戏
     */
    stopGame() {
        if (this.timer) {
            this.timer.pause();
            this.timer.reset();
        }
        this.state = GAME_STATE.IDLE;
    }

    /**
     * 获取最终用时
     * @returns {number} 最终用时（秒）
     */
    getFinalTime() {
        return this.finalTime;
    }
}

// 导出 GameController 类
window.Minesweeper = window.Minesweeper || {};
window.Minesweeper.GameController = GameController;
window.Minesweeper.GAME_STATE = GAME_STATE;
