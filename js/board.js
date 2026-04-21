const CELL_TYPE = {
    GOLD: 'gold',
    IRON: 'iron',
    TRAP: 'trap',
    EMPTY: 'empty',
    WALL: 'wall',
    EXIT: 'exit'
};

const CELL_STATE = {
    HIDDEN: 'hidden',
    REVEALED: 'revealed',
    LAMP_REVEALED: 'lamp_revealed',
    RADAR_HIGHLIGHTED: 'radar_highlighted'
};

const DIFFICULTIES = {
    easy: {
        rows: 9,
        cols: 9,
        name: '浅层矿洞',
        icon: '🌿',
        goldCount: 5,
        ironCount: 15,
        trapCount: 6,
        wallRatio: 0.20,
        movingTraps: false,
        level: 1
    },
    medium: {
        rows: 12,
        cols: 12,
        name: '中层矿洞',
        icon: '🔥',
        goldCount: 10,
        ironCount: 30,
        trapCount: 15,
        wallRatio: 0.30,
        movingTraps: false,
        level: 2
    },
    hard: {
        rows: 16,
        cols: 16,
        name: '深层矿洞',
        icon: '💀',
        goldCount: 15,
        ironCount: 45,
        trapCount: 35,
        wallRatio: 0.25,
        movingTraps: true,
        level: 3
    }
};

class Board {
    constructor(rows, cols) {
        this.rows = rows;
        this.cols = cols;
        this.grid = [];
        this.minerRow = 0;
        this.minerCol = 0;
    }

    init(difficulty) {
        const config = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
        this.rows = config.rows;
        this.cols = config.cols;
        this.minerRow = 0;
        this.minerCol = 0;
        
        this.grid = [];
        for (let r = 0; r < this.rows; r++) {
            const row = [];
            for (let c = 0; c < this.cols; c++) {
                row.push({
                    type: CELL_TYPE.EMPTY,
                    state: CELL_STATE.HIDDEN,
                    row: r,
                    col: c
                });
            }
            this.grid.push(row);
        }

        this.placeWalls(config.wallRatio);
        this.placeItems(config.goldCount, CELL_TYPE.GOLD);
        this.placeItems(config.ironCount, CELL_TYPE.IRON);
        this.placeItems(config.trapCount, CELL_TYPE.TRAP);
        this.placeExit();

        this.grid[0][0].type = CELL_TYPE.EMPTY;
        this.grid[0][0].state = CELL_STATE.REVEALED;
        
        this.validatePathAndFix();
    }

    placeWalls(ratio) {
        const totalCells = this.rows * this.cols;
        const wallCount = Math.floor(totalCells * ratio);
        let placed = 0;
        let attempts = 0;
        
        while (placed < wallCount && attempts < 10000) {
            const r = Math.floor(Math.random() * this.rows);
            const c = Math.floor(Math.random() * this.cols);
            
            if (this.isValidWallPosition(r, c)) {
                this.grid[r][c].type = CELL_TYPE.WALL;
                this.grid[r][c].state = CELL_STATE.REVEALED;
                placed++;
            }
            attempts++;
        }
    }

    isValidWallPosition(r, c) {
        if (r === 0 && c === 0) return false;
        if (this.grid[r][c].type !== CELL_TYPE.EMPTY) return false;
        
        if (r === 0 && c === 1) return false;
        if (r === 1 && c === 0) return false;
        
        return true;
    }

    placeExit() {
        let placed = false;
        let attempts = 0;
        const maxAttempts = 10000;
        
        while (!placed && attempts < maxAttempts) {
            const r = Math.floor(Math.random() * this.rows);
            const c = Math.floor(Math.random() * this.cols);
            
            if (this.isValidExitPosition(r, c)) {
                this.grid[r][c].type = CELL_TYPE.EXIT;
                this.grid[r][c].state = CELL_STATE.REVEALED;
                placed = true;
            }
            attempts++;
        }
        
        if (!placed) {
            const corners = [
                [this.rows - 1, this.cols - 1],
                [this.rows - 1, 0],
                [0, this.cols - 1]
            ];
            for (const [r, c] of corners) {
                if (this.grid[r][c].type === CELL_TYPE.EMPTY || this.grid[r][c].type === CELL_TYPE.WALL) {
                    this.grid[r][c].type = CELL_TYPE.EXIT;
                    this.grid[r][c].state = CELL_STATE.REVEALED;
                    break;
                }
            }
        }
    }

