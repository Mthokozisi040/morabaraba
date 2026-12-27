"use client";

import React, { useMemo } from "react";
import { Shield } from "lucide-react";
import { POSITION_COORDS } from "morabaraba-game-engine";

// SVG geometry mapped on a crisp 700x700 coordinate grid (padding 70, step 93.33)
const PAD = 70;
const STEP = 560 / 6;

const NODE_XY = Array.from({ length: 24 }, (_, id) => {
  const { row, col } = POSITION_COORDS[id];
  return {
    id,
    x: PAD + col * STEP,
    y: PAD + row * STEP,
    label: POSITION_COORDS[id].label,
  };
});

// Draw all structural board segments once (3 concentric squares + 4 midlines + 4 diagonal corner rays)
const BOARD_SEGMENTS = [
  // Outer square
  [0, 2], [2, 4], [4, 6], [6, 0],
  // Middle square
  [8, 10], [10, 12], [12, 14], [14, 8],
  // Inner square
  [16, 18], [18, 20], [20, 22], [22, 16],
  // Cardinal connectors
  [1, 17], [3, 19], [5, 21], [7, 23],
  // Corner diagonal rays (authentic Morabaraba)
  [0, 16], [2, 18], [4, 20], [6, 22],
];

export default function MorabarabaBoard({
  board = {},
  currentPlayer = "white",
  selectedPos = null,
  legalTargets = [],
  captureTargets = [],
  protectedPositions = [],
  highlightedMill = null,
  hintMove = null,
  lastMove = null,
  interactive = true,
  showCoords = true,
  flipped = false,
  compact = false,
  onNodeClick,
}) {
  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const captureSet = useMemo(() => new Set(captureTargets), [captureTargets]);
  const protectedSet = useMemo(() => new Set(protectedPositions), [protectedPositions]);
  const millSet = useMemo(
    () => new Set(Array.isArray(highlightedMill) ? highlightedMill : []),
    [highlightedMill]
  );

  function coordFor(id) {
    const base = NODE_XY[id];
    if (!flipped) return base;
    return { ...base, x: 700 - base.x, y: 700 - base.y };
  }

  function handleActivate(pos) {
    if (!interactive || typeof onNodeClick !== "function") return;
    onNodeClick(pos);
  }

  return (
    <div
      className={`relative mx-auto w-full min-w-0 select-none ${
        compact ? "max-w-[380px]" : "max-w-[min(600px,100%)]"
      }`}
    >
      <div className="relative overflow-hidden rounded-xl bg-[#214231] p-1.5 shadow-[0_18px_45px_rgba(21,21,21,0.16)] sm:rounded-2xl sm:p-3">
        {/* Subtle inset hairline framing */}
        <div className="rounded-lg border border-[#c9a24b]/30 bg-[#1d3b2b] sm:rounded-xl">
          <svg
            viewBox="0 0 700 700"
            role="group"
            aria-label="Morabaraba 24-position game board"
            className="block h-auto w-full max-w-full"
          >
            <defs>
              <radialGradient id="ivoryPiece" cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#fffdf9" />
                <stop offset="72%" stopColor="#e8e2d3" />
                <stop offset="100%" stopColor="#c7bea8" />
              </radialGradient>
              <radialGradient id="basaltPiece" cx="38%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#434745" />
                <stop offset="68%" stopColor="#1e2220" />
                <stop offset="100%" stopColor="#0f1210" />
              </radialGradient>
              <filter id="pieceShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#09150e" floodOpacity="0.5" />
              </filter>
            </defs>

            {/* Subtle felt inner ring decoration */}
            <rect
              x="28"
              y="28"
              width="644"
              height="644"
              rx="14"
              fill="none"
              stroke="#c9a24b"
              strokeOpacity="0.14"
              strokeWidth="1.5"
            />

            {/* Board connecting lines */}
            {BOARD_SEGMENTS.map(([fromId, toId]) => {
              const a = coordFor(fromId);
              const b = coordFor(toId);
              return (
                <line
                  key={`${fromId}-${toId}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#c9a24b"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeOpacity="0.72"
                />
              );
            })}

            {/* Highlighted active mill line */}
            {Array.isArray(highlightedMill) && highlightedMill.length === 3 && (
              <line
                x1={coordFor(highlightedMill[0]).x}
                y1={coordFor(highlightedMill[0]).y}
                x2={coordFor(highlightedMill[2]).x}
                y2={coordFor(highlightedMill[2]).y}
                stroke="#f0c35e"
                strokeWidth="9"
                strokeLinecap="round"
                strokeOpacity="0.72"
                className="animate-mill-pulse"
              />
            )}

            {/* Hint arrow for movement hints */}
            {hintMove && hintMove.from !== undefined && hintMove.to !== undefined && (
              <line
                x1={coordFor(hintMove.from).x}
                y1={coordFor(hintMove.from).y}
                x2={coordFor(hintMove.to).x}
                y2={coordFor(hintMove.to).y}
                stroke="#f0c35e"
                strokeWidth="5"
                strokeDasharray="10 8"
                strokeLinecap="round"
                strokeOpacity="0.95"
              />
            )}

            {/* Coordinate labels */}
            {showCoords && !compact && (
              <g
                fontSize="15"
                fontFamily="var(--font-jetbrains-mono), monospace"
                fill="#c9a24b"
                fillOpacity="0.58"
                textAnchor="middle"
              >
                {["a", "b", "c", "d", "e", "f", "g"].map((letter, idx) => {
                  const col = flipped ? 6 - idx : idx;
                  return (
                    <text key={`col-${letter}`} x={PAD + col * STEP} y={672}>
                      {letter}
                    </text>
                  );
                })}
                {["7", "6", "5", "4", "3", "2", "1"].map((num, idx) => {
                  const row = flipped ? 6 - idx : idx;
                  return (
                    <text key={`row-${num}`} x={26} y={PAD + row * STEP + 5}>
                      {num}
                    </text>
                  );
                })}
              </g>
            )}

            {/* Last move trail marker */}
            {lastMove && lastMove.from !== undefined && lastMove.to !== undefined && (
              <circle
                cx={coordFor(lastMove.from).x}
                cy={coordFor(lastMove.from).y}
                r="10"
                fill="none"
                stroke="#e9c878"
                strokeWidth="2.5"
                strokeOpacity="0.65"
              />
            )}

            {/* All 24 intersections & pieces */}
            {NODE_XY.map(({ id, label }) => {
              const { x, y } = coordFor(id);
              const occupant = board[id] || null;
              const isSelected = selectedPos === id;
              const isLegal = legalSet.has(id);
              const isCapture = captureSet.has(id);
              const isProtected = protectedSet.has(id);
              const isInMill = millSet.has(id);
              const isLastTarget =
                lastMove &&
                (lastMove.position === id || lastMove.to === id);
              const isHintTarget =
                hintMove &&
                (hintMove.position === id || hintMove.to === id || hintMove.from === id);

              const ariaText = occupant
                ? `${label}: ${occupant} piece${isCapture ? " (capturable)" : ""}${isProtected ? " (protected mill)" : ""}`
                : `${label}: empty${isLegal ? " (legal move)" : ""}`;

              return (
                <g
                  key={id}
                  transform={`translate(${x}, ${y})`}
                  role={interactive ? "button" : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  aria-label={ariaText}
                  onClick={() => handleActivate(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleActivate(id);
                    }
                  }}
                  className={
                    interactive ? "cursor-pointer outline-none focus-visible:opacity-100" : ""
                  }
                >
                  {/* Generous accessible hit target */}
                  <circle r="38" fill="transparent" />

                  {/* Base brass intersection rivet */}
                  <circle
                    r={occupant ? 7 : 6.5}
                    fill="#c9a24b"
                    fillOpacity="0.88"
                    stroke="#183124"
                    strokeWidth="2"
                  />

                  {/* Legal empty target marker */}
                  {!occupant && isLegal && (
                    <g>
                      <circle
                        r="18"
                        fill={isHintTarget ? "#f0c35e" : "#c9a24b"}
                        fillOpacity={isHintTarget ? 0.35 : 0.22}
                        stroke={isHintTarget ? "#f0c35e" : "#e8d29c"}
                        strokeWidth={isHintTarget ? 3.5 : 2.5}
                      />
                      <circle r="6" fill="#fff6de" fillOpacity="0.9" />
                    </g>
                  )}

                  {/* Hint ring for empty node when no legal overlay */}
                  {!occupant && !isLegal && isHintTarget && (
                    <circle
                      r="20"
                      fill="none"
                      stroke="#f0c35e"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                    />
                  )}

                  {/* Piece rendering */}
                  {occupant && (
                    <g
                      filter="url(#pieceShadow)"
                      className="animate-board-pop"
                      style={{
                        transform: isSelected ? "scale(1.1)" : "scale(1)",
                        transition: "transform 160ms cubic-bezier(0.16, 1, 0.3, 1)",
                      }}
                    >
                      {/* Selected or mill halo */}
                      {(isSelected || isInMill || isHintTarget) && (
                        <circle
                          r="30"
                          fill="none"
                          stroke={isSelected ? "#f5cf73" : "#e2b24d"}
                          strokeWidth={isSelected ? "4.5" : "3"}
                          strokeOpacity="0.95"
                          className={isInMill ? "animate-mill-pulse" : undefined}
                        />
                      )}

                      {/* Capturable enemy target ring */}
                      {isCapture && (
                        <circle
                          r="31"
                          fill="#dc2626"
                          fillOpacity="0.22"
                          stroke="#f87171"
                          strokeWidth="3.5"
                          strokeDasharray="7 5"
                          className="animate-capture-ring"
                        />
                      )}

                      {/* Carved piece body */}
                      <circle
                        r="24"
                        fill={
                          occupant === "white"
                            ? "url(#ivoryPiece)"
                            : "url(#basaltPiece)"
                        }
                        stroke={
                          occupant === "white" ? "#9d927b" : "#c9a24b"
                        }
                        strokeWidth={occupant === "white" ? "2" : "2.2"}
                      />

                      {/* Carved inner detail ring */}
                      <circle
                        r="14"
                        fill="none"
                        stroke={
                          occupant === "white" ? "#bfb399" : "#c9a24b"
                        }
                        strokeOpacity={occupant === "white" ? "0.6" : "0.42"}
                        strokeWidth="1.5"
                      />

                      {/* Last move subtle center dot */}
                      {isLastTarget && !isProtected && (
                        <circle
                          r="4.5"
                          fill={occupant === "white" ? "#2a523d" : "#f0c35e"}
                        />
                      )}

                      {/* Protected mill indicator (non-hue-only affordance) */}
                      {isProtected && (
                        <g transform="translate(-8, -8)">
                          <circle cx="8" cy="8" r="10" fill="#183124" fillOpacity="0.88" stroke="#c9a24b" strokeWidth="1.2" />
                          <Shield
                            x="2.5"
                            y="2.5"
                            width="11"
                            height="11"
                            stroke="#f0c35e"
                            strokeWidth="2.2"
                          />
                        </g>
                      )}
                    </g>
                  )}

                  {/* Active player subtle ring on movable pieces in movement phase */}
                  {occupant === currentPlayer && isSelected && (
                    <circle r="33" fill="none" stroke="#fff6de" strokeWidth="1.5" strokeOpacity="0.7" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
