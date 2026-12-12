import {get} from './api.js?v=71f53c7fedb724ca';

// Reuse the public settings request for the landing page and authentication.
const config=await get('guest/comm/config').catch(()=>null);
export const theme=config?.web_theme||{};
export const siteLogo=config?.logo;
export const siteName=config?.app_name||'快猫';
