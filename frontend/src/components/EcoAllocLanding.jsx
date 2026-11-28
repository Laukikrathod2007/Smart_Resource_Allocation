import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChartNoAxesCombined,
  FileWarning,
  Globe,
  ShieldCheck,
  Users,
} from 'lucide-react';

const powerCards = [
  {
    eyebrow: 'Intake',
    title: 'Messages in any of four languages',
    description:
      'WhatsApp messages in English, Hindi, Hinglish or Marathi become a category, an urgency and a people count. Gemini runs first, with an offline fallback if it is down.',
    bullets: ['Missing counts stay "not stated" instead of being guessed', 'Asks the reporter for a location when it is missing', 'Signed Twilio webhooks only'],
    icon: <FileWarning size={18} />,
  },
  {
    eyebrow: 'Coordination',
    title: 'Offers go to volunteers on WhatsApp',
    description:
      'The best free volunteer is chosen by skill, distance and reliability and gets the request on WhatsApp. They reply YES, NO, or DONE with a photo.',
    bullets: ['No reply in 15 min: the next volunteer is asked', 'Nobody is asked twice for one request', 'One open task per volunteer, enforced by the database'],
    icon: <Users size={18} />,
  },
  {
    eyebrow: 'Visibility',
    title: 'Shared map and queue',
    description:
      'Coordinators see every open need, who it was offered to and where it stands, with hotspots of past requests on the map.',
    bullets: ['Volunteer locations visible to coordinators only', 'Hotspots describe past reports, not forecasts', 'Refreshes every 10 seconds'],
    icon: <Globe size={18} />,
  },
  {
    eyebrow: 'Evidence',
    title: 'Response times you can check',
    description:
      'Every step is timestamped: request, offer, acceptance, resolution. Medians and a CSV with no personal data let a group compare against how they worked before.',
    bullets: ['Median minutes to accept and to resolve', 'Volunteer acceptance rate', 'CSV export for a pilot report'],
    icon: <ChartNoAxesCombined size={18} />,
  },
];

const flowSteps = [
  { title: 'Request arrives', subtitle: 'Someone messages the WhatsApp number, or a coordinator logs it on the web.' },
  { title: 'Understood and ranked', subtitle: 'Category, urgency and people count are extracted, and a priority score is set.' },
  { title: 'Offered to a volunteer', subtitle: 'The best free match gets it on WhatsApp. A NO or no reply moves it to the next person.' },
  { title: 'Closed with proof', subtitle: 'The volunteer replies DONE with a photo, and the coordinator sees the timings.' },
];

