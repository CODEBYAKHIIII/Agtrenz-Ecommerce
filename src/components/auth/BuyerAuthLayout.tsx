import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

interface BuyerAuthLayoutProps {
  pageTitle: string;
  children: React.ReactNode;
}

export const BuyerAuthLayout: React.FC<BuyerAuthLayoutProps> = ({ pageTitle, children }) => (
  <div
    className="buyer-auth-page"

  >
    <header className="buyer-auth-nav">
      <Link to="/" aria-label="Bzead home" className="inline-flex items-center">
        <BrandLogo className="h-10 w-32 object-contain" />
      </Link>
    </header>
    <main
      className="buyer-auth-main"

    >
      <section className="buyer-auth-intro" aria-hidden="true">
        <div className="buyer-auth-intro-content">
          <h1>Welcome to <strong>AGTRENZ.</strong><br />The Largest International<br />Marketplace</h1>
          <p>A premium global marketplace platform supporting global commerce for buyers and sellers worldwide</p>
        </div>
        <div className="buyer-auth-illustration">
          <span className="buyer-auth-box buyer-auth-box--left" />
          <span className="buyer-auth-box buyer-auth-box--center" />
          <span className="buyer-auth-box buyer-auth-box--right" />
          <span className="buyer-auth-phone"><i /></span>
        </div>
      </section>
      <section
        className="buyer-auth-form-side"

      >
        <div className="buyer-auth-page-title">{pageTitle}</div>
        {children}
      </section>
    </main>
  </div>
);
