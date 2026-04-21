/**
 * 计时功能模块
 * 负责游戏的计时功能，包括开始、暂停、重置等操作
 */

class Timer {
    /**
     * 构造函数
     * @param {HTMLElement} element - 用于显示时间的DOM元素
     */
    constructor(element) {
        this.element = element;
        this.seconds = 0;
        this.intervalId = null;
        this.isRunning = false;
        this.onTick = null; // 计时回调函数
    }

    /**
     * 开始计时
     */
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.intervalId = setInterval(() => {
            this.seconds++;
            this.updateDisplay();
            
            if (this.onTick && typeof this.onTick === 'function') {
                this.onTick(this.seconds);
            }
        }, 1000);
    }

    /**
     * 暂停计时
     */
    pause() {
        if (!this.isRunning) return;
        
        this.isRunning = false;
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    /**
     * 重置计时
     */
    reset() {
        this.pause();
        this.seconds = 0;
        this.updateDisplay();
    }

    /**
     * 获取当前时间（秒数）
     * @returns {number} 当前秒数
     */
    getTime() {
        return this.seconds;
    }

    /**
     * 设置时间
     * @param {number} seconds - 要设置的秒数
     */
    setTime(seconds) {
        this.seconds = Math.max(0, Math.floor(seconds));
        this.updateDisplay();
    }

    /**
     * 更新显示
     */
    updateDisplay() {
        if (!this.element) return;
        
        let displaySeconds = this.seconds;
        
        if (displaySeconds > 999) {
            displaySeconds = 999;
        }
        
        this.element.textContent = displaySeconds.toString().padStart(3, '0');
    }

    /**
     * 销毁计时器
     */
    destroy() {
        this.pause();
        this.element = null;
        this.onTick = null;
    }
}

// 将 Timer 类导出到全局作用域，供其他模块使用
window.Timer = Timer;
window.Minesweeper = window.Minesweeper || {};
window.Minesweeper.Timer = Timer;
