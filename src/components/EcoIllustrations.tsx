export function EcoBinIllustration({ className = 'w-64 h-64' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cleancommons-pour-center" x1="160" y1="6" x2="160" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="45%" stopColor="#EFF7E4" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#DCEEC9" stopOpacity="0.58" />
        </linearGradient>
        <linearGradient id="cleancommons-pour-wing" x1="160" y1="6" x2="160" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#28643E" stopOpacity="0.05" />
          <stop offset="50%" stopColor="#28643E" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1B4D2E" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id="cleancommons-bin-drop-clip">
          <rect x="0" y="0" width="320" height="172" />
        </clipPath>
      </defs>

      {/* Subtle botanical leaf silhouettes */}
      <path
        d="M42 262C24 232 32 196 60 180C62 212 56 240 42 262Z"
        stroke="#E9F2DD"
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />
      <path
        d="M42 262L54 190"
        stroke="#E9F2DD"
        strokeWidth="1.3"
        strokeOpacity="0.65"
      />
      <path
        d="M262 190C288 164 294 128 274 102C250 124 246 158 262 190Z"
        fill="#669A5F"
        fillOpacity="0.45"
      />
      <path
        d="M262 190L272 112"
        stroke="#E9F2DD"
        strokeWidth="1.4"
        strokeOpacity="0.6"
      />

      {/* LAYER 1: Bin Back Rim & Dark Open Interior Cavity */}
      <g transform="translate(64 148)">
        <path
          d="M0 10C0 4.5 4.5 0 10 0H174C179.5 0 184 4.5 184 10V24H0V10Z"
          fill="#81AF70"
          stroke="#18221B"
          strokeWidth="2.2"
        />
        <rect
          x="14"
          y="7"
          width="156"
          height="20"
          rx="6"
          fill="#173A24"
          stroke="#18221B"
          strokeWidth="1.8"
        />
        <rect x="17" y="8" width="150" height="7" rx="3" fill="#0F2617" />
      </g>

      {/* LAYER 2: Curvy Triangular Pour Funnel Shade coming from Left and Right into the Bin */}
      <path
        d="M8 6C58 46 76 106 82 169H232C238 106 260 46 312 6Z"
        fill="url(#cleancommons-pour-center)"
      />
      <path
        d="M8 6C58 46 76 106 82 169H134C108 106 84 48 54 6Z"
        fill="url(#cleancommons-pour-wing)"
      />
      <path
        d="M312 6C260 46 238 106 232 169H180C206 106 232 48 266 6Z"
        fill="url(#cleancommons-pour-wing)"
      />
      {/* Live flowing curved funnel contour lines guiding from left and right into the opening */}
      <g stroke="#FFFFFF" strokeOpacity="0.68" strokeWidth="1.7" strokeLinecap="round" fill="none">
        <path
          d="M12 10C58 48 75 104 82 162"
          strokeDasharray="5 5"
          className="cc-stream-flow"
        />
        <path
          d="M308 10C260 48 239 104 232 162"
          strokeDasharray="5 5"
          className="cc-stream-flow"
        />
        <path d="M76 154L82 163L88 154" />
        <path d="M226 154L232 163L238 154" />
      </g>

      {/* LAYER 3: Endless Live Cascade of Trash Pouring INTO the Bin Opening */}
      <g clipPath="url(#cleancommons-bin-drop-clip)">
        {/* LEFT STREAM (4 staggered items) */}
        <g transform="translate(28 24) rotate(28)" className="cc-pour-item cc-pour-left cc-delay-l1">
          <g transform="translate(-23 -15)">
            <rect x="0" y="0" width="46" height="30" rx="3" fill="#E6B97A" stroke="#18221B" strokeWidth="2" />
            <line x1="23" y1="0" x2="23" y2="30" stroke="#18221B" strokeWidth="1.5" strokeDasharray="3 2" />
            <rect x="0" y="11" width="46" height="7" fill="#C99453" fillOpacity="0.55" />
          </g>
        </g>

        <g transform="translate(46 86) rotate(26)" className="cc-pour-item cc-pour-left cc-delay-l2">
          <g transform="translate(-20 -14)">
            <rect x="0" y="0" width="40" height="28" rx="4" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" />
            <line x1="7" y1="8" x2="32" y2="8" stroke="#5E8F5B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="7" y1="14" x2="27" y2="14" stroke="#18221B" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="7" y1="20" x2="22" y2="20" stroke="#18221B" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>

        <g transform="translate(88 112) rotate(20)" className="cc-pour-item cc-pour-left cc-delay-l3">
          <g transform="translate(-11 -18)">
            <rect x="0" y="3" width="22" height="34" rx="6" fill="#D9E8CB" stroke="#18221B" strokeWidth="2" />
            <ellipse cx="11" cy="5" rx="9" ry="3" fill="#FFFFFF" stroke="#18221B" strokeWidth="1.6" />
            <path d="M4 16L18 19" stroke="#28643E" strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>

        <g transform="translate(76 48) rotate(24)" className="cc-pour-item cc-pour-left cc-delay-l4">
          <g transform="translate(-15 -19)">
            <path d="M3 7H27L23 36H7L3 7Z" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" strokeLinejoin="round" />
            <rect x="1" y="2" width="28" height="6" rx="2" fill="#D96D20" stroke="#18221B" strokeWidth="1.8" />
            <path d="M5 17H25L24 27H6L5 17Z" fill="#28643E" fillOpacity="0.85" />
          </g>
        </g>

        {/* CENTER-LEFT STREAM (3 staggered items) */}
        <g transform="translate(116 14) rotate(12)" className="cc-pour-item cc-pour-center-left cc-delay-cl1">
          <g transform="translate(-17 -13)">
            <path d="M0 4L30 0L34 22L4 26Z" fill="#EAF5DC" stroke="#18221B" strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="7" y1="9" x2="25" y2="7" stroke="#5E8F5B" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="8" y1="15" x2="22" y2="13" stroke="#18221B" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </g>

        <g transform="translate(132 106) rotate(-10)" className="cc-pour-item cc-pour-center-left cc-delay-cl2">
          <g transform="translate(-17 -24)">
            <path d="M5 10L17 0L29 10V48H5V10Z" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" strokeLinejoin="round" />
            <path d="M5 18H29V42H5V18Z" fill="#5E955E" fillOpacity="0.45" />
            <line x1="17" y1="0" x2="17" y2="10" stroke="#18221B" strokeWidth="1.8" />
          </g>
        </g>

        <g transform="translate(102 132) rotate(12)" className="cc-pour-item cc-pour-center-left cc-delay-cl3">
          <g transform="translate(-20 -15)">
            <ellipse cx="20" cy="15" rx="19" ry="12.5" fill="#D9E8CB" stroke="#18221B" strokeWidth="2" />
            <ellipse cx="20" cy="15" rx="11.5" ry="7.5" fill="#9BC184" stroke="#18221B" strokeWidth="1.6" />
            <ellipse cx="20" cy="15" rx="4" ry="2.5" fill="#FFFFFF" />
          </g>
        </g>

        {/* CENTER-RIGHT STREAM (3 staggered items) */}
        <g transform="translate(144 44) rotate(10)" className="cc-pour-item cc-pour-center-right cc-delay-cr1">
          <g transform="translate(-13 -23)">
            <rect x="0" y="4" width="26" height="42" rx="7" fill="#F6D155" stroke="#18221B" strokeWidth="2" />
            <ellipse cx="13" cy="6" rx="11" ry="3.8" fill="#FCE89D" stroke="#18221B" strokeWidth="1.8" />
            <path d="M5 18C11 20 17 16 21 18" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>

        <g transform="translate(174 78) rotate(-14)" className="cc-pour-item cc-pour-center-right cc-delay-cr2">
          <g transform="translate(-16 -20)">
            <rect x="5" y="0" width="22" height="7" rx="2" fill="#28643E" stroke="#18221B" strokeWidth="1.8" />
            <rect x="2" y="7" width="28" height="34" rx="6" fill="#9BC184" stroke="#18221B" strokeWidth="2" />
            <rect x="6" y="15" width="20" height="16" rx="2" fill="#FFFFFF" fillOpacity="0.82" />
          </g>
        </g>

        <g transform="translate(168 134) rotate(-14)" className="cc-pour-item cc-pour-center-right cc-delay-cr3">
          <g transform="translate(-12 -14)">
            <rect x="0" y="0" width="24" height="28" rx="5" fill="#F6D155" stroke="#18221B" strokeWidth="1.8" />
            <line x1="4" y1="10" x2="20" y2="10" stroke="#18221B" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </g>

        {/* RIGHT STREAM (4 staggered items) */}
        <g transform="translate(232 22) rotate(-18)" className="cc-pour-item cc-pour-right cc-delay-r1">
          <g transform="translate(-19 -16)">
            <path
              d="M6 12L16 2L32 7L36 22L22 30L4 24Z"
              fill="#FFFFFF"
              stroke="#18221B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M12 12L21 15L26 24" stroke="#5E8F5B" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </g>

        <g transform="translate(234 58) rotate(-26)" className="cc-pour-item cc-pour-right cc-delay-r2">
          <g transform="translate(-13 -30)">
            <rect x="8" y="0" width="10" height="8" rx="2" fill="#18221B" />
            <path
              d="M7 8C4 13 2 18 2 25V54C2 58 5 61 9 61H17C21 61 24 58 24 54V25C24 18 22 13 19 8H7Z"
              fill="#D96D20"
              stroke="#18221B"
              strokeWidth="2"
            />
            <rect x="5" y="28" width="16" height="16" rx="2" fill="#FFF3E0" fillOpacity="0.8" />
          </g>
        </g>

        <g transform="translate(198 92) rotate(10)" className="cc-pour-item cc-pour-right cc-delay-r3">
          <g transform="translate(-16 -38)">
            <rect x="11" y="0" width="11" height="9" rx="2" fill="#28643E" stroke="#18221B" strokeWidth="1.8" />
            <path
              d="M10 9C6 15 3 22 3 30V70C3 75 7 79 12 79H21C26 79 30 75 30 70V30C30 22 27 15 23 9H10Z"
              fill="#6FA364"
              stroke="#18221B"
              strokeWidth="2"
            />
            <rect x="7" y="32" width="19" height="22" rx="2" fill="#28643E" fillOpacity="0.35" />
          </g>
        </g>

        <g transform="translate(212 128) rotate(-22)" className="cc-pour-item cc-pour-right cc-delay-r4">
          <g transform="translate(-12 -14)">
            <rect x="0" y="2" width="22" height="26" rx="5" fill="#669A5F" stroke="#18221B" strokeWidth="1.8" />
            <ellipse cx="11" cy="4" rx="8" ry="2.8" fill="#D9E8CB" stroke="#18221B" strokeWidth="1.5" />
          </g>
        </g>
      </g>

      {/* LAYER 4: Front Rim Lip & Bin Body (in front of submerged trash bottoms) */}
      <g transform="translate(64 148)">
        <rect
          x="0"
          y="18"
          width="184"
          height="11"
          rx="5"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="2.2"
        />

        {/* Side shadow */}
        <path d="M180 29L204 29L192 55L180 55Z" fill="#111512" />

        {/* Main bin body */}
        <path
          d="M10 29H174L162 154C161 160 156 164 150 164H34C28 164 23 160 22 154L10 29Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="2.2"
        />
        <path d="M10 29H48L56 164H34C28 164 23 160 22 154L10 29Z" fill="#77AA6F" />

        {/* Crisp white recycling arrows */}
        <g transform="translate(60 66)" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" strokeLinejoin="round">
          <path d="M24 6L34 22H26L20 32L10 26L17 14H10L24 6Z" />
          <path d="M52 34L42 50L35 44L25 50L25 36L37 36L31 28L52 34Z" />
          <path d="M6 52L12 36L20 40L26 52H34L22 64L6 52Z" />
        </g>
      </g>

      {/* Foreground leaf accent */}
      <path
        d="M236 306C228 282 238 252 260 238C268 262 258 292 236 306Z"
        stroke="#E9F2DD"
        strokeWidth="1.6"
        strokeOpacity="0.7"
      />
      <path d="M236 306L255 248" stroke="#E9F2DD" strokeWidth="1.3" strokeOpacity="0.7" />
    </svg>
  );
}

