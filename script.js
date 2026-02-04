console.log("### SCRIPT.JS LOADED ###", new Date().toISOString());


class DataManager {
    constructor() {
        this.storageKey = 'weightAnalysisData';
        this.currentData = null;
        this.historyData = this.loadHistory();
    }

    // 加载历史数据
    loadHistory() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('加载历史数据失败:', error);
            return [];
        }
    }

    // 保存当前数据
    saveCurrentData(weight, userInfo) {
        const timestamp = new Date().toISOString();
        
        this.currentData = {
            timestamp,
            weight,
            height: userInfo.height,
            age: userInfo.age,
            gender: userInfo.gender,
            bmi: HealthCalculator.calculateBMI(weight, userInfo.height),
            bodyFat: HealthCalculator.calculateBodyFat(weight, userInfo.height, userInfo.age, userInfo.gender)
        };

        // 添加到历史记录
        this.historyData.unshift({ ...this.currentData });
        
        // 只保留最近30条记录
        if (this.historyData.length > 30) {
            this.historyData = this.historyData.slice(0, 30);
        }

        this.saveToStorage();
        return this.currentData;
    }

    // 保存到本地存储
    saveToStorage() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.historyData));
        } catch (error) {
            console.error('保存数据失败:', error);
        }
    }

    analyzeWeightTrend(lastN = 3) {
        if (this.historyData.length < lastN) {
            return { type: 'insufficient', message: '数据不足' };
        }

        const records = this.historyData.slice(0, lastN).reverse();
        const weights = records.map(r => r.weight);

        const deltas = [];
        for (let i = 1; i < weights.length; i++) {
            deltas.push(weights[i] - weights[i - 1]);
        }

        const totalChange = weights[weights.length - 1] - weights[0];
        const max = Math.max(...weights);
        const min = Math.min(...weights);

        // 稳定
        if (max - min < 0.5) {
            return {
                type: 'stable',
                change: totalChange,
                weights
            };
        }

        // 单调上升
        if (deltas.every(d => d > 0)) {
            return {
                type: 'up',
                change: totalChange,
                weights
            };
        }

        // 单调下降
        if (deltas.every(d => d < 0)) {
            return {
                type: 'down',
                change: totalChange,
                weights
            };
        }

        // 波动但总体上升
        if (totalChange > 0) {
            return {
                type: 'up_fluctuating',
                change: totalChange,
                weights
            };
        }

        // 波动但总体下降
        return {
            type: 'down_fluctuating',
            change: totalChange,
            weights
        };
    }


    // 获取最新记录
    getLatestRecord() {
        return this.historyData.length > 0 ? this.historyData[0] : null;
    }

    // 获取上次记录
    getPreviousRecord() {
        return this.historyData.length > 1 ? this.historyData[1] : null;
    }

    // 获取趋势数据
    getTrendData() {
        return this.historyData.slice(0, 10); // 返回最近10次记录
    }
}

class UIManagerX {
    constructor() {
        this.dataManager = new DataManager();
        this.bluetoothManager = new BluetoothManager();
        this.chartManager = new ChartManager();
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadUserPreferences();
        this.updateDisplay();

        // 仅测试模式显示随机体重按钮
        if (window.__TEST_MODE__ === true) {
            const btn = document.getElementById('randomWeightBtn');
            if (btn) btn.style.display = 'inline-block';
        }
    }


    bindEvents() {
        // 蓝牙连接事件
        document.getElementById('connectBtn').addEventListener('click', () => {
            this.handleBluetoothConnect();
        });

        // 保存数据事件
        document.getElementById('saveBtn').addEventListener('click', () => {
            this.handleSaveData();
        });

        // AI建议事件
        document.getElementById('getAdviceBtn').addEventListener('click', () => {
            this.handleGetAIAdvice();
        });

        // 输入变化事件
        ['height', 'age', 'gender'].forEach(id => {
            document.getElementById(id).addEventListener('change', () => {
                this.updateCalculateButton();
            });
        });

        // 设置蓝牙数据回调
        this.bluetoothManager.onWeightUpdate = (weight) => {
            this.handleWeightUpdate(weight);
        };

        // 测试模式：随机体重按钮
        const randomBtn = document.getElementById('randomWeightBtn');
        if (randomBtn) {
            randomBtn.addEventListener('click', () => {
                this.injectRandomWeight();
            });
        }

    }

    // 生成随机体重（kg）
    generateRandomWeight() {
        const min = 45;
        const max = 95;
        return +(Math.random() * (max - min) + min).toFixed(1);
    }

    // 测试模式：注入随机体重
    injectRandomWeight() {
        const weight = this.generateRandomWeight();
        console.log('[TEST] 随机体重:', weight);
        this.handleWeightUpdate(weight);
    }


