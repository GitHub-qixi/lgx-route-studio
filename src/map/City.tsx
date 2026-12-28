import { memo } from "react";
import { city, places, type Edge } from "../domain";

export function geometry(e: Edge, from = e.from) {
  const a = places.get(e.from)!,
    b = places.get(e.to)!;
  const points = [[a.x, a.y], ...e.shape, [b.x, b.y]];
  return from === e.from ? points : points.reverse();
}
export function line(e: Edge, from = e.from) {
  return geometry(e, from)
    .map((p, i) => (i ? "L" : "M") + p.join(","))
    .join(" ");
}

const water =
  "M522 -700 C 670 -180 391 -117 481 77 S 432 262 477 377 S 523 521 489 649 S 315 879 529 1440";
const parks = [
  {
    d: "M267 65 Q319 -5 408 44 L441 138 L385 165 L288 159 Z",
    x: 262,
    y: 36,
    w: 170,
    h: 124,
  },
  {
    d: "M201 490 Q232 420 300 408 L360 448 L374 527 L299 554 L213 521 Z",
    x: 200,
    y: 420,
    w: 162,
    h: 110,
  },
  {
    d: "M538 466 L597 398 Q663 449 701 491 L655 586 L563 555Z",
    x: 546,
    y: 418,
    w: 136,
    h: 147,
  },
  {
    d: "M787 291 Q877 200 993 207 L1053 384 L912 433 L836 362Z",
    x: 807,
    y: 221,
    w: 221,
    h: 174,
  },
  {
    d: "M-268 148 Q-157 31 4 57 L91 173 L37 301 L-144 287 Z",
    x: -176,
    y: 118,
    w: 230,
    h: 149,
  },
  {
    d: "M629 642 L746 567 L855 614 L908 813 L694 832Z",
    x: 646,
    y: 597,
    w: 219,
    h: 175,
  },
  {
    d: "M620 -163 L748 -81 L730 63 L595 102 L555 37Z",
    x: 582,
    y: -53,
    w: 154,
    h: 130,
  },
];
function Trees({
  i,
  x,
  y,
  w,
  h,
}: {
  i: number;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  return (
    <g clipPath={"url(#park" + i + ")"}>
      {Array.from({ length: 38 }, (_, k) => {
        const a = x + ((k * 67 + i * 13) % w);
        const b = y + ((k * 41 + 7 * i) % h);
        const r = 4 + ((k * 7) % 6);
        return (
          <g key={k} transform={"translate(" + a + " " + b + ")"}>
            <ellipse cy="3" rx={r + 1} ry={r} fill="#78b99b" opacity=".34" />
            <circle
              r={r}
              fill={["#9bd3af", "#bcdfad", "#a5d8ab", "#addca5"][k % 4]}
            />
            <circle
              r={r * 0.65}
              cx={-r * 0.24}
              cy={-r * 0.18}
              fill="#fff"
              opacity=".14"
            />
          </g>
        );
      })}
      <path
        d={`M${x} ${y}q${w} ${h * 0.2} ${w * 0.4} ${h * 0.55}t${w * 0.35} ${h * 0.55}`}
        fill="none"
        stroke="#f5f8de"
        strokeWidth="5"
      />
    </g>
  );
}

// Small painted landmarks give the fictional network its own visual vocabulary.
function Landmarks() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.8">
      <g transform="translate(828 126)" stroke="#8d6548">
        <ellipse
          rx="43"
          ry="8"
          cy="25"
          fill="#aa9279"
          opacity=".23"
          stroke="none"
        />
        <path d="M-36 20h72v6h-72zM-31-5h62v25h-62z" fill="#f5ce91" />
        <path
          d="M-27-6v25m14-25v25M0-6v25m14-25v25M27-6v25"
          strokeWidth="6"
          stroke="#fff7df"
        />
        <path d="M-39-7l39-19L39-7v5h-78Z" fill="#de8855" />
        <circle cy="-13" r="4" fill="#ffedc6" />
        <path d="M-40 27h80m-75-7h70" />
      </g>
      <g transform="translate(150 486)" stroke="#38717a">
        <path d="M-44 24h92" stroke="#bdcace" strokeWidth="6" />
        <path d="M-34 0H6v20h-40Z" fill="#eceacb" />
        <path d="M-41 0L-27-11H4L16 0Z" fill="#6ea998" />
        <path d="M-29 6h24v14h-24z" fill="#fff7e4" />
        <path d="M0 3Q0-9 14-9h8q14 0 14 12v15H0Z" fill="#f9f7e8" />
        <rect x="4" y="-2" width="28" height="11" rx="3" fill="#7db9ca" />
        <path d="M0 15h36" stroke="#e87748" strokeWidth="5" />
        <path d="M6 19v3m24-3v3" strokeWidth="6" />
      </g>
      <g transform="translate(269 250)" stroke="#946645">
        <path d="M-14-15h28V23h-28Z" fill="#f6c38e" />
        <path d="M-19-16L0-38l19 22Z" fill="#cf785b" />
        <path d="M-16 21h32M0-38v-6" />
        <circle r="9" cy="-4" fill="#fff9e5" />
        <path d="M0-10v6l5 2m-9 24v-8q4-6 8 0v8" />
      </g>
      <g transform="translate(732 566)" stroke="#677c86">
        <path d="M-25 24q25-12 50 0v5h-50Z" fill="#b4c8b0" />
        <path d="M-8-12H8L14 22h-28Z" fill="#fffef7" />
        <path d="M-10-4H10L11 5H-11Z" stroke="none" fill="#d9664d" />
        <path d="M-14-13h28M-9-14v-12h18v12" fill="#fbd580" />
        <path d="M-13-26L0-35l13 9Z" fill="#d9664d" />
        <path d="M-3 20v-6h6v6" fill="#74858e" />
      </g>
      <g transform="translate(355 91)" stroke="#4a8b7c">
        <circle cy="-3" r="23" fill="none" strokeWidth="2.5" />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 45} 0 -3)`}>
            <path d="M0-3v-21" strokeWidth="1.5" />
            <circle cy="-26" r="4.4" fill={i % 2 ? "#fad57e" : "#f9fcef"} />
          </g>
        ))}
        <path d="M-11 28 0-4l11 32M-19 29h38" fill="none" strokeWidth="3" />
      </g>
      <g transform="translate(895 288)" stroke="#72998e">
        <path d="M-43 24l24-35 15 17L13-25l35 49Z" fill="#7ec3a9" />
        <path d="M-4 6l17-31L30-2l-15-4-4 9-6-5Z" fill="#fffeef" />
        <path d="M15-26v-19h17l-6 5 6 5H15Z" fill="#e88048" stroke="#a86248" />
      </g>
    </g>
  );
}

export const City = memo(function City() {
  return (
    <g pointerEvents="none">
      <defs>
        <pattern
          id="blocks"
          width="204"
          height="166"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-13)"
        >
          <rect width="204" height="166" fill="#fafbf9" />
          <path
            d="M7 6h77v62H7zM91 6h108v62H91zM7 75h123v84H7zM137 75h62v84h-62z"
            fill="#e8eeed"
          />
          <path
            d="M18 13h32v19H24V53h-6zM60 15h15v42H60zM104 12h22v43h-22zM142 16h47v17h-47zM157 45h32v15h-32zM13 88h55v16H13zM16 121h31v27H16zM56 119h29v29H56zM93 90h25v56H93zM149 85h37v15h-37zM149 112h24v36h-24zM181 112h9v36h-9z"
            fill="#dfe7e6"
          />
        </pattern>
        <pattern
          id="waves"
          width="110"
          height="81"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-5)"
        >
          <path
            d="m23 21q4 4 8 0t8 0M64 57q4 4 8 0t8 0"
            stroke="#e7faff"
            strokeWidth="2"
            fill="none"
            opacity=".8"
          />
        </pattern>
        {parks.map((p, i) => (
          <clipPath id={"park" + i} key={i}>
            <path d={p.d} />
          </clipPath>
        ))}
      </defs>
      <rect
        x="-2400"
        y="-1800"
        width="5800"
        height="4300"
        fill="url(#blocks)"
      />
      <g fill="none" stroke="#fff" strokeWidth="13">
        <path d="M-600 649 108 310 105-400 M-300 27 155 134 420-300M644 113 890 3 1257-235M827 176 1020 114 1358 31M901 334 1408 546M732 607 1128 780 M372 617 35 1109 M154 536 -365 484 M853 483 1160 942" />
      </g>
      {parks.map((p, i) => (
        <g key={i}>
          <path d={p.d} fill="#ccebcf" />
          <Trees i={i} {...p} />
        </g>
      ))}
      <g fill="none">
        <path d={water} stroke="#c4e5cd" strokeWidth="126" />
        <path d={water} stroke="#f6fcf2" strokeWidth="104" />
        <path d={water} stroke="#97ccdc" strokeWidth="94" />
        <path d={water} stroke="#acdced" strokeWidth="89" />
        <path d={water} stroke="url(#waves)" strokeWidth="86" />
        <path
          d="M-555 735Q90 596 154 536T290 810L390 1378"
          stroke="#ccd4d5"
          strokeWidth="9"
        />
        <path
          d="M-555 735Q90 596 154 536T290 810L390 1378"
          stroke="#fff"
          strokeWidth="4"
          strokeDasharray="10 9"
        />
      </g>
      <g fill="white" stroke="#649db0" strokeWidth="1.4">
        <g transform="translate(502 217) rotate(9)">
          <path d="M-6-8 0-18 6-8V13H-6Z" />
          <path d="M-4-6h8V8h-8Z" fill="#f0bc74" />
        </g>
        <g transform="translate(479 566) rotate(18)">
          <path d="M-6-8 0-18 6-8V13H-6Z" />
          <path d="M-4-6h8V8h-8Z" fill="#86b8c9" />
        </g>
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {city.edges.map((e) => (
          <path
            key={e.id}
            d={line(e)}
            stroke={e.id.endsWith("-bridge") ? "#b8c8c7" : "#d8e2e1"}
            strokeWidth={e.id.endsWith("-bridge") ? 22 : 14}
          />
        ))}
        {city.edges.map((e) => (
          <path
            key={e.id}
            d={line(e)}
            stroke="#fff"
            strokeWidth={e.id.endsWith("-bridge") ? 16 : 11}
          />
        ))}
        {city.edges
          .filter((e) => e.stairs)
          .map((e) => (
            <path
              key={e.id}
              d={line(e)}
              stroke="#d8b695"
              strokeWidth="7"
              strokeDasharray="1.5 6"
            />
          ))}
      </g>
      <Landmarks />
    </g>
  );
});
