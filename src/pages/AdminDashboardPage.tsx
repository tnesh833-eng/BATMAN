import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  Bot,
  Briefcase,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  Home,
  Layers,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  PhoneCall,
  Settings,
  Sparkles,
  UserCircle,
  Users,
  Video,
} from 'lucide-react';
import {
  auth,
  authFetch,
  getAuthErrorMessage,
  getGoogleAccessToken,
  logOut,
  signInWithGoogle,
} from '../lib/firebase';
import type {
  AdminNotification,
  AiAgentSettings,
  Announcement,
  AptitudeQuestion,
  BootstrapData,
  CallBooking,
  ClientInquiry,
  CommunityPost,
  ContactMessage,
  FeaturedProjectsConfig,
  FounderProfile,
  HomepageConfig,
  Opportunity,
  PortfolioProject,
  ProjectRequirement,
  ShowcaseInquiry,
  ShowcaseProject,
  SiteConfig,
  VideoTutorial,
  WebService,
  WebsiteProject,
} from '../types/platform';
import {
  AgentSettingsEditor,
  AnnouncementsManager,
  ClientsAndProjectsManager,
  CommunityAndOrdersManager,
  PortfolioManager,
  SettingsEditors,
  VideoManager,
  type CustomerOrderRecord,
} from '../components/admin/ContentManagers';
import {
  AptitudeManager,
  FeaturedProjectsManager,
  ShowcaseManager,
} from '../components/admin/FeaturedAndShowcaseManagers';
import {
  CallBookingsManager,
  GoogleConnectButton,
  GoogleSheetsSyncPanel,
  NotificationsPanel,
  ProjectRequirementsManager,
} from '../components/admin/RequirementsAndSheetsManagers';

type AdminTab =
  | 'dashboard'
  | 'notifications'
  | 'requirements'
  | 'call-bookings'
  | 'inquiries'
  | 'projects'
  | 'showcase'
  | 'sheets'
  | 'community-orders'
  | 'featured-projects'
  | 'aptitude'
  | 'ai-agent'
  | 'latest-programs'
  | 'videos'
  | 'portfolio'
  | 'founder'
  | 'homepage'
  | 'settings';

interface RecentSubmissionRow {
  type: string;
  code: string;
  personName: string;
  title: string;
  status: string;
  createdAt: string;
}

