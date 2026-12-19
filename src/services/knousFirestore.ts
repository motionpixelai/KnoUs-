import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {IMAGES, STARTER_CLUB_TEMPLATES, STARTER_PARTNER_PERKS} from '../data/knousData';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import {
  AccountAppeal,
  ChatMessage,
  ClubMember,
  GroupAttendanceMark,
  GroupMember,
  MeetupCheckInState,
  MemberPublicProfile,
  MemberShowcase,
  MutualConnection,
  NearbyVenueCandidate,
  PartnerVenue,
  PaymentReceipt,
  ReferralPass,
  SafetyReport,
  SocialGroup,
  TopicClub,
  UserNotification,
  UserProfile,
  VenueProposal,
} from '../types/knous';

function cleanStr(val: string, max: number, fallback = ''): string {
  const s = (val || fallback).trim();
  return s.slice(0, max);
}

export function sanitizeImageOrDataUrl(raw: string, maxChars = 65000): string {
  const val = (raw || '').trim();
  if (!val || val.length > maxChars) return '';
  if (val.startsWith('/src/assets/')) return val;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val;
  }
  if (/^https?:\/\//i.test(val)) {
    return val.slice(0, Math.min(2000, maxChars));
  }
  return '';
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 640,
  maxChars = 75000
): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    let width = Math.max(64, Math.round((img.width || maxDim) * scale));
    let height = Math.max(64, Math.round((img.height || maxDim) * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image compression.');
    }

    const qualities = [0.82, 0.7, 0.58, 0.45, 0.34];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if (dataUrl.length <= maxChars) {
          return dataUrl;
        }
      }
      width = Math.max(64, Math.round(width * 0.75));
      height = Math.max(64, Math.round(height * 0.75));
    }
    throw new Error('Image is still too large after compression. Please pick a smaller photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function computeExactAge(dob: string): number {
  if (!dob) return 27;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 27;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return Math.max(18, Math.min(110, age));
}

function computeAgeBracket(dob: string): string {
  const age = computeExactAge(dob);
  const low = Math.floor(age / 5) * 5;
  return `${low}–${low + 4}`;
}

function parseMaxAgeGap(agePref: string): number {
  if (agePref.includes('4')) return 4;
  if (agePref.includes('6')) return 6;
  if (agePref.includes('10')) return 10;
  return 99;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export async function fetchUserAccount(
  uid: string
): Promise<{
  profile: UserProfile | null;
  activeGroupId: string;
  accountStatus: 'active' | 'restricted' | 'banned';
}> {
  const userPath = `users/${uid}`;
  try {
    let snap;
    try {
      snap = await getDoc(doc(db, 'users', uid));
    } catch (firstErr) {
      if (isFirestoreOfflineError(firstErr)) {
        await enableNetwork(db).catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 1200));
        snap = await getDoc(doc(db, 'users', uid));
      } else {
        throw firstErr;
      }
    }
    if (!snap.exists()) {
      return {profile: null, activeGroupId: '', accountStatus: 'active'};
    }
    const data = snap.data();
    let activeGroupId = '';
    try {
      const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
      if (pubSnap.exists()) {
        activeGroupId = String(pubSnap.data().activeGroupId || '');
      }
    } catch {
      // Ignore if public profile doesn't exist yet
    }

    let galleryPhotos: string[] = [];
    let bioQuote = '';
    let quotePublished = false;
    let showcaseMainPhoto = '';
    try {
      const showSnap = await getDoc(doc(db, 'memberShowcases', uid));
      if (showSnap.exists()) {
        const sData = showSnap.data();
        galleryPhotos = Array.isArray(sData.galleryPhotos)
          ? (sData.galleryPhotos as unknown[])
              .map((p) => sanitizeImageOrDataUrl(String(p || ''), 90000))
              .filter(Boolean)
              .slice(0, 3)
          : [];
        bioQuote = String(sData.bioQuote || '').slice(0, 280);
        quotePublished = Boolean(sData.isPublished);
        showcaseMainPhoto = sanitizeImageOrDataUrl(String(sData.mainPhoto || ''), 65000);
      }
    } catch {
      // Ignore if showcase hasn't been created yet
    }

    const loaded: UserProfile = {
      name: String(data.firstName || 'Member'),
      dob: String(data.dob || '1997-06-14'),
      gender: String(data.gender || 'Prefer not to say'),
      city: String(data.city || 'Austin, Texas'),
      language: String(data.language || 'English'),
      avatarUrl: sanitizeImageOrDataUrl(String(data.avatarUrl || showcaseMainPhoto || ''), 65000),
      galleryPhotos,
      bioQuote,
      quotePublished,
      interests: Array.isArray(data.interests)
        ? data.interests.slice(0, 25)
        : ['Walking', 'Conversation', 'Reading'],
      vibeTags: Array.isArray(data.vibeTags)
        ? data.vibeTags.slice(0, 10)
        : ['Calm & Deep', 'Balanced Contributor'],
      selectedSlot: String(data.selectedSlot || 'Sat 10:30 AM · Morning Coffee & Walk'),
      customInterest: '',
      agePreference: String(data.agePreference || '±6 years'),
      distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : 10,
      groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
      locationGranted: Boolean(data.locationGranted),
      areaLabel: String(data.areaLabel || 'Central Zone'),
      approxLat: typeof data.approxLat === 'number' ? data.approxLat : 30.27,
      approxLng: typeof data.approxLng === 'number' ? data.approxLng : -97.74,
      verified: Boolean(data.verified),
      verificationPaid: Boolean(data.verificationPaid),
      verificationMethod: String(data.verificationMethod || 'Passport'),
      verificationCountry: String(data.verificationCountry || 'United States'),
      verificationSessionId: String(data.verificationSessionId || ''),
      livenessChecked: Boolean(data.livenessChecked),
      reliabilityScore:
        typeof data.reliabilityScore === 'number' ? data.reliabilityScore : 100,
      meetupsAttended:
        typeof data.meetupsAttended === 'number' ? data.meetupsAttended : 0,
      noShowCount: typeof data.noShowCount === 'number' ? data.noShowCount : 0,
      isCityHost: Boolean(data.isCityHost),
      referredByCode: String(data.referredByCode || ''),
      membershipPlan:
        data.membershipPlan === 'single' || data.membershipPlan === 'monthly'
          ? data.membershipPlan
          : 'free_first',
      nextBillingDate: String(data.nextBillingDate || 'Jan 16, 2027'),
      membershipCancelled: Boolean(data.membershipCancelled),
      dodoSubscriptionId: String(data.dodoSubscriptionId || ''),
      dodoLastSessionId: String(data.dodoLastSessionId || ''),
      singlePassCredits: typeof data.singlePassCredits === 'number' ? data.singlePassCredits : 0,
      singlePassRefundable: Boolean(data.singlePassRefundable),
      monthlyMeetupsUsed: typeof data.monthlyMeetupsUsed === 'number' ? data.monthlyMeetupsUsed : 0,
      monthlyMeetupLimit: typeof data.monthlyMeetupLimit === 'number' ? data.monthlyMeetupLimit : 3,
      lastPaymentId: String(data.lastPaymentId || ''),
      lastPaymentPlan: (data.lastPaymentPlan || '') as '' | 'verification' | 'single' | 'monthly',
      refundedAmountLabel: String(data.refundedAmountLabel || ''),
      showUpStreak: typeof data.showUpStreak === 'number' ? data.showUpStreak : 0,
      vibeCompliments: Array.isArray(data.vibeCompliments)
        ? (data.vibeCompliments as string[]).map((c) => String(c || '')).filter(Boolean).slice(0, 12)
        : [],
      blockedMemberIds: Array.isArray(data.blockedMemberIds)
        ? data.blockedMemberIds.slice(0, 50)
        : [],
      leftGroup: !activeGroupId,
      accountStatus:
        data.accountStatus === 'restricted' || data.accountStatus === 'banned'
          ? data.accountStatus
          : 'active',
      activeGroupId,
    };

    return {
      profile: loaded,
      activeGroupId,
      accountStatus: loaded.accountStatus || 'active',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }
}

const ALLOWED_USER_KEYS = new Set([
  'uid',
  'email',
  'firstName',
  'dob',
  'gender',
  'city',
  'language',
  'avatarUrl',
  'interests',
  'vibeTags',
  'selectedSlot',
  'agePreference',
  'distanceKm',
  'groupMode',
  'locationGranted',
  'areaLabel',
  'approxLat',
  'approxLng',
  'verified',
  'verificationPaid',
  'verificationMethod',
  'verificationCountry',
  'verificationSessionId',
  'livenessChecked',
  'reliabilityScore',
  'meetupsAttended',
  'noShowCount',
  'isCityHost',
  'referredByCode',
  'membershipPlan',
  'nextBillingDate',
  'membershipCancelled',
  'dodoSubscriptionId',
  'dodoLastSessionId',
  'singlePassCredits',
  'singlePassRefundable',
  'monthlyMeetupsUsed',
  'monthlyMeetupLimit',
  'lastPaymentId',
  'lastPaymentPlan',
  'refundedAmountLabel',
  'showUpStreak',
  'vibeCompliments',
  'blockedMemberIds',
  'accountStatus',
  'createdAt',
  'updatedAt',
]);

const ALLOWED_MEMBER_PROFILE_KEYS = new Set([
  'uid',
  'firstName',
  'ageBracket',
  'approxAge',
  'gender',
  'city',
  'areaLabel',
  'approxLat',
  'approxLng',
  'language',
  'avatarUrl',
  'interests',
  'vibeTags',
  'selectedSlot',
  'groupMode',
  'verified',
  'reliabilityScore',
  'meetupsAttended',
  'noShowCount',
  'isCityHost',
  'accountStatus',
  'activeGroupId',
  'isSeeded',
  'updatedAt',
]);

