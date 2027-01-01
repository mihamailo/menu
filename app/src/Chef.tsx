import { useState, useEffect } from "react";
import "./chef.css";

export function Chef() {
  const [treat, setTreat] = useState(0);
  useEffect(() => {
    if (!treat) return;
    const timeout = setTimeout(() => setTreat(0), 1900);
    return () => clearTimeout(timeout);
  }, [treat]);
  return (
    <button
      type="button"
      className={"chef" + (treat ? " tasting" : "")}
      aria-label="Угостить Рыжика супом"
      title="Шеф Рыжик"
      onClick={() => setTreat((t) => t + 1)}
    >
      <svg
        viewBox="0 0 202 174"
        aria-hidden="true"
        fill="#402225"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <linearGradient id="fur" x2="0" y2="1">
            <stop stopColor="#ffa346" />
            <stop offset=".56" stopColor="#f56d26" />
            <stop offset="1" stopColor="#c94123" />
          </linearGradient>
          <linearGradient id="dish" x2="0" y2="1">
            <stop stopColor="#5fc4ab" />
            <stop offset="1" stopColor="#126459" />
          </linearGradient>
          <path
            id="tail"
            d="M119 126 Q150 140 151 110 C153 69 192 74 192 106 C192 146 159 168 119 151Z"
          />
          <clipPath id="tailMask">
            <use href="#tail" />
          </clipPath>
          <g id="ear" stroke="#472122" strokeWidth="4">
            <path fill="#fff1d2" d="M39 81C19 72 22 30 33 29Q49 28 68 52Z" />
            <path
              stroke="none"
              fill="#673035"
              d="M40 68Q30 59 35 40Q44 41 57 57Z"
            />
          </g>
          <path
            id="spark"
            d="M0 -12Q1 -2 9 0Q1 2 0 12Q-2 2 -9 0Q-1 -2 0 -12"
            fill="#ffb332"
          />
          <path
            id="heart"
            fill="#f35a52"
            d="M0 10C-27 -7 -7 -18 0 -7C8 -18 26 -6 0 10"
          />
        </defs>
        <ellipse
          cx="104"
          cy="159"
          rx="77"
          ry="8"
          fill="#214d3d"
          opacity=".13"
        />
        <g className="chef-tail">
          <use href="#tail" fill="url(#fur)" />
          <g
            clipPath="url(#tailMask)"
            fill="none"
            stroke="#84312a"
            strokeWidth="14"
          >
            <path d="M142 123Q147 145 134 165M151 114Q160 136 190 135M149 93Q174 107 198 101" />
          </g>
          <use href="#tail" fill="none" stroke="#472122" strokeWidth="4" />
        </g>
        <g className="chef-body">
          <path
            d="M41 147Q36 111 66 101H114Q147 110 141 146Q133 166 112 157H65Q45 164 41 147"
            fill="#54292b"
            stroke="#402225"
            strokeWidth="4"
          />
          <path
            d="M49 105L91 138L135 106M62 114Q36 105 27 123L56 126Q32 125 39 142Q62 141 68 117"
            fill="#28a78a"
            stroke="#402225"
            strokeWidth="4"
          />
          <g className="chef-head">
            <g className="chef-ear">
              <use href="#ear" />
            </g>
            <use href="#ear" transform="translate(180 0) scale(-1 1)" />
            <path
              d="M31 76Q41 34 90 37Q140 34 149 76L156 83L150 85L155 92Q149 117 90 119Q31 117 25 92L30 85L24 83Z"
              stroke="#472122"
              strokeWidth="4"
              fill="url(#fur)"
            />
            <path
              fill="#fff1d2"
              d="M29 91Q36 82 48 81Q42 95 71 99Q90 81 109 99Q138 95 132 81Q144 82 151 91Q142 115 90 117Q38 115 29 91"
            />
            {[false, true].map((mirror) => (
              <g
                key={String(mirror)}
                transform={mirror ? "translate(180 0) scale(-1 1)" : undefined}
              >
                <path
                  fill="#fff1d2"
                  d="M51 73Q55 56 70 61Q79 67 69 71Q61 69 51 73"
                />
                <path
                  fill="#ad3723"
                  d="M51 91Q55 72 68 76Q81 80 74 99Q61 101 51 91"
                />
                <ellipse cx="47" cy="94" rx="9" ry="5" fill="#ff9986" />
                <g className="chef-eye">
                  <ellipse cx="64" cy="85" rx="8" ry="10" />
                  <circle cx="61" cy="81" r="3" fill="white" />
                  <circle cx="67" cy="88" r="1.5" fill="#ffcb8b" />
                </g>
                <path
                  className="chef-smile"
                  d="M55 87Q64 73 73 87"
                  stroke="#402225"
                  fill="none"
                  strokeWidth="5"
                />
              </g>
            ))}
            <ellipse cx="90" cy="99" rx="20" ry="14" fill="#fff1d2" />
            <path d="M82 90C82 85 98 85 98 90Q90 101 82 90" />
            <path
              fill="#ff8580"
              d="M84 101Q90 114 96 101"
              stroke="#402225"
              strokeWidth="3"
            />
            <path
              d="M90 95V98Q84 105 79 99M90 98Q96 105 101 99"
              stroke="#402225"
              strokeWidth="3"
              fill="none"
            />
            <g transform="rotate(-9 87 38)">
              <path
                d="M61 49V36C38 28 51 4 69 11C78 -5 102 0 105 13C129 5 132 36 113 37V49Q85 43 61 49Z"
                fill="#fffdf3"
                stroke="#472122"
                strokeWidth="4"
              />
              <path d="M65 39Q88 34 110 39V46Q87 41 65 46" fill="#edd6b4" />
              <path
                d="M78 32L75 24M95 32L98 25"
                stroke="#edd6b4"
                strokeWidth="4"
              />
            </g>
          </g>
          <g className="chef-bowl">
            <g fill="none" stroke="#fff" strokeWidth="5">
              <path className="vapor" d="M115 121q6 -7 0 -14t1 -15" />
              <path className="vapor second" d="M129 124q6 -6 1 -11t1 -13" />
            </g>
            <path
              d="M109 134L145 99M119 134L157 109"
              stroke="#54292b"
              strokeWidth="5"
            />
            <path
              d="M109 134L145 99M119 134L157 109"
              stroke="#ffbe63"
              strokeWidth="2"
            />
            <path
              d="M52 129Q54 151 74 156L76 162H104L106 156Q126 151 128 129"
              stroke="#402225"
              strokeWidth="4"
              fill="url(#dish)"
            />
            <ellipse
              cx="90"
              cy="129"
              rx="39"
              ry="7"
              stroke="#402225"
              strokeWidth="4"
              fill="#fff0bd"
            />
            <ellipse cx="90" cy="130" rx="32" ry="4" fill="#ed8735" />
            <path
              d="M81 148Q90 157 99 148M80 145Q90 137 100 145"
              fill="none"
              stroke="#fbebbd"
              strokeWidth="3"
            />
            <circle cx="82" cy="127" r="8" fill="ivory" />
            <circle cx="82" cy="127" r="4" fill="#ffb326" />
            <path
              d="M95 128l4 -6M104 129l6 -4"
              stroke="#419153"
              strokeWidth="5"
            />
            {[false, true].map((mirror) => (
              <g
                key={String(mirror)}
                transform={mirror ? "translate(180 0) scale(-1 1)" : undefined}
              >
                <path
                  d="M41 136C40 120 62 119 65 133Q68 150 51 149Q40 148 41 136Z"
                  fill="#683635"
                  stroke="#402225"
                  strokeWidth="4"
                />
                <path
                  d="M55 130L59 134M50 135L54 139"
                  stroke="#ad6952"
                  strokeWidth="3"
                />
              </g>
            ))}
          </g>
        </g>
        <use href="#spark" x="16" y="106" className="twinkle" />
        <use href="#spark" x="171" y="58" className="twinkle second" />
        {treat > 0 && (
          <g key={treat}>
            <use className="love" href="#heart" x="159" y="34" />
            <use className="love second" href="#heart" x="28" y="38" />
          </g>
        )}
      </svg>
    </button>
  );
}
