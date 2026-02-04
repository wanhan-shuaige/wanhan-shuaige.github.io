class AIAdvisor {
    constructor() {
        this.apiKey = null; // 设置你的AI API密钥
        this.apiUrl = 'https://api.openai.com/v1/chat/completions'; // OpenAI API端点
    }

    // 生成AI建议
    async generateAdvice(currentData, historyData) {
        // 如果没有API密钥，使用模拟数据
        if (!this.apiKey) {
            return this.generateMockAdvice(currentData, historyData);
        }

        try {
            const prompt = this.buildPrompt(currentData, historyData);
            const response = await this.callAIAPI(prompt);
            return this.parseAIResponse(response);
        } catch (error) {
            console.error('AI建议生成失败:', error);
            return this.generateMockAdvice(currentData, historyData);
        }
    }

    // 构建提示词
    buildPrompt(currentData, historyData) {
        const trends = historyData.length > 1 ? 
            HealthCalculator.calculateTrend(currentData, historyData[1]) : null;

        return `作为专业健康顾问，请根据以下用户数据提供个性化建议：

用户当前数据：
- 体重: ${currentData.weight} kg
- 身高: ${currentData.height} cm
- 年龄: ${currentData.age} 岁
- 性别: ${currentData.gender === 'male' ? '男性' : '女性'}
- BMI: ${currentData.bmi} (${HealthCalculator.getBMICategory(currentData.bmi).category})
- 体脂率: ${currentData.bodyFat}%

${trends ? `近期变化：
- 体重变化: ${trends.weight.value >= 0 ? '+' : ''}${trends.weight.value.toFixed(1)} kg
- BMI变化: ${trends.bmi.value >= 0 ? '+' : ''}${trends.bmi.value.toFixed(1)}
` : ''}

请提供：
1. 简要的健康状况评估
2. 具体的运动建议（频率、类型、强度）
3. 饮食建议（热量控制、营养搭配）
4. 生活方式的改进建议
5. 鼓励和激励话语

请用中文回复，建议要具体可行，分为几个清晰的段落。`;
    }

    // 调用AI API
    async callAIAPI(prompt) {
        const response = await fetch(this.apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [
                    {
                        role: 'system',
                        content: '你是一名专业的健康顾问，提供科学、实用、积极的健康建议。'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                max_tokens: 500,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            throw new Error(`API请求失败: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    }

    // 解析AI响应
    parseAIResponse(response) {
        return response;
    }

    // 生成模拟建议（备用方案）
    generateMockAdvice(currentData, historyData) {
        const bmiCategory = HealthCalculator.getBMICategory(currentData.bmi);
        const trends = historyData.length > 1 ? 
            HealthCalculator.calculateTrend(currentData, historyData[1]) : null;

        let advice = `## 健康状况评估\n\n`;
        
        // BMI相关建议
        if (currentData.bmi < 18.5) {
            advice += `您的体重偏轻（BMI: ${currentData.bmi}）。建议适当增加营养摄入，重点关注蛋白质和健康脂肪的补充。\n\n`;
        } else if (currentData.bmi < 24) {
            advice += `恭喜！您的体重在正常范围内（BMI: ${currentData.bmi}）。请继续保持健康的生活习惯。\n\n`;
        } else if (currentData.bmi < 28) {
            advice += `您的体重超重（BMI: ${currentData.bmi}）。建议适当控制饮食并增加运动量。\n\n`;
        } else {
            advice += `您的体重属于肥胖范围（BMI: ${currentData.bmi}）。建议咨询专业人士制定科学的减重计划。\n\n`;
        }

        // 趋势相关建议
        if (trends) {
            if (trends.weight.value < -1) {
                advice += `近期体重下降明显，请确保减重速度适中（每周0.5-1kg为宜）。\n\n`;
            } else if (trends.weight.value > 1) {
                advice += `近期体重有所上升，建议关注饮食热量摄入。\n\n`;
            }
        }

        // 运动建议
        advice += `## 运动建议\n\n`;
        if (currentData.bmi >= 24) {
            advice += `- 每周进行3-5次有氧运动，如快走、慢跑、游泳，每次30-45分钟\n`;
            advice += `- 每周进行2-3次力量训练，重点锻炼大肌群\n`;
            advice += `- 日常增加活动量，如爬楼梯、步行上班\n`;
        } else {
            advice += `- 保持每周3-4次运动，混合有氧和力量训练\n`;
            advice += `- 尝试多样化运动，如瑜伽、游泳、骑行，保持兴趣\n`;
        }

        // 饮食建议
        advice += `\n## 饮食建议\n\n`;
        advice += `- 均衡膳食，保证蛋白质、碳水、脂肪的合理比例\n`;
        advice += `- 多吃蔬菜水果，控制精制碳水摄入\n`;
        advice += `- 保持充足水分摄入，每天至少2升水\n`;

        return advice;
    }
}

// 在script.js中添加AI建议处理
// 在UIManager类中添加以下方法：

class UIManager {
    // ... 其他代码 ...

    // 处理获取AI建议
    async handleGetAIAdvice() {
        const adviceBtn = document.getElementById('getAdviceBtn');
        const adviceDiv = document.getElementById('aiAdvice');

        try {
            adviceBtn.disabled = true;
            adviceBtn.textContent = '生成中...';
            adviceDiv.innerHTML = '<p>AI正在分析您的数据并生成个性化建议...</p>';

            const aiAdvisor = new AIAdvisor();
            const currentData = this.dataManager.currentData;
            const historyData = this.dataManager.historyData;

            if (!currentData) {
                throw new Error('没有可用的当前数据');
            }

            const advice = await aiAdvisor.generateAdvice(currentData, historyData);
            adviceDiv.innerHTML = this.formatAdvice(advice);

        } catch (error) {
            adviceDiv.innerHTML = `<p>生成建议时出错: ${error.message}</p>`;
        } finally {
            adviceBtn.disabled = false;
            adviceBtn.textContent = '获取AI建议';
        }
    }

    // 格式化建议显示
    formatAdvice(advice) {
        // 简单的Markdown格式转换
        return advice
            .split('\n')
            .map(line => {
                if (line.startsWith('## ')) {
                    return `<h3>${line.substring(3)}</h3>`;
                } else if (line.startsWith('- ')) {
                    return `<li>${line.substring(2)}</li>`;
                } else if (line.trim() === '') {
                    return '<br>';
                } else {
                    return `<p>${line}</p>`;
                }
            })
            .join('')
            .replace(/<li>.*?<\/li>/g, listItems => {
                return `<ul>${listItems}</ul>`;
            });
    }
}