    isValidExitPosition(r, c) {
        if (r === 0 && c === 0) return false;
        if (this.grid[r][c].type === CELL_TYPE.WALL) return false;
        if (this.grid[r][c].type === CELL_TYPE.EXIT) return false;
        
        const distanceFromStart = Math.abs(r) + Math.abs(c);
        if (distanceFromStart < 3) return false;
        
        return true;
    }

    placeItems(count, type) {
        let placed = 0;
        let attempts = 0;
        while (placed < count && attempts < 10000) {
            const r = Math.floor(Math.random() * this.rows);
            const c = Math.floor(Math.random() * this.cols);
            if (this.grid[r][c].type === CELL_TYPE.EMPTY && !(r === 0 && c === 0)) {
                this.grid[r][c].type = type;
                placed++;
            }
            attempts++;
        }
    }

    findExitPosition() {
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.grid[r][c].type === CELL_TYPE.EXIT) {
                    return { r, c };
                }
            }
        }
        return null;
    }

    canPassThrough(r, c) {
        if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) {
            return false;
        }
        return this.grid[r][c].type !== CELL_TYPE.WALL;
    }

    bfsFindPath(startR, startC, targetR, targetC) {
        const queue = [{ r: startR, c: startC, path: [{ r: startR, c: startC }] }];
        const visited = new Set();
        visited.add(`${startR},${startC}`);

        const directions = [
            [-1, 0], [1, 0], [0, -1], [0, 1]
        ];

        while (queue.length > 0) {
            const current = queue.shift();
            
            if (current.r === targetR && current.c === targetC) {
                return current.path;
            }

            for (const [dr, dc] of directions) {
                const nr = current.r + dr;
                const nc = current.c + dc;
                const key = `${nr},${nc}`;

                if (!visited.has(key) && this.canPassThrough(nr, nc)) {
                    visited.add(key);
                    queue.push({
                        r: nr,
                        c: nc,
                        path: [...current.path, { r: nr, c: nc }]
                    });
                }
            }
        }

        return null;
    }

    findNearestWallToRemove(exitR, exitC) {
        const directions = [
            [-1, 0], [1, 0], [0, -1], [0, 1]
        ];

        const queue = [];
        const visited = new Set();

        queue.push({ r: exitR, c: exitC, dist: 0 });
        visited.add(`${exitR},${exitC}`);

        while (queue.length > 0) {
            const current = queue.shift();

            for (const [dr, dc] of directions) {
                const nr = current.r + dr;
                const nc = current.c + dc;
                const key = `${nr},${nc}`;

                if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
                if (visited.has(key)) continue;

                visited.add(key);

                if (this.grid[nr][nc].type === CELL_TYPE.WALL) {
                    if (!(nr === 0 && nc === 0)) {
                        return { r: nr, c: nc };
                    }
                }

                queue.push({ r: nr, c: nc, dist: current.dist + 1 });
            }
        }

        return null;
    }

    validatePathAndFix() {
        const exitPos = this.findExitPosition();
        if (!exitPos) return;

        const path = this.bfsFindPath(0, 0, exitPos.r, exitPos.c);
        
        if (path === null) {
            const wallToRemove = this.findNearestWallToRemove(exitPos.r, exitPos.c);
            if (wallToRemove) {
                this.grid[wallToRemove.r][wallToRemove.c].type = CELL_TYPE.EMPTY;
                this.grid[wallToRemove.r][wallToRemove.c].state = CELL_STATE.REVEALED;
                this.validatePathAndFix();
            }
        }
    }

    getCell(row, col) {
        if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
            return null;
        }
        return this.grid[row][col];
    }

    isAdjacent(row, col) {
        const dr = Math.abs(row - this.minerRow);
        const dc = Math.abs(col - this.minerCol);
        return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
    }

    moveMiner(row, col) {
        if (!this.isAdjacent(row, col)) {
            return { success: false, message: '只能移动到相邻格子' };
        }

        const targetCell = this.grid[row][col];
        
        if (targetCell.type === CELL_TYPE.WALL) {
            return { success: false, message: '前方是墙壁，无法通过！' };
        }

        const oldCell = this.grid[this.minerRow][this.minerCol];
        this.minerRow = row;
        this.minerCol = col;
        
        const cell = this.grid[row][col];
        const wasHidden = cell.state === CELL_STATE.HIDDEN;
        
        if (cell.state === CELL_STATE.HIDDEN) {
            cell.state = CELL_STATE.REVEALED;
        }

        const isExit = cell.type === CELL_TYPE.EXIT;

        return {
            success: true,
            cell: cell,
            wasHidden: wasHidden,
            from: { row: oldCell.row, col: oldCell.col },
            isExit: isExit
        };
    }

    reveal8Around(row, col, duration = 5000) {
        const cells = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const r = row + dr;
                const c = col + dc;
                const cell = this.getCell(r, c);
                if (cell && cell.state === CELL_STATE.HIDDEN) {
                    cell.state = CELL_STATE.LAMP_REVEALED;
                    cells.push(cell);
                }
            }
        }
        return cells;
    }

    restoreLampCells(cells) {
        cells.forEach(cell => {
            if (cell.state === CELL_STATE.LAMP_REVEALED) {
                cell.state = CELL_STATE.HIDDEN;
            }
        });
    }

    highlightAllTraps() {
        const traps = [];
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.grid[r][c];
                if (cell.type === CELL_TYPE.TRAP && cell.state === CELL_STATE.HIDDEN) {
                    cell.state = CELL_STATE.RADAR_HIGHLIGHTED;
                    traps.push(cell);
                }
            }
        }
        return traps;
    }

    restoreRadarCells(cells) {
        cells.forEach(cell => {
            if (cell.state === CELL_STATE.RADAR_HIGHLIGHTED) {
                cell.state = CELL_STATE.HIDDEN;
            }
        });
    }

    getAllTraps() {
        const traps = [];
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.grid[r][c].type === CELL_TYPE.TRAP) {
                    traps.push(this.grid[r][c]);
                }
            }
        }
        return traps;
    }

    getRemainingCells() {
        let count = 0;
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.grid[r][c].state === CELL_STATE.HIDDEN) {
                    count++;
                }
            }
        }
        return count;
    }

    shuffleTraps() {
        const traps = this.getAllTraps();
        const availablePositions = [];
        
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.grid[r][c];
                if (cell.type === CELL_TYPE.EMPTY && 
                    cell.state === CELL_STATE.HIDDEN &&
                    !(r === this.minerRow && c === this.minerCol)) {
                    availablePositions.push({ r, c });
                }
            }
        }
        
        if (availablePositions.length < traps.length) {
            return;
        }
        
        traps.forEach(trap => {
            if (trap.state === CELL_STATE.HIDDEN) {
                trap.type = CELL_TYPE.EMPTY;
            }
        });
        
        const shuffled = availablePositions.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        
        let trapIndex = 0;
        for (let r = 0; r < this.rows && trapIndex < traps.length; r++) {
            for (let c = 0; c < this.cols && trapIndex < traps.length; c++) {
                const cell = this.grid[r][c];
                if (cell.type === CELL_TYPE.EMPTY && 
                    cell.state === CELL_STATE.HIDDEN &&
                    !(r === this.minerRow && c === this.minerCol)) {
                    if (shuffled.length > 0) {
                        const pos = shuffled.pop();
                        this.grid[pos.r][pos.c].type = CELL_TYPE.TRAP;
                        trapIndex++;
                    }
                }
            }
        }
    }

    getMinerAdjacentTraps() {
        const adjacentTraps = [];
        const directions = [
            [-1, 0], [1, 0], [0, -1], [0, 1]
        ];
        
        for (const [dr, dc] of directions) {
            const r = this.minerRow + dr;
            const c = this.minerCol + dc;
            if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
                if (this.grid[r][c].type === CELL_TYPE.TRAP) {
                    adjacentTraps.push({ r, c });
                }
            }
        }
        
        return adjacentTraps;
    }
}
