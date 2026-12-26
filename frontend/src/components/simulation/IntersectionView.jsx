const PHASE_SIGNAL_MAP = {
  ns: { north: 'green', south: 'green', east: 'red', west: 'red' },
  ns_yellow: { north: 'yellow', south: 'yellow', east: 'red', west: 'red' },
  ew: { north: 'red', south: 'red', east: 'green', west: 'green' },
  ew_yellow: { north: 'red', south: 'red', east: 'yellow', west: 'yellow' },
};

const SIGNAL_HEX = {
  green: '#34D399',
  yellow: '#FBBF24',
  red: '#F87171',
};

function signalText(state) {
  if (state === 'green') return 'Green';
  if (state === 'yellow') return 'Yellow';
  return 'Red';
}

function SimulationViewportSvg({ resolvedSignals, queues, tickCount = 0, isRunning = false, ariaLabel }) {
  const fillFor = (dir) => SIGNAL_HEX[resolvedSignals[dir]] || SIGNAL_HEX.red;
  const shift = isRunning ? (tickCount % 3) * 8 : 0;

  const nsMoving = resolvedSignals.north === 'green';
  const ewMoving = resolvedSignals.east === 'green';

  const qNorth = queues?.north ?? (nsMoving ? 0 : 4);
  const qSouth = queues?.south ?? (nsMoving ? 0 : 3);
  const qWest = queues?.west ?? (ewMoving ? 0 : 5);
  const qEast = queues?.east ?? (ewMoving ? 0 : 4);

  return (
    <div className="bg-surface-container-lowest p-4 sm:p-6 flex items-center justify-center relative">
      <svg
        viewBox="0 0 640 420"
        className="w-full max-w-2xl h-80 sm:h-96"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <pattern id="sumo-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#131B2E" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="640" height="420" fill="url(#sumo-grid)" />

        {/* Four-way Road Surfaces (2 inbound + 2 outbound lanes each) */}
        <rect x="256" y="0" width="128" height="420" fill="#171F33" stroke="#333C52" strokeWidth="1.5" />
        <rect x="0" y="146" width="640" height="128" fill="#171F33" stroke="#333C52" strokeWidth="1.5" />
        <rect x="256" y="146" width="128" height="128" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />

        {/* Median Double Lines */}
        <line x1="320" y1="0" x2="320" y2="146" stroke="#FBBF24" strokeWidth="2" />
        <line x1="320" y1="274" x2="320" y2="420" stroke="#FBBF24" strokeWidth="2" />
        <line x1="0" y1="210" x2="256" y2="210" stroke="#FBBF24" strokeWidth="2" />
        <line x1="384" y1="210" x2="640" y2="210" stroke="#FBBF24" strokeWidth="2" />

        {/* Dashed Lane Dividers */}
        <line x1="288" y1="0" x2="288" y2="146" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="352" y1="0" x2="352" y2="146" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="288" y1="274" x2="288" y2="420" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="352" y1="274" x2="352" y2="420" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="0" y1="178" x2="256" y2="178" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="0" y1="242" x2="256" y2="242" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="384" y1="178" x2="640" y2="178" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />
        <line x1="384" y1="242" x2="640" y2="242" stroke="#64748B" strokeDasharray="8 6" strokeWidth="1" />

        {/* Dynamic Signal Stop Bars */}
        <line data-testid="stopbar-north" x1="258" y1="144" x2="318" y2="144" stroke={fillFor('north')} strokeWidth="4" />
        <line data-testid="stopbar-south" x1="322" y1="276" x2="382" y2="276" stroke={fillFor('south')} strokeWidth="4" />
        <line data-testid="stopbar-west" x1="254" y1="212" x2="254" y2="272" stroke={fillFor('west')} strokeWidth="4" />
        <line data-testid="stopbar-east" x1="386" y1="148" x2="386" y2="208" stroke={fillFor('east')} strokeWidth="4" />

        {/* Vehicles: North Inbound */}
        <rect x="266" y={24 + (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#2563EB' : '#FBBF24'} />
        <rect x="266" y={64 + (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#2563EB' : '#FBBF24'} />
        <rect x="298" y={104 + (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#34D399' : '#F87171'} />
        {nsMoving ? (
          <path d="M 272 132 L 272 158 M 268 152 L 272 158 L 276 152" stroke="#34D399" strokeWidth="1.5" fill="none" />
        ) : null}

        {/* Vehicles: South Inbound */}
        <rect x="330" y={292 - (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#2563EB' : '#FBBF24'} />
        <rect x="330" y={332 - (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#2563EB' : '#FBBF24'} />
        <rect x="362" y={366 - (nsMoving ? shift : 0)} width="12" height="22" rx="2" fill={nsMoving ? '#34D399' : '#F87171'} />
        {nsMoving ? (
          <path d="M 336 286 L 336 260 M 332 266 L 336 260 L 340 266" stroke="#34D399" strokeWidth="1.5" fill="none" />
        ) : null}

        {/* Vehicles: West Inbound */}
        <rect x={220 + (ewMoving ? shift : 0)} y="220" width="22" height="12" rx="2" fill={ewMoving ? '#34D399' : '#FBBF24'} />
        <rect x={190 + (ewMoving ? shift : 0)} y="220" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#FBBF24'} />
        <rect x={160 + (ewMoving ? shift : 0)} y="220" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#F87171'} />
        <rect x={220 + (ewMoving ? shift : 0)} y="252" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#FBBF24'} />
        <rect x={190 + (ewMoving ? shift : 0)} y="252" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#FBBF24'} />
        {ewMoving ? (
          <path d="M 244 226 L 270 226 M 264 222 L 270 226 L 264 230" stroke="#34D399" strokeWidth="1.5" fill="none" />
        ) : null}

        {/* Vehicles: East Inbound */}
        <rect x={396 - (ewMoving ? shift : 0)} y="156" width="22" height="12" rx="2" fill={ewMoving ? '#34D399' : '#FBBF24'} />
        <rect x={426 - (ewMoving ? shift : 0)} y="156" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#FBBF24'} />
        <rect x={456 - (ewMoving ? shift : 0)} y="156" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#F87171'} />
        <rect x={396 - (ewMoving ? shift : 0)} y="188" width="22" height="12" rx="2" fill={ewMoving ? '#2563EB' : '#FBBF24'} />
        {ewMoving ? (
          <path d="M 392 162 L 366 162 M 372 158 L 366 162 L 372 166" stroke="#34D399" strokeWidth="1.5" fill="none" />
        ) : null}

        {/* Approach Labels with Signal & Queue Status */}
        <text x="396" y="24" fill="#A3ABC4" fontSize="11" fontFamily="JetBrains Mono, monospace">
          N_in ({signalText(resolvedSignals.north)}{qNorth > 0 ? ` · Queue: ${qNorth}` : ''})
        </text>
        <text x="112" y="405" fill="#A3ABC4" fontSize="11" fontFamily="JetBrains Mono, monospace">
          S_in ({signalText(resolvedSignals.south)}{qSouth > 0 ? ` · Queue: ${qSouth}` : ''})
        </text>
        <text x="14" y="294" fill="#A3ABC4" fontSize="11" fontFamily="JetBrains Mono, monospace">
          W_in ({signalText(resolvedSignals.west)}{qWest > 0 ? ` · Queue: ${qWest}` : ''})
        </text>
        <text x="458" y="136" fill="#A3ABC4" fontSize="11" fontFamily="JetBrains Mono, monospace">
          E_in ({signalText(resolvedSignals.east)}{qEast > 0 ? ` · Queue: ${qEast}` : ''})
        </text>
      </svg>
    </div>
  );
}

export function IntersectionView({
  mode = 'schematic',
  activePhase = 'ns',
  signals,
  queues,
  tickCount = 0,
  isRunning = false,
  approachLabels = {
    north: 'NORTH (N_in)',
    south: 'SOUTH (S_in)',
    east: 'EAST',
    west: 'WEST',
  },
  ariaLabel = 'Four-way intersection schematic showing North, South, East, and West approaches and signal heads',
  className = '',
}) {
  const resolvedSignals = signals || PHASE_SIGNAL_MAP[activePhase] || PHASE_SIGNAL_MAP.ns;

  if (mode === 'viewport') {
    return (
      <SimulationViewportSvg
        resolvedSignals={resolvedSignals}
        queues={queues}
        tickCount={tickCount}
        isRunning={isRunning}
        ariaLabel={ariaLabel}
      />
    );
  }

  const fillFor = (dir) => SIGNAL_HEX[resolvedSignals[dir]] || SIGNAL_HEX.red;

  return (
    <div
      className={`bg-surface-container-low border border-outline-variant rounded p-4 flex items-center justify-center ${className}`}
    >
      <svg viewBox="0 0 420 320" className="w-full max-w-md h-72" role="img" aria-label={ariaLabel}>
        <rect x="165" y="10" width="90" height="300" fill="#171F33" stroke="#333C52" strokeWidth="1.5" />
        <rect x="30" y="115" width="360" height="90" fill="#171F33" stroke="#333C52" strokeWidth="1.5" />
        <rect x="165" y="115" width="90" height="90" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />

        <line x1="210" y1="15" x2="210" y2="110" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="6 4" />
        <line x1="210" y1="210" x2="210" y2="305" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="6 4" />
        <line x1="35" y1="160" x2="160" y2="160" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="6 4" />
        <line x1="260" y1="160" x2="385" y2="160" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="6 4" />

        <text x="210" y="28" textAnchor="middle" fill="#DAE2FD" fontSize="11" fontFamily="Inter, sans-serif" fontWeight="600">
          {approachLabels.north}
        </text>
        <text x="210" y="302" textAnchor="middle" fill="#DAE2FD" fontSize="11" fontFamily="Inter, sans-serif" fontWeight="600">
          {approachLabels.south}
        </text>
        <text x="58" y="155" textAnchor="middle" fill="#DAE2FD" fontSize="11" fontFamily="Inter, sans-serif" fontWeight="600">
          {approachLabels.west}
        </text>
        <text x="362" y="155" textAnchor="middle" fill="#DAE2FD" fontSize="11" fontFamily="Inter, sans-serif" fontWeight="600">
          {approachLabels.east}
        </text>

        <rect x="143" y="88" width="16" height="24" rx="3" fill="#060E20" stroke="#434655" />
        <circle data-testid="signal-head-north" cx="151" cy="100" r="5" fill={fillFor('north')} />

        <rect x="261" y="208" width="16" height="24" rx="3" fill="#060E20" stroke="#434655" />
        <circle data-testid="signal-head-south" cx="269" cy="220" r="5" fill={fillFor('south')} />

        <rect x="135" y="210" width="24" height="16" rx="3" fill="#060E20" stroke="#434655" />
        <circle data-testid="signal-head-west" cx="147" cy="218" r="5" fill={fillFor('west')} />

        <rect x="261" y="94" width="24" height="16" rx="3" fill="#060E20" stroke="#434655" />
        <circle data-testid="signal-head-east" cx="273" cy="102" r="5" fill={fillFor('east')} />
      </svg>
    </div>
  );
}

export default IntersectionView;
