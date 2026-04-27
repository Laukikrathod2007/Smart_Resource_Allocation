import React, { useEffect, useMemo, useState } from 'react';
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

const apiHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `http://${apiHost}:8000`;
const api = axios.create({ baseURL: apiBaseUrl });

function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [language, setLanguage] = useState(DEFAULT_LANG);
  const [authToken, setAuthToken] = useState(localStorage.getItem('auth_token') || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [email, setEmail] = useState('admin@smartresource.local');
  const [password, setPassword] = useState('Admin@12345');
  const [incidents, setIncidents] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [riskZones, setRiskZones] = useState([]);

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
  const [agentResult, setAgentResult] = useState(null);

  const normalizeStatus = (status) => String(status || '').toLowerCase().replace('_', '-');
  const t = useMemo(() => createTranslator(language), [language]);
  const canOperate = currentUser?.role === 'admin' || currentUser?.role === 'operator';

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
    }
  }, [authToken]);

  const fetchCurrentUser = async () => {
    const res = await api.get('/auth/me');
    setCurrentUser(res.data);
  };

  const fetchData = async () => {
    try {
      const [incRes, volRes, taskRes, riskRes] = await Promise.all([
        api.get('/incidents'), 
        api.get('/volunteers'), 
        api.get('/tasks'),
        api.get('/risk-zones')
      ]);
      setIncidents(incRes.data || []);
      setVolunteers(volRes.data || []);
      setTasks(taskRes.data || []);
      setRiskZones(riskRes.data || []);
    } catch (err) {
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

  useEffect(() => {
    if (!authToken) return;
    const load = async () => {
      try {
        await fetchCurrentUser();
        await fetchData();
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
    const onOnline = () => {
      flushOfflineReports();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [authToken, pendingReports]);

  useEffect(() => {
    if (!canOperate && ['assignments', 'report', 'agent'].includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [canOperate, activeTab]);

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await api.post('/auth/login', { email, password });
      setAuthToken(res.data.access_token);
      setCurrentUser(res.data.user);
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
    setShowLanding(false);
  };

  const stats = useMemo(() => {
    const totalIncidents = incidents.length;
    const activeVolunteers = volunteers.length;
    const resolved = incidents.filter((item) => normalizeStatus(item.status) === 'resolved').length;
    const inProgress = incidents.filter((item) => normalizeStatus(item.status) === 'in-progress' || normalizeStatus(item.status) === 'assigned').length;
    return { totalIncidents, activeVolunteers, resolved, inProgress };
  }, [incidents, volunteers]);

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
      notify('Telemetry Data Sync Complete');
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
      const lat = 19.07 + Math.random() * 0.05;
      const lng = 72.87 + Math.random() * 0.05;
      const payload = {
        text: `${reportTitle}. ${reportDescription}. Category: ${reportCategory}. Severity: ${reportSeverity}`,
        latitude: lat,
        longitude: lng,
        phone_number: '+919876543210',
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
      notify('Incident Signal Transmitted');
    } catch {
      notify('Signal Transmission Fault', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const runFieldAgent = async () => {
    if (!fieldReport.trim()) return;
    setIsAgentRunning(true);
    try {
      const lat = 19.07 + Math.random() * 0.05;
      const lng = 72.87 + Math.random() * 0.05;
      const payload = {
        text: fieldReport,
        latitude: lat,
        longitude: lng,
        phone_number: '+919876543210',
      };
      if (!navigator.onLine) {
        enqueueOfflineReport(payload);
        notify('No internet. Agent report queued.', 'error');
      } else {
        await api.post('/report', payload);
      }
      setFieldReport('');
      await fetchData();
      setAgentResult({ ok: true, text: 'Incident created and pushed to assignment pipeline.' });
      notify('Field Intelligence Processed');
    } catch (error) {
      setAgentResult({ ok: false, text: error?.response?.data?.detail || 'Unable to process AI report.' });
      notify('AI Logic Integrity Fault', 'error');
    } finally {
      setIsAgentRunning(false);
    }
  };

  const createAssignment = async () => {
    if (!assignIncidentId || !assignVolunteerId) {
      notify('Define incident and personnel vectors', 'error');
      return;
    }
    try {
      await api.post('/tasks', {
        incident_id: Number(assignIncidentId),
        volunteer_id: Number(assignVolunteerId),
      });
      setAssignIncidentId('');
      setAssignVolunteerId('');
      await fetchData();
      notify('Resource Lock Sequence Initialized');
    } catch (error) {
      notify(error?.response?.data?.detail || 'Assignment Integrity Fault', 'error');
    }
  };

  const submitTaskProof = async (taskId) => {
    try {
      const photoUrl = window.prompt('Enter completion photo URL');
      if (!photoUrl) return;
      const completionNotes = window.prompt('Enter completion notes');
      if (!completionNotes) return;
      await api.post(`/tasks/${taskId}/proof`, {
        photo_url: photoUrl,
        completion_notes: completionNotes,
        latitude: 19.076,
        longitude: 72.8777,
      });
      await fetchData();
      notify('Task proof submitted and incident closed.');
    } catch (error) {
      notify(error?.response?.data?.detail || 'Unable to submit task proof', 'error');
    }
  };

  const updateIncidentStatus = async (incidentId, status) => {
    try {
      await api.patch(`/incidents/${incidentId}/status`, { status });
      await fetchData();
      notify(`Signal Status: ${status}`);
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
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        language={language}
        onLanguageChange={setLanguage}
        t={t}
        currentUserRole={currentUser?.role}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />

      <main className={`flex-1 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} min-h-screen relative transition-all duration-200`}>
        {/* Contact strip */}
        <div className="h-10 bg-emerald-600/95 text-white flex items-center justify-end px-6 gap-8 text-[11px] font-semibold sticky top-0 z-20 border-b border-emerald-500/40">
          <span>Contact &amp; Report:</span>
          <span>Call Toll-Free: 1800-123-4567</span>
          <span>WhatsApp: +1-555-123-4567</span>
        </div>

        {/* Utility row */}
        <div className="h-14 bg-slate-900/75 backdrop-blur-xl border-b border-slate-700 flex items-center justify-between px-6 sticky top-10 z-10">
          <div className="flex items-center gap-4">
            <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-200 bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-600">
              <ShieldCheck size={13} className="text-emerald-600" />
              <span className="font-semibold">Mission: Rapid Incident Response & Resource Coordination</span>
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
              <p className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5">{currentUser?.role}</p>
            </div>
            <button onClick={handleLogout} className="h-9 px-3 rounded-lg border border-slate-600 bg-slate-800 text-[11px] font-semibold text-slate-200 hover:bg-slate-700">
              Logout
            </button>
          </div>
        </div>

        <div className="pb-20">
          {activeTab === 'dashboard' && <DashboardPage incidents={incidents} volunteers={volunteers} stats={stats} riskZones={riskZones} t={t} />}
          {activeTab === 'predictive' && <PredictiveIntelligencePage incidents={incidents} riskZones={riskZones} />}
          {activeTab === 'incidents' && (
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
          {activeTab === 'map' && (
             <div className="p-8 mt-10 space-y-6">
                <div className="mb-8">
                  <h1 className="text-4xl font-bold text-slate-100 tracking-tight">{t('map_view')}</h1>
                  <p className="text-slate-300 font-medium mt-1">{incidents.length} active signal vectors</p>
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-700 shadow-xl h-[580px] bg-slate-900/50 relative">
                   <MapView incidents={incidents} riskZones={riskZones} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Incident Markers</p>
                    <p className="text-2xl font-semibold text-white mt-2">{incidents.length}</p>
                  </div>
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Predicted Risk Zones</p>
                    <p className="text-2xl font-semibold text-violet-300 mt-2">{riskZones.length}</p>
                  </div>
                  <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Critical Signals</p>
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
                    <h3 className="text-sm font-semibold text-slate-100 mb-3">Latest Incident Feed</h3>
                    <div className="space-y-2">
                      {[...incidents]
                        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
                        .slice(0, 3)
                        .map((incident) => (
                          <div key={`map-feed-${incident.id}`} className="text-xs text-slate-300 border border-slate-700 rounded-lg p-2 bg-slate-800/50">
                            #{incident.id} {incident.type} • severity {incident.severity} • {String(incident.status || '').replace('_', ' ')}
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
             </div>
          )}
          {activeTab === 'volunteers' && (
             <div className="p-8 mt-10">
                <div className="mb-8">
                  <h1 className="text-4xl font-bold text-slate-100 tracking-tight">{t('volunteers')}</h1>
                  <p className="text-slate-300 font-medium mt-1">{volunteers.length} active specialists on grid</p>
                </div>
                <VolunteerList volunteers={volunteers} tasks={tasks} />
             </div>
          )}
          {activeTab === 'assignments' && canOperate && (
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
              onSubmitProof={submitTaskProof}
            />
          )}
          {activeTab === 'report' && canOperate && (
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
          {activeTab === 'agent' && canOperate && (
            <AIAgentPage
              fieldReport={fieldReport}
              setFieldReport={setFieldReport}
              isAgentRunning={isAgentRunning}
              onRunAgent={runFieldAgent}
              agentResult={agentResult}
            />
          )}
          {activeTab === 'analytics' && <AnalyticsPage />}
          {activeTab === 'manual' && <UserManualPage />}
        </div>
      </main>

      <ChatbotPopup open={chatbotOpen} onToggle={() => setChatbotOpen((v) => !v)} onIncidentLogged={fetchData} />
    </div>
  );
}

export default App;
