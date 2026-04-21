const CELL_TYPE = {
    GOLD: 'gold',
    IRON: 'iron',
    TRAP: 'trap',
    EMPTY: 'empty'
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
        goldCount: 10,
        ironCount: 15,
        trapCount: 6
    },
    medium: {
        rows: 12,
        cols: 12,
        name: '中层矿洞',
        icon: '🔥',
        goldCount: 18,
        ironCount: 28,
        trapCount: 15
    },
    hard: {
        rows: 16,
        cols: 16,
        name: '深层矿洞',
        icon: '💀',
        goldCount: 30,
        ironCount: 45,
        trapCount: 35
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

        this.placeItems(config.goldCount, CELL_TYPE.GOLD);
        this.placeItems(config.ironCount, CELL_TYPE.IRON);
        this.placeItems(config.trapCount, CELL_TYPE.TRAP);

        this.grid[0][0].type = CELL_TYPE.EMPTY;
        this.grid[0][0].state = CELL_STATE.REVEALED;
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

        const oldCell = this.grid[this.minerRow][this.minerCol];
        this.minerRow = row;
        this.minerCol = col;
        
        const cell = this.grid[row][col];
        const wasHidden = cell.state === CELL_STATE.HIDDEN;
        
        if (cell.state === CELL_STATE.HIDDEN) {
            cell.state = CELL_STATE.REVEALED;
        }

        return {
            success: true,
            cell: cell,
            wasHidden: wasHidden,
            from: { row: oldCell.row, col: oldCell.col }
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
}
