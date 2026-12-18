import React, {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  Clock,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  IMAGES,
  INTEREST_OPTIONS,
  KNOUS_CONTACT,
  LAUNCH_CITIES,
  MOMENTS_CARDS,
} from '../data/knousData';
import {submitWaitlistSignup} from '../services/knousFirestore';
import {SafeImage} from './SafeImage';
import {WhatsAppIcon} from './WhatsAppIcon';

interface LandingPageProps {
  selectedInterests: string[];
  onToggleInterest: (interest: string) => void;
  onAddCustomInterest: (interest: string) => void;
  onStartOnboarding: () => void;
  onOpenAdmin: () => void;
  firebaseUser?: {email?: string | null; emailVerified?: boolean | null} | null;
}

type LegalModalType = 'terms' | 'privacy' | 'guidelines' | 'safety' | null;

export const LandingPage: React.FC<LandingPageProps> = ({
  selectedInterests,
  onToggleInterest,
  onAddCustomInterest,
  onStartOnboarding,
  onOpenAdmin,
  firebaseUser,
}) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [customInput, setCustomInput] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactCity, setContactCity] = useState('Austin, Texas');
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactError, setContactError] = useState('');
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);

  const [contactSubmitting, setContactSubmitting] = useState(false);

  const scrollRail = (direction: 'left' | 'right') => {
    if (!railRef.current) return;
    const offset = direction === 'left' ? -320 : 320;
    railRef.current.scrollBy({left: offset, behavior: 'smooth'});
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    onAddCustomInterest(cleaned);
    setCustomInput('');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !contactEmail.includes('@')) {
      setContactError('Please enter a valid email address.');
      return;
    }
    setContactError('');
    setContactSubmitting(true);
    try {
      await submitWaitlistSignup(contactEmail.trim(), contactCity.trim() || 'Austin, Texas');
      setContactSubmitted(true);
    } catch {
      setContactError('Could not save your request right now. Please try again.');
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[88vh] flex items-end bg-[#0B0B0D] text-white overflow-hidden">
        <div className="absolute inset-0">
          <SafeImage
            src={IMAGES.heroSkyline}
            alt="Two friends sitting on a lakeside park bench overlooking a sunlit city skyline"
            className="w-full h-full object-cover object-center"
            fallbackLabel="Austin Skyline & Waterfront Trail"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/60 to-[#0B0B0D]/25" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-5 md:px-8 pt-28 pb-16 md:pb-24">
          <div className="max-w-3xl">
            <p className="text-xs md:text-sm font-semibold tracking-[0.16em] uppercase text-zinc-200 mb-5">
              Austin, Texas <span aria-hidden="true">·</span> For adults 18 and older
            </p>
            <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[0.98] text-balance mb-6">
              <span className="block text-white">Meet. Know.</span>
              <span className="block text-[#D8B4FE]">Connect.</span>
            </h1>
            <p className="text-lg md:text-2xl text-zinc-200 leading-relaxed max-w-xl mb-9">
              A friendship can begin as simply as finding someone who wants to do the same thing this
              weekend.
            </p>
            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-base transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B4FE]"
              >
                <span>Get Started</span>
                <ArrowUpRight className="w-5 h-5" />
              </button>
              <a
                href="#editorial-mission"
                className="text-base font-semibold text-white hover:text-[#D8B4FE] transition-colors underline underline-offset-4"
              >
                Get to know KnoUs
              </a>
            </div>
            <p className="mt-8 text-xs text-zinc-400 max-w-lg leading-relaxed">
              KnoUs helps adults 18+ meet people with shared interests. KnoUs is not a dating app and
              does not guarantee any person, group, venue, or meetup outcome.
            </p>
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL MISSION STATEMENT (DARK) */}
      <section
        id="editorial-mission"
        className="bg-[#0B0B0D] text-white py-20 md:py-28 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-7">
              <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.03] text-balance">
                It’s easier to say hello when you have{' '}
                <span className="text-[#D8B4FE]">somewhere to start.</span>
              </h2>
            </div>
            <div className="lg:col-span-5 lg:pt-2">
              <p className="text-base md:text-lg text-zinc-300 leading-relaxed">
                Loneliness doesn’t always look like being alone. Sometimes it looks like living among
                thousands of people and not knowing who would welcome an invitation to a walk, a film
                or an afternoon of making something. KnoUs begins with common ground and keeps the
                aim in view: real-life friendship.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. THE MOMENTS WORTH MAKING — ARCHED CARDS (DARK) */}
      <section className="bg-[#0B0B0D] text-white pb-24 md:pb-32">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-zinc-400">
                The moments worth making
              </p>
              <h3 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white mt-2">
                Start with a shared afternoon
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold tracking-[0.12em] uppercase text-zinc-400">
                Explore moments
              </span>
              <button
                type="button"
                onClick={() => scrollRail('left')}
                aria-label="Scroll moments left"
                className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail('right')}
                aria-label="Scroll moments right"
                className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={railRef}
            className="flex lg:grid lg:grid-cols-4 gap-6 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory"
          >
            {MOMENTS_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  if (!selectedInterests.includes(card.interestTag)) {
                    onToggleInterest(card.interestTag);
                  }
                  onStartOnboarding();
                }}
                className="group relative flex-none w-[78%] sm:w-[46%] lg:w-auto snap-start text-left rounded-t-[180px] rounded-b-2xl overflow-hidden bg-[#141418] border border-white/10 aspect-[3/4] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B4FE]"
              >
                <SafeImage
                  src={card.image}
                  alt={card.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  fallbackLabel={card.title}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6">
                  <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#D8B4FE] mb-2">
                    {card.index}
                  </p>
                  <h4 className="font-display text-2xl font-bold leading-tight text-white mb-1.5">
                    {card.title}
                  </h4>
                  <p className="text-sm text-zinc-300 leading-snug">{card.caption}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. A LITTLE MORE IN COMMON & 18+ SECTION (LIGHT) */}
      <section className="bg-white text-[#111114] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-start pb-16 border-b border-zinc-200">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-zinc-500 mb-4">
                A little more in common
              </p>
              <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.03] text-balance text-[#111114]">
                A distinguished setting for mature friendships to begin.
              </h2>
            </div>

            <div className="lg:col-span-5 lg:pt-4">
              <div className="font-display text-7xl md:text-8xl font-extrabold tracking-tight text-[#7C3AED] tabular-nums leading-none mb-4">
                18+
              </div>
              <p className="text-base md:text-lg text-zinc-600 leading-relaxed">
                KnoUs caters to a discerning adult audience. Meaningful connections begin with
                understanding who the space is for. Every member confirms adult age and completes
                identity verification before joining a group.
              </p>
            </div>
          </div>

          <div className="py-12 md:py-16 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <blockquote className="font-display text-2xl md:text-3xl font-bold tracking-tight leading-snug text-[#111114] mb-4">
                “It can be surprisingly hard to make new friends after you’ve settled into a routine.
                Starting with what you already love changes everything.”
              </blockquote>
              <p className="text-sm text-zinc-500">
                KnoUs Community Principles · Small groups of 5–6 adults · Public places only
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="relative rounded-3xl overflow-hidden aspect-[16/10] bg-zinc-100">
                <SafeImage
                  src={IMAGES.groupLakeside}
                  alt="Small group of five friends walking along a sunlit riverside trail toward the city skyline"
                  className="w-full h-full object-cover"
                  fallbackLabel="From shared interests to shared plans"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 md:p-8 text-white">
                  <h3 className="font-display text-2xl md:text-3xl font-bold tracking-tight mb-2">
                    From shared interests to shared plans
                  </h3>
                  <p className="text-sm md:text-base text-zinc-200 max-w-lg">
                    Begin with what you both enjoy, then carry the connection into the real world.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 01 / YOUR INTERESTS INTERACTIVE EXPLORER (SOFT SURFACE) */}
      <section className="bg-[#F6F6F9] text-[#111114] py-20 md:py-24 border-y border-zinc-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#7C3AED] mb-3">
                01. Your interests
              </p>
              <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight text-balance mb-5">
                There’s room for the whole mix.
              </h2>
              <p className="text-base text-zinc-600 leading-relaxed mb-6">
                Pick at least three interests—or type your own. Our matching system combines your
                interests, preferred age bracket, distance, language, and safety balance rules to
                form small groups of 5–6 people.
              </p>
              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                  Live group preview
                </p>
                <p className="font-display text-lg font-bold text-[#111114]">
                  {selectedInterests.length >= 3
                    ? `Ready to match around ${selectedInterests.slice(0, 3).join(', ')}`
                    : `Select ${3 - selectedInterests.length} more interest${
                        3 - selectedInterests.length === 1 ? '' : 's'
                      } to preview a match`}
                </p>
                <p className="text-sm text-zinc-600 mt-1">
                  5–6 verified adults · 48-hour group room · Public meetup only
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex flex-wrap gap-2.5 mb-6">
                {INTEREST_OPTIONS.map((item) => {
                  const active = selectedInterests.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onToggleInterest(item.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-white text-zinc-700 border border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{item.en}</span>
                    </button>
                  );
                })}
                {selectedInterests
                  .filter((id) => !INTEREST_OPTIONS.some((o) => o.id === id))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => onToggleInterest(custom)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#7C3AED] text-white cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{custom}</span>
                    </button>
                  ))}
              </div>

              <form onSubmit={handleCustomSubmit} className="flex flex-col sm:flex-row gap-3 mb-7">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Add your own interest (e.g. Pottery, Chess, Cycling)..."
                  className="flex-1 px-4 py-3 rounded-xl bg-white border border-zinc-300 text-sm text-[#111114] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#111114] hover:bg-zinc-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Interest</span>
                </button>
              </form>

              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <span>Start onboarding with these interests</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. HOW KNOUS WORKS (LIGHT) */}
      <section id="how-it-works" className="bg-white text-[#111114] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#7C3AED] mb-3">
              02. The KnoUs journey
            </p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              From verification to a permanent circle of friends.
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Adult Profile & Preferences',
                body: 'Confirm 18+ eligibility, choose at least 3 interests, set your distance and age range, and choose between balanced mixed groups or Women-Only groups.',
                icon: Users,
              },
              {
                step: '02',
                title: 'Identity & Safety Verification',
                body: 'Every member completes third-party identity verification ($2.99 one-time, non-refundable). Original ID documents are not stored unnecessarily—only the verified status.',
                icon: ShieldCheck,
              },
              {
                step: '03',
                title: 'AI Group Matching (5–6 People)',
                body: 'Matched by shared hobbies, age compatibility, proximity, language, and safety balance rules so nobody is ever isolated in a mixed group.',
                icon: MapPin,
              },
              {
                step: '04',
                title: '48-Hour Group Room',
                body: 'A dedicated 48-hour chat opens so the group can break the ice and agree on a public cafe, park, library, or mall. Members choose the time and place; KnoUs never books venues.',
                icon: Clock,
              },
              {
                step: '05',
                title: 'Private Double-Blind Feedback',
                body: 'After meeting, each member privately answers who they want to meet again. Your choices stay strictly private unless both people say yes—unlocking a Mutual Connection.',
                icon: Lock,
              },
              {
                step: '06',
                title: 'Three Meetups -> Permanent Friend',
                body: 'After three verified positive meetups with mutual feedback and clean safety standing, members earn the Permanent Friend milestone.',
                icon: Award,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-7 rounded-2xl bg-[#F6F6F9] border border-zinc-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="font-mono text-sm font-semibold text-[#7C3AED] tabular-nums">
                        {item.step}
                      </span>
                      <Icon className="w-5 h-5 text-zinc-700" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#111114] mb-2.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-600 leading-relaxed">{item.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. SAFETY STANDARDS & NON-DATING BOUNDARIES (DARK) */}
      <section
        id="safety-standards"
        className="bg-[#0B0B0D] text-white py-20 md:py-28 border-y border-white/10"
      >
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D8B4FE] mb-3">
                03. Safety & privacy architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight text-balance mb-6">
                Designed for trust without public popularity scores.
              </h2>
              <p className="text-base text-zinc-300 leading-relaxed mb-6">
                KnoUs never shows public star ratings on member profiles. Instead, trust signals
                work quietly behind the scenes—combining verification status, completed meetups,
                private feedback, and safety history.
              </p>
              <div className="p-6 rounded-2xl bg-[#141418] border border-white/10">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE] mb-2">
                  What KnoUs is not
                </p>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  KnoUs is not a dating service. KnoUs does not guarantee romantic relationships,
                  friendships, meetup locations, or member behavior. Members are encouraged to meet
                  only in public places and exercise personal judgment.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
              {[
                {
                  title: 'Public Places Only',
                  body: 'First meetups are strictly for public venues—cafes, parks, libraries, malls, or public activity spaces. Private homes and hotel rooms are never permitted.',
                },
                {
                  title: 'Balanced Group Protection',
                  body: 'Matching rules prevent isolating any single person in a mixed group, alongside an explicit Women-Only Group preference.',
                },
                {
                  title: 'In-Chat Safety Controls',
                  body: 'Every 48-hour room includes instant access to Report, Block, Leave Group, and I Feel Unsafe actions, backed by human review before permanent bans.',
                },
                {
                  title: 'View, Download & Delete Data',
                  body: 'In the Privacy Center, members can inspect their stored record, export a downloadable copy, or trigger 1-click account deletion with clear confirmation.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="p-6 rounded-2xl bg-[#141418] border border-white/10"
                >
                  <h3 className="font-display text-lg font-bold text-white mb-2">{card.title}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. TRANSPARENT PRICING — NO WALLET (LIGHT) */}
      <section id="pricing-section" className="bg-white text-[#111114] py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#7C3AED] mb-3">
                04. Simple pricing · No wallet system
              </p>
              <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight text-balance">
                Clear fees, zero hidden credits.
              </h2>
            </div>
            <p className="text-sm text-zinc-600 max-w-sm leading-relaxed">
              Your first meetup is free once verified. There is no wallet balance or credit lock-in—you
              only pay clearly for verification or the meetups you choose.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Tier 1: Verification */}
            <div className="p-8 rounded-2xl bg-[#F6F6F9] border border-zinc-200 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Required Once
                </p>
                <h3 className="font-display text-xl font-bold text-[#111114] mb-2">
                  Identity & Safety Verification Fee
                </h3>
                <div className="font-display text-4xl font-extrabold tabular-nums text-[#111114] my-4">
                  $2.99
                </div>
                <p className="text-sm text-zinc-600 leading-relaxed mb-6">
                  This fee is charged to complete your identity verification process and enable access
                  to KnoUs’s verified member community. This fee is non-refundable.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartOnboarding}
                className="w-full py-3 px-4 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-sm font-semibold text-[#111114] transition-colors cursor-pointer"
              >
                Start Verification
              </button>
            </div>

            {/* Tier 2: Single Meetup */}
            <div className="p-8 rounded-2xl bg-[#F6F6F9] border border-zinc-200 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED] mb-3">
                  First Meetup Free · Then Pay-As-You-Go
                </p>
                <h3 className="font-display text-xl font-bold text-[#111114] mb-2">
                  Single Meetup Pass
                </h3>
                <div className="font-display text-4xl font-extrabold tabular-nums text-[#111114] my-4">
                  $3.99 <span className="text-base font-medium text-zinc-500">/ meetup</span>
                </div>
                <p className="text-sm text-zinc-600 leading-relaxed mb-6">
                  Your first verified meetup is complimentary ($0.00). Afterward, join any new
                  matched group for a transparent single-meetup pass with no subscription required.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartOnboarding}
                className="w-full py-3 px-4 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-sm font-semibold text-[#111114] transition-colors cursor-pointer"
              >
                Claim First Free Meetup
              </button>
            </div>

            {/* Tier 3: Monthly Membership */}
            <div className="p-8 rounded-2xl bg-[#0B0B0D] text-white border border-zinc-800 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE] mb-3">
                  Recurring Community Access
                </p>
                <h3 className="font-display text-xl font-bold text-white mb-2">
                  Monthly Social Membership
                </h3>
                <div className="font-display text-4xl font-extrabold tabular-nums text-white my-4">
                  $14.99 <span className="text-base font-medium text-zinc-400">/ month</span>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed mb-6">
                  Ongoing group matching and weekend meetups every month. Auto-renews with clear next
                  billing date visible upfront and 1-click cancellation anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartOnboarding}
                className="w-full py-3 px-4 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Join Monthly Membership
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 9. CONTACT / EARLY ACCESS & QUIET FOOTER (DARK) */}
      <footer className="bg-[#0B0B0D] text-white pt-20 pb-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid lg:grid-cols-12 gap-12 pb-16 border-b border-white/10">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-3">
                  Bring KnoUs to your neighborhood.
                </p>
                <p className="text-base text-zinc-400 max-w-md leading-relaxed">
                  Currently welcoming adults 18+ in Austin, Texas and expanding to new cities. Leave
                  your email for launch updates or reach our team directly below.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <a
                    href={`mailto:${KNOUS_CONTACT.email}`}
                    className="inline-flex items-center gap-2 text-zinc-200 hover:text-[#D8B4FE] transition-colors"
                  >
                    <Mail className="w-4 h-4 text-[#D8B4FE]" />
                    <span>{KNOUS_CONTACT.email}</span>
                  </a>
                  <a
                    href={KNOUS_CONTACT.telHref}
                    className="inline-flex items-center gap-2 text-zinc-200 hover:text-[#D8B4FE] transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#D8B4FE]" />
                    <span>{KNOUS_CONTACT.phoneDisplay}</span>
                  </a>
                </div>

                <div>
                  <a
                    href={KNOUS_CONTACT.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white text-sm font-semibold transition-colors"
                  >
                    <WhatsAppIcon className="w-5 h-5" />
                    <span>Contact us on WhatsApp</span>
                    <span className="text-xs opacity-90 font-normal tabular-nums">
                      ({KNOUS_CONTACT.phoneRaw})
                    </span>
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              {contactSubmitted ? (
                <div className="p-6 rounded-2xl bg-[#141418] border border-white/10">
                  <p className="font-display text-lg font-bold text-[#D8B4FE] mb-1">
                    You are on the list
                  </p>
                  <p className="text-sm text-zinc-300">
                    We will notify <span className="font-medium text-white">{contactEmail}</span>{' '}
                    about upcoming verified groups in {contactCity}.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-label="Email address"
                      className="px-4 py-3 rounded-xl bg-[#141418] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D8B4FE]"
                    />
                    <input
                      type="text"
                      list="knous-launch-cities"
                      value={contactCity}
                      onChange={(e) => setContactCity(e.target.value)}
                      placeholder="City (e.g. Austin, Texas or Bengaluru)"
                      aria-label="City"
                      className="px-4 py-3 rounded-xl bg-[#141418] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#D8B4FE]"
                    />
                    <datalist id="knous-launch-cities">
                      {LAUNCH_CITIES.map((cityName) => (
                        <option key={cityName} value={cityName} />
                      ))}
                    </datalist>
                  </div>
                  {contactError && <p className="text-xs text-rose-400">{contactError}</p>}
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      <span>{contactSubmitting ? 'Saving...' : 'Get in touch'}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onStartOnboarding}
                      className="text-sm font-semibold text-zinc-300 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      Try Member Flow Now
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-display font-bold text-white text-sm">KnoUs</span>
              <span>Meet. Know. Connect.</span>
              <span className="text-zinc-600">·</span>
              <a
                href={`mailto:${KNOUS_CONTACT.email}`}
                className="hover:text-white transition-colors"
              >
                {KNOUS_CONTACT.email}
              </a>
              <span className="text-zinc-600">·</span>
              <a href={KNOUS_CONTACT.telHref} className="hover:text-white transition-colors tabular-nums">
                {KNOUS_CONTACT.phoneDisplay}
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <a
                href={KNOUS_CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#25D366] hover:text-[#4ade80] font-semibold transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>WhatsApp Business</span>
              </a>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('guidelines')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Community Guidelines
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('safety')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Safety Guidelines
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Operations Console
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP BUSINESS CONTACT CTA */}
      {!legalModal && (
        <a
          href={KNOUS_CONTACT.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact us on WhatsApp"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white text-sm font-semibold shadow-lg transition-transform hover:scale-[1.02]"
        >
          <WhatsAppIcon className="w-5 h-5 shrink-0" />
          <span className="hidden sm:inline">Contact us on WhatsApp</span>
          <span className="sm:hidden">WhatsApp</span>
        </a>
      )}

      {/* TIMELEFT-STYLE 4-PILLAR LEGAL & GUIDELINES CENTER MODAL */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="max-w-2xl w-full rounded-2xl bg-[#141418] border border-white/15 p-6 md:p-7 text-white max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                  KnoUs Legal & Trust Center
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">
                  {legalModal === 'terms' && 'Terms of Service (18+ Adults Only)'}
                  {legalModal === 'privacy' && 'Privacy Policy & Data Rights'}
                  {legalModal === 'guidelines' && 'Community Guidelines & Enforcement'}
                  {legalModal === 'safety' && 'Safety Guidelines & Non-Dating Boundary'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close modal"
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab switcher inside modal */}
            <div className="flex flex-wrap gap-1.5 py-3 border-b border-white/10">
              {(
                [
                  ['terms', 'Terms of Service'],
                  ['privacy', 'Privacy Policy'],
                  ['guidelines', 'Community Guidelines'],
                  ['safety', 'Safety Guidelines'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLegalModal(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    legalModal === key
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-[#0B0B0D] text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="py-5 overflow-y-auto text-sm text-zinc-300 space-y-4 leading-relaxed">
              {legalModal === 'terms' && (
                <>
                  <div>
                    <h4 className="font-semibold text-white mb-1">1. Eligibility & Authentic Accounts</h4>
                    <p>
                      KnoUs is strictly restricted to adults aged 18 years or older. Members must
                      provide an accurate birthdate, real day-to-day first name, and authentic
                      profile details. Impersonation or false age entry leads to immediate removal.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">2. Scope of Service</h4>
                    <p>
                      KnoUs connects 5–6 verified adults around shared hobbies for real-world social
                      meetups. KnoUs is not a dating service and does not reserve venues, sell food
                      or drinks, or guarantee member behavior.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">3. Fees, Verification & Subscriptions</h4>
                    <p>
                      The $2.99 Identity & Safety Verification Fee is one-time and non-refundable.
                      Your first meetup is complimentary; subsequent meetups are $3.99 per pass or
                      $14.99/month (auto-renewing, cancel anytime before the next billing date).
                      There is no stored wallet credit system.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">4. Prohibited Conduct</h4>
                    <p>
                      Soliciting money or financial info, bypassing official payment channels,
                      commercial promotion, political campaigning, or sharing private member details
                      without consent are strictly prohibited.
                    </p>
                  </div>
                </>
              )}

              {legalModal === 'privacy' && (
                <>
                  <div>
                    <h4 className="font-semibold text-white mb-1">1. Information We Collect</h4>
                    <p>
                      We collect onboarding details (first name, birthdate for 18+ verification,
                      gender, city, language), selected interests, group preferences, approximate
                      location zone, billing receipts, and private post-meetup feedback.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">2. Minimal Identity Storage & GPS Privacy</h4>
                    <p>
                      Third-party identity checks return only verification status—original ID files
                      are not retained unnecessarily. Exact GPS coordinates are never shown to
                      other members; only approximate city areas or distance hints appear.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">3. Your Data Rights (View, Export & 1-Click Delete)</h4>
                    <p>
                      At any time under Profile &rarr; Privacy Center, you can inspect your stored
                      profile, download a complete JSON export of your data, or permanently delete
                      your account in two clear confirmation steps.
                    </p>
                  </div>
                </>
              )}

              {legalModal === 'guidelines' && (
                <>
                  <div>
                    <h4 className="font-semibold text-white mb-1">1. Where These Guidelines Apply</h4>
                    <p>
                      Community standards govern every touchpoint: 48-hour group chat rooms, in-person
                      public meetups, travel to and from meetups, and any follow-up contact after
                      a Mutual Connection.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">2. Zero-Tolerance & Platonic Boundaries</h4>
                    <p>
                      KnoUs enforces zero tolerance for harassment, hate speech, threats, scams,
                      commercial solicitation, or continued romantic pursuit after someone declines.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">3. Progressive Enforcement Ladder</h4>
                    <p>
                      Minor infractions receive formal warnings; serious or repeated reports trigger
                      an immediate temporary hold followed by human Trust &amp; Safety review.
                      Confirmed severe violations result in a permanent ban and re-registration
                      prevention where legally permitted.
                    </p>
                  </div>
                </>
              )}

              {legalModal === 'safety' && (
                <>
                  <div>
                    <h4 className="font-semibold text-white mb-1">1. Safety Built Into the Format</h4>
                    <p>
                      Meetups are structured in 5–6 person groups at public venues only (cafes,
                      parks, libraries, malls, or public activity spaces). Private homes and hotel
                      rooms are never allowed.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">2. Group Balance & Women-Only Option</h4>
                    <p>
                      Matching prevents isolating a single person in a mixed group, and members can
                      choose Women-Only groups at any time. No public popularity ratings are shown
                      on member profiles.
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white mb-1">3. Confidential Reporting & Human Review</h4>
                    <p>
                      Group rooms include instant Report, Block, Leave Group, and I Feel Unsafe
                      actions. Automated filters flag risky messages in real time, while human
                      reviewers evaluate all permanent bans. In immediate danger, contact local
                      emergency services.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-4">
              <span className="text-xs text-zinc-500">
                US legal counsel review recommended prior to commercial launch.
              </span>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-sm font-semibold text-white cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
