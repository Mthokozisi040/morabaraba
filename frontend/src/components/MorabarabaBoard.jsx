"use client";

import React, { useMemo, useState } from "react";
import { Shield } from "lucide-react";
import { POSITION_COORDS } from "morabaraba-game-engine";

// SVG geometry mapped on a crisp 700x700 coordinate grid (padding 58, step 97.33 for spacious intersections)
const PAD = 58;
const STEP = 584 / 6;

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
  fitViewport = false,
  maxWidthClass = "",
  onNodeClick,
}) {
  const [hoveredPos, setHoveredPos] = useState(null);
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
        maxWidthClass
          ? maxWidthClass
          : compact
          ? "max-w-[380px]"
          : fitViewport
          ? "max-w-[min(580px,100%)] lg:max-w-[min(640px,100%,max(480px,calc(100dvh-96px)))]"
          : "max-w-[min(600px,100%)]"
      }`}
    >
      <div className="relative overflow-hidden rounded-xl bg-[#214231] p-1.5 shadow-[0_14px_34px_rgba(21,21,21,0.16)] sm:rounded-2xl sm:p-2">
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
              <marker
                id="lastMoveArrow"
                viewBox="0 0 12 12"
                refX="8"
                refY="6"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 1 1 L 11 6 L 1 11 z" fill="#5eead4" />
              </marker>
            </defs>

            {/* Subtle felt inner ring decoration */}
            <rect
              x="22"
              y="22"
              width="656"
              height="656"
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
                fontSize="16"
                fontWeight="600"
                fontFamily="var(--font-jetbrains-mono), monospace"
                fill="#c9a24b"
                fillOpacity="0.68"
                textAnchor="middle"
              >
                {["a", "b", "c", "d", "e", "f", "g"].map((letter, idx) => {
                  const col = flipped ? 6 - idx : idx;
                  return (
                    <text key={`col-${letter}`} x={PAD + col * STEP} y={678}>
                      {letter}
                    </text>
                  );
                })}
                {["7", "6", "5", "4", "3", "2", "1"].map((num, idx) => {
                  const row = flipped ? 6 - idx : idx;
                  return (
                    <text key={`row-${num}`} x={20} y={PAD + row * STEP + 5}>
                      {num}
                    </text>
                  );
                })}
              </g>
            )}

            {/* Last move trail: origin marker & directional arrow */}
            {lastMove && lastMove.from !== undefined && lastMove.to !== undefined && (() => {
              const fromPt = coordFor(lastMove.from);
              const toPt = coordFor(lastMove.to);
              const dx = toPt.x - fromPt.x;
              const dy = toPt.y - fromPt.y;
              const dist = Math.hypot(dx, dy) || 1;
              const ux = dx / dist;
              const uy = dy / dist;
              const startX = fromPt.x + ux * 16;
              const startY = fromPt.y + uy * 16;
              const endX = toPt.x - ux * 34;
              const endY = toPt.y - uy * 34;
              return (
                <g key={`trail-${lastMove.moveNumber ?? lastMove.to}`}>
                  <line
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    stroke="#11241a"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeOpacity="0.6"
                  />
                  <line
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    stroke="#5eead4"
                    strokeWidth="5"
                    strokeDasharray={lastMove.flying ? "10 7" : undefined}
                    strokeLinecap="round"
                    markerEnd="url(#lastMoveArrow)"
                  />
                  <circle
                    cx={fromPt.x}
                    cy={fromPt.y}
                    r="16"
                    fill="#5eead4"
                    fillOpacity="0.16"
                    stroke="#5eead4"
                    strokeWidth="2.8"
                    strokeDasharray="5 4"
                  />
                  <circle cx={fromPt.x} cy={fromPt.y} r="4.5" fill="#5eead4" />
                </g>
              );
            })()}

            {/* Last capture burst marker on the removed piece intersection */}
            {lastMove &&
              lastMove.type === "CAPTURE" &&
              lastMove.position !== undefined &&
              (() => {
                const capPt = coordFor(lastMove.position);
                const capLabel = POSITION_COORDS[lastMove.position]?.label || "";
                const tagY = capPt.y < 110 ? 36 : -36;
                return (
                  <g
                    key={`capture-${lastMove.moveNumber ?? lastMove.position}`}
                    transform={`translate(${capPt.x}, ${capPt.y})`}
                    className="animate-capture-burst pointer-events-none"
                  >
                    <circle
                      r="22"
                      fill="#dc2626"
                      fillOpacity="0.24"
                      stroke="#f87171"
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                    />
                    <line x1="-10" y1="-10" x2="10" y2="10" stroke="#fecaca" strokeWidth="4" strokeLinecap="round" />
                    <line x1="10" y1="-10" x2="-10" y2="10" stroke="#fecaca" strokeWidth="4" strokeLinecap="round" />
                    {capLabel && !compact && (
                      <g transform={`translate(0, ${tagY})`}>
                        <rect x="-24" y="-11" width="48" height="20" rx="6" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="1.2" />
                        <text
                          y="3"
                          fontSize="11.5"
                          fontWeight="700"
                          fontFamily="var(--font-jetbrains-mono), monospace"
                          fill="#fef2f2"
                          textAnchor="middle"
                        >
                          ×{capLabel}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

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

              const isHovered = interactive && hoveredPos === id;
              const isActionableHover =
                isHovered &&
                (isLegal ||
                  isCapture ||
                  (occupant === currentPlayer && !captureSet.size));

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
                  onPointerEnter={() => interactive && setHoveredPos(id)}
                  onPointerLeave={() => interactive && setHoveredPos((curr) => (curr === id ? null : curr))}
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
                  {/* Generous non-overlapping accessible hit target (92px diameter vs 97.3px spacing) */}
                  <circle r="46" fill="transparent" />

                  {/* Hover ring feedback so player confirms exact intersection before clicking */}
                  {isActionableHover && !occupant && (
                    <circle
                      r="25"
                      fill="#f0c35e"
                      fillOpacity="0.22"
                      stroke="#f5cf73"
                      strokeWidth="3"
                      className="pointer-events-none"
                    />
                  )}
                  {isActionableHover && occupant && (
                    <circle
                      r="34"
                      fill="none"
                      stroke={isCapture ? "#fca5a5" : "#f5cf73"}
                      strokeWidth="3"
                      strokeOpacity="0.88"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Base brass intersection rivet */}
                  <circle
                    r={occupant ? 7.5 : 7}
                    fill="#c9a24b"
                    fillOpacity="0.9"
                    stroke="#183124"
                    strokeWidth="2"
                  />

                  {/* Legal empty target marker */}
                  {!occupant && isLegal && (
                    <g className="pointer-events-none">
                      <circle
                        r={isHovered ? "21" : "19"}
                        fill={isHintTarget || isHovered ? "#f0c35e" : "#c9a24b"}
                        fillOpacity={isHintTarget || isHovered ? 0.38 : 0.24}
                        stroke={isHintTarget || isHovered ? "#f5cf73" : "#e8d29c"}
                        strokeWidth={isHintTarget || isHovered ? 3.5 : 2.5}
                      />
                      <circle r="6.5" fill="#fff6de" fillOpacity="0.94" />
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
                      {/* Animated beacon ring for last placed/moved piece */}
                      {isLastTarget && (
                        <g key={`ping-${lastMove?.moveNumber ?? id}`} className="pointer-events-none">
                          <circle
                            r="29"
                            fill="none"
                            stroke="#5eead4"
                            strokeWidth="3.5"
                            className="animate-last-move-ping"
                          />
                          <circle
                            r="28.5"
                            fill="none"
                            stroke="#0f2920"
                            strokeWidth="5.5"
                            strokeOpacity="0.7"
                          />
                          <circle
                            r="28.5"
                            fill="none"
                            stroke="#5eead4"
                            strokeWidth="3"
                          />
                        </g>
                      )}

                      {/* Selected or mill halo */}
                      {(isSelected || isInMill || isHintTarget) && (
                        <circle
                          r={isLastTarget ? "34" : "30"}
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
                        r="25.5"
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

                      {/* Last move crisp center marker */}
                      {isLastTarget && !isProtected && (
                        <circle
                          r="5.5"
                          fill="#2dd4bf"
                          stroke={occupant === "white" ? "#134e4a" : "#0f172a"}
                          strokeWidth="1.8"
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

                  {/* Compact coordinate badge on the last placed/moved piece */}
                  {occupant && isLastTarget && !compact && (
                    <g
                      transform={`translate(0, ${y < 110 ? 40 : -40})`}
                      className="pointer-events-none"
                    >
                      <rect
                        x="-21"
                        y="-10"
                        width="42"
                        height="19"
                        rx="6"
                        fill="#102921"
                        stroke="#5eead4"
                        strokeWidth="1.3"
                      />
                      <text
                        y="3.5"
                        fontSize="11.5"
                        fontWeight="700"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                        fill="#99f6e4"
                        textAnchor="middle"
                      >
                        {label}
                      </text>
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
