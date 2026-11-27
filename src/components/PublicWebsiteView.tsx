import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Car,
  CheckCircle2,
  ChevronRight,
  Code2,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatShortDateTime } from '../shared/schoolRules';
import type { PublicWebsiteSnapshot, TradeName } from '../shared/types';

interface PublicWebsiteViewProps {
  data: PublicWebsiteSnapshot | null;
  loading: boolean;
  onOpenPortalLogin: () => void;
}

const TRADE_DETAILS: Record<
  TradeName,
  {
    index: string;
    icon: typeof Code2;
    tagline: string;
    workshop: string;
    modules: string[];
    outcomes: string;
  }
> = {
  'Software Development': {
    index: '01',
    icon: Code2,
    tagline:
      'Full-stack web engineering, PostgreSQL database architecture, API systems, and software testing.',
    workshop: 'ICT Innovation Hub & Dual-Boot Lab',
    modules: [
      'TypeScript, React & Frontend Systems',
      'PostgreSQL, REST APIs & Security',
      'Version Control, Testing & Deployment',
    ],
    outcomes: 'Graduates ship live business software and qualify for RTB Level 5 national certification.',
  },
  'Building and Construction': {
    index: '02',
    icon: Building2,
    tagline:
      'Structural masonry, AutoCAD architectural drafting, quantity surveying, and site safety leadership.',
    workshop: 'Masonry Studio & Surveying Yard',
    modules: [
      'Structural Masonry & Reinforced Concrete',
      'AutoCAD Blueprint Drafting & Estimation',
      'Topographical Surveying & Site Safety',
    ],
    outcomes: 'Hands-on site supervision and architectural drafting aligned with Rwanda infrastructure standards.',
  },
  'Automobile Technology': {
    index: '03',
    icon: Car,
    tagline:
      'Modern engine diagnostics, vehicle electronics, powertrain transmission, and workshop mastery.',
    workshop: 'Ngoma Automotive Diagnostic Bay',
    modules: [
      'OBD-II Electronic Fault Diagnostics',
      'Engine Overhaul, Braking & Transmission',
      'Hybrid Systems & Workshop PPE Standards',
    ],
    outcomes: 'Workshop-ready technicians trained on real diagnostic scanners and live powertrain assemblies.',
  },
};

const TRADES_ORDER: TradeName[] = [
  'Software Development',
  'Building and Construction',
  'Automobile Technology',
];

