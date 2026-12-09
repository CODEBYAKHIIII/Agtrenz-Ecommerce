const SELLER_APP_ORIGIN = 'https://sellers.agtrenz.com';
const BUYER_APP_ORIGIN = 'https://www.agtrenz.com';

export const sellerAppUrl = (path = '/seller') =>
  new URL(path, SELLER_APP_ORIGIN).toString();

export const buyerAppUrl = (path = '/') =>
  new URL(path, BUYER_APP_ORIGIN).toString();

export const isSellerPortalHost = () =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'sellers.agtrenz.com' ||
    window.location.hostname === 'www.sellers.agtrenz.com');
