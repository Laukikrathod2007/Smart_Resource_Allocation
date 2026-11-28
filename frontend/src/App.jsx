import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { 
  RefreshCw, 
  ShieldCheck
} from 'lucide-react';

// Components
import Sidebar from './components/Sidebar';
import ImpactFlowLanding from './components/EcoAllocLanding';
import DashboardPage from './components/DashboardPage';
import IncidentsPage from './components/IncidentsPage';
import MapView from './components/MapView';
import VolunteerList from './components/VolunteerList';
import AssignmentsPage from './components/AssignmentsPage';
import ReportPage from './components/ReportPage';
import AIAgentPage from './components/AIAgentPage';
import AnalyticsPage from './components/AnalyticsPage';
import UserManualPage from './components/UserManualPage';
import PredictiveIntelligencePage from './components/PredictiveIntelligencePage';
import { createTranslator, DEFAULT_LANG } from './i18n';
import AuthPage from './components/AuthPage';
import ChatbotPopup from './components/ChatbotPopup';
import ProofDialog from './components/ProofDialog';

const apiHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `http://${apiHost}:8000`;
const api = axios.create({ baseURL: apiBaseUrl, timeout: 20000 });

// Real device location if the user allows it; otherwise none, and the server marks the report
// as "location approximate" instead of inventing coordinates.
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
};

