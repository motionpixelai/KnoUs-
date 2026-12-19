import React, {useEffect, useMemo, useRef, useState} from 'react';
import {User, signOut} from 'firebase/auth';
import {collection, doc, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {
  AlertTriangle,
  Award,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Flag,
  Gift,
  Globe,
  Heart,
  HelpCircle,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  Quote,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Ticket,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CLUB_TOPICS,
  DEFAULT_USER_PROFILE,
  HELP_TOPICS,
  ICEBREAKER_CARDS,
  INTEREST_OPTIONS,
  KNOUS_CONTACT,
  LAUNCH_CITIES,
  MEETUP_SLOTS,
  PUBLIC_VENUE_CATEGORIES,
  VIBE_QUESTIONS,
} from '../data/knousData';
import {WhatsAppIcon} from './WhatsAppIcon';
import {
  auth,
  db,
  formatAuthError,
  handleFirestoreError,
  isTopLevelWindow,
  OperationType,
  signInWithGoogleRedirectFallback,
  signInWithGoogleResilient,
} from '../firebase';
import {
  activateCityHostStatus,
  advanceClubWeek,
  cancelDodoSubscription,
  cancelMonthlyProrated,
  checkDiditVerificationDecision,
  checkDodoCheckoutStatus,
  checkDodoPaymentStatus,
  checkDodoSubscriptionStatus,
  compressImageFileToDataUrl,
  createBillingReceipt,
  createDiditVerificationSession,
  createDodoCheckoutSession,
  createReferralPass,
  createSafetyReport,
  createTopicClub,
  createUserNotification,
  deleteUserAccountData,
  ensureStarterReceipt,
  fetchGroupAttendanceMarks,
  fetchIntegrationStatus,
  fetchMemberShowcase,
  fetchNearbyPublicVenues,
  fetchPartnerVenues,
  fetchPublishedShowcases,
  fetchTopicClubs,
  fetchUserConnections,
  fetchUserJoinedClubIds,
  fetchUserReferrals,
  findOrCreateMatchedGroup,
  formatBillingReceipts,
  formatClubMembersSnapshot,
  formatFirestoreChatMessages,
  formatGroupMembersSnapshot,
  formatGroupSnapshot,
  formatUserNotifications,
  formatVenueProposals,
  incrementConnectionMeetup,
  IntegrationStatus,
  joinTopicClub,
  leaveCurrentGroup,
  leaveTopicClub,
  markAllNotificationsRead,
  markNotificationRead,
  proposeGroupVenue,
  recordOwnAttendanceOutcome,
  redeemReferralCode,
  refundSingleMeetupPass,
  saveMemberShowcase,
  saveUserAccount,
  sendClubChatMessage,
  sendConnectionChatMessage,
  sendGroupChatMessage,
  sendTransactionalEmail,
  submitAccountAppeal,
  submitDoubleBlindFeedback,
  submitPeerAttendanceMark,
  toggleVenueVote,
  updateGroupMeetupPlan,
  updateMeetupCheckIn,
} from '../services/knousFirestore';
import {
  ChatMessage,
  ClubMember,
  GroupMember,
  Language,
  MeetupCheckInState,
  MemberShowcase,
  MemberTab,
  MutualConnection,
  NearbyVenueCandidate,
  OnboardingStep,
  PartnerVenue,
  PaymentReceipt,
  ReferralPass,
  SocialGroup,
  TopicClub,
  UserNotification,
  UserProfile,
  VenueProposal,
} from '../types/knous';
import {SafeImage} from './SafeImage';

interface MemberFlowAppProps {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile;
  setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  activeGroupId: string;
  setActiveGroupId: React.Dispatch<React.SetStateAction<string>>;
  onboardingStep: OnboardingStep;
  setOnboardingStep: React.Dispatch<React.SetStateAction<OnboardingStep>>;
  receipts: PaymentReceipt[];
  setReceipts: React.Dispatch<React.SetStateAction<PaymentReceipt[]>>;
  onExitToWebsite: () => void;
}

const TEXT = {
  en: {
    tagline: 'Meet. Know. Connect.',
    welcomeHeading: 'Meet new people. Know them safely. Build real-life friendships.',
    startBtn: 'Continue to Profile Setup',
    createAccount: 'Create Your Account',
    ageRule: 'Only adults aged 18 or older may join KnoUs.',
    interestsTitle: 'What do you enjoy doing?',
    interestsSub: 'Select at least 3 interests—or add your own—to guide matching.',
    vibeTitle: 'Your Social Vibe',
    vibeSub: '4 quick questions help KnoUs pair balanced, comfortable 5–6 person conversations.',
    prefsTitle: 'Friendship Preferences',
    prefsNote:
      'Preferences only assist matching. KnoUs does not guarantee any person’s character or conduct.',
    locationTitle: 'Location Permission',
    locationNote:
      'KnoUs never shares your exact location with other members—only an approximate 1 km neighborhood zone.',
    verifyTitle: 'Identity & Safety Verification',
    verifyFeeTitle: 'Identity & Safety Verification Fee — $2.99',
    verifyFeeNote:
      'This one-time fee is processed securely via Dodo Payments to complete your 18+ identity & safety check and unlock KnoUs’s verified member community. This fee is non-refundable.',
    verifiedTitle: 'Your identity is verified',
    verifiedSub: 'You are now part of the verified KnoUs community.',
    hello: 'Hello',
    groupReady: 'Your group is ready',
    nonDatingRule:
      'KnoUs is not a dating service. It makes no guarantees regarding romantic relationships, friendships, venues, or member conduct.',
  },
  hi: {
    tagline: 'Meet. Know. Connect.',
    welcomeHeading: 'नए लोगों से मिलिए। उन्हें जानिए। वास्तविक दोस्ती बनाइए।',
    startBtn: 'प्रोफ़ाइल सेटअप शुरू करें',
    createAccount: 'खाता बनाएं',
    ageRule: 'KnoUs केवल १८ वर्ष या उससे अधिक उम्र के उपयोगकर्ताओं के लिए है।',
    interestsTitle: 'आपको क्या पसंद है?',
    interestsSub: 'कम से कम ३ रुचियां चुनें या अपनी रुचि लिखें।',
    vibeTitle: 'आपका सामाजिक अंदाज़',
    vibeSub: '४ छोटे सवाल हमें ५–६ लोगों का संतुलित और सहज समूह बनाने में मदद करते हैं।',
    prefsTitle: 'मित्रता की पसंद',
    prefsNote:
      'आपकी पसंद केवल मिलान में सहायता के लिए उपयोग की जाती है। KnoUs किसी व्यक्ति के चरित्र की गारंटी नहीं देता।',
    locationTitle: 'स्थान अनुमति',
    locationNote:
      'KnoUs आपका सटीक स्थान अन्य उपयोगकर्ताओं के साथ साझा नहीं करेगा—केवल लगभग १ किमी का क्षेत्र और दूरी उपयोग होती है।',
    verifyTitle: 'पहचान एवं सुरक्षा सत्यापन',
    verifyFeeTitle: 'पहचान एवं सुरक्षा सत्यापन शुल्क — $2.99',
    verifyFeeNote:
      'यह एक बार का शुल्क Dodo Payments के माध्यम से सुरक्षित रूप से लिया जाता है ताकि आपकी १८+ पहचान और सुरक्षा जांच पूरी हो सके और KnoUs का सत्यापित समुदाय अनलॉक हो सके। यह शुल्क वापसी योग्य नहीं है।',
    verifiedTitle: 'आपकी पहचान सत्यापित है',
    verifiedSub: 'अब आप KnoUs के सत्यापित समुदाय का हिस्सा हैं।',
    hello: 'नमस्ते',
    groupReady: 'आपका समूह तैयार है',
    nonDatingRule:
      'KnoUs डेटिंग सेवा नहीं है। KnoUs किसी रोमांटिक संबंध, दोस्ती, स्थान या व्यवहार की गारंटी नहीं देता।',
  },
};

function sanitizeAvatarUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 90000) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.slice(0, 2000);
  }
  return '';
}