export async function saveUserAccount(
  uid: string,
  email: string,
  profile: UserProfile,
  activeGroupId = ''
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'memberProfiles', uid);
  const userPath = `users/${uid}`;

  const sanitizedInterests = profile.interests
    .map((i) => cleanStr(i, 40))
    .filter(Boolean)
    .slice(0, 20);
  const sanitizedVibes = profile.vibeTags
    .map((v) => cleanStr(v, 40))
    .filter(Boolean)
    .slice(0, 10);
  const sanitizedBlocks = profile.blockedMemberIds
    .map((b) => cleanStr(b, 128))
    .filter(Boolean)
    .slice(0, 50);

  // Privacy rounding: 2 decimal places (~1.1 km zone), never exact GPS
  const approxLat = Math.round((Number(profile.approxLat) || 30.27) * 100) / 100;
  const approxLng = Math.round((Number(profile.approxLng) || -97.74) * 100) / 100;

  const rawDob = cleanStr(profile.dob, 20, '1997-06-14');
  const safeDob = rawDob.length >= 4 ? rawDob : '1997-06-14';
  const safeGroupMode: 'mixed' | 'women_only' =
    profile.groupMode === 'women_only' ? 'women_only' : 'mixed';
  const safeMembershipPlan: 'free_first' | 'single' | 'monthly' =
    profile.membershipPlan === 'single' || profile.membershipPlan === 'monthly'
      ? profile.membershipPlan
      : 'free_first';
  const safeLastPaymentPlan: '' | 'verification' | 'single' | 'monthly' =
    profile.lastPaymentPlan === 'verification' ||
    profile.lastPaymentPlan === 'single' ||
    profile.lastPaymentPlan === 'monthly'
      ? profile.lastPaymentPlan
      : '';

  const commonUserFields = {
    firstName: cleanStr(profile.name, 40, 'Member'),
    dob: safeDob,
    gender: cleanStr(profile.gender, 30, 'Prefer not to say'),
    city: cleanStr(profile.city, 60, 'Austin, Texas'),
    language: cleanStr(profile.language, 50, 'English'),
    avatarUrl: sanitizeImageOrDataUrl(profile.avatarUrl, 65000),
    interests: sanitizedInterests,
    vibeTags: sanitizedVibes,
    selectedSlot: cleanStr(profile.selectedSlot, 60, 'Sat 10:30 AM · Morning Coffee & Walk'),
    agePreference: cleanStr(profile.agePreference, 30, '±6 years'),
    distanceKm: Math.min(100, Math.max(1, Number(profile.distanceKm) || 10)),
    groupMode: safeGroupMode,
    locationGranted: Boolean(profile.locationGranted),
    areaLabel: cleanStr(profile.areaLabel, 120, 'Central Zone'),
    approxLat,
    approxLng,
    verified: Boolean(profile.verified),
    verificationPaid: Boolean(profile.verificationPaid),
    verificationMethod: cleanStr(profile.verificationMethod, 40, 'Passport'),
    verificationCountry: cleanStr(profile.verificationCountry, 60, 'United States'),
    verificationSessionId: cleanStr(profile.verificationSessionId, 80, ''),
    livenessChecked: Boolean(profile.livenessChecked),
    referredByCode: cleanStr(profile.referredByCode || '', 40, ''),
    membershipPlan: safeMembershipPlan,
    nextBillingDate: cleanStr(profile.nextBillingDate, 30, 'Jan 16, 2027'),
    membershipCancelled: Boolean(profile.membershipCancelled),
    dodoSubscriptionId: cleanStr(profile.dodoSubscriptionId || '', 128, ''),
    dodoLastSessionId: cleanStr(profile.dodoLastSessionId || '', 128, ''),
    singlePassCredits: Math.max(0, Math.min(10, Number(profile.singlePassCredits) || 0)),
    singlePassRefundable: Boolean(profile.singlePassRefundable),
    monthlyMeetupsUsed: Math.max(0, Math.min(10, Number(profile.monthlyMeetupsUsed) || 0)),
    monthlyMeetupLimit: Math.max(1, Math.min(10, Number(profile.monthlyMeetupLimit) || 3)),
    lastPaymentId: cleanStr(profile.lastPaymentId || '', 128, ''),
    lastPaymentPlan: safeLastPaymentPlan,
    refundedAmountLabel: cleanStr(profile.refundedAmountLabel || '', 30, ''),
    showUpStreak: Math.max(0, Math.min(500, Number(profile.showUpStreak) || 0)),
    vibeCompliments: Array.isArray(profile.vibeCompliments)
      ? profile.vibeCompliments.map((c) => cleanStr(c, 50)).filter(Boolean).slice(0, 12)
      : [],
    blockedMemberIds: sanitizedBlocks,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email: cleanStr(email, 160, 'member@knous.app'),
        ...commonUserFields,
        reliabilityScore: 100,
        meetupsAttended: 0,
        noShowCount: 0,
        isCityHost: false,
        accountStatus: 'active',
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const patch: Record<string, unknown> = {...commonUserFields};
      Object.keys(existingData).forEach((key) => {
        if (!ALLOWED_USER_KEYS.has(key)) {
          patch[key] = deleteField();
        }
      });
      if (!existingData.uid) patch.uid = uid;
      if (!existingData.email) patch.email = cleanStr(email, 160, 'member@knous.app');
      if (!existingData.accountStatus) patch.accountStatus = 'active';
      if (!existingData.createdAt) patch.createdAt = serverTimestamp();
      await updateDoc(userRef, patch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  const publicPayload = {
    firstName: commonUserFields.firstName,
    ageBracket: computeAgeBracket(commonUserFields.dob),
    approxAge: computeExactAge(commonUserFields.dob),
    gender: commonUserFields.gender,
    city: commonUserFields.city,
    areaLabel: commonUserFields.areaLabel,
    approxLat,
    approxLng,
    language: commonUserFields.language,
    avatarUrl: commonUserFields.avatarUrl,
    interests: sanitizedInterests,
    vibeTags: sanitizedVibes,
    selectedSlot: commonUserFields.selectedSlot,
    groupMode: commonUserFields.groupMode,
    verified: commonUserFields.verified,
    activeGroupId: cleanStr(activeGroupId, 128, ''),
    updatedAt: serverTimestamp(),
  };

  try {
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      await setDoc(pubRef, {
        uid,
        ...publicPayload,
        reliabilityScore: 100,
        meetupsAttended: 0,
        noShowCount: 0,
        isCityHost: false,
        accountStatus: 'active',
      });
    } else {
      const existingPub = pubSnap.data();
      const pubPatch: Record<string, unknown> = {...publicPayload};
      Object.keys(existingPub).forEach((key) => {
        if (!ALLOWED_MEMBER_PROFILE_KEYS.has(key)) {
          pubPatch[key] = deleteField();
        }
      });
      if (!existingPub.uid) pubPatch.uid = uid;
      if (!existingPub.accountStatus) pubPatch.accountStatus = 'active';
      await updateDoc(pubRef, pubPatch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `memberProfiles/${uid}`);
  }

  try {
    const showRef = doc(db, 'memberShowcases', uid);
    const showSnap = await getDoc(showRef);
    if (showSnap.exists()) {
      const existingShow = showSnap.data();
      await updateDoc(showRef, {
        firstName: commonUserFields.firstName,
        city: commonUserFields.city,
        ageBracket: computeAgeBracket(commonUserFields.dob),
        verified: commonUserFields.verified,
        interests: sanitizedInterests,
        mainPhoto:
          commonUserFields.avatarUrl || sanitizeImageOrDataUrl(String(existingShow.mainPhoto || ''), 65000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `memberShowcases/${uid}`);
  }
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  try {
    const [connA, connB, notifs] = await Promise.all([
      getDocs(query(collection(db, 'connections'), where('uidA', '==', uid), limit(50))),
      getDocs(query(collection(db, 'connections'), where('uidB', '==', uid), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'notifications'), limit(50))),
    ]);
    const batch = writeBatch(db);
    connA.docs.forEach((d) => batch.delete(d.ref));
    connB.docs.forEach((d) => batch.delete(d.ref));
    notifs.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'memberShowcases', uid));
    batch.delete(doc(db, 'memberProfiles', uid));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function createUserNotification(
  uid: string,
  title: string,
  body: string,
  category: UserNotification['category']
): Promise<void> {
  const notifId = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
      id: notifId,
      uid,
      title: cleanStr(title, 100, 'KnoUs Update'),
      body: cleanStr(body, 400, ''),
      category,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {read: true});
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(uid: string, notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    notifIds.slice(0, 25).forEach((id) => {
      batch.update(doc(db, 'users', uid, 'notifications', id), {read: true});
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export async function ensureStarterReceipt(uid: string): Promise<void> {
  const rcptId = 'rcpt-100';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  try {
    const ref = doc(db, 'users', uid, 'receipts', rcptId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: rcptId,
        uid,
        dateLabel: todayLabel,
        label: 'First Verified Group Meetup',
        amount: '$0.00',
        status: 'Complimentary',
        note: 'Included free for newly verified KnoUs members',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/receipts/${rcptId}`);
  }
}

export async function createBillingReceipt(
  uid: string,
  receipt: {
    id?: string;
    dateLabel: string;
    label: string;
    amount: string;
    status: PaymentReceipt['status'];
    note: string;
  }
): Promise<void> {
  const rcptId = cleanStr(receipt.id || `rcpt-${Date.now()}`, 128);
  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  try {
    const ref = doc(db, 'users', uid, 'receipts', rcptId);
    const existing = await getDoc(ref);
    if (existing.exists()) return;
    await setDoc(ref, {
      id: rcptId,
      uid,
      dateLabel: cleanStr(receipt.dateLabel, 40, todayLabel),
      label: cleanStr(receipt.label, 100, 'KnoUs Pass'),
      amount: cleanStr(receipt.amount, 20, '$0.00'),
      status: receipt.status,
      note: cleanStr(receipt.note, 200, ''),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/receipts/${rcptId}`);
  }
}

export async function findOrCreateMatchedGroup(
  uid: string,
  profile: UserProfile
): Promise<string> {
  try {
    const userAge = computeExactAge(profile.dob);
    const maxGap = parseMaxAgeGap(profile.agePreference);

    // 1. Check open active groups matching mode & < 6 members
    const openGroupsSnap = await getDocs(
      query(collection(db, 'groups'), where('status', '==', 'active'), limit(20))
    );

    const eligibleGroupDoc = openGroupsSnap.docs.find((gDoc) => {
      const g = gDoc.data();
      if (g.memberCount >= 6) return false;
      if (g.groupMode !== profile.groupMode) return false;
      if (profile.groupMode === 'women_only' && profile.gender !== 'Female') return false;
      if (typeof g.expiresAtMs === 'number' && g.expiresAtMs < Date.now()) return false;
      return true;
    });

    if (eligibleGroupDoc) {
      const groupId = eligibleGroupDoc.id;
      const existingCount = Number(eligibleGroupDoc.data().memberCount || 1);
      const memberSnap = await getDoc(doc(db, 'groups', groupId, 'members', uid));

      if (!memberSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'groups', groupId, 'members', uid), {
          uid,
          firstName: cleanStr(profile.name, 40, 'Member'),
          ageBracket: computeAgeBracket(profile.dob),
          gender: cleanStr(profile.gender, 30, 'Prefer not to say'),
          avatarUrl: sanitizeImageOrDataUrl(profile.avatarUrl, 65000),
          sharedInterests: profile.interests.slice(0, 5),
          vibeTags: profile.vibeTags.slice(0, 5),
          verified: true,
          isCityHost: Boolean(profile.isCityHost),
          status: 'active',
          meetupCheckIn: 'none',
          joinedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'groups', groupId), {
          memberCount: existingCount + 1,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'memberProfiles', uid), {
          activeGroupId: groupId,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await createUserNotification(
          uid,
          'Joined Matched Social Group',
          `You joined "${String(eligibleGroupDoc.data().title || 'Verified Group')}" (${existingCount + 1} members). Your 48-hour room is live.`,
          'group'
        );
      } else if (memberSnap.data().status === 'left') {
        await updateDoc(doc(db, 'groups', groupId, 'members', uid), {status: 'active'});
        await updateDoc(doc(db, 'memberProfiles', uid), {
          activeGroupId: groupId,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'memberProfiles', uid), {
          activeGroupId: groupId,
          updatedAt: serverTimestamp(),
        });
      }
      return groupId;
    }

    // 2. Query verified active memberProfiles and apply strict age-gap, distance, slot, reliability shield & gender-balance rule
    const candidatesSnap = await getDocs(
      query(collection(db, 'memberProfiles'), where('accountStatus', '==', 'active'), limit(30))
    );

    const scoredCandidates: {peer: MemberPublicProfile; score: number}[] = [];
    candidatesSnap.docs.forEach((d) => {
      const p = d.data() as MemberPublicProfile;
      if (p.uid === uid || !p.verified) return;
      if (profile.blockedMemberIds.includes(p.uid)) return;
      if (profile.groupMode === 'women_only' && p.gender !== 'Female') return;

      const peerAge = typeof p.approxAge === 'number' ? p.approxAge : 28;
      if (Math.abs(peerAge - userAge) > maxGap) return;

      const dist = haversineKm(
        profile.approxLat,
        profile.approxLng,
        typeof p.approxLat === 'number' ? p.approxLat : 30.27,
        typeof p.approxLng === 'number' ? p.approxLng : -97.74
      );
      if (dist <= 200 && dist > profile.distanceKm) return;

      const interestOverlap = (p.interests || []).filter((i) => profile.interests.includes(i)).length;
      const vibeOverlap = (p.vibeTags || []).filter((v) => profile.vibeTags.includes(v)).length;
      const slotBonus = p.selectedSlot && p.selectedSlot === profile.selectedSlot ? 2 : 0;
      const rel = typeof p.reliabilityScore === 'number' ? p.reliabilityScore : 100;
      const reliabilityBonus = rel < 65 ? -4 : rel >= 90 ? 2 : 0;
      const hostBonus = p.isCityHost ? 1 : 0;
      scoredCandidates.push({
        peer: p,
        score: interestOverlap * 3 + vibeOverlap * 2 + slotBonus + reliabilityBonus + hostBonus,
      });
    });

    scoredCandidates.sort((a, b) => b.score - a.score);

    // Mixed-Group Safety Balance Rule: avoid isolating a single person by gender if balanced peers exist
    let selectedPeers = scoredCandidates.slice(0, 4).map((s) => s.peer);
    if (profile.groupMode === 'mixed' && selectedPeers.length >= 2) {
      const allInGroup = [{gender: profile.gender}, ...selectedPeers];
      const females = allInGroup.filter((m) => m.gender === 'Female').length;
      const males = allInGroup.filter((m) => m.gender === 'Male').length;
      if (females === 1 || males === 1) {
        const isolatedGender = females === 1 ? 'Female' : 'Male';
        const extraSameGender = scoredCandidates.find(
          (c) =>
            c.peer.gender === isolatedGender &&
            !selectedPeers.some((s) => s.uid === c.peer.uid)
        );
        if (extraSameGender && selectedPeers.length >= 2) {
          selectedPeers = [...selectedPeers.slice(0, 3), extraSameGender.peer];
        }
      }
    }

    const groupId = `grp_${Date.now()}_${uid.slice(0, 6)}`;
    const sharedTop = profile.interests.slice(0, 4);
    const expiresAtMs = Date.now() + 48 * 3600 * 1000;
    const slotDay = profile.selectedSlot.includes('Wed')
      ? 'Wednesday'
      : profile.selectedSlot.includes('Sun')
      ? 'Sunday'
      : 'Saturday';
    const slotTime = profile.selectedSlot.includes('Wed')
      ? '7:00 PM'
      : profile.selectedSlot.includes('Sun')
      ? '3:00 PM'
      : '10:30 AM';

    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', groupId), {
      id: groupId,
      title: `${cleanStr(profile.city, 40, 'Austin')} · ${sharedTop.slice(0, 2).join(' & ') || 'Social Circle'}`,
      city: cleanStr(profile.city, 60, 'Austin, Texas'),
      groupMode: profile.groupMode,
      sharedInterests: sharedTop.length > 0 ? sharedTop : ['Conversation', 'Walking'],
      memberCount: 1 + selectedPeers.length,
      status: 'active',
      venueType: 'Cafe',
      venueName: 'Public Neighborhood Cafe (Vote below)',
      meetupDay: slotDay,
      meetupTime: slotTime,
      scheduledSlot: cleanStr(profile.selectedSlot, 60, 'Sat 10:30 AM · Morning Coffee & Walk'),
      confirmedVenueLink: '',
      meetupConfirmed: false,
      createdBy: uid,
      expiresAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'groups', groupId, 'members', uid), {
      uid,
      firstName: cleanStr(profile.name, 40, 'Member'),
      ageBracket: computeAgeBracket(profile.dob),
      gender: cleanStr(profile.gender, 30, 'Prefer not to say'),
      avatarUrl: sanitizeImageOrDataUrl(profile.avatarUrl, 65000),
      sharedInterests: profile.interests.slice(0, 5),
      vibeTags: profile.vibeTags.slice(0, 5),
      verified: true,
      isCityHost: Boolean(profile.isCityHost),
      status: 'active',
      meetupCheckIn: 'none',
      joinedAt: serverTimestamp(),
    });

    selectedPeers.forEach((peer) => {
      const overlap = (peer.interests || []).filter((i) => profile.interests.includes(i));
      batch.set(doc(db, 'groups', groupId, 'members', peer.uid), {
        uid: peer.uid,
        firstName: cleanStr(peer.firstName, 40, 'Member'),
        ageBracket: cleanStr(peer.ageBracket, 20, '25–34'),
        gender: cleanStr(peer.gender, 30, 'Prefer not to say'),
        avatarUrl: sanitizeImageOrDataUrl(peer.avatarUrl || '', 65000),
        sharedInterests: (overlap.length > 0 ? overlap : peer.interests).slice(0, 5),
        vibeTags: (peer.vibeTags || []).slice(0, 5),
        verified: true,
        isCityHost: Boolean(peer.isCityHost),
        status: 'active',
        meetupCheckIn: 'none',
        joinedAt: serverTimestamp(),
      });
    });

    const sysMsgRef = doc(collection(db, 'groups', groupId, 'messages'));
    batch.set(sysMsgRef, {
      senderId: 'system',
      senderName: 'KnoUs Room',
      text: `This 48-hour room is open for "${cleanStr(profile.selectedSlot, 60)}". Use the Icebreaker Deck and Public Venue Voting to pick a real nearby cafe, park, or library. KnoUs never books venues.`,
      isSystem: true,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'memberProfiles', uid), {
      activeGroupId: groupId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await createUserNotification(
      uid,
      'Your Group Is Ready',
      `Matched ${1 + selectedPeers.length} adults for ${slotDay} at ${slotTime}. Open the 48-hour room to vote on a public venue.`,
      'group'
    );
    sendTransactionalEmail('group_matched', {
      firstName: profile.name,
      groupTitle: `${cleanStr(profile.city, 40, 'Austin')} · ${sharedTop.slice(0, 2).join(' & ') || 'Social Circle'}`,
      meetupDay: slotDay,
      meetupTime: slotTime,
    }).catch(() => {});
    return groupId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'groups');
  }
}

export async function leaveCurrentGroup(groupId: string, uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'groups', groupId, 'members', uid), {status: 'left'});
    batch.update(doc(db, 'memberProfiles', uid), {
      activeGroupId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/members/${uid}`);
  }
}

export async function updateMeetupCheckIn(
  groupId: string,
  uid: string,
  state: MeetupCheckInState
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId, 'members', uid), {
      meetupCheckIn: state,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/members/${uid}`);
  }
}

export async function proposeGroupVenue(
  groupId: string,
  proposerUid: string,
  proposerName: string,
  proposal: {
    venueType: string;
    venueName: string;
    areaHint: string;
    mapUrl: string;
    meetupDay: string;
    meetupTime: string;
  }
): Promise<void> {
  const proposalId = `prop_${Date.now()}_${proposerUid.slice(0, 5)}`;
  try {
    await setDoc(doc(db, 'groups', groupId, 'venueProposals', proposalId), {
      id: proposalId,
      proposerUid,
      proposerName: cleanStr(proposerName, 40, 'Member'),
      venueType: cleanStr(proposal.venueType, 40, 'Cafe'),
      venueName: cleanStr(proposal.venueName, 120, 'Public Cafe'),
      areaHint: cleanStr(proposal.areaHint, 120, 'Public Area'),
      mapUrl: cleanStr(proposal.mapUrl, 300, ''),
      meetupDay: cleanStr(proposal.meetupDay, 40, 'Saturday'),
      meetupTime: cleanStr(proposal.meetupTime, 30, '10:30 AM'),
      voterUids: [proposerUid],
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/venueProposals/${proposalId}`);
  }
}

export async function toggleVenueVote(
  groupId: string,
  proposalId: string,
  uid: string,
  currentVoters: string[]
): Promise<void> {
  const already = currentVoters.includes(uid);
  const nextVoters = already
    ? currentVoters.filter((v) => v !== uid)
    : [...currentVoters, uid].slice(0, 10);
  try {
    await updateDoc(doc(db, 'groups', groupId, 'venueProposals', proposalId), {
      voterUids: nextVoters,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/venueProposals/${proposalId}`);
  }
}

export async function updateGroupMeetupPlan(
  groupId: string,
  plan: {
    venueType: string;
    venueName: string;
    day: string;
    time: string;
    mapUrl?: string;
    confirmed: boolean;
  },
  actorUid?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId), {
      venueType: cleanStr(plan.venueType, 40, 'Cafe'),
      venueName: cleanStr(plan.venueName, 120, 'Public Cafe'),
      meetupDay: cleanStr(plan.day, 40, 'Saturday'),
      meetupTime: cleanStr(plan.time, 30, '10:30 AM'),
      confirmedVenueLink: cleanStr(plan.mapUrl || '', 300, ''),
      meetupConfirmed: Boolean(plan.confirmed),
      updatedAt: serverTimestamp(),
    });
    if (actorUid && plan.confirmed) {
      await createUserNotification(
        actorUid,
        'Public Meetup Confirmed',
        `${cleanStr(plan.venueName, 100)} (${cleanStr(plan.day, 40)} at ${cleanStr(plan.time, 30)}) is set for your group.`,
        'venue'
      );
      sendTransactionalEmail('meetup_confirmed', {
        firstName: auth.currentUser?.displayName?.split(' ')[0] || 'Member',
        venueName: cleanStr(plan.venueName, 100),
        meetupDay: cleanStr(plan.day, 40),
        meetupTime: cleanStr(plan.time, 30),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function fetchNearbyPublicVenues(
  lat: number,
  lng: number,
  category: string,
  city: string
): Promise<{venues: NearbyVenueCandidate[]; source: string}> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    category,
    city,
  });
  const res = await fetch(`/api/venues/nearby?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Could not look up nearby public venues.');
  }
  return (await res.json()) as {venues: NearbyVenueCandidate[]; source: string};
}

export async function sendGroupChatMessage(
  groupId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const cleanedText = cleanStr(text, 1000);
  if (!cleanedText) return;

  const lower = cleanedText.toLowerCase();
  let flaggedWarning: string | undefined;
  if (
    lower.includes('date') ||
    lower.includes('romantic') ||
    lower.includes('hotel') ||
    lower.includes('apartment') ||
    lower.includes('venmo') ||
    lower.includes('send money')
  ) {
    flaggedWarning =
      'Safety Guardrail: KnoUs prohibits dating solicitation, financial requests, or private residence meetups. Persistent violations trigger temporary hold and human review.';
  }

  try {
    const msgRef = doc(collection(db, 'groups', groupId, 'messages'));
    await setDoc(msgRef, {
      senderId,
      senderName: cleanStr(senderName, 40, 'Member'),
      text: cleanedText,
      isSystem: false,
      ...(flaggedWarning ? {flaggedWarning} : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/messages`);
  }
}

export async function sendConnectionChatMessage(
  pairId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const cleanedText = cleanStr(text, 1000);
  if (!cleanedText) return;
  try {
    const msgRef = doc(collection(db, 'connections', pairId, 'messages'));
    await setDoc(msgRef, {
      senderId,
      senderName: cleanStr(senderName, 40, 'Member'),
      text: cleanedText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `connections/${pairId}/messages`);
  }
}

export async function submitDoubleBlindFeedback(
  groupId: string,
  fromUid: string,
  fromName: string,
  toUid: string,
  toName: string,
  meetupRating: 'Great' | 'Good' | 'Neutral' | 'Poor' | 'Unsafe',
  wouldMeetAgain: 'yes' | 'no',
  sharedInterests: string[]
): Promise<{mutualUnlocked: boolean}> {
  const feedbackId = `${fromUid}_${toUid}`;
  const feedbackPath = `groups/${groupId}/feedback/${feedbackId}`;
  try {
    await setDoc(doc(db, 'groups', groupId, 'feedback', feedbackId), {
      fromUid,
      toUid,
      meetupRating,
      wouldMeetAgain,
      createdAt: serverTimestamp(),
    });

    if (wouldMeetAgain !== 'yes') {
      return {mutualUnlocked: false};
    }

    let mutualConfirmed = false;
    try {
      const reverseSnap = await getDoc(
        doc(db, 'groups', groupId, 'feedback', `${toUid}_${fromUid}`)
      );
      if (reverseSnap.exists() && reverseSnap.data().wouldMeetAgain === 'yes') {
        mutualConfirmed = true;
      }
    } catch {
      mutualConfirmed = false;
    }

    if (mutualConfirmed) {
      const [uidA, uidB] = fromUid < toUid ? [fromUid, toUid] : [toUid, fromUid];
      const [nameA, nameB] =
        fromUid < toUid ? [fromName, toName] : [toName, fromName];
      const pairId = `${uidA}_${uidB}`;
      const connRef = doc(db, 'connections', pairId);
      const existingConn = await getDoc(connRef);
      if (!existingConn.exists()) {
        await setDoc(connRef, {
          pairId,
          uidA,
          uidB,
          nameA: cleanStr(nameA, 40, 'Member'),
          nameB: cleanStr(nameB, 40, 'Member'),
          sharedInterests: sharedInterests.slice(0, 5),
          meetupsCompleted: 1,
          permanentFriend: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await createUserNotification(
          fromUid,
          `Mutual Connection with ${cleanStr(toName, 40)}`,
          'You both want to meet again! Open Connections to start your 1-on-1 Re-Meet Chat.',
          'connection'
        );
        sendTransactionalEmail('mutual_connection', {
          firstName: fromName,
          peerName: cleanStr(toName, 40),
        }).catch(() => {});
      }
    }

    return {mutualUnlocked: mutualConfirmed};
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, feedbackPath);
  }
}

export async function incrementConnectionMeetup(
  pairId: string,
  currentMeetups: number
): Promise<void> {
  const nextCount = currentMeetups + 1;
  try {
    await updateDoc(doc(db, 'connections', pairId), {
      meetupsCompleted: nextCount,
      permanentFriend: nextCount >= 3,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `connections/${pairId}`);
  }
}

export async function fetchUserConnections(uid: string): Promise<MutualConnection[]> {
  try {
    const [snapA, snapB] = await Promise.all([
      getDocs(query(collection(db, 'connections'), where('uidA', '==', uid), limit(50))),
      getDocs(query(collection(db, 'connections'), where('uidB', '==', uid), limit(50))),
    ]);
    const map = new Map<string, MutualConnection>();
    [...snapA.docs, ...snapB.docs].forEach((d) => {
      const data = d.data();
      map.set(d.id, {
        pairId: d.id,
        uidA: String(data.uidA),
        uidB: String(data.uidB),
        nameA: String(data.nameA),
        nameB: String(data.nameB),
        sharedInterests: Array.isArray(data.sharedInterests) ? data.sharedInterests : [],
        meetupsCompleted: Number(data.meetupsCompleted || 1),
        permanentFriend: Boolean(data.permanentFriend),
      });
    });
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'connections');
  }
}

export async function createSafetyReport(
  reporterUid: string,
  reportedUid: string,
  reportedMember: string,
  category: string,
  details: string
): Promise<void> {
  const reportRef = doc(collection(db, 'safetyReports'));
  try {
    await setDoc(reportRef, {
      reporterUid,
      reportedUid: cleanStr(reportedUid, 128, 'unknown'),
      reportedMember: cleanStr(reportedMember, 80, 'Member'),
      category: cleanStr(category, 60, 'Inappropriate Behavior'),
      severity:
        category === 'Threats' || category === 'Harassment' || category === 'Scam / Financial Solicitation'
          ? 'High'
          : 'Medium',
      status: 'Pending Human Review',
      summary: cleanStr(details || 'Submitted from Member Safety Center', 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'safetyReports');
  }
}

export async function submitAccountAppeal(
  uid: string,
  email: string,
  firstName: string,
  message: string
): Promise<void> {
  const appealId = `apl_${Date.now()}_${uid.slice(0, 6)}`;
  try {
    await setDoc(doc(db, 'appeals', appealId), {
      id: appealId,
      uid,
      email: cleanStr(email, 160, 'member@knous.app'),
      firstName: cleanStr(firstName, 40, 'Member'),
      message: cleanStr(message || 'Requesting human Trust & Safety review of temporary hold.', 1000),
      status: 'Pending Human Review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `appeals/${appealId}`);
  }
}

export async function submitWaitlistSignup(email: string, city: string): Promise<void> {
  const entryRef = doc(collection(db, 'waitlist'));
  try {
    await setDoc(entryRef, {
      email: cleanStr(email, 160),
      city: cleanStr(city, 80, 'Austin, Texas'),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'waitlist');
  }
}

export async function fetchAdminDashboardStats(): Promise<{
  reports: SafetyReport[];
  appeals: AccountAppeal[];
  cityBreakdown: {city: string; members: number; waitlist: number}[];
  totalMembers: number;
  verifiedMembers: number;
  activeMembers: number;
  bannedMembers: number;
  totalGroups: number;
  activeGroups: number;
  waitlistCount: number;
}> {
  try {
    const [repSnap, memSnap, grpSnap, waitSnap, aplSnap] = await Promise.all([
      getDocs(query(collection(db, 'safetyReports'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'memberProfiles'), limit(100))),
      getDocs(query(collection(db, 'groups'), limit(100))),
      getDocs(query(collection(db, 'waitlist'), limit(100))),
      getDocs(query(collection(db, 'appeals'), orderBy('createdAt', 'desc'), limit(30))),
    ]);

    const reports: SafetyReport[] = repSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        reporterUid: String(data.reporterUid || ''),
        reportedUid: String(data.reportedUid || ''),
        reportedMember: String(data.reportedMember || 'Member'),
        category: String(data.category || 'Misconduct'),
        severity: data.severity === 'Medium' ? 'Medium' : 'High',
        status: data.status || 'Pending Human Review',
        summary: String(data.summary || ''),
        createdAt: ts,
      };
    });

    const appeals: AccountAppeal[] = aplSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        uid: String(data.uid || ''),
        email: String(data.email || ''),
        firstName: String(data.firstName || 'Member'),
        message: String(data.message || ''),
        status: data.status || 'Pending Human Review',
        createdAt: ts,
      };
    });

    const members = memSnap.docs.map((d) => d.data());
    const groups = grpSnap.docs.map((d) => d.data());
    const cityCounts = new Map<string, {members: number; waitlist: number}>();
    members.forEach((m) => {
      const c = String(m.city || 'Austin, Texas');
      const cur = cityCounts.get(c) || {members: 0, waitlist: 0};
      cur.members += 1;
      cityCounts.set(c, cur);
    });
    waitSnap.docs.forEach((w) => {
      const c = String(w.data().city || 'Austin, Texas');
      const cur = cityCounts.get(c) || {members: 0, waitlist: 0};
      cur.waitlist += 1;
      cityCounts.set(c, cur);
    });
    const cityBreakdown = Array.from(cityCounts.entries())
      .map(([city, counts]) => ({city, ...counts}))
      .sort((a, b) => b.members + b.waitlist - (a.members + a.waitlist));

    return {
      reports,
      appeals,
      cityBreakdown,
      totalMembers: members.length,
      verifiedMembers: members.filter((m) => m.verified).length,
      activeMembers: members.filter((m) => m.accountStatus === 'active').length,
      bannedMembers: members.filter((m) => m.accountStatus === 'banned').length,
      totalGroups: groups.length,
      activeGroups: groups.filter((g) => g.status === 'active').length,
      waitlistCount: waitSnap.size,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
  }
}

export async function adminResolveAppeal(
  appealId: string,
  status: AccountAppeal['status'],
  targetUid: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'appeals', appealId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'Approved - Restored' && targetUid) {
      const pubSnap = await getDoc(doc(db, 'memberProfiles', targetUid));
      if (pubSnap.exists()) {
        await updateDoc(doc(db, 'memberProfiles', targetUid), {
          accountStatus: 'active',
          updatedAt: serverTimestamp(),
        });
      }
      const usrSnap = await getDoc(doc(db, 'users', targetUid));
      if (usrSnap.exists()) {
        await updateDoc(doc(db, 'users', targetUid), {
          accountStatus: 'active',
          updatedAt: serverTimestamp(),
        });
      }
      const showSnap = await getDoc(doc(db, 'memberShowcases', targetUid));
      if (showSnap.exists()) {
        await updateDoc(doc(db, 'memberShowcases', targetUid), {
          accountStatus: 'active',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appeals/${appealId}`);
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: SafetyReport['status'],
  reportedUid?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'safetyReports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });

    if (reportedUid && reportedUid !== 'unknown') {
      const nextAccountStatus =
        status === 'Permanent Ban'
          ? 'banned'
          : status === 'Temporary Hold'
          ? 'restricted'
          : status === 'Resolved'
          ? 'active'
          : null;

      if (nextAccountStatus) {
        const pubSnap = await getDoc(doc(db, 'memberProfiles', reportedUid));
        if (pubSnap.exists()) {
          await updateDoc(doc(db, 'memberProfiles', reportedUid), {
            accountStatus: nextAccountStatus,
            updatedAt: serverTimestamp(),
          });
        }
        const usrSnap = await getDoc(doc(db, 'users', reportedUid));
        if (usrSnap.exists()) {
          await updateDoc(doc(db, 'users', reportedUid), {
            accountStatus: nextAccountStatus,
            updatedAt: serverTimestamp(),
          });
        }
        const showSnap = await getDoc(doc(db, 'memberShowcases', reportedUid));
        if (showSnap.exists()) {
          await updateDoc(doc(db, 'memberShowcases', reportedUid), {
            accountStatus: nextAccountStatus,
            ...(nextAccountStatus !== 'active' ? {isPublished: false} : {}),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `safetyReports/${reportId}`);
  }
}

export async function fetchMemberShowcase(uid: string): Promise<MemberShowcase | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'memberShowcases', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ts =
      data.updatedAt instanceof Timestamp
        ? data.updatedAt.toDate().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })
        : 'Recent';
    return {
      uid: String(data.uid || snap.id),
      firstName: String(data.firstName || 'Member'),
      city: String(data.city || 'Austin, Texas'),
      ageBracket: String(data.ageBracket || '25–34'),
      verified: Boolean(data.verified),
      isCityHost: Boolean(data.isCityHost),
      interests: Array.isArray(data.interests) ? (data.interests as string[]).slice(0, 20) : [],
      mainPhoto: sanitizeImageOrDataUrl(String(data.mainPhoto || ''), 65000),
      galleryPhotos: Array.isArray(data.galleryPhotos)
        ? (data.galleryPhotos as unknown[])
            .map((p) => sanitizeImageOrDataUrl(String(p || ''), 90000))
            .filter(Boolean)
            .slice(0, 3)
        : [],
      bioQuote: String(data.bioQuote || '').slice(0, 280),
      isPublished: Boolean(data.isPublished),
      accountStatus:
        data.accountStatus === 'restricted' || data.accountStatus === 'banned'
          ? data.accountStatus
          : 'active',
      updatedAtLabel: ts,
    };
  } catch {
    return null;
  }
}

export async function fetchPublishedShowcases(): Promise<MemberShowcase[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'memberShowcases'), where('isPublished', '==', true), limit(50))
    );
    const items: (MemberShowcase & {updatedAtMs: number})[] = snap.docs
      .map((d) => {
        const data = d.data();
        const updatedAtMs =
          data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : 0;
        const ts =
          data.updatedAt instanceof Timestamp
            ? data.updatedAt.toDate().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })
            : 'Recent';
        return {
          uid: String(data.uid || d.id),
          firstName: String(data.firstName || 'Member'),
          city: String(data.city || 'Austin, Texas'),
          ageBracket: String(data.ageBracket || '25–34'),
          verified: Boolean(data.verified),
          isCityHost: Boolean(data.isCityHost),
          interests: Array.isArray(data.interests)
            ? (data.interests as string[]).slice(0, 20)
            : [],
          mainPhoto: sanitizeImageOrDataUrl(String(data.mainPhoto || ''), 65000),
          galleryPhotos: Array.isArray(data.galleryPhotos)
            ? (data.galleryPhotos as unknown[])
                .map((p) => sanitizeImageOrDataUrl(String(p || ''), 90000))
                .filter(Boolean)
                .slice(0, 3)
            : [],
          bioQuote: String(data.bioQuote || '').slice(0, 280),
          isPublished: Boolean(data.isPublished),
          accountStatus:
            data.accountStatus === 'restricted' || data.accountStatus === 'banned'
              ? data.accountStatus
              : ('active' as const),
          updatedAtLabel: ts,
          updatedAtMs,
        };
      })
      .filter((s) => s.accountStatus === 'active' && s.isPublished);

    items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return items.map(({updatedAtMs: _ignored, ...rest}) => rest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'memberShowcases');
  }
}

export async function saveMemberShowcase(
  uid: string,
  profile: UserProfile,
  payload: {
    mainPhoto: string;
    galleryPhotos: string[];
    bioQuote: string;
    isPublished: boolean;
  }
): Promise<void> {
  const cleanMain = sanitizeImageOrDataUrl(payload.mainPhoto, 65000);
  const cleanGallery = payload.galleryPhotos
    .map((p) => sanitizeImageOrDataUrl(p, 90000))
    .filter(Boolean)
    .slice(0, 3);
  const cleanQuote = cleanStr(payload.bioQuote, 280, '');
  const canPublish = payload.isPublished && (profile.accountStatus || 'active') === 'active';

  try {
    let pubVerified = Boolean(profile.verified);
    let pubHost = Boolean(profile.isCityHost);
    try {
      const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
      if (pubSnap.exists()) {
        pubVerified = Boolean(pubSnap.data().verified);
        pubHost = Boolean(pubSnap.data().isCityHost);
      } else {
        pubVerified = false;
        pubHost = false;
      }
    } catch {
      // Keep profile flags
    }

    const showRef = doc(db, 'memberShowcases', uid);
    const existingShow = await getDoc(showRef);
    const sanitizedInterests = profile.interests
      .map((i) => cleanStr(i, 40))
      .filter(Boolean)
      .slice(0, 20);

    const showcaseFields = {
      firstName: cleanStr(profile.name, 40, 'Member'),
      city: cleanStr(profile.city, 60, 'Austin, Texas'),
      ageBracket: computeAgeBracket(profile.dob),
      verified: pubVerified,
      isCityHost: pubHost,
      interests: sanitizedInterests,
      mainPhoto: cleanMain,
      galleryPhotos: cleanGallery,
      bioQuote: cleanQuote,
      isPublished: canPublish,
      updatedAt: serverTimestamp(),
    };

    if (!existingShow.exists()) {
      await setDoc(showRef, {
        uid,
        ...showcaseFields,
        accountStatus: 'active',
      });
    } else {
      await updateDoc(showRef, showcaseFields);
    }

    const usrSnap = await getDoc(doc(db, 'users', uid));
    if (usrSnap.exists() && cleanMain !== String(usrSnap.data().avatarUrl || '')) {
      await updateDoc(doc(db, 'users', uid), {
        avatarUrl: cleanMain,
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
    if (pubSnap.exists() && cleanMain !== String(pubSnap.data().avatarUrl || '')) {
      await updateDoc(doc(db, 'memberProfiles', uid), {
        avatarUrl: cleanMain,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `memberShowcases/${uid}`);
  }
}

export async function adminSeedCommunityProfiles(): Promise<number> {
  const starterPeers = [
    {
      uid: 'seed_maya_austin',
      firstName: 'Maya',
      ageBracket: '25–29',
      approxAge: 28,
      gender: 'Female',
      city: 'Austin, Texas',
      areaLabel: 'Downtown & Lady Bird Lake',
      approxLat: 30.27,
      approxLng: -97.74,
      language: 'English',
      avatarUrl: IMAGES.cafeTalk,
      interests: ['Walking', 'Conversation', 'Reading', 'Arts & Crafts'],
      vibeTags: ['Calm & Deep', 'Balanced Contributor', 'Morning Coffee & Walks', 'Warm & Thoughtful'],
      selectedSlot: 'Sat 10:30 AM · Morning Coffee & Walk',
      groupMode: 'mixed',
      verified: true,
      accountStatus: 'active',
      activeGroupId: '',
      isSeeded: true,
      galleryPhotos: [IMAGES.parkWalk, IMAGES.bookClub, IMAGES.creativeTable],
      bioQuote:
        'Good mornings start with filter coffee, an unhurried walk by the lake, and honest conversations without checking our phones.',
    },
    {
      uid: 'seed_rohan_austin',
      firstName: 'Rohan',
      ageBracket: '25–29',
      approxAge: 29,
      gender: 'Male',
      city: 'Austin, Texas',
      areaLabel: 'South Congress',
      approxLat: 30.25,
      approxLng: -97.75,
      language: 'English / Hindi',
      avatarUrl: IMAGES.creativeTable,
      interests: ['Films', 'Conversation', 'Walking', 'Technology'],
      vibeTags: ['Lively & Spontaneous', 'Storyteller', 'Afternoon Games & Culture', 'Playful & Witty'],
      selectedSlot: 'Sat 10:30 AM · Morning Coffee & Walk',
      groupMode: 'mixed',
      verified: true,
      accountStatus: 'active',
      activeGroupId: '',
      isSeeded: true,
      galleryPhotos: [IMAGES.cafeTalk, IMAGES.groupLakeside, IMAGES.bookClub],
      bioQuote:
        'Always down for indie cinema debates, weekend board games, and finding the best chai spot in town with curious people.',
    },
    {
      uid: 'seed_elena_austin',
      firstName: 'Elena',
      ageBracket: '25–29',
      approxAge: 27,
      gender: 'Female',
      city: 'Austin, Texas',
      areaLabel: 'East Austin',
      approxLat: 30.26,
      approxLng: -97.72,
      language: 'English',
      avatarUrl: IMAGES.bookClub,
      interests: ['Reading', 'Arts & Crafts', 'Conversation', 'Music'],
      vibeTags: ['Calm & Deep', 'Thoughtful Listener', 'Morning Coffee & Walks', 'Warm & Thoughtful'],
      selectedSlot: 'Sat 10:30 AM · Morning Coffee & Walk',
      groupMode: 'women_only',
      verified: true,
      accountStatus: 'active',
      activeGroupId: '',
      isSeeded: true,
      galleryPhotos: [IMAGES.creativeTable, IMAGES.cafeTalk, IMAGES.parkWalk],
      bioQuote:
        'Collecting quiet Sunday bookshop recommendations, watercolor sketchbooks, and thoughtful new friendships in East Austin.',
    },
    {
      uid: 'seed_devon_austin',
      firstName: 'Devon',
      ageBracket: '30–34',
      approxAge: 31,
      gender: 'Male',
      city: 'Austin, Texas',
      areaLabel: 'Zilker Park',
      approxLat: 30.27,
      approxLng: -97.77,
      language: 'English',
      avatarUrl: IMAGES.groupLakeside,
      interests: ['Walking', 'Music', 'Board Games', 'Nature'],
      vibeTags: ['Lively & Spontaneous', 'Balanced Contributor', 'Morning Coffee & Walks', 'Playful & Witty'],
      selectedSlot: 'Sun 3:00 PM · Afternoon Games & Books',
      groupMode: 'mixed',
      verified: true,
      accountStatus: 'active',
      activeGroupId: '',
      isSeeded: true,
      galleryPhotos: [IMAGES.parkWalk, IMAGES.creativeTable, IMAGES.cafeTalk],
      bioQuote:
        'Real friendships are built at real tables. Bring your favorite vinyl pick or strategy game and let us meet outdoors.',
    },
  ];

  try {
    const batch = writeBatch(db);
    let count = 0;
    let totalWrites = 0;
    for (const peer of starterPeers) {
      const {galleryPhotos, bioQuote, ...publicPeer} = peer;
      const ref = doc(db, 'memberProfiles', peer.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          ...publicPeer,
          updatedAt: serverTimestamp(),
        });
        count += 1;
        totalWrites += 1;
      }
      const showRef = doc(db, 'memberShowcases', peer.uid);
      const showSnap = await getDoc(showRef);
      if (!showSnap.exists()) {
        batch.set(showRef, {
          uid: peer.uid,
          firstName: peer.firstName,
          city: peer.city,
          ageBracket: peer.ageBracket,
          verified: true,
          isCityHost: false,
          interests: peer.interests,
          mainPhoto: peer.avatarUrl,
          galleryPhotos,
          bioQuote,
          isPublished: true,
          accountStatus: 'active',
          updatedAt: serverTimestamp(),
        });
        totalWrites += 1;
      }
    }
    if (totalWrites > 0) {
      await batch.commit();
    }
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'memberProfiles');
  }
}

export function formatFirestoreChatMessages(
  docs: {id: string; data: () => Record<string, unknown>}[]
): ChatMessage[] {
  return docs.map((d) => {
    const data = d.data();
    const ts =
      data.createdAt instanceof Timestamp
        ? data.createdAt.toDate().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})
        : 'Now';
    return {
      id: d.id,
      senderId: String(data.senderId || ''),
      senderName: String(data.senderName || 'Member'),
      text: String(data.text || ''),
      timestamp: ts,
      isSystem: Boolean(data.isSystem),
      flaggedWarning: data.flaggedWarning ? String(data.flaggedWarning) : undefined,
    };
  });
}

export function formatVenueProposals(
  docs: {id: string; data: () => Record<string, unknown>}[]
): VenueProposal[] {
  return docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      proposerUid: String(data.proposerUid || ''),
      proposerName: String(data.proposerName || 'Member'),
      venueType: String(data.venueType || 'Cafe'),
      venueName: String(data.venueName || ''),
      areaHint: String(data.areaHint || ''),
      mapUrl: String(data.mapUrl || ''),
      meetupDay: String(data.meetupDay || 'Saturday'),
      meetupTime: String(data.meetupTime || '10:30 AM'),
      voterUids: Array.isArray(data.voterUids) ? (data.voterUids as string[]) : [],
    };
  });
}

export function formatUserNotifications(
  docs: {id: string; data: () => Record<string, unknown>}[]
): UserNotification[] {
  return docs.map((d) => {
    const data = d.data();
    const ts =
      data.createdAt instanceof Timestamp
        ? data.createdAt.toDate().toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Just now';
    return {
      id: d.id,
      uid: String(data.uid || ''),
      title: String(data.title || 'Update'),
      body: String(data.body || ''),
      category:
        data.category === 'verification' ||
        data.category === 'group' ||
        data.category === 'venue' ||
        data.category === 'connection' ||
        data.category === 'safety' ||
        data.category === 'club' ||
        data.category === 'referral' ||
        data.category === 'host'
          ? data.category
          : 'group',
      read: Boolean(data.read),
      createdAt: ts,
    };
  });
}

export function formatBillingReceipts(
  docs: {id: string; data: () => Record<string, unknown>}[]
): PaymentReceipt[] {
  return docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      date: String(data.dateLabel || 'Dec 16, 2026'),
      label: String(data.label || 'KnoUs Pass'),
      amount: String(data.amount || '$0.00'),
      status:
        data.status === 'Paid' ||
        data.status === 'Active' ||
        data.status === 'Cancelled' ||
        data.status === 'Refunded'
          ? data.status
          : 'Complimentary',
      note: String(data.note || ''),
    };
  });
}

export function formatGroupSnapshot(
  groupId: string,
  data: Record<string, unknown>
): SocialGroup {
  return {
    id: groupId,
    title: String(data.title || 'Your Matched Group'),
    city: String(data.city || 'Austin, Texas'),
    groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
    sharedInterests: Array.isArray(data.sharedInterests) ? (data.sharedInterests as string[]) : [],
    memberCount: Number(data.memberCount || 1),
    status:
      data.status === 'expired' || data.status === 'completed' ? data.status : 'active',
    venueType: String(data.venueType || 'Cafe'),
    venueName: String(data.venueName || 'Public Cafe'),
    meetupDay: String(data.meetupDay || 'Saturday'),
    meetupTime: String(data.meetupTime || '10:30 AM'),
    scheduledSlot: String(data.scheduledSlot || 'Sat 10:30 AM · Morning Coffee & Walk'),
    confirmedVenueLink: String(data.confirmedVenueLink || ''),
    meetupConfirmed: Boolean(data.meetupConfirmed),
    createdBy: String(data.createdBy || ''),
    expiresAtMs: Number(data.expiresAtMs || Date.now() + 48 * 3600 * 1000),
  };
}

export function formatGroupMembersSnapshot(
  uid: string,
  docs: {id: string; data: () => Record<string, unknown>}[],
  blockedMemberIds: string[],
  myLat = 30.27,
  myLng = -97.74
): GroupMember[] {
  return docs
    .filter((d) => d.id !== uid)
    .filter((d) => !blockedMemberIds.includes(d.id))
    .filter((d) => d.data().status !== 'left')
    .map((d) => {
      const data = d.data();
      const checkIn: MeetupCheckInState =
        data.meetupCheckIn === 'checked_in' || data.meetupCheckIn === 'home_safe'
          ? data.meetupCheckIn
          : 'none';
      return {
        id: d.id,
        firstName: String(data.firstName || 'Member'),
        ageBracket: String(data.ageBracket || '25–34'),
        gender: String(data.gender || 'Prefer not to say'),
        avatarUrl: String(data.avatarUrl || ''),
        sharedInterests: Array.isArray(data.sharedInterests) ? (data.sharedInterests as string[]) : [],
        vibeTags: Array.isArray(data.vibeTags) ? (data.vibeTags as string[]) : [],
        distanceHint: `${haversineKm(myLat, myLng, 30.27, -97.74)} km zone`,
        verified: Boolean(data.verified),
        isCityHost: Boolean(data.isCityHost),
        mutualInterestLikely: false,
        meetupsTogether: 0,
        status: data.status === 'left' ? 'left' : 'active',
        meetupCheckIn: checkIn,
      };
    });
}

// --- FEATURE 1: NO-SHOW RELIABILITY SHIELD (INTERNAL ATTENDANCE SCORE) ---

export async function recordOwnAttendanceOutcome(
  uid: string,
  attended: boolean,
  currentStats: {meetupsAttended: number; noShowCount: number}
): Promise<{reliabilityScore: number; meetupsAttended: number; noShowCount: number}> {
  const nextAttended = attended ? currentStats.meetupsAttended + 1 : currentStats.meetupsAttended;
  const nextNoShow = attended ? currentStats.noShowCount : currentStats.noShowCount + 1;
  const totalEvents = Math.max(1, nextAttended + nextNoShow);
  const nextScore = Math.max(
    10,
    Math.min(100, Math.round(((nextAttended + 2) / (totalEvents + 2)) * 100 - nextNoShow * 8))
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      reliabilityScore: nextScore,
      meetupsAttended: nextAttended,
      noShowCount: nextNoShow,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'memberProfiles', uid), {
      reliabilityScore: nextScore,
      meetupsAttended: nextAttended,
      noShowCount: nextNoShow,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await createUserNotification(
      uid,
      attended ? 'Meetup Attendance Recorded' : 'Missed Meetup Logged',
      attended
        ? `Thank you for showing up! Your private internal Reliability Score is now ${nextScore}/100 (${nextAttended} attended).`
        : `A no-show was logged on your private Reliability Shield (${nextScore}/100). Consistent attendance keeps matching priority high.`,
      'group'
    );
    return {
      reliabilityScore: nextScore,
      meetupsAttended: nextAttended,
      noShowCount: nextNoShow,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitPeerAttendanceMark(
  groupId: string,
  reporterUid: string,
  targetUid: string,
  targetName: string,
  attended: boolean
): Promise<void> {
  const recordId = `${reporterUid}_${targetUid}`;
  const ref = doc(db, 'groups', groupId, 'attendance', recordId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      id: recordId,
      groupId,
      reporterUid,
      targetUid,
      targetName: cleanStr(targetName, 40, 'Member'),
      attended,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/attendance/${recordId}`);
  }
}

export async function fetchGroupAttendanceMarks(groupId: string): Promise<GroupAttendanceMark[]> {
  try {
    const snap = await getDocs(query(collection(db, 'groups', groupId, 'attendance'), limit(40)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        groupId: String(data.groupId || groupId),
        reporterUid: String(data.reporterUid || ''),
        targetUid: String(data.targetUid || ''),
        targetName: String(data.targetName || 'Member'),
        attended: Boolean(data.attended),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/attendance`);
  }
}

// --- FEATURE 2: 4-WEEK TOPIC MICRO-CLUBS ---

export async function fetchTopicClubs(): Promise<TopicClub[]> {
  try {
    const snap = await getDocs(query(collection(db, 'clubs'), limit(30)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'KnoUs Micro-Club'),
        topic: String(data.topic || 'Morning Coffee & Walk'),
        description: String(data.description || ''),
        city: String(data.city || 'Austin, Texas'),
        scheduleLabel: String(data.scheduleLabel || 'Sundays · 10:00 AM · 4-Week Circle'),
        groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
        weekNumber: Number(data.weekNumber || 1),
        totalWeeks: 4,
        memberCount: Number(data.memberCount || 1),
        hostUid: String(data.hostUid || ''),
        hostName: String(data.hostName || 'Member'),
        status: data.status === 'completed' ? 'completed' : 'active',
        isSeeded: Boolean(data.isSeeded),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clubs');
  }
}

export async function fetchUserJoinedClubIds(uid: string, clubIds: string[]): Promise<string[]> {
  if (clubIds.length === 0) return [];
  try {
    const checks = await Promise.all(
      clubIds.slice(0, 20).map(async (cid) => {
        const s = await getDoc(doc(db, 'clubs', cid, 'members', uid));
        return s.exists() ? cid : null;
      })
    );
    return checks.filter((c): c is string => Boolean(c));
  } catch {
    return [];
  }
}

export async function createTopicClub(
  uid: string,
  hostName: string,
  avatarUrl: string,
  isCityHost: boolean,
  input: {
    title: string;
    topic: string;
    description: string;
    city: string;
    scheduleLabel: string;
    groupMode: 'mixed' | 'women_only';
  }
): Promise<string> {
  const clubId = `club_${Date.now()}_${uid.slice(0, 6)}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clubs', clubId), {
      id: clubId,
      title: cleanStr(input.title, 80, '4-Week Social Club'),
      topic: cleanStr(input.topic, 40, 'Morning Coffee & Walk'),
      description: cleanStr(input.description, 400, 'Recurring 4-week verified friendship circle.'),
      city: cleanStr(input.city, 60, 'Austin, Texas'),
      scheduleLabel: cleanStr(input.scheduleLabel, 80, 'Sundays · 10:00 AM · 4-Week Circle'),
      groupMode: input.groupMode,
      weekNumber: 1,
      totalWeeks: 4,
      memberCount: 1,
      hostUid: uid,
      hostName: cleanStr(hostName, 40, 'Host'),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'clubs', clubId, 'members', uid), {
      uid,
      firstName: cleanStr(hostName, 40, 'Host'),
      avatarUrl: sanitizeImageOrDataUrl(avatarUrl, 65000),
      isCityHost,
      role: 'host',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    await createUserNotification(
      uid,
      '4-Week Micro-Club Created',
      `Your topic club "${cleanStr(input.title, 80)}" is live for members in ${cleanStr(input.city, 60)}.`,
      'club'
    );
    return clubId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clubs/${clubId}`);
  }
}

export async function joinTopicClub(
  clubId: string,
  currentCount: number,
  uid: string,
  firstName: string,
  avatarUrl: string,
  isCityHost: boolean
): Promise<void> {
  try {
    const memSnap = await getDoc(doc(db, 'clubs', clubId, 'members', uid));
    if (memSnap.exists()) return;
    const nextCount = Math.min(24, Math.max(1, currentCount + 1));
    const batch = writeBatch(db);
    batch.set(doc(db, 'clubs', clubId, 'members', uid), {
      uid,
      firstName: cleanStr(firstName, 40, 'Member'),
      avatarUrl: sanitizeImageOrDataUrl(avatarUrl, 65000),
      isCityHost,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'clubs', clubId), {
      memberCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clubs/${clubId}`);
  }
}

export async function leaveTopicClub(
  clubId: string,
  currentCount: number,
  uid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'clubs', clubId, 'members', uid));
    if (currentCount > 1) {
      batch.update(doc(db, 'clubs', clubId), {
        memberCount: currentCount - 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clubs/${clubId}/members/${uid}`);
  }
}

export async function advanceClubWeek(clubId: string, currentWeek: number): Promise<void> {
  const nextWeek = Math.min(4, currentWeek + 1);
  const nextStatus = currentWeek >= 4 ? 'completed' : 'active';
  try {
    await updateDoc(doc(db, 'clubs', clubId), {
      weekNumber: nextWeek,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clubs/${clubId}`);
  }
}

export async function sendClubChatMessage(
  clubId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const cleaned = cleanStr(text, 1000);
  if (!cleaned) return;
  try {
    const msgRef = doc(collection(db, 'clubs', clubId, 'messages'));
    await setDoc(msgRef, {
      senderId,
      senderName: cleanStr(senderName, 40, 'Member'),
      text: cleaned,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clubs/${clubId}/messages`);
  }
}

export function formatClubMembersSnapshot(
  docs: {id: string; data: () => Record<string, unknown>}[]
): ClubMember[] {
  return docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      firstName: String(data.firstName || 'Member'),
      avatarUrl: String(data.avatarUrl || ''),
      isCityHost: Boolean(data.isCityHost),
      role: data.role === 'host' ? 'host' : 'member',
    };
  });
}

// --- FEATURE 3: VERIFIED CITY HOST / AMBASSADOR PROGRAM ---

export async function activateCityHostStatus(
  uid: string,
  firstName: string,
  meetupsAttended: number
): Promise<void> {
  if (meetupsAttended < 3) {
    throw new Error('Complete at least 3 verified meetups (or ask Admin) to unlock City Host.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      isCityHost: true,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'memberProfiles', uid), {
      isCityHost: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    await createBillingReceipt(uid, {
      id: 'rcpt-city-host',
      dateLabel: todayLabel,
      label: 'Verified City Host Pass',
      amount: '$0.00',
      status: 'Complimentary',
      note: 'Complimentary Ambassador status unlocked after 3+ verified meetups',
    });
    await createUserNotification(
      uid,
      'Verified City Host Activated',
      `Congratulations ${cleanStr(firstName, 40)}! Your Verified City Host badge and complimentary Host Pass are now live.`,
      'host'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminSetMemberCityHost(
  targetUid: string,
  isCityHost: boolean
): Promise<void> {
  try {
    const pubSnap = await getDoc(doc(db, 'memberProfiles', targetUid));
    if (pubSnap.exists()) {
      await updateDoc(doc(db, 'memberProfiles', targetUid), {
        isCityHost,
        updatedAt: serverTimestamp(),
      });
    }
    const usrSnap = await getDoc(doc(db, 'users', targetUid));
    if (usrSnap.exists()) {
      await updateDoc(doc(db, 'users', targetUid), {
        isCityHost,
        updatedAt: serverTimestamp(),
      });
    }
    const showSnap = await getDoc(doc(db, 'memberShowcases', targetUid));
    if (showSnap.exists()) {
      await updateDoc(doc(db, 'memberShowcases', targetUid), {
        isCityHost,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memberProfiles/${targetUid}`);
  }
}

// --- FEATURE 4: LOCAL CAFE & ACTIVITY PERKS ---

export async function fetchPartnerVenues(includeInactive = false): Promise<PartnerVenue[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'partnerVenues'), limit(30))
      : query(collection(db, 'partnerVenues'), where('active', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        category: String(data.category || 'Cafe'),
        city: String(data.city || 'Austin, Texas'),
        areaHint: String(data.areaHint || ''),
        perkTitle: String(data.perkTitle || ''),
        perkDetails: String(data.perkDetails || ''),
        passCodePrefix: String(data.passCodePrefix || 'KNOUS'),
        mapUrl: String(data.mapUrl || ''),
        active: Boolean(data.active),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'partnerVenues');
  }
}

export async function adminCreatePartnerVenue(input: {
  name: string;
  category: string;
  city: string;
  areaHint: string;
  perkTitle: string;
  perkDetails: string;
  passCodePrefix: string;
  mapUrl: string;
}): Promise<void> {
  const partnerId = `perk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'partnerVenues', partnerId), {
      id: partnerId,
      name: cleanStr(input.name, 100, 'Partner Venue'),
      category: cleanStr(input.category, 40, 'Cafe'),
      city: cleanStr(input.city, 60, 'Austin, Texas'),
      areaHint: cleanStr(input.areaHint, 120, 'Central Zone'),
      perkTitle: cleanStr(input.perkTitle, 100, '10% KnoUs Group Perk'),
      perkDetails: cleanStr(input.perkDetails, 300, 'Show KnoUs pass in person. KnoUs never books tables.'),
      passCodePrefix: cleanStr(input.passCodePrefix.toUpperCase(), 24, 'KNOUS-PERK'),
      mapUrl: cleanStr(input.mapUrl, 300, ''),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `partnerVenues/${partnerId}`);
  }
}

export async function adminTogglePartnerVenueActive(
  partnerId: string,
  active: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'partnerVenues', partnerId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `partnerVenues/${partnerId}`);
  }
}

export async function adminSeedClubsAndPerks(): Promise<{clubsAdded: number; perksAdded: number}> {
  let clubsAdded = 0;
  let perksAdded = 0;
  try {
    const batch = writeBatch(db);
    for (const tpl of STARTER_CLUB_TEMPLATES) {
      const ref = doc(db, 'clubs', tpl.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          ...tpl,
          memberCount: 1,
          status: 'active',
          isSeeded: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        clubsAdded += 1;
      }
    }
    for (const perk of STARTER_PARTNER_PERKS) {
      const ref = doc(db, 'partnerVenues', perk.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          ...perk,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        perksAdded += 1;
      }
    }
    if (clubsAdded > 0 || perksAdded > 0) {
      await batch.commit();
    }
    return {clubsAdded, perksAdded};
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'clubs-and-perks');
  }
}

// --- FEATURE 5: VERIFIED +1 FRIEND REFERRAL PASS ---

export async function fetchUserReferrals(uid: string): Promise<ReferralPass[]> {
  try {
    const [createdSnap, redeemedSnap] = await Promise.all([
      getDocs(query(collection(db, 'referrals'), where('creatorUid', '==', uid), limit(20))),
      getDocs(query(collection(db, 'referrals'), where('redeemedByUid', '==', uid), limit(10))),
    ]);
    const map = new Map<string, ReferralPass>();
    [...createdSnap.docs, ...redeemedSnap.docs].forEach((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate().toLocaleDateString()
          : 'Recent';
      map.set(d.id, {
        code: String(data.code || d.id),
        creatorUid: String(data.creatorUid || ''),
        creatorName: String(data.creatorName || 'Member'),
        city: String(data.city || 'Austin, Texas'),
        status: data.status === 'redeemed' ? 'redeemed' : 'available',
        redeemedByUid: String(data.redeemedByUid || ''),
        redeemedByName: String(data.redeemedByName || ''),
        createdAt: ts,
      });
    });
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'referrals');
  }
}

export async function createReferralPass(
  uid: string,
  creatorName: string,
  city: string
): Promise<string> {
  const randomSuffix = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const code = `KNOUS-${randomSuffix.padEnd(6, '7')}`;
  try {
    await setDoc(doc(db, 'referrals', code), {
      code,
      creatorUid: uid,
      creatorName: cleanStr(creatorName, 40, 'Member'),
      city: cleanStr(city, 60, 'Austin, Texas'),
      status: 'available',
      redeemedByUid: '',
      redeemedByName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `referrals/${code}`);
  }
}

export async function redeemReferralCode(
  rawCode: string,
  redeemerUid: string,
  redeemerName: string
): Promise<{creatorName: string; code: string}> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (!code || code.length < 4) {
    throw new Error('Please enter a valid KnoUs friend invite code (e.g., KNOUS-XXXXXX).');
  }
  const ref = doc(db, 'referrals', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Referral code not found. Double-check the spelling with your friend.');
    }
    const data = snap.data();
    if (data.creatorUid === redeemerUid) {
      throw new Error('You cannot redeem your own referral pass.');
    }
    if (data.status === 'redeemed') {
      throw new Error('This +1 Friend Referral Pass has already been redeemed.');
    }

    const batch = writeBatch(db);
    batch.update(ref, {
      status: 'redeemed',
      redeemedByUid: redeemerUid,
      redeemedByName: cleanStr(redeemerName, 40, 'Member'),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', redeemerUid), {
      referredByCode: code,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const creatorName = String(data.creatorName || 'A verified member');
    await createUserNotification(
      redeemerUid,
      '+1 Friend Pass Activated',
      `You redeemed ${creatorName}'s invite (${code}). Welcome to KnoUs!`,
      'referral'
    );
    sendTransactionalEmail('referral_redeemed', {
      firstName: redeemerName,
      referralCode: code,
    }).catch(() => {});
    return {creatorName, code};
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Firestore')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `referrals/${code}`);
  }
}

export async function fetchAdminMemberDirectory(): Promise<MemberPublicProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'memberProfiles'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        firstName: String(data.firstName || 'Member'),
        ageBracket: String(data.ageBracket || '25–34'),
        approxAge: Number(data.approxAge || 28),
        gender: String(data.gender || 'Prefer not to say'),
        city: String(data.city || 'Austin, Texas'),
        areaLabel: String(data.areaLabel || ''),
        approxLat: Number(data.approxLat || 30.27),
        approxLng: Number(data.approxLng || -97.74),
        language: String(data.language || 'English'),
        avatarUrl: String(data.avatarUrl || ''),
        interests: Array.isArray(data.interests) ? (data.interests as string[]) : [],
        vibeTags: Array.isArray(data.vibeTags) ? (data.vibeTags as string[]) : [],
        groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
        verified: Boolean(data.verified),
        reliabilityScore:
          typeof data.reliabilityScore === 'number' ? data.reliabilityScore : 100,
        meetupsAttended:
          typeof data.meetupsAttended === 'number' ? data.meetupsAttended : 0,
        noShowCount: typeof data.noShowCount === 'number' ? data.noShowCount : 0,
        isCityHost: Boolean(data.isCityHost),
        accountStatus:
          data.accountStatus === 'restricted' || data.accountStatus === 'banned'
            ? data.accountStatus
            : 'active',
        activeGroupId: String(data.activeGroupId || ''),
        isSeeded: Boolean(data.isSeeded),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'memberProfiles');
  }
}