    // 处理蓝牙连接
    async handleBluetoothConnect() {
        const connectBtn = document.getElementById('connectBtn');
        const statusDiv = document.getElementById('connectionStatus');

        try {
            connectBtn.disabled = true;
            connectBtn.textContent = '连接中...';
            statusDiv.textContent = '正在连接...';

            await this.bluetoothManager.connect();
            
            statusDiv.textContent = '已连接';
            statusDiv.className = 'status connected';
            connectBtn.textContent = '断开连接';
            connectBtn.onclick = () => this.handleBluetoothDisconnect();

        } catch (error) {
            statusDiv.textContent = `连接失败: ${error.message}`;
            statusDiv.className = 'status disconnected';
            connectBtn.textContent = '连接体重秤';
        } finally {
            connectBtn.disabled = false;
        }
    }

    // 处理蓝牙断开
    handleBluetoothDisconnect() {
        this.bluetoothManager.disconnect();
        
        const connectBtn = document.getElementById('connectBtn');
        const statusDiv = document.getElementById('connectionStatus');
        
        statusDiv.textContent = '已断开';
        statusDiv.className = 'status disconnected';
        connectBtn.textContent = '连接体重秤';
        connectBtn.onclick = () => this.handleBluetoothConnect();
    }

    // 处理体重数据更新
    handleWeightUpdate(weight) {
        if (weight === null) {
            document.getElementById('weightDisplay').textContent = '--.- kg';
            return;
        }

        const weightDisplay = document.getElementById('weightDisplay');
        weightDisplay.textContent = `${weight} kg`;
        weightDisplay.style.color = '#667eea';

        // 自动计算健康指标
        this.calculateHealthMetrics(weight);
    }

    // 计算健康指标
    calculateHealthMetrics(weight) {
        const userInfo = this.getUserInfo();
        
        if (!userInfo.height || !userInfo.age) {
            return;
        }

        const bmi = HealthCalculator.calculateBMI(weight, userInfo.height);
        const bodyFat = HealthCalculator.calculateBodyFat(weight, userInfo.height, userInfo.age, userInfo.gender);
        
        // 更新BMI显示
        if (bmi) {
            const bmiCategory = HealthCalculator.getBMICategory(bmi);
            document.getElementById('bmiValue').textContent = bmi;
            document.getElementById('bmiCategory').textContent = bmiCategory.category;
            document.getElementById('bmiCategory').style.color = bmiCategory.color;
        }

        // 更新体脂率显示
        if (bodyFat) {
            const bodyFatCategory = HealthCalculator.getBodyFatCategory(bodyFat, userInfo.gender, userInfo.age);
            document.getElementById('bodyFatValue').textContent = `${bodyFat}%`;
            document.getElementById('bodyFatCategory').textContent = bodyFatCategory.category;
            document.getElementById('bodyFatCategory').style.color = bodyFatCategory.color;
        }

        // 启用保存按钮
        document.getElementById('saveBtn').disabled = false;
    }

    // 处理保存数据
    handleSaveData() {
        const weight = parseFloat(document.getElementById('weightDisplay').textContent);
        const userInfo = this.getUserInfo();

        if (!weight || !userInfo.height || !userInfo.age) {
            alert('请先连接体重秤并填写完整个人信息');
            return;
        }

        const currentData = this.dataManager.saveCurrentData(weight, userInfo);

        // 分析体重趋势
        const trend = this.dataManager.analyzeWeightTrend(3);

        this.updateComparison(currentData);
        this.updateChart();
        
        // 启用AI建议按钮
        document.getElementById('getAdviceBtn').disabled = false;
        
        alert('数据保存成功！');
    }

    // 更新对比信息
    updateComparison(currentData) {
        const previousData = this.dataManager.getPreviousRecord();
        const comparisonDiv = document.getElementById('comparisonResult');

        if (!previousData) {
            comparisonDiv.innerHTML = '<p>这是第一次记录数据，继续坚持！</p>';
            return;
        }

        const trends = HealthCalculator.calculateTrend(currentData, previousData);
        let comparisonHTML = `
            <div class="comparison-grid">
                <div class="comparison-item">
                    <span>体重变化:</span>
                    <span class="${trends.weight.value >= 0 ? 'positive' : 'negative'}">
                        ${trends.weight.value >= 0 ? '+' : ''}${trends.weight.value.toFixed(1)} kg
                    </span>
                </div>
                <div class="comparison-item">
                    <span>BMI变化:</span>
                    <span class="${trends.bmi.value >= 0 ? 'positive' : 'negative'}">
                        ${trends.bmi.value >= 0 ? '+' : ''}${trends.bmi.value.toFixed(1)}
                    </span>
                </div>
            </div>
        `;

        comparisonDiv.innerHTML = comparisonHTML;
    }

