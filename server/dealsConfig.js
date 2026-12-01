import { getCmsData } from './cmsStore.js';

/**
 * Returns live deals from Admin CMS (powers BOTH Mobile App AND Telegram Bot!)
 */
export function getAffiliateDeals() {
  return getCmsData().deals || [];
}
