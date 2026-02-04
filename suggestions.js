/**
 * suggestions.js
 * 规则化建议生成器（不接 AI）
 *
 * 使用示例:
 *   const sugg = generateSuggestions({ weight, bodyFat, height, age, gender, tdee, bmr, recentReadings });
 *   renderSuggestions("#ai-suggest-box", sugg.list);
 */

/////////////////////// helpers ///////////////////////
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/** 分类体脂（通用成人大致区间，仅作建议参考） */
function classifyBodyFat(bodyFat, gender) {
  if (gender === "female") {
    if (bodyFat < 14) return "偏低（运动员/精瘦）";
    if (bodyFat < 21) return "优秀/偏瘦";
    if (bodyFat < 25) return "正常";
    if (bodyFat < 32) return "偏高";
    return "高（超标）";
  } else {
    if (bodyFat < 6) return "偏低（运动员/精瘦）";
    if (bodyFat < 14) return "优秀/偏瘦";
    if (bodyFat < 18) return "正常";
    if (bodyFat < 25) return "偏高";
    return "高（超标）";
  }
}

/** 用最近 N 次读数计算线性趋势（单位：kg/reading） */
function computeTrendSlope(readings) {
  // readings: [{ts:..., weight:..., bodyFat:...}, ...] length >= 2
  if (!readings || readings.length < 2) return 0;
  const n = readings.length;
  const xs = readings.map((_, i) => i);
  const ys = readings.map(r => r.weight);
  const xMean = (n - 1)/2;
  const yMean = ys.reduce((a,b)=>a+b,0)/n;
  let num = 0, den = 0;
  for (let i=0;i<n;i++){
    num += (xs[i]-xMean)*(ys[i]-yMean);
    den += (xs[i]-xMean)*(xs[i]-xMean);
  }
  return den === 0 ? 0 : num/den; // kg per reading index
}

/** 计算体重变化速率（kg/周），假设 readings 时间间隔稳定，或你可以传入时间差更精确 */
function slopePerWeek(slopePerReading, readingIntervalDays=1) {
  return slopePerReading * (7/readingIntervalDays);
}