    // 获取用户信息
    getUserInfo() {
        return {
            height: parseFloat(document.getElementById('height').value),
            age: parseInt(document.getElementById('age').value),
            gender: document.getElementById('gender').value
        };
    }

    // 更新计算按钮状态
    updateCalculateButton() {
        const userInfo = this.getUserInfo();
        const hasWeight = document.getElementById('weightDisplay').textContent !== '--.- kg';
        document.getElementById('saveBtn').disabled = !(userInfo.height && userInfo.age && hasWeight);
    }

    // 加载用户偏好设置
    loadUserPreferences() {
        // 可以从localStorage加载用户偏好
    }

    // 更新显示
    updateDisplay() {
        // 初始化显示状态
    }

    updateChart() {
        const historyData = this.dataManager.getTrendData();
        this.chartManager.updateChart(historyData);
    }
}

/**
 * 获取 AI 健康建议
 * 测试模式：调用 mock_server.py 的 /api/ai/suggest
 * 非测试模式：尝试使用 ai-advisor.js 中的 AIAdvisor
 */
UIManagerX.prototype.handleGetAIAdvice = async function () {
    const adviceContainer = document.getElementById('aiAdvice');
    if (!adviceContainer) {
        console.warn('未找到 aiAdvice 容器');
        return;
    }

    adviceContainer.innerHTML = 'AI 正在分析中，请稍候…';

    // 当前已保存的数据（来自 DataManager）
    const data = this.dataManager?.currentData;
    if (!data) {
        adviceContainer.innerHTML = '❌ 尚未保存体重数据，无法生成 AI 建议';
        return;
    }

    try {
        /* =========================
         * 测试模式：使用 mock_server
         * ========================= */
        if (window.__TEST_MODE__ === true) {
            const weightHistory = this.dataManager.historyData
                .slice(0, 10)
                .map(r => r.weight);
                
            const resp = await fetch('http://localhost:5002/api/ai/suggest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    weight: data.weight,
                    height: data.height,
                    age: data.age,
                    gender: data.gender,
                    bodyFat: data.bodyFat,
                    weightHistory: weightHistory
                })
            });

            if (!resp.ok) {
                throw new Error(`Mock server 返回错误: ${resp.status}`);
            }

            const result = await resp.json();

            // mock_server.py 返回的是 suggestions 数组
            const suggestions = result.suggestions || [];

            adviceContainer.innerHTML = `
                <h4>🧠 AI 健康建议（测试模式）</h4>
                <ul>
                    ${suggestions.map(s => `<li>${s}</li>`).join('')}
                </ul>
            `;
            return;
        }

        /* =========================
         * 生产模式：使用 AIAdvisor
         * ========================= */
        if (window.AIAdvisor) {
            const advisor = new window.AIAdvisor();
            const advice = await advisor.getAdvice(data);

            if (Array.isArray(advice)) {
                adviceContainer.innerHTML = `
                    <h4>🧠 AI 健康建议</h4>
                    <ul>
                        ${advice.map(a => `<li>${a}</li>`).join('')}
                    </ul>
                `;
            } else {
                adviceContainer.innerHTML = `
                    <h4>🧠 AI 健康建议</h4>
                    <p>${advice}</p>
                `;
            }
            return;
        }

        adviceContainer.innerHTML = '⚠️ 当前环境未配置 AIAdvisor';

    } catch (err) {
        console.error(err);
        adviceContainer.innerHTML = '❌ 获取 AI 建议失败，请查看控制台日志';
    }
};


// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new UIManagerX();
});

class ChartManager {
    constructor() {
        this.chart = null;
        this.init();
    }

    init() {
        this.createChart();
    }

    createChart() {
        const ctx = document.getElementById('trendChart').getContext('2d');
        
        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '体重 (kg)',
                        data: [],
                        borderColor: '#667eea',
                        backgroundColor: 'rgba(102, 126, 234, 0.1)',
                        tension: 0.4,
                        fill: true
                    },
                    {
                        label: 'BMI',
                        data: [],
                        borderColor: '#ed64a6',
                        backgroundColor: 'rgba(237, 100, 166, 0.1)',
                        tension: 0.4,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                plugins: {
                    title: {
                        display: true,
                        text: '体重趋势图'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false
                    }
                }
            }
        });
    }

    updateChart(historyData) {
        if (!this.chart) return;

        const labels = historyData
            .slice(0, 10) // 最近10次记录
            .map(data => new Date(data.timestamp).toLocaleDateString())
            .reverse();

        const weightData = historyData
            .slice(0, 10)
            .map(data => data.weight)
            .reverse();

        const bmiData = historyData
            .slice(0, 10)
            .map(data => data.bmi)
            .reverse();

        this.chart.data.labels = labels;
        this.chart.data.datasets[0].data = weightData;
        this.chart.data.datasets[1].data = bmiData;
        this.chart.update();
    }
}