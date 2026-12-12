// Read public branding before modules create translated labels.
const config=await fetch('/api/v1/guest/comm/config',{signal:AbortSignal.timeout(5000)})
  .then(response=>response.ok?response.json():null).catch(()=>null);
export const theme=config?.data?.web_theme||{};
export const siteLogo=config?.data?.logo;
