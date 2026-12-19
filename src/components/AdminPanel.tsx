import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {User} from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  Ban,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  CreditCard,
  Download,
  Globe2,
  Layers,
  Mail,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  formatAuthError,
  isAdminEmail,
  isTopLevelWindow,
  signInWithGoogleRedirectFallback,
  signInWithGoogleResilient,
} from '../firebase';
import {
  adminAdjustUserReliability,
  adminCancelUserSubscription,
  adminCreatePartnerVenue,
  adminDeleteClub,
  adminDeleteGroup,
  adminDeletePartnerVenue,
  adminDeleteSafetyReport,
  adminDeleteUserAccount,
  AdminGroupRecord,
  adminRemoveMemberFromGroup,
  adminResolveAppeal,
  adminSeedClubsAndPerks,
  adminSeedCommunityProfiles,
  adminSendBroadcastNotification,
  adminSendEmailToUser,
  adminSetMemberCityHost,
  adminSetUserVerified,
  adminTogglePartnerVenueActive,
  adminUpdateClubStatus,
  adminUpdateGroupStatus,
  adminUpdateReportStatus,
  adminUpdateUserAccountStatus,
  AdminUserRecord,
  fetchGroupMembersForAdmin,
  fetchIntegrationStatus,
  fetchMasterAdminData,
  IntegrationStatus,
  MasterAdminSnapshot,
} from '../services/knousFirestore';
import {SafetyReport, UserNotification} from '../types/knous';

interface AdminPanelProps {
  authReady: boolean;
  firebaseUser: User | null;
  onBackToWebsite: () => void;
}

type AdminTab =
  | 'overview'
  | 'payments'
  | 'users'
  | 'groups'
  | 'complaints'
  | 'ecosystem'
  | 'broadcasts';

