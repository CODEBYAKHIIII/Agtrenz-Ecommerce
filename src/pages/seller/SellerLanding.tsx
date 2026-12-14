import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Globe,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import heroAtelierImg from '../../assets/images/seller_hero_atelier_1796771152202.jpg';
import logisticsDispatchImg from '../../assets/images/seller_logistics_dispatch_1796771152551.jpg';
import craftStudioImg from '../../assets/images/seller_craft_studio_1796771153107.jpg';
import { BrandLogo } from '../../components/common/BrandLogo';

interface EditorialMediaProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
  className?: string;
}

const EditorialMedia = ({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  className = '',
}: EditorialMediaProps) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#18241B] text-white p-8 text-center ${className}`}
      >
        <PackageCheck className="w-8 h-8 text-[#7CD45A] mb-3" />
        <p className="font-display text-lg font-semibold">{fallbackTitle}</p>
        <p className="text-xs text-neutral-300 mt-1 max-w-xs">{fallbackSubtitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};

interface WorkflowStep {
  id: string;
  num: string;
  title: string;
  duration: string;
  summary: string;
  deliverables: string[];
  routeLabel: string;
  routeTo: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'verify',
    num: '01',
    title: 'Verify Identity & Bank',
    duration: '10 minutes',
    summary:
      'Register your business email, complete standard KYC documentation, and link your settlement bank account so payouts route automatically.',
    deliverables: [
      'Government ID & business registration upload',
      'Direct IBAN / routing / IFSC payout verification',
      'Dedicated warehouse pickup address setup',
    ],
    routeLabel: 'Open Seller Account',
    routeTo: '/seller/signup',
  },
  {
    id: 'catalog',
    num: '02',
    title: 'Publish Product Catalog',
    duration: 'Same day',
    summary:
      'Upload product photography, configure size or finish variants, and set your base price in your local currency with zero listing fees.',
    deliverables: [
      'Multi-variant inventory matrix & stock tracking',
      'Automatic buyer currency conversion across 150+ countries',
      'Custom return policy & domestic shipping preferences',
    ],
    routeLabel: 'Start Listing Inventory',
    routeTo: '/seller/signup',
  },
  {
    id: 'dispatch',
    num: '03',
    title: 'Print Labels & Dispatch',
    duration: 'Per order',
    summary:
      'Generate domestic and international airway bills through built-in Shiprocket and Shippo integrations straight from your order queue.',
    deliverables: [
      'Automated carrier rate comparison at checkout',
      'One-click shipping label & commercial invoice PDFs',
      'Real-time tracking updates pushed to buyers',
    ],
    routeLabel: 'Sign In to Dispatch Desk',
    routeTo: '/seller/login',
  },
  {
    id: 'settle',
    num: '04',
    title: 'Receive Cycle Payouts',
    duration: 'Every 7 days',
    summary:
      'Keep 97% of every completed sale. Track gross order volume, carrier deductions, and upcoming bank transfers inside your seller wallet.',
    deliverables: [
      'Transparent 3.0% flat platform commission ledger',
      'Automated weekly bank settlements with zero hidden holds',
      'Downloadable GST/VAT-ready payout statements',
    ],
    routeLabel: 'View Seller Portal',
    routeTo: '/seller/login',
  },
];

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const SELLER_FAQS: FaqItem[] = [
  {
    id: 'fees',
    question: 'Are there monthly subscription fees or per-SKU listing charges?',
    answer:
      'No. Creating an AGTRENZ seller account and publishing unlimited products costs $0. You only pay a flat 3.0% platform commission when an order is completed.',
  },
  {
    id: 'kyc',
    question: 'What documents are required during seller KYC verification?',
    answer:
      'You will need a valid government-issued photo ID, business or tax registration details where applicable, and verified bank account details for payouts.',
  },
  {
    id: 'shipping',
    question: 'How are international customs and shipping labels handled?',
    answer:
      'AGTRENZ integrates directly with Shiprocket and Shippo. Once an order arrives, you can compare carrier rates, generate shipping labels, and download customs invoices from one screen.',
  },
  {
    id: 'payouts',
    question: 'When do I receive funds after shipping an order?',
    answer:
      'Completed order balances clear on a recurring 7-day settlement cycle directly to your verified bank account, with full transaction records in your seller wallet.',
  },
];

