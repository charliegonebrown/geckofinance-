/** Original top-down gecko drawing used for the intro animation and the logo. */
export function GeckoSvg({ className, title = "Gecko" }: { className?: string; title?: string }) {
  const toe = (x: number, y: number) => <circle cx={x} cy={y} r={2.6} fill="#D4F53C" />;
  return (
    <svg viewBox="0 0 220 120" className={className} role="img" aria-label={title}>
      <g className="gecko-body">
        {/* legs (under the body) */}
        <g className="leg leg-fl" stroke="#7E9A2C" strokeWidth={5} strokeLinecap="round" fill="none">
          <path d="M128 52 Q133 40 141 33" />
          <g stroke="none">
            {toe(147, 29)}
            {toe(146, 35)}
            {toe(142, 25)}
            {toe(137, 28)}
          </g>
        </g>
        <g className="leg leg-fr b" stroke="#7E9A2C" strokeWidth={5} strokeLinecap="round" fill="none">
          <path d="M128 68 Q133 80 141 87" />
          <g stroke="none">
            {toe(147, 91)}
            {toe(146, 85)}
            {toe(142, 95)}
            {toe(137, 92)}
          </g>
        </g>
        <g className="leg leg-bl b" stroke="#7E9A2C" strokeWidth={5.5} strokeLinecap="round" fill="none">
          <path d="M92 52 Q88 40 80 33" />
          <g stroke="none">
            {toe(74, 30)}
            {toe(76, 25)}
            {toe(81, 26)}
            {toe(73, 36)}
          </g>
        </g>
        <g className="leg leg-br" stroke="#7E9A2C" strokeWidth={5.5} strokeLinecap="round" fill="none">
          <path d="M92 68 Q88 80 80 87" />
          <g stroke="none">
            {toe(74, 90)}
            {toe(76, 95)}
            {toe(81, 94)}
            {toe(73, 84)}
          </g>
        </g>

        {/* tail */}
        <path className="gecko-tail" d="M88 53 C64 50 42 56 12 70 C42 64 64 70 88 67 Z" fill="#7E9A2C" />

        {/* body */}
        <ellipse cx={111} cy={60} rx={31} ry={13} fill="#A4C639" />
        <path d="M84 60 Q111 52 140 60" stroke="#33401A" strokeWidth={2} fill="none" opacity={0.7} />
        <circle cx={100} cy={56} r={2.4} fill="#D4F53C" />
        <circle cx={113} cy={65} r={2.8} fill="#D4F53C" />
        <circle cx={124} cy={55} r={2.1} fill="#D4F53C" />
        <circle cx={92} cy={64} r={1.8} fill="#D4F53C" />

        {/* neck + head */}
        <ellipse cx={141} cy={60} rx={8} ry={9} fill="#A4C639" />
        <path d="M144 49 Q168 50 171 60 Q168 70 144 71 Q138 60 144 49 Z" fill="#A4C639" />
        <g className="gecko-eye">
          <circle cx={155} cy={51.5} r={4} fill="#0A0B08" />
          <circle cx={156.4} cy={50.4} r={1.2} fill="#F4F8E9" />
        </g>
        <g className="gecko-eye">
          <circle cx={155} cy={68.5} r={4} fill="#0A0B08" />
          <circle cx={156.4} cy={67.4} r={1.2} fill="#F4F8E9" />
        </g>
        <circle cx={168} cy={57.5} r={0.9} fill="#33401A" />
        <circle cx={168} cy={62.5} r={0.9} fill="#33401A" />
      </g>
    </svg>
  );
}
