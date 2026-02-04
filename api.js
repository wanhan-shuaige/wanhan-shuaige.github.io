(function () {
    const cfg = window.APP_CONFIG;
    const env = cfg[cfg.MODE];

    if (!env) {
        throw new Error('Invalid APP_CONFIG MODE');
    }

    window.API = {
        base: env.API_BASE,

        async getWeight() {
            const res = await fetch(`${this.base}/api/weight`);
            if (!res.ok) throw new Error('weight failed');
            return await res.json();
        },

        async getAISuggest(payload) {
            const res = await fetch(`${this.base}/api/ai/suggest`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error('ai failed');
            return await res.json();
        }
    };
})();