export interface IntegrationStatus {
  diditConfigured: boolean;
  diditWebhookConfigured: boolean;
  resendConfigured: boolean;
  customDomainEmailConfigured: boolean;
  dodoConfigured?: boolean;
  dodoWebhookConfigured?: boolean;
  dodoMode?: 'test' | 'live' | 'unconfigured';
  dodoMissingSecrets?: string[];
}

export async function fetchIntegrationStatus(): Promise<IntegrationStatus> {
  const res = await fetch('/api/integrations/status');
  if (!res.ok) {
    throw new Error('Could not check server integration readiness.');
  }
  return (await res.json()) as IntegrationStatus;
}

async function getBearerAuthHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Please sign in again before verifying.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function createDiditVerificationSession(): Promise<{
  mode: 'didit_live' | 'config_required';
  sessionId?: string;
  url?: string;
  status?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/didit/session', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not start Didit verification.');
  }
  return json;
}

export async function checkDiditVerificationDecision(sessionId: string): Promise<{
  mode: 'didit_live' | 'config_required';
  sessionId?: string;
  status?: string;
  approved?: boolean;
  documentType?: string;
  issuingCountry?: string;
  ageOver18?: boolean;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch(`/api/didit/session/${encodeURIComponent(sessionId)}/decision`, {
    method: 'GET',
    headers,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not check Didit status.');
  }
  return json;
}

export async function createDodoCheckoutSession(
  plan: 'verification' | 'single' | 'monthly',
  customerName: string
): Promise<{
  mode: 'dodo_live' | 'config_required';
  dodoMode?: 'test' | 'live';
  sessionId?: string;
  checkoutUrl?: string;
  plan?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/dodo/checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify({plan, customerName}),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not start Dodo checkout session.');
  }
  return json;
}

