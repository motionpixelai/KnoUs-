import React, {useState} from 'react';
import {ArrowUpRight, Menu, X} from 'lucide-react';
import {AppView} from '../types/knous';
import {isAdminEmail} from '../firebase';

interface NavbarProps {
  activeView: AppView;
  onNavigateView: (view: AppView) => void;
  onStartOnboarding: () => void;
  onScrollToSection: (sectionId: string) => void;
  firebaseUser?: {email?: string | null; emailVerified?: boolean | null} | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigateView,
  onStartOnboarding,
  onScrollToSection,
  firebaseUser,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (action: () => void) => {
    setMobileMenuOpen(false);
    action();
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0B0B0D]/90 backdrop-blur-md border-b border-white/10 text-white">
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick(() => onNavigateView('website'))}
          className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A7F5] rounded"
        >
          KnoUs
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-300">
          <button
            type="button"
            onClick={() => onScrollToSection('how-it-works')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4 ${
              activeView === 'website' ? '' : 'opacity-80'
            }`}
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => onScrollToSection('safety-standards')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            Safety
          </button>
          <button
            type="button"
            onClick={() => onScrollToSection('pricing-section')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4"
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('member')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4 ${
              activeView === 'member' ? 'text-[#D8B4FE] underline' : ''
            }`}
          >
            Member App
          </button>
          {Boolean(firebaseUser?.emailVerified) && isAdminEmail(firebaseUser?.email) && (
            <button
              type="button"
              onClick={() => onNavigateView('admin')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-white hover:underline underline-offset-4 ${
                activeView === 'admin' ? 'text-[#D8B4FE] underline' : ''
              }`}
            >
              Admin
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="flex items-center gap-3 shrink-0">
          {activeView === 'website' ? (
            <button
              type="button"
              onClick={onStartOnboarding}
              className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B4FE]"
            >
              <span>{firebaseUser ? 'Continue Setup' : 'Get Started'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleLinkClick(() => onNavigateView('website'))}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 hover:bg-white/10 text-zinc-200 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>← Back to Website</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 text-white hover:bg-white/10 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0B0B0D] px-5 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLinkClick(() => onScrollToSection('how-it-works'))}
            className="block w-full text-left py-2.5 text-sm font-medium text-zinc-200 hover:text-white"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick(() => onScrollToSection('safety-standards'))}
            className="block w-full text-left py-2.5 text-sm font-medium text-zinc-200 hover:text-white"
          >
            Safety
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick(() => onScrollToSection('pricing-section'))}
            className="block w-full text-left py-2.5 text-sm font-medium text-zinc-200 hover:text-white"
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick(() => onNavigateView('member'))}
            className="block w-full text-left py-2.5 text-sm font-medium text-zinc-200 hover:text-white"
          >
            Member App
          </button>
          {Boolean(firebaseUser?.emailVerified) && isAdminEmail(firebaseUser?.email) && (
            <button
              type="button"
              onClick={() => handleLinkClick(() => onNavigateView('admin'))}
              className="block w-full text-left py-2.5 text-sm font-medium text-zinc-200 hover:text-white"
            >
              Admin
            </button>
          )}
          {activeView === 'website' && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleLinkClick(onStartOnboarding)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-[#7C3AED] text-white text-sm font-semibold"
              >
                <span>{firebaseUser ? 'Continue Setup' : 'Get Started'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