/////////////////////// 核心生成逻辑 ///////////////////////
function generateSuggestions({
  weight,          // kg
  bodyFat,         // % e.g. 18.2
  height,          // cm
  age,
  gender="male",   // "male" / "female"
  bmr=null,
  tdee=null,
  recentReadings=[] // [{ts, weight, bodyFat}, ...] 最近 N 次
}) {
  // safe defaults
  const h_m = (height ? (height/100) : 1.7);
  const bmi = +(weight / (h_m*h_m)).toFixed(1);

  // bodyfat classification
  const bfClass = bodyFat != null ? classifyBodyFat(bodyFat, gender) : "未提供体脂数据";

  // trend
  const slope = computeTrendSlope(recentReadings); // kg per reading-index
  // estimate reading interval: infer from timestamps if present
  let readingIntervalDays = 1;
  if (recentReadings && recentReadings.length >= 2 && recentReadings[0].ts && recentReadings[1].ts) {
    const d0 = new Date(recentReadings[0].ts);
    const d1 = new Date(recentReadings[recentReadings.length-1].ts);
    const days = Math.max( (d1 - d0) / (1000*3600*24) / Math.max(1, recentReadings.length-1), 1 );
    readingIntervalDays = days;
  }
  const slopeKgPerWeek = slopePerWeek(slope, readingIntervalDays);

  // guess BMR/TDEE if not provided (Mifflin-St Jeor)
  let _bmr = bmr;
  if (!_bmr) {
    if (!age || !height) _bmr = Math.round(10*weight + 6.25*(h_m*100) - 5*(age||30) + (gender==="female" ? -161 : 5));
    else _bmr = Math.round(10*weight + 6.25*(h_m*100) - 5*age + (gender==="female" ? -161 : 5));
  }
  let _tdee = tdee || Math.round(_bmr * 1.4); // 保守值，低活动量默认1.4

  // 目标判定（结合体脂与 BMI）
  let goal = "维持体重";
  if (bodyFat != null) {
    // 优先按体脂判断
    if ((gender==="male" && bodyFat >= 25) || (gender==="female" && bodyFat >= 32)) goal = "减脂";
    else if ((gender==="male" && bodyFat < 8) || (gender==="female" && bodyFat < 14)) goal = "增肌/补脂";
    else {
      // 中间：看 slope
      if (slopeKgPerWeek > 0.25) goal = "轻微减脂（最近体重上升）";
      else if (slopeKgPerWeek < -0.25) goal = "轻微增重/增肌（最近体重下降）";
      else goal = "维持/改善体成分";
    }
  } else { // 无体脂时以 BMI 简单判断
    if (bmi >= 28) goal = "减脂";
    else if (bmi < 18.5) goal = "增肌/增重";
    else goal = "维持";
  }

  // 卡路里策略（守则化）
  let calorieAdvice;
  if (goal.includes("减脂")) {
    // 根据超标程度设定赤字
    // 若体脂极高则可 -500；轻微超标则 -200
    let deficit = 300;
    if ((gender==="male" && bodyFat >= 30) || (gender==="female" && bodyFat >= 36)) deficit = 500;
    else if ((gender==="male" && bodyFat >= 25) || (gender==="female" && bodyFat >= 32)) deficit = 350;
    calorieAdvice = {
      target: _tdee - deficit,
      range: `${_tdee - deficit - 100} ～ ${_tdee - deficit + 100}`,
      note: `推荐渐进热量赤字 ${deficit} kcal/天。目标每周体重变化 ~0.25–0.75 kg。`
    };
  } else if (goal.includes("增肌") || goal.includes("增重")) {
    const surplus = 250;
    calorieAdvice = {
      target: _tdee + surplus,
      range: `${_tdee + surplus - 100} ～ ${_tdee + surplus + 150}`,
      note: `推荐温和热量盈余 ${surplus} kcal/天，优先确保蛋白与抗阻训练。`
    };
  } else {
    calorieAdvice = {
      target: _tdee,
      range: `${_tdee - 150} ～ ${_tdee + 150}`,
      note: `以维持体重为主，结合体脂/趋势微调。`
    };
  }

  // 宏量营养分配（蛋白优先）
  // 蛋白：1.6~2.4 g/kg（减脂靠上限，增肌可用较高值）
  const proteinPerKg = goal.includes("减脂") ? 2.0 : (goal.includes("增肌") ? 1.8 : 1.6);
  const proteinG = Math.round(proteinPerKg * weight);
  const proteinKcal = proteinG * 4;

  // 脂肪：占总热量的 20%~35%，偏低/偏高基于目标
  let fatRatio = goal.includes("减脂") ? 0.25 : (goal.includes("增肌") ? 0.28 : 0.27);
  fatRatio = clamp(fatRatio, 0.2, 0.35);
  const fatKcal = Math.round(calorieAdvice.target * fatRatio);
  const fatG = Math.round(fatKcal / 9);

  // 碳水：剩余热量
  const carbKcal = Math.max(0, calorieAdvice.target - (proteinKcal + fatKcal));
  const carbG = Math.round(carbKcal / 4);

  // 一些行为/健康提示
  const tips = [];

  // 基础评估
  tips.push(`基础评估：BMI ${bmi}；体脂 ${bodyFat != null ? bodyFat + "%" : "未提供" }（${bfClass}）。`);
  tips.push(`最近体重趋势：${slopeKgPerWeek >= 0.1 ? `上升 (${slopeKgPerWeek.toFixed(2)} kg/周)` : (slopeKgPerWeek <= -0.1 ? `下降 (${Math.abs(slopeKgPerWeek).toFixed(2)} kg/周)` : `稳定（${slopeKgPerWeek.toFixed(2)} kg/周）`)}。`);

  // 目标与热量
  tips.push(`目标判定：${goal}。`);
  tips.push(`TDEE（估计）：${_tdee} kcal；建议目标热量：${calorieAdvice.target} kcal（范围 ${calorieAdvice.range}）。 ${calorieAdvice.note}`);

  // 宏量
  tips.push(`宏量目标（近似）：蛋白 ${proteinG} g/天（≈${proteinPerKg} g/kg），脂肪 ${fatG} g/天（≈${Math.round(fatRatio*100)}% 热量），碳水 ${carbG} g/天。`);

  // 营养学扩展知识（实用小贴士）
  tips.push("营养学要点：");
  tips.push("• 蛋白质：训练日每餐均衡蛋白（每餐 25–40 g），睡前可摄入 20–30 g 酪蛋白/乳清混合以防止夜间分解。");
  tips.push("• 优质脂肪：多摄入 ω-3（深海鱼、亚麻籽、核桃），避免大量反式脂肪。");
  tips.push("• 碳水化合物：以全谷物、根茎类为主，训练前后补充吸收更快的碳水有利恢复。");
  tips.push("• 纤维与蔬果：每日 25–35 g 纤维；多样蔬果保证维生素与抗氧化物。");
  tips.push("• 水分与电解质：每日至少 1.5–2 L 水（运动量大或流汗多时更多）；注意钠/钾电解质平衡。");
  tips.push("• 微量营养素：维生素 D、铁（女性注意）、钙与镁在能量代谢与骨骼/肌肉恢复上很重要，如有疑虑可检测血项。");
  tips.push("• 补剂（非必须）：优先乳清蛋白、鱼油、维生素 D；咖啡因可短期提升训练表现。");

  // 训练建议
  if (goal.includes("减脂")) {
    tips.push("训练：以抗阻训练为核心（每周 2–4 次），并搭配中低强度有氧 1–3 次；保证蛋白以保护肌肉。");
  } else if (goal.includes("增肌")) {
    tips.push("训练：以进阶抗阻/渐进过载为目标（每周 3–5 次），足够热量与蛋白支持肌肉合成。");
  } else {
    tips.push("训练：混合抗阻与间歇/耐力训练，注意恢复与渐进性负荷。");
  }

  // 风险提示
  tips.push("安全提醒：若体脂极低/极高或有内分泌/疾病史，请先咨询医生或营养师。每周体重波动 ±0.5 kg 为正常范围（含水分因素）。");

  // 可执行清单（给用户的短步骤）
  const actionables = [];
  actionables.push(`1) 设定短期目标（4 周）：目标每周体重变化约 0.25–0.7 kg。`);
  actionables.push(`2) 饮食：按上面热量范围设定日常目标，优先保证每日蛋白 ${proteinG} g。`);
  actionables.push(`3) 训练：保持每周至少 2 次抗阻训练。`);
  actionables.push(`4) 记录：每次读数同时记录体脂，保存至少 14 次数据以判断真实趋势。`);
  actionables.push(`5) 检查：每 4 周复盘一次（体脂、围度、训练强度、食物摄入），必要时调整热量 ±100–200 kcal。`);

  // 构建输出
  const suggestions = [
    "【快速摘要】",
    ...tips,
    "",
    "【可执行清单】",
    ...actionables
  ];

  return {
    ok: true,
    metrics: {
      bmi,
      bmr: _bmr,
      tdee: _tdee,
      bodyFat,
      slopeKgPerWeek: +slopeKgPerWeek.toFixed(3)
    },
    list: suggestions
  };
}