export async function checkDodoCheckoutStatus(sessionId: string): Promise<{
  mode: 'dodo_live' | 'config_required';
  dodoMode?: 'test' | 'live';
  sessionId?: string;
  paymentId?: string;
  subscriptionId?: string;
  paymentStatus?: string;
  succeeded?: boolean;
  plan?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch(`/api/dodo/checkout/${encodeURIComponent(sessionId)}`, {
    method: 'GET',
    headers,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not check Dodo checkout status.');
  }
  return json;
}

export async function checkDodoPaymentStatus(paymentId: string): Promise<{
  mode: 'dodo_live' | 'config_required';
  dodoMode?: 'test' | 'live';
  sessionId?: string;
  paymentId?: string;
  subscriptionId?: string;
  paymentStatus?: string;
  succeeded?: boolean;
  plan?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch(`/api/dodo/payment/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not check Dodo payment status.');
  }
  return json;
}

export async function checkDodoSubscriptionStatus(subscriptionId: string): Promise<{
  mode: 'dodo_live' | 'config_required';
  dodoMode?: 'test' | 'live';
  sessionId?: string;
  paymentId?: string;
  subscriptionId?: string;
  paymentStatus?: string;
  succeeded?: boolean;
  plan?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch(`/api/dodo/subscription/${encodeURIComponent(subscriptionId)}`, {
    method: 'GET',
    headers,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not check Dodo subscription status.');
  }
  return json;
}

export async function cancelDodoSubscription(subscriptionId: string): Promise<{
  mode: 'dodo_live' | 'config_required';
  subscriptionId?: string;
  cancelAtNextBillingDate?: boolean;
  status?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/dodo/subscriptions/cancel', {
    method: 'POST',
    headers,
    body: JSON.stringify({subscriptionId}),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not cancel Dodo subscription.');
  }
  return json;
}

export async function sendTransactionalEmail(
  type:
    | 'verification_confirmed'
    | 'group_matched'
    | 'meetup_confirmed'
    | 'mutual_connection'
    | 'referral_redeemed'
    | 'payment_confirmed'
    | 'test_email',
  data: Record<string, unknown>
): Promise<{
  mode: 'resend_live' | 'config_required';
  emailId?: string;
  recipient?: string;
  missingSecrets?: string[];
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/notifications/email', {
    method: 'POST',
    headers,
    body: JSON.stringify({type, data}),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not send email via Resend.');
  }
  return json;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  firstName: string;
  dob: string;
  city: string;
  verified: boolean;
  verificationPaid: boolean;
  membershipPlan: 'free_first' | 'single' | 'monthly';
  membershipCancelled: boolean;
  dodoSubscriptionId: string;
  dodoLastSessionId: string;
  reliabilityScore: number;
  meetupsAttended: number;
  noShowCount: number;
  isCityHost: boolean;
  accountStatus: 'active' | 'restricted' | 'banned';
  activeGroupId: string;
  createdAt: string;
}

export interface AdminPaymentRecord {
  id: string;
  uid: string;
  email: string;
  firstName: string;
  dateLabel: string;
  label: string;
  amount: string;
  amountNum: number;
  planType: 'verification' | 'single' | 'monthly' | 'complimentary' | 'other';
  status: PaymentReceipt['status'];
  note: string;
  createdAtMs: number;
}

export interface AdminGroupRecord {
  id: string;
  title: string;
  city: string;
  groupMode: 'mixed' | 'women_only';
  venueType: string;
  venueName: string;
  meetupDay: string;
  meetupTime: string;
  memberCount: number;
  status: 'active' | 'expired' | 'completed';
  createdBy: string;
  expiresAtMs: number;
  createdAt: string;
}

export interface AdminWaitlistEntry {
  id: string;
  email: string;
  city: string;
  createdAt: string;
}

export interface MasterAdminSnapshot {
  users: AdminUserRecord[];
  memberDirectory: MemberPublicProfile[];
  payments: AdminPaymentRecord[];
  groups: AdminGroupRecord[];
  clubs: TopicClub[];
  partnerVenues: PartnerVenue[];
  reports: SafetyReport[];
  appeals: AccountAppeal[];
  waitlist: AdminWaitlistEntry[];
  cityBreakdown: {city: string; members: number; waitlist: number}[];
  metrics: {
    totalRevenueUsd: number;
    verificationCount: number;
    verificationRevenueUsd: number;
    singlePassCount: number;
    singlePassRevenueUsd: number;
    monthlyCount: number;
    monthlyRevenueUsd: number;
    activeMonthlySubscribers: number;
    cancelledSubscribers: number;
    totalUsers: number;
    verifiedUsers: number;
    activeUsers: number;
    restrictedUsers: number;
    bannedUsers: number;
    totalGroups: number;
    activeGroups: number;
    completedGroups: number;
    totalClubs: number;
    pendingReports: number;
    pendingAppeals: number;
    waitlistCount: number;
  };
}

function classifyPaymentReceipt(
  label: string,
  amountStr: string,
  status: string
): {planType: AdminPaymentRecord['planType']; amountNum: number} {
  const numeric = Number(amountStr.replace(/[^0-9.]/g, '')) || 0;
  const lower = label.toLowerCase();
  if (status === 'Complimentary' || numeric === 0) {
    return {planType: 'complimentary', amountNum: 0};
  }
  if (lower.includes('verification') || Math.abs(numeric - 2.99) < 0.05) {
    return {planType: 'verification', amountNum: numeric};
  }
  if (lower.includes('monthly') || Math.abs(numeric - 14.99) < 0.05) {
    return {planType: 'monthly', amountNum: numeric};
  }
  if (lower.includes('single') || Math.abs(numeric - 3.99) < 0.05) {
    return {planType: 'single', amountNum: numeric};
  }
  return {planType: 'other', amountNum: numeric};
}

export async function fetchMasterAdminData(): Promise<MasterAdminSnapshot> {
  try {
    const [
      usersSnap,
      memSnap,
      grpSnap,
      clubsSnap,
      perksSnap,
      repSnap,
      aplSnap,
      waitSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(150))),
      getDocs(query(collection(db, 'memberProfiles'), limit(150))),
      getDocs(query(collection(db, 'groups'), limit(100))),
      getDocs(query(collection(db, 'clubs'), limit(100))),
      getDocs(query(collection(db, 'partnerVenues'), limit(100))),
      getDocs(query(collection(db, 'safetyReports'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'appeals'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(query(collection(db, 'waitlist'), orderBy('createdAt', 'desc'), limit(200))),
    ]);

    const users: AdminUserRecord[] = usersSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleDateString() : 'Recent';
      return {
        uid: d.id,
        email: String(data.email || ''),
        firstName: String(data.firstName || 'Member'),
        dob: String(data.dob || ''),
        city: String(data.city || 'Austin, Texas'),
        verified: Boolean(data.verified),
        verificationPaid: Boolean(data.verificationPaid),
        membershipPlan:
          data.membershipPlan === 'monthly' || data.membershipPlan === 'single'
            ? data.membershipPlan
            : 'free_first',
        membershipCancelled: Boolean(data.membershipCancelled),
        dodoSubscriptionId: String(data.dodoSubscriptionId || ''),
        dodoLastSessionId: String(data.dodoLastSessionId || ''),
        reliabilityScore:
          typeof data.reliabilityScore === 'number' ? data.reliabilityScore : 100,
        meetupsAttended:
          typeof data.meetupsAttended === 'number' ? data.meetupsAttended : 0,
        noShowCount: typeof data.noShowCount === 'number' ? data.noShowCount : 0,
        isCityHost: Boolean(data.isCityHost),
        accountStatus:
          data.accountStatus === 'restricted' || data.accountStatus === 'banned'
            ? data.accountStatus
            : 'active',
        activeGroupId: String(data.activeGroupId || ''),
        createdAt: ts,
      };
    });

    const userMap = new Map<string, AdminUserRecord>();
    users.forEach((u) => userMap.set(u.uid, u));

    // Fetch live receipts across all registered users in parallel
    const receiptSnaps = await Promise.all(
      users.map(async (u) => {
        try {
          const snap = await getDocs(
            query(collection(db, 'users', u.uid, 'receipts'), limit(25))
          );
          return {user: u, docs: snap.docs};
        } catch {
          return {user: u, docs: []};
        }
      })
    );

    const payments: AdminPaymentRecord[] = [];
    receiptSnaps.forEach(({user, docs}) => {
      docs.forEach((d) => {
        const data = d.data();
        const label = String(data.label || 'KnoUs Pass');
        const amount = String(data.amount || '$0.00');
        const status = (data.status || 'Paid') as PaymentReceipt['status'];
        const {planType, amountNum} = classifyPaymentReceipt(label, amount, status);
        const createdAtMs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        payments.push({
          id: d.id,
          uid: user.uid,
          email: user.email,
          firstName: user.firstName,
          dateLabel: String(data.dateLabel || 'Recent'),
          label,
          amount,
          amountNum,
          planType,
          status,
          note: String(data.note || ''),
          createdAtMs,
        });
      });
    });
    payments.sort((a, b) => b.createdAtMs - a.createdAtMs);

    const memberDirectory: MemberPublicProfile[] = memSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        firstName: String(data.firstName || 'Member'),
        ageBracket: String(data.ageBracket || '25–34'),
        approxAge: Number(data.approxAge || 28),
        gender: String(data.gender || 'Prefer not to say'),
        city: String(data.city || 'Austin, Texas'),
        areaLabel: String(data.areaLabel || ''),
        approxLat: Number(data.approxLat || 30.27),
        approxLng: Number(data.approxLng || -97.74),
        language: String(data.language || 'English'),
        avatarUrl: String(data.avatarUrl || ''),
        interests: Array.isArray(data.interests) ? (data.interests as string[]) : [],
        vibeTags: Array.isArray(data.vibeTags) ? (data.vibeTags as string[]) : [],
        groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
        verified: Boolean(data.verified),
        reliabilityScore:
          typeof data.reliabilityScore === 'number' ? data.reliabilityScore : 100,
        meetupsAttended:
          typeof data.meetupsAttended === 'number' ? data.meetupsAttended : 0,
        noShowCount: typeof data.noShowCount === 'number' ? data.noShowCount : 0,
        isCityHost: Boolean(data.isCityHost),
        accountStatus:
          data.accountStatus === 'restricted' || data.accountStatus === 'banned'
            ? data.accountStatus
            : 'active',
        activeGroupId: String(data.activeGroupId || ''),
        isSeeded: Boolean(data.isSeeded),
      };
    });

    const groups: AdminGroupRecord[] = grpSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        title: String(data.title || 'Social Group'),
        city: String(data.city || 'Austin, Texas'),
        groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
        venueType: String(data.venueType || 'Cafe'),
        venueName: String(data.venueName || 'Public Venue'),
        meetupDay: String(data.meetupDay || 'Saturday'),
        meetupTime: String(data.meetupTime || '10:30 AM'),
        memberCount: Number(data.memberCount || 1),
        status:
          data.status === 'completed' || data.status === 'expired' ? data.status : 'active',
        createdBy: String(data.createdBy || ''),
        expiresAtMs: Number(data.expiresAtMs || 0),
        createdAt: ts,
      };
    });

    const clubs: TopicClub[] = clubsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Club'),
        topic: String(data.topic || 'General'),
        description: String(data.description || ''),
        city: String(data.city || 'Austin, Texas'),
        scheduleLabel: String(data.scheduleLabel || ''),
        groupMode: data.groupMode === 'women_only' ? 'women_only' : 'mixed',
        weekNumber: Number(data.weekNumber || 1),
        totalWeeks: 4,
        memberCount: Number(data.memberCount || 1),
        hostUid: String(data.hostUid || ''),
        hostName: String(data.hostName || 'Host'),
        status: data.status === 'completed' ? 'completed' : 'active',
        isSeeded: Boolean(data.isSeeded),
      };
    });

    const partnerVenues: PartnerVenue[] = perksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        category: String(data.category || 'Cafe'),
        city: String(data.city || 'Austin, Texas'),
        areaHint: String(data.areaHint || ''),
        perkTitle: String(data.perkTitle || ''),
        perkDetails: String(data.perkDetails || ''),
        passCodePrefix: String(data.passCodePrefix || 'KNOUS-PERK'),
        mapUrl: String(data.mapUrl || ''),
        active: Boolean(data.active),
      };
    });

    const reports: SafetyReport[] = repSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        reporterUid: String(data.reporterUid || ''),
        reportedUid: String(data.reportedUid || ''),
        reportedMember: String(data.reportedMember || 'Member'),
        category: String(data.category || 'Misconduct'),
        severity: data.severity === 'Medium' ? 'Medium' : 'High',
        status: data.status || 'Pending Human Review',
        summary: String(data.summary || ''),
        createdAt: ts,
      };
    });

    const appeals: AccountAppeal[] = aplSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        uid: String(data.uid || ''),
        email: String(data.email || ''),
        firstName: String(data.firstName || 'Member'),
        message: String(data.message || ''),
        status: data.status || 'Pending Human Review',
        createdAt: ts,
      };
    });

    const waitlist: AdminWaitlistEntry[] = waitSnap.docs.map((d) => {
      const data = d.data();
      const ts =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toLocaleString() : 'Recent';
      return {
        id: d.id,
        email: String(data.email || ''),
        city: String(data.city || 'Austin, Texas'),
        createdAt: ts,
      };
    });

    const cityCounts = new Map<string, {members: number; waitlist: number}>();
    memberDirectory.forEach((m) => {
      const c = String(m.city || 'Austin, Texas');
      const cur = cityCounts.get(c) || {members: 0, waitlist: 0};
      cur.members += 1;
      cityCounts.set(c, cur);
    });
    waitlist.forEach((w) => {
      const c = String(w.city || 'Austin, Texas');
      const cur = cityCounts.get(c) || {members: 0, waitlist: 0};
      cur.waitlist += 1;
      cityCounts.set(c, cur);
    });
    const cityBreakdown = Array.from(cityCounts.entries())
      .map(([city, counts]) => ({city, ...counts}))
      .sort((a, b) => b.members + b.waitlist - (a.members + a.waitlist));

    const verPayments = payments.filter((p) => p.planType === 'verification');
    const singlePayments = payments.filter((p) => p.planType === 'single');
    const monthlyPayments = payments.filter((p) => p.planType === 'monthly');

    const totalRevenueUsd = payments.reduce((acc, p) => acc + p.amountNum, 0);
    const verificationRevenueUsd = verPayments.reduce((acc, p) => acc + p.amountNum, 0);
    const singlePassRevenueUsd = singlePayments.reduce((acc, p) => acc + p.amountNum, 0);
    const monthlyRevenueUsd = monthlyPayments.reduce((acc, p) => acc + p.amountNum, 0);

    return {
      users,
      memberDirectory,
      payments,
      groups,
      clubs,
      partnerVenues,
      reports,
      appeals,
      waitlist,
      cityBreakdown,
      metrics: {
        totalRevenueUsd,
        verificationCount: verPayments.length,
        verificationRevenueUsd,
        singlePassCount: singlePayments.length,
        singlePassRevenueUsd,
        monthlyCount: monthlyPayments.length,
        monthlyRevenueUsd,
        activeMonthlySubscribers: users.filter(
          (u) => u.membershipPlan === 'monthly' && !u.membershipCancelled
        ).length,
        cancelledSubscribers: users.filter((u) => u.membershipCancelled).length,
        totalUsers: users.length,
        verifiedUsers: users.filter((u) => u.verified).length,
        activeUsers: users.filter((u) => u.accountStatus === 'active').length,
        restrictedUsers: users.filter((u) => u.accountStatus === 'restricted').length,
        bannedUsers: users.filter((u) => u.accountStatus === 'banned').length,
        totalGroups: groups.length,
        activeGroups: groups.filter((g) => g.status === 'active').length,
        completedGroups: groups.filter((g) => g.status === 'completed').length,
        totalClubs: clubs.length,
        pendingReports: reports.filter(
          (r) => r.status === 'Pending Human Review' || r.status === 'Temporary Hold'
        ).length,
        pendingAppeals: appeals.filter((a) => a.status === 'Pending Human Review').length,
        waitlistCount: waitlist.length,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'master-admin-dashboard');
  }
}

export async function fetchGroupMembersForAdmin(groupId: string): Promise<
  {
    uid: string;
    firstName: string;
    status: string;
    meetupCheckIn: string;
    verified: boolean;
  }[]
> {
  try {
    const snap = await getDocs(query(collection(db, 'groups', groupId, 'members'), limit(20)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        firstName: String(data.firstName || 'Member'),
        status: String(data.status || 'active'),
        meetupCheckIn: String(data.meetupCheckIn || 'none'),
        verified: Boolean(data.verified),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/members`);
  }
}

