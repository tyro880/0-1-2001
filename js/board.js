/**
 * 棋盘生成与管理模块
 * 负责游戏棋盘的创建、数据管理和核心操作
 */

const CELL_STATE = {
    COVERED: 'covered',
    UNCOVERED: 'uncovered',
    FLAGGED: 'flagged',
    QUESTION: 'question',
    BLOCKED: 'blocked'
};

const CELL_TYPE = {
    NORMAL: 'normal',
    MINE: 'mine',
    LAVA: 'lava'
};

const DIFFICULTIES = {
    easy: { rows: 9, cols: 9, mines: 10, name: '浅层矿洞', lavaCount: 0, moveMines: false },
    medium: { rows: 16, cols: 16, mines: 40, name: '中层矿洞', lavaCount: 8, moveMines: false },
    hard: { rows: 16, cols: 30, mines: 99, name: '深层矿洞', lavaCount: 15, moveMines: true }
};

class Board {
    constructor(difficulty = 'easy') {
        this.setDifficulty(difficulty);
        this.grid = [];
        this.isFirstClick = true;
        this.minesPlaced = false;
        this.flagCount = 0;
        this.lavaPositions = [];
        this.moveInterval = null;
    }

    setDifficulty(difficulty) {
        const config = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
        this.rows = config.rows;
        this.cols = config.cols;
        this.mines = config.mines;
        this.difficulty = difficulty;
        this.difficultyName = config.name;
        this.lavaCount = config.lavaCount;
        this.moveMines = config.moveMines;
    }

    getDifficultyConfig() {
        return {
            difficulty: this.difficulty,
            rows: this.rows,
            cols: this.cols,
            mines: this.mines,
            name: this.difficultyName,
            lavaCount: this.lavaCount,
            moveMines: this.moveMines
        };
    }