function ImpactFlowLanding({ onEnter }) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 30);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#060b26] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(37,99,235,0.35),transparent_40%),radial-gradient(circle_at_80%_0%,rgba(14,165,233,0.18),transparent_35%)]" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20">
        {/* Top nav (Credentia-like with shrink effect) */}
        <nav
          className={`sticky top-4 z-40 transition-all duration-300 ${
            isScrolled
              ? 'mx-auto max-w-5xl rounded-2xl border border-white/20 bg-white/10 backdrop-blur-xl px-5 h-14 shadow-2xl'
              : 'h-16 px-1'
          } flex items-center justify-between`}
        >
          <div className="flex items-center gap-3">
            <img src="/smartresource-logo.svg" alt="Smart Resource logo" className="h-9 w-9 rounded-xl" />
            <div className="leading-tight">
              <div className="font-bold tracking-tight text-white">SMART RESOURCE</div>
              <div className="text-xs text-slate-300 font-semibold">Social Impact Platform</div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-300">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#orgs" className="hover:text-white">For NGOs</a>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onEnter} className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 text-white text-sm font-semibold hover:brightness-110 transition inline-flex items-center gap-2">
              Open Dashboard <ArrowRight size={16} />
            </button>
          </div>
        </nav>

        {/* Hero */}
        <section className="pt-20 sm:pt-28 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-cyan-200 text-xs font-semibold border border-white/20">
            <ShieldCheck size={14} />
            AI-enabled NGO resource allocation platform
          </div>
          <h1 className="mt-5 text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] max-w-5xl mx-auto text-white">
            Turn community requests into <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">coordinated action.</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed mx-auto">
            People message one WhatsApp number. The best-matched volunteer gets the request on WhatsApp and replies YES, NO, or DONE with a photo. Coordinators watch it all on one screen.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onEnter} className="h-12 px-7 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 text-white font-semibold hover:brightness-110 transition inline-flex items-center justify-center gap-2">
              Get Started <ArrowRight size={18} />
            </button>
            <a href="#how" className="h-12 px-7 rounded-xl bg-white/5 border border-white/20 text-slate-100 font-semibold hover:bg-white/10 transition inline-flex items-center justify-center gap-2">
              See how it works
            </a>
          </div>

          <div className="mt-10 flex flex-wrap gap-3 text-sm font-semibold text-slate-200 justify-center">
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15">English · Hindi · Hinglish · Marathi</span>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15">Role-based access</span>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15">Live map view</span>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15">WhatsApp intake</span>
          </div>
        </section>

        {/* What powers (Credentia-like) */}
        <section id="features" className="mt-20">
          <div className="max-w-3xl">
            <div className="text-xs font-bold tracking-widest text-cyan-300 uppercase">What powers Smart Resource</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              From a WhatsApp message to a volunteer at the door
            </h2>
            <p className="mt-4 text-slate-300 leading-relaxed">
              Built for NGOs, college service units and community groups that coordinate volunteers by phone today.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {powerCards.map((c) => (
              <article key={c.title} className="bg-white/5 border border-white/15 rounded-xl p-6 backdrop-blur-sm">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-500/20 text-cyan-300 flex items-center justify-center border border-blue-300/30">
                    {c.icon}
                  </div>
                  <div className="text-xs font-bold tracking-widest text-slate-300 uppercase">{c.eyebrow}</div>
                </div>
                <h3 className="mt-4 text-xl font-bold tracking-tight text-white">{c.title}</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">{c.description}</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-200">
                  {c.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-cyan-300" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Flow */}
        <section id="how" className="mt-20">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">How it works (4 steps)</h2>
          <p className="mt-3 text-slate-300 max-w-3xl">
            End-to-end workflow from first community request to closure with traceable actions and measurable impact.
          </p>

          <div className="mt-7 hidden lg:flex items-center justify-between rounded-2xl border border-white/15 bg-white/5 px-8 py-5">
            {flowSteps.map((s, idx) => (
              <React.Fragment key={`${s.title}-line`}>
                <div className="text-left max-w-[220px]">
                  <p className="text-xs uppercase tracking-widest text-cyan-300 font-semibold">Step {idx + 1}</p>
                  <p className="text-sm font-semibold text-white mt-1">{s.title}</p>
                </div>
                {idx < flowSteps.length - 1 && <ArrowRight size={18} className="text-slate-500" />}
              </React.Fragment>
            ))}
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {flowSteps.map((s, idx) => (
              <div key={s.title} className="bg-white/5 border border-white/15 rounded-xl p-6 min-h-[170px]">
                <div className="text-xs font-bold text-cyan-200 bg-cyan-500/10 border border-cyan-300/30 inline-flex px-2 py-1 rounded-full">
                  Step {idx + 1}
                </div>
                <div className="mt-3 font-bold text-white">{s.title}</div>
                <div className="mt-1 text-sm text-slate-300 leading-relaxed">{s.subtitle}</div>
              </div>
            ))}
          </div>
        </section>

        {/* For orgs */}
        <section id="orgs" className="mt-16 bg-[#03071d] text-white rounded-2xl p-8 sm:p-10 border border-blue-900/50">
          <div className="max-w-3xl">
          <div className="text-xs font-bold tracking-widest text-white/60 uppercase">For NGOs</div>
          <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight">Coordinate faster. Serve better.</h2>
            <p className="mt-4 text-white/70 leading-relaxed">
              Role-based access, a timestamped record of every offer and reply, and a 2-week pilot plan with a baseline week, so you can see whether it helps your group before relying on it.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <div className="font-bold">Scattered inputs unified</div>
              <div className="text-sm text-white/70 mt-2">Bring WhatsApp, surveys, field teams, and manual entries into one pipeline.</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <div className="font-bold">Smart volunteer allocation</div>
              <div className="text-sm text-white/70 mt-2">Assign the right volunteer using skill match, location proximity, and reliability.</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <div className="font-bold">Impact reporting</div>
              <div className="text-sm text-white/70 mt-2">Track resolution rate, median time to resolve, people reached and request sources, all counted from real records.</div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mt-16 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Try it with your group</h2>
          <p className="mt-4 text-slate-300">Run it for two weeks next to how you work today, and compare the response times. This is not an emergency service. For life-threatening cases, call 112.</p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onEnter} className="h-12 px-7 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 text-white font-semibold hover:brightness-110 transition">
              Enter Dashboard
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default ImpactFlowLanding;
