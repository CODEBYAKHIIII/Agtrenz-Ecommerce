import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Facebook, Instagram, Mail, Phone, MapPin, Loader2 } from 'lucide-react';
import { COMPANY_ADDRESS_LINES } from '../../constants/companyContact';
import { BrandLogo } from '../common/BrandLogo';
import { sellerAppUrl } from '../../utils/sellerAppUrl';

export const Footer: React.FC = () => {
  const navigate = useNavigate();
  const [legalLoadingPath, setLegalLoadingPath] = useState<string | null>(null);

  const handleLegalNavigate = (path: string) => {
    setLegalLoadingPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      navigate(path);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setLegalLoadingPath(null);
    }, 220);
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
                <button onClick={() => handleLegalNavigate('/privacy-policy')} disabled={legalLoadingPath !== null} className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2">
                  {legalLoadingPath === '/privacy-policy' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Privacy Policy
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalNavigate('/terms-of-service')} disabled={legalLoadingPath !== null} className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2">
                  {legalLoadingPath === '/terms-of-service' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Terms of Service
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalNavigate('/shipping-policy')} disabled={legalLoadingPath !== null} className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2">
                  {legalLoadingPath === '/shipping-policy' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Shipping Policy
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalNavigate('/refund-policy')} disabled={legalLoadingPath !== null} className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2">
                  {legalLoadingPath === '/refund-policy' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Refund Policy
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalNavigate('/terms-and-conditions')} disabled={legalLoadingPath !== null} className="text-white/90 hover:text-white hover:underline transition-colors text-sm disabled:opacity-60 flex items-center gap-2">
                  {legalLoadingPath === '/terms-and-conditions' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
                <a href={sellerAppUrl('/seller/signup')} className="text-white/90 hover:text-white hover:underline transition-colors text-sm">
                  Become a Seller
                </a>
              </li>

              <li>
                <Link to="/about" className="text-white/90 hover:text-white hover:underline transition-colors text-sm">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-white/90 hover:text-white hover:underline transition-colors text-sm">
                  Contact Us
                </Link>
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