/////////////////////// 渲染到页面 ///////////////////////
function renderSuggestions(containerSelector, suggestionsList) {
  const el = document.querySelector(containerSelector);
  if (!el) return;
  el.innerHTML = "";
  suggestionsList.forEach(line => {
    const p = document.createElement("p");
    // 简单把标题用粗体显示
    if (line.startsWith("【") && line.endsWith("】")) {
      p.innerHTML = `<strong>${line}</strong>`;
    } else {
      p.textContent = line;
    }
    el.appendChild(p);
  });
}

/////////////////////// 实时订阅示例 ///////////////////////
/**
 * 示例：当你有定时读取 weight+bodyFat 的流程时（例如每次从秤/后端获取），
 * 调用 pushReading 来保留历史并自动更新建议。
 */
const _readingBuffer = [];
function pushReading(reading, containerSelector="#ai-suggest-box") {
  // reading = { ts: Date.now() 或 ISO 字符串, weight, bodyFat, height, age, gender }
  _readingBuffer.push(reading);
  // 保留最近 28 条（或者按天保留）
  if (_readingBuffer.length > 28) _readingBuffer.shift();

  // 构建参数并生成建议
  const last = _readingBuffer[_readingBuffer.length - 1];
  const recent = _readingBuffer.slice(); // 传副本
  const res = generateSuggestions({
    weight: last.weight,
    bodyFat: last.bodyFat,
    height: last.height,
    age: last.age,
    gender: last.gender,
    recentReadings: recent
  });
  renderSuggestions(containerSelector, res.list);
  return res;
}

/////////////////////// 导出 ///////////////////////
window.AISugg = {
  generateSuggestions,
  renderSuggestions,
  pushReading
};
