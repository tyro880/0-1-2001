/**
 * 棋盘生成与管理模块
 * 负责游戏棋盘的创建、数据管理和核心操作
 */

// 定义格子状态枚举
const CELL_STATE = {
    COVERED: 'covered',      // 未揭开
    UNCOVERED: 'uncovered',   // 已揭开
    FLAGGED: 'flagged',       // 已标记地雷
    QUESTION: 'question'      // 问号标记
};

// 难度配置
const DIFFICULTIES = {
    easy: { rows: 9, cols: 9, mines: 10, name: '初级' },
    medium: { rows: 16, cols: 16, mines: 40, name: '中级' },
    hard: { rows: 16, cols: 30, mines: 99, name: '高级' }
};

class Board {
    /**
     * 构造函数
     * @param {string} difficulty - 难度级别 ('easy', 'medium', 'hard')
     */
    constructor(difficulty = 'easy') {
        this.setDifficulty(difficulty);
        this.grid = [];
        this.isFirstClick = true;
        this.minesPlaced = false;
        this.flagCount = 0;
    }

    /**
     * 设置难度
     * @param {string} difficulty - 难度级别
     */
    setDifficulty(difficulty) {
        const config = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
        this.rows = config.rows;
        this.cols = config.cols;
        this.mines = config.mines;
        this.difficulty = difficulty;
        this.difficultyName = config.name;
    }

    /**
     * 获取难度配置
     * @returns {object} 难度配置对象
     */
    getDifficultyConfig() {
        return {
            difficulty: this.difficulty,
            rows: this.rows,
            cols: this.cols,
            mines: this.mines,
            name: this.difficultyName
        };
    }

