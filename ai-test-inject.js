/* ai-test-inject.js
   Test-only stable injector with user profile (height/age/gender).
   Replace your existing ai-test-inject.js with this file.
*/
(function () {
    const API_BASE = 'http://localhost:5002';
    const LS_KEY = 'ai_test_userinfo_v1';

    function createPanel() {
        const panel = document.createElement('div');
        panel.id = 'ai-test-panel';
        panel.style.position = 'fixed';
        panel.style.right = '12px';
        panel.style.bottom = '12px';
        panel.style.width = '340px';
        panel.style.maxHeight = '80vh';
        panel.style.overflow = 'auto';
        panel.style.padding = '12px';
        panel.style.border = '1px solid #ccc';
        panel.style.background = 'white';
        panel.style.zIndex = 99999;
        panel.innerHTML = `
            <h4 style="margin:4px 0">测试面板（Mock Server）</h4>

            <div style="margin-bottom:8px">
                <label>身高 (cm): <input id="ai-height" type="number" min="50" max="250" style="width:80px"></label>
                <label style="margin-left:8px">年龄: <input id="ai-age" type="number" min="6" max="120" style="width:60px"></label>
            </div>

            <div style="margin-bottom:8px">
                <label>性别:
                    <select id="ai-gender">
                        <option value="male">男</option>
                        <option value="female">女</option>
                        <option value="other">其他/不明</option>
                    </select>
                </label>

                <label style="margin-left:12px">单位:
                    <select id="ai-units">
                        <option value="kg">kg</option>
                        <option value="lb">lb</option>
                    </select>
                </label>
            </div>

            <div id="ai-weight" style="margin-bottom:8px">未读取体重</div>

            <div style="display:flex; gap:8px; margin-bottom:8px">
                <button id="ai-refresh">刷新体重</button>
                <button id="ai-get-suggest">获取 AI 建议</button>
                <button id="ai-save-profile">保存资料</button>
            </div>

            <div>
                <strong>AI 输出（调试）</strong>
                <pre id="ai-suggest-result" style="margin-top:8px;white-space:pre-wrap; height:140px; overflow:auto; border:1px solid #eee; padding:8px;"></pre>
            </div>
        `;
        document.body.appendChild(panel);
        return panel;
    }

    // localStorage helpers
    function loadUserInfo() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            return raw ? JSON.parse(raw) : { height: '', age: '', gender: 'male', units: 'kg' };
        } catch (e) {
            return { height: '', age: '', gender: 'male', units: 'kg' };
        }
    }
    function saveUserInfo(u) {
        localStorage.setItem(LS_KEY, JSON.stringify(u));
    }

    async function fetchWeight() {
        console.log('[AI TEST] fetch weight from', `${API_BASE}/api/weight`);
        const res = await fetch(`${API_BASE}/api/weight`);
        if (!res.ok) throw new Error('weight fetch failed ' + res.status);
        const json = await res.json();
        console.log('[AI TEST] weight response', json);
        return json;
    }

    async function fetchSuggest(payload) {
        console.log('[AI TEST] sending suggest payload:', payload);
        const res = await fetch(`${API_BASE}/api/ai/suggest`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            let text = await res.text().catch(()=>null);
            throw new Error('AI suggest failed ' + res.status + ' ' + text);
        }
        const json = await res.json();
        console.log('[AI TEST] suggest response', json);
        return json;
    }

    const panel = createPanel();
    const wdiv = panel.querySelector('#ai-weight');
    const refreshBtn = panel.querySelector('#ai-refresh');
    const sugBtn = panel.querySelector('#ai-get-suggest');
    const saveBtn = panel.querySelector('#ai-save-profile');
    const out = panel.querySelector('#ai-suggest-result');

    const inputHeight = panel.querySelector('#ai-height');
    const inputAge = panel.querySelector('#ai-age');
    const inputGender = panel.querySelector('#ai-gender');
    const inputUnits = panel.querySelector('#ai-units');

    // load stored user info
    const stored = loadUserInfo();
    inputHeight.value = stored.height ?? '';
    inputAge.value = stored.age ?? '';
    inputGender.value = stored.gender ?? 'male';
    inputUnits.value = stored.units ?? 'kg';

    saveBtn.addEventListener('click', () => {
        const ui = {
            height: parseFloat(inputHeight.value) || '',
            age: parseInt(inputAge.value) || '',
            gender: inputGender.value || 'male',
            units: inputUnits.value || 'kg'
        };
        saveUserInfo(ui);
        out.textContent = '已保存用户资料（本地）: ' + JSON.stringify(ui);
    });

    async function refresh() {
        wdiv.textContent = '读取中…';
        out.textContent = '';
        try {
            const j = await fetchWeight();

            // support both {current / units / history} and {weight / units}
            const weight = (typeof j.weight === 'number') ? j.weight : (j.current ?? j.weight);
            const units = j.units || inputUnits.value || 'kg';

            if (typeof weight !== 'number') {
                throw new Error('invalid weight field from server');
            }

            wdiv.textContent = `当前体重：${weight} ${units}`;
            wdiv.dataset.weight = weight;
        } catch (e) {
            console.error('[AI TEST] fetch weight error', e);
            wdiv.textContent = '读取失败（请确认 mock_server 正在运行并启用 CORS）';
            out.textContent = '[错误] ' + (e && e.message ? e.message : e);
        }
    }

    sugBtn.addEventListener('click', async () => {
        // collect user info
        const userInfo = {
            height: parseFloat(inputHeight.value) || null,
            age: parseInt(inputAge.value) || null,
            gender: inputGender.value || 'male',
            units: inputUnits.value || 'kg'
        };

        const weight = parseFloat(wdiv.dataset.weight || '0');
        if (!weight) {
            out.textContent = '没有有效体重，请先刷新体重';
            return;
        }

        // basic validation: ensure userInfo fields exist
        if (!userInfo.height || !userInfo.age) {
            out.textContent = '请先填写身高和年龄（并点击“保存资料”可记住）';
            return;
        }

        out.textContent = '获取中…';
        try {
            const payload = {
                weight: weight,
                height: userInfo.height,
                age: userInfo.age,
                gender: userInfo.gender,
                units: userInfo.units
            };

            const resp = await fetchSuggest(payload);
            if (resp && resp.ok) {
                // pretty print suggestions
                out.textContent = resp.suggestions.join('\n\n');
            } else {
                out.textContent = 'AI 返回异常：' + JSON.stringify(resp);
            }
        } catch (e) {
            console.error('[AI TEST] suggest error', e);
            out.textContent = '请求失败，请查看控制台：' + (e && e.message ? e.message : e);
        }
    });

    // auto refresh on load
    refresh();
})();