export function EcoAvatarIllustration({
  initials,
  className = 'w-14 h-14',
}: {
  initials?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-full bg-[#111512] overflow-hidden flex items-center justify-center shrink-0 ring-2 ring-[#DCE7CE] ${className}`}
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
        <circle cx="32" cy="32" r="32" fill="#111512" />
        {/* Leaf crown / hair silhouette */}
        <path
          d="M14 34C14 20 22 11 33 11C43 11 50 18 50 30C50 39 46 47 38 51H18C15 46 14 40 14 34Z"
          fill="#28643E"
        />
        {/* Face */}
        <circle cx="31" cy="29" r="11" fill="#9BC281" />
        {/* Gentle smile */}
        <path d="M27 33C29 35 33 35 35 33" stroke="#111512" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="27" cy="27" r="1.4" fill="#111512" />
        <circle cx="35" cy="27" r="1.4" fill="#111512" />
        {/* Warm yellow shoulder */}
        <path d="M16 58C18 46 25 42 32 42C39 42 46 46 48 58H16Z" fill="#77AA6F" />
        <circle cx="19" cy="49" r="6" fill="#F6D155" />
      </svg>
      {initials && (
        <span className="sr-only">{initials}</span>
      )}
    </div>
  );
}

export function EcoViewfinderBoxIllustration({ className = 'w-44 h-36' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Viewfinder corners */}
      <path d="M18 40V22C18 17.6 21.6 14 26 14H44" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M202 40V22C202 17.6 198.4 14 194 14H176" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 130V148C18 152.4 21.6 156 26 156H44" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M202 130V148C202 152.4 198.4 156 194 156H176" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

      {/* Ground shadow & stylized cleanup crate */}
      <path d="M28 134H192" stroke="#DCE7CE" strokeWidth="1.6" strokeOpacity="0.7" />
      <path d="M40 96H74V134H40L52 102Z" fill="#111512" />
      <rect x="74" y="64" width="96" height="70" rx="4" fill="#639860" stroke="#18221B" strokeWidth="2" />
      <rect x="74" y="64" width="26" height="70" fill="#28643E" />
      <path d="M74 64L96 46H176L164 64H74Z" fill="#8BB777" stroke="#18221B" strokeWidth="2" />
      {/* Fragile/glass icon mark */}
      <path
        d="M140 94H154V104C154 108 151 111 147 111C143 111 140 108 140 104V94Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeOpacity="0.85"
      />
      <line x1="147" y1="111" x2="147" y2="120" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.85" />
    </svg>
  );
}

