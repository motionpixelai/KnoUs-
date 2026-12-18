export type AppView = 'website' | 'member' | 'admin';

export type Language = 'en' | 'hi';

export type OnboardingStep =
  | 'welcome'
  | 'account'
  | 'interests'
  | 'vibe'
  | 'preferences'
  | 'location'
  | 'verification'
  | 'verified';

export type MemberTab =
  | 'home'
  | 'community'
  | 'group'
  | 'chat'
  | 'clubs'
  | 'feedback'
  | 'connections'
  | 'membership'
  | 'safety'
  | 'notifications'
  | 'profile';

export type MeetupCheckInState = 'none' | 'checked_in' | 'home_safe';

export interface UserProfile {
  name: string;
  dob: string;
  gender: string;
  city: string;
  language: string;
  avatarUrl: string;
  galleryPhotos?: string[];
  bioQuote?: string;
  quotePublished?: boolean;
  interests: string[];
  vibeTags: string[];
  selectedSlot: string;
  customInterest: string;
  agePreference: string;
  distanceKm: number;
  groupMode: 'mixed' | 'women_only';
  locationGranted: boolean;
  areaLabel: string;
  approxLat: number;
  approxLng: number;
  verified: boolean;
  verificationPaid: boolean;
  verificationMethod: string;
  verificationCountry: string;
  verificationSessionId: string;
  livenessChecked: boolean;
  reliabilityScore: number;
  meetupsAttended: number;
  noShowCount: number;
  isCityHost: boolean;
  referredByCode: string;
  membershipPlan: 'free_first' | 'single' | 'monthly';
  nextBillingDate: string;
  membershipCancelled: boolean;
  dodoSubscriptionId?: string;
  dodoLastSessionId?: string;
  singlePassCredits?: number;
  singlePassRefundable?: boolean;
  monthlyMeetupsUsed?: number;
  monthlyMeetupLimit?: number;
  lastPaymentId?: string;
  lastPaymentPlan?: '' | 'verification' | 'single' | 'monthly';
  refundedAmountLabel?: string;
  showUpStreak?: number;
  vibeCompliments?: string[];
  blockedMemberIds: string[];
  leftGroup: boolean;
  accountStatus?: 'active' | 'restricted' | 'banned';
  activeGroupId?: string;
}

export interface MemberShowcase {
  uid: string;
  firstName: string;
  city: string;
  ageBracket: string;
  verified: boolean;
  isCityHost: boolean;
  interests: string[];
  mainPhoto: string;
  galleryPhotos: string[];
  bioQuote: string;
  isPublished: boolean;
  accountStatus: 'active' | 'restricted' | 'banned';
  updatedAtLabel?: string;
}

export interface MemberPublicProfile {
  uid: string;
  firstName: string;
  ageBracket: string;
  approxAge: number;
  gender: string;
  city: string;
  areaLabel: string;
  approxLat: number;
  approxLng: number;
  language: string;
  avatarUrl: string;
  interests: string[];
  vibeTags: string[];
  selectedSlot?: string;
  groupMode: 'mixed' | 'women_only';
  verified: boolean;
  reliabilityScore?: number;
  meetupsAttended?: number;
  noShowCount?: number;
  isCityHost?: boolean;
  accountStatus: 'active' | 'restricted' | 'banned';
  activeGroupId: string;
  isSeeded?: boolean;
}

export interface GroupMember {
  id: string;
  firstName: string;
  ageBracket: string;
  gender: string;
  avatarUrl: string;
  sharedInterests: string[];
  vibeTags: string[];
  distanceHint: string;
  verified: boolean;
  isCityHost?: boolean;
  mutualInterestLikely: boolean;
  meetupsTogether: number;
  status?: 'active' | 'left';
  meetupCheckIn?: MeetupCheckInState;
}

export interface GroupAttendanceMark {
  id: string;
  groupId: string;
  reporterUid: string;
  targetUid: string;
  targetName: string;
  attended: boolean;
}

export interface SocialGroup {
  id: string;
  title: string;
  city: string;
  groupMode: 'mixed' | 'women_only';
  sharedInterests: string[];
  memberCount: number;
  status: 'active' | 'expired' | 'completed';
  venueType: string;
  venueName: string;
  meetupDay: string;
  meetupTime: string;
  scheduledSlot: string;
  confirmedVenueLink: string;
  meetupConfirmed: boolean;
  createdBy: string;
  expiresAtMs: number;
}

export interface VenueProposal {
  id: string;
  proposerUid: string;
  proposerName: string;
  venueType: string;
  venueName: string;
  areaHint: string;
  mapUrl: string;
  meetupDay: string;
  meetupTime: string;
  voterUids: string[];
}

export interface NearbyVenueCandidate {
  id: string;
  name: string;
  category: string;
  areaHint: string;
  lat: number;
  lng: number;
  mapUrl: string;
  source: 'openstreetmap' | 'directory';
}

export interface TopicClub {
  id: string;
  title: string;
  topic: string;
  description: string;
  city: string;
  scheduleLabel: string;
  groupMode: 'mixed' | 'women_only';
  weekNumber: number;
  totalWeeks: number;
  memberCount: number;
  hostUid: string;
  hostName: string;
  status: 'active' | 'completed';
  isSeeded?: boolean;
}

export interface ClubMember {
  uid: string;
  firstName: string;
  avatarUrl: string;
  isCityHost: boolean;
  role: 'host' | 'member';
}

export interface PartnerVenue {
  id: string;
  name: string;
  category: string;
  city: string;
  areaHint: string;
  perkTitle: string;
  perkDetails: string;
  passCodePrefix: string;
  mapUrl: string;
  active: boolean;
}

export interface ReferralPass {
  code: string;
  creatorUid: string;
  creatorName: string;
  city: string;
  status: 'available' | 'redeemed';
  redeemedByUid: string;
  redeemedByName: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  flaggedWarning?: string;
}

export interface MeetupPlan {
  venueType: string;
  venueName: string;
  day: string;
  time: string;
  confirmed: boolean;
}

export interface PaymentReceipt {
  id: string;
  date: string;
  label: string;
  amount: string;
  status: 'Paid' | 'Complimentary' | 'Active' | 'Cancelled' | 'Refunded';
  note: string;
}

export interface GroupPoll {
  id: string;
  groupId: string;
  creatorUid: string;
  creatorName: string;
  question: string;
  optionA: string;
  optionB: string;
  votesA: string[];
  votesB: string[];
}

export interface UserNotification {
  id: string;
  uid: string;
  title: string;
  body: string;
  category:
    | 'verification'
    | 'group'
    | 'venue'
    | 'connection'
    | 'safety'
    | 'club'
    | 'referral'
    | 'host';
  read: boolean;
  createdAt: string;
}

export interface MutualConnection {
  pairId: string;
  uidA: string;
  uidB: string;
  nameA: string;
  nameB: string;
  sharedInterests: string[];
  meetupsCompleted: number;
  permanentFriend: boolean;
}

export interface SafetyReport {
  id: string;
  reporterUid?: string;
  reportedUid?: string;
  reportedMember: string;
  category: string;
  severity: 'High' | 'Medium';
  status: 'Pending Human Review' | 'Temporary Hold' | 'Resolved' | 'Permanent Ban';
  summary: string;
  createdAt: string;
}

export interface AccountAppeal {
  id: string;
  uid: string;
  email: string;
  firstName: string;
  message: string;
  status: 'Pending Human Review' | 'Approved - Restored' | 'Upheld';
  createdAt: string;
}