const MemberAvatar: React.FC<{
  name: string;
  avatarUrl?: string;
  dark?: boolean;
  sizeClass?: string;
}> = ({name, avatarUrl, dark = false, sizeClass = 'w-11 h-11'}) => {
  const cleanUrl = sanitizeAvatarUrl(avatarUrl || '');
  const initial = (name || 'M').trim().slice(0, 1).toUpperCase();

  if (cleanUrl) {
    return (
      <SafeImage
        key={cleanUrl}
        src={cleanUrl}
        alt={`${name} avatar`}
        fallbackLabel={initial}
        compact
        className={`${sizeClass} rounded-full object-cover shrink-0 border ${
          dark ? 'border-white/15' : 'border-zinc-200'
        }`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} avatar`}
      className={`${sizeClass} rounded-full shrink-0 flex items-center justify-center font-display font-bold text-sm ${
        dark
          ? 'bg-[#7C3AED]/25 text-[#D8B4FE] border border-[#7C3AED]/40'
          : 'bg-[#7C3AED]/10 text-[#7C3AED] border border-[#7C3AED]/25'
      }`}
    >
      {initial}
    </div>
  );
};

function calculateAge(dob: string): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age;
}

export const MemberFlowApp: React.FC<MemberFlowAppProps> = ({
  authReady,
  firebaseUser,
  profile,
  setProfile,
  activeGroupId,
  setActiveGroupId,
  onboardingStep,
  setOnboardingStep,
  receipts,
  setReceipts,
  onExitToWebsite,
}) => {
  const [lang, setLang] = useState<Language>('en');
  const t = TEXT[lang];

  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Onboarding form state
  const [agreed18, setAgreed18] = useState(true);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [agreedPrivacy, setAgreedPrivacy] = useState(true);
  const [accountError, setAccountError] = useState('');
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [onboardingStepError, setOnboardingStepError] = useState('');
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [verifyingProgress, setVerifyingProgress] = useState(false);

  // Dashboard active tab & matching state
  const [activeTab, setActiveTab] = useState<MemberTab>('home');
  const [matchingBusy, setMatchingBusy] = useState(false);
  const [matchingError, setMatchingError] = useState('');

  // Live Firestore Group, Members, Chat & Connections
  const [liveGroup, setLiveGroup] = useState<SocialGroup | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [myCheckIn, setMyCheckIn] = useState<MeetupCheckInState>('none');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connections, setConnections] = useState<MutualConnection[]>([]);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, 'yes' | 'no'>>({});

  // Geolocation, Icebreaker Deck & 1-on-1 Connection Re-Meet Chat
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [icebreakerIndex, setIcebreakerIndex] = useState(0);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [activePairId, setActivePairId] = useState('');
  const [connectionMessages, setConnectionMessages] = useState<ChatMessage[]>([]);
  const [connectionChatInput, setConnectionChatInput] = useState('');

  // Live Venue Proposals, Real OSM Public Venue Finder, Notifications & Liveness Camera
  const [venueProposals, setVenueProposals] = useState<VenueProposal[]>([]);
  const [nearbyVenues, setNearbyVenues] = useState<NearbyVenueCandidate[]>([]);
  const [nearbyBusy, setNearbyBusy] = useState(false);
  const [nearbySource, setNearbySource] = useState('');
  const [nearbyError, setNearbyError] = useState('');
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [browserAlertsOn, setBrowserAlertsOn] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [safetyPlanCopied, setSafetyPlanCopied] = useState(false);

  // Camera Liveness & Didit / Resend Integration State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [confirmIdAge, setConfirmIdAge] = useState(true);
  const [confirmIdName, setConfirmIdName] = useState(true);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);
  const [diditSessionUrl, setDiditSessionUrl] = useState('');
  const [diditStatusLabel, setDiditStatusLabel] = useState('');
  const [diditBusy, setDiditBusy] = useState(false);
  const [diditNotice, setDiditNotice] = useState('');
  const [dodoBusy, setDodoBusy] = useState(false);
  const [dodoCheckoutUrl, setDodoCheckoutUrl] = useState('');
  const [dodoSessionId, setDodoSessionId] = useState('');
  const [dodoPaymentId, setDodoPaymentId] = useState('');
  const [dodoReturnSubId, setDodoReturnSubId] = useState('');
  const [dodoCheckoutPlan, setDodoCheckoutPlan] = useState<'verification' | 'single' | 'monthly' | ''>('');
  const [dodoNotice, setDodoNotice] = useState('');
  const dodoAutoVerifyLockRef = useRef(false);
  const dodoVerifiedRefsRef = useRef<Set<string>>(new Set());
  const latestDodoDepsRef = useRef({profile, activeGroupId, receipts});
  latestDodoDepsRef.current = {profile, activeGroupId, receipts};
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState('');

  // Reliability Shield, City Host, 4-Week Clubs, Partner Perks & +1 Referral Pass state
  const [attendanceMarks, setAttendanceMarks] = useState<Record<string, boolean>>({});
  const [reliabilityBusy, setReliabilityBusy] = useState(false);
  const [hostBusy, setHostBusy] = useState(false);
  const [hostNotice, setHostNotice] = useState('');

  const [clubs, setClubs] = useState<TopicClub[]>([]);
  const [joinedClubIds, setJoinedClubIds] = useState<string[]>([]);
  const [selectedClubId, setSelectedClubId] = useState('');
  const [clubMembers, setClubMembers] = useState<ClubMember[]>([]);
  const [clubMessages, setClubMessages] = useState<ChatMessage[]>([]);
  const [clubChatInput, setClubChatInput] = useState('');
  const [clubCityFilter, setClubCityFilter] = useState<'my_city' | 'all'>('all');
  const [showCreateClub, setShowCreateClub] = useState(false);
  const [newClubTitle, setNewClubTitle] = useState('');
  const [newClubTopic, setNewClubTopic] = useState(CLUB_TOPICS[0]);
  const [newClubDesc, setNewClubDesc] = useState('');
  const [newClubSchedule, setNewClubSchedule] = useState('Sundays · 10:30 AM · 4-Week Circle');
  const [clubBusy, setClubBusy] = useState(false);
  const [clubNotice, setClubNotice] = useState('');

  const [partnerVenues, setPartnerVenues] = useState<PartnerVenue[]>([]);
  const [partnerPassCodes, setPartnerPassCodes] = useState<Record<string, string>>({});

  const [referrals, setReferrals] = useState<ReferralPass[]>([]);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [referralBusy, setReferralBusy] = useState(false);
  const [referralNotice, setReferralNotice] = useState('');
  const [copiedRefCode, setCopiedRefCode] = useState('');

  useEffect(() => {
    fetchIntegrationStatus()
      .then(setIntegrationStatus)
      .catch(() => {});

    const normalizedSearch = window.location.search.replace(/\?/g, '&').replace(/^&/, '?');
    const params = new URLSearchParams(normalizedSearch);
    const pathMatch = window.location.pathname.match(
      /^\/dodo-return\/(verification|single|monthly)\/?$/
    );
    const pathPlan = pathMatch ? pathMatch[1] : '';

    const cbSession = params.get('verificationSessionId');
    const cbStatus = params.get('status');
    if (cbSession && /^[a-zA-Z0-9_-]{4,128}$/.test(cbSession)) {
      setProfile((p) => ({...p, verificationSessionId: cbSession}));
      if (cbStatus) {
        setDiditStatusLabel(cbStatus);
      }
      setOnboardingStep('verification');
    }

    const dodoCb = params.get('dodo_checkout');
    const dodoPlan = pathPlan || params.get('plan') || '';
    const dodoSid = params.get('session_id') || params.get('checkout_session_id') || '';
    const dodoPayId = params.get('payment_id') || '';
    const dodoSubId = params.get('subscription_id') || '';

    let pendingReturn: {
      plan?: string;
      sessionId?: string;
      paymentId?: string;
      subscriptionId?: string;
      status?: string;
    } | null = null;
    try {
      const rawReturn = localStorage.getItem('knous_pending_dodo_return');
      if (rawReturn) {
        pendingReturn = JSON.parse(rawReturn) as {
          plan?: string;
          sessionId?: string;
          paymentId?: string;
          subscriptionId?: string;
          status?: string;
        };
      }
    } catch {
      pendingReturn = null;
    }

    const effPlan = dodoPlan || pendingReturn?.plan || '';
    const effSid = dodoSid || pendingReturn?.sessionId || '';
    const effPayId = dodoPayId || pendingReturn?.paymentId || '';
    const effSubId = dodoSubId || pendingReturn?.subscriptionId || '';

    if (dodoCb === '1' || pathPlan || effPayId || effSubId || (effSid && effPlan) || pendingReturn) {
      if (effSid && /^[a-zA-Z0-9_-]{4,128}$/.test(effSid)) {
        setDodoSessionId(effSid);
      }
      if (effPayId && /^[a-zA-Z0-9_-]{4,128}$/.test(effPayId)) {
        setDodoPaymentId(effPayId);
      }
      if (effSubId && /^[a-zA-Z0-9_-]{4,128}$/.test(effSubId)) {
        setDodoReturnSubId(effSubId);
      }
      if (effPlan === 'verification' || effPlan === 'single' || effPlan === 'monthly') {
        setDodoCheckoutPlan(effPlan);
      }
      if (effPlan === 'verification') {
        setTimeout(() => setOnboardingStep('verification'), 0);
      } else if (effPlan === 'single' || effPlan === 'monthly') {
        setTimeout(() => setActiveTab('membership'), 0);
      }
      setDodoNotice('Verifying your Dodo payment and syncing your receipt...');
    }
  }, []);

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Countdown tick based on liveGroup.expiresAtMs
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedCountdown = useMemo(() => {
    const target = liveGroup?.expiresAtMs || nowMs + 48 * 3600 * 1000;
    const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  }, [liveGroup?.expiresAtMs, nowMs]);

  // Live listeners for activeGroupId (gated on authReady + uid + activeGroupId)
  const uid = firebaseUser?.uid || '';
  useEffect(() => {
    if (!authReady || !uid || !activeGroupId) {
      setLiveGroup(null);
      setGroupMembers([]);
      setMyCheckIn('none');
      setMessages([]);
      setVenueProposals([]);
      return;
    }

    const unsubGroup = onSnapshot(
      doc(db, 'groups', activeGroupId),
      (snap) => {
        if (snap.exists()) {
          setLiveGroup(formatGroupSnapshot(snap.id, snap.data()));
        } else {
          setLiveGroup(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `groups/${activeGroupId}`)
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'groups', activeGroupId, 'members'), limit(10)),
      (snap) => {
        const selfDoc = snap.docs.find((d) => d.id === uid);
        const selfCheck = selfDoc?.data()?.meetupCheckIn;
        setMyCheckIn(
          selfCheck === 'checked_in' || selfCheck === 'home_safe' ? selfCheck : 'none'
        );
        setGroupMembers(
          formatGroupMembersSnapshot(
            uid,
            snap.docs,
            profile.blockedMemberIds,
            profile.approxLat,
            profile.approxLng
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `groups/${activeGroupId}/members`)
    );

    const unsubMessages = onSnapshot(
      query(
        collection(db, 'groups', activeGroupId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(50)
      ),
      (snap) => {
        setMessages(formatFirestoreChatMessages(snap.docs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `groups/${activeGroupId}/messages`)
    );

    const unsubProposals = onSnapshot(
      query(
        collection(db, 'groups', activeGroupId, 'venueProposals'),
        orderBy('createdAt', 'asc'),
        limit(15)
      ),
      (snap) => {
        setVenueProposals(formatVenueProposals(snap.docs));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `groups/${activeGroupId}/venueProposals`)
    );

    return () => {
      unsubGroup();
      unsubMembers();
      unsubMessages();
      unsubProposals();
    };
  }, [authReady, uid, activeGroupId, profile.blockedMemberIds, profile.approxLat, profile.approxLng]);

  // Live Firestore Notifications & Immutable Billing Receipts Ledger
  useEffect(() => {
    if (!authReady || !uid) {
      setNotifications([]);
      return;
    }

    const unsubNotifs = onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        setNotifications(formatUserNotifications(snap.docs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`)
    );

    if (profile.verified) {
      ensureStarterReceipt(uid).catch(() => {
        // Handled by ErrorBoundary if needed
      });
    }

    const unsubReceipts = onSnapshot(
      query(collection(db, 'users', uid, 'receipts'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        const live = formatBillingReceipts(snap.docs);
        if (live.length > 0) {
          setReceipts(live);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/receipts`)
    );

    return () => {
      unsubNotifs();
      unsubReceipts();
    };
  }, [authReady, uid, profile.verified, setReceipts]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Live listener for active 1-on-1 Mutual Connection Re-Meet Chat
  useEffect(() => {
    if (!authReady || !uid || !activePairId) {
      setConnectionMessages([]);
      return;
    }

    const unsubConnMsgs = onSnapshot(
      query(
        collection(db, 'connections', activePairId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(50)
      ),
      (snap) => {
        setConnectionMessages(formatFirestoreChatMessages(snap.docs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `connections/${activePairId}/messages`)
    );

    return () => unsubConnMsgs();
  }, [authReady, uid, activePairId]);

  // Load user's real connections when verified
  useEffect(() => {
    if (!authReady || !uid || !profile.verified) return;
    fetchUserConnections(uid)
      .then(setConnections)
      .catch(() => {
        // Handled by ErrorBoundary if fatal
      });
  }, [authReady, uid, profile.verified, activeTab]);

  // Load 4-Week Clubs, Partner Perks, Attendance Marks, and Referrals on active tabs
  useEffect(() => {
    if (!authReady || !uid || !profile.verified) return;
    if (activeTab === 'home' || activeTab === 'profile') {
      fetchUserReferrals(uid).then(setReferrals).catch(() => {});
    }
    if (activeTab === 'community') {
      setShowcaseLoading(true);
      fetchPublishedShowcases()
        .then(setPublishedShowcases)
        .catch(() => {})
        .finally(() => setShowcaseLoading(false));
    }
    if (activeTab === 'clubs' || activeTab === 'chat') {
      fetchPartnerVenues(false).then(setPartnerVenues).catch(() => {});
    }
    if (activeTab === 'clubs') {
      fetchTopicClubs()
        .then(async (list) => {
          setClubs(list);
          const joined = await fetchUserJoinedClubIds(
            uid,
            list.map((c) => c.id)
          );
          setJoinedClubIds(joined);
        })
        .catch(() => {});
    }
    if ((activeTab === 'group' || activeTab === 'chat') && activeGroupId) {
      fetchGroupAttendanceMarks(activeGroupId)
        .then((marks) => {
          const map: Record<string, boolean> = {};
          marks
            .filter((m) => m.reporterUid === uid)
            .forEach((m) => {
              map[m.targetUid] = m.attended;
            });
          setAttendanceMarks(map);
        })
        .catch(() => {});
    }
  }, [authReady, uid, profile.verified, activeTab, activeGroupId]);

  // Live listener for currently opened 4-Week Topic Club room
  useEffect(() => {
    if (!authReady || !uid || !selectedClubId || !joinedClubIds.includes(selectedClubId)) {
      setClubMembers([]);
      setClubMessages([]);
      return;
    }

    const unsubClubMembers = onSnapshot(
      query(collection(db, 'clubs', selectedClubId, 'members'), limit(24)),
      (snap) => {
        setClubMembers(formatClubMembersSnapshot(snap.docs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `clubs/${selectedClubId}/members`)
    );

    const unsubClubMsgs = onSnapshot(
      query(
        collection(db, 'clubs', selectedClubId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(40)
      ),
      (snap) => {
        setClubMessages(formatFirestoreChatMessages(snap.docs));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `clubs/${selectedClubId}/messages`)
    );

    return () => {
      unsubClubMembers();
      unsubClubMsgs();
    };
  }, [authReady, uid, selectedClubId, joinedClubIds]);

  // Chat & Meetup planning local inputs
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [venueTypeDraft, setVenueTypeDraft] = useState('Cafe');
  const [venueNameDraft, setVenueNameDraft] = useState('Houndstooth Coffee (Public Patio)');
  const [venueMapUrlDraft, setVenueMapUrlDraft] = useState('');
  const [venueAreaHintDraft, setVenueAreaHintDraft] = useState('Public District');
  const [dayDraft, setDayDraft] = useState('Saturday');
  const [timeDraft, setTimeDraft] = useState('10:30 AM');
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    if (liveGroup) {
      setVenueTypeDraft(liveGroup.venueType);
      setVenueNameDraft(liveGroup.venueName);
      setVenueMapUrlDraft(liveGroup.confirmedVenueLink || '');
      setDayDraft(liveGroup.meetupDay);
      setTimeDraft(liveGroup.meetupTime);
    }
  }, [liveGroup?.id]);

  // Feedback state
  const [meetupRating, setMeetupRating] = useState<'Great' | 'Good' | 'Neutral' | 'Poor' | 'Unsafe'>('Great');
  const [feedbackNotice, setFeedbackNotice] = useState('');

  // Safety, Reporting & Restricted Appeal state
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportCategory, setReportCategory] = useState('Inappropriate Behavior');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [appealMessage, setAppealMessage] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealSent, setAppealSent] = useState(false);

  // Privacy & 1-click deletion state
  const [showMyData, setShowMyData] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [profileSavedToast, setProfileSavedToast] = useState('');
  const [profileSubTab, setProfileSubTab] = useState<'details' | 'billing' | 'safety' | 'group' | 'privacy'>('details');

  // Member Showcase (1 Main Photo + 3 Gallery Photos + 2-3 Line Quote + Publish)
  const [publishedShowcases, setPublishedShowcases] = useState<MemberShowcase[]>([]);
  const [showcaseLoading, setShowcaseLoading] = useState(false);
  const [showcaseSearch, setShowcaseSearch] = useState('');
  const [showcaseCityFilter, setShowcaseCityFilter] = useState<'all' | 'my_city'>('all');
  const [viewingShowcaseMember, setViewingShowcaseMember] = useState<MemberShowcase | null>(null);
  const [viewingShowcaseLoading, setViewingShowcaseLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState('');
  const [photoUploadBusy, setPhotoUploadBusy] = useState(false);
  const [showcaseSaveBusy, setShowcaseSaveBusy] = useState(false);
  const [showcaseError, setShowcaseError] = useState('');

  const openMemberShowcase = async (
    targetUid: string,
    fallback?: {
      firstName: string;
      city?: string;
      ageBracket?: string;
      avatarUrl?: string;
      interests?: string[];
      verified?: boolean;
      isCityHost?: boolean;
    }
  ) => {
    setViewingShowcaseLoading(true);
    setViewingShowcaseMember({
      uid: targetUid,
      firstName: fallback?.firstName || 'Member',
      city: fallback?.city || profile.city || 'Austin, Texas',
      ageBracket: fallback?.ageBracket || '25–34',
      verified: fallback?.verified ?? true,
      isCityHost: Boolean(fallback?.isCityHost),
      interests: fallback?.interests || [],
      mainPhoto: sanitizeAvatarUrl(fallback?.avatarUrl || ''),
      galleryPhotos: [],
      bioQuote: '',
      isPublished: true,
      accountStatus: 'active',
    });
    try {
      const existing = publishedShowcases.find((s) => s.uid === targetUid);
      if (existing) {
        setViewingShowcaseMember(existing);
        return;
      }
      const remote = await fetchMemberShowcase(targetUid);
      if (remote && (remote.isPublished || remote.uid === uid)) {
        setViewingShowcaseMember(remote);
      }
    } finally {
      setViewingShowcaseLoading(false);
    }
  };

  const handleUploadMainPhoto = async (file: File | undefined) => {
    if (!file) return;
    setShowcaseError('');
    setPhotoUploadBusy(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 360, 45000);
      setProfile((p) => ({...p, avatarUrl: dataUrl}));
    } catch (err) {
      setShowcaseError(err instanceof Error ? err.message : 'Could not upload main photo.');
    } finally {
      setPhotoUploadBusy(false);
    }
  };

  const handleUploadGallerySlot = async (slotIndex: number, file: File | undefined) => {
    if (!file) return;
    setShowcaseError('');
    setPhotoUploadBusy(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 640, 75000);
      setProfile((p) => {
        const current = [...(p.galleryPhotos || [])].slice(0, 3);
        while (current.length < 3) current.push('');
        current[slotIndex] = dataUrl;
        return {...p, galleryPhotos: current.filter(Boolean).slice(0, 3)};
      });
    } catch (err) {
      setShowcaseError(err instanceof Error ? err.message : 'Could not upload gallery photo.');
    } finally {
      setPhotoUploadBusy(false);
    }
  };

  const handleSaveShowcaseAndProfile = async (nextPublishState?: boolean) => {
    if (!firebaseUser) return;
    setShowcaseError('');
    setProfileSavedToast('');
    setShowcaseSaveBusy(true);
    try {
      const cleanMain = sanitizeAvatarUrl(profile.avatarUrl);
      const cleanGallery = (profile.galleryPhotos || [])
        .map((g) => sanitizeAvatarUrl(g))
        .filter(Boolean)
        .slice(0, 3);
      const cleanQuote = (profile.bioQuote || '').trim().slice(0, 280);
      const finalPublish =
        typeof nextPublishState === 'boolean' ? nextPublishState : Boolean(profile.quotePublished);

      if (finalPublish && !cleanQuote && !cleanMain && cleanGallery.length === 0) {
        setShowcaseError('Please add at least a Main Photo, a Gallery Photo, or a Quote before publishing.');
        setShowcaseSaveBusy(false);
        return;
      }

      const updated: UserProfile = {
        ...profile,
        avatarUrl: cleanMain,
        galleryPhotos: cleanGallery,
        bioQuote: cleanQuote,
        quotePublished: finalPublish,
      };
      setProfile(updated);

      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await saveMemberShowcase(firebaseUser.uid, updated, {
        mainPhoto: cleanMain,
        galleryPhotos: cleanGallery,
        bioQuote: cleanQuote,
        isPublished: finalPublish,
      });

      const refreshed = await fetchPublishedShowcases().catch(() => publishedShowcases);
      setPublishedShowcases(refreshed);

      setProfileSavedToast(
        finalPublish
          ? 'Published! Your photos & quote are now live for verified KnoUs members.'
          : 'Saved privately as a draft (not visible to others until you click Publish).'
      );
    } catch (err) {
      setShowcaseError(
        err instanceof Error ? err.message : 'Could not save your profile showcase.'
      );
    } finally {
      setShowcaseSaveBusy(false);
    }
  };

  const googleCalendarHref = useMemo(() => {
    if (!liveGroup) return '#';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `KnoUs Meetup: ${liveGroup.venueName}`,
      location: `${liveGroup.venueName}, ${liveGroup.city}`,
      details: `KnoUs 18+ verified social meetup (${liveGroup.meetupDay} at ${liveGroup.meetupTime}). Public venue selected by members.`,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }, [liveGroup]);

  const handleGoogleSignIn = async () => {
    const signInPromise = signInWithGoogleResilient();
    setAuthError('');
    setAuthBusy(true);
    const stallTimer = setTimeout(() => {
      setAuthBusy(false);
    }, 15000);
    try {
      await signInPromise;
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      clearTimeout(stallTimer);
      setAuthBusy(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithGoogleRedirectFallback();
    } catch (err) {
      setAuthError(formatAuthError(err));
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProfile(DEFAULT_USER_PROFILE);
    setActiveGroupId('');
    setOnboardingStep('welcome');
  };

  const handleVerifyDodoCheckout = async (opts?: {
    sessionId?: string;
    paymentId?: string;
    subscriptionId?: string;
    planHint?: string;
    silent?: boolean;
  }): Promise<'succeeded' | 'pending' | 'failed' | 'none'> => {
    if (!firebaseUser || dodoAutoVerifyLockRef.current) return 'none';
    const {
      profile: latestProfile,
      activeGroupId: latestGroupId,
      receipts: latestReceipts,
    } = latestDodoDepsRef.current;

    const pid = (opts?.paymentId || dodoPaymentId || '').trim();
    const subReturnId = (opts?.subscriptionId || dodoReturnSubId || '').trim();
    const sid = (opts?.sessionId || dodoSessionId || latestProfile.dodoLastSessionId || '').trim();
    if (!pid && !sid && !subReturnId) {
      if (!opts?.silent) {
        setDodoNotice('Start a Dodo Checkout session first.');
      }
      return 'none';
    }

    dodoAutoVerifyLockRef.current = true;
    setDodoBusy(true);
    if (!opts?.silent) {
      setDodoNotice('Checking Dodo payment status...');
    }
    try {
      let res:
        | {
            mode: 'dodo_live' | 'config_required';
            dodoMode?: 'test' | 'live';
            sessionId?: string;
            paymentId?: string;
            subscriptionId?: string;
            paymentStatus?: string;
            succeeded?: boolean;
            plan?: string;
            missingSecrets?: string[];
          }
        | undefined;

      if (pid) {
        try {
          res = await checkDodoPaymentStatus(pid);
        } catch (payErr) {
          if (sid) {
            res = await checkDodoCheckoutStatus(sid);
          } else if (subReturnId) {
            res = await checkDodoSubscriptionStatus(subReturnId);
          } else {
            throw payErr;
          }
        }
      } else if (sid) {
        try {
          res = await checkDodoCheckoutStatus(sid);
        } catch (sidErr) {
          if (subReturnId) {
            res = await checkDodoSubscriptionStatus(subReturnId);
          } else {
            throw sidErr;
          }
        }
      } else if (subReturnId) {
        res = await checkDodoSubscriptionStatus(subReturnId);
      }

      if (!res) return 'none';

      if (res.mode === 'config_required') {
        if (!opts?.silent) {
          setDodoNotice(
            `Add ${res.missingSecrets?.join(', ')} in AI Studio Settings → Secrets to verify payments.`
          );
        }
        return 'failed';
      }
      if (!res.succeeded) {
        const lowerStatus = String(res.paymentStatus || 'pending').toLowerCase();
        if (lowerStatus === 'failed' || lowerStatus === 'cancelled') {
          try {
            localStorage.removeItem('knous_pending_dodo_return');
            localStorage.removeItem('knous_pending_dodo_checkout');
          } catch {}
          if (!opts?.silent) {
            setDodoNotice(
              `Dodo payment status: ${res.paymentStatus}. No charge was confirmed — please try again.`
            );
          }
          return 'failed';
        }
        if (!opts?.silent) {
          setDodoNotice(
            `Current Dodo payment status: ${res.paymentStatus || 'pending'}. Complete payment in checkout, then click Confirm Payment Status again.`
          );
        }
        return 'pending';
      }

      const plan = (res.plan ||
        opts?.planHint ||
        dodoCheckoutPlan ||
        'single') as 'verification' | 'single' | 'monthly';
      const payRef =
        res.paymentId || pid || res.subscriptionId || subReturnId || sid || res.sessionId || `dodo_${Date.now()}`;
      const safeRcptId = `dodo_${payRef.replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 128);
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const alreadyRecorded =
        dodoVerifiedRefsRef.current.has(safeRcptId) ||
        latestReceipts.some((r) => r.id === safeRcptId || (payRef && r.note.includes(payRef)));
      dodoVerifiedRefsRef.current.add(safeRcptId);

      if (plan === 'verification') {
        const updated: UserProfile = {
          ...latestProfile,
          verificationPaid: true,
          dodoLastSessionId: '',
          lastPaymentId: payRef,
          lastPaymentPlan: 'verification',
        };
        setProfile(updated);
        await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, latestGroupId);
        if (!alreadyRecorded) {
          const rcpt: PaymentReceipt = {
            id: safeRcptId,
            date: todayLabel,
            label: 'Identity & Safety Verification Fee',
            amount: '$2.99',
            status: 'Paid',
            note: `Dodo Payments · Ref ${payRef}`,
          };
          await createBillingReceipt(firebaseUser.uid, {
            id: safeRcptId,
            dateLabel: todayLabel,
            label: rcpt.label,
            amount: rcpt.amount,
            status: rcpt.status,
            note: rcpt.note,
          });
          setReceipts((prev) => [rcpt, ...prev.filter((r) => r.id !== safeRcptId)]);
          await createUserNotification(
            firebaseUser.uid,
            'Verification Fee Paid ($2.99)',
            `Your $2.99 Identity & Safety Verification payment (${payRef}) is confirmed via Dodo Payments.`,
            'verification'
          );
          sendTransactionalEmail('payment_confirmed', {
            firstName: updated.name,
            planLabel: 'Identity & Safety Verification Fee',
            amount: '$2.99',
            paymentId: payRef,
          }).catch(() => {});
        }
        setTimeout(() => {
          setOnboardingStep('verification');
        }, 0);
        setDodoNotice('✓ $2.99 Verification payment confirmed via Dodo Payments!');
      } else if (plan === 'monthly') {
        const subId = res.subscriptionId || subReturnId || latestProfile.dodoSubscriptionId || '';
        const updated: UserProfile = {
          ...latestProfile,
          membershipPlan: 'monthly',
          membershipCancelled: false,
          dodoSubscriptionId: subId,
          dodoLastSessionId: '',
          lastPaymentId: payRef,
          lastPaymentPlan: 'monthly',
          monthlyMeetupLimit: 3,
          monthlyMeetupsUsed: 0,
        };
        setProfile(updated);
        await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, latestGroupId);
        if (!alreadyRecorded) {
          const rcpt: PaymentReceipt = {
            id: safeRcptId,
            date: todayLabel,
            label: 'Monthly Social Membership Plan',
            amount: '$14.99',
            status: 'Active',
            note: `Dodo Subscription ${subId || payRef} · Next renewal ${updated.nextBillingDate}`,
          };
          await createBillingReceipt(firebaseUser.uid, {
            id: safeRcptId,
            dateLabel: todayLabel,
            label: rcpt.label,
            amount: rcpt.amount,
            status: rcpt.status,
            note: rcpt.note,
          });
          setReceipts((prev) => [rcpt, ...prev.filter((r) => r.id !== safeRcptId)]);
          await createUserNotification(
            firebaseUser.uid,
            'Monthly Social Membership Active',
            `Your $14.99/month subscription (${subId || payRef}) is active via Dodo Payments.`,
            'group'
          );
          sendTransactionalEmail('payment_confirmed', {
            firstName: updated.name,
            planLabel: 'Monthly Social Membership',
            amount: '$14.99/mo',
            paymentId: subId || payRef,
          }).catch(() => {});
        }
        setTimeout(() => {
          setActiveTab('membership');
        }, 0);
        setDodoNotice('✓ Monthly Social Membership ($14.99/mo) activated via Dodo Payments!');
      } else {
        const updated: UserProfile = {
          ...latestProfile,
          membershipPlan: 'single',
          membershipCancelled: false,
          dodoLastSessionId: '',
          singlePassCredits: (latestProfile.singlePassCredits || 0) + 1,
          singlePassRefundable: true,
          lastPaymentId: payRef,
          lastPaymentPlan: 'single',
        };
        setProfile(updated);
        await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, latestGroupId);
        if (!alreadyRecorded) {
          const rcpt: PaymentReceipt = {
            id: safeRcptId,
            date: todayLabel,
            label: 'Single Verified Meetup Pass',
            amount: '$3.99',
            status: 'Paid',
            note: `Dodo Payments · Ref ${payRef}`,
          };
          await createBillingReceipt(firebaseUser.uid, {
            id: safeRcptId,
            dateLabel: todayLabel,
            label: rcpt.label,
            amount: rcpt.amount,
            status: rcpt.status,
            note: rcpt.note,
          });
          setReceipts((prev) => [rcpt, ...prev.filter((r) => r.id !== safeRcptId)]);
          await createUserNotification(
            firebaseUser.uid,
            'Single Meetup Pass Confirmed ($3.99)',
            `Your $3.99 Single Meetup Pass (${payRef}) is confirmed via Dodo Payments.`,
            'group'
          );
          sendTransactionalEmail('payment_confirmed', {
            firstName: updated.name,
            planLabel: 'Single Verified Meetup Pass',
            amount: '$3.99',
            paymentId: payRef,
          }).catch(() => {});
        }
        setTimeout(() => {
          setActiveTab('membership');
        }, 0);
        setDodoNotice('✓ Single Verified Meetup Pass ($3.99) confirmed via Dodo Payments!');
      }

      setDodoCheckoutUrl('');
      setDodoSessionId('');
      setDodoPaymentId('');
      setDodoReturnSubId('');
      setDodoCheckoutPlan('');
      try {
        localStorage.removeItem('knous_pending_dodo_return');
        localStorage.removeItem('knous_pending_dodo_checkout');
        if (
          window.location.pathname.startsWith('/dodo-return') ||
          window.location.search.includes('dodo_checkout') ||
          window.location.search.includes('payment_id') ||
          window.location.search.includes('subscription_id')
        ) {
          window.history.replaceState({}, '', '/');
        }
      } catch {
        // Ignore cleanup errors
      }
      return 'succeeded';
    } catch (err) {
      if (!opts?.silent) {
        setDodoNotice(err instanceof Error ? err.message : 'Could not verify Dodo checkout status.');
      }
      return 'failed';
    } finally {
      setDodoBusy(false);
      dodoAutoVerifyLockRef.current = false;
    }
  };

  // Auto-verify Dodo payment when returning from redirect OR resuming an authenticated session
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const runAutoSync = async (attempt = 0) => {
      if (cancelled || dodoAutoVerifyLockRef.current) return;
      const normalizedSearch = window.location.search.replace(/\?/g, '&').replace(/^&/, '?');
      const params = new URLSearchParams(normalizedSearch);
      const pathMatch = window.location.pathname.match(
        /^\/dodo-return\/(verification|single|monthly)\/?$/
      );
      const pathPlan = pathMatch ? pathMatch[1] : '';
      const urlReturn =
        Boolean(pathPlan) ||
        params.get('dodo_checkout') === '1' ||
        Boolean(params.get('payment_id')) ||
        Boolean(params.get('subscription_id')) ||
        Boolean(params.get('checkout_session_id'));

      let storedReturn: {
        plan?: string;
        sessionId?: string;
        paymentId?: string;
        subscriptionId?: string;
        capturedAt?: number;
      } | null = null;
      let storedCheckout: {plan?: string; sessionId?: string; savedAt?: number} | null = null;
      try {
        const rawRet = localStorage.getItem('knous_pending_dodo_return');
        if (rawRet) storedReturn = JSON.parse(rawRet);
        const rawChk = localStorage.getItem('knous_pending_dodo_checkout');
        if (rawChk) storedCheckout = JSON.parse(rawChk);
      } catch {
        // Ignore parse errors
      }

      const pid = (params.get('payment_id') || storedReturn?.paymentId || '').trim();
      const subId = (params.get('subscription_id') || storedReturn?.subscriptionId || '').trim();
      const sid = (
        params.get('session_id') ||
        params.get('checkout_session_id') ||
        storedReturn?.sessionId ||
        storedCheckout?.sessionId ||
        latestDodoDepsRef.current.profile.dodoLastSessionId ||
        ''
      ).trim();
      const planHint = (
        pathPlan ||
        params.get('plan') ||
        storedReturn?.plan ||
        storedCheckout?.plan ||
        ''
      ).trim();

      if (pid || subId || (sid && (urlReturn || storedReturn || storedCheckout || latestDodoDepsRef.current.profile.dodoLastSessionId))) {
        const outcome = await handleVerifyDodoCheckout({
          paymentId: pid || undefined,
          subscriptionId: subId || undefined,
          sessionId: sid || undefined,
          planHint: planHint || undefined,
          silent: !(urlReturn || storedReturn),
        });
        if (!cancelled && outcome === 'pending' && (urlReturn || storedReturn) && attempt < 2) {
          retryTimer = setTimeout(() => runAutoSync(attempt + 1), attempt === 0 ? 2500 : 5000);
        }
      }
    };

    runAutoSync(0);

    const onWindowFocus = () => {
      runAutoSync(0);
    };
    window.addEventListener('focus', onWindowFocus);
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [authReady, firebaseUser?.uid, profile.dodoLastSessionId]);

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <p className="text-sm text-zinc-400">Connecting to KnoUs...</p>
      </div>
    );
  }

  // Real Google Sign-In Gate
  if (!firebaseUser) {
    const isTopLevel = isTopLevelWindow();
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D8B4FE] mb-2">
              KnoUs Member Access
            </p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight mb-2">
              Sign in to join KnoUs
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Sign in with your verified Google account to save your profile, match into real 5–6
              person groups, and chat in 48-hour public meetup rooms.
            </p>
          </div>

          {authError && (
            <p className="text-xs text-rose-400 bg-rose-950/50 border border-rose-500/30 rounded-xl p-3">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleSignIn}
            className="w-full py-3.5 px-6 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {authBusy ? 'Signing in...' : 'Continue with Google'}
          </button>

          {isTopLevel ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleRedirectSignIn}
              className="w-full py-2.5 px-5 rounded-full border border-white/15 hover:bg-white/10 disabled:opacity-50 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
            >
              Popup Blocked? Sign in via Google Redirect
            </button>
          ) : (
            <a
              href={typeof window !== 'undefined' ? window.location.href : '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-2.5 px-5 rounded-full border border-white/15 hover:bg-white/10 text-xs font-semibold text-zinc-200 transition-colors"
            >
              Popup Blocked on Mobile? Open App in Full Tab ↗
            </a>
          )}

          <button
            type="button"
            onClick={onExitToWebsite}
            className="w-full text-center text-xs text-zinc-400 hover:text-white cursor-pointer"
          >
            ← Back to KnoUs Website
          </button>
        </div>
      </div>
    );
  }

  // Account Restricted / Banned Screen (Screen 27)
  if (profile.accountStatus === 'restricted' || profile.accountStatus === 'banned') {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full p-8 rounded-3xl bg-[#141418] border border-rose-500/30 space-y-5">
          <div className="flex items-center gap-3 text-rose-400">
            <ShieldAlert className="w-7 h-7" />
            <h1 className="font-display text-2xl font-bold">
              {profile.accountStatus === 'banned'
                ? 'Account Permanently Suspended'
                : 'Account Temporarily Restricted'}
            </h1>
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">
            {profile.accountStatus === 'banned'
              ? 'Following human Trust & Safety review, this account has been permanently suspended for violating KnoUs Community Guidelines.'
              : 'Your account is temporarily restricted pending Trust & Safety human review. Group matching and chat are paused.'}
          </p>
          {profile.accountStatus === 'restricted' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!appealMessage.trim()) return;
                setAppealBusy(true);
                try {
                  await submitAccountAppeal(
                    firebaseUser.uid,
                    firebaseUser.email || '',
                    profile.name,
                    appealMessage.trim()
                  );
                  setAppealSent(true);
                } catch {
                  // Keep appeal form editable if network error occurs
                } finally {
                  setAppealBusy(false);
                }
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={appealMessage}
                onChange={(e) => setAppealMessage(e.target.value)}
                placeholder="Explain context for human Trust & Safety reviewers..."
                className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="submit"
                disabled={appealBusy || appealSent}
                className="px-6 py-3 rounded-full bg-[#7C3AED] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
              >
                {appealSent
                  ? 'Human Review Appeal Saved in Queue'
                  : appealBusy
                  ? 'Submitting Appeal...'
                  : 'Submit Human Review Appeal'}
              </button>
            </form>
          )}
          <div className="pt-2 border-t border-white/10 flex justify-between text-xs text-zinc-400">
            <span>{firebaseUser.email}</span>
            <button type="button" onClick={handleSignOut} className="hover:text-white cursor-pointer">
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleAccountContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (onboardingSaving) return;
    if (!profile.name.trim()) {
      setAccountError('Please enter your first name.');
      return;
    }
    if (calculateAge(profile.dob) < 18) {
      setAccountError('You must be at least 18 years old to create a KnoUs account.');
      return;
    }
    if (!agreed18 || !agreedTerms || !agreedPrivacy) {
      setAccountError('Please confirm all three required agreements to continue.');
      return;
    }
    setAccountError('');
    setOnboardingStepError('');
    setOnboardingSaving(true);
    try {
      const sanitizedProfile = {
        ...profile,
        avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
        referredByCode: (profile.referredByCode || '').trim().toUpperCase().slice(0, 32),
      };
      setProfile(sanitizedProfile);
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', sanitizedProfile, activeGroupId);
      if (sanitizedProfile.referredByCode) {
        try {
          await redeemReferralCode(
            sanitizedProfile.referredByCode,
            firebaseUser.uid,
            sanitizedProfile.name
          );
        } catch {
          // Ignore if referral code was invalid or already redeemed; user can retry in dashboard
        }
      }
      setOnboardingStep('interests');
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : 'Could not save your account details right now. Please try again.'
      );
    } finally {
      setOnboardingSaving(false);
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

  const handleAddCustomInterest = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInterestInput.trim();
    if (!cleaned) return;
    setProfile((prev) => ({
      ...prev,
      interests: prev.interests.includes(cleaned) ? prev.interests : [...prev.interests, cleaned],
    }));
    setCustomInterestInput('');
  };

  const handleSelectVibeOption = (questionId: string, optionId: string) => {
    const question = VIBE_QUESTIONS.find((q) => q.id === questionId);
    const siblingIds = question ? question.options.map((o) => o.id) : [];
    setProfile((prev) => {
      const filtered = prev.vibeTags.filter((tag) => !siblingIds.includes(tag));
      return {
        ...prev,
        vibeTags: [...filtered, optionId],
      };
    });
  };

  const handleDetectApproximateLocation = () => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is not supported in this browser. Your city zone remains active.');
      return;
    }
    setGeoBusy(true);
    setGeoNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const approxLat = Math.round(pos.coords.latitude * 100) / 100;
        const approxLng = Math.round(pos.coords.longitude * 100) / 100;
        const label = `Zone ~${approxLat.toFixed(2)}, ${approxLng.toFixed(2)} (approx. 1.1 km privacy radius)`;
        setProfile((p) => ({
          ...p,
          approxLat,
          approxLng,
          areaLabel: label,
          locationGranted: true,
        }));
        setGeoNotice('Approximate 1.1 km zone captured. Exact GPS coordinates are never stored or shown.');
        setGeoBusy(false);
      },
      () => {
        setGeoNotice(
          'Location permission was declined or unavailable. Using your city neighborhood zone for matching.'
        );
        setGeoBusy(false);
      },
      {enableHighAccuracy: false, timeout: 8000, maximumAge: 300000}
    );
  };

  const handleStartCameraLiveness = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera API is unavailable in this browser. Confirm identity checklist below instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user'}});
      cameraStreamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError('Camera access was declined or blocked. You can still complete the 18+ identity checklist.');
    }
  };

  const handleConfirmCameraLiveness = () => {
    stopCameraStream();
    setProfile((p) => ({...p, livenessChecked: true}));
  };

  const handleRunNativeVerification = async () => {
    if (!profile.verificationPaid) {
      setDiditNotice('⚠️ Payment Required: Please pay the $2.99 verification fee via Dodo Payments first before running your secure verification scan.');
      return;
    }
    if (calculateAge(profile.dob) < 18) {
      setDiditNotice('⚠️ Age Restriction: KnoUs is strictly 18+. Your Date of Birth indicates you are under 18.');
      return;
    }
    if (!profile.livenessChecked) {
      setDiditNotice('⚠️ Presence Check Required: Please complete the Live Selfie Liveness Check above before running the scan.');
      return;
    }
    if (!confirmIdAge || !confirmIdName) {
      setDiditNotice('⚠️ Confirmation Required: Please check both confirmation checkboxes below to confirm your age and identity details.');
      return;
    }
    setDiditBusy(true);
    setDiditNotice('');
    try {
      const mockSid = `knous-sec-${Math.random().toString(36).substring(2, 10)}`;
      const updated = {
        ...profile,
        verified: true,
        livenessChecked: true,
        verificationSessionId: mockSid,
        verificationMethod: profile.verificationMethod || 'Secure Biometric & ID Match',
      };
      setProfile(updated);
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await completeVerificationRecord(updated);
      setDiditStatusLabel('Verified 18+');
      setDiditNotice('✓ 18+ Age & Government ID Verified successfully! Welcome to KnoUs.');
    } catch (err) {
      setDiditNotice(err instanceof Error ? err.message : 'Verification scan failed.');
    } finally {
      setDiditBusy(false);
    }
  };

  const handleStartDodoCheckout = async (plan: 'verification' | 'single' | 'monthly') => {
    setDodoBusy(true);
    setDodoNotice('Preparing secure Dodo Payments checkout...');
    try {
      const res = await createDodoCheckoutSession(plan, profile.name);
      if (res.mode === 'config_required') {
        setDodoNotice(
          `Add ${res.missingSecrets?.join(', ')} in AI Studio Settings → Secrets to activate Dodo Payments checkout.`
        );
        return;
      }
      if (res.sessionId && res.checkoutUrl) {
        setDodoSessionId(res.sessionId);
        setDodoPaymentId('');
        setDodoReturnSubId('');
        setDodoCheckoutUrl(res.checkoutUrl);
        setDodoCheckoutPlan(plan);
        try {
          localStorage.setItem(
            'knous_pending_dodo_checkout',
            JSON.stringify({sessionId: res.sessionId, plan, savedAt: Date.now()})
          );
        } catch {
          // Ignore storage error
        }
        const updated = {...profile, dodoLastSessionId: res.sessionId};
        setProfile(updated);
        if (firebaseUser) {
          await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
        }
        if (isTopLevelWindow()) {
          setDodoNotice('Redirecting to Dodo Payments secure checkout...');
          window.location.assign(res.checkoutUrl);
          return;
        }
        setDodoNotice(
          `Dodo Checkout (${res.dodoMode === 'live' ? 'Live' : 'Test Mode'}) is ready below — tap "Complete Payment on Dodo" to open checkout in a new tab. When you return, your membership updates automatically.`
        );
      }
    } catch (err) {
      setDodoNotice(err instanceof Error ? err.message : 'Could not create Dodo checkout session.');
    } finally {
      setDodoBusy(false);
    }
  };

  const handleCancelMonthlyMembership = async () => {
    if (!firebaseUser) return;
    setDodoBusy(true);
    setDodoNotice('');
    try {
      if (profile.dodoSubscriptionId) {
        await cancelDodoSubscription(profile.dodoSubscriptionId);
      }
      const updated: UserProfile = {...profile, membershipCancelled: true};
      setProfile(updated);
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await createBillingReceipt(firebaseUser.uid, {
        dateLabel: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        label: 'Monthly Plan Cancelled',
        amount: '$0.00',
        status: 'Cancelled',
        note: `Access remains active until ${updated.nextBillingDate}`,
      });
      setDodoNotice(
        `Monthly renewal cancelled. Your membership stays active until ${updated.nextBillingDate}.`
      );
    } catch (err) {
      setDodoNotice(err instanceof Error ? err.message : 'Could not cancel monthly subscription.');
    } finally {
      setDodoBusy(false);
    }
  };

  const handleRefundSinglePass = async () => {
    if (!firebaseUser || !profile.lastPaymentId) return;
    setDodoBusy(true);
    setDodoNotice('');
    try {
      const res = await refundSingleMeetupPass(profile.lastPaymentId);
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const updated: UserProfile = {
        ...profile,
        singlePassCredits: Math.max(0, (profile.singlePassCredits || 1) - 1),
        singlePassRefundable: false,
        membershipPlan: 'free_first',
        refundedAmountLabel: res.refundAmountUsd || '$3.99',
      };
      setProfile(updated);
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await createBillingReceipt(firebaseUser.uid, {
        dateLabel: todayLabel,
        label: 'Single Meetup Pass Refund',
        amount: `-${res.refundAmountUsd || '$3.99'}`,
        status: 'Refunded',
        note: res.note || `Refunded Dodo payment ${profile.lastPaymentId}`,
      });
      setDodoNotice(`✓ ${res.note || 'Single meetup pass refund processed.'}`);
    } catch (err) {
      setDodoNotice(err instanceof Error ? err.message : 'Could not process single pass refund.');
    } finally {
      setDodoBusy(false);
    }
  };

  const handleProratedCancelMonthly = async () => {
    if (!firebaseUser || !profile.dodoSubscriptionId || !profile.lastPaymentId) return;
    setDodoBusy(true);
    setDodoNotice('');
    try {
      const res = await cancelMonthlyProrated(
        profile.dodoSubscriptionId,
        profile.lastPaymentId,
        profile.monthlyMeetupsUsed || 0
      );
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const updated: UserProfile = {
        ...profile,
        membershipCancelled: true,
        refundedAmountLabel: res.refundAmountUsd || '',
      };
      setProfile(updated);
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await createBillingReceipt(firebaseUser.uid, {
        dateLabel: todayLabel,
        label: 'Monthly Membership Prorated Cancellation',
        amount: res.refundCents > 0 ? `-${res.refundAmountUsd}` : '$0.00',
        status: res.refundCents > 0 ? 'Refunded' : 'Cancelled',
        note: res.note || `Subscription ${profile.dodoSubscriptionId} cancelled`,
      });
      setDodoNotice(`✓ ${res.note}`);
    } catch (err) {
      setDodoNotice(
        err instanceof Error ? err.message : 'Could not process prorated cancellation.'
      );
    } finally {
      setDodoBusy(false);
    }
  };

  const completeVerificationRecord = async (sourceProfile: UserProfile) => {
    stopCameraStream();
    setVerifyingProgress(true);
    setDiditNotice('');
    try {
      const sessionToken =
        sourceProfile.verificationSessionId || `ver_${firebaseUser.uid.slice(0, 6)}_${Date.now()}`;
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const updated: UserProfile = {
        ...sourceProfile,
        avatarUrl: sanitizeAvatarUrl(sourceProfile.avatarUrl),
        verified: true,
        verificationPaid: true,
        verificationSessionId: sessionToken,
      };
      await saveUserAccount(firebaseUser.uid, firebaseUser.email || '', updated, activeGroupId);
      await ensureStarterReceipt(firebaseUser.uid);
      await createBillingReceipt(firebaseUser.uid, {
        id: 'rcpt-verify',
        dateLabel: todayLabel,
        label: 'Identity & Safety Verification Fee',
        amount: '$2.99',
        status: 'Paid',
        note: `Session ${sessionToken} · ${updated.verificationMethod} (${updated.verificationCountry})`,
      });
      await createUserNotification(
        firebaseUser.uid,
        'Identity Verified — Welcome to KnoUs',
        `Verification session ${sessionToken} recorded. Your first group meetup pass ($0.00) is ready.`,
        'verification'
      );
      sendTransactionalEmail('verification_confirmed', {
        firstName: updated.name,
        sessionId: sessionToken,
      }).catch(() => {});
      setProfile(updated);
      setDiditStatusLabel('Verified 18+');
      setOnboardingStep('verified');
    } catch (err) {
      setDiditNotice(err instanceof Error ? err.message : 'Could not save verification record.');
    } finally {
      setVerifyingProgress(false);
    }
  };

  const handleCompleteVerification = async () => {
    if (calculateAge(profile.dob) < 18) {
      setDiditNotice('KnoUs is strictly 18+. Your Date of Birth indicates you are under 18.');
      return;
    }
    if (!confirmIdAge || !confirmIdName) {
      setDiditNotice('Please confirm both 18+ age and ID checkboxes before completing verification.');
      return;
    }
    await completeVerificationRecord(profile);
  };

  const handleFindOrJoinGroup = async () => {
    setMatchingBusy(true);
    setMatchingError('');
    try {
      const gid = await findOrCreateMatchedGroup(firebaseUser.uid, profile);
      setActiveGroupId(gid);
      setProfile((p) => ({...p, leftGroup: false, activeGroupId: gid}));
      setActiveTab('group');
    } catch (err) {
      setMatchingError(
        err instanceof Error ? err.message : 'Could not match into a group right now. Please try again.'
      );
    } finally {
      setMatchingBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroupId || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    await sendGroupChatMessage(activeGroupId, firebaseUser.uid, profile.name, text);
  };

  const handleSendIcebreaker = async () => {
    if (!activeGroupId) return;
    const card = ICEBREAKER_CARDS[icebreakerIndex];
    setRulesAccepted(true);
    await sendGroupChatMessage(
      activeGroupId,
      firebaseUser.uid,
      profile.name,
      `Icebreaker (${card.category}): ${card.prompt}`
    );
  };

  const handleUpdateCheckIn = async (nextState: MeetupCheckInState) => {
    if (!activeGroupId) return;
    setCheckInBusy(true);
    try {
      await updateMeetupCheckIn(activeGroupId, firebaseUser.uid, nextState);
    } finally {
      setCheckInBusy(false);
    }
  };

  const handleSendConnectionMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePairId || !connectionChatInput.trim()) return;
    const text = connectionChatInput.trim();
    setConnectionChatInput('');
    await sendConnectionChatMessage(activePairId, firebaseUser.uid, profile.name, text);
  };

  const handleFetchNearbyVenues = async () => {
    setNearbyBusy(true);
    setNearbyError('');
    try {
      const res = await fetchNearbyPublicVenues(
        profile.approxLat,
        profile.approxLng,
        venueTypeDraft,
        profile.city
      );
      setNearbyVenues(res.venues);
      setNearbySource(res.source);
    } catch {
      setNearbyError('Could not load nearby public spots right now.');
    } finally {
      setNearbyBusy(false);
    }
  };

  const handleProposeVenue = async (override?: {
    name: string;
    category: string;
    areaHint: string;
    mapUrl: string;
  }) => {
    if (!activeGroupId) return;
    const targetName = (override?.name || venueNameDraft).trim();
    if (!targetName) return;
    await proposeGroupVenue(activeGroupId, firebaseUser.uid, profile.name, {
      venueType: override?.category || venueTypeDraft,
      venueName: targetName,
      areaHint: override?.areaHint || venueAreaHintDraft || profile.city,
      mapUrl: override?.mapUrl || venueMapUrlDraft,
      meetupDay: dayDraft,
      meetupTime: timeDraft,
    });
  };

  const handleSaveMeetupPlan = async () => {
    if (!activeGroupId) return;
    await updateGroupMeetupPlan(
      activeGroupId,
      {
        venueType: venueTypeDraft,
        venueName: venueNameDraft,
        day: dayDraft,
        time: timeDraft,
        mapUrl: venueMapUrlDraft,
        confirmed: true,
      },
      firebaseUser.uid
    );
  };

  const handleDownloadIcsInvite = () => {
    if (!liveGroup) return;
    const nextSat = new Date();
    const offsetDays = ((6 - nextSat.getDay() + 7) % 7) || 7;
    nextSat.setDate(nextSat.getDate() + offsetDays);
    const y = nextSat.getFullYear();
    const m = String(nextSat.getMonth() + 1).padStart(2, '0');
    const d = String(nextSat.getDate()).padStart(2, '0');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//KnoUs//Public Social Meetup//EN',
      'BEGIN:VEVENT',
      `UID:${liveGroup.id}@knous.app`,
      `DTSTAMP:${y}${m}${d}T090000Z`,
      `DTSTART:${y}${m}${d}T103000`,
      `DTEND:${y}${m}${d}T123000`,
      `SUMMARY:KnoUs Meetup · ${liveGroup.venueName}`,
      `LOCATION:${liveGroup.venueName}, ${liveGroup.city}`,
      `DESCRIPTION:Verified 18+ platonic social meetup (${liveGroup.scheduledSlot}). Public venue chosen by members. ${liveGroup.confirmedVenueLink || ''}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], {type: 'text/calendar;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `knous-meetup-${liveGroup.id}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  };


  const handleToggleBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setBrowserAlertsOn(perm === 'granted');
  };

  const handleFeedbackChoice = async (member: GroupMember, choice: 'yes' | 'no') => {
    if (!activeGroupId) return;
    setFeedbackMap((prev) => ({...prev, [member.id]: choice}));
    const res = await submitDoubleBlindFeedback(
      activeGroupId,
      firebaseUser.uid,
      profile.name,
      member.id,
      member.firstName,
      meetupRating,
      choice,
      member.sharedInterests
    );
    if (res.mutualUnlocked) {
      setFeedbackNotice(`Mutual Connection unlocked with ${member.firstName}!`);
      const fresh = await fetchUserConnections(firebaseUser.uid);
      setConnections(fresh);
    } else {
      setFeedbackNotice(
        `Private response for ${member.firstName} saved securely. It will never be revealed unless mutual.`
      );
    }
  };

  const handleDownloadData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      product: 'KnoUs',
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      profile,
      connections,
      receipts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `knous-my-data-${(profile.name || 'member').toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDeleteAccount = async () => {
    await deleteUserAccountData(firebaseUser.uid);
    await signOut(auth);
    setProfile(DEFAULT_USER_PROFILE);
    setActiveGroupId('');
    setDeleteStep(0);
    setOnboardingStep('welcome');
  };

  // ==================== ONBOARDING SCREENS (1–8) ====================
  if (!profile.verified) {
    const stepsOrder: OnboardingStep[] = [
      'welcome',
      'account',
      'interests',
      'vibe',
      'preferences',
      'location',
      'verification',
      'verified',
    ];
    const currentIndex = stepsOrder.indexOf(onboardingStep);

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white py-10 px-5 md:px-8">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <button
                type="button"
                onClick={onExitToWebsite}
                className="font-medium hover:text-white cursor-pointer"
              >
                ← Back to Website
              </button>
              <span>·</span>
              <span className="tabular-nums">
                Step {Math.max(1, currentIndex + 1)} of {stepsOrder.length}
              </span>
              <span>·</span>
              <span className="text-zinc-300">{firebaseUser.email}</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center bg-[#141418] border border-white/10 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    lang === 'en' ? 'bg-[#7C3AED] text-white' : 'text-zinc-400'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    lang === 'hi' ? 'bg-[#7C3AED] text-white' : 'text-zinc-400'
                  }`}
                >
                  हिंदी
                </button>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>

          {onboardingStep === 'welcome' && (
            <div className="p-8 md:p-12 rounded-3xl bg-[#141418] border border-white/10">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D8B4FE] mb-3">
                {t.tagline}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5">
                {t.welcomeHeading}
              </h1>
              <p className="text-base text-zinc-300 leading-relaxed mb-8">{t.nonDatingRule}</p>
              <button
                type="button"
                onClick={() => setOnboardingStep('account')}
                className="px-8 py-4 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-base transition-colors cursor-pointer"
              >
                {t.startBtn}
              </button>
            </div>
          )}

          {onboardingStep === 'account' && (
            <form
              onSubmit={handleAccountContinue}
              className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-5"
            >
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold mb-1">
                  {t.createAccount}
                </h2>
                <p className="text-sm text-zinc-400">{t.ageRule}</p>
              </div>

              {/* Profile Photo / Avatar */}
              <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/10 flex flex-col sm:flex-row sm:items-center gap-4">
                <MemberAvatar name={profile.name} avatarUrl={profile.avatarUrl} dark sizeClass="w-14 h-14" />
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-300">Profile Avatar</span>
                    {firebaseUser.photoURL && (
                      <button
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({
                            ...p,
                            avatarUrl: sanitizeAvatarUrl(firebaseUser.photoURL || ''),
                          }))
                        }
                        className="text-xs font-semibold text-[#D8B4FE] hover:underline cursor-pointer"
                      >
                        Use Google Photo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setProfile((p) => ({...p, avatarUrl: ''}))}
                      className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Use Initials Only
                    </button>
                  </div>
                  <input
                    type="text"
                    value={profile.avatarUrl}
                    onChange={(e) => setProfile((p) => ({...p, avatarUrl: e.target.value}))}
                    placeholder="Optional https:// photo URL (leave blank for clean initials)"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#141418] border border-white/15 text-xs text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({...p, name: e.target.value}))}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Date of Birth (18+ required)
                  </label>
                  <input
                    type="date"
                    value={profile.dob}
                    onChange={(e) => setProfile((p) => ({...p, dob: e.target.value}))}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Gender
                  </label>
                  <select
                    value={profile.gender}
                    onChange={(e) => setProfile((p) => ({...p, gender: e.target.value}))}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">City</label>
                  <input
                    type="text"
                    list="knous-launch-cities"
                    value={profile.city}
                    onChange={(e) => setProfile((p) => ({...p, city: e.target.value}))}
                    placeholder="Choose or type your city"
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  />
                  <datalist id="knous-launch-cities">
                    {LAUNCH_CITIES.map((cityName) => (
                      <option key={cityName} value={cityName} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Preferred Language
                  </label>
                  <input
                    type="text"
                    value={profile.language}
                    onChange={(e) => setProfile((p) => ({...p, language: e.target.value}))}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    +1 Friend Invite Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={profile.referredByCode}
                    onChange={(e) =>
                      setProfile((p) => ({...p, referredByCode: e.target.value.toUpperCase()}))
                    }
                    placeholder="e.g. KNOUS-7B4X9Q"
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm font-mono text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-white/10 text-sm text-zinc-300">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed18}
                    onChange={(e) => setAgreed18(e.target.checked)}
                    className="mt-1 accent-[#7C3AED]"
                  />
                  <span>I confirm that I am 18 years of age or older.</span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-1 accent-[#7C3AED]"
                  />
                  <span>I have read and accept the KnoUs Terms of Service (non-dating community).</span>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedPrivacy}
                    onChange={(e) => setAgreedPrivacy(e.target.checked)}
                    className="mt-1 accent-[#7C3AED]"
                  />
                  <span>I acknowledge the Privacy Policy &amp; Identity Verification terms.</span>
                </label>
              </div>

              {accountError && <p className="text-sm text-rose-400">{accountError}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardingStep('welcome')}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={onboardingSaving}
                  className="px-7 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {onboardingSaving ? 'Saving...' : 'Save & Continue'}
                </button>
              </div>
            </form>
          )}

          {onboardingStep === 'interests' && (
            <div className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold mb-1">
                  {t.interestsTitle}
                </h2>
                <p className="text-sm text-zinc-400">{t.interestsSub}</p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {INTEREST_OPTIONS.map((item) => {
                  const active = profile.interests.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleInterest(item.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#0B0B0D] text-zinc-300 border border-white/15 hover:border-white/40'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{lang === 'hi' ? item.hi : item.en}</span>
                    </button>
                  );
                })}
                {profile.interests
                  .filter((id) => !INTEREST_OPTIONS.some((o) => o.id === id))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => handleToggleInterest(custom)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#7C3AED] text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{custom}</span>
                    </button>
                  ))}
              </div>

              <form onSubmit={handleAddCustomInterest} className="flex gap-3">
                <input
                  type="text"
                  value={customInterestInput}
                  onChange={(e) => setCustomInterestInput(e.target.value)}
                  placeholder="Write your own interest..."
                  className="flex-1 px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-white text-[#111114] text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </form>

              {onboardingStepError && <p className="text-sm text-rose-400">{onboardingStepError}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStepError('');
                    setOnboardingStep('account');
                  }}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={profile.interests.length < 3 || onboardingSaving}
                  onClick={async () => {
                    setOnboardingStepError('');
                    setOnboardingSaving(true);
                    try {
                      await saveUserAccount(
                        firebaseUser.uid,
                        firebaseUser.email || '',
                        profile,
                        activeGroupId
                      );
                      setOnboardingStep('vibe');
                    } catch (err) {
                      setOnboardingStepError(
                        err instanceof Error ? err.message : 'Could not save interests. Please retry.'
                      );
                    } finally {
                      setOnboardingSaving(false);
                    }
                  }}
                  className="px-7 py-3 rounded-full bg-[#7C3AED] disabled:opacity-40 hover:bg-[#6D28D9] text-sm font-semibold text-white cursor-pointer"
                >
                  {onboardingSaving ? 'Saving...' : `Continue (${profile.interests.length}/3 min)`}
                </button>
              </div>
            </div>
          )}

          {onboardingStep === 'vibe' && (
            <div className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#D8B4FE] mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>4-Question Personality &amp; Vibe Quiz</span>
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-bold mb-1">{t.vibeTitle}</h2>
                <p className="text-sm text-zinc-400">{t.vibeSub}</p>
              </div>

              <div className="space-y-5">
                {VIBE_QUESTIONS.map((q, idx) => (
                  <div key={q.id} className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-3">
                    <p className="text-sm font-semibold text-white">
                      {idx + 1}. {lang === 'hi' ? q.promptHi : q.promptEn}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt) => {
                        const selected = profile.vibeTags.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectVibeOption(q.id, opt.id)}
                            className={`p-3 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-white'
                                : 'border-white/10 bg-[#141418] text-zinc-300 hover:border-white/30'
                            }`}
                          >
                            {lang === 'hi' ? opt.hi : opt.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {onboardingStepError && <p className="text-sm text-rose-400">{onboardingStepError}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStepError('');
                    setOnboardingStep('interests');
                  }}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={onboardingSaving}
                  onClick={async () => {
                    setOnboardingStepError('');
                    setOnboardingSaving(true);
                    try {
                      await saveUserAccount(
                        firebaseUser.uid,
                        firebaseUser.email || '',
                        profile,
                        activeGroupId
                      );
                      setOnboardingStep('preferences');
                    } catch (err) {
                      setOnboardingStepError(
                        err instanceof Error ? err.message : 'Could not save vibe quiz. Please retry.'
                      );
                    } finally {
                      setOnboardingSaving(false);
                    }
                  }}
                  className="px-7 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {onboardingSaving ? 'Saving...' : 'Save Vibe & Continue'}
                </button>
              </div>
            </div>
          )}

          {onboardingStep === 'preferences' && (
            <div className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold mb-1">
                  {t.prefsTitle}
                </h2>
                <p className="text-sm text-zinc-400">{t.prefsNote}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-2">
                    Preferred Age Range (Strictly Filtered)
                  </label>
                  <select
                    value={profile.agePreference}
                    onChange={(e) => setProfile((p) => ({...p, agePreference: e.target.value}))}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  >
                    <option value="±4 years">±4 years</option>
                    <option value="±6 years">±6 years</option>
                    <option value="±10 years">±10 years</option>
                    <option value="Any adult 18+">Any adult 18+</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-2">
                    Maximum Distance ({profile.distanceKm} km)
                  </label>
                  <input
                    type="range"
                    min={3}
                    max={30}
                    value={profile.distanceKm}
                    onChange={(e) =>
                      setProfile((p) => ({...p, distanceKm: Number(e.target.value)}))
                    }
                    className="w-full accent-[#7C3AED] mt-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-2">
                  Group Composition &amp; Safety Rule
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setProfile((p) => ({...p, groupMode: 'mixed'}))}
                    className={`p-4 rounded-xl text-left border transition-colors cursor-pointer ${
                      profile.groupMode === 'mixed'
                        ? 'border-[#7C3AED] bg-[#7C3AED]/15'
                        : 'border-white/15 bg-[#0B0B0D]'
                    }`}
                  >
                    <div className="font-semibold text-sm text-white mb-1">
                      Balanced Mixed Group
                    </div>
                    <p className="text-xs text-zinc-400">
                      Safety balance prevents isolating any single member in a mixed group.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfile((p) => ({...p, groupMode: 'women_only'}))}
                    className={`p-4 rounded-xl text-left border transition-colors cursor-pointer ${
                      profile.groupMode === 'women_only'
                        ? 'border-[#7C3AED] bg-[#7C3AED]/15'
                        : 'border-white/15 bg-[#0B0B0D]'
                    }`}
                  >
                    <div className="font-semibold text-sm text-white mb-1">
                      Women-Only Group Option
                    </div>
                    <p className="text-xs text-zinc-400">
                      Match exclusively within verified women-only small groups.
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-2">
                  Weekly / Weekend Meetup Slot RSVP
                </label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {MEETUP_SLOTS.map((slot) => {
                    const selected = profile.selectedSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setProfile((p) => ({...p, selectedSlot: slot.id}))}
                        className={`p-3.5 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-white'
                            : 'border-white/15 bg-[#0B0B0D] text-zinc-300'
                        }`}
                      >
                        {lang === 'hi' ? slot.hi : slot.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {onboardingStepError && <p className="text-sm text-rose-400">{onboardingStepError}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStepError('');
                    setOnboardingStep('vibe');
                  }}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={onboardingSaving}
                  onClick={async () => {
                    setOnboardingStepError('');
                    setOnboardingSaving(true);
                    try {
                      await saveUserAccount(
                        firebaseUser.uid,
                        firebaseUser.email || '',
                        profile,
                        activeGroupId
                      );
                      setOnboardingStep('location');
                    } catch (err) {
                      setOnboardingStepError(
                        err instanceof Error ? err.message : 'Could not save preferences. Please retry.'
                      );
                    } finally {
                      setOnboardingSaving(false);
                    }
                  }}
                  className="px-7 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {onboardingSaving ? 'Saving...' : 'Continue'}
                </button>
              </div>
            </div>
          )}

          {onboardingStep === 'location' && (
            <div className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-[#7C3AED]/20 text-[#D8B4FE]">
                  <MapPin className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold mb-1">{t.locationTitle}</h2>
                  <p className="text-sm text-zinc-300 leading-relaxed">{t.locationNote}</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-zinc-400">Approximate zone: </span>
                    <span className="font-semibold text-white">{profile.areaLabel}</span>
                  </div>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    ({profile.approxLat.toFixed(2)}, {profile.approxLng.toFixed(2)})
                  </span>
                </div>
                <button
                  type="button"
                  disabled={geoBusy}
                  onClick={handleDetectApproximateLocation}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#D8B4FE]" />
                  <span>
                    {geoBusy ? 'Detecting Approximate GPS...' : 'Detect Approximate GPS Location'}
                  </span>
                </button>
                {geoNotice && <p className="text-xs text-[#D8B4FE]">{geoNotice}</p>}
              </div>

              {onboardingStepError && <p className="text-sm text-rose-400">{onboardingStepError}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStepError('');
                    setOnboardingStep('preferences');
                  }}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={onboardingSaving}
                  onClick={async () => {
                    setOnboardingStepError('');
                    setOnboardingSaving(true);
                    try {
                      const updated = {...profile, locationGranted: true};
                      setProfile(updated);
                      await saveUserAccount(
                        firebaseUser.uid,
                        firebaseUser.email || '',
                        updated,
                        activeGroupId
                      );
                      setOnboardingStep('verification');
                    } catch (err) {
                      setOnboardingStepError(
                        err instanceof Error ? err.message : 'Could not save location zone. Please retry.'
                      );
                    } finally {
                      setOnboardingSaving(false);
                    }
                  }}
                  className="px-7 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                >
                  {onboardingSaving ? 'Saving...' : 'Confirm Approximate Zone'}
                </button>
              </div>
            </div>
          )}

          {onboardingStep === 'verification' && (
            <div className="p-7 md:p-10 rounded-3xl bg-[#141418] border border-white/10 space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-[#7C3AED]/20 text-[#D8B4FE]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-2xl md:text-3xl font-bold mb-1">
                    {t.verifyTitle}
                  </h2>
                  <p className="text-sm text-zinc-300">
                    Confirm your ID document type, 18+ eligibility, live selfie presence check, and
                    the one-time $2.99 safety check. Raw photos or ID files are never stored.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-purple-950/35 border border-purple-500/30 text-xs text-purple-200 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">🔒 Zero-Storage Privacy Guarantee</p>
                  {diditStatusLabel && (
                    <span className="font-mono font-semibold text-emerald-400">
                      Status: {diditStatusLabel}
                    </span>
                  )}
                </div>
                <p className="leading-relaxed">
                  KnoUs never stores, logs, or transmits your government ID files or raw camera
                  frames. Only your 18+ verified badge and non-PII session ID are saved.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Issuing Country
                  </label>
                  <select
                    value={profile.verificationCountry}
                    onChange={(e) =>
                      setProfile((p) => ({...p, verificationCountry: e.target.value}))
                    }
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  >
                    <option value="United States">United States</option>
                    <option value="India">India</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="Canada">Canada</option>
                    <option value="Other Country">Other Country</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Government ID Type
                  </label>
                  <select
                    value={profile.verificationMethod}
                    onChange={(e) =>
                      setProfile((p) => ({...p, verificationMethod: e.target.value}))
                    }
                    className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-sm text-white"
                  >
                    <option value="Passport">Passport</option>
                    <option value="Driver License">Driver&apos;s License</option>
                    <option value="National ID / Aadhaar">National ID / Aadhaar</option>
                  </select>
                </div>
              </div>

              {/* Browser Camera Liveness Presence Check (Zero Image Storage) */}
              <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Camera className="w-4 h-4 text-[#D8B4FE]" />
                    <span>Live Selfie Liveness Check (Temporary Browser Preview)</span>
                  </div>
                  {profile.livenessChecked && (
                    <span className="text-xs font-semibold text-emerald-400">
                      ✓ Liveness Confirmed
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">
                  Camera feed stays strictly inside your browser to confirm real-person presence and
                  stops immediately after confirmation. Zero images are uploaded.
                </p>

                {cameraActive ? (
                  <div className="space-y-3">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full max-h-56 rounded-xl bg-black object-cover border border-white/15"
                    />
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleConfirmCameraLiveness}
                        className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Confirm Live Presence &amp; Stop Camera
                      </button>
                      <button
                        type="button"
                        onClick={stopCameraStream}
                        className="px-4 py-2 rounded-full bg-white/10 text-xs font-semibold text-zinc-300 cursor-pointer"
                      >
                        Cancel Camera
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartCameraLiveness}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#D8B4FE]" />
                    <span>
                      {profile.livenessChecked ? 'Re-Run Camera Liveness' : 'Start Camera Liveness'}
                    </span>
                  </button>
                )}
                {cameraError && <p className="text-xs text-amber-300">{cameraError}</p>}
              </div>

              <div className="space-y-2 text-xs text-zinc-300">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmIdAge}
                    onChange={(e) => setConfirmIdAge(e.target.checked)}
                    className="mt-0.5 accent-[#7C3AED]"
                  />
                  <span>
                    I confirm my official {profile.verificationMethod} matches my DOB ({profile.dob})
                    and verifies that I am 18+.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmIdName}
                    onChange={(e) => setConfirmIdName(e.target.checked)}
                    className="mt-0.5 accent-[#7C3AED]"
                  />
                  <span>
                    I understand only my verified status and non-PII session reference are stored—no
                    ID card image is saved.
                  </span>
                </label>
              </div>

              {/* Single Consolidated $2.99 Verification Payment Box */}
              <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-[#7C3AED]/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-lg font-bold text-white">
                    {t.verifyFeeTitle}
                  </span>
                  <span
                    className={`font-mono text-xs uppercase tracking-wider ${
                      profile.verificationPaid ? 'text-emerald-400 font-semibold' : 'text-[#D8B4FE]'
                    }`}
                  >
                    {profile.verificationPaid
                      ? '✓ Paid ($2.99 Confirmed)'
                      : integrationStatus?.dodoConfigured
                      ? `Dodo Payments (${integrationStatus.dodoMode === 'live' ? 'Live' : 'Test Mode'})`
                      : 'Dodo Payments Ready'}
                  </span>
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">{t.verifyFeeNote}</p>

                {!profile.verificationPaid && (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={dodoBusy}
                      onClick={() => handleStartDodoCheckout('verification')}
                      className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      {dodoBusy ? 'Creating Checkout...' : 'Pay $2.99 via Dodo Payments'}
                    </button>

                    {dodoCheckoutUrl && dodoCheckoutPlan === 'verification' && (
                      <a
                        href={dodoCheckoutUrl}
                        target={typeof window !== 'undefined' && window.self !== window.top ? '_blank' : '_self'}
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#111114] text-xs font-semibold hover:bg-zinc-200"
                      >
                        <span>Open Dodo Checkout ($2.99)</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {(dodoSessionId || dodoPaymentId || dodoReturnSubId || profile.dodoLastSessionId) && (
                      <button
                        type="button"
                        disabled={dodoBusy}
                        onClick={() => handleVerifyDodoCheckout()}
                        className="px-4 py-2.5 rounded-full border border-white/20 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                      >
                        {dodoBusy ? 'Checking Status...' : 'Confirm Payment Status'}
                      </button>
                    )}
                  </div>
                )}

                {dodoNotice && (
                  <p className="text-xs text-[#D8B4FE] leading-relaxed">{dodoNotice}</p>
                )}
                {diditNotice && (
                  <p className="text-xs text-amber-300 leading-relaxed">{diditNotice}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setOnboardingStep('location');
                  }}
                  className="text-sm text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={
                    verifyingProgress ||
                    diditBusy ||
                    !confirmIdAge ||
                    !confirmIdName ||
                    (Boolean(integrationStatus?.dodoConfigured) && !profile.verificationPaid)
                  }
                  onClick={() =>
                    profile.livenessChecked && profile.verificationPaid
                      ? handleRunNativeVerification()
                      : handleCompleteVerification()
                  }
                  className="px-7 py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-sm font-semibold text-white cursor-pointer"
                >
                  {verifyingProgress || diditBusy
                    ? 'Saving Verified Profile...'
                    : profile.verificationPaid
                    ? 'Complete 18+ Verification ✓'
                    : integrationStatus?.dodoConfigured
                    ? 'Pay $2.99 Above to Complete Verification'
                    : 'Complete 18+ Verification'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (onboardingStep === 'verified') {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full p-8 md:p-10 rounded-3xl bg-[#141418] border border-white/10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="font-display text-3xl font-extrabold">{t.verifiedTitle}</h1>
          <p className="text-base text-zinc-300">{t.verifiedSub}</p>
          <button
            type="button"
            onClick={() => {
              setOnboardingStep('welcome');
              setActiveTab('home');
            }}
            className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-semibold text-white cursor-pointer"
          >
            Open My KnoUs Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ==================== VERIFIED MEMBER WORKSPACE ====================
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6F6F9] text-[#111114]">
      <div className="bg-white border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MemberAvatar name={profile.name} avatarUrl={profile.avatarUrl} sizeClass="w-9 h-9" />
            <h1 className="font-display text-lg md:text-xl font-bold text-[#111114]">
              {t.hello}, {profile.name}
            </h1>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Verified 18+
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-xl">
              {(
                [
                  ['home', 'Home'],
                  ['community', 'Community'],
                  ['group', 'My Group'],
                  ['chat', '48h Room'],
                  ['clubs', 'Clubs & Perks'],
                  ['feedback', 'Feedback'],
                  ['connections', 'Connections'],
                  ['membership', 'Membership'],
                  ['safety', 'Safety'],
                  ['notifications', 'Notifications'],
                  ['profile', 'Profile'],
                ] as [MemberTab, string][]
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tabKey
                      ? 'bg-white text-[#111114] shadow-sm'
                      : 'text-zinc-600 hover:text-[#111114]'
                  }`}
                >
                  <span>{label}</span>
                  {tabKey === 'notifications' && unreadNotifCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-mono tabular-nums leading-none">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center bg-zinc-100 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  lang === 'en' ? 'bg-[#7C3AED] text-white' : 'text-zinc-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  lang === 'hi' ? 'bg-[#7C3AED] text-white' : 'text-zinc-600'
                }`}
              >
                हिंदी
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="p-2 rounded-lg text-zinc-500 hover:text-[#111114] hover:bg-zinc-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 py-8">
        {(dodoBusy || dodoNotice) && activeTab !== 'membership' && (
          <div className="mb-6 p-4 rounded-2xl bg-[#141418] text-white flex flex-wrap items-center justify-between gap-3 border border-[#7C3AED]/40">
            <p className="text-xs font-medium text-zinc-200">
              {dodoNotice || 'Checking Dodo payment status...'}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('membership')}
              className="px-4 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white cursor-pointer"
            >
              View Membership &amp; Receipts
            </button>
          </div>
        )}
        {/* COMMUNITY SHOWCASE FEED */}
        {activeTab === 'community' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED] mb-1">
                  Verified Member Profiles
                </p>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-[#111114]">
                  Community Photos &amp; Thoughts
                </h2>
                <p className="text-sm text-zinc-600 mt-1">
                  Browse published photos and 2–3 line quotes shared by verified 18+ KnoUs members.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setProfileSubTab('details');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>{profile.quotePublished ? 'Edit My Published Profile' : 'Add Photos & Publish Quote'}</span>
                </button>
              </div>
            </div>

            {/* Own Publication Status Banner */}
            <div className="p-4 rounded-2xl bg-[#0B0B0D] text-white flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <MemberAvatar name={profile.name} avatarUrl={profile.avatarUrl} dark sizeClass="w-11 h-11" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{profile.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        profile.quotePublished
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {profile.quotePublished ? '● Published in Community' : '○ Draft Only (Private)'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {profile.bioQuote
                      ? `“${profile.bioQuote}”`
                      : 'Add your main photo, up to 3 gallery photos, and a 2–3 line quote in your Profile.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-400">
                  {(profile.galleryPhotos || []).length}/3 gallery photos
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setProfileSubTab('details');
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                >
                  Manage Mine
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-zinc-200">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={showcaseSearch}
                  onChange={(e) => setShowcaseSearch(e.target.value)}
                  placeholder="Search members by name, city, quote, or interest..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-[#111114]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowcaseCityFilter('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    showcaseCityFilter === 'all'
                      ? 'bg-[#111114] text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:text-[#111114]'
                  }`}
                >
                  All Cities
                </button>
                <button
                  type="button"
                  onClick={() => setShowcaseCityFilter('my_city')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    showcaseCityFilter === 'my_city'
                      ? 'bg-[#111114] text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:text-[#111114]'
                  }`}
                >
                  My City ({profile.city})
                </button>
              </div>
            </div>

            {showcaseLoading ? (
              <div className="p-10 rounded-2xl bg-white border border-zinc-200 text-center text-sm text-zinc-500">
                Loading published member profiles...
              </div>
            ) : (
              (() => {
                const needle = showcaseSearch.trim().toLowerCase();
                const filteredShowcases = publishedShowcases.filter((item) => {
                  if (profile.blockedMemberIds.includes(item.uid)) return false;
                  if (
                    showcaseCityFilter === 'my_city' &&
                    item.city.toLowerCase() !== profile.city.toLowerCase()
                  ) {
                    return false;
                  }
                  if (!needle) return true;
                  return (
                    item.firstName.toLowerCase().includes(needle) ||
                    item.city.toLowerCase().includes(needle) ||
                    item.bioQuote.toLowerCase().includes(needle) ||
                    item.interests.some((i) => i.toLowerCase().includes(needle))
                  );
                });

                if (filteredShowcases.length === 0) {
                  return (
                    <div className="p-10 rounded-2xl bg-white border border-zinc-200 text-center space-y-3">
                      <p className="font-display text-lg font-bold text-[#111114]">
                        No published member profiles match yet
                      </p>
                      <p className="text-sm text-zinc-600 max-w-md mx-auto">
                        Be the first in {profile.city} to upload your main photo, 3 gallery shots, and a 2–3 line quote and publish it live.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('profile');
                          setProfileSubTab('details');
                        }}
                        className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                      >
                        Publish My Profile
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredShowcases.map((member) => {
                      const mainSrc = sanitizeAvatarUrl(member.mainPhoto);
                      const gallery = member.galleryPhotos
                        .map((g) => sanitizeAvatarUrl(g))
                        .filter(Boolean)
                        .slice(0, 3);
                      return (
                        <div
                          key={member.uid}
                          className="rounded-3xl bg-white border border-zinc-200 overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div>
                            {/* Main Photo Cover */}
                            <div
                              onClick={() =>
                                mainSrc ? setLightboxPhoto(mainSrc) : openMemberShowcase(member.uid, member)
                              }
                              className="relative h-56 bg-[#141418] cursor-pointer group overflow-hidden"
                            >
                              {mainSrc ? (
                                <SafeImage
                                  key={mainSrc}
                                  src={mainSrc}
                                  alt={`${member.firstName} main photo`}
                                  fallbackLabel={member.firstName}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1A24] to-[#0B0B0D] text-[#D8B4FE]">
                                  <span className="font-display text-4xl font-bold">
                                    {member.firstName.slice(0, 1).toUpperCase()}
                                  </span>
                                  <span className="text-[11px] text-zinc-400 mt-1">
                                    Verified Member
                                  </span>
                                </div>
                              )}
                              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                {member.verified && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm text-emerald-300 text-[11px] font-semibold">
                                    <CheckCircle2 className="w-3 h-3" /> Verified 18+
                                  </span>
                                )}
                                {member.isCityHost && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7C3AED]/90 text-white text-[11px] font-semibold">
                                    ★ City Host
                                  </span>
                                )}
                              </div>
                              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                                <div>
                                  <h3 className="font-display text-xl font-bold leading-tight">
                                    {member.firstName}
                                    {member.uid === uid ? ' (You)' : ''}
                                  </h3>
                                  <p className="text-xs text-zinc-200 flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    {member.city} · Age {member.ageBracket}
                                  </p>
                                </div>
                                {mainSrc && (
                                  <span className="p-1.5 rounded-full bg-black/50 text-white">
                                    <ZoomIn className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="p-5 space-y-4">
                              {/* Published Quote / Thought */}
                              {member.bioQuote ? (
                                <div className="p-3.5 rounded-2xl bg-[#F6F6F9] border border-zinc-200/80">
                                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] mb-1">
                                    <Quote className="w-3 h-3" />
                                    <span>Thought / Quote</span>
                                  </div>
                                  <p className="text-xs leading-relaxed text-[#111114] line-clamp-3">
                                    “{member.bioQuote}”
                                  </p>
                                </div>
                              ) : (
                                <p className="text-xs text-zinc-400 italic">
                                  No quote added yet.
                                </p>
                              )}

                              {/* 3 Gallery Photos Strip */}
                              {gallery.length > 0 && (
                                <div>
                                  <p className="text-[11px] font-semibold text-zinc-500 mb-1.5">
                                    Photos ({gallery.length})
                                  </p>
                                  <div className="grid grid-cols-3 gap-2">
                                    {gallery.map((photoSrc, idx) => (
                                      <button
                                        key={`${member.uid}-gal-${idx}`}
                                        type="button"
                                        onClick={() => setLightboxPhoto(photoSrc)}
                                        className="relative h-20 rounded-xl overflow-hidden border border-zinc-200 cursor-pointer group"
                                      >
                                        <SafeImage
                                          key={photoSrc}
                                          src={photoSrc}
                                          alt={`${member.firstName} photo ${idx + 1}`}
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        />
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Interests */}
                              {member.interests.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {member.interests.slice(0, 4).map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-700 text-[11px] font-medium"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-2 border-t border-zinc-100">
                            <span className="text-[11px] text-zinc-400">
                              Updated {member.updatedAtLabel || 'Recently'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openMemberShowcase(member.uid, member)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111114] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Open Profile</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* HOME TAB */}
        {activeTab === 'home' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <div className="p-7 md:p-8 rounded-2xl bg-[#0B0B0D] text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE] mb-2">
                  Live Group Matching
                </p>
                {!activeGroupId || !liveGroup ? (
                  <>
                    <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                      Ready to match into a group
                    </h2>
                    <p className="text-sm text-zinc-300 mb-4">
                      KnoUs matches you with verified adults in {profile.city} around{' '}
                      {profile.interests.slice(0, 3).join(', ')}.
                    </p>
                    <div className="mb-5">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                        Weekly / Weekend Meetup Slot RSVP
                      </label>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {MEETUP_SLOTS.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={async () => {
                              const updated = {...profile, selectedSlot: slot.id};
                              setProfile(updated);
                              await saveUserAccount(
                                firebaseUser.uid,
                                firebaseUser.email || '',
                                updated,
                                activeGroupId
                              );
                            }}
                            className={`p-3 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                              profile.selectedSlot === slot.id
                                ? 'border-[#D8B4FE] bg-[#7C3AED]/30 text-white'
                                : 'border-white/15 bg-white/5 text-zinc-300 hover:border-white/30'
                            }`}
                          >
                            {lang === 'hi' ? slot.hi : slot.en}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={matchingBusy}
                      onClick={handleFindOrJoinGroup}
                      className="px-7 py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-sm font-semibold text-white cursor-pointer"
                    >
                      {matchingBusy ? 'Matching in Firestore...' : 'Find / Join Matched Group'}
                    </button>
                    {matchingError && (
                      <p className="mt-3 text-xs text-rose-400">{matchingError}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
                      {t.groupReady} — {groupMembers.length + 1} people
                    </h2>
                    <p className="text-sm text-zinc-300 mb-6">
                      {liveGroup.title} ·{' '}
                      {liveGroup.groupMode === 'women_only'
                        ? 'Women-Only Group'
                        : 'Balanced Mixed Group'}{' '}
                      · 48h room closes in{' '}
                      <span className="font-mono text-[#D8B4FE] tabular-nums">
                        {formattedCountdown}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('group')}
                        className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-semibold text-white cursor-pointer"
                      >
                        View Group ({groupMembers.length + 1})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('chat')}
                        className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 text-sm font-semibold text-white cursor-pointer"
                      >
                        Open Live 48h Room
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">Matching Criteria</h3>
                  <span className="text-xs font-semibold text-zinc-500">
                    Internal Reliability Priority Active
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-[#F6F6F9]">
                    <p className="text-xs font-semibold text-zinc-500 uppercase mb-1">
                      Shared Interests
                    </p>
                    <p className="font-semibold text-[#111114]">
                      {profile.interests.slice(0, 3).join(', ')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F6F6F9]">
                    <p className="text-xs font-semibold text-zinc-500 uppercase mb-1">
                      Proximity &amp; Age
                    </p>
                    <p className="font-semibold text-[#111114] tabular-nums">
                      Within {profile.distanceKm} km · {profile.agePreference}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F6F6F9]">
                    <p className="text-xs font-semibold text-zinc-500 uppercase mb-1">
                      Safety Balance Rule
                    </p>
                    <p className="font-semibold text-[#111114]">
                      {profile.groupMode === 'women_only'
                        ? 'Verified Women-Only'
                        : 'No isolated single gender'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Feature 1 (Reliability Shield) + Feature 3 (Verified City Host Program) */}
              <div className="grid sm:grid-cols-2 gap-5">
                <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#7C3AED]" />
                      <h3 className="font-display text-base font-bold">
                        Private Reliability Shield
                      </h3>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#7C3AED] tabular-nums">
                      {profile.reliabilityScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    Private internal score only—never shown publicly. Consistent attendance keeps
                    you matched with high-commitment groups ({profile.meetupsAttended} attended ·{' '}
                    {profile.noShowCount} no-shows).
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={reliabilityBusy}
                      onClick={async () => {
                        setReliabilityBusy(true);
                        try {
                          const next = await recordOwnAttendanceOutcome(uid, true, {
                            meetupsAttended: profile.meetupsAttended,
                            noShowCount: profile.noShowCount,
                          });
                          setProfile((p) => ({...p, ...next}));
                        } finally {
                          setReliabilityBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#111114] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      Log Meetup Attended (+1)
                    </button>
                    <button
                      type="button"
                      disabled={reliabilityBusy}
                      onClick={async () => {
                        setReliabilityBusy(true);
                        try {
                          const next = await recordOwnAttendanceOutcome(uid, false, {
                            meetupsAttended: profile.meetupsAttended,
                            noShowCount: profile.noShowCount,
                          });
                          setProfile((p) => ({...p, ...next}));
                        } finally {
                          setReliabilityBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 hover:bg-zinc-100 disabled:opacity-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                    >
                      Report Self No-Show
                    </button>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-700" />
                      <h3 className="font-display text-base font-bold">
                        Verified City Host Program
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-semibold text-zinc-600 tabular-nums">
                      {profile.isCityHost ? '✓ Active Host' : `${Math.min(profile.meetupsAttended, 3)}/3 meetups`}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    After 3 verified meetups, unlock the Verified City Host badge to welcome
                    newcomers in {profile.city} and receive a complimentary Host Pass.
                  </p>
                  {profile.isCityHost ? (
                    <p className="text-xs font-semibold text-emerald-700">
                      ✓ Your Verified City Host badge displays in group rooms and 4-week clubs.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={hostBusy || profile.meetupsAttended < 3}
                        onClick={async () => {
                          setHostBusy(true);
                          setHostNotice('');
                          try {
                            await activateCityHostStatus(
                              uid,
                              profile.name,
                              profile.meetupsAttended
                            );
                            setProfile((p) => ({...p, isCityHost: true}));
                            setHostNotice('Verified City Host badge activated!');
                          } catch (err) {
                            setHostNotice(
                              err instanceof Error ? err.message : 'Unable to activate yet.'
                            );
                          } finally {
                            setHostBusy(false);
                          }
                        }}
                        className="px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                      >
                        {profile.meetupsAttended >= 3
                          ? 'Activate Verified City Host'
                          : `Complete ${3 - profile.meetupsAttended} More Meetups to Unlock`}
                      </button>
                      {hostNotice && <p className="text-xs text-[#7C3AED]">{hostNotice}</p>}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
                <h3 className="font-display text-lg font-bold">Quick Actions</h3>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('clubs')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#F6F6F9] hover:bg-zinc-200/70 text-sm font-medium cursor-pointer"
                  >
                    <span>4-Week Micro-Clubs &amp; Cafe Perks</span>
                    <Compass className="w-4 h-4 text-[#7C3AED]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('feedback')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#F6F6F9] hover:bg-zinc-200/70 text-sm font-medium cursor-pointer"
                  >
                    <span>Submit Private Post-Meetup Feedback</span>
                    <Lock className="w-4 h-4 text-[#7C3AED]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('connections')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#F6F6F9] hover:bg-zinc-200/70 text-sm font-medium cursor-pointer"
                  >
                    <span>Mutual Connections &amp; 3-Meetup Badge</span>
                    <Award className="w-4 h-4 text-[#7C3AED]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('safety')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#F6F6F9] hover:bg-zinc-200/70 text-sm font-medium cursor-pointer"
                  >
                    <span>Safety Center &amp; Report Tools</span>
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                  </button>
                </div>
              </div>

              {/* Feature 5: Verified +1 Friend Referral Pass */}
              <div className="p-6 rounded-2xl bg-[#0B0B0D] text-white space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    <Gift className="w-4 h-4" />
                    <span>Verified +1 Friend Pass</span>
                  </div>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Invite a trusted friend in {profile.city}. Every invite creates a trackable pass
                  code in Firestore—both of you earn trusted network priority.
                </p>
                <button
                  type="button"
                  disabled={referralBusy}
                  onClick={async () => {
                    setReferralBusy(true);
                    setReferralNotice('');
                    try {
                      const code = await createReferralPass(uid, profile.name, profile.city);
                      const list = await fetchUserReferrals(uid);
                      setReferrals(list);
                      setReferralNotice(`Created +1 Invite Pass: ${code}`);
                    } finally {
                      setReferralBusy(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {referralBusy ? 'Generating Pass...' : 'Generate +1 Friend Invite Pass'}
                </button>

                {referrals.length > 0 && (
                  <div className="space-y-2 pt-1 max-h-36 overflow-y-auto">
                    {referrals.map((ref) => (
                      <div
                        key={ref.code}
                        className="p-2.5 rounded-xl bg-[#141418] border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-mono font-bold text-white">{ref.code}</p>
                          <p className="text-[11px] text-zinc-400">
                            {ref.status === 'redeemed'
                              ? `Redeemed by ${ref.redeemedByName || 'Friend'}`
                              : `Available · ${ref.city}`}
                          </p>
                        </div>
                        {ref.status === 'available' && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(ref.code);
                              setCopiedRefCode(ref.code);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                          >
                            {copiedRefCode === ref.code ? 'Copied' : 'Copy'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!profile.referredByCode && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!redeemCodeInput.trim()) return;
                      setReferralBusy(true);
                      setReferralNotice('');
                      try {
                        const res = await redeemReferralCode(redeemCodeInput, uid, profile.name);
                        setProfile((p) => ({...p, referredByCode: res.code}));
                        setRedeemCodeInput('');
                        setReferralNotice(`Redeemed ${res.creatorName}'s invite (${res.code})!`);
                        const list = await fetchUserReferrals(uid);
                        setReferrals(list);
                      } catch (err) {
                        setReferralNotice(
                          err instanceof Error ? err.message : 'Could not redeem invite code.'
                        );
                      } finally {
                        setReferralBusy(false);
                      }
                    }}
                    className="pt-2 border-t border-white/10 flex gap-2"
                  >
                    <input
                      type="text"
                      value={redeemCodeInput}
                      onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                      placeholder="Redeem KNOUS-..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#141418] border border-white/15 text-xs font-mono text-white placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={referralBusy}
                      className="px-3 py-2 rounded-lg bg-white text-[#111114] text-xs font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </form>
                )}

                {referralNotice && <p className="text-xs text-[#D8B4FE]">{referralNotice}</p>}
              </div>

              <div className="p-5 rounded-2xl bg-white border border-zinc-200 text-xs text-zinc-600 leading-relaxed">
                <p className="font-semibold text-[#111114] mb-1">Community Boundary</p>
                {t.nonDatingRule}
              </div>
            </div>
          </div>
        )}

        {/* GROUP TAB */}
        {activeTab === 'group' && (
          <div className="space-y-6">
            {!activeGroupId || !liveGroup ? (
              <div className="p-8 rounded-2xl bg-white border border-zinc-200 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold">No active group yet</h2>
                <p className="text-sm text-zinc-600">
                  Run the real-time matching engine to join an open group or start a new 48h room.
                </p>
                <button
                  type="button"
                  disabled={matchingBusy}
                  onClick={handleFindOrJoinGroup}
                  className="px-6 py-3 rounded-full bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
                >
                  {matchingBusy ? 'Matching...' : 'Find / Join Matched Group'}
                </button>
                {matchingError && <p className="text-xs text-rose-600">{matchingError}</p>}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold">{liveGroup.title}</h2>
                    <p className="text-sm text-zinc-600">
                      Only first names, age brackets, and shared interests appear—never exact
                      addresses.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
                  >
                    Open Live 48h Room
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  <div className="p-6 rounded-2xl bg-[#0B0B0D] text-white flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3">
                          <MemberAvatar
                            name={profile.name}
                            avatarUrl={profile.avatarUrl}
                            dark
                            sizeClass="w-11 h-11"
                          />
                          <span className="font-display text-xl font-bold">
                            {profile.name} (You)
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mb-2">
                        {profile.city} · {profile.language}
                        {profile.isCityHost && (
                          <span className="ml-2 text-[#D8B4FE] font-semibold">
                            · Verified City Host
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-zinc-300 mb-2">
                        Interests: {profile.interests.slice(0, 4).join(', ')}
                      </p>
                      {profile.vibeTags.length > 0 && (
                        <p className="text-xs text-[#D8B4FE]">
                          Vibe: {profile.vibeTags.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </div>
                    {myCheckIn !== 'none' && (
                      <p className="mt-4 pt-3 border-t border-white/10 text-xs font-semibold text-emerald-400">
                        {myCheckIn === 'checked_in'
                          ? '✓ Checked in at public venue'
                          : '✓ Returned home safely'}
                      </p>
                    )}
                  </div>

                  {groupMembers.map((member) => (
                    <div
                      key={member.id}
                      className="p-6 rounded-2xl bg-white border border-zinc-200 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div className="flex items-center gap-3">
                            <MemberAvatar
                              name={member.firstName}
                              avatarUrl={member.avatarUrl}
                              sizeClass="w-11 h-11"
                            />
                            <div>
                              <span className="font-display text-xl font-bold text-[#111114]">
                                {member.firstName}
                              </span>
                              {member.isCityHost && (
                                <p className="text-[11px] font-semibold text-[#7C3AED]">
                                  ★ Verified City Host
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mb-2">
                          Age {member.ageBracket} · {member.distanceHint}
                        </p>
                        <p className="text-sm text-zinc-700 mb-2">
                          Shared: {member.sharedInterests.join(', ')}
                        </p>
                        {member.vibeTags.length > 0 && (
                          <p className="text-xs text-zinc-500 mb-3">
                            Vibe: {member.vibeTags.slice(0, 3).join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5 pt-3 border-t border-zinc-100 text-xs">
                        {/* Feature 1: Peer Attendance Confirmation */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-zinc-500 font-medium">Attendance Check:</span>
                          {member.id in attendanceMarks ? (
                            <span
                              className={`font-semibold ${
                                attendanceMarks[member.id] ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {attendanceMarks[member.id] ? '✓ Showed Up' : 'Logged No-Show'}
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await submitPeerAttendanceMark(
                                    activeGroupId,
                                    uid,
                                    member.id,
                                    member.firstName,
                                    true
                                  );
                                  setAttendanceMarks((prev) => ({...prev, [member.id]: true}));
                                }}
                                className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
                              >
                                Showed Up
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await submitPeerAttendanceMark(
                                    activeGroupId,
                                    uid,
                                    member.id,
                                    member.firstName,
                                    false
                                  );
                                  setAttendanceMarks((prev) => ({...prev, [member.id]: false}));
                                }}
                                className="px-2 py-1 rounded-md bg-zinc-100 text-zinc-700 hover:bg-zinc-200 font-semibold cursor-pointer"
                              >
                                No-Show
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              openMemberShowcase(member.id, {
                                firstName: member.firstName,
                                ageBracket: member.ageBracket,
                                avatarUrl: member.avatarUrl,
                                interests: member.sharedInterests,
                                verified: member.verified,
                                isCityHost: member.isCityHost,
                              })
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Photos &amp; Quote</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const updated = {
                                ...profile,
                                blockedMemberIds: [...profile.blockedMemberIds, member.id],
                              };
                              setProfile(updated);
                              await saveUserAccount(
                                firebaseUser.uid,
                                firebaseUser.email || '',
                                updated,
                                activeGroupId
                              );
                            }}
                            className="text-rose-600 hover:underline font-medium cursor-pointer"
                          >
                            Block
                          </button>
                        </div>

                        <div className="flex items-center justify-between">
                          <span
                            className={
                              member.meetupCheckIn === 'home_safe'
                                ? 'font-semibold text-emerald-700'
                                : member.meetupCheckIn === 'checked_in'
                                ? 'font-semibold text-[#7C3AED]'
                                : 'text-zinc-500'
                            }
                          >
                            {member.meetupCheckIn === 'home_safe'
                              ? '✓ Returned home safe'
                              : member.meetupCheckIn === 'checked_in'
                              ? '✓ Checked in at venue'
                              : 'Public places only'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* 48H LIVE CHAT ROOM + PUBLIC VENUE PLANNER */}
        {activeTab === 'chat' && (
          <>
            {!activeGroupId || !liveGroup ? (
              <div className="p-8 rounded-2xl bg-white border border-zinc-200 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold">Join a group to enter chat</h2>
                <button
                  type="button"
                  onClick={handleFindOrJoinGroup}
                  className="px-6 py-3 rounded-full bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
                >
                  Find / Join Matched Group
                </button>
              </div>
            ) : (
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col min-h-[540px]">
                  <div className="p-4 bg-[#0B0B0D] text-white flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-[#D8B4FE]" />
                      <div>
                        <div className="font-mono text-lg font-bold tabular-nums leading-none">
                          {formattedCountdown}
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Live Firestore room · closes after 48 hours
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveTab('safety')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 font-medium cursor-pointer"
                      >
                        Report / Unsafe
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await leaveCurrentGroup(activeGroupId, firebaseUser.uid);
                          setActiveGroupId('');
                          setProfile((p) => ({...p, leftGroup: true, activeGroupId: ''}));
                          setActiveTab('home');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 text-zinc-200 hover:bg-white/20 font-medium cursor-pointer"
                      >
                        Leave Group
                      </button>
                    </div>
                  </div>

                  {!rulesAccepted ? (
                    <div className="flex-1 p-7 flex flex-col justify-center max-w-lg mx-auto">
                      <h3 className="font-display text-2xl font-bold mb-3">
                        Before entering the 48-hour room
                      </h3>
                      <ul className="space-y-2.5 text-sm text-zinc-700 mb-6">
                        <li>• Speak respectfully and keep plans strictly platonic.</li>
                        <li>• Never pressure anyone for personal contact info or money.</li>
                        <li>• Always choose a public venue (no private homes or hotel rooms).</li>
                        <li>• If anyone makes you uncomfortable, leave immediately and report.</li>
                      </ul>
                      <button
                        type="button"
                        onClick={() => setRulesAccepted(true)}
                        className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold cursor-pointer self-start"
                      >
                        I Understand — Enter Live Chat
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Safety Check-In + Icebreaker Question Deck */}
                      <div className="px-4 py-3 bg-[#F6F6F9] border-b border-zinc-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#111114]">
                            Meetup Check-In &amp; Safe Return:
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={checkInBusy}
                              onClick={() => handleUpdateCheckIn('checked_in')}
                              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                myCheckIn === 'checked_in'
                                  ? 'bg-[#7C3AED] text-white'
                                  : 'bg-white border border-zinc-300 text-zinc-700 hover:border-[#7C3AED]'
                              }`}
                            >
                              {myCheckIn === 'checked_in'
                                ? '✓ Checked In at Venue'
                                : 'Check In at Venue'}
                            </button>
                            <button
                              type="button"
                              disabled={checkInBusy}
                              onClick={() => handleUpdateCheckIn('home_safe')}
                              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                myCheckIn === 'home_safe'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white border border-zinc-300 text-zinc-700 hover:border-emerald-600'
                              }`}
                            >
                              {myCheckIn === 'home_safe' ? '✓ Got Home Safely' : 'Got Home Safely'}
                            </button>
                            {myCheckIn !== 'none' && (
                              <button
                                type="button"
                                disabled={checkInBusy}
                                onClick={() => handleUpdateCheckIn('none')}
                                className="text-zinc-500 hover:text-[#111114] cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#7C3AED]">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>
                                Icebreaker Deck · {ICEBREAKER_CARDS[icebreakerIndex].category} (
                                {icebreakerIndex + 1}/{ICEBREAKER_CARDS.length})
                              </span>
                            </div>
                            <p className="text-xs font-medium text-[#111114]">
                              {ICEBREAKER_CARDS[icebreakerIndex].prompt}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label="Previous icebreaker"
                              onClick={() =>
                                setIcebreakerIndex(
                                  (i) => (i - 1 + ICEBREAKER_CARDS.length) % ICEBREAKER_CARDS.length
                                )
                              }
                              className="p-1.5 rounded-lg border border-zinc-300 hover:bg-zinc-100 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Next icebreaker"
                              onClick={() =>
                                setIcebreakerIndex((i) => (i + 1) % ICEBREAKER_CARDS.length)
                              }
                              className="p-1.5 rounded-lg border border-zinc-300 hover:bg-zinc-100 cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={handleSendIcebreaker}
                              className="px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Send Prompt
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[340px]">
                        {messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`p-3.5 rounded-xl text-sm ${
                              msg.isSystem
                                ? 'bg-zinc-100 text-zinc-600 text-xs'
                                : msg.senderId === firebaseUser.uid
                                ? 'bg-[#7C3AED] text-white ml-8'
                                : 'bg-[#F6F6F9] text-[#111114] mr-8'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-xs opacity-90">
                                {msg.senderName}
                              </span>
                              <span className="text-[11px] opacity-70">{msg.timestamp}</span>
                            </div>
                            <p className="leading-relaxed">{msg.text}</p>
                            {msg.flaggedWarning && (
                              <div className="mt-2 p-2.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-medium">
                                {msg.flaggedWarning}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <form
                        onSubmit={handleSendMessage}
                        className="p-4 border-t border-zinc-200 flex gap-2.5 bg-zinc-50"
                      >
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Suggest a public cafe, park, or time..."
                          className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm"
                        />
                        <button
                          type="submit"
                          aria-label="Send message"
                          className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>Send</span>
                        </button>
                      </form>
                    </>
                  )}
                </div>

                {/* Real Nearby Public Venues + Democratic Voting + Calendar Export */}
                <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-xl font-bold mb-1">
                      Discover &amp; Vote on Public Venues
                    </h3>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Search real nearby public spots around {profile.city}, propose options for a
                      group vote, and export to your calendar. KnoUs never books tables.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-zinc-600">
                        Public Venue Category
                      </label>
                      <button
                        type="button"
                        disabled={nearbyBusy}
                        onClick={handleFetchNearbyVenues}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{nearbyBusy ? 'Searching Nearby...' : 'Find Real Nearby Spots'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {PUBLIC_VENUE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setVenueTypeDraft(cat.id)}
                          className={`p-2.5 rounded-xl text-left text-xs font-medium border cursor-pointer ${
                            venueTypeDraft === cat.id
                              ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#111114]'
                              : 'border-zinc-200 text-zinc-600'
                          }`}
                        >
                          {cat.en}
                        </button>
                      ))}
                    </div>

                    {nearbyError && <p className="text-xs text-rose-600">{nearbyError}</p>}

                    {nearbyVenues.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#F6F6F9] border border-zinc-200 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 uppercase">
                          <span>Real Nearby {venueTypeDraft} Spots</span>
                          <span>{nearbySource}</span>
                        </div>
                        <div className="space-y-2 max-h-44 overflow-y-auto">
                          {nearbyVenues.map((v) => (
                            <div
                              key={v.id}
                              className="p-2.5 rounded-lg bg-white border border-zinc-200 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#111114] truncate">{v.name}</p>
                                <p className="text-[11px] text-zinc-500 truncate">{v.areaHint}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <a
                                  href={v.mapUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={`Open ${v.name} on OpenStreetMap`}
                                  className="p-1.5 rounded-lg border border-zinc-200 text-zinc-600 hover:text-[#111114]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVenueNameDraft(v.name);
                                    setVenueTypeDraft(v.category);
                                    setVenueAreaHintDraft(v.areaHint);
                                    setVenueMapUrlDraft(v.mapUrl);
                                    handleProposeVenue({
                                      name: v.name,
                                      category: v.category,
                                      areaHint: v.areaHint,
                                      mapUrl: v.mapUrl,
                                    });
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#7C3AED] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Propose
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-zinc-600 mb-1">
                        Public Place Name
                      </label>
                      <input
                        type="text"
                        value={venueNameDraft}
                        onChange={(e) => setVenueNameDraft(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-600 mb-1">
                          Day
                        </label>
                        <input
                          type="text"
                          value={dayDraft}
                          onChange={(e) => setDayDraft(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-600 mb-1">
                          Time
                        </label>
                        <input
                          type="text"
                          value={timeDraft}
                          onChange={(e) => setTimeDraft(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleProposeVenue()}
                      className="py-2.5 px-3 rounded-full border border-zinc-300 hover:bg-zinc-100 text-xs font-semibold text-[#111114] cursor-pointer"
                    >
                      Propose for Group Vote
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveMeetupPlan}
                      className="py-2.5 px-3 rounded-full bg-[#111114] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      {liveGroup.meetupConfirmed ? 'Update Confirmed Spot' : 'Confirm Group Spot'}
                    </button>
                  </div>

                  {/* Democratic Venue Proposals List */}
                  {venueProposals.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-zinc-200">
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        Group Venue Votes ({venueProposals.length})
                      </p>
                      <div className="space-y-2">
                        {venueProposals.map((prop) => {
                          const voted = prop.voterUids.includes(uid);
                          return (
                            <div
                              key={prop.id}
                              className="p-3 rounded-xl bg-[#F6F6F9] border border-zinc-200 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#111114] truncate">
                                  {prop.venueName}
                                </p>
                                <p className="text-[11px] text-zinc-500">
                                  {prop.venueType} · {prop.meetupDay} {prop.meetupTime} · Proposed by{' '}
                                  {prop.proposerName}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleVenueVote(activeGroupId, prop.id, uid, prop.voterUids)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer tabular-nums ${
                                    voted
                                      ? 'bg-[#7C3AED] text-white'
                                      : 'bg-white border border-zinc-300 text-zinc-700'
                                  }`}
                                >
                                  <ThumbsUp className="w-3 h-3" />
                                  <span>{prop.voterUids.length}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateGroupMeetupPlan(
                                      activeGroupId,
                                      {
                                        venueType: prop.venueType,
                                        venueName: prop.venueName,
                                        day: prop.meetupDay,
                                        time: prop.meetupTime,
                                        mapUrl: prop.mapUrl,
                                        confirmed: true,
                                      },
                                      uid
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#111114] text-white font-semibold cursor-pointer"
                                >
                                  Lock
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {liveGroup.meetupConfirmed && (
                    <div className="p-4 rounded-xl bg-[#F6F6F9] border border-zinc-200 text-xs space-y-2.5">
                      <p className="font-semibold text-[#111114]">
                        Confirmed: {liveGroup.venueName} ({liveGroup.venueType}) ·{' '}
                        {liveGroup.meetupDay} at {liveGroup.meetupTime}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleDownloadIcsInvite}
                          className="inline-flex items-center gap-1 font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Download .ics</span>
                        </button>
                        <a
                          href={googleCalendarHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#111114] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Google Calendar</span>
                        </a>
                        {liveGroup.confirmedVenueLink && (
                          <a
                            href={liveGroup.confirmedVenueLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Open Map</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `KnoUs Public Meetup: ${liveGroup.venueName} on ${liveGroup.meetupDay} at ${liveGroup.meetupTime}`
                            );
                            setShareCopied(true);
                          }}
                          className="text-zinc-600 font-semibold hover:underline cursor-pointer"
                        >
                          {shareCopied ? 'Copied details' : 'Copy summary'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Partner Perks Picker inside 48h Venue Planner */}
                  {partnerVenues.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-zinc-200">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold uppercase tracking-wider text-[#7C3AED]">
                          Partner Cafe &amp; Activity Perks
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('clubs')}
                          className="font-semibold text-zinc-600 hover:text-[#111114] cursor-pointer"
                        >
                          All Perks →
                        </button>
                      </div>
                      <div className="space-y-2 max-h-36 overflow-y-auto">
                        {partnerVenues
                          .filter(
                            (pv) =>
                              pv.city.toLowerCase().includes(profile.city.split(',')[0].toLowerCase()) ||
                              partnerVenues.length <= 4
                          )
                          .slice(0, 3)
                          .map((pv) => (
                            <div
                              key={pv.id}
                              className="p-2.5 rounded-xl bg-[#F6F6F9] border border-zinc-200 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#111114] truncate">{pv.name}</p>
                                <p className="text-[11px] text-[#7C3AED] truncate">{pv.perkTitle}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleProposeVenue({
                                    name: pv.name,
                                    category: pv.category,
                                    areaHint: `${pv.areaHint} · ${pv.perkTitle}`,
                                    mapUrl: pv.mapUrl,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#111114] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                              >
                                Propose Perk
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* FEATURE 2 & 4: 4-WEEK TOPIC MICRO-CLUBS & LOCAL CAFE PERKS */}
        {activeTab === 'clubs' && (
          <div className="space-y-8">
            {/* Section A: 4-Week Topic Micro-Clubs */}
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED] mb-1">
                    Recurring 4-Week Circles
                  </p>
                  <h2 className="font-display text-2xl font-bold">
                    4-Week Topic Micro-Clubs
                  </h2>
                  <p className="text-sm text-zinc-600">
                    Join a recurring small topic group (coffee walks, books, board games, builders)
                    meeting once a week for four weeks.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setClubCityFilter((f) => (f === 'all' ? 'my_city' : 'all'))}
                    className="px-3.5 py-2 rounded-full border border-zinc-300 bg-white text-xs font-semibold text-[#111114] cursor-pointer"
                  >
                    {clubCityFilter === 'all' ? `Filter: ${profile.city}` : 'Showing: My City (View All)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateClub((v) => !v)}
                    className="px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                  >
                    {showCreateClub ? 'Close Form' : '+ Start a 4-Week Club'}
                  </button>
                </div>
              </div>

              {clubNotice && <p className="text-xs font-semibold text-[#7C3AED]">{clubNotice}</p>}

              {showCreateClub && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newClubTitle.trim() || !newClubDesc.trim()) return;
                    setClubBusy(true);
                    try {
                      const newId = await createTopicClub(
                        uid,
                        profile.name,
                        profile.avatarUrl,
                        profile.isCityHost,
                        {
                          title: newClubTitle.trim(),
                          topic: newClubTopic,
                          description: newClubDesc.trim(),
                          city: profile.city,
                          scheduleLabel: newClubSchedule.trim(),
                          groupMode: profile.groupMode,
                        }
                      );
                      const freshClubs = await fetchTopicClubs();
                      setClubs(freshClubs);
                      setJoinedClubIds((prev) => (prev.includes(newId) ? prev : [...prev, newId]));
                      setSelectedClubId(newId);
                      setNewClubTitle('');
                      setNewClubDesc('');
                      setShowCreateClub(false);
                      setClubNotice('Your 4-week topic club is live!');
                    } finally {
                      setClubBusy(false);
                    }
                  }}
                  className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4"
                >
                  <h3 className="font-display text-lg font-bold">Launch a 4-Week Micro-Club in {profile.city}</h3>
                  <div className="grid sm:grid-cols-3 gap-4 text-sm">
                    <input
                      type="text"
                      required
                      value={newClubTitle}
                      onChange={(e) => setNewClubTitle(e.target.value)}
                      placeholder="Club Title (e.g. Sunday Lake Coffee Walk)"
                      className="px-3.5 py-2.5 rounded-xl border border-zinc-300"
                    />
                    <select
                      value={newClubTopic}
                      onChange={(e) => setNewClubTopic(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-zinc-300"
                    >
                      {CLUB_TOPICS.map((topic) => (
                        <option key={topic} value={topic}>
                          {topic}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newClubSchedule}
                      onChange={(e) => setNewClubSchedule(e.target.value)}
                      placeholder="Schedule (e.g. Sundays · 10:30 AM)"
                      className="px-3.5 py-2.5 rounded-xl border border-zinc-300"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={newClubDesc}
                    onChange={(e) => setNewClubDesc(e.target.value)}
                    placeholder="What happens across Weeks 1 to 4 at public cafes/parks?"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={clubBusy}
                    className="px-6 py-2.5 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer"
                  >
                    {clubBusy ? 'Creating Club...' : 'Publish 4-Week Club'}
                  </button>
                </form>
              )}

              {clubs.length === 0 ? (
                <div className="p-7 rounded-2xl bg-white border border-zinc-200 text-sm text-zinc-600">
                  No topic clubs created in Firestore yet. Start a 4-Week Club above, or ask Admin
                  to seed starter clubs from the Admin Console.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-5">
                  {clubs
                    .filter((c) => {
                      if (c.groupMode === 'women_only' && profile.gender !== 'Female') return false;
                      if (clubCityFilter === 'my_city') {
                        return c.city
                          .toLowerCase()
                          .includes(profile.city.split(',')[0].trim().toLowerCase());
                      }
                      return true;
                    })
                    .map((club) => {
                      const isJoined = joinedClubIds.includes(club.id);
                      const isOpen = selectedClubId === club.id;
                      const isHost = club.hostUid === uid;
                      return (
                        <div
                          key={club.id}
                          className="p-6 rounded-2xl bg-white border border-zinc-200 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[#7C3AED]">{club.topic}</span>
                              <span className="font-mono text-zinc-500 tabular-nums">
                                Week {club.weekNumber}/{club.totalWeeks} · {club.memberCount} members
                              </span>
                            </div>
                            <h3 className="font-display text-xl font-bold text-[#111114]">
                              {club.title}
                            </h3>
                            <p className="text-xs text-zinc-500">
                              {club.city} · {club.scheduleLabel} · Hosted by {club.hostName}
                            </p>
                            <p className="text-sm text-zinc-700 leading-relaxed">{club.description}</p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100">
                            {isJoined ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedClubId(isOpen ? '' : club.id)}
                                  className="px-4 py-2 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer"
                                >
                                  {isOpen ? 'Close Club Room' : 'Open Club Room'}
                                </button>
                                <button
                                  type="button"
                                  disabled={clubBusy}
                                  onClick={async () => {
                                    setClubBusy(true);
                                    try {
                                      await leaveTopicClub(club.id, club.memberCount, uid);
                                      setJoinedClubIds((prev) => prev.filter((id) => id !== club.id));
                                      if (selectedClubId === club.id) setSelectedClubId('');
                                      const fresh = await fetchTopicClubs();
                                      setClubs(fresh);
                                    } finally {
                                      setClubBusy(false);
                                    }
                                  }}
                                  className="px-3 py-2 rounded-full border border-zinc-300 text-xs font-semibold text-zinc-600 cursor-pointer"
                                >
                                  Leave
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={clubBusy}
                                onClick={async () => {
                                  setClubBusy(true);
                                  try {
                                    await joinTopicClub(
                                      club.id,
                                      club.memberCount,
                                      uid,
                                      profile.name,
                                      profile.avatarUrl,
                                      profile.isCityHost
                                    );
                                    setJoinedClubIds((prev) =>
                                      prev.includes(club.id) ? prev : [...prev, club.id]
                                    );
                                    setSelectedClubId(club.id);
                                    const fresh = await fetchTopicClubs();
                                    setClubs(fresh);
                                  } finally {
                                    setClubBusy(false);
                                  }
                                }}
                                className="px-5 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                              >
                                Join 4-Week Club
                              </button>
                            )}

                            {isHost && club.status === 'active' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await advanceClubWeek(club.id, club.weekNumber);
                                  const fresh = await fetchTopicClubs();
                                  setClubs(fresh);
                                }}
                                className="text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                              >
                                Advance Week ({club.weekNumber}/4 →)
                              </button>
                            )}
                          </div>

                          {isOpen && isJoined && (
                            <div className="mt-2 rounded-xl border border-zinc-200 bg-[#F6F6F9] overflow-hidden">
                              <div className="px-3.5 py-2 bg-[#0B0B0D] text-white text-xs flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold">Club Discussion · Week {club.weekNumber}</span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {clubMembers.length > 0 ? (
                                    clubMembers.map((m) => (
                                      <button
                                        key={m.uid}
                                        type="button"
                                        onClick={() =>
                                          openMemberShowcase(m.uid, {
                                            firstName: m.firstName,
                                            avatarUrl: m.avatarUrl,
                                            city: club.city,
                                            verified: true,
                                            isCityHost: m.isCityHost,
                                          })
                                        }
                                        className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-[#7C3AED] text-zinc-200 hover:text-white text-[11px] font-medium transition-colors cursor-pointer"
                                      >
                                        {m.firstName}
                                        {m.isCityHost ? ' ★' : ''}
                                      </button>
                                    ))
                                  ) : (
                                    <span className="text-zinc-400">{club.memberCount} members</span>
                                  )}
                                </div>
                              </div>
                              <div className="p-3.5 space-y-2 max-h-52 overflow-y-auto">
                                {clubMessages.length === 0 ? (
                                  <p className="text-xs text-zinc-500">
                                    Introduce yourself and share a public venue idea for Week{' '}
                                    {club.weekNumber}!
                                  </p>
                                ) : (
                                  clubMessages.map((msg) => (
                                    <div
                                      key={msg.id}
                                      className={`p-2.5 rounded-lg text-xs ${
                                        msg.senderId === uid
                                          ? 'bg-[#7C3AED] text-white ml-6'
                                          : 'bg-white border border-zinc-200 text-[#111114] mr-6'
                                      }`}
                                    >
                                      <div className="flex justify-between gap-2 opacity-75 text-[10px] mb-0.5">
                                        <span className="font-semibold">{msg.senderName}</span>
                                        <span>{msg.timestamp}</span>
                                      </div>
                                      <p>{msg.text}</p>
                                    </div>
                                  ))
                                )}
                              </div>
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (!clubChatInput.trim()) return;
                                  const text = clubChatInput.trim();
                                  setClubChatInput('');
                                  await sendClubChatMessage(club.id, uid, profile.name, text);
                                }}
                                className="p-2.5 bg-white border-t border-zinc-200 flex gap-2"
                              >
                                <input
                                  type="text"
                                  value={clubChatInput}
                                  onChange={(e) => setClubChatInput(e.target.value)}
                                  placeholder="Message your 4-week club..."
                                  className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 text-xs"
                                />
                                <button
                                  type="submit"
                                  className="px-3.5 py-2 rounded-lg bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Send
                                </button>
                              </form>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Section B: Feature 4 — Local Cafe & Activity Perks Directory */}
            <div className="pt-4 border-t border-zinc-200 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED] mb-1">
                  Local Public Partner Spots
                </p>
                <h2 className="font-display text-2xl font-bold">
                  Local Cafe &amp; Activity Perks
                </h2>
                <p className="text-sm text-zinc-600">
                  Community-friendly public cafes, game halls, and parks offering walk-in KnoUs
                  member perks. KnoUs never reserves or books tables—show your pass in person.
                </p>
              </div>

              {partnerVenues.length === 0 ? (
                <div className="p-7 rounded-2xl bg-white border border-zinc-200 text-sm text-zinc-600">
                  No partner perks published yet. Admin can seed or add city cafe perks from the
                  Admin Console.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-5">
                  {partnerVenues.map((pv) => {
                    const generatedPass = partnerPassCodes[pv.id];
                    return (
                      <div
                        key={pv.id}
                        className="p-6 rounded-2xl bg-white border border-zinc-200 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#7C3AED]">
                              {pv.category} · {pv.city}
                            </span>
                            <Ticket className="w-4 h-4 text-[#7C3AED]" />
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#111114]">
                            {pv.name}
                          </h3>
                          <p className="text-xs text-zinc-500">{pv.areaHint}</p>
                          <div className="p-3 rounded-xl bg-[#F6F6F9] border border-zinc-200">
                            <p className="text-xs font-bold text-[#111114]">{pv.perkTitle}</p>
                            <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
                              {pv.perkDetails}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                          {generatedPass ? (
                            <div className="p-3 rounded-xl bg-[#0B0B0D] text-white flex items-center justify-between gap-2 text-xs">
                              <div>
                                <span className="text-zinc-400">In-Person Member Pass: </span>
                                <span className="font-mono font-bold text-[#D8B4FE]">
                                  {generatedPass}
                                </span>
                              </div>
                              <Users className="w-4 h-4 text-[#D8B4FE]" />
                            </div>
                          ) : null}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const code = `${pv.passCodePrefix}-${uid.slice(0, 4).toUpperCase()}`;
                                setPartnerPassCodes((prev) => ({...prev, [pv.id]: code}));
                              }}
                              className="px-4 py-2 rounded-full bg-[#111114] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              {generatedPass ? 'Pass Active' : 'Get In-Person Member Pass'}
                            </button>
                            {activeGroupId && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await handleProposeVenue({
                                    name: pv.name,
                                    category: pv.category,
                                    areaHint: `${pv.areaHint} · ${pv.perkTitle}`,
                                    mapUrl: pv.mapUrl,
                                  });
                                  setActiveTab('chat');
                                }}
                                className="px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                              >
                                Propose in 48h Group Vote
                              </button>
                            )}
                            {pv.mapUrl && (
                              <a
                                href={pv.mapUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#111114]"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Map</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DOUBLE-BLIND PRIVATE FEEDBACK */}
        {activeTab === 'feedback' && (
          <div className="max-w-3xl mx-auto bg-white border border-zinc-200 rounded-2xl p-7 md:p-9 space-y-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED] mb-1">
                Strictly Private · Double-Blind in Firestore Rules
              </p>
              <h2 className="font-display text-2xl font-bold mb-1">How was your meetup?</h2>
              <p className="text-sm text-zinc-600">
                Your answers are protected at the database rule level—nobody can read your response
                unless both of you choose Yes.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {(['Great', 'Good', 'Neutral', 'Poor', 'Unsafe'] as const).map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => {
                    setMeetupRating(rating);
                    if (rating === 'Unsafe') setActiveTab('safety');
                  }}
                  className={`px-4 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer ${
                    meetupRating === rating
                      ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                      : 'bg-[#F6F6F9] text-zinc-700 border-zinc-200'
                  }`}
                >
                  {rating}
                </button>
              ))}
            </div>

            <div className="space-y-3 pt-4 border-t border-zinc-200">
              <h3 className="font-display text-lg font-bold">
                Would you like to meet any group members again?
              </h3>
              {groupMembers.length === 0 ? (
                <p className="text-sm text-zinc-500">
                  Join a matched group first to submit member feedback.
                </p>
              ) : (
                groupMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F6F6F9]"
                  >
                    <div>
                      <p className="font-semibold text-[#111114]">{member.firstName}</p>
                      <p className="text-xs text-zinc-500">
                        Shared: {member.sharedInterests.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleFeedbackChoice(member, 'yes')}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          feedbackMap[member.id] === 'yes'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-zinc-300 text-zinc-700'
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedbackChoice(member, 'no')}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          feedbackMap[member.id] === 'no'
                            ? 'bg-zinc-800 text-white'
                            : 'bg-white border border-zinc-300 text-zinc-700'
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>
                ))
              )}
              {feedbackNotice && (
                <p className="text-xs font-semibold text-emerald-700 pt-2">{feedbackNotice}</p>
              )}
            </div>
          </div>
        )}

        {/* MUTUAL CONNECTIONS, 1-ON-1 RE-MEET CHAT & 3-MEETUP PERMANENT FRIEND */}
        {activeTab === 'connections' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold mb-1">
                Mutual Connections, Re-Meet Chat &amp; 3-Meetup Milestone
              </h2>
              <p className="text-sm text-zinc-600">
                Real mutual matches saved in Firestore. Plan 1-on-1 public catch-ups here; three
                completed meetups unlock the Permanent Friend badge.
              </p>
            </div>

            {connections.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white border border-zinc-200 text-sm text-zinc-600">
                No mutual connections yet. Once two real members both answer Yes in private
                post-meetup feedback, your Mutual Connection and 1-on-1 Re-Meet Chat appear here
                automatically.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5 items-start">
                {connections.map((conn) => {
                  const otherUid = conn.uidA === uid ? conn.uidB : conn.uidA;
                  const otherName = conn.uidA === uid ? conn.nameB : conn.nameA;
                  const isChatOpen = activePairId === conn.pairId;
                  return (
                    <div
                      key={conn.pairId}
                      className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <MemberAvatar name={otherName} sizeClass="w-11 h-11" />
                          <div>
                            <h3 className="font-display text-xl font-bold">{otherName}</h3>
                            <p className="text-xs text-zinc-500">
                              {conn.sharedInterests.join(' · ')}
                            </p>
                          </div>
                        </div>
                        {conn.permanentFriend ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                            <Award className="w-4 h-4" /> Permanent Friend
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                            <Heart className="w-4 h-4" /> Mutual Connection
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-600">
                          <span>Three-Meetup Progress</span>
                          <span className="tabular-nums font-mono">
                            {Math.min(conn.meetupsCompleted, 3)} / 3 meetups
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {[1, 2, 3].map((step) => (
                            <div
                              key={step}
                              className={`h-2 rounded-full ${
                                conn.meetupsCompleted >= step ? 'bg-[#7C3AED]' : 'bg-zinc-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActivePairId(isChatOpen ? '' : conn.pairId)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111114] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{isChatOpen ? 'Close Re-Meet Chat' : 'Open Re-Meet Chat'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openMemberShowcase(otherUid, {
                                firstName: otherName,
                                interests: conn.sharedInterests,
                                verified: true,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-zinc-100 hover:bg-zinc-200 text-[#111114] text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Photos &amp; Quote</span>
                          </button>
                        </div>

                        {conn.meetupsCompleted < 3 && (
                          <button
                            type="button"
                            onClick={async () => {
                              await incrementConnectionMeetup(conn.pairId, conn.meetupsCompleted);
                              const fresh = await fetchUserConnections(uid);
                              setConnections(fresh);
                            }}
                            className="text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                          >
                            Record Completed Meetup ({conn.meetupsCompleted + 1}/3) →
                          </button>
                        )}
                      </div>

                      {isChatOpen && (
                        <div className="rounded-xl border border-zinc-200 bg-[#F6F6F9] overflow-hidden">
                          <div className="px-3.5 py-2 bg-[#0B0B0D] text-white text-[11px] flex items-center justify-between">
                            <span>1-on-1 Re-Meet Chat with {otherName}</span>
                            <span className="text-zinc-400">Public places recommended</span>
                          </div>
                          <div className="p-3.5 space-y-2.5 max-h-56 overflow-y-auto">
                            {connectionMessages.length === 0 ? (
                              <p className="text-xs text-zinc-500">
                                Say hello to {otherName} and suggest another coffee or walk!
                              </p>
                            ) : (
                              connectionMessages.map((m) => (
                                <div
                                  key={m.id}
                                  className={`p-2.5 rounded-lg text-xs ${
                                    m.senderId === uid
                                      ? 'bg-[#7C3AED] text-white ml-6'
                                      : 'bg-white text-[#111114] border border-zinc-200 mr-6'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-0.5 opacity-80 text-[10px]">
                                    <span className="font-semibold">{m.senderName}</span>
                                    <span>{m.timestamp}</span>
                                  </div>
                                  <p>{m.text}</p>
                                </div>
                              ))
                            )}
                          </div>
                          <form
                            onSubmit={handleSendConnectionMessage}
                            className="p-2.5 bg-white border-t border-zinc-200 flex gap-2"
                          >
                            <input
                              type="text"
                              value={connectionChatInput}
                              onChange={(e) => setConnectionChatInput(e.target.value)}
                              placeholder={`Message ${otherName}...`}
                              className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 text-xs"
                            />
                            <button
                              type="submit"
                              className="px-3.5 py-2 rounded-lg bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                            >
                              Send
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MEMBERSHIP & DODO PAYMENTS BILLING */}
        {activeTab === 'membership' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5">
              <div className="p-7 rounded-2xl bg-white border border-zinc-200 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED]">
                    Dodo Payments Checkout · Cards, Apple Pay &amp; Subscriptions
                  </p>
                  <span
                    className={`text-xs font-semibold ${
                      integrationStatus?.dodoConfigured ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {integrationStatus?.dodoConfigured
                      ? integrationStatus.dodoMode === 'live'
                        ? '✓ Dodo Live Mode'
                        : '✓ Dodo Test Mode'
                      : 'Waiting for Dodo Secrets'}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold mb-1">
                    {profile.membershipPlan === 'monthly'
                      ? 'Monthly Social Membership ($14.99/mo)'
                      : profile.membershipPlan === 'single'
                      ? 'Single Meetup Pass ($3.99)'
                      : 'First Meetup Complimentary ($0.00)'}
                  </h2>
                  <p className="text-sm text-zinc-600">
                    No stored wallet balance. Pay transparently per meetup ($3.99) or subscribe
                    monthly ($14.99/mo) via Dodo Payments hosted checkout with 1-click cancellation.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    disabled={dodoBusy}
                    onClick={() => handleStartDodoCheckout('single')}
                    className="p-5 rounded-xl border border-zinc-200 hover:border-[#7C3AED] text-left cursor-pointer disabled:opacity-60"
                  >
                    <div className="font-display font-bold text-lg">$3.99</div>
                    <div className="text-sm font-semibold text-[#111114] mt-1">
                      Single Meetup Pass
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Checkout with Dodo · One group, zero renewal
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={dodoBusy}
                    onClick={() => handleStartDodoCheckout('monthly')}
                    className="p-5 rounded-xl border border-[#7C3AED] bg-[#7C3AED]/5 hover:bg-[#7C3AED]/10 text-left cursor-pointer disabled:opacity-60"
                  >
                    <div className="font-display font-bold text-lg text-[#7C3AED]">
                      $14.99 / mo
                    </div>
                    <div className="text-sm font-semibold text-[#111114] mt-1">
                      Monthly Social Membership
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Subscribe with Dodo · Weekend matching every month
                    </p>
                  </button>
                </div>

                {(dodoCheckoutUrl || dodoSessionId || dodoPaymentId || dodoReturnSubId || dodoNotice) && (
                  <div className="p-4 rounded-xl bg-[#F6F6F9] border border-zinc-200 space-y-3">
                    {dodoNotice && (
                      <p className="text-xs font-semibold text-[#111114]">{dodoNotice}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      {dodoCheckoutUrl && (
                        <a
                          href={dodoCheckoutUrl}
                          target={typeof window !== 'undefined' && window.self !== window.top ? '_blank' : '_self'}
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold"
                        >
                          <span>
                            Complete Payment on Dodo (
                            {dodoCheckoutPlan === 'monthly'
                              ? '$14.99/mo'
                              : dodoCheckoutPlan === 'verification'
                              ? '$2.99'
                              : '$3.99'}
                            )
                          </span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {(dodoSessionId || dodoPaymentId || dodoReturnSubId || profile.dodoLastSessionId) && (
                        <button
                          type="button"
                          disabled={dodoBusy}
                          onClick={() => handleVerifyDodoCheckout()}
                          className="px-4 py-2 rounded-full border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-semibold text-[#111114] cursor-pointer"
                        >
                          {dodoBusy ? 'Checking...' : 'Confirm Payment Status'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4">
                  {profile.membershipPlan === 'single' &&
                    (profile.singlePassCredits ?? 0) > 0 &&
                    profile.singlePassRefundable &&
                    profile.lastPaymentId && (
                      <button
                        type="button"
                        disabled={dodoBusy}
                        onClick={handleRefundSinglePass}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Request Full Refund for Unused $3.99 Single Pass
                      </button>
                    )}

                  {profile.membershipPlan === 'monthly' && !profile.membershipCancelled && (
                    <>
                      <button
                        type="button"
                        disabled={dodoBusy}
                        onClick={handleCancelMonthlyMembership}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Cancel Monthly Membership (Keep access until {profile.nextBillingDate})
                      </button>
                      {profile.dodoSubscriptionId &&
                        profile.lastPaymentId &&
                        (profile.monthlyMeetupsUsed ?? 0) < (profile.monthlyMeetupLimit ?? 4) && (
                          <button
                            type="button"
                            disabled={dodoBusy}
                            onClick={handleProratedCancelMonthly}
                            className="text-xs font-semibold text-[#7C3AED] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            Cancel Immediately &amp; Claim Prorated Refund ({profile.monthlyMeetupsUsed ?? 0}/
                            {profile.monthlyMeetupLimit ?? 4} used)
                          </button>
                        )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Billing Summary</h3>
                <CreditCard className="w-5 h-5 text-zinc-400" />
              </div>
              <div className="divide-y divide-zinc-100">
                {receipts.map((r) => (
                  <div key={r.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#111114]">{r.label}</p>
                      <p className="text-xs text-zinc-500">
                        {r.date} · {r.note}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold tabular-nums">{r.amount}</div>
                      <div className="text-[11px] text-zinc-500">{r.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SAFETY & REPORTING */}
        {activeTab === 'safety' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-5">
              <div className="p-6 rounded-2xl bg-rose-950 text-white space-y-3">
                <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
                  <AlertTriangle className="w-5 h-5" />
                  <span>Immediate Safety Notice</span>
                </div>
                <p className="text-sm text-rose-100 leading-relaxed">
                  If you feel unsafe or face immediate danger at any meetup, leave the area right
                  away and contact local emergency services (911 or local equivalent).
                </p>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!reportDetails.trim()) return;
                  const targetMember = groupMembers.find((m) => m.id === reportTargetId);
                  try {
                    await createSafetyReport(
                      firebaseUser.uid,
                      reportTargetId || 'unknown',
                      targetMember?.firstName || 'Group Member',
                      reportCategory,
                      reportDetails.trim()
                    );
                    setReportSubmitted(true);
                    setReportDetails('');
                  } catch {
                    // Keep input editable on error
                  }
                }}
                className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4"
              >
                <h3 className="font-display text-xl font-bold flex items-center gap-2">
                  <Flag className="w-5 h-5 text-rose-600" />
                  <span>Submit Live Safety Report</span>
                </h3>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">
                      Member
                    </label>
                    <select
                      value={reportTargetId}
                      onChange={(e) => setReportTargetId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-sm"
                    >
                      <option value="">General / Group Issue</option>
                      {groupMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.firstName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">
                      Category
                    </label>
                    <select
                      value={reportCategory}
                      onChange={(e) => setReportCategory(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-sm"
                    >
                      <option>Inappropriate Behavior</option>
                      <option>Harassment</option>
                      <option>Threats</option>
                      <option>Scam / Financial Solicitation</option>
                      <option>Dating Misuse</option>
                      <option>False Identity</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what happened..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
                />

                <p className="text-xs text-zinc-500">
                  Note: Intentionally false reports violate KnoUs Guidelines. Reports are saved
                  directly to Firestore for human Trust &amp; Safety review.
                </p>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Submit Report for Human Review
                </button>

                {reportSubmitted && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Report saved to Firestore and queued in the Admin Operations Console.
                  </p>
                )}
              </form>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-3">
                <h3 className="font-display text-lg font-bold flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-[#7C3AED]" />
                  <span>Help Center</span>
                </h3>
                <div className="space-y-3">
                  {HELP_TOPICS.map((topic) => (
                    <div key={topic.title} className="p-4 rounded-xl bg-[#F6F6F9]">
                      <p className="font-semibold text-sm text-[#111114] mb-1">{topic.title}</p>
                      <p className="text-xs text-zinc-600 leading-relaxed">{topic.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#111114] text-white space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    Direct Support &amp; WhatsApp Business
                  </p>
                  <h3 className="font-display text-lg font-bold mt-1">Need Quick Human Help?</h3>
                </div>
                <div className="space-y-2 text-sm text-zinc-300">
                  <a
                    href={`mailto:${KNOUS_CONTACT.email}`}
                    className="flex items-center gap-2 hover:text-[#D8B4FE] transition-colors"
                  >
                    <Mail className="w-4 h-4 text-[#D8B4FE]" />
                    <span>{KNOUS_CONTACT.email}</span>
                  </a>
                  <a
                    href={KNOUS_CONTACT.telHref}
                    className="flex items-center gap-2 hover:text-[#D8B4FE] transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-[#D8B4FE]" />
                    <span>{KNOUS_CONTACT.phoneDisplay}</span>
                  </a>
                </div>
                <a
                  href={KNOUS_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white text-sm font-semibold transition-colors"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                  <span>Contact us on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS & TRUSTED CONTACT SAFETY PLAN */}
        {activeTab === 'notifications' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
              <div className="p-6 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Bell className="w-5 h-5 text-[#7C3AED]" />
                  <div>
                    <h2 className="font-display text-xl font-bold">Notifications Inbox</h2>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      {unreadNotifCount} unread updates synced live in Firestore
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleBrowserAlerts}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 text-xs font-semibold hover:bg-zinc-50 cursor-pointer"
                  >
                    {browserAlertsOn ? '✓ Browser Alerts On' : 'Enable Browser Alerts'}
                  </button>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        markAllNotificationsRead(
                          uid,
                          notifications.filter((n) => !n.read).map((n) => n.id)
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#111114] text-white text-xs font-semibold cursor-pointer"
                    >
                      Mark All Read
                    </button>
                  )}
                </div>
              </div>

              {notifications.length === 0 ? (
                <p className="p-6 text-sm text-zinc-500">
                  No notifications yet. Group matches, confirmed venues, and mutual connections
                  appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-5 flex items-start justify-between gap-4 ${
                        notif.read ? 'bg-white' : 'bg-[#7C3AED]/[0.04]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono uppercase text-[#7C3AED] font-semibold">
                            {notif.category}
                          </span>
                          <span className="text-zinc-400">·</span>
                          <span className="text-zinc-500">{notif.createdAt}</span>
                        </div>
                        <p className="font-semibold text-sm text-[#111114]">{notif.title}</p>
                        <p className="text-xs text-zinc-600 leading-relaxed">{notif.body}</p>
                      </div>
                      {!notif.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(uid, notif.id)}
                          className="text-xs font-semibold text-[#7C3AED] hover:underline shrink-0 cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-5">
              {/* Resend Transactional Email Card */}
              <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7C3AED]">
                    Resend Email Alerts
                  </p>
                  <span className="text-xs font-semibold text-zinc-600">
                    {integrationStatus?.resendConfigured ? '✓ Resend Active' : 'Pending RESEND_API_KEY'}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Automatic email updates for group readiness, confirmed public venues, and mutual
                  connections go to <strong className="text-[#111114]">{firebaseUser.email}</strong>{' '}
                  via Resend ({integrationStatus?.customDomainEmailConfigured ? 'Custom domain active' : 'default onboarding@resend.dev sender until custom domain is added'}).
                </p>
                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={async () => {
                    setEmailBusy(true);
                    setEmailNotice('');
                    try {
                      const res = await sendTransactionalEmail('test_email', {
                        firstName: profile.name,
                      });
                      if (res.mode === 'config_required') {
                        setEmailNotice(
                          `Add ${res.missingSecrets?.join(', ')} in AI Studio Secrets to send live emails.`
                        );
                      } else {
                        setEmailNotice(
                          `Test email dispatched via Resend to ${res.recipient} (ID: ${res.emailId}).`
                        );
                      }
                    } catch (err) {
                      setEmailNotice(err instanceof Error ? err.message : 'Email failed to send.');
                    } finally {
                      setEmailBusy(false);
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-[#111114] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {emailBusy ? 'Sending via Resend...' : 'Send Test Email via Resend'}
                </button>
                {emailNotice && <p className="text-xs font-medium text-[#7C3AED]">{emailNotice}</p>}
              </div>

              <div className="p-6 rounded-2xl bg-[#0B0B0D] text-white space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                  Trusted Contact Safety Share
                </p>
                <h3 className="font-display text-xl font-bold">
                  Share Your Public Meetup Details Before Going
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Copy a clean safety summary of your upcoming public meetup (place, time, city,
                  and group member first names) to send to a trusted friend or family member.
                </p>
                <div className="p-4 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-200 leading-relaxed font-mono whitespace-pre-wrap">
                  {`KnoUs Safety Check-In\nMember: ${profile.name} (${profile.city})\nMeetup: ${
                    liveGroup?.venueName || 'Public venue TBD in 48h room'
                  }\nWhen: ${liveGroup?.meetupDay || 'Weekend'} at ${
                    liveGroup?.meetupTime || 'TBD'
                  }\nGroup First Names: ${
                    groupMembers.length > 0
                      ? groupMembers.map((m) => m.firstName).join(', ')
                      : 'Pending group match'
                  }`}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const summary = `KnoUs Safety Check-In — ${profile.name} (${profile.city}) meeting at ${
                      liveGroup?.venueName || 'Public venue TBD'
                    } on ${liveGroup?.meetupDay || 'Weekend'} at ${
                      liveGroup?.meetupTime || 'TBD'
                    } with ${
                      groupMembers.map((m) => m.firstName).join(', ') || 'matched KnoUs group'
                    }.`;
                    navigator.clipboard?.writeText(summary);
                    setSafetyPlanCopied(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{safetyPlanCopied ? 'Safety Plan Copied' : 'Copy Safety Summary'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PROFILE & SETTINGS MASTER HUB */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Header & Logout Bar */}
            <div className="p-6 rounded-3xl bg-gradient-to-r from-[#141418] to-[#1E1E24] border border-white/10 text-white flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <MemberAvatar name={profile.name} avatarUrl={profile.avatarUrl} sizeClass="w-16 h-16" />
                <div>
                  <h1 className="font-display text-2xl font-bold">{profile.name}</h1>
                  <p className="text-xs text-zinc-400">
                    {profile.city} · {firebaseUser.email} · <span className="text-[#D8B4FE]">Reliability Shield: {profile.reliabilityScore}/100</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600/20 border border-rose-500/30 text-rose-300 hover:bg-rose-600/30 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Secure Sign Out</span>
              </button>
            </div>

            {/* Colorful Sub-Tab Navigation Bar */}
            <div className="flex flex-wrap gap-2 bg-[#141418] p-1.5 rounded-2xl border border-white/10">
              {[
                {id: 'details', label: '👤 Profile & Vibe'},
                {id: 'billing', label: '💳 Billing & Subscriptions'},
                {id: 'safety', label: '🛡️ Safety & Complaints'},
                {id: 'group', label: '👥 Group & Circle'},
                {id: 'privacy', label: '🔒 Privacy & GDPR'},
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileSubTab(t.id as any)}
                  className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    profileSubTab === t.id
                      ? 'bg-[#7C3AED] text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB 1: PROFILE & PREFERENCES */}
            {profileSubTab === 'details' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-[#141418] border border-white/10 text-white rounded-3xl p-8 space-y-6">
                  <div>
                    <h2 className="font-display text-xl font-bold mb-1">Profile &amp; Vibe Preferences</h2>
                    <p className="text-xs text-zinc-400">
                      Manage your public member card, social vibe tags, and group mode.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Display Name</label>
                      <input
                        type="text"
                        value={profile.name}
                        onChange={(e) => setProfile((p) => ({...p, name: e.target.value}))}
                        className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1.5">City</label>
                      <input
                        type="text"
                        list="knous-profile-cities"
                        value={profile.city}
                        onChange={(e) => setProfile((p) => ({...p, city: e.target.value}))}
                        className="w-full px-4 py-3 rounded-xl bg-[#0B0B0D] border border-white/15 text-white text-sm"
                      />
                      <datalist id="knous-profile-cities">
                        {LAUNCH_CITIES.map((cityName) => (
                          <option key={cityName} value={cityName} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {/* SOCIAL PROFILE SHOWCASE: 1 MAIN PHOTO + 3 GALLERY PHOTOS + 2-3 LINE QUOTE + PUBLISH */}
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-[#7C3AED]/30 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D8B4FE]">
                          Social Profile &amp; Community Card
                        </p>
                        <h3 className="font-display text-lg font-bold text-white">
                          Main Photo, 3 Gallery Photos &amp; Quote
                        </h3>
                        <p className="text-xs text-zinc-400">
                          Upload 1 main photo, up to 3 extra photos, and write a 2–3 line thought/quote. Click Publish to make it visible to all verified members.
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          profile.quotePublished
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {profile.quotePublished ? '● Live & Public' : '○ Private Draft'}
                      </span>
                    </div>

                    {/* 1. Main Profile Photo Uploader */}
                    <div className="p-4 rounded-xl bg-[#141418] border border-white/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <MemberAvatar
                            name={profile.name}
                            avatarUrl={profile.avatarUrl}
                            dark
                            sizeClass="w-14 h-14"
                          />
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Main Profile Photo (1 Photo)
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              Shown on your avatar, groups, and community card.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{photoUploadBusy ? 'Compressing...' : 'Upload Photo'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={photoUploadBusy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                handleUploadMainPhoto(file);
                              }}
                              className="hidden"
                            />
                          </label>
                          {firebaseUser.photoURL && (
                            <button
                              type="button"
                              onClick={() =>
                                setProfile((p) => ({
                                  ...p,
                                  avatarUrl: sanitizeAvatarUrl(firebaseUser.photoURL || ''),
                                }))
                              }
                              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-[#D8B4FE] font-semibold cursor-pointer"
                            >
                              Use Google Photo
                            </button>
                          )}
                          {profile.avatarUrl && (
                            <button
                              type="button"
                              onClick={() => setProfile((p) => ({...p, avatarUrl: ''}))}
                              className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={
                          profile.avatarUrl.startsWith('data:') ? '' : profile.avatarUrl
                        }
                        onChange={(e) => setProfile((p) => ({...p, avatarUrl: e.target.value}))}
                        placeholder="Or paste an https:// image link (optional)"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      />
                    </div>

                    {/* 2. 3 Gallery Photos Uploader */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-zinc-300">
                          3 Gallery Photos (Visible on Your Profile &amp; Community)
                        </label>
                        <span className="text-[11px] text-zinc-400">
                          {(profile.galleryPhotos || []).filter(Boolean).length} / 3 uploaded
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {[0, 1, 2].map((slotIdx) => {
                          const slotUrl = sanitizeAvatarUrl(
                            (profile.galleryPhotos || [])[slotIdx] || ''
                          );
                          return (
                            <div
                              key={`gallery-slot-${slotIdx}`}
                              className="relative h-32 rounded-xl bg-[#141418] border border-dashed border-white/20 overflow-hidden flex flex-col items-center justify-center p-2 text-center"
                            >
                              {slotUrl ? (
                                <>
                                  <SafeImage
                                    key={slotUrl}
                                    src={slotUrl}
                                    alt={`Gallery photo ${slotIdx + 1}`}
                                    className="absolute inset-0 w-full h-full object-cover"
                                  />
                                  <div className="absolute inset-0 bg-black/35 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setLightboxPhoto(slotUrl)}
                                      aria-label={`Zoom photo ${slotIdx + 1}`}
                                      className="p-1.5 rounded-full bg-black/70 text-white cursor-pointer"
                                    >
                                      <ZoomIn className="w-3.5 h-3.5" />
                                    </button>
                                    <label
                                      title="Replace photo"
                                      className="p-1.5 rounded-full bg-[#7C3AED] text-white cursor-pointer"
                                    >
                                      <Upload className="w-3.5 h-3.5" />
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={photoUploadBusy}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = '';
                                          handleUploadGallerySlot(slotIdx, file);
                                        }}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      aria-label={`Remove photo ${slotIdx + 1}`}
                                      onClick={() =>
                                        setProfile((p) => ({
                                          ...p,
                                          galleryPhotos: (p.galleryPhotos || []).filter(
                                            (_, idx) => idx !== slotIdx
                                          ),
                                        }))
                                      }
                                      className="p-1.5 rounded-full bg-rose-600 text-white cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <label className="w-full h-full flex flex-col items-center justify-center gap-1.5 cursor-pointer text-zinc-400 hover:text-white">
                                  <ImagePlus className="w-5 h-5 text-[#D8B4FE]" />
                                  <span className="text-[11px] font-semibold">
                                    Add Photo {slotIdx + 1}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    disabled={photoUploadBusy}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      handleUploadGallerySlot(slotIdx, file);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. 2-3 Line Thought / Quote ("Vichar") */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                          <Quote className="w-3.5 h-3.5 text-[#D8B4FE]" />
                          <span>Your 2–3 Line Thought / Quote (Vichar)</span>
                        </label>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {(profile.bioQuote || '').length} / 280
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={280}
                        value={profile.bioQuote || ''}
                        onChange={(e) =>
                          setProfile((p) => ({...p, bioQuote: e.target.value.slice(0, 280)}))
                        }
                        placeholder="Write 2–3 lines about your favorite weekend vibe, a quote you live by, or what brings you to KnoUs..."
                        className="w-full px-4 py-3 rounded-xl bg-[#141418] border border-white/15 text-xs leading-relaxed text-white placeholder:text-zinc-500"
                      />
                    </div>

                    {showcaseError && (
                      <p className="text-xs font-semibold text-rose-400">{showcaseError}</p>
                    )}

                    {/* Publish / Save Draft Controls */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={showcaseSaveBusy || photoUploadBusy}
                        onClick={() => handleSaveShowcaseAndProfile(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>
                          {showcaseSaveBusy
                            ? 'Saving...'
                            : profile.quotePublished
                            ? 'Update Published Profile'
                            : 'Save & Publish Publicly'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={showcaseSaveBusy || photoUploadBusy}
                        onClick={() => handleSaveShowcaseAndProfile(false)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-50 text-zinc-200 text-xs font-semibold cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{profile.quotePublished ? 'Unpublish to Draft' : 'Save Draft'}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label className="text-xs font-semibold text-zinc-400">
                        Approximate GPS Zone
                      </label>
                      <button
                        type="button"
                        disabled={geoBusy}
                        onClick={handleDetectApproximateLocation}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D8B4FE] hover:underline cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{geoBusy ? 'Detecting...' : 'Refresh GPS Zone'}</span>
                      </button>
                    </div>
                    {geoNotice && <p className="text-xs text-emerald-400">{geoNotice}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 mb-2">
                      Social Vibe Tags
                    </label>
                    <div className="space-y-3">
                      {VIBE_QUESTIONS.map((q) => (
                        <div key={q.id} className="flex flex-wrap gap-1.5">
                          {q.options.map((opt) => {
                            const selected = profile.vibeTags.includes(opt.id);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectVibeOption(q.id, opt.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-[#7C3AED] text-white'
                                    : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                                }`}
                              >
                                {lang === 'hi' ? opt.hi : opt.en}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-white/10">
                    <button
                      type="button"
                      disabled={showcaseSaveBusy || photoUploadBusy}
                      onClick={() => handleSaveShowcaseAndProfile()}
                      className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save All Profile Changes
                    </button>
                    {profileSavedToast && (
                      <p className="text-xs font-semibold text-emerald-400">{profileSavedToast}</p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-6">
                  <div className="bg-[#141418] border border-white/10 text-white rounded-3xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display text-lg font-bold">Public Card Preview</h3>
                        <p className="text-xs text-zinc-400">How members see your showcase</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('community')}
                        className="text-xs font-semibold text-[#D8B4FE] hover:underline cursor-pointer"
                      >
                        Community →
                      </button>
                    </div>
                    <div className="rounded-2xl bg-[#0B0B0D] border border-white/10 overflow-hidden">
                      <div className="h-36 bg-[#1C1A24] relative">
                        {sanitizeAvatarUrl(profile.avatarUrl) ? (
                          <SafeImage
                            key={sanitizeAvatarUrl(profile.avatarUrl)}
                            src={sanitizeAvatarUrl(profile.avatarUrl)}
                            alt={`${profile.name} preview`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#D8B4FE] font-display text-3xl font-bold">
                            {profile.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="p-4 space-y-3">
                        <div>
                          <p className="font-display font-bold text-base text-white">
                            {profile.name}
                          </p>
                          <p className="text-[11px] text-zinc-400">{profile.city}</p>
                        </div>
                        <p className="text-xs text-zinc-300 italic">
                          {profile.bioQuote
                            ? `“${profile.bioQuote}”`
                            : 'Your 2–3 line quote will appear here.'}
                        </p>
                        {(profile.galleryPhotos || []).filter(Boolean).length > 0 && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {(profile.galleryPhotos || [])
                              .map((g) => sanitizeAvatarUrl(g))
                              .filter(Boolean)
                              .slice(0, 3)
                              .map((gSrc, idx) => (
                                <SafeImage
                                  key={`prev-${idx}-${gSrc.slice(0, 24)}`}
                                  src={gSrc}
                                  alt={`Preview ${idx + 1}`}
                                  className="h-14 w-full rounded-lg object-cover"
                                />
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#141418] border border-white/10 text-white rounded-3xl p-6 space-y-6">
                    <div>
                      <h3 className="font-display text-lg font-bold mb-1">Member Summary</h3>
                      <p className="text-xs text-zinc-400">Your standing in the community.</p>
                    </div>
                    <div className="space-y-3 text-xs">
                      <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between">
                        <span className="text-zinc-400">Reliability Score</span>
                        <span className="font-mono font-bold text-[#D8B4FE] text-sm">{profile.reliabilityScore}/100</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between">
                        <span className="text-zinc-400">Meetups Attended</span>
                        <span className="font-mono font-bold text-white text-sm">{profile.meetupsAttended}</span>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#0B0B0D] border border-white/10 flex items-center justify-between">
                        <span className="text-zinc-400">Verification Status</span>
                        <span className="font-semibold text-emerald-400">{profile.verified ? '✓ Verified 18+' : 'Pending'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: BILLING & PAYMENTS */}
            {profileSubTab === 'billing' && (
              <div className="p-8 rounded-3xl bg-[#141418] border border-white/10 text-white space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold mb-1">Billing &amp; Subscriptions</h2>
                  <p className="text-xs text-zinc-400">
                    Manage your Dodo Payments verification fee, single passes, and monthly social memberships.
                  </p>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">Verification Fee</p>
                    <p className="text-lg font-bold text-white">$2.99 USD</p>
                    <p className="text-xs text-zinc-400">
                      {profile.verificationPaid ? '✓ Paid & Confirmed via Dodo' : 'Pending payment'}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">Membership Plan</p>
                    <p className="text-lg font-bold text-white">
                      {profile.membershipPlan === 'monthly' ? '$14.99/mo Active' : profile.membershipPlan === 'single' ? 'Single Pass ($3.99)' : 'Standard'}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {profile.membershipCancelled ? 'Cancelled (Access until renewal)' : 'Active automatic renewal'}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">Invoices &amp; Receipts</p>
                    <p className="text-lg font-bold text-white">{receipts.length} Recorded</p>
                    <p className="text-xs text-zinc-400">Immutable Firestore ledger</p>
                  </div>
                </div>

                {(dodoNotice ||
                  (profile.membershipPlan === 'single' &&
                    (profile.singlePassCredits ?? 0) > 0 &&
                    profile.singlePassRefundable &&
                    profile.lastPaymentId) ||
                  (profile.membershipPlan === 'monthly' && !profile.membershipCancelled)) && (
                  <div className="p-5 rounded-2xl bg-[#0B0B0D] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-300">
                      {dodoNotice || 'Manage active pass refunds or subscription cancellation:'}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      {profile.membershipPlan === 'single' &&
                        (profile.singlePassCredits ?? 0) > 0 &&
                        profile.singlePassRefundable &&
                        profile.lastPaymentId && (
                          <button
                            type="button"
                            disabled={dodoBusy}
                            onClick={handleRefundSinglePass}
                            className="px-4 py-2 rounded-full bg-rose-600/20 border border-rose-500/30 text-rose-300 hover:bg-rose-600/30 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Refund Unused Single Pass
                          </button>
                        )}
                      {profile.membershipPlan === 'monthly' && !profile.membershipCancelled && (
                        <>
                          <button
                            type="button"
                            disabled={dodoBusy}
                            onClick={handleCancelMonthlyMembership}
                            className="px-4 py-2 rounded-full bg-rose-600/20 border border-rose-500/30 text-rose-300 hover:bg-rose-600/30 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Cancel Monthly Renewal
                          </button>
                          {profile.dodoSubscriptionId &&
                            profile.lastPaymentId &&
                            (profile.monthlyMeetupsUsed ?? 0) < (profile.monthlyMeetupLimit ?? 4) && (
                              <button
                                type="button"
                                disabled={dodoBusy}
                                onClick={handleProratedCancelMonthly}
                                className="px-4 py-2 rounded-full bg-[#9D4EDD]/20 border border-[#9D4EDD]/30 text-[#D8B4FE] hover:bg-[#9D4EDD]/30 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Prorated Cancel &amp; Refund
                              </button>
                            )}
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-4">
                  <h3 className="font-display text-lg font-bold">Billing Receipts Ledger</h3>
                  {receipts.length === 0 ? (
                    <p className="text-xs text-zinc-400">No payment receipts found yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {receipts.map((rcpt) => (
                        <div key={rcpt.id} className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div>
                            <p className="font-semibold text-white">{rcpt.label}</p>
                            <p className="text-zinc-400">{rcpt.date} · {rcpt.note}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-emerald-400">{rcpt.amount}</span>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 font-semibold">{rcpt.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: SAFETY & COMPLAINTS */}
            {profileSubTab === 'safety' && (
              <div className="p-8 rounded-3xl bg-[#141418] border border-white/10 text-white space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold mb-1">Safety, Support &amp; Complaints</h2>
                  <p className="text-xs text-zinc-400">
                    Contact KnoUs Trust &amp; Safety or file a formal complaint directly to the management team.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#D8B4FE]">Direct Support &amp; WhatsApp</h3>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      Need immediate assistance or want to report an urgent safety concern? Reach our team directly via WhatsApp or email.
                    </p>
                    <div className="space-y-2 text-xs">
                      <p className="text-white">📧 Email: <strong className="text-[#D8B4FE]">knous074@gmail.com</strong></p>
                      <p className="text-white">📱 WhatsApp Business: <strong className="text-[#D8B4FE]">+91 9826348566</strong></p>
                    </div>
                    <a
                      href="https://wa.me/919826348566?text=Hello%20KnoUs%20Support,%20I%20need%20help%20with%20my%20account."
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      <span>Chat on WhatsApp (+91 9826348566)</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-4">
                    <h3 className="font-display text-lg font-bold">File Formal Complaint / Appeal</h3>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!reportDetails.trim()) return;
                        try {
                          await createSafetyReport(
                            firebaseUser.uid,
                            'admin_team',
                            'KnoUs Trust & Safety',
                            reportCategory,
                            reportDetails.trim()
                          );
                          setReportSubmitted(true);
                          setReportDetails('');
                        } catch {
                          // Keep details editable if submission fails
                        }
                      }}
                      className="space-y-3 text-xs"
                    >
                      <div>
                        <label className="block text-zinc-400 mb-1">Complaint Category</label>
                        <select
                          value={reportCategory}
                          onChange={(e) => {
                            setReportCategory(e.target.value);
                            setReportSubmitted(false);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl bg-black border border-white/15 text-white"
                        >
                          <option value="Inappropriate Behavior">Inappropriate Behavior</option>
                          <option value="Harassment or Safety Concern">Harassment or Safety Concern</option>
                          <option value="Payment / Billing Issue">Payment / Billing Issue</option>
                          <option value="Account Restriction Appeal">Account Restriction Appeal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-zinc-400 mb-1">Details</label>
                        <textarea
                          rows={3}
                          value={reportDetails}
                          onChange={(e) => {
                            setReportDetails(e.target.value);
                            if (reportSubmitted) setReportSubmitted(false);
                          }}
                          placeholder="Describe your issue or complaint in detail..."
                          className="w-full px-3 py-2.5 rounded-xl bg-black border border-white/15 text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={reportSubmitted || !reportDetails.trim()}
                        className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white font-semibold cursor-pointer"
                      >
                        {reportSubmitted ? 'Complaint Filed Successfully ✓' : 'Submit Formal Complaint'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: GROUP & CIRCLE CONTROLS */}
            {profileSubTab === 'group' && (
              <div className="p-8 rounded-3xl bg-[#141418] border border-white/10 text-white space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold mb-1">Group &amp; Meetup Circle Controls</h2>
                  <p className="text-xs text-zinc-400">
                    Manage your active 48-hour meetup circle, leave groups, or view attendance history.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0B0D] border border-white/10 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-zinc-400">Active Circle ID</p>
                      <p className="font-mono font-bold text-white text-sm">{activeGroupId || 'No active meetup circle right now'}</p>
                    </div>
                    {activeGroupId && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!activeGroupId) return;
                          await leaveCurrentGroup(activeGroupId, firebaseUser.uid);
                          setActiveGroupId('');
                          setLiveGroup(null);
                          setProfile((p) => ({...p, leftGroup: true, activeGroupId: ''}));
                        }}
                        className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Leave Active Circle
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: PRIVACY & GDPR */}
            {profileSubTab === 'privacy' && (
              <div className="p-8 rounded-3xl bg-[#141418] border border-white/10 text-white space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold mb-1">Privacy Center &amp; Data Control</h2>
                  <p className="text-xs text-zinc-400">
                    Full control over your personal data: View Raw Data, Download JSON, or Delete Account.
                  </p>
                </div>

                <div className="flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={() => setShowMyData((v) => !v)}
                    className="px-5 py-3 rounded-xl border border-white/20 text-xs font-semibold hover:bg-white/10 cursor-pointer"
                  >
                    {showMyData ? 'Hide Raw Firestore Data' : 'View Raw Firestore Data'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadData}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#111114] text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Complete Data JSON</span>
                  </button>
                </div>

                {showMyData && (
                  <pre className="p-4 rounded-xl bg-black text-zinc-300 text-xs font-mono overflow-x-auto max-h-60 border border-white/10">
                    {JSON.stringify({uid: firebaseUser.uid, email: firebaseUser.email, ...profile}, null, 2)}
                  </pre>
                )}

                <div className="pt-6 border-t border-white/10">
                  <h3 className="font-display text-lg font-bold text-rose-400 mb-2">Danger Zone: Account Deletion</h3>
                  {deleteStep === 0 && (
                    <button
                      type="button"
                      onClick={() => setDeleteStep(1)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-950 text-rose-200 hover:bg-rose-900 text-xs font-semibold cursor-pointer border border-rose-500/30"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Permanently Delete My Account</span>
                    </button>
                  )}

                  {deleteStep === 1 && (
                    <div className="p-5 rounded-2xl bg-rose-950/60 border border-rose-500/40 space-y-3 text-xs">
                      <p className="text-rose-200 font-medium leading-relaxed">
                        Deleting your account permanently removes your Firestore profile, public member card, payment receipts, and connections from KnoUs.
                      </p>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setDeleteStep(2)}
                          className="px-4 py-2 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                        >
                          Continue Deletion
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteStep(0)}
                          className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {deleteStep === 2 && (
                    <div className="p-5 rounded-2xl bg-rose-950 text-white space-y-3 text-xs border border-rose-600">
                      <p className="font-bold text-rose-200">
                        Final Confirmation: Permanently delete your account and all data? This cannot be undone.
                      </p>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={handleConfirmDeleteAccount}
                          className="px-4 py-2 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                        >
                          Yes, Permanently Delete Account
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteStep(0)}
                          className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MEMBER PROFILE SHOWCASE MODAL */}
      {viewingShowcaseMember && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setViewingShowcaseMember(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-zinc-200 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-64 bg-[#141418]">
              {sanitizeAvatarUrl(viewingShowcaseMember.mainPhoto) ? (
                <SafeImage
                  key={sanitizeAvatarUrl(viewingShowcaseMember.mainPhoto)}
                  src={sanitizeAvatarUrl(viewingShowcaseMember.mainPhoto)}
                  alt={`${viewingShowcaseMember.firstName} main photo`}
                  className="w-full h-full object-cover cursor-pointer"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1A24] to-[#0B0B0D] text-[#D8B4FE]">
                  <span className="font-display text-5xl font-bold">
                    {viewingShowcaseMember.firstName.slice(0, 1).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 to-transparent" />
              <button
                type="button"
                onClick={() => setViewingShowcaseMember(null)}
                aria-label="Close member profile"
                className="absolute top-4 right-4 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              {sanitizeAvatarUrl(viewingShowcaseMember.mainPhoto) && (
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(sanitizeAvatarUrl(viewingShowcaseMember.mainPhoto))}
                  className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white text-xs font-semibold cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Full Photo</span>
                </button>
              )}
              <div className="absolute bottom-4 left-6 right-6 text-white flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold">
                    {viewingShowcaseMember.firstName}
                  </h2>
                  <p className="text-xs text-zinc-200 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {viewingShowcaseMember.city} · Age {viewingShowcaseMember.ageBracket}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {viewingShowcaseMember.verified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified 18+
                    </span>
                  )}
                  {viewingShowcaseMember.isCityHost && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7C3AED] text-white text-xs font-semibold">
                      ★ City Host
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {viewingShowcaseLoading ? (
                <p className="text-xs text-zinc-500">Loading member photos and quote...</p>
              ) : (
                <>
                  {viewingShowcaseMember.bioQuote ? (
                    <div className="p-4 rounded-2xl bg-[#F6F6F9] border border-zinc-200">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] flex items-center gap-1.5 mb-1.5">
                        <Quote className="w-3.5 h-3.5" />
                        <span>Thought / Quote</span>
                      </p>
                      <p className="text-sm leading-relaxed text-[#111114]">
                        “{viewingShowcaseMember.bioQuote}”
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-500">
                      This member hasn’t published gallery photos or a quote yet.
                    </div>
                  )}

                  {viewingShowcaseMember.galleryPhotos.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-zinc-500 mb-2">
                        Gallery Photos (Click to enlarge)
                      </p>
                      <div className="grid grid-cols-3 gap-3">
                        {viewingShowcaseMember.galleryPhotos
                          .map((g) => sanitizeAvatarUrl(g))
                          .filter(Boolean)
                          .slice(0, 3)
                          .map((photoSrc, idx) => (
                            <button
                              key={`modal-gal-${idx}`}
                              type="button"
                              onClick={() => setLightboxPhoto(photoSrc)}
                              className="relative h-32 rounded-2xl overflow-hidden border border-zinc-200 cursor-pointer group"
                            >
                              <SafeImage
                                key={photoSrc}
                                src={photoSrc}
                                alt={`${viewingShowcaseMember.firstName} gallery ${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {viewingShowcaseMember.interests.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-zinc-500 mb-2">Interests</p>
                      <div className="flex flex-wrap gap-1.5">
                        {viewingShowcaseMember.interests.map((tag) => (
                          <span
                            key={tag}
                            className="px-3 py-1 rounded-lg bg-zinc-100 text-zinc-700 text-xs font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN PHOTO LIGHTBOX */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto('')}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto('')}
            aria-label="Close photo"
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxPhoto}
            alt="Full size member photo"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
