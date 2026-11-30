import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { onAuthStateChanged } from 'firebase/auth';
import { motion as Motion } from 'framer-motion';
import { Menu, Mic, RefreshCw } from 'lucide-react';

import Sidebar from './components/Sidebar';
const ImpactFlowLanding = lazy(() => import('./components/EcoAllocLanding'));
const DashboardPage = lazy(() => import('./components/DashboardPage'));
const IncidentsPage = lazy(() => import('./components/IncidentsPage'));
const MapView = lazy(() => import('./components/MapView'));
const VolunteerList = lazy(() => import('./components/VolunteerList'));
const AssignmentsPage = lazy(() => import('./components/AssignmentsPage'));
const ReportPage = lazy(() => import('./components/ReportPage'));
const AIAgentPage = lazy(() => import('./components/AIAgentPage'));
const FieldIntelligencePage = lazy(() => import('./components/FieldIntelligencePage'));
const AnalyticsPage = lazy(() => import('./components/AnalyticsPage'));
const UserManualPage = lazy(() => import('./components/UserManualPage'));
const PredictiveIntelligencePage = lazy(() => import('./components/PredictiveIntelligencePage'));
import { createTranslator, DEFAULT_LANG } from './i18n';
const AuthPage = lazy(() => import('./components/AuthPage'));
const ChatbotPopup = lazy(() => import('./components/ChatbotPopup'));
const LiveVoiceCopilot = lazy(() => import('./components/LiveVoiceCopilot'));
import ProofDialog from './components/ProofDialog';
import IntroVideoSplash from './components/IntroVideoSplash';
import { computeDashboardStats, computeImpactMetrics, filterIncidents, resolveApiBaseUrl } from './utils/triage';
import {
  auth,
  isFirebaseReady,
  signInWithGooglePopup,
  signOutFirebase,
  syncIncidentToFirestore,
  upsertUserProfileInFirestore,
} from './lib/firebase';

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
const api = axios.create({ baseURL: apiBaseUrl, timeout: 20000 });

const getBrowserLocation = () =>
  new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve({}),
      { timeout: 5000, maximumAge: 60000 }
    );
  });

const ROLE_LABELS = {
  admin: 'Admin',
  operator: 'Coordinator',
  viewer: 'Viewer',
};

const TAB_ACCESS = {
  dashboard: ['admin', 'operator', 'viewer'],
  predictive: ['admin', 'operator', 'viewer'],
  incidents: ['admin', 'operator', 'viewer'],
  map: ['admin', 'operator', 'viewer'],
  volunteers: ['admin', 'operator'],
  analytics: ['admin', 'operator', 'viewer'],
  manual: ['admin', 'operator', 'viewer'],
  assignments: ['admin', 'operator'],
  report: ['admin', 'operator'],
  agent: ['admin', 'operator'],
  intelligence: ['admin', 'operator', 'viewer'],
};

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700" />
    </div>
  );
}

