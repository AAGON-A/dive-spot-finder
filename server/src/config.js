import 'dotenv/config';

export const config = {
  port: process.env.PORT || 4000,
  diveSiteApiKey: process.env.DIVE_SITE_API_KEY || '',
  stormglassApiKey: process.env.STORMGLASS_API_KEY || '',
};
