import React from 'react';
import { Link } from 'react-router-dom';

interface BuyerAuthLayoutProps {
  pageTitle: string;
  children: React.ReactNode;
}

export const BuyerAuthLayout: React.FC<BuyerAuthLayoutProps> = ({ pageTitle, children }) => (
  <div
    className="buyer-auth-page"

  >
    <header className="buyer-auth-nav">
      <Link to="/" aria-label="AGTRENZ home" className="inline-flex items-center">
        <span className="font-display text-2xl font-bold tracking-wider text-slate-900">
          AG<span className="text-[#0F766E]">TRENZ</span>
        </span>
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
