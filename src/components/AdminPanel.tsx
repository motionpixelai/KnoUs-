import React, {useCallback, useEffect, useState} from 'react';
import {User, signInWithPopup} from 'firebase/auth';
import {
  Award,
  CheckCircle2,
  Coffee,
  CreditCard,
  Globe2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {ADMIN_EMAIL, auth, googleProvider, isAdminEmail} from '../firebase';
import {
  adminCreatePartnerVenue,
  adminResolveAppeal,
  adminSeedClubsAndPerks,
  adminSeedCommunityProfiles,
  adminSetMemberCityHost,
  adminTogglePartnerVenueActive,
  adminUpdateReportStatus,
  fetchAdminDashboardStats,
  fetchAdminMemberDirectory,
  fetchIntegrationStatus,
  fetchPartnerVenues,
  IntegrationStatus,
} from '../services/knousFirestore';
import {
  AccountAppeal,
  MemberPublicProfile,
  PartnerVenue,
  SafetyReport,
} from '../types/knous';

interface AdminPanelProps {
  authReady: boolean;
  firebaseUser: User | null;
  onBackToWebsite: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  authReady,
  firebaseUser,
  onBackToWebsite,
}) => {
  const isAdmin =
    Boolean(firebaseUser?.emailVerified) && isAdminEmail(firebaseUser?.email);

  const [loading, setLoading] = useState(false);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [appeals, setAppeals] = useState<AccountAppeal[]>([]);
  const [cityBreakdown, setCityBreakdown] = useState<
    {city: string; members: number; waitlist: number}[]
  >([]);
  const [stats, setStats] = useState({
    totalMembers: 0,
    verifiedMembers: 0,
    activeMembers: 0,
    bannedMembers: 0,
    totalGroups: 0,
    activeGroups: 0,
    waitlistCount: 0,
  });
  const [seedNotice, setSeedNotice] = useState('');
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [partnerVenues, setPartnerVenues] = useState<PartnerVenue[]>([]);
  const [memberDirectory, setMemberDirectory] = useState<MemberPublicProfile[]>([]);
  const [perkName, setPerkName] = useState('');
  const [perkCategory, setPerkCategory] = useState('Cafe');
  const [perkCity, setPerkCity] = useState('Austin, Texas');
  const [perkAreaHint, setPerkAreaHint] = useState('');
  const [perkTitle, setPerkTitle] = useState('');
  const [perkDetails, setPerkDetails] = useState('');
  const [perkPrefix, setPerkPrefix] = useState('KNOUS-PERK');
  const [perkMapUrl, setPerkMapUrl] = useState('');
  const [perkSaving, setPerkSaving] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [data, intStatus, perks, directory] = await Promise.all([
        fetchAdminDashboardStats(),
        fetchIntegrationStatus().catch(() => null),
        fetchPartnerVenues(true).catch(() => []),
        fetchAdminMemberDirectory().catch(() => []),
      ]);
      setReports(data.reports);
      setAppeals(data.appeals);
      setCityBreakdown(data.cityBreakdown);
      setIntegrations(intStatus);
      setPartnerVenues(perks);
      setMemberDirectory(directory);
      setStats({
        totalMembers: data.totalMembers,
        verifiedMembers: data.verifiedMembers,
        activeMembers: data.activeMembers,
        bannedMembers: data.bannedMembers,
        totalGroups: data.totalGroups,
        activeGroups: data.activeGroups,
        waitlistCount: data.waitlistCount,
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
            Operations &amp; Safety Console
          </p>
          <h1 className="font-display text-2xl font-bold">Administrator Sign-In Required</h1>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Access to live safety reports, user moderation, and community metrics is restricted to
            verified administrator account <span className="font-mono text-white">{ADMIN_EMAIL}</span>.
          </p>
          {firebaseUser && (
            <p className="text-xs text-amber-300">
              Currently signed in as {firebaseUser.email || 'unknown'}. Please sign in with{' '}
              {ADMIN_EMAIL}.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => signInWithPopup(auth, googleProvider)}
              className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-semibold text-white cursor-pointer"
            >
              Sign in with Admin Google
            </button>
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

  const pendingCount = reports.filter(
    (r) => r.status === 'Pending Human Review' || r.status === 'Temporary Hold'
  ).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0D] text-white py-10 px-5 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE] mb-1">
              KnoUs Live Operations Console ({firebaseUser?.email})
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold">
              Community Trust, Matching &amp; Safety Queue
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                const added = await adminSeedCommunityProfiles();
                setSeedNotice(
                  added > 0
                    ? `Added ${added} starter community profiles in Firestore.`
                    : 'Starter community profiles are already present.'
                );
                await loadAdminData();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Seed 4 Starter Profiles</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await adminSeedClubsAndPerks();
                setSeedNotice(
                  res.clubsAdded > 0 || res.perksAdded > 0
                    ? `Added ${res.clubsAdded} starter 4-week clubs and ${res.perksAdded} partner perks in Firestore.`
                    : 'Starter clubs and local partner perks are already seeded.'
                );
                await loadAdminData();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#7C3AED]/50 bg-[#7C3AED]/15 hover:bg-[#7C3AED]/25 text-xs font-semibold text-[#D8B4FE] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Seed Clubs &amp; Perks</span>
            </button>
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/15 text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onBackToWebsite}
              className="px-4 py-2 rounded-full border border-white/15 text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              ← Website
            </button>
          </div>
        </div>

        {seedNotice && (
          <p className="text-xs font-semibold text-emerald-400">{seedNotice}</p>
        )}

        {/* 5 Live Admin Pillars */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span>Members</span>
              <Users className="w-4 h-4 text-[#D8B4FE]" />
            </div>
            <div className="font-display text-2xl font-bold tabular-nums">
              {stats.totalMembers}
            </div>
            <p className="text-xs text-zinc-400 mt-1 tabular-nums">
              {stats.verifiedMembers} Verified · {stats.activeMembers} Active · {stats.bannedMembers}{' '}
              Banned
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span>Groups</span>
              <CheckCircle2 className="w-4 h-4 text-[#D8B4FE]" />
            </div>
            <div className="font-display text-2xl font-bold tabular-nums">
              {stats.totalGroups}
            </div>
            <p className="text-xs text-zinc-400 mt-1 tabular-nums">
              {stats.activeGroups} Active 48h Rooms
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span>Safety Queue</span>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <div className="font-display text-2xl font-bold tabular-nums">{pendingCount}</div>
            <p className="text-xs text-zinc-400 mt-1 tabular-nums">
              {reports.length} Total Reports
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span>Waitlist Leads</span>
              <CreditCard className="w-4 h-4 text-[#D8B4FE]" />
            </div>
            <div className="font-display text-2xl font-bold tabular-nums">
              {stats.waitlistCount}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              {integrations?.dodoConfigured
                ? `Dodo Payments (${integrations.dodoMode === 'live' ? 'Live' : 'Test'})`
                : 'Dodo Checkout Ready (Needs Keys)'}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
              <span>ID Checks</span>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-display text-2xl font-bold tabular-nums">
              {stats.verifiedMembers}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Verified Profiles in Firestore
            </p>
          </div>
        </div>

        {/* Didit KYC, Resend Email & Dodo Payments API Status */}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D8B4FE]">
                Didit Identity Verification (v3)
              </p>
              <p className="text-sm font-semibold text-white mt-0.5">
                {integrations?.diditConfigured
                  ? 'Connected · Live Session Creation Active'
                  : 'Waiting for DIDIT_API_KEY & DIDIT_WORKFLOW_ID in Secrets'}
              </p>
            </div>
            <span
              className={`text-xs font-semibold shrink-0 ${
                integrations?.diditConfigured ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {integrations?.diditConfigured ? '✓ Live' : 'Needs Keys'}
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
                  : 'Waiting for DODO_PAYMENTS_API_KEY & Product IDs in Secrets'}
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

        {/* Live Firestore Safety Queue */}
        <div className="rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
          <div className="p-6 border-b border-white/10">
            <h2 className="font-display text-xl font-bold">
              Safety Reports &amp; Human Review Queue
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Actions below update Firestore safetyReports and member accountStatus directly.
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="p-8 text-sm text-zinc-400">
              No safety reports submitted yet. Any report filed from the Member Safety Center will
              appear here live.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {reports.map((report) => (
                <div
                  key={report.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-[#D8B4FE]">{report.id.slice(0, 8)}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="font-semibold text-white">{report.reportedMember}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-400">{report.category}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-400">{report.createdAt}</span>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">{report.summary}</p>
                    <p className="text-xs font-semibold text-zinc-400">
                      Status: <span className="text-white">{report.status}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateReportStatus(
                          report.id,
                          'Temporary Hold',
                          report.reportedUid
                        );
                        await loadAdminData();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-xs font-semibold cursor-pointer"
                    >
                      Temporary Hold
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateReportStatus(report.id, 'Resolved', report.reportedUid);
                        await loadAdminData();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateReportStatus(
                          report.id,
                          'Permanent Ban',
                          report.reportedUid
                        );
                        await loadAdminData();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-xs font-semibold cursor-pointer"
                    >
                      Confirm Permanent Ban
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Multi-City Demand & Account Appeals */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">Multi-City Launch Demand</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Verified members and waitlist signups grouped by city
                </p>
              </div>
              <Globe2 className="w-5 h-5 text-[#D8B4FE]" />
            </div>
            {cityBreakdown.length === 0 ? (
              <p className="p-6 text-sm text-zinc-400">No city records in Firestore yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {cityBreakdown.map((row) => (
                  <div key={row.city} className="px-6 py-3.5 flex items-center justify-between text-sm">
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

          <div className="lg:col-span-7 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10">
              <h2 className="font-display text-lg font-bold">Restricted Account Appeals Queue</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Approve to restore active membership or uphold temporary restriction.
              </p>
            </div>
            {appeals.length === 0 ? (
              <p className="p-6 text-sm text-zinc-400">
                No pending member appeals in Firestore right now.
              </p>
            ) : (
              <div className="divide-y divide-white/10">
                {appeals.map((appeal) => (
                  <div
                    key={appeal.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-white">{appeal.firstName}</span>
                        <span className="text-zinc-500">·</span>
                        <span className="text-zinc-400">{appeal.email}</span>
                        <span className="text-zinc-500">·</span>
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
                        onClick={async () => {
                          await adminResolveAppeal(appeal.id, 'Approved - Restored', appeal.uid);
                          await loadAdminData();
                        }}
                        className="px-3.5 py-2 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer"
                      >
                        Approve &amp; Restore
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminResolveAppeal(appeal.id, 'Upheld', appeal.uid);
                          await loadAdminData();
                        }}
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

        {/* City Host Program & Reliability Shield + Local Partner Perks */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">
                  City Hosts &amp; Reliability Shield
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Review attendance scores and grant or revoke Verified City Host status.
                </p>
              </div>
              <Award className="w-5 h-5 text-[#D8B4FE] shrink-0" />
            </div>
            {memberDirectory.length === 0 ? (
              <p className="p-6 text-sm text-zinc-400">
                No member profiles found in Firestore yet.
              </p>
            ) : (
              <div className="divide-y divide-white/10 max-h-[28rem] overflow-y-auto">
                {memberDirectory.map((member) => (
                  <div
                    key={member.uid}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-white">{member.firstName}</span>
                        <span className="text-xs text-zinc-400">{member.city}</span>
                        {member.verified && (
                          <span className="text-xs font-semibold text-emerald-400">
                            · Verified
                          </span>
                        )}
                        {member.isCityHost && (
                          <span className="text-xs font-semibold text-[#D8B4FE]">
                            · City Host
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 tabular-nums">
                        Reliability: <strong className="text-white">{member.reliabilityScore}/100</strong> ·{' '}
                        {member.meetupsAttended} attended · {member.noShowCount} no-shows
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminSetMemberCityHost(member.uid, !member.isCityHost);
                        await loadAdminData();
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                        member.isCityHost
                          ? 'bg-white/10 text-zinc-300 hover:bg-white/15'
                          : 'bg-[#7C3AED]/25 text-[#D8B4FE] hover:bg-[#7C3AED]/40'
                      }`}
                    >
                      {member.isCityHost ? 'Remove Host' : 'Promote to City Host'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#141418] border border-white/10 overflow-hidden">
            <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">
                  Local Cafe &amp; Activity Perks
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Manage local partner perks shown in member Clubs &amp; 48h Group Voting.
                </p>
              </div>
              <Coffee className="w-5 h-5 text-[#D8B4FE] shrink-0" />
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!perkName.trim() || !perkTitle.trim()) return;
                setPerkSaving(true);
                try {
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
                  await loadAdminData();
                } finally {
                  setPerkSaving(false);
                }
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
                  disabled={perkSaving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{perkSaving ? 'Adding...' : 'Add Partner Perk'}</span>
                </button>
              </div>
            </form>

            {partnerVenues.length === 0 ? (
              <p className="p-6 text-sm text-zinc-400">
                No partner venues yet. Use &ldquo;Seed Clubs &amp; Perks&rdquo; above or add one
                here.
              </p>
            ) : (
              <div className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                {partnerVenues.map((perk) => (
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
                        Code prefix: <span className="font-mono text-zinc-300">{perk.passCodePrefix}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminTogglePartnerVenueActive(perk.id, !perk.active);
                        await loadAdminData();
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer shrink-0 ${
                        perk.active
                          ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-white/10 text-zinc-400 hover:bg-white/15'
                      }`}
                    >
                      {perk.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
