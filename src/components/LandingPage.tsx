import React, {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  Clock,
  Cookie,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  HELP_TOPICS,
  ICEBREAKER_CARDS,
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

type ResourceModalType =
  | 'about'
  | 'reviews'
  | 'work_with_us'
  | 'careers'
  | 'affiliate'
  | 'newsroom'
  | 'essays'
  | 'whats_new'
  | 'social_health'
  | 'free_tools'
  | 'faq'
  | 'help_center'
  | 'cookies'
  | null;

interface AssistantTurn {
  role: 'user' | 'assistant';
  text: string;
}

const ASSISTANT_STARTERS = [
  'How does my 1st free meetup in Austin work?',
  'Is KnoUs a dating app or strictly platonic?',
  'How does the $2.99 ID verification work?',
  'Give me 3 fun coffee table icebreakers',
];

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
  const [resourceModal, setResourceModal] = useState<ResourceModalType>(null);
  const [icebreakerIdx, setIcebreakerIdx] = useState(0);
  const [cookieSavedNotice, setCookieSavedNotice] = useState(false);
  const [cookiePrefs, setCookiePrefs] = useState<{analytics: boolean; preferences: boolean}>(() => {
    try {
      const raw = localStorage.getItem('knous_cookie_prefs');
      if (raw) {
        const parsed = JSON.parse(raw) as {analytics?: boolean; preferences?: boolean};
        return {
          analytics: Boolean(parsed.analytics),
          preferences: parsed.preferences !== false,
        };
      }
    } catch {
      // Ignore storage error
    }
    return {analytics: true, preferences: true};
  });

  // Live KnoUs AI Assistant state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantError, setAssistantError] = useState('');
  const [assistantMessages, setAssistantMessages] = useState<AssistantTurn[]>([
    {
      role: 'assistant',
      text: 'Hi! I’m the KnoUs AI Assistant. Ask me anything about Austin meetups, 18+ ID verification, pricing ($0 first meetup), Women-Only circles, or cafe icebreakers.',
    },
  ]);

  const [contactSubmitting, setContactSubmitting] = useState(false);

  const sendAssistantMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || assistantBusy) return;
    setAssistantError('');
    setAssistantInput('');

    const priorHistory = assistantMessages.slice(-8);
    setAssistantMessages((prev) => [...prev, {role: 'user', text: trimmed}]);
    setAssistantBusy(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
        }),
      });
      const json = (await res.json()) as {reply?: string; error?: string; mode?: string};
      if (!res.ok || !json.reply) {
        throw new Error(json.error || 'Could not reach KnoUs AI Assistant right now.');
      }
      setAssistantMessages((prev) => [...prev, {role: 'assistant', text: json.reply!}]);
    } catch (err) {
      setAssistantError(
        err instanceof Error
          ? err.message
          : 'Unable to reach KnoUs AI Assistant right now.'
      );
    } finally {
      setAssistantBusy(false);
    }
  };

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

          {/* TIMELEFT-STYLE DIRECTORY FOOTER */}
          <div className="py-12 border-b border-white/10 grid grid-cols-2 md:grid-cols-12 gap-10 text-sm">
            <div className="col-span-2 md:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="font-display font-extrabold text-xl text-white">KnoUs</span>
                <span className="text-xs text-[#D8B4FE] font-semibold">Meet. Know. Connect.</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
                Verified 18+ real-world friendship circles across Austin, Texas and growing cities.
                Public venues only, small 5–6 person groups, strictly platonic.
              </p>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141418] hover:bg-[#1E1E26] border border-[#7C3AED]/40 text-xs font-semibold text-[#D8B4FE] cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Ask KnoUs AI Assistant</span>
              </button>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Company
              </p>
              <ul className="space-y-2.5 text-sm font-semibold text-white">
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('about')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    About
                  </button>
                </li>
                <li>
                  <a
                    href="#how-it-works"
                    className="hover:text-[#D8B4FE] transition-colors inline-block"
                  >
                    How it works
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('reviews')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Reviews
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('work_with_us')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Work with us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('careers')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Careers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('affiliate')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Affiliate
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('safety')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Safety Guidelines
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Resources
              </p>
              <ul className="space-y-2.5 text-sm font-semibold text-white">
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('newsroom')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Newsroom
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('essays')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Essays
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('whats_new')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    What&apos;s new
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('social_health')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Social health
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('free_tools')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Free tools
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setAssistantOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[#D8B4FE] hover:text-white transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Assistant</span>
                  </button>
                </li>
                <li>
                  <a
                    href={`mailto:${KNOUS_CONTACT.email}`}
                    className="hover:text-[#D8B4FE] transition-colors inline-block"
                  >
                    Contact Us
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('faq')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setResourceModal('help_center')}
                    className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                  >
                    Help Center
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              General informations
            </p>
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-zinc-400">
              <div className="flex flex-wrap items-center gap-6 font-semibold text-white">
                <button
                  type="button"
                  onClick={() => setLegalModal('guidelines')}
                  className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                >
                  Community Guidelines
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-[#D8B4FE] transition-colors cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCookieSavedNotice(false);
                    setResourceModal('cookies');
                  }}
                  className="font-normal text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Cookie preferences
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={`mailto:${KNOUS_CONTACT.email}`}
                  className="hover:text-white transition-colors"
                >
                  {KNOUS_CONTACT.email}
                </a>
                <span className="text-zinc-600">·</span>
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
        </div>
      </footer>

      {/* FLOATING AI ASSISTANT + WHATSAPP CTAS */}
      {!legalModal && !resourceModal && !assistantOpen && (
        <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            aria-label="Open KnoUs AI Assistant"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#141418] hover:bg-[#1E1E26] border border-[#7C3AED]/60 text-white text-xs font-semibold shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#D8B4FE]" />
            <span>AI Assistant</span>
          </button>
          <a
            href={KNOUS_CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contact us on WhatsApp"
            className="inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white text-sm font-semibold shadow-lg transition-transform hover:scale-[1.02]"
          >
            <WhatsAppIcon className="w-5 h-5 shrink-0" />
            <span className="hidden sm:inline">Contact us on WhatsApp</span>
            <span className="sm:hidden">WhatsApp</span>
          </a>
        </div>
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

      {/* COMPANY, RESOURCES, FREE TOOLS, FAQ & COOKIE PREFERENCES MODAL */}
      {resourceModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setResourceModal(null)}
        >
          <div
            className="max-w-2xl w-full rounded-2xl bg-[#141418] border border-white/15 p-6 md:p-7 text-white max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                  KnoUs Hub &amp; Resources
                </p>
                <h3 className="font-display text-xl font-bold mt-0.5">
                  {resourceModal === 'about' && 'About KnoUs'}
                  {resourceModal === 'reviews' && 'Member Stories & Early Reviews'}
                  {resourceModal === 'work_with_us' && 'Work With Us — Local Venue Partners'}
                  {resourceModal === 'careers' && 'Careers & City Launch Team'}
                  {resourceModal === 'affiliate' && 'Affiliate & City Host Ambassador Program'}
                  {resourceModal === 'newsroom' && 'KnoUs Newsroom'}
                  {resourceModal === 'essays' && 'Essays on Real-Life Friendship'}
                  {resourceModal === 'whats_new' && 'What’s New in KnoUs'}
                  {resourceModal === 'social_health' && 'Social Health & Community Wellbeing'}
                  {resourceModal === 'free_tools' && 'Free Tools — Meetup Icebreaker Generator'}
                  {resourceModal === 'faq' && 'Frequently Asked Questions (FAQ)'}
                  {resourceModal === 'help_center' && 'KnoUs Help Center'}
                  {resourceModal === 'cookies' && 'Cookie Preferences'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResourceModal(null)}
                aria-label="Close modal"
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-5 overflow-y-auto text-sm text-zinc-300 space-y-4 leading-relaxed">
              {resourceModal === 'about' && (
                <>
                  <p>
                    <strong className="text-white">KnoUs (Meet. Know. Connect.)</strong> was built to
                    solve a modern paradox: we are more connected digitally than ever, yet finding genuine
                    real-world friends in a new city feels harder than ever.
                  </p>
                  <p>
                    Instead of endless swiping or intimidating 100-person networking mixers, KnoUs pairs
                    5–6 government ID-verified adults (18+) around real shared interests in safe public
                    spaces like neighborhood cafes, lakeside parks, and libraries.
                  </p>
                  <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs text-zinc-300">
                    Launching first in <strong className="text-white">Austin, Texas</strong> alongside
                    active global city waitlists including New York, San Francisco, London, and Bengaluru.
                  </div>
                </>
              )}

              {resourceModal === 'reviews' && (
                <div className="space-y-3">
                  {[
                    {
                      name: 'Maya · Austin, TX',
                      quote:
                        'I moved to Austin working remotely and knew nobody. Having a 5-person Saturday coffee circle where everyone was ID-verified took away all the awkwardness.',
                    },
                    {
                      name: 'Rohan · South Congress',
                      quote:
                        'Zero dating vibes, just five curious people talking about films and walking around Lady Bird Lake. Two meetups later we started a Sunday board game club.',
                    },
                    {
                      name: 'Elena · East Austin',
                      quote:
                        'The Women-Only circle and public cafe voting made me feel genuinely safe trying my first meetup.',
                    },
                  ].map((rev) => (
                    <div
                      key={rev.name}
                      className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center gap-1 text-[#D8B4FE]">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm text-white italic">&ldquo;{rev.quote}&rdquo;</p>
                      <p className="text-xs text-zinc-400 font-semibold">{rev.name}</p>
                    </div>
                  ))}
                </div>
              )}

              {resourceModal === 'work_with_us' && (
                <>
                  <p>
                    Are you a neighborhood coffee shop, independent bookstore, board-game hall, or local
                    community space in Austin or beyond?
                  </p>
                  <p>
                    KnoUs sends verified 5–6 adult groups during quiet morning and weekend slots—never
                    requiring table reservations or booking fees from KnoUs. You can offer an optional
                    in-person member perk (e.g., 10% off morning coffee).
                  </p>
                  <a
                    href={`mailto:${KNOUS_CONTACT.email}?subject=Partner%20Venue%20Inquiry%20-%20KnoUs`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Partner With KnoUs ({KNOUS_CONTACT.email})</span>
                  </a>
                </>
              )}

              {resourceModal === 'careers' && (
                <>
                  <p>
                    We are building a lean, mission-driven team focused on real-world trust, safety, and
                    neighborhood community building.
                  </p>
                  <div className="space-y-2 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                      <p className="font-semibold text-white">Austin Community Lead (Part-Time / Founding)</p>
                      <p className="text-zinc-400 mt-0.5">
                        Coordinate weekend coffee walks, local cafe partnerships, and City Host onboarding.
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                      <p className="font-semibold text-white">Trust &amp; Safety Operations Reviewer</p>
                      <p className="text-zinc-400 mt-0.5">
                        Human review of safety escalations, community appeals, and member wellbeing standards.
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Send a short note to <strong className="text-white">{KNOUS_CONTACT.email}</strong>.
                  </p>
                </>
              )}

              {resourceModal === 'affiliate' && (
                <>
                  <p>
                    Love bringing good people together? Join our <strong className="text-white">Verified City Host &amp; +1 Friend Pass</strong> program.
                  </p>
                  <ul className="space-y-2 text-xs list-disc pl-5 text-zinc-300">
                    <li>Complete 3 verified meetups (or request early Founding Host status in Austin).</li>
                    <li>Unlock your complimentary <strong className="text-white">Verified City Host Pass</strong> and badge.</li>
                    <li>Generate unique <strong className="text-white">KNOUS-XXXXXX</strong> +1 Friend Referral Passes to invite trusted peers into your city.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      setResourceModal(null);
                      onStartOnboarding();
                    }}
                    className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                  >
                    Create Member Account &amp; Invite Friends
                  </button>
                </>
              )}

              {resourceModal === 'newsroom' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                      Austin Launch · Dec 2026
                    </p>
                    <p className="font-semibold text-white mt-1">
                      KnoUs Opens Verified 18+ Small-Group Circles in Austin, Texas
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Featuring government ID checks, public cafe voting, Women-Only circles, and 1st meetup complimentary access.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D8B4FE]">
                      Trust Update
                    </p>
                    <p className="font-semibold text-white mt-1">
                      KnoUs Introduces Community Photos, Thought Quotes &amp; AI Concierge
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Verified members can share 1 main photo, 3 gallery shots, and a 2–3 line quote while enjoying instant 24/7 AI guidance.
                    </p>
                  </div>
                </div>
              )}

              {resourceModal === 'essays' && (
                <div className="space-y-3">
                  {[
                    {
                      title: 'Why 5–6 People Is the Magic Number for Adult Friendship',
                      summary:
                        'Too small (1-on-1) feels like an interview or a date; too big (30+ mixer) splits into cliques. Five to six people keeps one lively table conversation.',
                    },
                    {
                      title: 'Third Places: Why Public Cafes & Parks Beat Private Screens',
                      summary:
                        'Meeting at sunlit public neighborhood spots lowers social anxiety, builds city familiarity, and makes everyone feel safe.',
                    },
                  ].map((essay) => (
                    <div
                      key={essay.title}
                      className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5"
                    >
                      <p className="font-semibold text-white flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#D8B4FE]" />
                        <span>{essay.title}</span>
                      </p>
                      <p className="text-xs text-zinc-400">{essay.summary}</p>
                    </div>
                  ))}
                </div>
              )}

              {resourceModal === 'whats_new' && (
                <ul className="space-y-2.5 text-xs">
                  <li className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <strong className="text-white">• Community Photos &amp; Quotes:</strong> Upload 1 main photo, 3 gallery photos, and publish a 2–3 line thought/quote.
                  </li>
                  <li className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <strong className="text-white">• KnoUs AI Assistant:</strong> 24/7 live answers for Austin members and newcomers.
                  </li>
                  <li className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <strong className="text-white">• 4-Week Topic Micro-Clubs &amp; Local Perks:</strong> Recurring book, board-game, and coffee circles with local cafe discounts.
                  </li>
                  <li className="p-3.5 rounded-xl bg-[#0B0B0D] border border-white/10">
                    <strong className="text-white">• Double-Blind Re-Meet Chat:</strong> Unlock 1-on-1 chat and Permanent Friend badges after 3 meetups.
                  </li>
                </ul>
              )}

              {resourceModal === 'social_health' && (
                <>
                  <p>
                    Research consistently shows that casual weekly face-to-face conversations—often called
                    &ldquo;weak ties&rdquo; and third-place friendships—dramatically reduce stress and
                    urban loneliness.
                  </p>
                  <p>
                    KnoUs designs every detail around <strong className="text-white">healthy social pacing</strong>:
                    no public popularity leaderboards, no addictive infinite-swipe feeds, and real-world
                    time-boxed 48-hour rooms that gently move you offline to an actual table.
                  </p>
                </>
              )}

              {resourceModal === 'free_tools' && (
                <div className="space-y-4">
                  <p className="text-xs text-zinc-400">
                    Heading to a coffee meetup or hosting friends? Try our free KnoUs Icebreaker Card
                    Generator to spark effortless conversations.
                  </p>
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-[#7C3AED]/40 space-y-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#D8B4FE]">
                      {ICEBREAKER_CARDS[icebreakerIdx].category}
                    </span>
                    <p className="font-display text-lg font-bold text-white">
                      &ldquo;{ICEBREAKER_CARDS[icebreakerIdx].prompt}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setIcebreakerIdx((prev) => (prev + 1) % ICEBREAKER_CARDS.length)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Next Icebreaker Card</span>
                    </button>
                  </div>
                </div>
              )}

              {(resourceModal === 'faq' || resourceModal === 'help_center') && (
                <div className="space-y-3">
                  {HELP_TOPICS.map((item) => (
                    <div
                      key={item.title}
                      className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5"
                    >
                      <p className="font-semibold text-white flex items-center gap-2">
                        <HelpCircle className="w-4 h-4 text-[#D8B4FE] shrink-0" />
                        <span>{item.title}</span>
                      </p>
                      <p className="text-xs text-zinc-300">{item.body}</p>
                    </div>
                  ))}
                  <div className="p-4 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white text-xs">Need an instant answer?</p>
                      <p className="text-xs text-zinc-300">
                        Ask KnoUs AI Assistant or message our team on WhatsApp.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResourceModal(null);
                        setAssistantOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>Open AI Assistant</span>
                    </button>
                  </div>
                </div>
              )}

              {resourceModal === 'cookies' && (
                <div className="space-y-4">
                  <p className="text-xs text-zinc-300">
                    Manage how KnoUs uses browser storage and cookies on this device.
                  </p>
                  <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white text-xs flex items-center gap-1.5">
                        <Cookie className="w-3.5 h-3.5 text-[#D8B4FE]" />
                        <span>Essential Auth &amp; Safety Cookies</span>
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Required for Firebase login, security checks, and verified session state.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 shrink-0">Always On</span>
                  </div>

                  <label className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="font-semibold text-white text-xs">Preferences &amp; Language Memory</p>
                      <p className="text-[11px] text-zinc-400">
                        Remembers your preferred city and English/Hindi interface choice.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={cookiePrefs.preferences}
                      onChange={(e) =>
                        setCookiePrefs((p) => ({...p, preferences: e.target.checked}))
                      }
                      className="w-4 h-4 accent-[#7C3AED]"
                    />
                  </label>

                  <label className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="font-semibold text-white text-xs">Anonymous Product Diagnostics</p>
                      <p className="text-[11px] text-zinc-400">
                        Helps us improve Austin matching reliability without sharing personal data.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={cookiePrefs.analytics}
                      onChange={(e) =>
                        setCookiePrefs((p) => ({...p, analytics: e.target.checked}))
                      }
                      className="w-4 h-4 accent-[#7C3AED]"
                    />
                  </label>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem('knous_cookie_prefs', JSON.stringify(cookiePrefs));
                        } catch {
                          // Ignore storage error
                        }
                        setCookieSavedNotice(true);
                      }}
                      className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Cookie Preferences
                    </button>
                    {cookieSavedNotice && (
                      <span className="text-xs font-semibold text-emerald-400">
                        ✓ Preferences saved
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-4">
              <span className="text-xs text-zinc-500">KnoUs · Austin, TX &amp; Global</span>
              <button
                type="button"
                onClick={() => setResourceModal(null)}
                className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-sm font-semibold text-white cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KNOUS AI ASSISTANT DRAWER */}
      {assistantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-end p-0 sm:p-5"
          onClick={() => setAssistantOpen(false)}
        >
          <div
            className="w-full sm:max-w-md h-[85vh] sm:h-[620px] bg-[#141418] border border-white/15 sm:rounded-3xl rounded-t-3xl text-white flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0B0B0D] border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/50 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-[#D8B4FE]" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold leading-tight">
                    KnoUs AI Assistant
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    24/7 Concierge · Austin Meetups, Safety &amp; Plans
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssistantOpen(false)}
                aria-label="Close AI Assistant"
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {assistantMessages.map((msg, idx) => (
                <div
                  key={`ast-msg-${idx}`}
                  className={`max-w-[88%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'ml-auto bg-[#7C3AED] text-white rounded-br-sm'
                      : 'mr-auto bg-[#0B0B0D] border border-white/10 text-zinc-200 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              ))}
              {assistantBusy && (
                <div className="mr-auto px-4 py-2.5 rounded-2xl bg-[#0B0B0D] border border-white/10 text-xs text-[#D8B4FE]">
                  Thinking...
                </div>
              )}
              {assistantError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/30 text-xs text-rose-200 space-y-1.5">
                  <p>{assistantError}</p>
                  <a
                    href={KNOUS_CONTACT.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#25D366] hover:underline"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    <span>Ask on WhatsApp instead</span>
                  </a>
                </div>
              )}
            </div>

            {/* Quick Starter Chips */}
            <div className="px-4 py-2 border-t border-white/10 flex flex-wrap gap-1.5 bg-[#0B0B0D]/60">
              {ASSISTANT_STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={assistantBusy}
                  onClick={() => sendAssistantMessage(starter)}
                  className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#7C3AED]/30 border border-white/10 text-[11px] text-zinc-300 cursor-pointer"
                >
                  {starter}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendAssistantMessage(assistantInput);
              }}
              className="p-3.5 bg-[#0B0B0D] border-t border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={assistantInput}
                onChange={(e) => setAssistantInput(e.target.value)}
                placeholder="Ask about Austin meetups, pricing, safety..."
                maxLength={600}
                className="flex-1 px-4 py-2.5 rounded-full bg-[#141418] border border-white/15 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
              />
              <button
                type="submit"
                disabled={assistantBusy || !assistantInput.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