function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
  const [proofTaskId, setProofTaskId] = useState(null);
  const [agentResult, setAgentResult] = useState(null);

  const normalizeStatus = (status) => String(status || '').toLowerCase().replace('_', '-');
  const t = useMemo(() => createTranslator(language), [language]);
  const currentRole = currentUser?.role || authRole || 'viewer';
  const canOperate = currentRole === 'admin' || currentRole === 'operator';
  const canAccessTab = (tab) => (TAB_ACCESS[tab] || []).includes(currentRole);
  const getRoleLabel = (role) => ROLE_LABELS[role] || role || 'Viewer';
  // Fall back to the dashboard if the current role can't see the selected tab.
  const visibleTab = canAccessTab(activeTab) ? activeTab : 'dashboard';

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
        // Volunteer locations, tasks and dispatch numbers are coordinator-only on the server.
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
      console.error("Fetch Error:", err);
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

  // Effects call the latest versions of these functions through a ref, so the
  // 10 s poll and the "online" listener never run a stale closure.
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

  const handleLogout = () => {
    setAuthToken('');
    setCurrentUser(null);
    setAuthRole('');
    setShowLanding(false);
  };

  const stats = useMemo(() => {
    const totalIncidents = incidents.length;
    const activeVolunteers = volunteers.length;
    const resolved = incidents.filter((item) => normalizeStatus(item.status) === 'resolved').length;
    const inProgress = incidents.filter((item) => normalizeStatus(item.status) === 'in-progress' || normalizeStatus(item.status) === 'assigned').length;
    return { totalIncidents, activeVolunteers, resolved, inProgress };
  }, [incidents, volunteers]);

  // Every number here is counted from stored records. Nothing is estimated or hardcoded.
  const impactMetrics = useMemo(() => {
    const resolvedItems = incidents.filter((item) => normalizeStatus(item.status) === 'resolved');
    const urgentItems = incidents.filter(
      (item) => !['resolved', 'cancelled'].includes(normalizeStatus(item.status)) && Number(item.severity || 0) >= 8
    );
    const areasCovered = new Set(
      incidents
        .filter((item) => !item.location_approx)
        .map((item) => `${Number(item.latitude || 0).toFixed(2)},${Number(item.longitude || 0).toFixed(2)}`)
    ).size;
    const resolutionRate = incidents.length ? Math.round((resolvedItems.length / incidents.length) * 100) : 0;
    return {
      peopleReached: serverStats?.people_reached_reported ?? 0,
      requestsResolved: resolvedItems.length,
      areasCovered,
      pendingUrgentRequests: urgentItems.length,
      resolutionRate,
      medianResolutionHours: serverStats?.median_resolution_hours ?? null,
      completedTasks: serverStats?.completed_tasks ?? 0,
      byChannel: serverStats?.by_channel || {},
    };
  }, [incidents, serverStats]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((item) => {
      const query = incidentSearch.trim().toLowerCase();
      const severity = Number(item.severity || 0);
      const severityLabel = severity >= 8 ? 'critical' : severity >= 5 ? 'high' : severity >= 3 ? 'medium' : 'low';
      const status = normalizeStatus(item.status);
      const matchesSearch = !query || String(item.type || '').toLowerCase().includes(query) || String(item.description || '').toLowerCase().includes(query);
      const matchesStatus = incidentStatusFilter === 'all' || status === incidentStatusFilter.replace('_', '-');
      const matchesSeverity = incidentSeverityFilter === 'all' || severityLabel === incidentSeverityFilter;
      return matchesSearch && matchesStatus && matchesSeverity;
    });
  }, [incidents, incidentSearch, incidentStatusFilter, incidentSeverityFilter]);

  const refreshAll = async () => {
    setIsRefreshing(true);
    try {
      await fetchData();
        notify('Community data sync complete');
    } catch {
      notify('Sync Protocol Fault', 'error');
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
      const payload = {
        text: `${reportTitle}. ${reportDescription}. Category: ${reportCategory}. Severity: ${reportSeverity}`,
        ...(await getBrowserLocation()),
      };
      if (!navigator.onLine) {
        enqueueOfflineReport(payload);
        notify('No internet. Report queued for sync.', 'error');
      } else {
        await api.post('/report', payload);
      }
      setReportTitle('');
      setReportDescription('');
      await fetchData();
      notify('Community need submitted successfully');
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
      const payload = {
        text: fieldReport,
        ...(await getBrowserLocation()),
      };
      if (!navigator.onLine) {
        enqueueOfflineReport(payload);
        notify('No internet. Agent report queued.', 'error');
      } else {
        await api.post('/report', payload);
      }
      setFieldReport('');
      await fetchData();
      setAgentResult({ ok: true, text: 'Community need created and pushed to the volunteer assignment pipeline.' });
      notify('AI intake processed');
    } catch (error) {
      setAgentResult({ ok: false, text: error?.response?.data?.detail || 'Unable to process AI report.' });
      notify('AI Logic Integrity Fault', 'error');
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
      notify(error?.response?.data?.detail || 'Assignment Integrity Fault', 'error');
    }
  };

  // The CSV endpoint needs the bearer token, so fetch it as a blob instead of a plain link.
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

  // Returns an error message for the editor, or null on success.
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

  // Returns an error message for the dialog, or null on success.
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
      notify(`Request status updated: ${status}`);
    } catch {
      notify('Status Update Protocol Fault', 'error');
    }
  };

  if (showLanding) {
    return <ImpactFlowLanding onEnter={() => setShowLanding(false)} />;
  }

  if (!authToken || !currentUser) {
    return (
      <AuthPage
        email={email}
        password={password}
        setEmail={setEmail}
        setPassword={setPassword}
        onLogin={handleLogin}
        loading={authLoading}
        error={authError}
      />
    );
  }

  return (
    <div className="min-h-screen text-slate-100 flex font-sans bg-[#070b1f]" dir={language === 'AR' ? 'rtl' : 'ltr'}>
      <Sidebar
        activeTab={visibleTab}
        setActiveTab={setActiveTab}
        language={language}
        onLanguageChange={setLanguage}
        t={t}
        currentUserRole={currentRole}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />

      <main className={`flex-1 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} min-h-screen relative transition-all duration-200`}>
        {/* Utility row */}
        <div className="h-14 bg-slate-900/75 backdrop-blur-xl border-b border-slate-700 flex items-center justify-between px-6 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-200 bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-600">
              <ShieldCheck size={13} className="text-emerald-600" />
              <span className="font-semibold">Focus: Community support coordination and resource allocation</span>
            </div>
            {pendingReports.length > 0 && (
              <span className="text-[11px] font-semibold text-amber-200 bg-amber-500/20 px-3 py-1 rounded-full border border-amber-400/40">
                {pendingReports.length} queued offline
              </span>
            )}
            {successMessage && <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">{successMessage}</span>}
            {errorMessage && <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-100">{errorMessage}</span>}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={async () => {
                await refreshAll();
                await flushOfflineReports();
              }}
              disabled={isRefreshing}
              className="h-9 px-4 rounded-lg border border-slate-600 bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-2 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              {t('sync_telemetry')}
            </button>
            <div className="text-right">
              <p className="text-[12px] font-semibold text-slate-100 leading-none">{currentUser?.full_name || currentUser?.email}</p>
              <p className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5">{getRoleLabel(currentRole)}</p>
            </div>
            <button onClick={handleLogout} className="h-9 px-3 rounded-lg border border-slate-600 bg-slate-800 text-[11px] font-semibold text-slate-200 hover:bg-slate-700">
              Logout
            </button>
          </div>
        </div>

        <div className="pb-20">
          {visibleTab === 'dashboard' && <DashboardPage incidents={incidents} volunteers={volunteers} stats={stats} t={t} impactMetrics={impactMetrics} />}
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
             <div className="p-8 mt-10 space-y-6">
                <div className="mb-8">
                  <h1 className="text-4xl font-bold text-slate-100 tracking-tight">{t('map_view')}</h1>
                  <p className="text-slate-300 font-medium mt-1">{incidents.length} active community need markers</p>
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-700 shadow-xl h-[580px] bg-slate-900/50 relative">
                   <MapView incidents={incidents} riskZones={riskZones} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Community Need Markers</p>
                    <p className="text-2xl font-semibold text-white mt-2">{incidents.length}</p>
                  </div>
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Predicted Risk Zones</p>
                    <p className="text-2xl font-semibold text-violet-300 mt-2">{riskZones.length}</p>
                  </div>
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Urgent Requests</p>
                    <p className="text-2xl font-semibold text-rose-300 mt-2">{incidents.filter((inc) => Number(inc.severity || 0) >= 8).length}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-slate-100 mb-3">Top Risk Zones</h3>
                    <div className="space-y-2">
                      {riskZones.slice(0, 3).map((zone, idx) => (
                        <div key={`map-zone-${idx}`} className="text-xs text-slate-300 border border-slate-700 rounded-lg p-2 bg-slate-800/50">
                          Zone {idx + 1} • Risk {zone.risk_score} • {zone.latitude}, {zone.longitude}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-slate-100 mb-3">Latest Community Need Updates</h3>
                    <div className="space-y-2">
                      {[...incidents]
                        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
                        .slice(0, 3)
                        .map((incident) => (
                          <div key={`map-feed-${incident.id}`} className="text-xs text-slate-300 border border-slate-700 rounded-lg p-2 bg-slate-800/50">
                            #{incident.id} {incident.type} • urgency {incident.severity} • {String(incident.status || '').replace('_', ' ')}
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
             </div>
          )}
          {visibleTab === 'volunteers' && (
             <div className="p-8 mt-10">
                <div className="mb-8">
                  <h1 className="text-4xl font-bold text-slate-100 tracking-tight">{t('volunteers')}</h1>
                  <p className="text-slate-300 font-medium mt-1">{volunteers.length} active volunteers on the network</p>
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
            />
          )}
          {visibleTab === 'analytics' && (
            <AnalyticsPage impactMetrics={impactMetrics} pilotMetrics={pilotMetrics} onExportCsv={canOperate ? exportRequestsCsv : null} />
          )}
          {visibleTab === 'manual' && <UserManualPage />}
        </div>
      </main>

      {canOperate && (
        <ChatbotPopup open={chatbotOpen} onToggle={() => setChatbotOpen((v) => !v)} onIncidentLogged={fetchData} />
      )}

      {proofTaskId !== null && (
        <ProofDialog taskId={proofTaskId} onCancel={() => setProofTaskId(null)} onSubmit={submitTaskProof} />
      )}
    </div>
  );
}

export default App;