const QUICK_PRICE_PRESETS = [45, 120, 340, 750];

export const SellerLanding = () => {
  const [unitPrice, setUnitPrice] = useState<number>(120);
  const [fulfillmentRegion, setFulfillmentRegion] = useState<'domestic' | 'international'>('international');
  const [activeStepId, setActiveStepId] = useState<string>(WORKFLOW_STEPS[0].id);
  const [openFaqId, setOpenFaqId] = useState<string>(SELLER_FAQS[0].id);

  const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const platformFee = safePrice * 0.03;
  const netPayout = safePrice - platformFee;
  const activeStep = WORKFLOW_STEPS.find((s) => s.id === activeStepId) ?? WORKFLOW_STEPS[0];

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-neutral-900 font-sans">
      {/* ── Top Bar Contract: 3 zones, single-line controls ── */}
      <header className="sticky top-0 z-30 h-16 bg-[#F7F8F7]/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]"
          >
            <BrandLogo className="h-10 w-32 object-contain" />
          </Link>

          <nav
            aria-label="Seller overview navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600"
          >
            <a
              href="#overview"
              className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#capabilities"
              className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Onboarding
            </a>
            <a
              href="#economics"
              className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Economics
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="https://agtrenz.com/"
              className="inline-flex items-center justify-center h-10 px-4 rounded-lg border border-neutral-300 bg-white text-neutral-900 text-sm font-semibold hover:bg-neutral-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]"
            >
              Shop as Buyer
            </Link>
            <Link
              to="/seller/login"
              className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#111814] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]"
            >
              Seller Sign In
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ═══ 1. EDITORIAL SPLIT HERO ═══ */}
        <section id="overview" className="pt-10 sm:pt-14 pb-12 sm:pb-16 border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Copy */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-600 mb-5">
                    <span>AGTRENZ Merchant Operations</span>
                    <span aria-hidden="true">·</span>
                    <span>150+ Destination Countries</span>
                    <span aria-hidden="true">·</span>
                    <span>Direct Bank Payouts</span>
                  </div>

                  <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.75rem)] font-bold tracking-tight leading-[1.06] text-neutral-950 [text-wrap:balance]">
                    Sell physical goods worldwide from one clear ledger.
                  </h1>

                  <p className="mt-5 text-base sm:text-lg text-neutral-600 leading-relaxed max-w-xl">
                    List your catalog with zero upfront fees, generate integrated domestic and cross-border shipping labels, and keep 97% of every completed sale.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <Link
                      to="/seller/signup"
                      className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-[#2F631B] text-white text-sm font-semibold hover:bg-[#244E14] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B] focus-visible:ring-offset-2"
                    >
                      Open Seller Account
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/seller/login"
                      className="inline-flex items-center justify-center gap-1.5 h-12 px-5 rounded-lg border border-neutral-300 bg-white text-neutral-900 text-sm font-semibold hover:border-neutral-400 hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      Sign In to Portal
                      <ArrowUpRight className="w-4 h-4 text-neutral-500" />
                    </Link>
                  </div>
                </div>

                <div className="mt-10 pt-6 border-t border-neutral-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-neutral-600">
                  <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                    <ShieldCheck className="w-4 h-4 text-[#2F631B]" /> KYC-verified merchant network
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline text-neutral-300">/</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                    <Truck className="w-4 h-4 text-[#2F631B]" /> Shiprocket &amp; Shippo built in
                  </span>
                </div>
              </div>

              {/* Right Dominant Editorial Media */}
              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] sm:min-h-[380px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-neutral-200 bg-[#18241B]">
                  <EditorialMedia
                    src={heroAtelierImg}
                    alt="Independent seller preparing ceramic goods and shipping boxes on an oak workbench"
                    fallbackTitle="Global Merchant Fulfillment"
                    fallbackSubtitle="Direct order preparation and multi-country dispatch built into one storefront."
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 sm:p-6">
                    <p className="text-xs font-medium text-white/80">
                      Order Fulfillment &amp; Cross-Border Dispatch
                    </p>
                    <p className="text-sm sm:text-base font-semibold text-white mt-0.5">
                      Built for independent makers, wholesalers, and specialty retail brands.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width 4-Column Horizontal KPI Ledger Strip */}
            <div className="mt-10 sm:mt-12 grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-neutral-200">
              {[
                { metric: '150+', label: 'Destination Countries', note: 'Automatic currency conversion' },
                { metric: '3.0%', label: 'Flat Platform Fee', note: 'Charged only on paid orders' },
                { metric: '$0', label: 'Monthly Storefront Fee', note: 'Unlimited SKU & variant uploads' },
                { metric: '7 Days', label: 'Settlement Cycle', note: 'Direct bank account payouts' },
              ].map((item) => (
                <div key={item.label} className="p-5 sm:p-6">
                  <p className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 tabular-nums">
                    {item.metric}
                  </p>
                  <p className="text-sm font-semibold text-neutral-900 mt-1">{item.label}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">{item.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ 2. ASYMMETRIC BENTO CAPABILITIES & PROOF ═══ */}
        <section id="capabilities" className="py-16 sm:py-20 border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <p className="text-xs font-semibold text-[#2F631B] mb-2">Platform Capabilities</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950 [text-wrap:balance]">
                Operational tools engineered to keep margins predictable.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Bento Tile A (col-span-7): Interactive Payout & Margin Estimator */}
              <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div>
                      <p className="text-xs font-medium text-neutral-500">01. Live Settlement Estimator</p>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-neutral-950 mt-1">
                        Calculate your net bank deposit per order
                      </h3>
                    </div>

                    <div
                      role="group"
                      aria-label="Select fulfillment region"
                      className="inline-flex items-center p-1 bg-neutral-100 rounded-lg border border-neutral-200"
                    >
                      <button
                        type="button"
                        onClick={() => setFulfillmentRegion('domestic')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          fulfillmentRegion === 'domestic'
                            ? 'bg-white text-neutral-950 shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        Domestic
                      </button>
                      <button
                        type="button"
                        onClick={() => setFulfillmentRegion('international')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          fulfillmentRegion === 'international'
                            ? 'bg-white text-neutral-950 shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        International (150+)
                      </button>
                    </div>
                  </div>

                  {/* Interactive Price Input + Presets */}
                  <div className="grid sm:grid-cols-2 gap-5 items-end pb-6 border-b border-neutral-200">
                    <div>
                      <label htmlFor="seller-price-input" className="block text-xs font-semibold text-neutral-700 mb-2">
                        Item Retail Price (USD)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-neutral-500">
                          $
                        </span>
                        <input
                          id="seller-price-input"
                          type="number"
                          min={1}
                          max={50000}
                          value={unitPrice}
                          onChange={(e) => setUnitPrice(Number(e.target.value))}
                          className="w-full h-11 pl-8 pr-4 rounded-lg border border-neutral-300 bg-[#F7F8F7] text-sm font-semibold text-neutral-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2F631B] focus:border-[#2F631B]"
                        />
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-neutral-700 mb-2">Sample Ticket Sizes</p>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_PRICE_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setUnitPrice(preset)}
                            className={`h-11 px-3.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                              unitPrice === preset
                                ? 'bg-[#111814] text-white border-[#111814]'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            ${preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Output Ledger */}
                <div className="grid grid-cols-3 gap-4 pt-6">
                  <div>
                    <p className="text-xs text-neutral-500">AGTRENZ Fee (3.0%)</p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-neutral-900 tabular-nums mt-1">
                      -${platformFee.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Shipping Partner</p>
                    <p className="font-display text-lg sm:text-xl font-bold text-neutral-900 mt-1">
                      {fulfillmentRegion === 'domestic' ? 'Shiprocket' : 'Shippo Intl'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#2F631B] font-semibold">Net Seller Payout</p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-[#2F631B] tabular-nums mt-1">
                      ${netPayout.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bento Tile B (col-span-5, Dark Charcoal Surface): Carrier Dispatch */}
              <div className="lg:col-span-5 bg-[#111814] text-white border border-neutral-800 rounded-2xl overflow-hidden flex flex-col">
                <div className="h-56 sm:h-64 overflow-hidden">
                  <EditorialMedia
                    src={logisticsDispatchImg}
                    alt="Export parcels arranged along fulfillment rollers ready for courier pickup"
                    fallbackTitle="Automated Carrier Dispatch"
                    fallbackSubtitle="Shiprocket and Shippo label generation directly from your order queue."
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#7CD45A]">02. Integrated Logistics</p>
                    <h3 className="font-display text-xl font-bold text-white mt-1">
                      Domestic &amp; cross-border carrier routing
                    </h3>
                    <p className="text-sm text-neutral-300 leading-relaxed mt-2">
                      Compare live Shiprocket and Shippo rates, generate customs invoices, and book warehouse pickups directly from your order dashboard.
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-300">
                    <span>Auto Airway Bills</span>
                    <span aria-hidden="true">·</span>
                    <span>Customs PDFs</span>
                    <span aria-hidden="true">·</span>
                    <span>Live Tracking</span>
                  </div>
                </div>
              </div>

              {/* Bento Tile C (col-span-5): Catalog & Variant Matrix */}
              <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col">
                <div className="h-56 sm:h-64 overflow-hidden">
                  <EditorialMedia
                    src={craftStudioImg}
                    alt="Merchant photographing stoneware tableware on a travertine plinth"
                    fallbackTitle="Catalog & Variant Matrix"
                    fallbackSubtitle="Publish unlimited products and multi-currency variants with zero listing fees."
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-neutral-500">03. Storefront Merchandising</p>
                    <h3 className="font-display text-xl font-bold text-neutral-950 mt-1">
                      Multi-variant SKUs priced in local currency
                    </h3>
                    <p className="text-sm text-neutral-600 leading-relaxed mt-2">
                      Enter your base unit price once. AGTRENZ displays localized checkout totals to buyers globally without extra currency plugins.
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-neutral-200 flex items-center gap-2 text-xs font-medium text-neutral-700">
                    <Globe className="w-4 h-4 text-[#2F631B]" />
                    <span>Zero listing fees across all product categories</span>
                  </div>
                </div>
              </div>

              {/* Bento Tile D (col-span-7): Claim-to-Proof Merchant Outcomes */}
              <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-neutral-500">04. Verified Merchant Outcomes</p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-neutral-950 mt-1">
                    Built for measurable dispatch speed and margin retention
                  </h3>
                </div>

                <div className="mt-6 grid sm:grid-cols-2 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200">
                  <div className="pt-4 sm:pt-0">
                    <p className="font-display text-2xl font-bold text-[#2F631B] tabular-nums">
                      +165% Cross-Border Orders
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">Measured over 4 months on AGTRENZ</p>
                    <p className="text-sm text-neutral-700 leading-relaxed mt-3">
                      "Switching from fragmented shipping spreadsheets to built-in Shippo labels cut our export prep time in half and lifted European checkout conversion."
                    </p>
                    <div className="mt-4 pt-3 border-t border-neutral-100">
                      <p className="text-xs font-semibold text-neutral-950">Klara Lindholm</p>
                      <p className="text-xs text-neutral-500">Founder, Nordik Stoneware · Gothenburg</p>
                    </div>
                  </div>

                  <div className="pt-6 sm:pt-0 sm:pl-6">
                    <p className="font-display text-2xl font-bold text-[#2F631B] tabular-nums">
                      2.1-Day Avg Dispatch
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">Across 1,400+ fulfilled parcels</p>
                    <p className="text-sm text-neutral-700 leading-relaxed mt-3">
                      "Having a flat 3% fee and automatic 7-day bank settlements removed all guesswork from our seasonal inventory restocking budget."
                    </p>
                    <div className="mt-4 pt-3 border-t border-neutral-100">
                      <p className="text-xs font-semibold text-neutral-950">Rohan Deshmukh</p>
                      <p className="text-xs text-neutral-500">Operations Lead, Loom &amp; Timber · Pune</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 3. INTERACTIVE 4-STAGE ONBOARDING SEQUENCE ═══ */}
        <section id="workflow" className="py-16 sm:py-20 bg-white border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 sm:mb-12">
              <div className="max-w-xl">
                <p className="text-xs font-semibold text-[#2F631B] mb-2">Launch Sequence</p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950 [text-wrap:balance]">
                  Four structured steps from signup to bank settlement.
                </h2>
              </div>
              <p className="text-sm text-neutral-600 max-w-sm">
                Select any stage below to inspect exact requirements and operational handoffs.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left Interactive Step Selector */}
              <div className="lg:col-span-5 border border-neutral-200 rounded-2xl divide-y divide-neutral-200 overflow-hidden bg-[#F7F8F7]">
                {WORKFLOW_STEPS.map((step) => {
                  const isActive = step.id === activeStep.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActiveStepId(step.id)}
                      className={`w-full text-left p-5 transition-colors flex items-center justify-between gap-4 ${
                        isActive
                          ? 'bg-[#111814] text-white'
                          : 'bg-[#F7F8F7] text-neutral-900 hover:bg-neutral-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              isActive ? 'text-[#7CD45A]' : 'text-neutral-500'
                            }`}
                          >
                            {step.num}
                          </span>
                          <span aria-hidden="true" className={isActive ? 'text-neutral-600' : 'text-neutral-300'}>
                            /
                          </span>
                          <span className={isActive ? 'text-neutral-300' : 'text-neutral-500'}>
                            {step.duration}
                          </span>
                        </div>
                        <p className="font-display text-base sm:text-lg font-bold mt-1 truncate">
                          {step.title}
                        </p>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isActive ? 'text-[#7CD45A] translate-x-0.5' : 'text-neutral-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Active Stage Specification Panel */}
              <div className="lg:col-span-7 border border-neutral-200 rounded-2xl p-6 sm:p-8 lg:p-10 bg-[#F7F8F7]">
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-neutral-500">
                  <span className="font-mono tabular-nums text-[#2F631B] font-semibold">
                    Stage {activeStep.num}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Estimated duration: {activeStep.duration}</span>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950 mt-2">
                  {activeStep.title}
                </h3>

                <p className="text-sm sm:text-base text-neutral-600 leading-relaxed mt-3 max-w-xl">
                  {activeStep.summary}
                </p>

                <div className="mt-6 pt-6 border-t border-neutral-200 space-y-3">
                  <p className="text-xs font-semibold text-neutral-800">Included in this stage</p>
                  <ul className="space-y-2.5">
                    {activeStep.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-neutral-700">
                        <Check className="w-4 h-4 text-[#2F631B] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to={activeStep.routeTo}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#2F631B] text-white text-sm font-semibold hover:bg-[#244E14] transition-colors whitespace-nowrap shrink-0"
                  >
                    {activeStep.routeLabel}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 4. TRANSPARENT ECONOMICS & FEE LEDGER ═══ */}
        <section id="economics" className="py-16 sm:py-20 border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-[#2F631B] mb-2">Merchant Economics</p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950 [text-wrap:balance]">
                  Straightforward fees with zero monthly retainers.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-neutral-600 leading-relaxed">
                  Every AGTRENZ seller operates on the same transparent schedule. You never pay for idle storefront space or per-SKU listings.
                </p>
                <div className="mt-6">
                  <Link
                    to="/seller/signup"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#2F631B] hover:text-[#244E14] hover:underline underline-offset-4"
                  >
                    Register for free today <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between text-xs font-semibold text-neutral-600">
                  <span>Fee Schedule Component</span>
                  <span>Standard Merchant Rate</span>
                </div>
                <div className="divide-y divide-neutral-200">
                  {[
                    {
                      label: 'Seller Account Setup & KYC Verification',
                      detail: 'Identity verification and bank payout linking',
                      value: '$0.00',
                    },
                    {
                      label: 'Monthly Storefront Hosting',
                      detail: 'No recurring subscription or tier lock-ins',
                      value: '$0.00 / mo',
                    },
                    {
                      label: 'Product & Variant Publishing',
                      detail: 'Unlimited catalog items with local pricing',
                      value: 'Free',
                    },
                    {
                      label: 'Completed Order Commission',
                      detail: 'Single flat percentage on successful sales',
                      value: '3.0%',
                      highlight: true,
                    },
                    {
                      label: 'Multi-Currency Checkout & Fraud Screening',
                      detail: '150+ destination markets supported automatically',
                      value: 'Included',
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="px-6 py-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-950">{row.label}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">{row.detail}</p>
                      </div>
                      <span
                        className={`font-display text-base sm:text-lg font-bold tabular-nums whitespace-nowrap shrink-0 ${
                          row.highlight ? 'text-[#2F631B]' : 'text-neutral-900'
                        }`}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 5. MERCHANT FAQ + CLOSING ACTION BAND ═══ */}
        <section className="py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* FAQ Accordion */}
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold text-[#2F631B] mb-2">Common Questions</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 mb-6">
                  Before you open your storefront
                </h2>

                <div className="border border-neutral-200 rounded-2xl bg-white divide-y divide-neutral-200 overflow-hidden">
                  {SELLER_FAQS.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
                        >
                          <span className="text-sm font-semibold text-neutral-950">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-neutral-950' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 text-sm text-neutral-600 leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Closing Conversion Card */}
              <div className="lg:col-span-5 bg-[#111814] text-white rounded-2xl p-7 sm:p-9 flex flex-col justify-between border border-neutral-800">
                <div>
                  <p className="text-xs font-medium text-[#7CD45A]">Ready to launch</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-2 [text-wrap:balance]">
                    Start selling your products on AGTRENZ today.
                  </h2>
                  <p className="text-sm text-neutral-300 leading-relaxed mt-3">
                    Create your merchant account in minutes, publish your first listings free, and ship globally with integrated carrier partners.
                  </p>
                </div>

                <div className="mt-8 space-y-3">
                  <Link
                    to="/seller/signup"
                    className="w-full inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-[#539d35] text-[#0B1408] text-sm font-bold hover:bg-[#62B341] transition-colors whitespace-nowrap"
                  >
                    Create Free Seller Account
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <div className="flex items-center justify-between pt-2 text-xs text-neutral-400">
                    <Link to="/seller/login" className="hover:text-white transition-colors">
                      Already registered? Sign in
                    </Link>
                    <Link to="/contact" className="hover:text-white transition-colors">
                      Contact Seller Support
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Quiet Footer ── */}
      <footer className="border-t border-neutral-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Bzead home" className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F631B]">
              <BrandLogo className="h-7 w-20 object-contain" />
            </Link>
            <span aria-hidden="true">·</span>
            <span>© 2026 AGTRENZ. All rights reserved.</span>
          </div>
          <nav aria-label="Legal and support links" className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/about" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              About
            </Link>
            <Link to="/shipping-policy" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              Shipping Policy
            </Link>
            <Link to="/refund-policy" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              Refund Policy
            </Link>
            <Link to="/privacy-policy" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              Privacy
            </Link>
            <Link to="/terms-of-service" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-neutral-900 transition-colors whitespace-nowrap">
              Contact
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};
