import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',timeout:30000,workers:1,retries:0,
 use:{baseURL:process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:5293',headless:true,channel:process.env.PLAYWRIGHT_CHANNEL||undefined,trace:'retain-on-failure'},
 webServer:process.env.TEST_EXTERNAL_SERVER?undefined:{command:'npm run start -- --hostname 127.0.0.1 --port 5293',url:'http://127.0.0.1:5293',reuseExistingServer:!process.env.CI,timeout:60000}
});