export function BotanicalWaveBackdrop({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none select-none overflow-hidden ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        <path
          d="M0,120 C240,35 480,190 780,105 C1060,28 1260,125 1440,85 L1440,420 L0,420 Z"
          fill="#7AA869"
          fillOpacity="0.45"
        />
        <path
          d="M0,250 C340,170 620,310 960,220 C1180,162 1320,230 1440,195 L1440,420 L0,420 Z"
          fill="#699B5A"
          fillOpacity="0.35"
        />
      </svg>
    </div>
  );
}

export function EcoCircularCommunityIllustration({
  mode = 'login',
  className = 'w-64 h-64',
}: {
  mode?: 'login' | 'register';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ecoclean-hub-glow" cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="62%" stopColor="#EFF7E4" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#B5D294" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft ambient radial halo */}
      <circle cx="160" cy="156" r="136" fill="url(#ecoclean-hub-glow)" />

      {/* Subtle botanical silhouettes */}
      <path
        d="M36 276C22 246 30 210 56 196C58 226 52 254 36 276Z"
        stroke="#E9F2DD"
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />
      <path d="M36 276L48 206" stroke="#E9F2DD" strokeWidth="1.3" strokeOpacity="0.65" />
      <path
        d="M276 118C296 96 300 68 284 48C264 66 262 94 276 118Z"
        fill="#669A5F"
        fillOpacity="0.42"
      />
      <path d="M276 118L284 56" stroke="#E9F2DD" strokeWidth="1.3" strokeOpacity="0.6" />

      {/* Inner pulsing radar ring */}
      <circle
        cx="160"
        cy="156"
        r="76"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeOpacity="0.65"
        className="cc-beacon-pulse"
      />

      {/* Circular orbital track */}
      <circle
        cx="160"
        cy="156"
        r="112"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="2"
        strokeDasharray="7 7"
        className="cc-stream-flow"
      />
      <circle
        cx="160"
        cy="156"
        r="92"
        stroke="#28643E"
        strokeOpacity="0.22"
        strokeWidth="1.4"
      />

      {/* Orbiting circular-economy nodes (rotate smoothly around 160, 156 while staying upright) */}
      <g className="cc-spin-slow">
        {/* Node 1 (Top): Sorted Bottle / Plastics */}
        <g transform="translate(160 44)">
          <g className="cc-counter-spin">
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#18221B" strokeWidth="2.1" />
            <circle cx="0" cy="0" r="17" fill="#F4F8EE" />
            <rect x="-5" y="-11" width="10" height="4" rx="1.2" fill="#28643E" stroke="#18221B" strokeWidth="1.4" />
            <path
              d="M-6 -7H6L7 10C7 11.8 5.6 13 3.8 13H-3.8C-5.6 13 -7 11.8 -7 10L-6 -7Z"
              fill="#F6D155"
              stroke="#18221B"
              strokeWidth="1.7"
            />
            <line x1="-4" y1="2" x2="4" y2="2" stroke="#18221B" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        </g>

        {/* Node 2 (Bottom-Right): Neighborhood Cleanup Map Pin */}
        <g transform="translate(257 212)">
          <g className="cc-counter-spin">
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#18221B" strokeWidth="2.1" />
            <circle cx="0" cy="0" r="17" fill="#FFF3EB" />
            <path
              d="M0 -11C-5.5 -11 -10 -6.6 -10 -1.2C-10 5.6 0 13 0 13C0 13 10 5.6 10 -1.2C10 -6.6 5.5 -11 0 -11Z"
              fill="#D96D20"
              stroke="#18221B"
              strokeWidth="1.7"
            />
            <circle cx="0" cy="-1.5" r="3.6" fill="#FFFFFF" stroke="#18221B" strokeWidth="1.4" />
          </g>
        </g>

        {/* Node 3 (Bottom-Left): Sorted Cardboard / Paper Bale */}
        <g transform="translate(63 212)">
          <g className="cc-counter-spin">
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#18221B" strokeWidth="2.1" />
            <circle cx="0" cy="0" r="17" fill="#EAF5DC" />
            <rect x="-11" y="-8" width="22" height="16" rx="2.5" fill="#E6B97A" stroke="#18221B" strokeWidth="1.7" />
            <line x1="0" y1="-8" x2="0" y2="8" stroke="#18221B" strokeWidth="1.4" strokeDasharray="2.5 2" />
            <rect x="-11" y="-2" width="22" height="4" fill="#C99453" fillOpacity="0.65" />
          </g>
        </g>
      </g>

      {/* Rising clean-impact sparkles */}
      <g className="cc-mote-rise cc-mote-delay-1">
        <circle cx="104" cy="116" r="4" fill="#FFFFFF" stroke="#28643E" strokeWidth="1.4" />
      </g>
      <g className="cc-mote-rise cc-mote-delay-2">
        <path
          d="M214 96L216.2 101.2L221.5 103.5L216.2 105.8L214 111L211.8 105.8L206.5 103.5L211.8 101.2Z"
          fill="#F6D155"
          stroke="#18221B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
      <g className="cc-mote-rise cc-mote-delay-3">
        <circle cx="196" cy="126" r="3.2" fill="#EFF7E4" stroke="#28643E" strokeWidth="1.2" />
      </g>

      {/* Centerpiece Floating Eco Hub & Sprouting Botanical Canopy */}
      <g className="cc-float-bob">
        {/* Swaying botanical leaves sprouting behind the hub */}
        <g className="cc-leaf-sway">
          <path
            d="M160 112C150 92 132 82 116 88C122 106 138 118 160 112Z"
            fill="#8BB777"
            stroke="#18221B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M160 112C170 86 192 76 208 86C198 106 180 118 160 112Z"
            fill="#5E955E"
            stroke="#18221B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M160 120V94" stroke="#18221B" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Grounded island shadow & emerald turf */}
        <ellipse cx="160" cy="206" rx="56" ry="12" fill="#173A24" fillOpacity="0.22" />
        <ellipse cx="160" cy="200" rx="52" ry="11" fill="#5E955E" stroke="#18221B" strokeWidth="2.1" />

        {/* Hub building */}
        <rect
          x="118"
          y="136"
          width="84"
          height="62"
          rx="10"
          fill="#FFFFFF"
          stroke="#18221B"
          strokeWidth="2.2"
        />
        {/* Sloped eco roof */}
        <path
          d="M110 142L126 116H194L210 142H110Z"
          fill="#77AA6F"
          stroke="#18221B"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M126 116H156L148 142H110L126 116Z" fill="#8BB777" />

        {/* Warm window + doorway */}
        <rect x="130" y="158" width="22" height="40" rx="5" fill="#F6D155" stroke="#18221B" strokeWidth="1.9" />
        <circle cx="147" cy="179" r="1.8" fill="#18221B" />

        {/* Crisp green status / recycling emblem panel on hub */}
        <rect x="160" y="152" width="32" height="32" rx="8" fill="#EAF5DC" stroke="#18221B" strokeWidth="1.8" />
        {mode === 'login' ? (
          <path
            d="M169 168L174.5 173.5L184 163"
            stroke="#28643E"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <g stroke="#28643E" strokeWidth="2.4" strokeLinecap="round">
            <line x1="176" y1="161" x2="176" y2="175" />
            <line x1="169" y1="168" x2="183" y2="168" />
          </g>
        )}
      </g>
    </svg>
  );
}

