import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FilePlus,
  LayoutDashboard,
  Map as MapIcon,
  PieChart,
  Radar,
  Users,
  X,
} from 'lucide-react';

const Sidebar = ({
  activeTab,
  setActiveTab,
  language,
  onLanguageChange,
  t,
  currentUserRole = 'viewer',
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const canOperate = currentUserRole === 'admin' || currentUserRole === 'operator';
  const canAccess = (tabId) => canOperate || !['assignments', 'report', 'agent', 'volunteers'].includes(tabId);

  const sections = [
    {
      title: 'Operations',
      items: [
        { id: 'dashboard', label: t('dashboard'), icon: <LayoutDashboard size={16} /> },
        { id: 'incidents', label: t('incidents'), icon: <AlertCircle size={16} /> },
        { id: 'map', label: t('map_view'), icon: <MapIcon size={16} /> },
        { id: 'volunteers', label: t('volunteers'), icon: <Users size={16} /> },
        { id: 'assignments', label: t('assignments'), icon: <ClipboardList size={16} /> },
        { id: 'predictive', label: t('predictive_intelligence'), icon: <Radar size={16} /> },
      ],
    },
    {
      title: 'Intake & AI',
      items: [
        { id: 'report', label: t('report_incident'), icon: <FilePlus size={16} /> },
        { id: 'agent', label: t('ai_field_agent'), icon: <Bot size={16} /> },
        { id: 'intelligence', label: 'Field Intelligence', icon: <Compass size={16} /> },
      ],
    },
    {
      title: 'Insights',
      items: [
        { id: 'analytics', label: t('analytics'), icon: <PieChart size={16} /> },
        { id: 'manual', label: t('user_manual'), icon: <BookOpen size={16} /> },
      ],
    },
  ];

  const languages = ['EN', 'HI', 'MR', 'TE', 'AR'];

  const handleSelect = (id) => {
    setActiveTab(id);
    onCloseMobile?.();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Workspace navigation"
        className={`${collapsed ? 'md:w-[72px]' : 'md:w-60'} w-64 h-screen bg-white text-[#1b2430] border-r border-[#d6dde7] flex flex-col fixed left-0 top-0 z-40 transition-transform md:transition-all duration-150 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className={`h-14 px-4 flex items-center ${collapsed ? 'md:justify-center justify-between' : 'justify-between'} border-b border-[#d6dde7] shrink-0`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Minimalist_Network_Hub_Logo_83395cd6.png"
              alt="Smart Resource"
              className="w-6 h-6 object-contain mix-blend-multiply shrink-0"
            />
            {(!collapsed || mobileOpen) && (
              <span className="font-display text-sm font-bold tracking-tight text-[#14171a] whitespace-nowrap truncate">
                Smart Resource
              </span>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="hidden md:flex w-7 h-7 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 items-center justify-center transition-colors"
            >
              <ChevronLeft size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="md:hidden w-7 h-7 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {sections.map((section, idx) => {
            const visibleItems = section.items.filter((item) => canAccess(item.id));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title} className={idx === 0 ? '' : 'mt-5'}>
                {(!collapsed || mobileOpen) && (
                  <p className="px-3 mb-1.5 text-[11px] font-medium text-zinc-400">{section.title}</p>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`sidebar-item w-full ${collapsed && !mobileOpen ? 'md:justify-center md:px-0' : ''} ${
                        activeTab === item.id ? 'active' : ''
                      }`}
                      title={collapsed ? item.label : undefined}
                      aria-label={item.label}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      {(!collapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-200 shrink-0">
          {!collapsed || mobileOpen ? (
            <div className="flex items-center justify-between gap-1 bg-zinc-100 p-1 rounded-lg" role="group" aria-label="Language selector">
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onLanguageChange(lang)}
                  className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    lang === language
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="w-full h-9 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