type GroupMemberRow = {
  uid: string;
  firstName: string;
  status: string;
  meetupCheckIn: string;
  verified: boolean;
};

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  authReady,
  firebaseUser,
  onBackToWebsite,
}) => {
  const isAdmin =
    Boolean(firebaseUser?.emailVerified) && isAdminEmail(firebaseUser?.email);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [busyAction, setBusyAction] = useState<string>('');
  const [snapshot, setSnapshot] = useState<MasterAdminSnapshot | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string>('');

  // Payments tab filters
  const [paymentFilter, setPaymentFilter] = useState<
    'all' | 'verification' | 'single' | 'monthly' | 'complimentary'
  >('all');
  const [paymentSearch, setPaymentSearch] = useState('');

  // Users tab filters & inline drawers
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<
    'all' | 'verified' | 'unverified' | 'active' | 'restricted' | 'banned' | 'monthly'
  >('all');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [customMailTarget, setCustomMailTarget] = useState<AdminUserRecord | null>(null);
  const [customMailSubject, setCustomMailSubject] = useState('');
  const [customMailMessage, setCustomMailMessage] = useState('');

  // Groups tab state
  const [groupFilter, setGroupFilter] = useState<'all' | 'active' | 'completed' | 'expired'>('all');
  const [groupSearch, setGroupSearch] = useState('');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [groupMembersMap, setGroupMembersMap] = useState<Record<string, GroupMemberRow[]>>({});
  const [loadingGroupId, setLoadingGroupId] = useState<string | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);

  // Complaints tab filters
  const [complaintFilter, setComplaintFilter] = useState<
    'all' | SafetyReport['status']
  >('all');
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);

  // Ecosystem tab (Perks + Waitlist)
  const [perkName, setPerkName] = useState('');
  const [perkCategory, setPerkCategory] = useState('Cafe');
  const [perkCity, setPerkCity] = useState('Austin, Texas');
  const [perkAreaHint, setPerkAreaHint] = useState('');
  const [perkTitle, setPerkTitle] = useState('');
  const [perkDetails, setPerkDetails] = useState('');
  const [perkPrefix, setPerkPrefix] = useState('KNOUS-PERK');
  const [perkMapUrl, setPerkMapUrl] = useState('');
  const [waitlistSearch, setWaitlistSearch] = useState('');

  // Broadcasts & Direct Mail tab
  const [mailUserUid, setMailUserUid] = useState('');
  const [mailRecipientEmail, setMailRecipientEmail] = useState('');
  const [mailFirstName, setMailFirstName] = useState('Member');
  const [mailTemplate, setMailTemplate] = useState<'final_warning' | 'custom_admin_notice'>(
    'final_warning'
  );
  const [mailReason, setMailReason] = useState(
    'Violation of KnoUs Community Safety & Conduct guidelines reported by a group member.'
  );
  const [mailSubject, setMailSubject] = useState('Important Update from KnoUs Administration');
  const [mailBody, setMailBody] = useState('');

  const [notifAudience, setNotifAudience] = useState<'all_verified' | 'city' | 'single_uid'>(
    'all_verified'
  );
  const [notifCity, setNotifCity] = useState('Austin, Texas');
  const [notifTargetUid, setNotifTargetUid] = useState('');
  const [notifCategory, setNotifCategory] = useState<UserNotification['category']>('safety');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [master, intStatus] = await Promise.all([
        fetchMasterAdminData(),
        fetchIntegrationStatus().catch(() => null),
      ]);
      setSnapshot(master);
      setIntegrations(intStatus);
    } catch (err) {
      setBannerNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load live admin console data.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  const handleCopy = (value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(value);
    setTimeout(() => setCopiedId((prev) => (prev === value ? '' : prev)), 1500);
  };

  const runAction = async (
    actionKey: string,
    fn: () => Promise<string>,
    refresh = true
  ) => {
    setBusyAction(actionKey);
    try {
      const successMsg = await fn();
      setBannerNotice({type: 'success', text: successMsg});
      if (refresh) {
        await loadAdminData();
      }
    } catch (err) {
      setBannerNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Admin action failed.',
      });
    } finally {
      setBusyAction('');
    }
  };

  const userMap = useMemo(() => {
    const map = new Map<string, AdminUserRecord>();
    (snapshot?.users || []).forEach((u) => map.set(u.uid, u));
    return map;
  }, [snapshot?.users]);

  const filteredPayments = useMemo(() => {
    const list = snapshot?.payments || [];
    const q = paymentSearch.trim().toLowerCase();
    return list.filter((p) => {
      if (paymentFilter !== 'all' && p.planType !== paymentFilter) return false;
      if (!q) return true;
      return (
        p.firstName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q) ||
        p.label.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
      );
    });
  }, [snapshot?.payments, paymentFilter, paymentSearch]);

  const activeMonthlyUsers = useMemo(() => {
    return (snapshot?.users || []).filter(
      (u) => u.membershipPlan === 'monthly' && !u.membershipCancelled
    );
  }, [snapshot?.users]);

  const filteredUsers = useMemo(() => {
    const list = snapshot?.users || [];
    const q = userSearch.trim().toLowerCase();
    return list.filter((u) => {
      if (userFilter === 'verified' && !u.verified) return false;
      if (userFilter === 'unverified' && u.verified) return false;
      if (userFilter === 'active' && u.accountStatus !== 'active') return false;
      if (userFilter === 'restricted' && u.accountStatus !== 'restricted') return false;
      if (userFilter === 'banned' && u.accountStatus !== 'banned') return false;
      if (userFilter === 'monthly' && u.membershipPlan !== 'monthly') return false;
      if (!q) return true;
      return (
        u.firstName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
      );
    });
  }, [snapshot?.users, userFilter, userSearch]);

  const filteredGroups = useMemo(() => {
    const list = snapshot?.groups || [];
    const q = groupSearch.trim().toLowerCase();
    return list.filter((g) => {
      if (groupFilter !== 'all' && g.status !== groupFilter) return false;
      if (!q) return true;
      return (
        g.id.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        g.city.toLowerCase().includes(q) ||
        g.venueName.toLowerCase().includes(q)
      );
    });
  }, [snapshot?.groups, groupFilter, groupSearch]);

  const filteredReports = useMemo(() => {
    const list = snapshot?.reports || [];
    if (complaintFilter === 'all') return list;
    return list.filter((r) => r.status === complaintFilter);
  }, [snapshot?.reports, complaintFilter]);

  const filteredWaitlist = useMemo(() => {
    const list = snapshot?.waitlist || [];
    const q = waitlistSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (w) => w.email.toLowerCase().includes(q) || w.city.toLowerCase().includes(q)
    );
  }, [snapshot?.waitlist, waitlistSearch]);

  const handleExpandGroup = async (group: AdminGroupRecord) => {
    if (expandedGroupId === group.id) {
      setExpandedGroupId(null);
      return;
    }
    setExpandedGroupId(group.id);
    setLoadingGroupId(group.id);
    try {
      const members = await fetchGroupMembersForAdmin(group.id);
      setGroupMembersMap((prev) => ({...prev, [group.id]: members}));
    } catch (err) {
      setBannerNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not load group members.',
      });
    } finally {
      setLoadingGroupId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <p className="text-sm text-zinc-400">Checking administrator credentials...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-[#141418] border border-white/10 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
            Master Operations &amp; Safety Console
          </p>
          <h1 className="font-display text-2xl font-bold">Administrator Sign-In Required</h1>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Access to live revenue, user moderation, subscriptions, and safety complaints is
            restricted to verified KnoUs administrators (
            <span className="font-mono text-white">{ADMIN_EMAIL}</span>).
          </p>
          {firebaseUser && (
            <p className="text-xs text-amber-300">
              Currently signed in as {firebaseUser.email || 'unknown'}. Please sign in with an
              authorized admin Google account.
            </p>
          )}
          {adminAuthError && (
            <p className="text-xs text-rose-400 bg-rose-950/50 border border-rose-500/30 rounded-xl p-3">
              {adminAuthError}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={adminAuthBusy}
              onClick={async () => {
                const loginPromise = signInWithGoogleResilient();
                setAdminAuthError('');
                setAdminAuthBusy(true);
                const stallTimer = setTimeout(() => setAdminAuthBusy(false), 15000);
                try {
                  await loginPromise;
                } catch (err) {
                  setAdminAuthError(formatAuthError(err));
                } finally {
                  clearTimeout(stallTimer);
                  setAdminAuthBusy(false);
                }
              }}
              className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-sm font-semibold text-white cursor-pointer"
            >
              {adminAuthBusy ? 'Signing in...' : 'Sign in with Admin Google'}
            </button>
            {isTopLevelWindow() ? (
              <button
                type="button"
                disabled={adminAuthBusy}
                onClick={async () => {
                  setAdminAuthError('');
                  setAdminAuthBusy(true);
                  try {
                    await signInWithGoogleRedirectFallback();
                  } catch (err) {
                    setAdminAuthError(formatAuthError(err));
                    setAdminAuthBusy(false);
                  }
                }}
                className="px-5 py-3 rounded-full border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                Use Google Redirect
              </button>
            ) : (
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-full border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                Open in Full Tab ↗
              </a>
            )}
            <button
              type="button"
              onClick={onBackToWebsite}
              className="px-5 py-3 rounded-full border border-white/15 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const metrics = snapshot?.metrics || {
    totalRevenueUsd: 0,
    verificationCount: 0,
    verificationRevenueUsd: 0,
    singlePassCount: 0,
    singlePassRevenueUsd: 0,
    monthlyCount: 0,
    monthlyRevenueUsd: 0,
    activeMonthlySubscribers: 0,
    cancelledSubscribers: 0,
    totalUsers: 0,
    verifiedUsers: 0,
    activeUsers: 0,
    restrictedUsers: 0,
    bannedUsers: 0,
    totalGroups: 0,
    activeGroups: 0,
    completedGroups: 0,
    totalClubs: 0,
    pendingReports: 0,
    pendingAppeals: 0,
    waitlistCount: 0,
  };

  const tabs: {id: AdminTab; label: string; icon: React.ReactNode; badge?: number}[] = [
    {id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" />},
    {
      id: 'payments',
      label: 'Payments',
      icon: <CreditCard className="w-4 h-4" />,
      badge: snapshot?.payments.length,
    },
    {
      id: 'users',
      label: 'Users',
      icon: <Users className="w-4 h-4" />,
      badge: metrics.totalUsers,
    },
    {
      id: 'groups',
      label: 'Groups',
      icon: <UsersRound className="w-4 h-4" />,
      badge: metrics.totalGroups,
    },
    {
      id: 'complaints',
      label: 'Complaints',
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: metrics.pendingReports + metrics.pendingAppeals,
    },
    {
      id: 'ecosystem',
      label: 'Clubs, Perks & Waitlist',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'broadcasts',
      label: 'Mail & Broadcasts',
      icon: <Mail className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white py-8 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE] mb-1">
              KnoUs Master Admin Control Center · {firebaseUser?.email}
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold">
              Revenue, Users, Groups &amp; Safety Operations
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing...' : 'Refresh Live Data'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToWebsite}
              className="px-4 py-2 rounded-full border border-white/15 text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              ← Back to Website
            </button>
          </div>
        </div>

        {/* Action Feedback Banner */}
        {bannerNotice && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm ${
              bannerNotice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <span className="font-medium">{bannerNotice.text}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-xs font-semibold underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 7-Tab Navigation Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/10">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#141418] text-zinc-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Top 5 KPI Pillars */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                  <span>Total Revenue</span>
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="font-display text-2xl font-bold tabular-nums text-emerald-400">
                  ${metrics.totalRevenueUsd.toFixed(2)}
                </div>
                <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                  {snapshot?.payments.filter((p) => p.amountNum > 0).length || 0} Paid Transactions
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                  <span>Registered Users</span>
                  <Users className="w-4 h-4 text-[#D8B4FE]" />
                </div>
                <div className="font-display text-2xl font-bold tabular-nums">
                  {metrics.totalUsers}
                </div>
                <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                  {metrics.verifiedUsers} Verified · {metrics.restrictedUsers} Hold ·{' '}
                  {metrics.bannedUsers} Banned
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                  <span>Groups &amp; Clubs</span>
                  <UsersRound className="w-4 h-4 text-[#D8B4FE]" />
                </div>
                <div className="font-display text-2xl font-bold tabular-nums">
                  {metrics.totalGroups}
                </div>
                <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                  {metrics.activeGroups} Active · {metrics.completedGroups} Done ·{' '}
                  {metrics.totalClubs} Clubs
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                  <span>Complaints Queue</span>
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                </div>
                <div className="font-display text-2xl font-bold tabular-nums">
                  {metrics.pendingReports}
                </div>
                <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                  {snapshot?.reports.length || 0} Total · {metrics.pendingAppeals} Appeals
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                  <span>Waitlist Leads</span>
                  <Globe2 className="w-4 h-4 text-[#D8B4FE]" />
                </div>
                <div className="font-display text-2xl font-bold tabular-nums">
                  {metrics.waitlistCount}
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {snapshot?.cityBreakdown.length || 0} Active Cities
                </p>
              </div>
            </div>

            {/* Plan-Wise Revenue Breakdown */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Plan-Wise Payment Breakdown
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Live revenue split across $2.99 Verification, $3.99 Single Meetup, and $14.99
                    Monthly Plans.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className="text-xs font-semibold text-[#D8B4FE] hover:underline cursor-pointer"
                >
                  Open Full Payments Ledger →
                </button>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    18+ Identity Verification ($2.99)
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-2xl font-bold tabular-nums text-white">
                      ${metrics.verificationRevenueUsd.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      {metrics.verificationCount} checks paid
                    </span>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    Single Meetup Passes ($3.99)
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-2xl font-bold tabular-nums text-white">
                      ${metrics.singlePassRevenueUsd.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      {metrics.singlePassCount} passes sold
                    </span>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Monthly Unlimited ($14.99/mo)
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-2xl font-bold tabular-nums text-white">
                      ${metrics.monthlyRevenueUsd.toFixed(2)}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      {metrics.monthlyCount} charges
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 tabular-nums pt-1">
                    <strong className="text-emerald-400">
                      {metrics.activeMonthlySubscribers}
                    </strong>{' '}
                    Active Subscribers ·{' '}
                    <strong className="text-amber-300">{metrics.cancelledSubscribers}</strong>{' '}
                    Cancelled
                  </p>
                </div>
              </div>
            </div>

            {/* Integration Health (KnoUs 18+ Verification Shield replacing Didit) */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    KnoUs 18+ Verification Shield
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    Native DOB + Camera Liveness · Zero ID Storage
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-400 shrink-0">
                  ✓ Active
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    Resend Email Notifications
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    {integrations?.resendConfigured
                      ? integrations.customDomainEmailConfigured
                        ? 'Connected · Custom Domain Active'
                        : 'Connected · Default onboarding@resend.dev'
                      : 'Waiting for RESEND_API_KEY in Secrets'}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    integrations?.resendConfigured ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {integrations?.resendConfigured ? '✓ Live' : 'Needs Key'}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                    Dodo Payments (USD Checkout)
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    {integrations?.dodoConfigured
                      ? `Connected · ${integrations.dodoMode === 'live' ? 'Live Mode' : 'Test Mode'} (${integrations.dodoWebhookConfigured ? 'Webhook Verified' : 'Add Webhook Key'})`
                      : 'Waiting for DODO_PAYMENTS_API_KEY & Product IDs'}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    integrations?.dodoConfigured ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {integrations?.dodoConfigured
                    ? integrations.dodoMode === 'live'
                      ? '✓ Live'
                      : '✓ Test'
                    : 'Needs Keys'}
                </span>
              </div>
            </div>

            {/* Multi-City Demand */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Multi-City Launch Demand</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Registered members and waitlist signups grouped by city
                  </p>
                </div>
                <Globe2 className="w-5 h-5 text-[#D8B4FE]" />
              </div>
              {!snapshot?.cityBreakdown.length ? (
                <p className="p-6 text-sm text-zinc-400">No city records in Firestore yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {snapshot.cityBreakdown.map((row) => (
                    <div
                      key={row.city}
                      className="px-6 py-3.5 flex items-center justify-between text-sm"
                    >
                      <span className="font-medium text-white">{row.city}</span>
                      <span className="text-xs text-zinc-400 tabular-nums">
                        <strong className="text-white">{row.members}</strong> members ·{' '}
                        <strong className="text-[#D8B4FE]">{row.waitlist}</strong> waitlist
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PAYMENTS & SUBSCRIPTIONS */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            {/* Active Monthly Subscribers Quick-Cancel Panel */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Active Monthly Subscribers ({activeMonthlyUsers.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Cancel any active $14.99/mo subscription in 1 click (cancels Dodo auto-renew +
                    updates Firestore + emails member).
                  </p>
                </div>
              </div>
              {activeMonthlyUsers.length === 0 ? (
                <p className="p-6 text-sm text-zinc-400">
                  No active monthly subscribers right now.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {activeMonthlyUsers.map((subUser) => (
                    <div
                      key={subUser.uid}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-white">{subUser.firstName}</span>
                          <span className="text-xs text-zinc-400">{subUser.email}</span>
                          <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                            Monthly Active
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 font-mono">
                          UID: {subUser.uid} · Dodo Sub:{' '}
                          {subUser.dodoSubscriptionId || 'Not linked (Firestore plan)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === `cancel-sub-${subUser.uid}`}
                        onClick={() =>
                          runAction(`cancel-sub-${subUser.uid}`, async () => {
                            const res = await adminCancelUserSubscription({
                              uid: subUser.uid,
                              dodoSubscriptionId: subUser.dodoSubscriptionId,
                              recipientEmail: subUser.email,
                              firstName: subUser.firstName,
                              sendEmail: true,
                            });
                            return `Subscription cancelled for ${subUser.firstName} (${res.dodoCancelled ? 'Dodo + Firestore' : 'Firestore updated'}${res.emailSent ? ', cancellation email sent' : ''}).`;
                          })
                        }
                        className="px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        {busyAction === `cancel-sub-${subUser.uid}`
                          ? 'Cancelling...'
                          : '1-Click Cancel Subscription'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Full Transactions Ledger */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      All Payments &amp; Receipts Ledger
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Every Verification ($2.99), Single Pass ($3.99), Monthly ($14.99), and
                      Complimentary pass across all users.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        'knous-payments.csv',
                        ['Customer', 'Email', 'Customer UID', 'Plan', 'Type', 'Amount', 'Status', 'Date', 'Note'],
                        filteredPayments.map((p) => [
                          p.firstName,
                          p.email,
                          p.uid,
                          p.label,
                          p.planType,
                          p.amount,
                          p.status,
                          p.dateLabel,
                          p.note,
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        {id: 'all', label: 'All'},
                        {id: 'verification', label: 'Verification ($2.99)'},
                        {id: 'single', label: 'Single Pass ($3.99)'},
                        {id: 'monthly', label: 'Monthly ($14.99)'},
                        {id: 'complimentary', label: 'Complimentary'},
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setPaymentFilter(chip.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          paymentFilter === chip.id
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-[#0B0B0D] text-zinc-400 border border-white/10 hover:text-white'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      placeholder="Search name, email, UID or ref..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>
                </div>
              </div>

              {filteredPayments.length === 0 ? (
                <p className="p-8 text-sm text-zinc-400">No matching payment records found.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredPayments.map((pay) => (
                    <div
                      key={`${pay.uid}_${pay.id}`}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-white">{pay.firstName}</span>
                          <span className="text-xs text-zinc-400">{pay.email || 'No email'}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(pay.uid)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 font-mono text-[11px] text-[#D8B4FE] cursor-pointer"
                            title="Copy Customer UID"
                          >
                            <span>UID: {pay.uid.slice(0, 10)}...</span>
                            {copiedId === pay.uid ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        <p className="text-xs text-zinc-300">
                          <strong>{pay.label}</strong> · {pay.dateLabel}
                        </p>
                        {pay.note && <p className="text-xs text-zinc-500">{pay.note}</p>}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-display text-lg font-bold tabular-nums text-white">
                          {pay.amount}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                            pay.status === 'Paid' || pay.status === 'Active'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : pay.status === 'Cancelled'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-[#7C3AED]/20 text-[#D8B4FE]'
                          }`}
                        >
                          {pay.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: USERS & MODERATION */}
        {activeTab === 'users' && (
          <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Users Directory &amp; Full Moderation ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Inspect customer IDs, send 1-click Last-Chance Final Warnings, cancel
                    subscriptions, adjust reliability, verify, hold, or ban users.
                  </p>
                </div>
                <div className="relative w-full sm:w-80">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, customer UID or city..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    {id: 'all', label: 'All'},
                    {id: 'verified', label: 'Verified 18+'},
                    {id: 'unverified', label: 'Unverified'},
                    {id: 'active', label: 'Active'},
                    {id: 'restricted', label: 'Restricted (Hold)'},
                    {id: 'banned', label: 'Banned'},
                    {id: 'monthly', label: 'Monthly Subscribers'},
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setUserFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      userFilter === chip.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#0B0B0D] text-zinc-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="p-8 text-sm text-zinc-400">No users match your filters.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {filteredUsers.map((u) => {
                  const isCustomComposing = customMailTarget?.uid === u.uid;
                  return (
                    <div key={u.uid} className="p-6 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-white text-base">{u.firstName}</span>
                            <span className="text-xs text-zinc-400">{u.email || 'No email'}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(u.uid)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 font-mono text-[11px] text-[#D8B4FE] cursor-pointer"
                            >
                              <span>ID: {u.uid}</span>
                              {copiedId === u.uid ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                u.accountStatus === 'active'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : u.accountStatus === 'restricted'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              Status: {u.accountStatus.toUpperCase()}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                u.verified
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-white/10 text-zinc-400'
                              }`}
                            >
                              {u.verified ? '✓ 18+ Verified' : 'Unverified'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white/5 text-zinc-300">
                              Plan:{' '}
                              {u.membershipPlan === 'monthly'
                                ? u.membershipCancelled
                                  ? 'Monthly (Cancelled)'
                                  : 'Monthly ($14.99/mo)'
                                : u.membershipPlan === 'single'
                                ? 'Single Pass ($3.99)'
                                : 'Free First Pass'}
                            </span>
                            {u.isCityHost && (
                              <span className="px-2 py-0.5 rounded bg-[#7C3AED]/25 text-[#D8B4FE] font-semibold">
                                ★ City Host
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-zinc-400">
                            City: <strong className="text-zinc-200">{u.city}</strong> · DOB:{' '}
                            {u.dob || 'Not set'} · Verification Fee:{' '}
                            {u.verificationPaid ? '$2.99 Paid' : 'Pending'} · Reliability:{' '}
                            <strong className="text-white">{u.reliabilityScore}/100</strong> (
                            {u.meetupsAttended} attended, {u.noShowCount} no-shows)
                          </p>
                        </div>

                        {/* Quick Moderation Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-xl lg:justify-end">
                          {u.email && (
                            <button
                              type="button"
                              disabled={busyAction === `warn-${u.uid}`}
                              onClick={() =>
                                runAction(`warn-${u.uid}`, async () => {
                                  const res = await adminSendEmailToUser({
                                    uid: u.uid,
                                    recipientEmail: u.email,
                                    firstName: u.firstName,
                                    template: 'final_warning',
                                    reason:
                                      'Admin conduct warning: please adhere strictly to KnoUs safety & public meetup guidelines.',
                                  });
                                  return res.mode === 'resend_live'
                                    ? `Last-Chance Final Warning email sent to ${u.email}.`
                                    : `RESEND_API_KEY not set — saved in-app Final Warning alert for ${u.firstName}.`;
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold cursor-pointer"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>1-Click Final Warning Mail</span>
                            </button>
                          )}

                          {u.membershipPlan === 'monthly' && !u.membershipCancelled && (
                            <button
                              type="button"
                              disabled={busyAction === `cancel-u-${u.uid}`}
                              onClick={() =>
                                runAction(`cancel-u-${u.uid}`, async () => {
                                  const res = await adminCancelUserSubscription({
                                    uid: u.uid,
                                    dodoSubscriptionId: u.dodoSubscriptionId,
                                    recipientEmail: u.email,
                                    firstName: u.firstName,
                                    sendEmail: true,
                                  });
                                  return `Cancelled monthly subscription for ${u.firstName}${res.emailSent ? ' & emailed notice' : ''}.`;
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel Subscription</span>
                            </button>
                          )}

                          {u.email && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isCustomComposing) {
                                  setCustomMailTarget(null);
                                } else {
                                  setCustomMailTarget(u);
                                  setCustomMailSubject('Notice from KnoUs Administration');
                                  setCustomMailMessage('');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Custom Mail</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              runAction(`verify-${u.uid}`, async () => {
                                await adminSetUserVerified(u.uid, !u.verified);
                                return `${u.firstName} marked as ${!u.verified ? 'Verified 18+' : 'Unverified'}.`;
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{u.verified ? 'Unverify' : 'Verify 18+'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              runAction(`host-${u.uid}`, async () => {
                                await adminSetMemberCityHost(u.uid, !u.isCityHost);
                                return `${u.firstName} ${!u.isCityHost ? 'promoted to Verified City Host' : 'removed from City Host'}.`;
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7C3AED]/25 hover:bg-[#7C3AED]/40 text-[#D8B4FE] text-xs font-semibold cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>{u.isCityHost ? 'Remove Host' : 'Make Host'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              runAction(`rel-up-${u.uid}`, async () => {
                                await adminAdjustUserReliability(u.uid, u.reliabilityScore + 10);
                                return `Reliability increased for ${u.firstName}.`;
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                          >
                            +10 Rel
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(`rel-down-${u.uid}`, async () => {
                                await adminAdjustUserReliability(u.uid, u.reliabilityScore - 10);
                                return `Reliability decreased for ${u.firstName}.`;
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                          >
                            -10 Rel
                          </button>

                          {u.accountStatus !== 'active' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`restore-${u.uid}`, async () => {
                                  await adminUpdateUserAccountStatus(u.uid, 'active');
                                  return `${u.firstName}'s account restored to Active.`;
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                            >
                              Restore Active
                            </button>
                          )}
                          {u.accountStatus !== 'restricted' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`hold-${u.uid}`, async () => {
                                  await adminUpdateUserAccountStatus(u.uid, 'restricted');
                                  return `${u.firstName} placed on Temporary Hold.`;
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold cursor-pointer"
                            >
                              Hold
                            </button>
                          )}
                          {u.accountStatus !== 'banned' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`ban-${u.uid}`, async () => {
                                  await adminUpdateUserAccountStatus(u.uid, 'banned');
                                  return `${u.firstName} permanently banned.`;
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Ban</span>
                            </button>
                          )}

                          {confirmDeleteUid === u.uid ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(`del-${u.uid}`, async () => {
                                    setConfirmDeleteUid(null);
                                    await adminDeleteUserAccount(u.uid);
                                    return `Deleted Firestore account records for ${u.firstName}.`;
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUid(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-white/10 text-zinc-300 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUid(u.uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                              title="Delete User Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Inline Custom Mail Composer */}
                      {isCustomComposing && (
                        <div className="p-4 rounded-xl bg-[#0B0B0D] border border-[#7C3AED]/40 space-y-3">
                          <p className="text-xs font-semibold text-[#D8B4FE]">
                            Send Direct Email to {u.firstName} ({u.email})
                          </p>
                          <input
                            type="text"
                            value={customMailSubject}
                            onChange={(e) => setCustomMailSubject(e.target.value)}
                            placeholder="Email subject..."
                            className="w-full px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                          />
                          <textarea
                            rows={3}
                            value={customMailMessage}
                            onChange={(e) => setCustomMailMessage(e.target.value)}
                            placeholder="Write your custom message to this user..."
                            className="w-full px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={!customMailMessage.trim() || busyAction === `cmail-${u.uid}`}
                              onClick={() =>
                                runAction(`cmail-${u.uid}`, async () => {
                                  const res = await adminSendEmailToUser({
                                    uid: u.uid,
                                    recipientEmail: u.email,
                                    firstName: u.firstName,
                                    template: 'custom_admin_notice',
                                    customSubject: customMailSubject,
                                    customMessage: customMailMessage,
                                  });
                                  setCustomMailTarget(null);
                                  return res.mode === 'resend_live'
                                    ? `Custom email sent to ${u.email}.`
                                    : `RESEND_API_KEY not set — saved in-app notification for ${u.firstName}.`;
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Send Email</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomMailTarget(null)}
                              className="px-3.5 py-2 rounded-lg bg-white/10 text-xs font-semibold text-zinc-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GROUPS & ROOMS */}
        {activeTab === 'groups' && (
          <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Matched Groups &amp; 48h Rooms ({filteredGroups.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Copy exact Group IDs, inspect members inside any room, remove disruptive members,
                    or mark/close groups.
                  </p>
                </div>
                <div className="relative w-full sm:w-80">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder="Search Group ID, title, city or venue..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['all', 'active', 'completed', 'expired'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setGroupFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      groupFilter === st
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#0B0B0D] text-zinc-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredGroups.length === 0 ? (
              <p className="p-8 text-sm text-zinc-400">No groups found matching your filter.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {filteredGroups.map((g) => {
                  const isExpanded = expandedGroupId === g.id;
                  const members = groupMembersMap[g.id] || [];
                  return (
                    <div key={g.id} className="p-6 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-white text-base">{g.title}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(g.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 font-mono text-[11px] text-[#D8B4FE] cursor-pointer"
                            >
                              <span>Group ID: {g.id}</span>
                              {copiedId === g.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                g.status === 'active'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : g.status === 'completed'
                                  ? 'bg-[#7C3AED]/25 text-[#D8B4FE]'
                                  : 'bg-white/10 text-zinc-400'
                              }`}
                            >
                              {g.status.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-300">
                            {g.city} · {g.groupMode === 'women_only' ? 'Women-Only' : 'Mixed'} ·{' '}
                            {g.venueName} ({g.venueType}) · {g.meetupDay} {g.meetupTime} ·{' '}
                            <strong className="text-white">{g.memberCount} members</strong>
                          </p>
                          <p className="text-[11px] text-zinc-500">Created: {g.createdAt}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleExpandGroup(g)}
                            className="px-3.5 py-2 rounded-lg bg-[#7C3AED]/25 hover:bg-[#7C3AED]/40 text-[#D8B4FE] text-xs font-semibold cursor-pointer"
                          >
                            {isExpanded ? 'Hide Members' : 'View Members'}
                          </button>
                          {g.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`grp-done-${g.id}`, async () => {
                                  await adminUpdateGroupStatus(g.id, 'completed');
                                  return `Group "${g.title}" marked as Completed.`;
                                })
                              }
                              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                            >
                              Mark Completed
                            </button>
                          )}
                          {g.status !== 'expired' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`grp-exp-${g.id}`, async () => {
                                  await adminUpdateGroupStatus(g.id, 'expired');
                                  return `Group "${g.title}" expired.`;
                                })
                              }
                              className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold cursor-pointer"
                            >
                              Expire Room
                            </button>
                          )}
                          {g.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`grp-reopen-${g.id}`, async () => {
                                  await adminUpdateGroupStatus(g.id, 'active');
                                  return `Group "${g.title}" reopened.`;
                                })
                              }
                              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                            >
                              Reopen
                            </button>
                          )}
                          {confirmDeleteGroupId === g.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(`grp-del-${g.id}`, async () => {
                                    setConfirmDeleteGroupId(null);
                                    await adminDeleteGroup(g.id);
                                    return `Deleted group ${g.id}.`;
                                  })
                                }
                                className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGroupId(null)}
                                className="px-2.5 py-2 rounded-lg bg-white/10 text-zinc-300 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGroupId(g.id)}
                              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                              title="Delete Group"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/10 space-y-2.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                            Members Inside Group ({g.id})
                          </p>
                          {loadingGroupId === g.id ? (
                            <p className="text-xs text-zinc-400">Loading group members...</p>
                          ) : members.length === 0 ? (
                            <p className="text-xs text-zinc-400">
                              No member documents found in this group room.
                            </p>
                          ) : (
                            <div className="divide-y divide-white/10">
                              {members.map((m) => (
                                <div
                                  key={m.uid}
                                  className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                                >
                                  <div className="space-y-0.5">
                                    <span className="font-semibold text-white">{m.firstName}</span>{' '}
                                    <span className="font-mono text-zinc-400">({m.uid})</span>
                                    <p className="text-zinc-400">
                                      Room status: {m.status} · Check-in: {m.meetupCheckIn} ·{' '}
                                      {m.verified ? 'Verified 18+' : 'Unverified'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runAction(`rm-mem-${g.id}-${m.uid}`, async () => {
                                        await adminRemoveMemberFromGroup(g.id, m.uid);
                                        const refreshed = await fetchGroupMembersForAdmin(g.id);
                                        setGroupMembersMap((prev) => ({
                                          ...prev,
                                          [g.id]: refreshed,
                                        }));
                                        return `Removed ${m.firstName} from group ${g.id}.`;
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold cursor-pointer"
                                  >
                                    Remove from Group
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: COMPLAINTS & APPEALS */}
        {activeTab === 'complaints' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Complaints &amp; Human Review Queue ({filteredReports.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Includes Reporter &amp; Reported Customer IDs/Emails, 1-click Last-Chance Final
                    Warning Email, and 1-click Cancel Subscription &amp; Permanent Ban.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'all',
                      'Pending Human Review',
                      'Temporary Hold',
                      'Permanent Ban',
                      'Resolved',
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setComplaintFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        complaintFilter === st
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#0B0B0D] text-zinc-400 border border-white/10 hover:text-white'
                      }`}
                    >
                      {st === 'all' ? 'All Reports' : st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredReports.length === 0 ? (
                <p className="p-8 text-sm text-zinc-400">
                  No complaints matching this filter right now.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredReports.map((report) => {
                    const reportedUser = report.reportedUid
                      ? userMap.get(report.reportedUid)
                      : undefined;
                    const reporterUser = report.reporterUid
                      ? userMap.get(report.reporterUid)
                      : undefined;
                    return (
                      <div key={report.id} className="p-6 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-2 max-w-3xl">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-[#D8B4FE]">
                                Report #{report.id.slice(0, 8)}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-semibold">
                                {report.category} · {report.severity}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/10 text-white font-semibold">
                                {report.status}
                              </span>
                              <span className="text-zinc-400">{report.createdAt}</span>
                            </div>

                            <p className="text-sm text-zinc-200 leading-relaxed">
                              {report.summary}
                            </p>

                            <div className="grid sm:grid-cols-2 gap-3 pt-1">
                              <div className="p-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs space-y-1">
                                <p className="text-[11px] uppercase tracking-wider text-rose-300 font-semibold">
                                  Reported Customer
                                </p>
                                <p className="font-semibold text-white">
                                  {reportedUser?.firstName || report.reportedMember}{' '}
                                  {reportedUser?.email ? `(${reportedUser.email})` : ''}
                                </p>
                                <p className="font-mono text-zinc-400">
                                  CID: {report.reportedUid || 'unknown'}
                                </p>
                                {reportedUser?.membershipPlan === 'monthly' && (
                                  <p className="text-emerald-400 font-semibold">
                                    {reportedUser.membershipCancelled
                                      ? 'Monthly Plan (Cancelled)'
                                      : 'Active Monthly Subscriber ($14.99/mo)'}
                                  </p>
                                )}
                              </div>

                              <div className="p-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs space-y-1">
                                <p className="text-[11px] uppercase tracking-wider text-[#D8B4FE] font-semibold">
                                  Submitted By (Reporter)
                                </p>
                                <p className="font-semibold text-white">
                                  {reporterUser?.firstName || 'Verified Member'}{' '}
                                  {reporterUser?.email ? `(${reporterUser.email})` : ''}
                                </p>
                                <p className="font-mono text-zinc-400">
                                  CID: {report.reporterUid || 'unknown'}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-md lg:justify-end">
                            {reportedUser?.email && (
                              <button
                                type="button"
                                disabled={busyAction === `rep-warn-${report.id}`}
                                onClick={() =>
                                  runAction(`rep-warn-${report.id}`, async () => {
                                    const res = await adminSendEmailToUser({
                                      uid: reportedUser.uid,
                                      recipientEmail: reportedUser.email,
                                      firstName: reportedUser.firstName,
                                      template: 'final_warning',
                                      reason: `${report.category}: ${report.summary}`,
                                    });
                                    return res.mode === 'resend_live'
                                      ? `1-Click Final Warning ("Last Chance") email sent to ${reportedUser.email}.`
                                      : `RESEND_API_KEY missing — saved in-app Final Warning for ${reportedUser.firstName}.`;
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold cursor-pointer"
                              >
                                <MessageSquareWarning className="w-3.5 h-3.5" />
                                <span>1-Click Final Warning Mail</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyAction === `rep-ban-sub-${report.id}`}
                              onClick={() =>
                                runAction(`rep-ban-sub-${report.id}`, async () => {
                                  if (
                                    reportedUser &&
                                    reportedUser.membershipPlan === 'monthly' &&
                                    !reportedUser.membershipCancelled
                                  ) {
                                    await adminCancelUserSubscription({
                                      uid: reportedUser.uid,
                                      dodoSubscriptionId: reportedUser.dodoSubscriptionId,
                                      recipientEmail: reportedUser.email,
                                      firstName: reportedUser.firstName,
                                      sendEmail: true,
                                    });
                                  }
                                  await adminUpdateReportStatus(
                                    report.id,
                                    'Permanent Ban',
                                    report.reportedUid
                                  );
                                  return `Account permanently banned${
                                    reportedUser?.membershipPlan === 'monthly'
                                      ? ' & subscription cancelled'
                                      : ''
                                  } for ${report.reportedMember}.`;
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Cancel Sub &amp; Ban</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                runAction(`rep-hold-${report.id}`, async () => {
                                  await adminUpdateReportStatus(
                                    report.id,
                                    'Temporary Hold',
                                    report.reportedUid
                                  );
                                  return `Placed ${report.reportedMember} on Temporary Hold.`;
                                })
                              }
                              className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold cursor-pointer"
                            >
                              Hold
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                runAction(`rep-res-${report.id}`, async () => {
                                  await adminUpdateReportStatus(
                                    report.id,
                                    'Resolved',
                                    report.reportedUid
                                  );
                                  return `Marked complaint #${report.id.slice(0, 8)} as Resolved.`;
                                })
                              }
                              className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                            >
                              Resolve
                            </button>

                            {confirmDeleteReportId === report.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(`rep-del-${report.id}`, async () => {
                                      setConfirmDeleteReportId(null);
                                      await adminDeleteSafetyReport(report.id);
                                      return `Deleted complaint #${report.id.slice(0, 8)}.`;
                                    })
                                  }
                                  className="px-2.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteReportId(null)}
                                  className="px-2 py-2 rounded-lg bg-white/10 text-zinc-300 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReportId(report.id)}
                                className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Restricted Account Appeals Queue */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10">
                <h2 className="font-display text-lg font-bold">
                  Restricted Account Appeals Queue ({snapshot?.appeals.length || 0})
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Approve to restore active membership or uphold temporary restriction.
                </p>
              </div>
              {!snapshot?.appeals.length ? (
                <p className="p-6 text-sm text-zinc-400">
                  No member appeals in Firestore right now.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {snapshot.appeals.map((appeal) => (
                    <div
                      key={appeal.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{appeal.firstName}</span>
                          <span className="text-zinc-400">{appeal.email}</span>
                          <span className="font-mono text-zinc-500">CID: {appeal.uid}</span>
                          <span className="text-zinc-400">{appeal.createdAt}</span>
                        </div>
                        <p className="text-sm text-zinc-300">{appeal.message}</p>
                        <p className="text-xs font-semibold text-zinc-400">
                          Appeal Status: <span className="text-[#D8B4FE]">{appeal.status}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            runAction(`apl-app-${appeal.id}`, async () => {
                              await adminResolveAppeal(
                                appeal.id,
                                'Approved - Restored',
                                appeal.uid
                              );
                              return `Appeal approved & ${appeal.firstName}'s account restored.`;
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer"
                        >
                          Approve &amp; Restore
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(`apl-uph-${appeal.id}`, async () => {
                              await adminResolveAppeal(appeal.id, 'Upheld', appeal.uid);
                              return `Upheld restriction for ${appeal.firstName}.`;
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-white/10 text-zinc-300 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                        >
                          Uphold Hold
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: CLUBS, PERKS & WAITLIST */}
        {activeTab === 'ecosystem' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Topic Micro-Clubs */}
              <div className="lg:col-span-6 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
                <div className="p-6 border-b border-white/10">
                  <h2 className="font-display text-lg font-bold">
                    4-Week Topic Micro-Clubs ({snapshot?.clubs.length || 0})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Manage active recurring clubs across cities.
                  </p>
                </div>
                {!snapshot?.clubs.length ? (
                  <p className="p-6 text-sm text-zinc-400">
                    No clubs found yet. Seed clubs from Broadcasts &amp; Tools tab.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10 max-h-[30rem] overflow-y-auto">
                    {snapshot.clubs.map((club) => (
                      <div
                        key={club.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-white text-sm">{club.title}</span>
                            <span className="px-2 py-0.5 rounded bg-white/10 text-[#D8B4FE]">
                              Week {club.weekNumber}/4
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                club.status === 'active'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-white/10 text-zinc-400'
                              }`}
                            >
                              {club.status}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400">
                            {club.city} · {club.memberCount} members · Host: {club.hostName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(`club-st-${club.id}`, async () => {
                                const next = club.status === 'active' ? 'completed' : 'active';
                                await adminUpdateClubStatus(club.id, next);
                                return `Club "${club.title}" marked ${next}.`;
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                          >
                            {club.status === 'active' ? 'Mark Completed' : 'Re-Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(`club-del-${club.id}`, async () => {
                                await adminDeleteClub(club.id);
                                return `Deleted club "${club.title}".`;
                              })
                            }
                            className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                            title="Delete Club"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Local Partner Perks */}
              <div className="lg:col-span-6 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
                <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      Local Cafe &amp; Activity Perks ({snapshot?.partnerVenues.length || 0})
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Add, pause, or delete local partner perks shown inside Clubs &amp; Voting.
                    </p>
                  </div>
                  <Coffee className="w-5 h-5 text-[#D8B4FE] shrink-0" />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!perkName.trim() || !perkTitle.trim()) return;
                    runAction('add-perk', async () => {
                      await adminCreatePartnerVenue({
                        name: perkName,
                        category: perkCategory,
                        city: perkCity,
                        areaHint: perkAreaHint,
                        perkTitle,
                        perkDetails:
                          perkDetails ||
                          'Show your KnoUs Member Pass in person. KnoUs never books tables.',
                        passCodePrefix: perkPrefix || 'KNOUS-PERK',
                        mapUrl: perkMapUrl,
                      });
                      setPerkName('');
                      setPerkAreaHint('');
                      setPerkTitle('');
                      setPerkDetails('');
                      setPerkMapUrl('');
                      return 'Partner venue perk created and published.';
                    });
                  }}
                  className="p-5 border-b border-white/10 bg-[#0B0B0D]/40 space-y-3"
                >
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={perkName}
                      onChange={(e) => setPerkName(e.target.value)}
                      placeholder="Venue name (e.g. Houndstooth Coffee)"
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="text"
                      required
                      value={perkTitle}
                      onChange={(e) => setPerkTitle(e.target.value)}
                      placeholder="Perk title (e.g. 15% Off Group Pastry)"
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="text"
                      value={perkCity}
                      onChange={(e) => setPerkCity(e.target.value)}
                      placeholder="City (e.g. Austin, Texas)"
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                    <input
                      type="text"
                      value={perkAreaHint}
                      onChange={(e) => setPerkAreaHint(e.target.value)}
                      placeholder="Area hint (e.g. South Congress)"
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                    <select
                      value={perkCategory}
                      onChange={(e) => setPerkCategory(e.target.value)}
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                    >
                      <option value="Cafe">Cafe</option>
                      <option value="Bakery">Bakery</option>
                      <option value="Bookstore">Bookstore</option>
                      <option value="Board Game Cafe">Board Game Cafe</option>
                      <option value="Community Park">Community Park</option>
                    </select>
                    <input
                      type="text"
                      value={perkPrefix}
                      onChange={(e) => setPerkPrefix(e.target.value)}
                      placeholder="Pass prefix (e.g. KNOUS-HOUND)"
                      className="px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>
                  <input
                    type="url"
                    value={perkMapUrl}
                    onChange={(e) => setPerkMapUrl(e.target.value)}
                    placeholder="Optional OpenStreetMap / Google Maps URL (https://...)"
                    className="w-full px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                  />
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={perkDetails}
                      onChange={(e) => setPerkDetails(e.target.value)}
                      placeholder="Perk terms (e.g. Show KnoUs pass between 9 AM–1 PM)"
                      className="flex-1 px-3.5 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'add-perk'}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Perk</span>
                    </button>
                  </div>
                </form>

                {!snapshot?.partnerVenues.length ? (
                  <p className="p-6 text-sm text-zinc-400">No partner venues yet.</p>
                ) : (
                  <div className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                    {snapshot.partnerVenues.map((perk) => (
                      <div
                        key={perk.id}
                        className="p-5 flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-white text-sm">{perk.name}</span>
                            <span className="text-zinc-400">
                              {perk.category} · {perk.city}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#D8B4FE]">{perk.perkTitle}</p>
                          <p className="text-xs text-zinc-400">
                            Code prefix:{' '}
                            <span className="font-mono text-zinc-300">{perk.passCodePrefix}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(`perk-tog-${perk.id}`, async () => {
                                await adminTogglePartnerVenueActive(perk.id, !perk.active);
                                return `${perk.name} is now ${!perk.active ? 'Active' : 'Paused'}.`;
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                              perk.active
                                ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-white/10 text-zinc-400 hover:bg-white/15'
                            }`}
                          >
                            {perk.active ? 'Active' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(`perk-del-${perk.id}`, async () => {
                                await adminDeletePartnerVenue(perk.id);
                                return `Deleted perk "${perk.name}".`;
                              })
                            }
                            className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                            title="Delete Perk"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Waitlist Leads Table */}
            <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Waitlist Leads ({filteredWaitlist.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    City-wise waitlist leads captured from the landing page.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={waitlistSearch}
                      onChange={(e) => setWaitlistSearch(e.target.value)}
                      placeholder="Filter waitlist email/city..."
                      className="pl-8 pr-3 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        'knous-waitlist.csv',
                        ['Email', 'City', 'Signed Up'],
                        filteredWaitlist.map((w) => [w.email, w.city, w.createdAt])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>
              {filteredWaitlist.length === 0 ? (
                <p className="p-6 text-sm text-zinc-400">No waitlist entries found.</p>
              ) : (
                <div className="divide-y divide-white/10 max-h-80 overflow-y-auto">
                  {filteredWaitlist.map((w) => (
                    <div
                      key={w.id}
                      className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-medium text-white">{w.email}</span>
                      <div className="flex items-center gap-4 text-zinc-400">
                        <span className="text-[#D8B4FE]">{w.city}</span>
                        <span>{w.createdAt}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: DIRECT MAIL & BROADCASTS */}
        {activeTab === 'broadcasts' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Direct 1-Click Email Sender */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!mailRecipientEmail.trim()) return;
                  runAction('send-direct-mail', async () => {
                    const res = await adminSendEmailToUser({
                      uid: mailUserUid || undefined,
                      recipientEmail: mailRecipientEmail.trim(),
                      firstName: mailFirstName.trim() || 'Member',
                      template: mailTemplate,
                      reason: mailReason,
                      customSubject: mailSubject,
                      customMessage: mailBody,
                    });
                    return res.mode === 'resend_live'
                      ? `${mailTemplate === 'final_warning' ? 'Last-Chance Final Warning' : 'Custom Admin Notice'} sent to ${mailRecipientEmail.trim()}.`
                      : `RESEND_API_KEY not configured — saved in-app notification instead.`;
                  });
                }}
                className="lg:col-span-6 p-6 rounded-2xl bg-[#141418] border border-white/10 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      1-Click Admin Email Sender
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Pick any user or enter an email to send a Last-Chance Final Warning or Custom
                      Notice via Resend.
                    </p>
                  </div>
                  <Mail className="w-5 h-5 text-[#D8B4FE]" />
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Select Registered User (optional)
                    </label>
                    <select
                      value={mailUserUid}
                      onChange={(e) => {
                        const uid = e.target.value;
                        setMailUserUid(uid);
                        const selected = userMap.get(uid);
                        if (selected) {
                          setMailRecipientEmail(selected.email);
                          setMailFirstName(selected.firstName);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                    >
                      <option value="">-- Enter custom email below --</option>
                      {(snapshot?.users || []).map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.firstName} ({u.email || 'No email'}) · {u.city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Recipient Email</label>
                      <input
                        type="email"
                        required
                        value={mailRecipientEmail}
                        onChange={(e) => setMailRecipientEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">First Name</label>
                      <input
                        type="text"
                        value={mailFirstName}
                        onChange={(e) => setMailFirstName(e.target.value)}
                        placeholder="Member"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Email Template</label>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMailTemplate('final_warning')}
                        className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                          mailTemplate === 'final_warning'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0B0B0D] border-white/10 text-zinc-400'
                        }`}
                      >
                        Last-Chance Final Warning (Ban Warning)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMailTemplate('custom_admin_notice')}
                        className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                          mailTemplate === 'custom_admin_notice'
                            ? 'bg-[#7C3AED]/25 border-[#7C3AED] text-[#D8B4FE]'
                            : 'bg-[#0B0B0D] border-white/10 text-zinc-400'
                        }`}
                      >
                        Custom Admin Email
                      </button>
                    </div>
                  </div>

                  {mailTemplate === 'final_warning' ? (
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Complaint / Warning Reason
                      </label>
                      <textarea
                        rows={3}
                        value={mailReason}
                        onChange={(e) => setMailReason(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      />
                      <p className="text-[11px] text-amber-300 mt-1">
                        Email states: If this happens again, their subscription will be cancelled and
                        their account permanently banned — last chance.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">Subject</label>
                        <input
                          type="text"
                          required
                          value={mailSubject}
                          onChange={(e) => setMailSubject(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">Message Body</label>
                        <textarea
                          rows={4}
                          required
                          value={mailBody}
                          onChange={(e) => setMailBody(e.target.value)}
                          placeholder="Write your official KnoUs admin message..."
                          className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                        />
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busyAction === 'send-direct-mail'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'send-direct-mail' ? 'Sending...' : 'Send Email Now'}
                  </span>
                </button>
              </form>

              {/* In-App Notification Broadcaster */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!notifTitle.trim() || !notifMessage.trim()) return;
                  runAction('broadcast-notif', async () => {
                    const users = snapshot?.users || [];
                    const targets =
                      notifAudience === 'all_verified'
                        ? users.filter((u) => u.verified).map((u) => u.uid)
                        : notifAudience === 'city'
                        ? users
                            .filter(
                              (u) =>
                                u.city.toLowerCase() === notifCity.trim().toLowerCase()
                            )
                            .map((u) => u.uid)
                        : notifTargetUid.trim()
                        ? [notifTargetUid.trim()]
                        : [];

                    if (targets.length === 0) {
                      throw new Error('No matching target users found for this broadcast.');
                    }

                    const sentCount = await adminSendBroadcastNotification({
                      targetUids: targets,
                      title: notifTitle.trim(),
                      body: notifMessage.trim(),
                      category: notifCategory,
                    });
                    setNotifTitle('');
                    setNotifMessage('');
                    return `In-app notification delivered to ${sentCount} member account(s).`;
                  });
                }}
                className="lg:col-span-6 p-6 rounded-2xl bg-[#141418] border border-white/10 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      In-App Notification Broadcaster
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Push live alerts directly to members&rsquo; KnoUs notification bell.
                    </p>
                  </div>
                  <Bell className="w-5 h-5 text-[#D8B4FE]" />
                </div>

                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Target Audience</label>
                      <select
                        value={notifAudience}
                        onChange={(e) =>
                          setNotifAudience(
                            e.target.value as 'all_verified' | 'city' | 'single_uid'
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      >
                        <option value="all_verified">All Verified Members</option>
                        <option value="city">Specific City</option>
                        <option value="single_uid">Specific Customer UID</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Alert Category</label>
                      <select
                        value={notifCategory}
                        onChange={(e) =>
                          setNotifCategory(e.target.value as UserNotification['category'])
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      >
                        <option value="safety">Safety / Conduct</option>
                        <option value="group">Group Update</option>
                        <option value="club">Topic Club</option>
                        <option value="venue">Local Venue Perk</option>
                      </select>
                    </div>
                  </div>

                  {notifAudience === 'city' && (
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">City Name</label>
                      <input
                        type="text"
                        value={notifCity}
                        onChange={(e) => setNotifCity(e.target.value)}
                        placeholder="Austin, Texas"
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                      />
                    </div>
                  )}

                  {notifAudience === 'single_uid' && (
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Customer UID</label>
                      <input
                        type="text"
                        value={notifTargetUid}
                        onChange={(e) => setNotifTargetUid(e.target.value)}
                        placeholder="Paste user UID..."
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white font-mono"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Notification Title</label>
                    <input
                      type="text"
                      required
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="Weekend Meetup Reminder"
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Message</label>
                    <textarea
                      rows={3}
                      required
                      value={notifMessage}
                      onChange={(e) => setNotifMessage(e.target.value)}
                      placeholder="Write the alert text users will see in their notification feed..."
                      className="w-full px-3.5 py-2 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busyAction === 'broadcast-notif'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'broadcast-notif' ? 'Broadcasting...' : 'Push Notification'}
                  </span>
                </button>
              </form>
            </div>

            {/* Starter Database Utilities */}
            <div className="p-6 rounded-2xl bg-[#141418] border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold">
                  Starter Database Seed Utilities
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Safely add sample community member profiles, starter 4-week clubs, or local
                  partner perks if missing.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    runAction('seed-profiles', async () => {
                      const added = await adminSeedCommunityProfiles();
                      return added > 0
                        ? `Added ${added} starter community profiles in Firestore.`
                        : 'Starter community profiles are already present.';
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Seed 4 Starter Profiles</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction('seed-clubs', async () => {
                      const res = await adminSeedClubsAndPerks();
                      return res.clubsAdded > 0 || res.perksAdded > 0
                        ? `Added ${res.clubsAdded} clubs and ${res.perksAdded} partner perks.`
                        : 'Starter clubs and local partner perks are already seeded.';
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#7C3AED]/50 bg-[#7C3AED]/15 hover:bg-[#7C3AED]/25 text-xs font-semibold text-[#D8B4FE] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Seed Clubs &amp; Perks</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