/* Sign-up Step 1 Visual: Animated Eco Member Pass & Shield Lock Verification */
export function EcoShieldPassIllustration({ className = 'w-64 h-64' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ecoclean-shield-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="68%" stopColor="#EFF7E4" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#B5D294" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ecoclean-card-clip">
          <rect x="68" y="96" width="184" height="122" rx="18" />
        </clipPath>
      </defs>

      <circle cx="160" cy="156" r="132" fill="url(#ecoclean-shield-glow)" />

      {/* Counter-rotating dashed security orbits */}
      <circle
        cx="160"
        cy="156"
        r="114"
        stroke="#FFFFFF"
        strokeOpacity="0.6"
        strokeWidth="1.8"
        strokeDasharray="10 8"
        className="cc-spin-slow"
      />
      <circle
        cx="160"
        cy="156"
        r="96"
        stroke="#28643E"
        strokeOpacity="0.25"
        strokeWidth="1.6"
        strokeDasharray="4 6"
        className="cc-spin-reverse"
      />

      {/* Rising verification sparkles */}
      <g className="cc-mote-rise cc-mote-delay-1">
        <circle cx="76" cy="88" r="4.5" fill="#F6D155" stroke="#18221B" strokeWidth="1.4" />
      </g>
      <g className="cc-mote-rise cc-mote-delay-2">
        <path
          d="M242 78L244.4 83.4L250 85.8L244.4 88.2L242 93.8L239.6 88.2L234 85.8L239.6 83.4Z"
          fill="#FFFFFF"
          stroke="#28643E"
          strokeWidth="1.3"
        />
      </g>
      <g className="cc-mote-rise cc-mote-delay-3">
        <circle cx="246" cy="222" r="4" fill="#EAF5DC" stroke="#28643E" strokeWidth="1.4" />
      </g>

      {/* Floating Eco&Clean Member Pass Card */}
      <g className="cc-float-bob">
        {/* Card drop shadow */}
        <rect x="74" y="106" width="184" height="122" rx="18" fill="#173A24" fillOpacity="0.18" />

        {/* Main crisp pass card */}
        <rect
          x="68"
          y="96"
          width="184"
          height="122"
          rx="18"
          fill="#FFFFFF"
          stroke="#18221B"
          strokeWidth="2.3"
        />
        <rect x="68" y="96" width="184" height="34" rx="18" fill="#5E955E" />
        <rect x="68" y="114" width="184" height="16" fill="#5E955E" />
        <line x1="68" y1="130" x2="252" y2="130" stroke="#18221B" strokeWidth="2" />

        {/* Avatar badge & credential lines */}
        <circle cx="102" cy="168" r="20" fill="#EAF5DC" stroke="#18221B" strokeWidth="2" />
        <circle cx="102" cy="162" r="6.5" fill="#28643E" />
        <path d="M90 180C92 173 97 170 102 170C107 170 112 173 114 180" fill="#28643E" />

        <rect x="134" y="150" width="84" height="9" rx="4.5" fill="#111512" fillOpacity="0.82" />
        <rect x="134" y="166" width="66" height="7" rx="3.5" fill="#8BB777" />
        {/* Masked password dots */}
        <g fill="#28643E">
          <circle cx="138" cy="186" r="3.5" />
          <circle cx="150" cy="186" r="3.5" />
          <circle cx="162" cy="186" r="3.5" />
          <circle cx="174" cy="186" r="3.5" />
          <circle cx="186" cy="186" r="3.5" />
        </g>

        {/* Live sweeping verification light bar inside card */}
        <g clipPath="url(#ecoclean-card-clip)">
          <rect
            x="64"
            y="144"
            width="192"
            height="10"
            fill="#8BB777"
            fillOpacity="0.28"
            className="cc-scan-sweep"
          />
        </g>

        {/* Top-right pulsing security shield */}
        <g transform="translate(228 96)">
          <circle cx="0" cy="0" r="25" fill="#F6D155" fillOpacity="0.38" className="cc-beacon-pulse" />
          <path
            d="M0 -20L16 -13V2C16 12 8.5 19.5 0 23C-8.5 19.5 -16 12 -16 2V-13L0 -20Z"
            fill="#F6D155"
            stroke="#18221B"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="-6" y="-2" width="12" height="10" rx="2.5" fill="#FFFFFF" stroke="#18221B" strokeWidth="1.7" />
          <path d="M-3.5 -2V-5.5C-3.5 -7.5 -2 -9 0 -9C2 -9 3.5 -7.5 3.5 -5.5V-2" stroke="#18221B" strokeWidth="1.7" />
        </g>
      </g>
    </svg>
  );
}