interface AdminDashboardPageProps {
  bootstrap: BootstrapData;
  onRefreshPublic: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const SIDEBAR_ITEMS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'requirements', label: 'Project Requirements', icon: ClipboardList },
  { id: 'call-bookings', label: 'Book a Call', icon: PhoneCall },
  { id: 'inquiries', label: 'Services Orders', icon: Users },
  { id: 'showcase', label: 'Project Showcase', icon: Layers },
  { id: 'sheets', label: 'Google Sheets & Exports', icon: FileSpreadsheet },
  { id: 'projects', label: 'Website Projects', icon: FolderKanban },
  { id: 'community-orders', label: 'Community & Orders', icon: MessageSquare },
  { id: 'featured-projects', label: 'Founder Featured Projects', icon: Sparkles },
  { id: 'aptitude', label: 'Aptitude Questions', icon: ListChecks },
  { id: 'ai-agent', label: 'BridgeMate AI Settings', icon: Bot },
  { id: 'latest-programs', label: 'Latest Programs', icon: Megaphone },
  { id: 'videos', label: 'Video Management', icon: Video },
  { id: 'portfolio', label: 'Portfolio Management', icon: Briefcase },
  { id: 'founder', label: 'Founder Profile', icon: UserCircle },
  { id: 'homepage', label: 'Homepage Editor', icon: Home },
  { id: 'settings', label: 'Website Settings', icon: Settings },
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  bootstrap,
  onRefreshPublic,
  onNavigate,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [role, setRole] = useState<string>('');
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  const [overview, setOverview] = useState<Record<string, number>>({});
  const [recentSubmissions, setRecentSubmissions] = useState<RecentSubmissionRow[]>([]);
  const [adminRequirements, setAdminRequirements] = useState<ProjectRequirement[]>([]);
  const [adminCallBookings, setAdminCallBookings] = useState<CallBooking[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [adminOpps, setAdminOpps] = useState<Opportunity[]>([]);
  const [adminVideos, setAdminVideos] = useState<VideoTutorial[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<Announcement[]>([]);
  const [adminInquiries, setAdminInquiries] = useState<ClientInquiry[]>([]);
  const [adminOrders, setAdminOrders] = useState<CustomerOrderRecord[]>([]);
  const [adminCommunityPosts, setAdminCommunityPosts] = useState<CommunityPost[]>([]);
  const [adminProjects, setAdminProjects] = useState<WebsiteProject[]>([]);
  const [adminPortfolio, setAdminPortfolio] = useState<PortfolioProject[]>([]);
  const [adminServices, setAdminServices] = useState<WebService[]>([]);
  const [adminMessages, setAdminMessages] = useState<ContactMessage[]>([]);
  const [adminShowcase, setAdminShowcase] = useState<ShowcaseProject[]>([]);
  const [adminShowcaseInquiries, setAdminShowcaseInquiries] = useState<ShowcaseInquiry[]>([]);
  const [adminAptitude, setAdminAptitude] = useState<AptitudeQuestion[]>([]);
  const [adminSettings, setAdminSettings] = useState<{
    homepage: HomepageConfig;
    site: SiteConfig;
    founder_profile: FounderProfile;
    ai_agent_settings: AiAgentSettings;
    featured_projects_config: FeaturedProjectsConfig;
  }>({
    homepage: bootstrap.homepage,
    site: bootstrap.site,
    founder_profile: bootstrap.founder,
    ai_agent_settings: bootstrap.aiAgentSettings,
    featured_projects_config: bootstrap.featuredProjects,
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [
        ovRes,
        reqRes,
        callRes,
        notifRes,
        oppRes,
        vidRes,
        annRes,
        inqRes,
        ordRes,
        commRes,
        projRes,
        portRes,
        svcRes,
        msgRes,
        showRes,
        showInqRes,
        aptRes,
        setRes,
      ] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/admin/requirements'),
        authFetch('/api/admin/call-bookings'),
        authFetch('/api/admin/notifications'),
        authFetch('/api/admin/opportunities'),
        authFetch('/api/admin/videos'),
        authFetch('/api/admin/announcements'),
        authFetch('/api/admin/inquiries'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/community'),
        authFetch('/api/admin/projects'),
        authFetch('/api/admin/portfolio'),
        authFetch('/api/admin/services'),
        authFetch('/api/admin/messages'),
        authFetch('/api/admin/showcase'),
        authFetch('/api/admin/showcase-inquiries'),
        authFetch('/api/admin/aptitude'),
        authFetch('/api/admin/settings'),
      ]);

      if (ovRes.ok) {
        const d = await ovRes.json();
        setOverview(d.stats || {});
        setRecentSubmissions(d.recentSubmissions || []);
      }
      if (reqRes.ok) setAdminRequirements((await reqRes.json()).items || []);
      if (callRes.ok) setAdminCallBookings((await callRes.json()).items || []);
      if (notifRes.ok) setAdminNotifications((await notifRes.json()).items || []);
      if (oppRes.ok) setAdminOpps((await oppRes.json()).items || []);
      if (vidRes.ok) setAdminVideos((await vidRes.json()).items || []);
      if (annRes.ok) setAdminAnnouncements((await annRes.json()).items || []);
      if (inqRes.ok) setAdminInquiries((await inqRes.json()).items || []);
      if (ordRes.ok) setAdminOrders((await ordRes.json()).items || []);
      if (commRes.ok) setAdminCommunityPosts((await commRes.json()).items || []);
      if (projRes.ok) setAdminProjects((await projRes.json()).items || []);
      if (portRes.ok) setAdminPortfolio((await portRes.json()).items || []);
      if (svcRes.ok) setAdminServices((await svcRes.json()).items || []);
      if (msgRes.ok) setAdminMessages((await msgRes.json()).items || []);
      if (showRes.ok) setAdminShowcase((await showRes.json()).items || []);
      if (showInqRes.ok) setAdminShowcaseInquiries((await showInqRes.json()).items || []);
      if (aptRes.ok) setAdminAptitude((await aptRes.json()).items || []);
      if (setRes.ok) {
        const loaded = await setRes.json();
        setAdminSettings((prev) => ({ ...prev, ...loaded }));
      }

      // If admin signed in with Google Sheets access in this session, auto-append any pending rows
      if (getGoogleAccessToken()) {
        authFetch('/api/admin/sheets/status')
          .then((r) => (r.ok ? r.json() : null))
          .then(async (statusData) => {
            if (!statusData) return;
            const totalPending =
              (statusData.counts?.orders?.pending || 0) +
              (statusData.counts?.showcase?.pending || 0) +
              (statusData.counts?.requirements?.pending || 0);
            const hasProvisioned = Boolean(
              statusData.config?.orders?.spreadsheetId &&
                statusData.config?.showcase?.spreadsheetId &&
                statusData.config?.requirements?.spreadsheetId,
            );
            if (hasProvisioned && totalPending > 0) {
              await authFetch('/api/admin/sheets/sync', { method: 'POST' });
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error('Failed to load admin workspace:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError('');
      if (!firebaseUser) {
        setRole('');
        setAuthLoading(false);
        return;
      }
      try {
        const res = await authFetch('/api/auth/me');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Authentication check failed.');
        const userRole = data.profile?.role || 'user';
        setRole(userRole);
        if (userRole === 'admin') {
          await loadAdminData();
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to verify account.');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [loadAdminData]);

  const refreshAll = async () => {
    await Promise.all([loadAdminData(), onRefreshPublic()]);
  };

  if (authLoading) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen flex items-center justify-center p-6">
        <p className="text-sm text-[#334155]/75">Checking administrator session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#CBD5E1]/30 rounded-2xl p-8 text-center space-y-5">
          <Lock className="w-10 h-10 text-[#0F766E] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
            IDEA BRIDGE Admin Sign-In
          </h1>
          <p className="text-sm text-[#334155]/75 leading-relaxed">
            Sign in with your authorized administrator Google account to manage project requirements, service orders, showcase approvals, notifications, Google Sheets sync, and site content.
          </p>
          {authError && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
              {authError}
            </div>
          )}
          <div className="flex justify-center pt-1">
            <GoogleConnectButton
              label="Sign in with Google"
              onClick={async () => {
                setAuthError('');
                try {
                  await signInWithGoogle();
                } catch (err) {
                  setAuthError(getAuthErrorMessage(err));
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (role !== 'admin') {
    return (
      <div className="bg-[#F7F9FC] min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#CBD5E1]/30 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[#334155]/75">
            Signed in as <strong>{user.email}</strong>. This account does not have administrator privileges to modify IDEA BRIDGE content.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
            >
              Return Home
            </button>
            <button
              type="button"
              onClick={() => logOut()}
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = adminNotifications.filter((n) => !n.isRead).length;

  const statCards = [
    { label: 'Project Requirements', value: overview.totalRequirements ?? adminRequirements.length },
    { label: 'Call Bookings', value: overview.totalCallBookings ?? adminCallBookings.length },
    { label: 'Services Orders', value: overview.websiteInquiries ?? adminInquiries.length },
    { label: 'Showcase Submissions', value: overview.totalShowcase ?? adminShowcase.length },
    { label: 'Approved Showcase', value: overview.approvedShowcase ?? 0 },
    { label: 'Pending Requests', value: overview.totalPendingRequests ?? 0 },
    { label: 'Unread Notifications', value: overview.unreadNotifications ?? unreadCount },
    { label: 'Visitors Logged', value: overview.totalVisitors ?? 0 },
  ];

  return (
    <div className="bg-[#F7F9FC] min-h-screen">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row">
        {/* Admin Sidebar */}
        <aside className="lg:w-68 shrink-0 bg-[#0B1320] text-[#2DD4BF] p-4 lg:min-h-[calc(100vh-4rem)]">
          <div className="pb-4 mb-4 border-b border-[#CBD5E1]/25 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider text-[#2DD4BF]/70">Admin Console</p>
              <p className="text-sm font-medium text-white truncate mt-0.5">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg bg-[#0F766E] text-white hover:bg-[#2a4f38] shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EEF3F8] text-[#0F172A] text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EEF3F8] text-[#0F172A] font-semibold'
                      : 'text-[#2DD4BF]/85 hover:bg-[#115E59]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        active ? 'bg-[#0B1320] text-white' : 'bg-[#EEF3F8] text-[#0F172A]'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-4 border-t border-[#CBD5E1]/25 hidden lg:block">
            <button
              type="button"
              onClick={() => logOut()}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#2DD4BF]/80 hover:bg-[#115E59]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Admin Workspace */}
        <main className="flex-1 p-5 sm:p-8 lg:p-10 min-w-0">
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
                    Platform Overview
                  </h1>
                  <p className="text-sm text-[#334155]/75 mt-1">
                    Manage project requirements, service orders, showcase approvals, Google Sheets storage, notifications, and site settings.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('sheets')}
                    className="px-4 py-2.5 rounded-lg border border-[#0F766E]/35 bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#E2E8F0]/40 cursor-pointer"
                  >
                    Google Sheets &amp; Exports
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('latest-programs')}
                    className="px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + Add Program Announcement
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {statCards.map((s) => (
                  <div
                    key={s.label}
                    className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5"
                  >
                    <p className="text-xs text-[#334155]/70">{s.label}</p>
                    <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums mt-2">
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Recent Submissions Table */}
              <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                    Recent Submissions Across Platform
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notifications')}
                    className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    View All Notifications ({unreadCount} unread) →
                  </button>
                </div>

                {recentSubmissions.length === 0 ? (
                  <p className="text-sm text-[#334155]/70">
                    No submissions logged yet. New project requirements, service orders, and showcase builds will appear here automatically.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#DCE3EE] text-[#334155]/70">
                          <th className="py-2.5 pr-4">Reference ID</th>
                          <th className="py-2.5 pr-4">Type</th>
                          <th className="py-2.5 pr-4">Submitted By</th>
                          <th className="py-2.5 pr-4">Project / Title</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE3EE]">
                        {recentSubmissions.map((row) => (
                          <tr key={`${row.type}-${row.code}`}>
                            <td className="py-2.5 pr-4 font-mono font-bold text-[#0F766E]">
                              {row.code}
                            </td>
                            <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">
                              {row.type}
                            </td>
                            <td className="py-2.5 pr-4">{row.personName}</td>
                            <td className="py-2.5 pr-4">{row.title}</td>
                            <td className="py-2.5 pr-4">{row.status}</td>
                            <td className="py-2.5 text-[#334155]/70">
                              {new Date(row.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <NotificationsPanel
              notifications={adminNotifications}
              onRefresh={refreshAll}
              onJumpToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'requirements' && (
            <ProjectRequirementsManager
              requirements={adminRequirements}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'call-bookings' && (
            <CallBookingsManager
              bookings={adminCallBookings}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'inquiries' && (
            <ClientsAndProjectsManager
              mode="clients"
              inquiries={adminInquiries}
              projects={adminProjects}
              defaultPaidPrice={adminSettings.site.defaultPaidProjectPriceInr || 900}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'sheets' && <GoogleSheetsSyncPanel onRefresh={refreshAll} />}

          {activeTab === 'projects' && (
            <ClientsAndProjectsManager
              mode="projects"
              inquiries={adminInquiries}
              projects={adminProjects}
              defaultPaidPrice={adminSettings.site.defaultPaidProjectPriceInr || 900}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'community-orders' && (
            <CommunityAndOrdersManager
              communityPosts={adminCommunityPosts}
              customerOrders={adminOrders}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'showcase' && (
            <ShowcaseManager
              projects={adminShowcase}
              inquiries={adminShowcaseInquiries}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'featured-projects' && (
            <FeaturedProjectsManager
              config={adminSettings.featured_projects_config}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'aptitude' && (
            <AptitudeManager
              questions={adminAptitude}
              companies={adminSettings.featured_projects_config.rankholderCompanies || []}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'ai-agent' && (
            <AgentSettingsEditor
              aiAgent={adminSettings.ai_agent_settings}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'latest-programs' && (
            <AnnouncementsManager
              announcements={adminAnnouncements}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'videos' && (
            <VideoManager
              videos={adminVideos}
              opportunities={adminOpps}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'portfolio' && (
            <PortfolioManager
              portfolio={adminPortfolio}
              services={adminServices.length ? adminServices : bootstrap.services}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'founder' && (
            <SettingsEditors
              mode="founder"
              homepage={adminSettings.homepage}
              founder={adminSettings.founder_profile}
              site={adminSettings.site}
              services={adminServices}
              messages={adminMessages}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'homepage' && (
            <SettingsEditors
              mode="homepage"
              homepage={adminSettings.homepage}
              founder={adminSettings.founder_profile}
              site={adminSettings.site}
              services={adminServices}
              messages={adminMessages}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsEditors
              mode="settings"
              homepage={adminSettings.homepage}
              founder={adminSettings.founder_profile}
              site={adminSettings.site}
              services={adminServices}
              messages={adminMessages}
              onRefresh={refreshAll}
            />
          )}
        </main>
      </div>
    </div>
  );
};