export function PublicWebsiteView({
  data,
  loading,
  onOpenPortalLogin,
}: PublicWebsiteViewProps) {
  const [selectedTrade, setSelectedTrade] = useState<TradeName>('Software Development');
  const [excellenceTab, setExcellenceTab] = useState<'top_10' | 'best_per_trade'>('top_10');

  const top10Pub = data?.excellencePublications.find((p) => p.mode === 'top_10');
  const bestTradePub = data?.excellencePublications.find((p) => p.mode === 'best_per_trade');
  const activePub =
    excellenceTab === 'top_10' ? top10Pub ?? bestTradePub : bestTradePub ?? top10Pub;

  const activeTradeDetail = TRADE_DETAILS[selectedTrade];
  const ActiveTradeIcon = activeTradeDetail.icon;
  const activeTradeStat = data?.tradeStats.find((t) => t.trade === selectedTrade);

  const podiumEntries = activePub?.entries.slice(0, 3) ?? [];
  const restEntries = activePub?.entries.slice(3) ?? [];

  return (
    <div className="min-h-screen bg-[#f7f9f6] text-green-950 flex flex-col">
      {/* Top Bar Contract: 3 clean zones (wordmark, 4-5 single-line nav links, 1 primary CTA) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-green-900/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <a
            href="#top"
            className="flex items-center gap-2 sm:gap-2.5 text-sm sm:text-lg font-extrabold tracking-tight text-green-950 min-w-0"
          >
            <span className="w-8 h-8 rounded-lg bg-green-900 text-yellow-400 flex items-center justify-center text-xs font-extrabold shrink-0">
              GL
            </span>
            <span className="truncate">{data?.website.schoolName ?? 'Garden TVET TSS (Ngoma)'}</span>
          </a>

          <nav
            aria-label="Primary school sections"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600"
          >
            <a
              href="#trades"
              className="hover:text-green-950 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Trades
            </a>
            <a
              href="#excellence"
              className="hover:text-green-950 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Excellence
            </a>
            <a
              href="#about"
              className="hover:text-green-950 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Leadership
            </a>
            <a
              href="#admissions"
              className="hover:text-green-950 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Admissions
            </a>
            <a
              href="#news"
              className="hover:text-green-950 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Announcements
            </a>
          </nav>

          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[40px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Portal Sign In
          </button>
        </div>
      </header>

      {/* Hero Section: Architectural Dark Green + Full-Height Campus Photography */}
      <section id="top" className="bg-[#0a2e1a] bg-architectural-grid text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-center space-y-6"
          >
            <p className="text-xs font-semibold tracking-wide text-yellow-300">
              Garden Link Public Portal · {data?.website.locationLabel ?? 'Kibungo Sector, Ngoma District'}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold tracking-tight leading-[1.1]">
              Practical Technical Excellence in{' '}
              <span className="text-yellow-400">Ngoma District</span>
            </h1>
            <p className="text-sm sm:text-base text-green-100/90 max-w-xl leading-relaxed">
              {data?.website.tagline ??
                'Hands-on RTB technical training in Software Development, Building & Construction, and Automobile Technology, directly linked to families through Garden Link.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onOpenPortalLogin}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-sm font-extrabold cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Sign In to Garden Link Portal
              </button>
              <a
                href="#excellence"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-yellow-200 hover:text-yellow-300 transition-colors"
              >
                Explore Academic Honors
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-yellow-400/35 bg-green-950 min-h-[260px] lg:min-h-[340px]"
          >
            <img
              src="/src/assets/images/campus_hero_banner_1795800062657.jpg"
              alt="Garden TVET TSS Ngoma Campus"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-5">
              <p className="text-xs font-semibold text-yellow-300">
                RTB Accredited Workshops · Levels 3, 4 &amp; 5
              </p>
              <p className="text-sm font-bold text-white mt-0.5">
                Garden TVET Technical Secondary School, Ngoma
              </p>
            </div>
          </motion.div>
        </div>

        {/* Full-width 4-column proof strip directly below hero */}
        <div className="border-t border-green-800/80 bg-[#072213]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-yellow-400 tabular-nums">
                3 Trades
              </p>
              <p className="text-xs text-green-100/80 mt-0.5">
                SOD, BDC &amp; Automobile Technology
              </p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-yellow-400 tabular-nums">
                Levels 3–5
              </p>
              <p className="text-xs text-green-100/80 mt-0.5">
                Competence-based RTB national curriculum
              </p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-yellow-400 tabular-nums">
                100% Linked
              </p>
              <p className="text-xs text-green-100/80 mt-0.5">
                Real-time Africa&apos;s Talking parent SMS alerts
              </p>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono text-yellow-400 tabular-nums">
                11 Portals
              </p>
              <p className="text-xs text-green-100/80 mt-0.5">
                Role-isolated academic, finance &amp; care desks
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3 TVET Trades Explorer (Asymmetric Split instead of 3 cloned cards) */}
      <section id="trades" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-green-800">Technical Programs · RTB Rwanda</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-green-950 mt-1">
              Three Accredited TVET Trades
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-stone-600 max-w-md">
            Select a trade below to inspect core workshop modules, lab facilities, and active cohort enrollment.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left selector list */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {TRADES_ORDER.map((trade) => {
              const info = TRADE_DETAILS[trade];
              const Icon = info.icon;
              const stat = data?.tradeStats.find((t) => t.trade === trade);
              const active = selectedTrade === trade;
              return (
                <button
                  key={trade}
                  type="button"
                  onClick={() => setSelectedTrade(trade)}
                  className={`text-left rounded-2xl p-4 sm:p-5 border transition-colors cursor-pointer flex items-center justify-between gap-4 ${
                    active
                      ? 'bg-green-900 text-white border-green-900'
                      : 'bg-white text-green-950 border-green-900/12 hover:border-green-800/35'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-yellow-400 text-green-950'
                          : 'bg-green-50 text-green-900'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-mono ${
                          active ? 'text-yellow-300' : 'text-stone-500'
                        }`}
                      >
                        {info.index} · {stat ? `${stat.activeStudents} Active Students` : 'Levels 3–5'}
                      </p>
                      <h3 className="text-base font-extrabold truncate">{trade}</h3>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-yellow-300' : 'text-stone-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right detail panel */}
          <div className="lg:col-span-7 rounded-2xl border border-green-900/12 bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-green-900 text-yellow-400 flex items-center justify-center">
                    <ActiveTradeIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-stone-500">
                      {activeTradeDetail.workshop} · Levels 3, 4 &amp; 5
                    </p>
                    <h3 className="text-xl font-extrabold text-green-950">{selectedTrade}</h3>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold font-mono text-green-900 tabular-nums">
                    {activeTradeStat?.activeStudents ?? 3} Enrolled
                  </p>
                  <p className="text-xs text-stone-500">Active cohort</p>
                </div>
              </div>

              <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                {activeTradeDetail.tagline}
              </p>

              <div className="space-y-2.5 pt-1">
                <p className="text-xs font-bold text-green-900">Core Competence Modules</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeTradeDetail.modules.map((mod, idx) => (
                    <div
                      key={mod}
                      className="rounded-xl bg-[#f7f9f6] border border-green-900/10 p-3.5 space-y-1.5"
                    >
                      <span className="text-[11px] font-mono font-bold text-green-800">
                        Module 0{idx + 1}
                      </span>
                      <p className="text-xs font-bold text-green-950 leading-snug">{mod}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-stone-600 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
                {activeTradeDetail.outcomes}
              </p>
              <a
                href="#admissions"
                className="text-xs font-extrabold text-green-900 hover:underline whitespace-nowrap shrink-0"
              >
                Admissions Criteria →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Academic Excellence Showcase: Podium + Ranked Table */}
      <section id="excellence" className="bg-white border-y border-green-900/12 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-green-800">DOS Verified Honors</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-green-950 mt-1">
                Academic Excellence Showcase
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                Official school honors approved by the Director of Studies (private registration IDs hidden).
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#f7f9f6] rounded-xl border border-green-900/12 self-start">
              <button
                type="button"
                onClick={() => setExcellenceTab('top_10')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  excellenceTab === 'top_10'
                    ? 'bg-green-900 text-yellow-300'
                    : 'text-stone-700 hover:text-green-950'
                }`}
              >
                Top 10 Students
              </button>
              <button
                type="button"
                onClick={() => setExcellenceTab('best_per_trade')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  excellenceTab === 'best_per_trade'
                    ? 'bg-green-900 text-yellow-300'
                    : 'text-stone-700 hover:text-green-950'
                }`}
              >
                Best Per Trade
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-2xl bg-stone-100 animate-pulse" />
              ))}
            </div>
          ) : !activePub || activePub.entries.length === 0 ? (
            <div className="rounded-2xl bg-[#f7f9f6] border border-green-900/12 p-8 text-center">
              <Trophy className="w-8 h-8 text-yellow-500 mx-auto" />
              <p className="text-sm font-bold text-green-950 mt-2">
                No public excellence list published yet for this term.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top 3 Podium Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {podiumEntries.map((entry) => (
                  <article
                    key={`${activePub.id}-podium-${entry.rank}-${entry.studentName}`}
                    className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 ${
                      entry.rank === 1
                        ? 'bg-green-900 text-white border-green-900'
                        : 'bg-[#f7f9f6] text-green-950 border-green-900/12'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p
                          className={`text-xs font-mono font-bold ${
                            entry.rank === 1 ? 'text-yellow-300' : 'text-green-800'
                          }`}
                        >
                          Rank #{entry.rank} · {entry.levelName}
                        </p>
                        <h3 className="text-lg font-extrabold mt-0.5">{entry.studentName}</h3>
                        <p
                          className={`text-xs mt-0.5 ${
                            entry.rank === 1 ? 'text-green-100' : 'text-stone-600'
                          }`}
                        >
                          {entry.trade}
                        </p>
                      </div>
                      <span
                        className={`text-2xl font-extrabold font-mono tabular-nums ${
                          entry.rank === 1 ? 'text-yellow-400' : 'text-green-900'
                        }`}
                      >
                        {entry.averagePercent}%
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div
                        className={`h-1.5 w-full rounded-full overflow-hidden ${
                          entry.rank === 1 ? 'bg-green-800' : 'bg-stone-200'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${
                            entry.rank === 1 ? 'bg-yellow-400' : 'bg-green-800'
                          }`}
                          style={{ width: `${Math.min(100, entry.averagePercent)}%` }}
                        />
                      </div>
                      <p
                        className={`text-[11px] font-medium ${
                          entry.rank === 1 ? 'text-green-200' : 'text-stone-500'
                        }`}
                      >
                        {entry.achievementLabel}
                      </p>
                    </div>
                  </article>
                ))}
              </div>

              {/* Ranked Honor Roll Table for #4 - #10 */}
              {restEntries.length > 0 && (
                <div className="rounded-2xl border border-green-900/12 bg-white overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#f7f9f6] border-b border-green-900/12 text-xs text-stone-600">
                      <tr>
                        <th className="py-3 px-4 font-bold">Rank</th>
                        <th className="py-3 px-4 font-bold">Student</th>
                        <th className="py-3 px-4 font-bold">Trade &amp; Level</th>
                        <th className="py-3 px-4 font-bold">Distinction</th>
                        <th className="py-3 px-4 font-bold text-right">Term Average</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {restEntries.map((entry) => (
                        <tr
                          key={`${activePub.id}-row-${entry.rank}-${entry.studentName}`}
                          className="hover:bg-yellow-50/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-green-900 tabular-nums">
                            #{entry.rank}
                          </td>
                          <td className="py-3 px-4 font-bold text-green-950">
                            {entry.studentName}
                          </td>
                          <td className="py-3 px-4 text-xs text-stone-600">
                            {entry.trade} · {entry.levelName}
                          </td>
                          <td className="py-3 px-4 text-xs text-stone-600">
                            {entry.achievementLabel}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-extrabold text-green-900 tabular-nums">
                            {entry.averagePercent}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* About, Leadership & Admissions */}
      <section
        id="about"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full grid grid-cols-1 lg:grid-cols-12 gap-8"
      >
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-green-900 font-extrabold text-sm">
              <GraduationCap className="w-5 h-5 text-yellow-500" />
              About Garden TVET TSS &amp; School History
            </div>
            <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
              {data?.website.aboutSummary ??
                'Garden TVET TSS in Ngoma District prepares young Rwandan technicians and developers through competence-based training, workshop discipline, and transparent family engagement.'}
            </p>
            <p className="text-sm text-stone-600 leading-relaxed">
              {data?.website.historySummary ??
                'Established in Ngoma to bridge secondary education and Rwanda industrial growth, Garden TSS integrates digital school operations through Garden Link.'}
            </p>
          </div>

          <div className="pt-5 border-t border-green-900/12 space-y-2">
            <div className="flex items-center gap-2 text-green-950 font-bold text-sm">
              <Users className="w-4 h-4 text-green-800" />
              School Leadership &amp; Governance
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              {data?.website.leadershipNote ??
                'Guided by the School Representer, Adviser, Director of Studies (DOS), Director of Discipline (DOD), Accountant, Patron, Matron, and certified Trade Instructors.'}
            </p>
          </div>
        </div>

        <div id="admissions" className="lg:col-span-5">
          <div className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-6 sm:p-7 space-y-4 h-full flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-green-950 font-extrabold text-base">
                <BookOpen className="w-5 h-5 text-green-800" />
                Admissions &amp; Parent Linking
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {data?.website.admissionsInfo ??
                  'Applications open for Levels 3, 4, and 5 across Software Development, Building & Construction, and Automobile Technology. Bring S3/TVET transcript, birth record, and verified parent/guardian phone & home details.'}
              </p>
            </div>
            <div className="pt-4 border-t border-yellow-200 space-y-2 text-xs text-green-950">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-green-800 shrink-0" />
                {data?.website.locationLabel ?? 'Kibungo Sector, Ngoma District, Eastern Province'}
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-green-800 shrink-0" />
                <span className="font-mono font-semibold">
                  {data?.website.contactPhone ?? '+250 788 310 000'}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-green-800 shrink-0" />
                <span className="font-mono font-semibold">
                  {data?.website.contactEmail ?? 'info@gardentvet.rw'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Public Announcements & Campus Gallery */}
      <section id="news" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 w-full space-y-10">
        <div className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-green-950 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-yellow-500" />
            Official School News &amp; Announcements
          </h2>
          {!data?.announcements || data.announcements.length === 0 ? (
            <p className="text-sm text-stone-500">No public announcements posted yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.announcements.map((ann) => (
                <article
                  key={ann.id}
                  className="rounded-2xl border border-green-900/12 bg-white p-5 space-y-2"
                >
                  <p className="text-xs text-stone-500 font-medium">
                    <span className="font-bold text-green-800">{ann.category}</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-mono">{formatShortDateTime(ann.createdAt)}</span>
                  </p>
                  <h3 className="text-base font-bold text-green-950">{ann.title}</h3>
                  <p className="text-sm text-stone-700 leading-relaxed">{ann.content}</p>
                  <p className="text-xs text-stone-500 pt-1">
                    Published by {ann.approvedByName}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        {data?.website.galleryItems && data.website.galleryItems.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-green-950 flex items-center gap-2">
              <Award className="w-5 h-5 text-green-800" />
              Campus &amp; Workshop Life
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {data.website.galleryItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-green-900/12 overflow-hidden bg-white"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4 space-y-1">
                    <p className="text-xs font-bold text-green-800">{item.trade}</p>
                    <h3 className="text-sm font-extrabold text-green-950">{item.title}</h3>
                    <p className="text-xs text-stone-600">{item.caption}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <footer className="mt-auto bg-[#072213] text-green-100 border-t border-green-900 py-7">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span>
            Garden TVET TSS — Kibungo Sector, Ngoma District · Garden Link School Management System
          </span>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="text-yellow-300 font-bold hover:underline cursor-pointer"
          >
            Staff, Parent &amp; Student Portal Login →
          </button>
        </div>
      </footer>
    </div>
  );
}