/* Sign-up Step 2 Visual: Animated World Map & Global Pinpoint Drop */
export function EcoLocationRadarIllustration({ className = 'w-64 h-64' }: { className?: string }) {
  const globalHubs = [
    { x: 74, y: 130, color: '#FFFFFF', delay: '0s' },      // North America
    { x: 108, y: 204, color: '#F6D155', delay: '-0.7s' },  // South America
    { x: 156, y: 118, color: '#FFFFFF', delay: '-1.3s' },  // Europe
    { x: 168, y: 186, color: '#F6D155', delay: '-0.4s' },  // Africa
    { x: 234, y: 142, color: '#FFFFFF', delay: '-1.8s' },  // Asia
    { x: 266, y: 214, color: '#F6D155', delay: '-1.0s' },  // Australia
  ];

  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ecoclean-world-glow" cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="70%" stopColor="#EFF7E4" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#B5D294" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ecoclean-world-map-clip">
          <rect x="16" y="76" width="288" height="176" rx="26" />
        </clipPath>
      </defs>

      {/* Soft ambient aura */}
      <circle cx="160" cy="164" r="134" fill="url(#ecoclean-world-glow)" />

      {/* Crisp World Map Atlas Frame */}
      <rect x="20" y="83" width="288" height="176" rx="26" fill="#173A24" fillOpacity="0.14" />
      <rect
        x="16"
        y="76"
        width="288"
        height="176"
        rx="26"
        fill="#F2F8EB"
        stroke="#18221B"
        strokeWidth="2.3"
      />

      {/* Map Content Clipped Inside Rounded Atlas Frame */}
      <g clipPath="url(#ecoclean-world-map-clip)">
        {/* Ocean lat/long graticule grid */}
        <g stroke="#28643E" strokeOpacity="0.16" strokeWidth="1">
          <line x1="16" y1="114" x2="304" y2="114" />
          <line x1="16" y1="144" x2="304" y2="144" />
          <line x1="16" y1="172" x2="304" y2="172" strokeDasharray="4 4" strokeOpacity="0.28" />
          <line x1="16" y1="202" x2="304" y2="202" />
          <line x1="16" y1="228" x2="304" y2="228" />

          <line x1="64" y1="76" x2="64" y2="252" />
          <line x1="112" y1="76" x2="112" y2="252" />
          <line x1="160" y1="76" x2="160" y2="252" strokeDasharray="4 4" strokeOpacity="0.25" />
          <line x1="208" y1="76" x2="208" y2="252" />
          <line x1="256" y1="76" x2="256" y2="252" />
        </g>

        {/* North America */}
        <path
          d="M28 102L52 94L84 96L102 108L94 124L104 132L90 148L82 146L78 158L88 170L80 174L68 158L58 144L48 134L36 120L28 102Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Greenland */}
        <path
          d="M104 84L126 82L130 94L116 106L104 96V84Z"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* South America */}
        <path
          d="M88 172L106 172L122 184L128 200L116 222L106 242L98 238L96 214L88 192L88 172Z"
          fill="#77AA6F"
          stroke="#18221B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Europe & UK */}
        <path
          d="M142 128L148 112L158 96L176 96L182 114L178 130L164 134L154 136L142 134V128Z"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M134 114L140 110L142 120L136 122L134 114Z"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="1.3"
        />

        {/* Africa & Madagascar */}
        <path
          d="M138 142L158 138L176 144L184 156L194 166L186 188L178 214L168 228L158 214L154 186L144 174L134 164L138 142Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M192 200L198 196L197 212L191 212L192 200Z"
          fill="#77AA6F"
          stroke="#18221B"
          strokeWidth="1.3"
        />

        {/* Asia & Japan / Southeast Asia */}
        <path
          d="M180 100L214 90L256 96L282 108L272 126L262 146L250 158L244 174L234 168L224 176L212 162L196 164L184 152L180 132L180 100Z"
          fill="#77AA6F"
          stroke="#18221B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M276 126L282 122L284 136L276 140L276 126Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="1.3"
        />
        <path
          d="M242 180L256 178L262 186L246 188L242 180Z"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="1.3"
        />

        {/* Australia & New Zealand */}
        <path
          d="M248 198L274 196L284 210L276 226L254 224L246 212L248 198Z"
          fill="#8BB777"
          stroke="#18221B"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M288 226L294 222L294 232L288 234V226Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="1.3"
        />

        {/* Live Sweeping Global Scan Beam */}
        <rect
          x="16"
          y="76"
          width="24"
          height="176"
          fill="#8BB777"
          fillOpacity="0.22"
          className="cc-world-sweep"
        />

        {/* Animated Global Circular Network Flight/Haulage Arcs */}
        <g strokeDasharray="4 4" strokeLinecap="round" className="cc-stream-flow">
          <path d="M74 130C104 96 130 96 156 118" stroke="#FFFFFF" strokeWidth="2.1" />
          <path d="M156 118C172 142 174 162 168 186" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M108 204C132 176 146 174 168 186" stroke="#28643E" strokeWidth="1.8" />
          <path d="M168 186C194 152 214 146 234 142" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M234 142C258 164 268 186 266 214" stroke="#28643E" strokeWidth="1.8" />
        </g>

        {/* Global Pulsing Hub Beacons */}
        {globalHubs.map((hub, idx) => (
          <g key={idx}>
            <circle
              cx={hub.x}
              cy={hub.y}
              r="11"
              stroke="#28643E"
              strokeOpacity="0.55"
              strokeWidth="1.5"
              style={{ animationDelay: hub.delay }}
              className="cc-radar-ping"
            />
            <circle
              cx={hub.x}
              cy={hub.y}
              r="4.5"
              fill={hub.color}
              stroke="#18221B"
              strokeWidth="1.5"
            />
          </g>
        ))}
      </g>

      {/* Subtle Compass Rose Accent in Top-Right */}
      <g transform="translate(278 68)" className="cc-leaf-sway">
        <circle cx="0" cy="0" r="18" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" />
        <polygon points="0,-11 4.5,0 0,2.5 -4.5,0" fill="#D96D20" stroke="#18221B" strokeWidth="1.2" />
        <polygon points="0,11 4.5,0 0,-2.5 -4.5,0" fill="#5E955E" stroke="#18221B" strokeWidth="1.2" />
      </g>

      {/* Main Animated Pinpoint Drop Above Selected Hub */}
      <ellipse cx="168" cy="188" rx="14" ry="4.5" fill="#173A24" fillOpacity="0.28" />
      <g className="cc-pin-bounce">
        <path
          d="M168 106C149 106 135 120.5 135 139C135 162.5 168 185 168 185C168 185 201 162.5 201 139C201 120.5 187 106 168 106Z"
          fill="#D96D20"
          stroke="#18221B"
          strokeWidth="2.3"
        />
        <circle cx="168" cy="138" r="13" fill="#FFFFFF" stroke="#18221B" strokeWidth="1.9" />
        <path
          d="M162.5 139.5L166.5 143.5L174.5 133.5"
          stroke="#28643E"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/* Sign-up Step 3 Visual: Animated 6-Stage Waste & Recycling Value Chain Wheel */