    /**
     * 初始化棋盘
     * 创建所有格子并设置初始状态
     */
    initialize() {
        this.grid = [];
        this.isFirstClick = true;
        this.minesPlaced = false;
        this.flagCount = 0;

        for (let row = 0; row < this.rows; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.cols; col++) {
                this.grid[row][col] = {
                    row: row,
                    col: col,
                    isMine: false,
                    state: CELL_STATE.COVERED,
                    adjacentMines: 0
                };
            }
        }
    }

    /**
     * 放置地雷（确保首次点击能展开大片空白区）
     * @param {number} firstClickRow - 首次点击的行
     * @param {number} firstClickCol - 首次点击的列
     */
    placeMines(firstClickRow, firstClickCol) {
        if (this.minesPlaced) return;

        let attempts = 0;
        const maxAttempts = 100;

        while (attempts < maxAttempts) {
            for (let row = 0; row < this.rows; row++) {
                for (let col = 0; col < this.cols; col++) {
                    this.grid[row][col].isMine = false;
                    this.grid[row][col].adjacentMines = 0;
                }
            }

            const safeZonePositions = new Set();
            
            const safeRadius = 2;
            for (let dr = -safeRadius; dr <= safeRadius; dr++) {
                for (let dc = -safeRadius; dc <= safeRadius; dc++) {
                    const newRow = firstClickRow + dr;
                    const newCol = firstClickCol + dc;
                    if (this.isValidPosition(newRow, newCol)) {
                        safeZonePositions.add(`${newRow},${newCol}`);
                    }
                }
            }

            const availablePositions = [];
            for (let row = 0; row < this.rows; row++) {
                for (let col = 0; col < this.cols; col++) {
                    if (!safeZonePositions.has(`${row},${col}`)) {
                        availablePositions.push({ row, col });
                    }
                }
            }

            for (let i = availablePositions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [availablePositions[i], availablePositions[j]] = [availablePositions[j], availablePositions[i]];
            }

            for (let i = 0; i < this.mines && i < availablePositions.length; i++) {
                const { row, col } = availablePositions[i];
                this.grid[row][col].isMine = true;
            }

            this.calculateAdjacentMines();

            if (this.grid[firstClickRow][firstClickCol].adjacentMines === 0) {
                this.minesPlaced = true;
                return;
            }

            attempts++;
        }

        this.minesPlaced = true;
    }

    /**
     * 计算每个格子周围的地雷数量
     */
    calculateAdjacentMines() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (!this.grid[row][col].isMine) {
                    this.grid[row][col].adjacentMines = this.countAdjacentMines(row, col);
                }
            }
        }
    }

    /**
     * 计算指定格子周围的地雷数量
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {number} 周围地雷数量
     */
    countAdjacentMines(row, col) {
        let count = 0;
        const neighbors = this.getNeighbors(row, col);
        
        for (const neighbor of neighbors) {
            if (this.grid[neighbor.row][neighbor.col].isMine) {
                count++;
            }
        }
        
        return count;
    }

    /**
     * 获取指定格子的所有相邻格子
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {Array} 相邻格子坐标数组
     */
    getNeighbors(row, col) {
        const neighbors = [];
        
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                
                const newRow = row + dr;
                const newCol = col + dc;
                
                if (this.isValidPosition(newRow, newCol)) {
                    neighbors.push({ row: newRow, col: newCol });
                }
            }
        }
        
        return neighbors;
    }

    /**
     * 检查位置是否有效
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {boolean} 是否有效
     */
    isValidPosition(row, col) {
        return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
    }

    /**
     * 揭开格子
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {object} 结果对象 { success, isMine, cells }
     */
    revealCell(row, col) {
        if (!this.isValidPosition(row, col)) {
            return { success: false };
        }

        const cell = this.grid[row][col];

        if (cell.state !== CELL_STATE.COVERED) {
            return { success: false };
        }

        if (this.isFirstClick) {
            this.placeMines(row, col);
            this.isFirstClick = false;
        }

        if (cell.isMine) {
            cell.state = CELL_STATE.UNCOVERED;
            return { 
                success: true, 
                isMine: true, 
                cell: { row, col }
            };
        }

        const revealedCells = this.floodFillReveal(row, col);
        
        return {
            success: true,
            isMine: false,
            cells: revealedCells
        };
    }

    /**
     * 洪水填充算法揭开空白区域
     * @param {number} startRow - 起始行
     * @param {number} startCol - 起始列
     * @returns {Array} 被揭开的格子数组
     */
    floodFillReveal(startRow, startCol) {
        const revealedCells = [];
        const stack = [{ row: startRow, col: startCol }];

        while (stack.length > 0) {
            const { row, col } = stack.pop();
            
            if (!this.isValidPosition(row, col)) continue;
            
            const cell = this.grid[row][col];
            
            if (cell.state !== CELL_STATE.COVERED) continue;
            if (cell.isMine) continue;

            cell.state = CELL_STATE.UNCOVERED;
            revealedCells.push({
                row,
                col,
                adjacentMines: cell.adjacentMines
            });

            if (cell.adjacentMines === 0) {
                const neighbors = this.getNeighbors(row, col);
                for (const neighbor of neighbors) {
                    const neighborCell = this.grid[neighbor.row][neighbor.col];
                    if (neighborCell.state === CELL_STATE.COVERED && !neighborCell.isMine) {
                        stack.push(neighbor);
                    }
                }
            }
        }

        return revealedCells;
    }

    /**
     * 切换格子标记（旗帜/问号/无）
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {object} 结果对象 { success, newState, flagChange }
     */
    toggleFlag(row, col) {
        if (!this.isValidPosition(row, col)) {
            return { success: false };
        }

        const cell = this.grid[row][col];

        if (cell.state === CELL_STATE.UNCOVERED) {
            return { success: false };
        }

        let flagChange = 0;

        switch (cell.state) {
            case CELL_STATE.COVERED:
                cell.state = CELL_STATE.FLAGGED;
                flagChange = 1;
                this.flagCount++;
                break;
            case CELL_STATE.FLAGGED:
                cell.state = CELL_STATE.QUESTION;
                flagChange = -1;
                this.flagCount--;
                break;
            case CELL_STATE.QUESTION:
                cell.state = CELL_STATE.COVERED;
                break;
        }

        return {
            success: true,
            newState: cell.state,
            flagChange: flagChange
        };
    }

    /**
     * 快速揭开（中键点击/左右键同时点击）
     * 当已标记的旗帜数量等于当前数字时，揭开周围未标记的格子
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {object} 结果对象 { success, cells, hitMine }
     */
    chordReveal(row, col) {
        if (!this.isValidPosition(row, col)) {
            return { success: false };
        }

        const cell = this.grid[row][col];

        if (cell.state !== CELL_STATE.UNCOVERED) {
            return { success: false };
        }

        if (cell.adjacentMines === 0) {
            return { success: false };
        }

        const neighbors = this.getNeighbors(row, col);
        let flaggedCount = 0;

        for (const neighbor of neighbors) {
            const neighborCell = this.grid[neighbor.row][neighbor.col];
            if (neighborCell.state === CELL_STATE.FLAGGED) {
                flaggedCount++;
            }
        }

        if (flaggedCount !== cell.adjacentMines) {
            return { success: false };
        }

        const revealedCells = [];
        let hitMine = false;
        let mineLocation = null;

        for (const neighbor of neighbors) {
            const neighborCell = this.grid[neighbor.row][neighbor.col];
            
            if (neighborCell.state === CELL_STATE.COVERED) {
                if (neighborCell.isMine) {
                    hitMine = true;
                    mineLocation = { row: neighbor.row, col: neighbor.col };
                    neighborCell.state = CELL_STATE.UNCOVERED;
                } else {
                    const result = this.floodFillReveal(neighbor.row, neighbor.col);
                    revealedCells.push(...result);
                }
            }
        }

        return {
            success: true,
            cells: revealedCells,
            hitMine: hitMine,
            mineLocation: mineLocation
        };
    }

    /**
     * 检查游戏是否胜利
     * @returns {boolean} 是否胜利
     */
    checkWin() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                
                if (!cell.isMine && cell.state !== CELL_STATE.UNCOVERED) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * 获取所有地雷位置（游戏结束时显示）
     * @returns {Array} 地雷位置数组
     */
    getAllMines() {
        const mines = [];
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (this.grid[row][col].isMine) {
                    mines.push({
                        row,
                        col,
                        isFlagged: this.grid[row][col].state === CELL_STATE.FLAGGED
                    });
                }
            }
        }
        return mines;
    }

    /**
     * 获取错误标记的地雷位置（即不是地雷但被标记为旗帜的位置）
     * @returns {Array} 错误标记位置数组
     */
    getWrongFlags() {
        const wrongFlags = [];
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                if (cell.state === CELL_STATE.FLAGGED && !cell.isMine) {
                    wrongFlags.push({ row, col });
                }
            }
        }
        return wrongFlags;
    }

    /**
     * 获取剩余雷数
     * @returns {number} 剩余雷数
     */
    getRemainingMines() {
        return this.mines - this.flagCount;
    }

    /**
     * 获取格子状态
     * @param {number} row - 行号
     * @param {number} col - 列号
     * @returns {object|null} 格子对象
     */
    getCell(row, col) {
        if (!this.isValidPosition(row, col)) {
            return null;
        }
        return { ...this.grid[row][col] };
    }

    /**
     * 获取所有难度选项
     * @returns {object} 难度配置对象
     */
    static getDifficulties() {
        return { ...DIFFICULTIES };
    }

    /**
     * 获取格子状态枚举
     * @returns {object} 格子状态枚举
     */
    static getCellStates() {
        return { ...CELL_STATE };
    }
}

// 将 Board 类和常量导出到全局作用域
window.Minesweeper = window.Minesweeper || {};
window.Minesweeper.Board = Board;
window.Minesweeper.DIFFICULTIES = DIFFICULTIES;
window.Minesweeper.CELL_STATE = CELL_STATE;
