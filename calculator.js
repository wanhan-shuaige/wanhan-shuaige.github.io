class HealthCalculator {
    // 计算BMI指数[9,11](@ref)
    static calculateBMI(weight, height) {
        if (!weight || !height) return null;
        
        const heightInMeters = height / 100;
        const bmi = weight / (heightInMeters * heightInMeters);
        
        return Math.round(bmi * 10) / 10;
    }

    // 获取BMI分类[9](@ref)
    static getBMICategory(bmi) {
        if (bmi < 18.5) return { category: '偏瘦', color: '#e53e3e' };
        if (bmi < 24) return { category: '正常', color: '#38a169' };
        if (bmi < 28) return { category: '超重', color: '#dd6b20' };
        return { category: '肥胖', color: '#e53e3e' };
    }

    // 计算体脂率[10,11](@ref)
    static calculateBodyFat(weight, height, age, gender) {
        const bmi = this.calculateBMI(weight, height);
        if (!bmi) return null;

        // 使用BMI公式计算体脂率[10](@ref)
        const genderValue = gender === 'male' ? 1 : 0;
        let bodyFat = (1.2 * bmi) + (0.23 * age) - (10.8 * genderValue) - 5.4;
        
        return Math.max(5, Math.min(60, Math.round(bodyFat * 10) / 10));
    }

    // 获取体脂率分类[10](@ref)
    static getBodyFatCategory(bodyFat, gender, age) {
        let normalRange;
        
        if (gender === 'male') {
            if (age < 40) normalRange = { min: 8, max: 20 };
            else if (age < 60) normalRange = { min: 11, max: 22 };
            else normalRange = { min: 13, max: 25 };
        } else {
            if (age < 40) normalRange = { min: 21, max: 33 };
            else if (age < 60) normalRange = { min: 23, max: 34 };
            else normalRange = { min: 24, max: 36 };
        }

        if (bodyFat < normalRange.min) {
            return { category: '偏低', color: '#e53e3e' };
        } else if (bodyFat > normalRange.max) {
            return { category: '偏高', color: '#e53e3e' };
        } else {
            return { category: '正常', color: '#38a169' };
        }
    }

    // 计算数据变化趋势
    static calculateTrend(currentData, previousData) {
        if (!previousData) return null;

        const changes = {
            weight: {
                value: currentData.weight - previousData.weight,
                percent: ((currentData.weight - previousData.weight) / previousData.weight) * 100
            },
            bmi: {
                value: currentData.bmi - previousData.bmi,
                percent: ((currentData.bmi - previousData.bmi) / previousData.bmi) * 100
            },
            bodyFat: {
                value: currentData.bodyFat - previousData.bodyFat,
                percent: ((currentData.bodyFat - previousData.bodyFat) / previousData.bodyFat) * 100
            }
        };

        return changes;
    }

    // 评估健康状况
    static assessHealth(bmi, bodyFat, trends) {
        const assessments = [];
        
        // BMI评估
        if (bmi < 18.5) {
            assessments.push('体重偏轻，建议增加营养摄入');
        } else if (bmi < 24) {
            assessments.push('体重正常，继续保持健康生活习惯');
        } else if (bmi < 28) {
            assessments.push('体重超重，建议适当增加运动量');
        } else {
            assessments.push('体重肥胖，建议咨询专业人士制定减重计划');
        }

        // 体脂率评估
        if (bodyFat > 30) {
            assessments.push('体脂率偏高，需关注脂肪控制');
        } else if (bodyFat < 15) {
            assessments.push('体脂率偏低，需保证必要脂肪摄入');
        }

        // 趋势评估
        if (trends) {
            if (trends.weight.percent < -2) {
                assessments.push('近期体重下降明显，请关注变化原因');
            } else if (trends.weight.percent > 2) {
                assessments.push('近期体重上升较快，建议调整饮食运动');
            }
        }

        return assessments;
    }
}