export function EcoValueChainIllustration({
  activeCategory,
  className = 'w-64 h-64',
}: {
  activeCategory?: string;
  className?: string;
}) {
  const nodes = [
    { id: 'waste_generators', x: 160, y: 46, fill: '#F6D155', kind: 'home' },
    { id: 'collectors', x: 256, y: 102, fill: '#8BB777', kind: 'collect' },
    { id: 'transporters_transfer', x: 256, y: 212, fill: '#E6B97A', kind: 'truck' },
    { id: 'sorters_recyclers', x: 160, y: 268, fill: '#5E955E', kind: 'sort' },
    { id: 'buyers_end_markets', x: 64, y: 212, fill: '#D96D20', kind: 'market' },
    { id: 'disposal_operators', x: 64, y: 102, fill: '#DCE7CE', kind: 'shield' },
  ] as const;

  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Flowing circular resource loop track */}
      <circle
        cx="160"
        cy="157"
        r="111"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeDasharray="10 7"
        className="cc-stream-flow"
      />
      <circle
        cx="160"
        cy="157"
        r="94"
        stroke="#28643E"
        strokeOpacity="0.28"
        strokeWidth="1.6"
        className="cc-spin-reverse"
      />

      {/* Spokes connecting hub to all 6 value-chain nodes */}
      <g stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.8" strokeDasharray="4 4">
        {nodes.map((node) => (
          <line key={node.id} x1="160" y1="157" x2={node.x} y2={node.y} />
        ))}
      </g>

      {/* Pulsing central circular hub */}
      <g className="cc-float-bob">
        <circle cx="160" cy="157" r="42" fill="#FFFFFF" fillOpacity="0.45" className="cc-beacon-pulse" />
        <circle cx="160" cy="157" r="34" fill="#28643E" stroke="#18221B" strokeWidth="2.3" />
        {/* Crisp rotating inner leaf-cycle arrows */}
        <g transform="translate(160 157)" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-10 -6C-6 -12 4 -13 10 -7" />
          <polyline points="6,-11 11,-7 6,-3" />
          <path d="M10 6C6 12 -4 13 -10 7" />
          <polyline points="-6,11 -11,7 -6,3" />
        </g>
      </g>

      {/* Six Value-Chain Niche Nodes */}
      {nodes.map((node) => {
        const isSelected = activeCategory === node.id;
        return (
          <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
            {isSelected && (
              <circle
                cx="0"
                cy="0"
                r="29"
                fill="#F6D155"
                fillOpacity="0.55"
                className="cc-beacon-pulse"
              />
            )}
            <circle
              cx="0"
              cy="0"
              r={isSelected ? 24 : 20}
              fill={isSelected ? '#FFFFFF' : '#F4F8EE'}
              stroke="#18221B"
              strokeWidth={isSelected ? 2.6 : 2}
            />
            <circle cx="0" cy="0" r={isSelected ? 17 : 14} fill={node.fill} fillOpacity="0.88" />
            {node.kind === 'home' && (
              <path
                d="M-8 1L0 -7L8 1V8H-8V1Z"
                fill="#FFFFFF"
                stroke="#18221B"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            )}
            {node.kind === 'collect' && (
              <g stroke="#18221B" strokeWidth="1.7" strokeLinecap="round">
                <rect x="-7" y="-5" width="14" height="11" rx="2" fill="#FFFFFF" />
                <line x1="-9" y1="-5" x2="9" y2="-5" />
              </g>
            )}
            {node.kind === 'truck' && (
              <g stroke="#18221B" strokeWidth="1.6" strokeLinejoin="round">
                <rect x="-9" y="-5" width="12" height="9" rx="1.5" fill="#FFFFFF" />
                <path d="M3 -2H8L10 2V4H3V-2Z" fill="#28643E" />
                <circle cx="-5" cy="6" r="2" fill="#18221B" />
                <circle cx="6" cy="6" r="2" fill="#18221B" />
              </g>
            )}
            {node.kind === 'sort' && (
              <g stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M-6 -4H6L3 -7" />
                <path d="M6 4H-6L-3 7" />
              </g>
            )}
            {node.kind === 'market' && (
              <path
                d="M-6 -4H6L8 7H-8L-6 -4Z"
                fill="#FFFFFF"
                stroke="#18221B"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            )}
            {node.kind === 'shield' && (
              <path
                d="M0 -8L7 -5V1C7 5 3.5 8 0 9.5C-3.5 8 -7 5 -7 1V-5L0 -8Z"
                fill="#FFFFFF"
                stroke="#18221B"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* Login Visual: Animated Skip Loader Truck Loading Rubbish */
export function EcoSkipTruckIllustration({ className = 'w-64 h-64' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="ecoclean-skip-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="68%" stopColor="#EFF7E4" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#B5D294" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient backdrop glow */}
      <circle cx="160" cy="158" r="130" fill="url(#ecoclean-skip-glow)" />

      {/* Subtle botanical silhouettes behind the loading bay */}
      <g className="cc-leaf-sway" opacity="0.72">
        <path
          d="M52 262C50 232 62 204 84 196C94 218 86 244 68 262H52Z"
          fill="#8BB777"
          stroke="#28643E"
          strokeWidth="1.5"
        />
        <path
          d="M254 262C258 228 272 202 292 198C296 222 286 246 268 262H254Z"
          fill="#8BB777"
          stroke="#28643E"
          strokeWidth="1.5"
        />
      </g>

      {/* Road & loading pad */}
      <path d="M16 262H304" stroke="#18221B" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="20" y="263" width="280" height="14" rx="7" fill="#DCE7CE" />
      <line
        x1="34"
        y1="270"
        x2="286"
        y2="270"
        stroke="#28643E"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeDasharray="10 10"
      />

      {/* Curbside rubbish pile waiting to be loaded into the lowered skip */}
      <g>
        {/* Dark waste sack */}
        <path
          d="M22 262C20 250 26 242 33 242C40 242 46 250 44 262H22Z"
          fill="#3E5C46"
          stroke="#18221B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M30 242L28 237H38L36 242" fill="#3E5C46" stroke="#18221B" strokeWidth="1.5" />
        {/* Cardboard scrap & bottle */}
        <rect
          x="39"
          y="249"
          width="14"
          height="13"
          rx="2"
          fill="#E6B97A"
          stroke="#18221B"
          strokeWidth="1.6"
        />
        <line x1="42" y1="255" x2="50" y2="255" stroke="#18221B" strokeWidth="1.3" />
      </g>

      {/* Animated rubbish items arcing from curbside into the lowered skip bin */}
      <g className="cc-rubbish-toss-1">
        <path
          d="M28 242C26 232 31 226 37 226C43 226 48 232 46 242H28Z"
          fill="#28643E"
          stroke="#18221B"
          strokeWidth="1.8"
        />
        <path d="M34 226L32 221H42L40 226" fill="#28643E" stroke="#18221B" strokeWidth="1.5" />
      </g>

      <g className="cc-rubbish-toss-2">
        <rect
          x="32"
          y="230"
          width="13"
          height="11"
          rx="2"
          fill="#F6D155"
          stroke="#18221B"
          strokeWidth="1.7"
        />
        <line x1="35" y1="235" x2="42" y2="235" stroke="#18221B" strokeWidth="1.3" />
      </g>

      {/* Skip Loader Truck Assembly */}
      <g className="cc-truck-idle">
        {/* Flatbed & rear stabilizer deck */}
        <rect
          x="90"
          y="226"
          width="112"
          height="14"
          rx="3"
          fill="#28643E"
          stroke="#18221B"
          strokeWidth="2.2"
        />
        {/* Rear flatbed stop & hydraulic base housing */}
        <rect
          x="184"
          y="186"
          width="14"
          height="40"
          rx="3"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="2"
        />
        {/* Rear stabilizer foot */}
        <path
          d="M94 240V256M88 256H100"
          stroke="#18221B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Truck Cab (facing right) */}
        <path
          d="M202 162H252C262 162 270 168 274 180L282 204V238C282 240 280 242 278 242H202V162Z"
          fill="#FFFFFF"
          stroke="#18221B"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Cab eco green lower band */}
        <path
          d="M202 208H282V238C282 240 280 242 278 242H202V208Z"
          fill="#5E955E"
          stroke="#18221B"
          strokeWidth="2.1"
        />
        {/* Windshield */}
        <path
          d="M226 172H250C256 172 262 177 265 186L269 199H226V172Z"
          fill="#EAF5DC"
          stroke="#18221B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Side window & door handle */}
        <rect
          x="209"
          y="174"
          width="12"
          height="24"
          rx="2.5"
          fill="#EAF5DC"
          stroke="#18221B"
          strokeWidth="1.8"
        />
        <line x1="214" y1="216" x2="224" y2="216" stroke="#18221B" strokeWidth="2.2" strokeLinecap="round" />

        {/* Headlight & bumper */}
        <rect
          x="275"
          y="214"
          width="8"
          height="10"
          rx="2"
          fill="#F6D155"
          stroke="#18221B"
          strokeWidth="1.7"
        />
        <rect
          x="272"
          y="234"
          width="14"
          height="9"
          rx="3"
          fill="#18221B"
        />

        {/* Pulsing amber safety beacon on cab roof */}
        <g transform="translate(232 154)">
          <circle cx="0" cy="0" r="14" fill="#F6D155" fillOpacity="0.45" className="cc-beacon-pulse" />
          <rect
            x="-6"
            y="-4"
            width="12"
            height="10"
            rx="4"
            fill="#F6D155"
            stroke="#18221B"
            strokeWidth="1.8"
          />
          <rect x="-8" y="4" width="16" height="4" rx="1.5" fill="#18221B" />
        </g>

        {/* Articulated Skip Loader Hydraulic Boom & Counter-Leveled Skip Container */}
        <g className="cc-boom-hoist">
          {/* Hydraulic cylinder piston backing */}
          <line
            x1="186"
            y1="222"
            x2="132"
            y2="188"
            stroke="#D96D20"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <line
            x1="186"
            y1="222"
            x2="132"
            y2="188"
            stroke="#18221B"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Twin skip-loader boom arm pivoting at (162, 224) up to hook (102, 160) */}
          <path
            d="M168 224L107 156C104 153 98 156 99 161L155 227Z"
            fill="#F6D155"
            stroke="#18221B"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Pivot pin & tip shackle */}
          <circle cx="162" cy="224" r="6" fill="#FFFFFF" stroke="#18221B" strokeWidth="2" />
          <circle cx="102" cy="160" r="5" fill="#D96D20" stroke="#18221B" strokeWidth="1.8" />

          {/* Hanging Chains + Skip Container (counter-rotated so bin always stays level) */}
          <g className="cc-skip-counter-level">
            {/* Lifting chains */}
            <line
              x1="102"
              y1="162"
              x2="72"
              y2="202"
              stroke="#18221B"
              strokeWidth="2.4"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            <line
              x1="102"
              y1="162"
              x2="132"
              y2="202"
              stroke="#18221B"
              strokeWidth="2.4"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />

            {/* Rubbish protruding above the skip rim */}
            <path
              d="M74 202C77 192 86 189 93 195C98 188 109 188 114 195C121 190 129 194 131 202H74Z"
              fill="#5E955E"
              stroke="#18221B"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <rect
              x="92"
              y="189"
              width="14"
              height="10"
              rx="2"
              transform="rotate(-8 92 189)"
              fill="#E6B97A"
              stroke="#18221B"
              strokeWidth="1.6"
            />
            <circle cx="117" cy="196" r="4.5" fill="#F6D155" stroke="#18221B" strokeWidth="1.5" />

            {/* Trapezoidal Skip Container */}
            <path
              d="M64 202H140L131 242H73L64 202Z"
              fill="#D96D20"
              stroke="#18221B"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            {/* Top rim reinforcement bar */}
            <rect
              x="61"
              y="199"
              width="82"
              height="6"
              rx="2.5"
              fill="#F6D155"
              stroke="#18221B"
              strokeWidth="1.8"
            />
            {/* Skip structural ribs & recycling mark */}
            <line x1="84" y1="205" x2="88" y2="241" stroke="#18221B" strokeWidth="1.8" />
            <line x1="120" y1="205" x2="116" y2="241" stroke="#18221B" strokeWidth="1.8" />
            <circle cx="102" cy="222" r="9" fill="#FFFFFF" stroke="#18221B" strokeWidth="1.7" />
            <path
              d="M98 220C100 217 104 217 106 220M106 224C104 227 100 227 98 224"
              stroke="#28643E"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Rear & Front Truck Wheels */}
        <g>
          <circle cx="148" cy="244" r="18" fill="#18221B" />
          <circle cx="148" cy="244" r="9" fill="#DCE7CE" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="148" cy="244" r="3.2" fill="#18221B" />

          <circle cx="246" cy="244" r="18" fill="#18221B" />
          <circle cx="246" cy="244" r="9" fill="#DCE7CE" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="246" cy="244" r="3.2" fill="#18221B" />
        </g>
      </g>
    </svg>
  );
}

