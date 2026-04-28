import React from 'react';
import { 
  LayoutDashboard, 
  AlertCircle, 
  Map as MapIcon, 
  Users, 
  ClipboardList, 
  FilePlus, 
  Bot, 
  PieChart,
  BookOpen,
  ChevronDown,
  Radar
} from 'lucide-react';

const Sidebar = ({ activeTab, setActiveTab, language, onLanguageChange, t, currentUserRole = 'viewer', collapsed = false, onToggleCollapse }) => {
  const canOperate = currentUserRole === 'admin' || currentUserRole === 'operator';
  const canAccess = (tabId) => canOperate || !['assignments', 'report', 'agent'].includes(tabId);
  const sections = [
    {
      title: t('operations'),
      items: [
        { id: 'dashboard', label: t('dashboard'), icon: <LayoutDashboard size={18} /> },
        { id: 'incidents', label: t('incidents'), icon: <AlertCircle size={18} /> },
        { id: 'map', label: t('map_view'), icon: <MapIcon size={18} /> },
        { id: 'volunteers', label: t('volunteers'), icon: <Users size={18} /> },
        { id: 'assignments', label: t('assignments'), icon: <ClipboardList size={18} /> },
        { id: 'predictive', label: t('predictive_intelligence') || 'Predictive Intelligence', icon: <Radar size={18} /> },
      ]
    },
    {
      title: t('reports_ai'),
      items: [
        { id: 'report', label: t('report_incident'), icon: <FilePlus size={18} /> },
        { id: 'agent', label: t('ai_field_agent'), icon: <Bot size={18} /> },
      ]
    },
    {
      title: t('insights'),
      items: [
        { id: 'analytics', label: t('analytics'), icon: <PieChart size={18} /> },
        { id: 'manual', label: t('user_manual'), icon: <BookOpen size={18} /> },
      ]
    }
  ];

  const languages = ['EN', 'HI', 'MR', 'TE', 'AR'];

  return (
    <div className={`${collapsed ? 'w-20' : 'w-64'} h-screen bg-[#0f172a] text-slate-200 border-r border-slate-800 flex flex-col fixed left-0 top-0 z-30 transition-all duration-200`}>
      {/* Brand */}
      <div className={`p-4 ${collapsed ? 'justify-center' : ''} flex items-center gap-3 border-b border-slate-800`}>
        <img src="/smartresource-logo.svg" alt="Smart Resource logo" className="w-9 h-9 rounded-lg" />
        {!collapsed && <div>
          <h1 className="text-sm font-bold leading-none tracking-tight">Smart Resource</h1>
          <p className="text-[10px] text-slate-400 font-semibold tracking-wide mt-0.5">NGO Coordination Platform</p>
        </div>}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2 py-4">
        {sections.map((section, idx) => (
          <div key={idx} className="mb-6">
            {!collapsed && <h3 className="sidebar-section-title text-slate-400">{section.title}</h3>}
            <div className="space-y-1">
              {section.items
                .filter((item) => canAccess(item.id))
                .map(item => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`sidebar-item w-full ${activeTab === item.id ? 'active' : ''}`}
                  title={collapsed ? item.label : undefined}
                >
                  {item.icon}
                  {!collapsed && <span>{item.label}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / Language Selector */}
      <div className="p-4 border-t border-slate-800">
        {!collapsed && <div className="flex items-center justify-between mb-4 px-2">
              {languages.map(lang => (
            <button 
              key={lang} 
              onClick={() => onLanguageChange(lang)}
              className={`text-[10px] font-bold px-1.5 py-1 rounded transition-colors ${lang === language ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'}`}
            >
              {lang}
            </button>
          ))}
        </div>}
        <button onClick={onToggleCollapse} className="w-full flex items-center justify-center py-2 text-slate-500 hover:text-slate-200">
          <ChevronDown size={16} />
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
