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
import {auth} from './firebase';
import {fetchUserAccount} from './services/knousFirestore';
import {AppView, OnboardingStep, PaymentReceipt, UserProfile} from './types/knous';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('website');
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('welcome');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [receipts, setReceipts] = useState<PaymentReceipt[]>(INITIAL_RECEIPTS);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const result = await fetchUserAccount(user.uid);
          if (result.profile) {
            setProfile(result.profile);
            setActiveGroupId(result.activeGroupId);
            if (result.profile.verified) {
              setOnboardingStep('welcome');
            }
          } else {
            // Pre-fill display name and optional Google photo from Google account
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
          // Leave default profile if initial load fails
        }
      } else {
        setActiveGroupId('');
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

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
