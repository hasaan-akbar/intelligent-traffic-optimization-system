import { Link, Outlet } from 'react-router-dom';

function IntersectionSchematicIllustration() {
  return (
    <svg
      viewBox="0 0 480 240"
      className="w-full h-52 sm:h-60 rounded-md border border-outline-variant bg-surface"
      role="img"
      aria-label="Schematic four-way urban traffic intersection managed by ITSOS"
    >
      {/* Background subtle grid */}
      <defs>
        <pattern id="itsos-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#171F33" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="480" height="240" fill="url(#itsos-grid)" />

      {/* Four-way road arms */}
      <rect x="200" y="0" width="80" height="240" fill="#131B2E" stroke="#333C52" strokeWidth="1" />
      <rect x="0" y="84" width="480" height="72" fill="#131B2E" stroke="#333C52" strokeWidth="1" />
      <rect x="200" y="84" width="80" height="72" fill="#171F33" />

      {/* Center dashed lane dividers */}
      <line x1="240" y1="0" x2="240" y2="80" stroke="#333C52" strokeWidth="1.5" strokeDasharray="6 5" />
      <line x1="240" y1="160" x2="240" y2="240" stroke="#333C52" strokeWidth="1.5" strokeDasharray="6 5" />
      <line x1="0" y1="120" x2="196" y2="120" stroke="#333C52" strokeWidth="1.5" strokeDasharray="6 5" />
      <line x1="284" y1="120" x2="480" y2="120" stroke="#333C52" strokeWidth="1.5" strokeDasharray="6 5" />

      {/* Active N/S green flow arrows */}
      <path d="M 220 26 L 220 74" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="220,78 215,69 225,69" fill="#34D399" />
      <path d="M 260 214 L 260 166" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="260,162 255,171 265,171" fill="#34D399" />

      {/* Queued E/W vehicles */}
      <rect x="132" y="128" width="22" height="12" rx="2" fill="#2563EB" />
      <rect x="160" y="128" width="22" height="12" rx="2" fill="#2563EB" />
      <rect x="298" y="100" width="22" height="12" rx="2" fill="#B4C5FF" />
      <rect x="326" y="100" width="22" height="12" rx="2" fill="#2563EB" />

      {/* Signal heads at intersection corners */}
      <rect x="184" y="66" width="12" height="12" rx="3" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" />
      <circle cx="190" cy="72" r="3" fill="#34D399" />
      <rect x="284" y="162" width="12" height="12" rx="3" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" />
      <circle cx="290" cy="168" r="3" fill="#34D399" />

      <rect x="284" y="66" width="12" height="12" rx="3" fill="#7F1D1D" stroke="#F87171" strokeWidth="1.5" />
      <circle cx="290" cy="72" r="3" fill="#F87171" />
      <rect x="184" y="162" width="12" height="12" rx="3" fill="#7F1D1D" stroke="#F87171" strokeWidth="1.5" />
      <circle cx="190" cy="168" r="3" fill="#F87171" />

      {/* Approach Labels */}
      <text x="240" y="16" textAnchor="middle" fill="#A3ABC4" fontSize="10" fontFamily="JetBrains Mono, monospace">
        NORTH
      </text>
      <text x="240" y="232" textAnchor="middle" fill="#A3ABC4" fontSize="10" fontFamily="JetBrains Mono, monospace">
        SOUTH
      </text>
      <text x="22" y="114" fill="#A3ABC4" fontSize="10" fontFamily="JetBrains Mono, monospace">
        WEST
      </text>
      <text x="458" y="114" textAnchor="end" fill="#A3ABC4" fontSize="10" fontFamily="JetBrains Mono, monospace">
        EAST
      </text>
    </svg>
  );
}

export function AuthLayout({ children }) {
  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-surface text-on-surface">
      {/* Left Branding & Simulation Overview Column */}
      <section
        aria-label="ITSOS Platform Overview"
        className="bg-surface-container-lowest border-b lg:border-b-0 lg:border-r border-outline-variant p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8"
      >
        <header className="flex items-center gap-3">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                traffic
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-on-surface tracking-tight">
                ITSOS
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">
                Traffic Command &amp; Research Platform
              </span>
            </div>
          </Link>
        </header>

        <div className="flex flex-col gap-6 max-w-xl my-auto">
          <div className="flex flex-col gap-3">
            <h1 className="font-headline text-headline-lg text-on-surface text-balance">
              Intelligent Traffic Signal Optimization System
            </h1>
            <p className="font-title text-title-md text-primary">
              “Smarter Signals. Safer Roads. Better Traffic Flow.”
            </p>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              A web-based simulation and machine learning platform combining traffic video analysis,
              SUMO microsimulation via TraCI, Tabular Q-Learning, and Genetic Algorithms to evaluate
              four-way intersection signal timing strategies.
            </p>
          </div>

          <figure className="flex flex-col gap-2">
            <IntersectionSchematicIllustration />
            <figcaption className="font-mono text-mono-sm text-outline">
              SUMO + TraCI · Computer Vision · Fixed-Time · Tabular Q-Learning · Genetic Algorithm
            </figcaption>
          </figure>
        </div>

        <footer className="flex items-center justify-between gap-4 pt-4 border-t border-outline-variant text-on-surface-variant">
          <span className="font-body text-body-sm">
            Simulation &amp; Research Environment — Non-Public-Road Scope
          </span>
          <span className="font-mono text-mono-sm text-outline">v1.0</span>
        </footer>
      </section>

      {/* Right Authentication Form Panel Column */}
      <section
        aria-label="Authentication Form"
        className="bg-surface flex items-center justify-center p-6 sm:p-10 lg:p-12"
      >
        <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6">
          {children || <Outlet />}
        </div>
      </section>
    </main>
  );
}

export default AuthLayout;