function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [introDone, setIntroDone] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [language, setLanguage] = useState(DEFAULT_LANG);
  const [authToken, setAuthToken] = useState(localStorage.getItem('auth_token') || '');
  const [authRole, setAuthRole] = useState(localStorage.getItem('auth_role') || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [incidents, setIncidents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [riskZones, setRiskZones] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [dispatchStats, setDispatchStats] = useState(null);
  const [pilotMetrics, setPilotMetrics] = useState(null);

  const [fieldReport, setFieldReport] = useState('');
  const [reportTitle, setReportTitle] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportCategory, setReportCategory] = useState('water');
  const [reportSeverity, setReportSeverity] = useState('high');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAgentRunning, setIsAgentRunning] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [incidentSearch, setIncidentSearch] = useState('');
  const [incidentStatusFilter, setIncidentStatusFilter] = useState('all');
  const [incidentSeverityFilter, setIncidentSeverityFilter] = useState('all');
  const [assignIncidentId, setAssignIncidentId] = useState('');
  const [assignVolunteerId, setAssignVolunteerId] = useState('');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingReports, setPendingReports] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pending_reports') || '[]');
    } catch {
      return [];
    }
  });
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [proofTaskId, setProofTaskId] = useState(null);
  const [agentResult, setAgentResult] = useState(null);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [mapsApiKey, setMapsApiKey] = useState((import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim());
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(() => Boolean(window.__gmpQuotaExceeded));
  const [selectedReportPlace, setSelectedReportPlace] = useState(null);
  const [intelIncident, setIntelIncident] = useState(null);

  const t = useMemo(() => createTranslator(language), [language]);
  const currentRole = currentUser?.role || authRole || 'viewer';
  const canOperate = currentRole === 'admin' || currentRole === 'operator';
  const canAccessTab = (tab) => (TAB_ACCESS[tab] || []).includes(currentRole);
  const getRoleLabel = (role) => ROLE_LABELS[role] || role || 'Viewer';
  const visibleTab = canAccessTab(activeTab) ? activeTab : 'dashboard';

  const tabLabels = {
    dashboard: t('dashboard'),
    incidents: t('incidents'),
    map: t('map_view'),
    volunteers: t('volunteers'),
    assignments: t('assignments'),
    predictive: t('predictive_intelligence'),
    report: t('report_incident'),
    agent: t('ai_field_agent'),
    intelligence: 'Field Intelligence',
    analytics: t('analytics'),
    manual: t('user_manual'),
  };

  const notify = (message, type = 'success') => {
    if (type === 'success') {
      setSuccessMessage(message);
      setErrorMessage('');
      setTimeout(() => setSuccessMessage(''), 4000);
    } else {
      setErrorMessage(message);
      setSuccessMessage('');
      setTimeout(() => setErrorMessage(''), 4000);
    }
  };

  useEffect(() => {
    if (authToken) {
      api.defaults.headers.common.Authorization = `Bearer ${authToken}`;
      localStorage.setItem('auth_token', authToken);
    } else {
      delete api.defaults.headers.common.Authorization;
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_role');
    }
  }, [authToken]);

  const fetchCurrentUser = async () => {
    const res = await api.get('/auth/me');
    setCurrentUser(res.data);
    setAuthRole(res.data?.role || '');
    if (res.data?.role) {
      localStorage.setItem('auth_role', res.data.role);
    }
  };

  const fetchData = async () => {
    try {
      const role = localStorage.getItem('auth_role') || currentRole;
      const operator = role === 'admin' || role === 'operator';
      const [incRes, riskRes, statsRes, volRes, taskRes, dispRes, pilotRes] = await Promise.all([
        api.get('/incidents'),
        api.get('/risk-zones'),
        api.get('/stats'),
        operator ? api.get('/volunteers') : Promise.resolve({ data: [] }),
        operator ? api.get('/tasks') : Promise.resolve({ data: [] }),
        operator ? api.get('/dispatch/stats') : Promise.resolve({ data: null }),
        operator ? api.get('/metrics/summary') : Promise.resolve({ data: null }),
      ]);
      setIncidents(incRes.data || []);
      setVolunteers(volRes.data || []);
      setTasks(taskRes.data || []);
      setRiskZones(riskRes.data || []);
      setServerStats(statsRes.data || null);
      setDispatchStats(dispRes.data || null);
      setPilotMetrics(pilotRes.data || null);
    } catch (err) {
      if (err?.response?.status === 401) {
        setAuthToken('');
        setCurrentUser(null);
        setAuthRole('');
      }
      console.error('Fetch Error:', err);
    }
  };

  const enqueueOfflineReport = (payload) => {
    const next = [...pendingReports, payload];
    setPendingReports(next);
    localStorage.setItem('pending_reports', JSON.stringify(next));
  };

  const flushOfflineReports = async () => {
    if (!pendingReports.length) return;
    const stillPending = [];
    for (const payload of pendingReports) {
      try {
        await api.post('/report', payload);
      } catch {
        stillPending.push(payload);
      }
    }
    setPendingReports(stillPending);
    localStorage.setItem('pending_reports', JSON.stringify(stillPending));
    if (stillPending.length === 0) {
      notify('Offline reports synced successfully');
    }
  };

  const latest = useRef({});
  useEffect(() => {
    latest.current = { fetchCurrentUser, fetchData, flushOfflineReports };
  });

  useEffect(() => {
    if (!authToken) return;
    const load = async () => {
      try {
        await latest.current.fetchCurrentUser();
        await latest.current.fetchData();
      } catch {
        setAuthToken('');
        setCurrentUser(null);
      }
    };
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [authToken]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (mapsApiKey) return;
    api
      .get('/api/config/public')
      .then((res) => {
        if (res?.data?.mapsApiKey) {
          setMapsApiKey(String(res.data.mapsApiKey).trim());
        }
      })
      .catch(() => {});
  }, [mapsApiKey]);

  useEffect(() => {
    if (!auth || !isFirebaseReady()) return undefined;
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser || null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authToken) return;
    const onOnline = () => latest.current.flushOfflineReports();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [authToken]);

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await api.post('/auth/login', { email, password });
      const nextToken = res.data.access_token;
      const nextUser = res.data.user;
      api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
      localStorage.setItem('auth_token', nextToken);
      localStorage.setItem('auth_role', nextUser?.role || '');
      setAuthToken(nextToken);
      setCurrentUser(nextUser);
      setAuthRole(nextUser?.role || '');
      setShowLanding(false);
      setActiveTab('dashboard');
      await fetchData();
    } catch (err) {
      setAuthError(err?.response?.data?.detail || 'Login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const { user: fbUser, idToken } = await signInWithGooglePopup();
      const res = await api.post('/auth/firebase', { id_token: idToken });
      const nextToken = res.data.access_token;
      const nextUser = res.data.user;
      api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
      localStorage.setItem('auth_token', nextToken);
      localStorage.setItem('auth_role', nextUser?.role || '');
      setAuthToken(nextToken);
      setCurrentUser(nextUser);
      setAuthRole(nextUser?.role || '');
      setShowLanding(false);
      setActiveTab('dashboard');
      await upsertUserProfileInFirestore(fbUser).catch(() => {});
      await fetchData();
    } catch (err) {
      setAuthError(err?.response?.data?.detail || err?.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setAuthToken('');
    setCurrentUser(null);
    setAuthRole('');
    setVoiceOpen(false);
    signOutFirebase().catch(() => {});
    setShowLanding(false);
  };

  const stats = useMemo(() => computeDashboardStats(incidents, volunteers), [incidents, volunteers]);
  const impactMetrics = useMemo(() => computeImpactMetrics(incidents, serverStats), [incidents, serverStats]);
  const filteredIncidents = useMemo(
    () =>
      filterIncidents(incidents, {
        search: incidentSearch,
        status: incidentStatusFilter,
        severity: incidentSeverityFilter,
      }),
    [incidents, incidentSearch, incidentStatusFilter, incidentSeverityFilter]
  );

  const refreshAll = async () => {
    setIsRefreshing(true);
    try {
      await fetchData();
      notify('Community data synced');
    } catch {
      notify('Sync failed', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleReportSubmit = async () => {
    if (!reportTitle.trim() || !reportDescription.trim()) return;
    setIsSubmitting(true);
    try {
      if (!canOperate) {
        notify('Only coordinators and admins can submit community needs.', 'error');
        return;
      }
      const coords = selectedReportPlace
        ? { latitude: selectedReportPlace.latitude, longitude: selectedReportPlace.longitude }
        : await getBrowserLocation();
      const landmarkHint = selectedReportPlace
        ? ` Landmark: ${selectedReportPlace.name || selectedReportPlace.address}.`
        : '';
      const payload = {
        text: `${reportTitle}. ${reportDescription}.${landmarkHint} Category: ${reportCategory}. Severity: ${reportSeverity}`,
        ...coords,
      };
      if (!navigator.onLine) {
        enqueueOfflineReport(payload);
        notify('Offline: report queued for sync.', 'error');
      } else {
        const res = await api.post('/report', payload);
        if (firebaseUser?.emailVerified) {
          syncIncidentToFirestore({
            id: res.data.incident_id,
            ...res.data,
            description: payload.text,
            latitude: coords.latitude ?? 19.076,
            longitude: coords.longitude ?? 72.8777,
            location_approx: !coords.latitude,
            channel: 'web',
          }).catch(() => {});
        }
      }
      setReportTitle('');
      setReportDescription('');
      setSelectedReportPlace(null);
      await fetchData();
      notify('Community need submitted');
    } catch {
      notify('Unable to submit community need', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const runFieldAgent = async () => {
    if (!fieldReport.trim()) return;
    setIsAgentRunning(true);
    try {
      if (!canOperate) {
        notify('Only coordinators and admins can run AI intake.', 'error');
        return;
      }
      const coords = await getBrowserLocation();
      const payload = {
        text: fieldReport,
        ...coords,
      };
      if (!navigator.onLine) {
        enqueueOfflineReport(payload);
        notify('Offline: report queued for sync.', 'error');
      } else {
        const res = await api.post('/report', payload);
        if (firebaseUser?.emailVerified) {
          syncIncidentToFirestore({
            id: res.data.incident_id,
            ...res.data,
            description: fieldReport,
            latitude: coords.latitude ?? 19.076,
            longitude: coords.longitude ?? 72.8777,
            location_approx: !coords.latitude,
            channel: 'web',
          }).catch(() => {});
        }
      }
      setFieldReport('');
      await fetchData();
      setAgentResult({ ok: true, text: 'Community need created and pushed to the volunteer assignment pipeline.' });
      notify('AI intake processed');
    } catch (error) {
      setAgentResult({ ok: false, text: error?.response?.data?.detail || 'Unable to process AI report.' });
      notify('AI intake failed', 'error');
    } finally {
      setIsAgentRunning(false);
    }
  };

  const createAssignment = async () => {
    if (!assignIncidentId || !assignVolunteerId) {
      notify('Select a community need and volunteer first.', 'error');
      return;
    }
    try {
      if (!canOperate) {
        notify('Only coordinators and admins can create tasks.', 'error');
        return;
      }
      await api.post('/tasks', {
        incident_id: Number(assignIncidentId),
        volunteer_id: Number(assignVolunteerId),
      });
      setAssignIncidentId('');
      setAssignVolunteerId('');
      await fetchData();
      notify('Volunteer task created');
    } catch (error) {
      notify(error?.response?.data?.detail || 'Could not create assignment', 'error');
    }
  };

  const exportRequestsCsv = async () => {
    try {
      const res = await api.get('/metrics/requests.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `requests-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify('Unable to export CSV', 'error');
    }
  };

  const saveVolunteerWhatsApp = async (volunteerId, number) => {
    try {
      await api.put(`/volunteers/${volunteerId}/whatsapp`, { whatsapp: number || null });
      await fetchData();
      notify(number ? 'WhatsApp number saved' : 'WhatsApp number removed');
      return null;
    } catch (error) {
      const detail = error?.response?.data?.detail;
      if (Array.isArray(detail)) return detail[0]?.msg?.replace(/^Value error, /, '') || 'Invalid number';
      return typeof detail === 'string' ? detail : 'Unable to save number';
    }
  };

  const openProofDialog = (taskId) => {
    if (!canOperate) {
      notify('Only coordinators and admins can submit proof.', 'error');
      return;
    }
    setProofTaskId(taskId);
  };

  const submitTaskProof = async ({ file, notes }) => {
    try {
      const form = new FormData();
      form.append('file', file);
      const uploaded = await api.post('/uploads', form);
      await api.post(`/tasks/${proofTaskId}/proof`, {
        photo_url: uploaded.data.url,
        completion_notes: notes,
        ...(await getBrowserLocation()),
      });
      setProofTaskId(null);
      await fetchData();
      notify('Task proof submitted and community need closed.');
      return null;
    } catch (error) {
      const detail = error?.response?.data?.detail;
      return typeof detail === 'string' ? detail : 'Unable to submit task proof';
    }
  };

  const updateIncidentStatus = async (incidentId, status) => {
    try {
      if (!canOperate) {
        notify('Only coordinators and admins can update request status.', 'error');
        return;
      }
      await api.patch(`/incidents/${incidentId}/status`, { status });
      await fetchData();
      notify(`Request #${incidentId} updated to ${status.replace('_', ' ')}`);
    } catch {
      notify('Status update failed', 'error');
    }
  };

  if (showLanding) {
    return (
      <Suspense fallback={<PageLoader />}>
        <IntroVideoSplash visible={!introDone} onComplete={() => setIntroDone(true)} />
        <ImpactFlowLanding
          onEnter={() => {
            setIntroDone(true);
            setShowLanding(false);
          }}
        />
      </Suspense>
    );
  }

  if (!authToken || !currentUser) {
    return (
      <Suspense fallback={<PageLoader />}>
      <AuthPage
        email={email}
        password={password}
        setEmail={setEmail}
        setPassword={setPassword}
        onLogin={handleLogin}
        onGoogleLogin={isFirebaseReady() ? handleGoogleLogin : null}
        onBackToLanding={() => setShowLanding(true)}
        loading={authLoading}
        error={authError}
      />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#eef1f5] text-[#1b2430] flex font-sans" dir={language === 'AR' ? 'rtl' : 'ltr'}>
      <Sidebar
        activeTab={visibleTab}
        setActiveTab={setActiveTab}
        language={language}
        onLanguageChange={setLanguage}
        t={t}
        currentUserRole={currentRole}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className={`flex-1 min-w-0 ${sidebarCollapsed ? 'md:ml-[72px]' : 'md:ml-60'} min-h-screen relative transition-all duration-150`}>
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-8 py-2 text-xs text-amber-900 font-medium">
            Map &amp; location services paused — Demo API key quota exceeded or restricted. Core dispatch and intake workflows remain available.
          </div>
        )}
        {/* Crisp single-row workspace utility bar */}
        <header className="h-14 bg-white/90 backdrop-blur-md border-b border-zinc-200 flex items-center justify-between gap-3 px-4 lg:px-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-8 w-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 flex items-center justify-center shrink-0"
            >
              <Menu size={16} />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
              <span className="hidden sm:inline">Console</span>
              <span className="hidden sm:inline text-zinc-300">/</span>
              <span className="font-medium text-zinc-900 truncate">{tabLabels[visibleTab] || 'Dashboard'}</span>
            </div>
            {pendingReports.length > 0 && (
              <span className="text-[11px] font-medium text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200 whitespace-nowrap">
                {pendingReports.length} queued offline
              </span>
            )}
            {successMessage && (
              <span role="status" className="hidden sm:inline-block text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200 truncate">
                {successMessage}
              </span>
            )}
            {errorMessage && (
              <span role="alert" className="hidden sm:inline-block text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1 rounded border border-red-200 truncate">
                {errorMessage}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canOperate && (
              <button
                type="button"
                onClick={() => setVoiceOpen(true)}
                className="btn-green h-8 px-3 text-xs"
              >
                <Mic size={13} />
                <span className="hidden sm:inline">Voice Copilot</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await refreshAll();
                await flushOfflineReports();
              }}
              disabled={isRefreshing}
              className="btn-outline h-8 px-3 text-xs"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{t('sync_telemetry')}</span>
            </button>
            <div className="hidden sm:block text-right pl-2 border-l border-zinc-200">
              <p className="text-xs font-medium text-zinc-900 leading-none">{currentUser?.full_name || currentUser?.email}</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">{getRoleLabel(currentRole)}</p>
            </div>
            <button type="button" onClick={handleLogout} className="btn-outline h-8 px-3 text-xs">
              Sign out
            </button>
          </div>
        </header>

        <Motion.div
          key={visibleTab}
          initial={{ opacity: 0.01, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pb-20"
        >
          <Suspense fallback={<PageLoader />}>
          {visibleTab === 'dashboard' && (
            <DashboardPage
              incidents={incidents}
              volunteers={volunteers}
              stats={stats}
              t={t}
              impactMetrics={impactMetrics}
              onNavigateTab={setActiveTab}
            />
          )}
          {visibleTab === 'predictive' && <PredictiveIntelligencePage incidents={incidents} riskZones={riskZones} />}
          {visibleTab === 'incidents' && (
            <IncidentsPage
              incidents={filteredIncidents}
              incidentSearch={incidentSearch}
              incidentStatusFilter={incidentStatusFilter}
              incidentSeverityFilter={incidentSeverityFilter}
              setIncidentSearch={setIncidentSearch}
              setIncidentStatusFilter={setIncidentStatusFilter}
              setIncidentSeverityFilter={setIncidentSeverityFilter}
              onStatusChange={updateIncidentStatus}
              onCreateNew={() => setActiveTab('report')}
              canOperate={canOperate}
            />
          )}
          {visibleTab === 'map' && (
            <div className="p-6 lg:p-8 max-w-[1320px] space-y-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{t('map_view')}</h1>
                <p className="text-sm text-zinc-600 mt-1 tabular-nums">
                  {incidents.length} active community need markers · {volunteers.length} field volunteers
                </p>
              </div>
              <div className="h-[580px]">
                <MapView
                  incidents={incidents}
                  riskZones={riskZones}
                  volunteers={volunteers}
                  mapsApiKey={mapsApiKey}
                  mapsQuotaExceeded={mapsQuotaExceeded}
                  onInspectFacilities={(inc) => {
                    setIntelIncident(inc);
                    setActiveTab('intelligence');
                  }}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="saas-card">
                  <p className="text-xs font-medium text-zinc-500">Community need markers</p>
                  <p className="text-2xl font-bold font-display text-zinc-900 mt-1.5 tabular-nums">{incidents.length}</p>
                </div>
                <div className="saas-card">
                  <p className="text-xs font-medium text-zinc-500">Predicted risk zones</p>
                  <p className="text-2xl font-bold font-display text-[#ea4e35] mt-1.5 tabular-nums">{riskZones.length}</p>
                </div>
                <div className="saas-card">
                  <p className="text-xs font-medium text-zinc-500">Urgent requests (8–10)</p>
                  <p className="text-2xl font-bold font-display text-red-700 mt-1.5 tabular-nums">
                    {incidents.filter((inc) => Number(inc.severity || 0) >= 8).length}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="saas-panel p-5">
                  <h2 className="text-sm font-semibold text-zinc-900 mb-3">Top risk zones</h2>
                  <div className="divide-y divide-zinc-100">
                    {riskZones.length === 0 && (
                      <p className="text-xs text-zinc-500 py-2">No risk hotspots computed yet.</p>
                    )}
                    {riskZones.slice(0, 4).map((zone, idx) => (
                      <div key={`map-zone-${idx}`} className="py-2.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-800">
                          Zone {idx + 1} · <span className="font-mono text-zinc-500">{zone.latitude}, {zone.longitude}</span>
                        </span>
                        <span className="font-mono font-semibold text-[#ea4e35] tabular-nums">Risk {zone.risk_score}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="saas-panel p-5">
                  <h2 className="text-sm font-semibold text-zinc-900 mb-3">Latest community need updates</h2>
                  <div className="divide-y divide-zinc-100">
                    {incidents.length === 0 && (
                      <p className="text-xs text-zinc-500 py-2">No recent incident updates.</p>
                    )}
                    {[...incidents]
                      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
                      .slice(0, 4)
                      .map((incident) => (
                        <div key={`map-feed-${incident.id}`} className="py-2.5 flex items-center justify-between text-xs">
                          <span className="text-zinc-800 capitalize">
                            <span className="font-mono font-semibold text-zinc-900">#{incident.id}</span> · {incident.type}
                          </span>
                          <span className="text-zinc-500 capitalize tabular-nums">
                            Urgency {incident.severity} · {String(incident.status || '').replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          {visibleTab === 'volunteers' && (
            <div className="p-6 lg:p-8 max-w-[1320px]">
              <div className="mb-7">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">{t('volunteers')}</h1>
                <p className="text-sm text-zinc-600 mt-1 tabular-nums">{volunteers.length} registered volunteers on the network</p>
              </div>
              <VolunteerList volunteers={volunteers} tasks={tasks} dispatchStats={dispatchStats} onSaveWhatsApp={saveVolunteerWhatsApp} />
            </div>
          )}
          {visibleTab === 'assignments' && canOperate && (
            <AssignmentsPage
              incidents={incidents}
              volunteers={volunteers}
              tasks={tasks}
              assignIncidentId={assignIncidentId}
              setAssignIncidentId={setAssignIncidentId}
              assignVolunteerId={assignVolunteerId}
              setAssignVolunteerId={setAssignVolunteerId}
              onCreateAssignment={createAssignment}
              onStatusChange={updateIncidentStatus}
              onSubmitProof={openProofDialog}
            />
          )}
          {visibleTab === 'report' && canOperate && (
            <ReportPage
              reportTitle={reportTitle}
              reportDescription={reportDescription}
              reportCategory={reportCategory}
              reportSeverity={reportSeverity}
              selectedPlace={selectedReportPlace}
              setSelectedPlace={setSelectedReportPlace}
              mapsApiKey={mapsApiKey}
              mapsQuotaExceeded={mapsQuotaExceeded}
              isSubmitting={isSubmitting}
              setReportTitle={setReportTitle}
              setReportDescription={setReportDescription}
              setReportCategory={setReportCategory}
              setReportSeverity={setReportSeverity}
              onSubmit={handleReportSubmit}
              onOpenAgent={() => setActiveTab('agent')}
            />
          )}
          {visibleTab === 'agent' && canOperate && (
            <AIAgentPage
              fieldReport={fieldReport}
              setFieldReport={setFieldReport}
              isAgentRunning={isAgentRunning}
              onRunAgent={runFieldAgent}
              agentResult={agentResult}
              onOpenVoice={() => setVoiceOpen(true)}
            />
          )}
          {visibleTab === 'intelligence' && (
            <FieldIntelligencePage
              key={intelIncident?.id || 'default'}
              api={api}
              incidents={incidents}
              initialIncident={intelIncident}
              firebaseUser={firebaseUser}
            />
          )}
          {visibleTab === 'analytics' && (
            <AnalyticsPage impactMetrics={impactMetrics} pilotMetrics={pilotMetrics} onExportCsv={canOperate ? exportRequestsCsv : null} />
          )}
          {visibleTab === 'manual' && <UserManualPage />}
          </Suspense>
        </Motion.div>
      </main>

      <Suspense fallback={null}>
      {canOperate && (
        <ChatbotPopup open={chatbotOpen} onToggle={() => setChatbotOpen((v) => !v)} onIncidentLogged={fetchData} />
      )}

      {canOperate && (
        <LiveVoiceCopilot
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          authToken={authToken}
          onSendTranscriptToIntake={(text) => {
            setFieldReport(text);
            setVoiceOpen(false);
            setActiveTab('agent');
          }}
        />
      )}

      </Suspense>

      {proofTaskId !== null && (
        <ProofDialog taskId={proofTaskId} onCancel={() => setProofTaskId(null)} onSubmit={submitTaskProof} />
      )}
    </div>
  );
}

export default App;
