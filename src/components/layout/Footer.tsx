import React from 'react';
import { Facebook, Instagram, Mail, Phone, MapPin } from 'lucide-react';
import { useAppNavigation } from '../../App';
import { COMPANY_ADDRESS_LINES } from '../../constants/companyContact';
import { BrandLogo } from '../common/BrandLogo';
import { LoadingLink } from '../common/LoadingLink';
import { sellerAppUrl } from '../../utils/sellerAppUrl';

export const Footer: React.FC = () => {
  const { navigatingId, navigateWithLoading, triggerExternalLoading } = useAppNavigation();

  const handleLegalNavigate = (path: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    navigateWithLoading(path, undefined, `footer-legal-${path}`);
  };

  return (
    <footer data-app-footer="true" className="bg-[#0c3976] text-white border-t border-white/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
          {/* Brand Column */}
          <div>
            <BrandLogo className="h-10 w-32 object-contain mb-4" />
            <p className="text-white/90 text-sm leading-relaxed mb-4">
              A premium global marketplace platform with a clean, modern design — supporting global commerce for buyers and sellers worldwide.
            </p>
            <div className="flex space-x-4">
              <a
                href="https://www.facebook.com/share/1CyzEayD3E/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="AGTRENZ Facebook"
                className="text-white/90 hover:text-white transition-colors"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://www.instagram.com/beauzead?igsh=ZTgwa2lhdTRwNjN4"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="AGTRENZ Instagram"
                className="text-white/90 hover:text-white transition-colors"
              >
                <Instagram className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Legal Links */}
          <div>
            <h4 className="text-white font-bold tracking-wide mb-4">Legal</h4>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => handleLegalNavigate('/privacy-policy')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLegalNavigate('/terms-of-service')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLegalNavigate('/shipping-policy')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2"
                >
                  Shipping Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLegalNavigate('/refund-policy')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2"
                >
                  Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLegalNavigate('/terms-and-conditions')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2"
                >
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>
          </div>

          {/* Business Links */}
          <div>
            <h4 className="text-white font-bold tracking-wide mb-4">Business</h4>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => triggerExternalLoading(sellerAppUrl('/seller/signup'), 'footer-seller')}
                  disabled={Boolean(navigatingId)}
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm inline-flex items-center gap-2 disabled:opacity-60"
                >
                  Become a Seller
                </button>
              </li>

              <li>
                <LoadingLink
                  to="/about"
                  navId="footer-about"
                  loadingText="Loading..."
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm inline-flex items-center gap-2"
                >
                  About Us
                </LoadingLink>
              </li>
              <li>
                <LoadingLink
                  to="/contact"
                  navId="footer-contact"
                  loadingText="Loading..."
                  className="text-white/90 hover:text-white hover:underline transition-colors text-sm inline-flex items-center gap-2"
                >
                  Contact Us
                </LoadingLink>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-white font-bold tracking-wide mb-4">Contact Us</h4>
            <ul className="space-y-3">
              <li className="flex items-start space-x-2">
                <MapPin className="h-5 w-5 text-white flex-shrink-0 mt-0.5" />
                <span className="text-white/90 text-sm">
                  {COMPANY_ADDRESS_LINES[0]}<br />
                  {COMPANY_ADDRESS_LINES[1]}
                </span>
              </li>
              <li className="flex items-center space-x-2">
                <Phone className="h-5 w-5 text-white" />
                <a href="tel:+447555394997" className="text-white/90 hover:text-white hover:underline transition-colors text-sm">
                  +44 7555394997
                </a>
              </li>
              <li className="flex items-center space-x-2">
                <Mail className="h-5 w-5 text-white" />
                <a href="mailto:support@agtrenz.com" className="text-white/90 hover:text-white hover:underline transition-colors text-sm">
                  support@agtrenz.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="border-t border-white/20 pt-8 pb-6">
          <div className="flex flex-col items-center gap-4">
            <p className="text-white/90 text-xs">Cash on Delivery is available for eligible orders.</p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/20 pt-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-white/90 text-sm mb-4 md:mb-0">
              &copy; 2026 AGTRENZ. All rights reserved.
            </p>
            <p className="text-white/90 text-sm">INDIA | UNITED KINGDOM | KENYA</p>
          </div>
        </div>
      </div>
    </footer>
  );
};
