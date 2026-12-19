/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {onAuthStateChanged, User} from 'firebase/auth';
import {useEffect, useState} from 'react';
import {AdminPanel} from './components/AdminPanel';
import {LandingPage} from './components/LandingPage';
import {MemberFlowApp} from './components/MemberFlowApp';
import {Navbar} from './components/Navbar';
import {DEFAULT_USER_PROFILE, INITIAL_RECEIPTS} from './data/knousData';
import {auth, completePendingGoogleRedirect} from './firebase';
import {fetchUserAccount} from './services/knousFirestore';
import {AppView, OnboardingStep, PaymentReceipt, UserProfile} from './types/knous';

function captureInitialViewAndDodoReturn(): AppView {
  if (typeof window === 'undefined') return 'website';
  const normalizedSearch = window.location.search.replace(/\?/g, '&').replace(/^&/, '?');
  const params = new URLSearchParams(normalizedSearch);
  const pathMatch = window.location.pathname.match(/^\/dodo-return\/(verification|single|monthly)\/?$/);
  const pathPlan = pathMatch ? pathMatch[1] : '';
  const dodoCb = params.get('dodo_checkout');
  const paymentId = params.get('payment_id') || '';
  const sessionId = params.get('session_id') || params.get('checkout_session_id') || '';
  const subscriptionId = params.get('subscription_id') || '';
  const plan = pathPlan || params.get('plan') || '';
  const status = params.get('status') || '';
  const verificationSessionId = params.get('verificationSessionId') || '';

  if (dodoCb === '1' || pathPlan || paymentId || subscriptionId || (sessionId && plan)) {
    try {
      localStorage.setItem(
        'knous_pending_dodo_return',
        JSON.stringify({
          plan,
          sessionId,
          paymentId,
          subscriptionId,
          status,
          capturedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage error
    }
    return 'member';
  }

  if (verificationSessionId) {
    return 'member';
  }

  return 'website';
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() => captureInitialViewAndDodoReturn());
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('welcome');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [receipts, setReceipts] = useState<PaymentReceipt[]>(INITIAL_RECEIPTS);
  const [profileSyncIssue, setProfileSyncIssue] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);

  const loadAccountForUser = async (user: User, isMounted: () => boolean) => {
    try {
      const result = await Promise.race([
        fetchUserAccount(user.uid),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000)),
      ]);
      if (!isMounted()) return;
      if (result === null) {
        setProfileSyncIssue(true);
        setProfile((prev) => ({
          ...prev,
          name: user.displayName?.split(' ')[0] || prev.name,
          avatarUrl:
            user.photoURL && user.photoURL.startsWith('https://') && user.photoURL.length <= 300
              ? user.photoURL
              : prev.avatarUrl,
        }));
      } else if (result.profile) {
        setProfileSyncIssue(false);
        setProfile(result.profile);
        setActiveGroupId(result.activeGroupId);
        if (result.profile.verified) {
          setOnboardingStep('welcome');
        }
      } else {
        setProfileSyncIssue(false);
        setProfile((prev) => ({
          ...prev,
          name: user.displayName?.split(' ')[0] || prev.name,
          avatarUrl:
            user.photoURL && user.photoURL.startsWith('https://') && user.photoURL.length <= 300
              ? user.photoURL
              : prev.avatarUrl,
        }));
      }
    } catch {
      if (isMounted()) {
        setProfileSyncIssue(true);
        setProfile((prev) => ({
          ...prev,
          name: user.displayName?.split(' ')[0] || prev.name,
          avatarUrl:
            user.photoURL && user.photoURL.startsWith('https://') && user.photoURL.length <= 300
              ? user.photoURL
              : prev.avatarUrl,
        }));
      }
    }
  };

  useEffect(() => {
    let active = true;

    const safetyTimer = setTimeout(() => {
      if (active) setAuthReady(true);
    }, 12000);

    void completePendingGoogleRedirect();

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        if (!active) return;
        setFirebaseUser(user);
        if (user) {
          await loadAccountForUser(user, () => active);
        } else {
          setProfileSyncIssue(false);
          setProfile(DEFAULT_USER_PROFILE);
          setActiveGroupId('');
          setReceipts(INITIAL_RECEIPTS);
        }
        clearTimeout(safetyTimer);
        if (active) setAuthReady(true);
      },
      () => {
        clearTimeout(safetyTimer);
        if (active) setAuthReady(true);
      }
    );

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!profileSyncIssue || !firebaseUser) return;
    let active = true;
    const handleOnline = () => {
      void loadAccountForUser(firebaseUser, () => active);
    };
    window.addEventListener('online', handleOnline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
    };
  }, [profileSyncIssue, firebaseUser]);

  const handleRetryProfileSync = async () => {
    if (!firebaseUser || retryingSync) return;
    setRetryingSync(true);
    try {
      await loadAccountForUser(firebaseUser, () => true);
    } finally {
      setRetryingSync(false);
    }
  };

  const handleToggleInterest = (interest: string) => {
    setProfile((prev) => {
      const exists = prev.interests.includes(interest);
      return {
        ...prev,
        interests: exists
          ? prev.interests.filter((i) => i !== interest)
          : [...prev.interests, interest],
      };
    });
  };

  const handleAddCustomInterest = (interest: string) => {
    setProfile((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest) ? prev.interests : [...prev.interests, interest],
    }));
  };

  const handleStartOnboarding = () => {
    setActiveView('member');
    if (firebaseUser && !profile.verified && onboardingStep === 'welcome') {
      setOnboardingStep('account');
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleScrollToSection = (sectionId: string) => {
    if (activeView !== 'website') {
      setActiveView('website');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0B0D]">
      <Navbar
        activeView={activeView}
        onNavigateView={(view) => {
          setActiveView(view);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onStartOnboarding={handleStartOnboarding}
        onScrollToSection={handleScrollToSection}
        firebaseUser={firebaseUser}
      />

      {profileSyncIssue && firebaseUser && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 text-center text-xs text-amber-200 flex flex-wrap items-center justify-center gap-3">
          <span>
            Slow connection while syncing your KnoUs account data. Check your internet connection and retry.
          </span>
          <button
            type="button"
            disabled={retryingSync}
            onClick={handleRetryProfileSync}
            className="px-3 py-1 rounded-full bg-amber-400 text-[#0B0B0D] font-semibold hover:bg-amber-300 transition disabled:opacity-50 cursor-pointer"
          >
            {retryingSync ? 'Retrying...' : 'Retry Sync'}
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'website' && (
          <LandingPage
            selectedInterests={profile.interests}
            onToggleInterest={handleToggleInterest}
            onAddCustomInterest={handleAddCustomInterest}
            onStartOnboarding={handleStartOnboarding}
            onOpenAdmin={() => {
              setActiveView('admin');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            firebaseUser={firebaseUser}
          />
        )}

        {activeView === 'member' && (
          <MemberFlowApp
            authReady={authReady}
            firebaseUser={firebaseUser}
            profile={profile}
            setProfile={setProfile}
            activeGroupId={activeGroupId}
            setActiveGroupId={setActiveGroupId}
            onboardingStep={onboardingStep}
            setOnboardingStep={setOnboardingStep}
            receipts={receipts}
            setReceipts={setReceipts}
            onExitToWebsite={() => {
              setActiveView('website');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
          />
        )}

        {activeView === 'admin' && (
          <AdminPanel
            authReady={authReady}
            firebaseUser={firebaseUser}
            onBackToWebsite={() => {
              setActiveView('website');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
          />
        )}
      </main>
    </div>
  );
}