export async function adminUpdateUserAccountStatus(
  uid: string,
  status: 'active' | 'restricted' | 'banned'
): Promise<void> {
  try {
    const usrSnap = await getDoc(doc(db, 'users', uid));
    if (usrSnap.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        accountStatus: status,
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
    if (pubSnap.exists()) {
      await updateDoc(doc(db, 'memberProfiles', uid), {
        accountStatus: status,
        updatedAt: serverTimestamp(),
      });
    }
    const showSnap = await getDoc(doc(db, 'memberShowcases', uid));
    if (showSnap.exists()) {
      await updateDoc(doc(db, 'memberShowcases', uid), {
        accountStatus: status,
        ...(status !== 'active' ? {isPublished: false} : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminSetUserVerified(uid: string, verified: boolean): Promise<void> {
  try {
    const usrSnap = await getDoc(doc(db, 'users', uid));
    if (usrSnap.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        verified,
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
    if (pubSnap.exists()) {
      await updateDoc(doc(db, 'memberProfiles', uid), {
        verified,
        updatedAt: serverTimestamp(),
      });
    }
    const showSnap = await getDoc(doc(db, 'memberShowcases', uid));
    if (showSnap.exists()) {
      await updateDoc(doc(db, 'memberShowcases', uid), {
        verified,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminAdjustUserReliability(
  uid: string,
  nextScore: number
): Promise<void> {
  const clamped = Math.max(0, Math.min(100, Math.round(nextScore)));
  try {
    const usrSnap = await getDoc(doc(db, 'users', uid));
    if (usrSnap.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        reliabilityScore: clamped,
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(doc(db, 'memberProfiles', uid));
    if (pubSnap.exists()) {
      await updateDoc(doc(db, 'memberProfiles', uid), {
        reliabilityScore: clamped,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminDeleteUserAccount(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
    await deleteDoc(doc(db, 'memberProfiles', uid));
    await deleteDoc(doc(db, 'memberShowcases', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function adminCancelUserSubscription(params: {
  uid: string;
  dodoSubscriptionId?: string;
  recipientEmail?: string;
  firstName?: string;
  sendEmail?: boolean;
}): Promise<{dodoCancelled: boolean; emailSent: boolean}> {
  let dodoCancelled = false;
  let emailSent = false;

  if (params.dodoSubscriptionId) {
    const headers = await getBearerAuthHeaders();
    const res = await fetch('/api/admin/dodo/subscriptions/cancel', {
      method: 'POST',
      headers,
      body: JSON.stringify({subscriptionId: params.dodoSubscriptionId}),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Could not cancel Dodo subscription.');
    }
    dodoCancelled = json.mode === 'dodo_live';
  }

  try {
    const usrSnap = await getDoc(doc(db, 'users', params.uid));
    if (usrSnap.exists()) {
      await updateDoc(doc(db, 'users', params.uid), {
        membershipCancelled: true,
        updatedAt: serverTimestamp(),
      });
    }

    await createBillingReceipt(params.uid, {
      id: `rcpt-admin-cancel-${Date.now()}`,
      dateLabel: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      label: 'Subscription Cancelled by Admin',
      amount: '$0.00',
      status: 'Cancelled',
      note: params.dodoSubscriptionId
        ? `Cancelled Dodo Subscription ${params.dodoSubscriptionId}`
        : 'Cancelled by KnoUs Administration',
    });

    await createUserNotification(
      params.uid,
      'Subscription Cancelled by Admin',
      'Your KnoUs membership subscription has been cancelled by KnoUs administration.',
      'safety'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${params.uid}`);
  }

  if (params.sendEmail && params.recipientEmail) {
    try {
      const headers = await getBearerAuthHeaders();
      const mailRes = await fetch('/api/admin/email/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          recipientEmail: params.recipientEmail,
          template: 'subscription_cancelled',
          firstName: params.firstName || 'Member',
        }),
      });
      const mailJson = await mailRes.json();
      emailSent = mailRes.ok && mailJson.mode === 'resend_live';
    } catch {
      emailSent = false;
    }
  }

  return {dodoCancelled, emailSent};
}

export async function adminSendEmailToUser(params: {
  uid?: string;
  recipientEmail: string;
  firstName?: string;
  template: 'final_warning' | 'subscription_cancelled' | 'custom_admin_notice';
  reason?: string;
  customSubject?: string;
  customMessage?: string;
}): Promise<{mode: 'resend_live' | 'config_required'; recipient?: string; missingSecrets?: string[]}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/admin/email/send', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      recipientEmail: params.recipientEmail,
      firstName: params.firstName || 'Member',
      template: params.template,
      reason: params.reason || '',
      customSubject: params.customSubject || '',
      customMessage: params.customMessage || '',
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not send email via Resend.');
  }

  if (params.uid) {
    const title =
      params.template === 'final_warning'
        ? 'Final Warning (Last Chance)'
        : params.template === 'subscription_cancelled'
        ? 'Subscription Cancelled'
        : params.customSubject || 'Notice from KnoUs Administration';
    const bodyText =
      params.template === 'final_warning'
        ? 'Final Warning: If another violation or complaint occurs, your subscription will be cancelled and your account will be permanently banned.'
        : params.customMessage || 'Please check your email inbox for an important notice from KnoUs.';
    await createUserNotification(params.uid, title, bodyText, 'safety').catch(() => {});
  }

  return json;
}

export async function adminUpdateGroupStatus(
  groupId: string,
  status: 'active' | 'expired' | 'completed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function adminRemoveMemberFromGroup(
  groupId: string,
  memberUid: string
): Promise<void> {
  try {
    const grpSnap = await getDoc(doc(db, 'groups', groupId));
    const currentCount = grpSnap.exists() ? Number(grpSnap.data().memberCount || 1) : 1;
    await deleteDoc(doc(db, 'groups', groupId, 'members', memberUid));
    if (grpSnap.exists()) {
      await updateDoc(doc(db, 'groups', groupId), {
        memberCount: Math.max(1, currentCount - 1),
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(doc(db, 'memberProfiles', memberUid));
    if (pubSnap.exists() && pubSnap.data().activeGroupId === groupId) {
      await updateDoc(doc(db, 'memberProfiles', memberUid), {
        activeGroupId: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${groupId}/members/${memberUid}`);
  }
}

export async function adminDeleteGroup(groupId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `groups/${groupId}`);
  }
}

export async function adminUpdateClubStatus(
  clubId: string,
  status: 'active' | 'completed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'clubs', clubId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `clubs/${clubId}`);
  }
}

export async function adminDeleteClub(clubId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clubs', clubId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clubs/${clubId}`);
  }
}

export async function adminDeletePartnerVenue(partnerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'partnerVenues', partnerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `partnerVenues/${partnerId}`);
  }
}

export async function adminDeleteSafetyReport(reportId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'safetyReports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `safetyReports/${reportId}`);
  }
}

export async function adminSendBroadcastNotification(params: {
  targetUids: string[];
  title: string;
  body: string;
  category: UserNotification['category'];
}): Promise<number> {
  let sent = 0;
  for (const uid of params.targetUids) {
    try {
      await createUserNotification(uid, params.title, params.body, params.category);
      sent += 1;
    } catch {
      // Skip invalid uid
    }
  }
  return sent;
}



export async function refundSingleMeetupPass(paymentId: string): Promise<{refunded: boolean; refundAmountUsd: string; note: string}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/dodo/refund-single', {
    method: 'POST',
    headers,
    body: JSON.stringify({ paymentId }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not process single pass refund.');
  }
  return json;
}

export async function cancelMonthlyProrated(subscriptionId: string, paymentId: string, usedMeetups: number): Promise<{
  refundCents: number;
  refundAmountUsd: string;
  dodoRefundIssued: boolean;
  note: string;
}> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/dodo/subscriptions/cancel-prorated', {
    method: 'POST',
    headers,
    body: JSON.stringify({ subscriptionId, paymentId, usedMeetups }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || 'Could not process prorated monthly cancellation.');
  }
  return json;
}