    initialize() {
        this.grid = [];
        this.isFirstClick = true;
        this.minesPlaced = false;
        this.flagCount = 0;
        this.lavaPositions = [];
        
        if (this.moveInterval) {
            clearInterval(this.moveInterval);
            this.moveInterval = null;
        }

        for (let row = 0; row < this.rows; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.cols; col++) {
                this.grid[row][col] = {
                    row: row,
                    col: col,
                    isMine: false,
                    isLava: false,
                    isBlocked: false,
                    state: CELL_STATE.COVERED,
                    adjacentMines: 0,
                    adjacentLavas: 0
                };
            }
        }
    }

    placeLavas(firstClickRow, firstClickCol) {
        if (this.lavaCount === 0) return;
        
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
                const key = `${row},${col}`;
                if (!safeZonePositions.has(key) && !this.grid[row][col].isMine) {
                    availablePositions.push({ row, col });
                }
            }
        }

        for (let i = availablePositions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availablePositions[i], availablePositions[j]] = [availablePositions[j], availablePositions[i]];
        }

        this.lavaPositions = [];
        for (let i = 0; i < this.lavaCount && i < availablePositions.length; i++) {
            const { row, col } = availablePositions[i];
            this.grid[row][col].isLava = true;
            this.lavaPositions.push({ row, col });
        }

        this.calculateAdjacentLavas();
    }

    calculateAdjacentLavas() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (!this.grid[row][col].isLava) {
                    this.grid[row][col].adjacentLavas = this.countAdjacentLavas(row, col);
                }
            }
        }
    }

    countAdjacentLavas(row, col) {
        let count = 0;
        const neighbors = this.getNeighbors(row, col);
        
        for (const neighbor of neighbors) {
            if (this.grid[neighbor.row][neighbor.col].isLava) {
                count++;
            }
        }
        
        return count;
    }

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
                    if (!safeZonePositions.has(`${row},${col}`) && !this.grid[row][col].isLava) {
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

    startMineMovement(callback) {
        if (!this.moveMines || this.moveInterval) return;
        
        this.moveInterval = setInterval(() => {
            this.moveAllMines();
            if (callback && typeof callback === 'function') {
                callback();
            }
        }, 10000);
    }

    stopMineMovement() {
        if (this.moveInterval) {
            clearInterval(this.moveInterval);
            this.moveInterval = null;
        }
    }

    moveAllMines() {
        const minePositions = [];
        const emptyPositions = [];

        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                if (cell.isMine) {
                    minePositions.push({ row, col });
                } else if (!cell.isLava && cell.state === CELL_STATE.COVERED && !cell.isBlocked) {
                    emptyPositions.push({ row, col });
                }
            }
        }

        if (emptyPositions.length === 0) return;

        for (let i = emptyPositions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [emptyPositions[i], emptyPositions[j]] = [emptyPositions[j], emptyPositions[i]];
        }

        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                this.grid[row][col].isMine = false;
            }
        }

        let placeIndex = 0;
        for (let i = 0; i < minePositions.length && placeIndex < emptyPositions.length; i++) {
            const { row, col } = emptyPositions[placeIndex];
            this.grid[row][col].isMine = true;
            placeIndex++;
        }

        this.calculateAdjacentMines();
    }

    calculateAdjacentMines() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (!this.grid[row][col].isMine) {
                    this.grid[row][col].adjacentMines = this.countAdjacentMines(row, col);
                }
            }
        }
    }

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

    isValidPosition(row, col) {
        return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
    }

    revealCell(row, col) {
        if (!this.isValidPosition(row, col)) {
            return { success: false };
        }

        const cell = this.grid[row][col];

        if (cell.state !== CELL_STATE.COVERED || cell.isBlocked) {
            return { success: false };
        }

        if (this.isFirstClick) {
            this.placeMines(row, col);
            this.placeLavas(row, col);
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

        if (cell.isLava) {
            cell.state = CELL_STATE.UNCOVERED;
            return {
                success: true,
                isLava: true,
                cell: { row, col }
            };
        }

        const revealedCells = this.floodFillReveal(row, col);
        
        return {
            success: true,
            isMine: false,
            isLava: false,
            cells: revealedCells
        };
    }

    floodFillReveal(startRow, startCol) {
        const revealedCells = [];
        const stack = [{ row: startRow, col: startCol }];

        while (stack.length > 0) {
            const { row, col } = stack.pop();
            
            if (!this.isValidPosition(row, col)) continue;
            
            const cell = this.grid[row][col];
            
            if (cell.state !== CELL_STATE.COVERED) continue;
            if (cell.isMine || cell.isLava) continue;

            cell.state = CELL_STATE.UNCOVERED;
            revealedCells.push({
                row,
                col,
                adjacentMines: cell.adjacentMines,
                adjacentLavas: cell.adjacentLavas
            });

            if (cell.adjacentMines === 0 && cell.adjacentLavas === 0) {
                const neighbors = this.getNeighbors(row, col);
                for (const neighbor of neighbors) {
                    const neighborCell = this.grid[neighbor.row][neighbor.col];
                    if (neighborCell.state === CELL_STATE.COVERED && 
                        !neighborCell.isMine && 
                        !neighborCell.isLava &&
                        !neighborCell.isBlocked) {
                        stack.push(neighbor);
                    }
                }
            }
        }

        return revealedCells;
    }

    toggleFlag(row, col) {
        if (!this.isValidPosition(row, col)) {
            return { success: false };
        }

        const cell = this.grid[row][col];

        if (cell.state === CELL_STATE.UNCOVERED || cell.isBlocked) {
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
        let hitLava = false;
        let lavaLocation = null;

        for (const neighbor of neighbors) {
            const neighborCell = this.grid[neighbor.row][neighbor.col];
            
            if (neighborCell.state === CELL_STATE.COVERED && !neighborCell.isBlocked) {
                if (neighborCell.isMine) {
                    hitMine = true;
                    mineLocation = { row: neighbor.row, col: neighbor.col };
                    neighborCell.state = CELL_STATE.UNCOVERED;
                } else if (neighborCell.isLava) {
                    hitLava = true;
                    lavaLocation = { row: neighbor.row, col: neighbor.col };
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
            mineLocation: mineLocation,
            hitLava: hitLava,
            lavaLocation: lavaLocation
        };
    }

    checkWin() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                
                if (!cell.isMine && !cell.isLava && !cell.isBlocked && cell.state !== CELL_STATE.UNCOVERED) {
                    return false;
                }
            }
        }
        return true;
    }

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

    getAllLavas() {
        return [...this.lavaPositions];
    }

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

    getRemainingMines() {
        return this.mines - this.flagCount;
    }

    getCell(row, col) {
        if (!this.isValidPosition(row, col)) {
            return null;
        }
        return { ...this.grid[row][col] };
    }

    blockCells(count = 5) {
        const availableCells = [];
        
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                if (cell.state === CELL_STATE.COVERED && !cell.isBlocked) {
                    availableCells.push({ row, col });
                }
            }
        }

        for (let i = availableCells.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availableCells[i], availableCells[j]] = [availableCells[j], availableCells[i]];
        }

        const blockedCells = [];
        const autoFlaggedCells = [];

        for (let i = 0; i < count && i < availableCells.length; i++) {
            const { row, col } = availableCells[i];
            this.grid[row][col].isBlocked = true;
            this.grid[row][col].state = CELL_STATE.BLOCKED;
            blockedCells.push({ row, col });

            if (this.grid[row][col].isMine) {
                autoFlaggedCells.push({ row, col });
            }
        }

        return {
            blockedCells,
            autoFlaggedCells
        };
    }

    getUncoveredSafeCount() {
        let count = 0;
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const cell = this.grid[row][col];
                if (cell.state === CELL_STATE.UNCOVERED && !cell.isMine && !cell.isLava) {
                    count++;
                }
            }
        }
        return count;
    }

    reveal3x3Area(centerRow, centerCol) {
        const revealedCells = [];
        const hitMine = false;
        const mineLocation = null;
        const hitLava = false;
        const lavaLocation = null;

        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const row = centerRow + dr;
                const col = centerCol + dc;

                if (!this.isValidPosition(row, col)) continue;

                const cell = this.grid[row][col];
                
                if (cell.state === CELL_STATE.COVERED && !cell.isBlocked) {
                    if (cell.isMine) {
                        cell.state = CELL_STATE.UNCOVERED;
                        return {
                            success: true,
                            isMine: true,
                            cell: { row, col },
                            cells: []
                        };
                    } else if (cell.isLava) {
                        cell.state = CELL_STATE.UNCOVERED;
                        return {
                            success: true,
                            isLava: true,
                            cell: { row, col },
                            cells: []
                        };
                    } else {
                        const result = this.floodFillReveal(row, col);
                        revealedCells.push(...result);
                    }
                }
            }
        }

        return {
            success: true,
            isMine: false,
            isLava: false,
            cells: revealedCells
        };
    }

    static getDifficulties() {
        return { ...DIFFICULTIES };
    }

    static getCellStates() {
        return { ...CELL_STATE };
    }

    static getCellTypes() {
        return { ...CELL_TYPE };
    }
}

window.Minesweeper = window.Minesweeper || {};
window.Minesweeper.Board = Board;
window.Minesweeper.DIFFICULTIES = DIFFICULTIES;
window.Minesweeper.CELL_STATE = CELL_STATE;
window.Minesweeper.CELL_TYPE = CELL_TYPE;
