#!/usr/bin/env python3
"""
增强版Mock测试服务器 - 提供详细的营养和饮食建议
使用数学优化算法计算最优食物组合
"""
from flask import Flask, jsonify, request
from flask_cors import CORS
from random import uniform
import json
from datetime import datetime
from itertools import combinations
import numpy as np

app = Flask(__name__)
CORS(
    app,
    resources={r"/api/*": {"origins": "*"}},
    supports_credentials=True
)

@app.after_request
def after_request(response):
    response.headers.add("Access-Control-Allow-Origin", "*")
    response.headers.add("Access-Control-Allow-Headers", "Content-Type,Authorization")
    response.headers.add("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
    return response


# 增强版食物数据库，包含详细的营养成分
FOOD_DATABASE = {
    "proteins": {
        "鸡胸肉": {"protein_g": 31, "calories": 165, "fat_g": 3.6, "carbs_g": 0, "fiber_g": 0, "category": "白肉", "price_per_100g": 8.0},
        "三文鱼": {"protein_g": 20, "calories": 206, "fat_g": 13, "carbs_g": 0, "fiber_g": 0, "category": "鱼", "omega3": True, "price_per_100g": 25.0},
        "瘦牛肉": {"protein_g": 26, "calories": 176, "fat_g": 8, "carbs_g": 0, "fiber_g": 0, "category": "红肉", "iron_rich": True, "price_per_100g": 12.0},
        "鸡蛋": {"protein_g": 13, "calories": 155, "fat_g": 11, "carbs_g": 1.1, "fiber_g": 0, "category": "蛋", "complete": True, "price_per_100g": 3.0, "unit": "个", "weight_per_unit": 50},
        "蛋白": {"protein_g": 11, "calories": 52, "fat_g": 0.2, "carbs_g": 0.7, "fiber_g": 0, "category": "蛋", "low_fat": True, "price_per_100g": 1.5, "unit": "个", "weight_per_unit": 33},
        "希腊酸奶": {"protein_g": 10, "calories": 59, "fat_g": 0.4, "carbs_g": 3.6, "fiber_g": 0, "category": "乳制品", "probiotic": True, "price_per_100g": 5.0},
        "豆腐": {"protein_g": 8, "calories": 76, "fat_g": 4.8, "carbs_g": 1.9, "fiber_g": 0.3, "category": "豆制品", "vegetarian": True, "price_per_100g": 4.0},
        "虾": {"protein_g": 24, "calories": 99, "fat_g": 0.3, "carbs_g": 0.2, "fiber_g": 0, "category": "海鲜", "low_fat": True, "price_per_100g": 20.0},
        "鹰嘴豆": {"protein_g": 9, "calories": 164, "fat_g": 2.6, "carbs_g": 27, "fiber_g": 7.6, "category": "豆类", "fiber_rich": True, "price_per_100g": 6.0},
        "蛋白粉": {"protein_g": 80, "calories": 375, "fat_g": 3, "carbs_g": 10, "fiber_g": 0, "category": "补剂", "concentrated": True, "price_per_100g": 15.0, "unit": "勺", "weight_per_unit": 30},
    },
    "vegetables": {
        "西兰花": {"calories": 34, "protein_g": 2.8, "carbs_g": 7, "fat_g": 0.4, "fiber_g": 2.6, "vitamins": ["C", "K"], "price_per_100g": 3.0},
        "菠菜": {"calories": 23, "protein_g": 2.9, "carbs_g": 4, "fat_g": 0.4, "fiber_g": 2.2, "iron_rich": True, "vitamins": ["A", "K"], "price_per_100g": 2.5},
        "彩椒": {"calories": 31, "protein_g": 1, "carbs_g": 6, "fat_g": 0.3, "fiber_g": 2.1, "vitamins": ["C"], "colorful": True, "price_per_100g": 4.0},
        "蘑菇": {"calories": 22, "protein_g": 3.1, "carbs_g": 3, "fat_g": 0.3, "fiber_g": 1, "vitamin_D": True, "price_per_100g": 5.0},
        "番茄": {"calories": 18, "protein_g": 0.9, "carbs_g": 4, "fat_g": 0.2, "fiber_g": 1.2, "lycopene": True, "price_per_100g": 3.5},
        "生菜": {"calories": 15, "protein_g": 1.4, "carbs_g": 2.9, "fat_g": 0.2, "fiber_g": 1.3, "vitamins": ["A", "K"], "price_per_100g": 2.0},
        "胡萝卜": {"calories": 41, "protein_g": 0.9, "carbs_g": 10, "fat_g": 0.2, "fiber_g": 2.8, "vitamins": ["A"], "price_per_100g": 2.5},
    },
    "carbs": {
        "糙米": {"calories": 111, "protein_g": 2.6, "carbs_g": 23, "fat_g": 0.9, "fiber_g": 1.8, "gi": "中低", "price_per_100g": 4.0, "unit": "克(生重)"},
        "燕麦": {"calories": 71, "protein_g": 2.5, "carbs_g": 12, "fat_g": 1.5, "fiber_g": 1.7, "soluble_fiber": True, "price_per_100g": 3.0, "unit": "克(生重)"},
        "红薯": {"calories": 86, "protein_g": 1.6, "carbs_g": 20, "fat_g": 0.1, "fiber_g": 3, "vitamins": ["A"], "price_per_100g": 3.5, "unit": "克(熟重)"},
        "全麦面包": {"calories": 247, "protein_g": 13, "carbs_g": 41, "fat_g": 3.4, "fiber_g": 7, "whole_grain": True, "price_per_100g": 6.0, "unit": "片", "weight_per_unit": 30},
        "藜麦": {"calories": 120, "protein_g": 4, "carbs_g": 21, "fat_g": 1.9, "fiber_g": 2.8, "complete_protein": True, "price_per_100g": 8.0, "unit": "克(生重)"},
        "土豆": {"calories": 77, "protein_g": 2, "carbs_g": 17, "fat_g": 0.1, "fiber_g": 2.2, "price_per_100g": 2.0},
        "玉米": {"calories": 86, "protein_g": 3.2, "carbs_g": 19, "fat_g": 1.2, "fiber_g": 2.7, "price_per_100g": 3.0},
    },
    "fats": {
        "牛油果": {"calories": 160, "protein_g": 2, "carbs_g": 9, "fat_g": 15, "fiber_g": 7, "healthy_fat": True, "price_per_100g": 10.0},
        "坚果(混合)": {"calories": 607, "protein_g": 20, "carbs_g": 21, "fat_g": 49, "fiber_g": 7, "healthy_fat": True, "price_per_100g": 20.0},
        "橄榄油": {"calories": 884, "protein_g": 0, "carbs_g": 0, "fat_g": 100, "fiber_g": 0, "healthy_fat": True, "price_per_100g": 15.0, "unit": "毫升"},
    }
}

@app.route("/api/weight", methods=["GET"])
def mock_weight():
    weight = round(uniform(60, 90), 2)
    bodyfat = round(uniform(10, 30), 1)
    muscle = round(uniform(30, 50), 1)
    
    print(f"[MOCK] 体重: {weight}kg, 体脂: {bodyfat}%, 肌肉: {muscle}%")
    
    return jsonify({
        "weight": weight,
        "bodyFat": bodyfat,
        "muscleMass": muscle,
        "units": "kg",
        "timestamp": datetime.now().isoformat()
    })


def calculate_health_metrics(weight, height, bodyfat, age, gender):
    """计算各种健康指标"""
    metrics = {}
    
    if height and weight:
        metrics["bmi"] = round(weight / ((height/100) ** 2), 1)
    else:
        metrics["bmi"] = None
    
    if weight and height and age:
        if gender == "male":
            metrics["bmr"] = round(10 * weight + 6.25 * height - 5 * age + 5)
        else:
            metrics["bmr"] = round(10 * weight + 6.25 * height - 5 * age - 161)
    else:
        metrics["bmr"] = None
    
    if bodyfat:
        if gender == "female":
            if bodyfat < 14: metrics["bodyfat_level"] = {"level": "偏低", "color": "warning"}
            elif bodyfat < 21: metrics["bodyfat_level"] = {"level": "优秀", "color": "success"}
            elif bodyfat < 25: metrics["bodyfat_level"] = {"level": "正常", "color": "info"}
            elif bodyfat < 32: metrics["bodyfat_level"] = {"level": "偏高", "color": "warning"}
            else: metrics["bodyfat_level"] = {"level": "过高", "color": "danger"}
        else:
            if bodyfat < 6: metrics["bodyfat_level"] = {"level": "偏低", "color": "warning"}
            elif bodyfat < 14: metrics["bodyfat_level"] = {"level": "优秀", "color": "success"}
            elif bodyfat < 18: metrics["bodyfat_level"] = {"level": "正常", "color": "info"}
            elif bodyfat < 25: metrics["bodyfat_level"] = {"level": "偏高", "color": "warning"}
            else: metrics["bodyfat_level"] = {"level": "过高", "color": "danger"}
    else:
        metrics["bodyfat_level"] = None
    
    return metrics

def analyze_weight_trend(trend_data):
    if not trend_data or "type" not in trend_data:
        return {
            "type": "unknown",
            "summary": "体重趋势数据不足，暂不进行趋势分析",
            "focus": "综合调整",
            "weights": [],
            "change": 0
        }

    trend_type = trend_data.get("type")
    change = trend_data.get("change", 0)
    weights = trend_data.get("weights", [])

    if trend_type == "up":
        summary = f"📈 最近体重呈持续上升趋势（约 +{round(change,1)}kg）"
        focus = "减重"
    elif trend_type == "down":
        summary = f"📉 最近体重呈持续下降趋势（约 {round(change,1)}kg）"
        focus = "维持/巩固"
    elif trend_type == "stable":
        summary = "⚖️ 体重整体保持稳定"
        focus = "维持"
    else:
        summary = "⚠️ 无法明确判断体重趋势"
        focus = "综合调整"

    return {
        "type": trend_type,
        "summary": summary,
        "focus": focus,        # ✅ 永远存在
        "weights": weights,
        "change": change
    }


def find_optimal_food_combination(target_protein, target_calories=None, food_types=None, budget_constraint=None):
    """
    使用贪心算法找到最佳食物组合
    target_protein: 目标蛋白质(克)
    target_calories: 目标热量(可选)
    food_types: 可选食物类别列表
    budget_constraint: 预算约束(元/餐)
    """
    if food_types is None:
        food_types = ["proteins", "vegetables", "carbs"]
    
    # 收集所有符合条件的食物
    all_foods = []
    for category in food_types:
        if category in FOOD_DATABASE:
            for food_name, food_info in FOOD_DATABASE[category].items():
                # 添加食物信息
                food_item = {
                    "name": food_name,
                    "category": category,
                    "protein_per_100g": food_info.get("protein_g", 0),
                    "calories_per_100g": food_info.get("calories", 0),
                    "price_per_100g": food_info.get("price_per_100g", 10),  # 默认10元/100g
                    "unit": food_info.get("unit", "克"),
                    "weight_per_unit": food_info.get("weight_per_unit", 100)
                }
                all_foods.append(food_item)
    
    # 按蛋白质密度排序(蛋白质/热量)
    all_foods.sort(key=lambda x: x["protein_per_100g"] / max(x["calories_per_100g"], 1), reverse=True)
    
    solutions = []
    
    # 尝试不同的食物组合
    for i in range(min(5, len(all_foods))):  # 尝试前5种高蛋白质密度食物
        main_food = all_foods[i]
        
        # 计算主要食物的分量
        protein_from_main = target_protein * 0.7  # 70%蛋白质来自主要食物
        main_amount = (protein_from_main / main_food["protein_per_100g"]) * 100
        
        # 确保分量合理(50-300g)
        main_amount = max(50, min(main_amount, 300))
        
        # 计算剩余蛋白质
        remaining_protein = target_protein - (main_amount * main_food["protein_per_100g"] / 100)
        
        # 选择补充食物
        supplement_foods = []
        for j in range(len(all_foods)):
            if j == i:  # 跳过主要食物
                continue
                
            food = all_foods[j]
            if food["category"] == "proteins" and remaining_protein > 0:
                # 计算补充食物的分量
                supp_amount = (remaining_protein / food["protein_per_100g"]) * 100
                supp_amount = max(30, min(supp_amount, 150))  # 30-150g
                
                supplement_foods.append({
                    "name": food["name"],
                    "amount_g": round(supp_amount),
                    "protein_g": round(supp_amount * food["protein_per_100g"] / 100, 1),
                    "calories": round(supp_amount * food["calories_per_100g"] / 100, 1),
                    "price": round(supp_amount * food["price_per_100g"] / 100, 2)
                })
                
                remaining_protein = 0
                break
        
        # 计算总营养
        total_protein = round(main_amount * main_food["protein_per_100g"] / 100, 1)
        total_calories = round(main_amount * main_food["calories_per_100g"] / 100, 1)
        total_price = round(main_amount * main_food["price_per_100g"] / 100, 2)
        
        for supp in supplement_foods:
            total_protein += supp["protein_g"]
            total_calories += supp["calories"]
            total_price += supp["price"]
        
        # 添加蔬菜(固定)
        vegetable_options = list(FOOD_DATABASE["vegetables"].items())
        import random
        vegetable1 = random.choice(vegetable_options[:3])  # 从常见蔬菜中选
        vegetable2 = random.choice(vegetable_options[3:])  # 从其他蔬菜中选
        
        veg_amount = 150  # 每种蔬菜150g
        
        solution = {
            "main_food": {
                "name": main_food["name"],
                "amount_g": round(main_amount),
                "protein_g": round(main_amount * main_food["protein_per_100g"] / 100, 1),
                "calories": round(main_amount * main_food["calories_per_100g"] / 100, 1),
                "price": round(main_amount * main_food["price_per_100g"] / 100, 2)
            },
            "supplement_foods": supplement_foods,
            "vegetables": [
                {
                    "name": vegetable1[0],
                    "amount_g": veg_amount,
                    "calories": round(veg_amount * vegetable1[1]["calories"] / 100, 1),
                    "price": round(veg_amount * vegetable1[1]["price_per_100g"] / 100, 2)
                },
                {
                    "name": vegetable2[0],
                    "amount_g": veg_amount,
                    "calories": round(veg_amount * vegetable2[1]["calories"] / 100, 1),
                    "price": round(veg_amount * vegetable2[1]["price_per_100g"] / 100, 2)
                }
            ],
            "total": {
                "protein_g": total_protein,
                "calories": total_calories + round(veg_amount * (vegetable1[1]["calories"] + vegetable2[1]["calories"]) / 100, 1),
                "price": total_price + round(veg_amount * (vegetable1[1]["price_per_100g"] + vegetable2[1]["price_per_100g"]) / 100, 2)
            }
        }
        
        solutions.append(solution)
    
    # 按性价比排序(蛋白质/价格)
    solutions.sort(key=lambda x: x["total"]["protein_g"] / max(x["total"]["price"], 0.1), reverse=True)
    
    return solutions[0] if solutions else None


def generate_protein_recommendation(weight, bodyfat_level, activity_level="moderate"):
    """生成详细的蛋白质摄入建议"""
    recommendations = []
    
    if bodyfat_level in ["偏高", "过高"]:  # 减脂期
        protein_g_per_kg = 1.8
        goal = "减脂"
    elif bodyfat_level == "偏低":  # 增肌期
        protein_g_per_kg = 1.5
        goal = "增肌/维持"
    else:  # 维持期
        protein_g_per_kg = 1.2
        goal = "维持健康"
    
    total_protein_g = round(weight * protein_g_per_kg, 1)
    recommendations.append(f"【蛋白质摄入】基于您的体重({weight}kg)和{goal}目标，建议每日摄入约{total_protein_g}g蛋白质（{protein_g_per_kg}g/kg）。")
    
    # 各餐蛋白质分配
    meals = {
        "早餐": {"protein_g": round(total_protein_g * 0.25, 1), "calories": None},
        "午餐": {"protein_g": round(total_protein_g * 0.35, 1), "calories": None},
        "晚餐": {"protein_g": round(total_protein_g * 0.25, 1), "calories": None},
        "加餐": {"protein_g": round(total_protein_g * 0.15, 1), "calories": None}
    }
    
    recommendations.append("【分配建议】:")
    for meal, data in meals.items():
        recommendations.append(f"  • {meal}: {data['protein_g']}g蛋白质")
    
    return recommendations, meals, total_protein_g


def generate_meal_plan_with_optimization(weight, total_protein_g, bodyfat_level, bmr=None, activity_level="moderate"):
    """使用优化算法生成具体的餐单"""
    suggestions = []
    meal_details = {}
    
    # 计算每日热量需求
    if bmr:
        activity_factors = {
            "sedentary": 1.2,
            "light": 1.375,
            "moderate": 1.55,
            "active": 1.725,
            "very_active": 1.9
        }
        factor = activity_factors.get(activity_level, 1.55)
        tdee = round(bmr * factor)
        
        if bodyfat_level in ["偏高", "过高"]:
            daily_calories = tdee - 300
        elif bodyfat_level == "偏低":
            daily_calories = tdee + 200
        else:
            daily_calories = tdee
    else:
        daily_calories = 2000  # 默认值
    
    # 各餐热量分配
    meal_calories = {
        "早餐": round(daily_calories * 0.25),
        "午餐": round(daily_calories * 0.35),
        "晚餐": round(daily_calories * 0.25),
        "加餐": round(daily_calories * 0.15)
    }
    
    # 各餐蛋白质目标
    protein_targets = {
        "早餐": round(total_protein_g * 0.25),
        "午餐": round(total_protein_g * 0.35),
        "晚餐": round(total_protein_g * 0.25),
        "加餐": round(total_protein_g * 0.15)
    }
    
    suggestions.append(f"【热量分配】每日总热量: {daily_calories}kcal")
    suggestions.append(f"  • 早餐: {meal_calories['早餐']}kcal, 蛋白质: {protein_targets['早餐']}g")
    suggestions.append(f"  • 午餐: {meal_calories['午餐']}kcal, 蛋白质: {protein_targets['午餐']}g")
    suggestions.append(f"  • 晚餐: {meal_calories['晚餐']}kcal, 蛋白质: {protein_targets['晚餐']}g")
    suggestions.append(f"  • 加餐: {meal_calories['加餐']}kcal, 蛋白质: {protein_targets['加餐']}g")
    suggestions.append("")
    
    # 为每餐生成食物组合
    meals = ["早餐", "午餐", "晚餐", "加餐"]
    
    for meal in meals:
        target_protein = protein_targets[meal]
        target_calories = meal_calories[meal]
        
        # 根据餐次调整食物类型
        if meal == "早餐":
            food_types = ["proteins", "carbs"]  # 早餐包含蛋白质和碳水
        elif meal == "加餐":
            food_types = ["proteins"]  # 加餐主要是蛋白质
        else:
            food_types = ["proteins", "vegetables", "carbs"]  # 正餐包含所有类型
        
        # 为减脂期调整
        if bodyfat_level in ["偏高", "过高"] and meal in ["午餐", "晚餐"]:
            # 减脂期晚餐减少碳水
            if meal == "晚餐":
                food_types = ["proteins", "vegetables"]  # 晚餐无碳水
        
        # 查找最优食物组合
        optimal_meal = find_optimal_food_combination(
            target_protein=target_protein,
            target_calories=target_calories,
            food_types=food_types
        )
        
        if optimal_meal:
            suggestions.append(f"🍽️ 【{meal}】蛋白质目标: {target_protein}g, 热量目标: {target_calories}kcal")
            suggestions.append(f"  🥩 主菜: {optimal_meal['main_food']['amount_g']}g {optimal_meal['main_food']['name']}")
            suggestions.append(f"    蛋白质: {optimal_meal['main_food']['protein_g']}g, 热量: {optimal_meal['main_food']['calories']}kcal")
            
            for supp in optimal_meal["supplement_foods"]:
                suggestions.append(f"  🥗 辅菜: {supp['amount_g']}g {supp['name']}")
                suggestions.append(f"    蛋白质: {supp['protein_g']}g, 热量: {supp['calories']}kcal")
            
            for veg in optimal_meal["vegetables"]:
                suggestions.append(f"  🥦 蔬菜: {veg['amount_g']}g {veg['name']}")
                suggestions.append(f"    热量: {veg['calories']}kcal")
            
            suggestions.append(f"  📊 本餐总计: 蛋白质{optimal_meal['total']['protein_g']}g, 热量{optimal_meal['total']['calories']}kcal")
            suggestions.append(f"  💰 估算价格: ¥{optimal_meal['total']['price']}")
            suggestions.append("")
            
            # 存储详细信息
            meal_details[meal] = {
                "target_protein": target_protein,
                "target_calories": target_calories,
                "actual_protein": optimal_meal["total"]["protein_g"],
                "actual_calories": optimal_meal["total"]["calories"],
                "price": optimal_meal["total"]["price"],
                "foods": [optimal_meal["main_food"]] + optimal_meal["supplement_foods"] + optimal_meal["vegetables"]
            }
    
    # 总结
    suggestions.append("📈 【今日营养总结】:")
    total_actual_protein = sum(meal_details[m]["actual_protein"] for m in meal_details)
    total_actual_calories = sum(meal_details[m]["actual_calories"] for m in meal_details)
    total_price = sum(meal_details[m]["price"] for m in meal_details)
    
    suggestions.append(f"  • 总蛋白质: {total_actual_protein}g (目标: {total_protein_g}g)")
    suggestions.append(f"  • 总热量: {total_actual_calories}kcal (目标: {daily_calories}kcal)")
    suggestions.append(f"  • 总花费: ¥{round(total_price, 2)}")
    suggestions.append(f"  • 蛋白质/热量比: {round(total_actual_protein * 4 / total_actual_calories * 100, 1)}%")
    
    protein_ratio = (total_actual_protein / total_protein_g) * 100
    if protein_ratio > 95 and protein_ratio < 105:
        suggestions.append(f"  ✅ 蛋白质摄入在目标范围内 ({protein_ratio:.1f}%)")
    else:
        suggestions.append(f"  ⚠️ 蛋白质摄入偏离目标 ({protein_ratio:.1f}%)")
    
    return suggestions, meal_details

def analyze_weight_trend_from_history(weights, min_points=3):
    """
    根据历史体重判断趋势
    """
    if not weights or len(weights) < min_points:
        return {
            "type": "insufficient",
            "focus": "维持",
            "summary": "历史数据不足，暂时以维持健康为主"
        }

    deltas = [weights[i] - weights[i - 1] for i in range(1, len(weights))]
    total_change = weights[-1] - weights[0]

    # 基本稳定
    if max(weights) - min(weights) < 0.5:
        return {
            "type": "stable",
            "focus": "维持",
            "summary": "体重整体稳定，建议保持当前饮食和活动水平"
        }

    # 单调上升
    if all(d > 0 for d in deltas):
        return {
            "type": "up",
            "focus": "减重",
            "summary": f"体重连续上升（+{total_change:.1f}kg），建议进入温和减重阶段"
        }

    # 单调下降
    if all(d < 0 for d in deltas):
        return {
            "type": "down",
            "focus": "增肌/维持",
            "summary": f"体重持续下降（{total_change:.1f}kg），注意避免肌肉流失"
        }

    # 波动但总体上升
    if total_change > 0:
        return {
            "type": "up_fluctuating",
            "focus": "减重",
            "summary": f"体重虽有波动但总体上升（+{total_change:.1f}kg）"
        }

    # 波动但总体下降
    return {
        "type": "down_fluctuating",
        "focus": "维持",
        "summary": f"体重整体下降（{total_change:.1f}kg），趋势良好"
    }


@app.route("/api/ai/suggest", methods=["POST"])
def ai_suggest():

    if request.method == "OPTIONS":
        response = jsonify({"ok": True})
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        return response

    data = request.json
    weight_history = data.get("weightHistory")
    if not isinstance(weight_history, list):
        weight_history = []
    weight = data.get("weight")
    bodyfat = data.get("bodyFat")
    height = data.get("height")
    age = data.get("age", 30)
    gender = data.get("gender", "male")
    activity_level = data.get("activity", "moderate")
    trend_data = data.get("trend")
    print("DEBUG trend_data:", trend_data, type(trend_data))

    
    suggestions = []
    details = {}
    
    # 计算健康指标
    metrics = calculate_health_metrics(weight, height, bodyfat, age, gender)
    bodyfat_level_str = metrics["bodyfat_level"]["level"] if metrics["bodyfat_level"] else "正常"

    
    # 基础评估
    suggestions.append(f"📊 【健康评估】")
    if metrics["bmi"]:
        suggestions.append(f"  • BMI指数: {metrics['bmi']}")
        if metrics["bmi"] < 18.5:
            suggestions.append("  ⚠️ BMI偏轻，建议适当增重")
        elif metrics["bmi"] < 24:
            suggestions.append("  ✅ BMI在健康范围")
        elif metrics["bmi"] < 28:
            suggestions.append("  ⚠️ BMI超重，建议减重")
        else:
            suggestions.append("  ❌ BMI肥胖，强烈建议减重")
    
    if bodyfat and metrics["bodyfat_level"]:
        level_info = metrics["bodyfat_level"]
        suggestions.append(f"  • 体脂率: {bodyfat}% - 等级: {level_info['level']}")
    
    if metrics["bmr"]:
        suggestions.append(f"  • 基础代谢率(BMR): {metrics['bmr']} kcal/天")
        activity_factors = {
            "sedentary": 1.2,
            "light": 1.375,
            "moderate": 1.55,
            "active": 1.725,
            "very_active": 1.9
        }
        factor = activity_factors.get(activity_level, 1.55)
        tdee = round(metrics["bmr"] * factor)
        suggestions.append(f"  • 每日总消耗(TDEE): 约{tdee} kcal (基于{activity_level}活动水平)")
        details["tdee"] = tdee
        details["bmr"] = metrics["bmr"]
    
    suggestions.append("")

    # =============================
    # 体重趋势分析（核心新增）
    # =============================
    trend_result = analyze_weight_trend_from_history(weight_history)

    suggestions.append("📈 【体重趋势分析】")
    suggestions.append(f"  • {trend_result['summary']}")
    suggestions.append("")


    details["trend"] = trend_result

    
    # 蛋白质建议
    bodyfat_level_str = metrics["bodyfat_level"]["level"] if metrics["bodyfat_level"] else "正常"
    protein_recommendations, meals_target, total_protein_g = generate_protein_recommendation(
        weight, bodyfat_level_str, activity_level
    )

    protein_recommendations, meals_target, total_protein_g = generate_protein_recommendation(
    weight, bodyfat_level_str, activity_level
)

    # 根据体重趋势微调蛋白质目标
    focus = trend_result.get("focus", "综合调整")

    if focus == "减重":
        total_protein_g = round(total_protein_g * 1.05, 1)  # 减重期提高蛋白质
        suggestions.append("  🔧 根据体重上升趋势，已适当提高蛋白质比例以保护肌肉")
    elif focus == "维持/巩固":
        suggestions.append("  🔧 根据体重下降趋势，建议维持当前蛋白质摄入水平")

    suggestions.extend(protein_recommendations)
    details["daily_protein_g"] = total_protein_g
    
    # 生成优化餐单
    suggestions.append("")
    suggestions.append("🍽️ 【优化餐单 - 基于数学最优选取】")
    
    meal_suggestions, meal_details = generate_meal_plan_with_optimization(
        weight, total_protein_g, bodyfat_level_str, 
        metrics.get("bmr"), activity_level
    )
    suggestions.extend(meal_suggestions)
    details["meal_plan"] = meal_details
    
    # 补充建议
    suggestions.append("")
    suggestions.append("💡 【饮食建议】:")

    # 趋势导向建议
    if trend_result["focus"] == "减重":
        suggestions.append("  📌 趋势重点：减重控制")
        suggestions.append("    ✓ 严格记录零食与含糖饮料")
        suggestions.append("    ✓ 晚餐减少碳水，增加蔬菜和蛋白质")
        suggestions.append("    ✓ 注意隐藏热量（酱料、油脂）")
    elif trend_result["focus"] == "维持/巩固":
        suggestions.append("  📌 趋势重点：成果巩固")
        suggestions.append("    ✓ 保持当前饮食节奏")
        suggestions.append("    ✓ 避免因体重下降而过度节食")
        suggestions.append("    ✓ 关注训练恢复与睡眠质量")
    elif trend_result["focus"] == "维持":
        suggestions.append("  📌 趋势重点：稳定管理")
        suggestions.append("    ✓ 可根据目标微调热量摄入")
        suggestions.append("    ✓ 重点关注长期可持续性")

    
    if bodyfat_level_str in ["偏高", "过高"]:
        suggestions.append("  • 减脂期重点:")
        suggestions.append("    ✓ 保证足够蛋白质摄入，防止肌肉流失")
        suggestions.append("    ✓ 控制碳水摄入，尤其晚餐")
        suggestions.append("    ✓ 多吃高纤维蔬菜增加饱腹感")
        suggestions.append("    ✓ 减少烹饪用油，避免油炸")
    elif bodyfat_level_str == "偏低":
        suggestions.append("  • 增肌期重点:")
        suggestions.append("    ✓ 保证热量盈余(约300-500kcal)")
        suggestions.append("    ✓ 训练前后补充快吸收碳水")
        suggestions.append("    ✓ 增加健康脂肪摄入")
        suggestions.append("    ✓ 保证每餐都有蛋白质")
    else:
        suggestions.append("  • 维持期重点:")
        suggestions.append("    ✓ 保持蛋白质摄入稳定")
        suggestions.append("    ✓ 多样化食物选择")
        suggestions.append("    ✓ 注意营养均衡")
    
    suggestions.append("")
    suggestions.append("⏰ 【进餐时间建议】:")
    suggestions.append("  • 早餐: 起床后1小时内")
    suggestions.append("  • 午餐: 早餐后4-5小时")
    suggestions.append("  • 加餐: 训练前后或下午")
    suggestions.append("  • 晚餐: 睡前3小时前完成")
    
    suggestions.append("")
    suggestions.append("💧 【饮水建议】:")
    suggestions.append(f"  • 每日目标: {round(weight * 35)}ml (约{round(weight * 35 / 250)}杯水)")
    suggestions.append("  • 运动前2小时: 500ml")
    suggestions.append("  • 运动中: 每15分钟150-200ml")
    suggestions.append("  • 运动后: 补充流失体重的1.5倍水分")
    
    return jsonify({
        "ok": True,
        "suggestions": suggestions,
        "details": details,
        "metrics": metrics
    })


@app.route("/api/calculate_meal", methods=["POST"])
def calculate_custom_meal():
    """自定义计算食物组合"""
    data = request.json
    
    target_protein = data.get("target_protein", 30)
    target_calories = data.get("target_calories")
    food_types = data.get("food_types", ["proteins", "vegetables", "carbs"])
    budget = data.get("budget")
    
    result = find_optimal_food_combination(
        target_protein=target_protein,
        target_calories=target_calories,
        food_types=food_types,
        budget_constraint=budget
    )
    
    if result:
        return jsonify({
            "ok": True,
            "meal": result,
            "summary": f"蛋白质: {result['total']['protein_g']}g, 热量: {result['total']['calories']}kcal, 价格: ¥{result['total']['price']}"
        })
    else:
        return jsonify({
            "ok": False,
            "error": "无法找到合适的食物组合"
        })


@app.route("/api/foods/search", methods=["GET"])
def search_foods():
    """搜索食物"""
    query = request.args.get("q", "").lower()
    category = request.args.get("category")
    
    results = []
    
    for cat, foods in FOOD_DATABASE.items():
        if category and cat != category:
            continue
            
        for name, info in foods.items():
            if query in name.lower():
                food_data = {
                    "name": name,
                    "category": cat,
                    "protein_g_per_100g": info.get("protein_g", 0),
                    "calories_per_100g": info.get("calories", 0),
                    "carbs_g_per_100g": info.get("carbs_g", 0),
                    "fat_g_per_100g": info.get("fat_g", 0),
                    "price_per_100g": info.get("price_per_100g", 0)
                }
                results.append(food_data)
    
    return jsonify({
        "ok": True,
        "count": len(results),
        "foods": results[:50]  # 限制返回数量
    })


@app.route("/api/foods/calculate", methods=["POST"])
def calculate_food_combo():
    """计算食物组合的营养"""
    data = request.json
    
    foods = data.get("foods", [])  # 格式: [{"name": "鸡胸肉", "amount_g": 150}, ...]
    
    total = {
        "protein_g": 0,
        "calories": 0,
        "carbs_g": 0,
        "fat_g": 0,
        "price": 0
    }
    
    details = []
    
    for food_item in foods:
        food_name = food_item["name"]
        amount_g = food_item["amount_g"]
        
        # 在所有类别中查找食物
        found = False
        for category, foods_dict in FOOD_DATABASE.items():
            if food_name in foods_dict:
                food_info = foods_dict[food_name]
                
                multiplier = amount_g / 100
                
                food_calc = {
                    "name": food_name,
                    "category": category,
                    "amount_g": amount_g,
                    "protein_g": round(food_info.get("protein_g", 0) * multiplier, 1),
                    "calories": round(food_info.get("calories", 0) * multiplier, 1),
                    "carbs_g": round(food_info.get("carbs_g", 0) * multiplier, 1),
                    "fat_g": round(food_info.get("fat_g", 0) * multiplier, 1),
                    "price": round(food_info.get("price_per_100g", 0) * multiplier, 2)
                }
                
                details.append(food_calc)
                
                # 累加总计
                total["protein_g"] += food_calc["protein_g"]
                total["calories"] += food_calc["calories"]
                total["carbs_g"] += food_calc["carbs_g"]
                total["fat_g"] += food_calc["fat_g"]
                total["price"] += food_calc["price"]
                
                found = True
                break
        
        if not found:
            return jsonify({
                "ok": False,
                "error": f"未找到食物: {food_name}"
            }), 400
    
    # 计算宏量营养素比例
    if total["calories"] > 0:
        total["protein_calories"] = total["protein_g"] * 4
        total["carbs_calories"] = total["carbs_g"] * 4
        total["fat_calories"] = total["fat_g"] * 9
        
        total["protein_percent"] = round((total["protein_calories"] / total["calories"]) * 100, 1)
        total["carbs_percent"] = round((total["carbs_calories"] / total["calories"]) * 100, 1)
        total["fat_percent"] = round((total["fat_calories"] / total["calories"]) * 100, 1)
    
    return jsonify({
        "ok": True,
        "details": details,
        "total": total
    })


if __name__ == "__main__":
    print("=" * 60)
    print("增强版体重分析AI服务器已启动(优化算法版)")
    print("接口列表:")
    print("  GET  /api/weight           - 获取模拟体重数据")
    print("  POST /api/ai/suggest       - 获取个性化饮食建议(包含优化餐单)")
    print("  POST /api/calculate_meal   - 根据目标计算最佳食物组合")
    print("  GET  /api/foods/search     - 搜索食物")
    print("  POST /api/foods/calculate  - 计算食物组合营养")
    print("=" * 60)
    
    app.run(host="0.0.0.0", port=5002, debug=True)