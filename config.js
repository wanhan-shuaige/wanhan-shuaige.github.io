/**
 * 全局运行配置
 * 修改 MODE 即可切换
 */

window.APP_CONFIG = {
    MODE: 'test', // 'test' | 'prod'

    test: {
        API_BASE: 'http://localhost:5002',
        ENABLE_AI_TEST_PANEL: true
    },

    prod: {
        API_BASE: '', // 同源，例如 https://your-domain.com
        ENABLE_AI_TEST_PANEL: false
    }
};
