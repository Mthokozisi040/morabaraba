"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Shield, Compass, Sparkles } from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import AdSlot from "../../components/AdSlot";
import MorabarabaBoard from "../../components/MorabarabaBoard";

const DIAGRAMS = {
  diagonal: {
    board: { 0: "white", 8: "white", 16: "white", 2: "black", 10: "black" },
    highlightedMill: [0, 8, 16],
  },
  protected: {
    board: {
      8: "black",
      9: "black",
      10: "black",
      12: "black",
      0: "white",
      1: "white",
      2: "white",
    },
    protectedPositions: [8, 9, 10],
    captureTargets: [12],
    highlightedMill: [0, 1, 2],
  },
  flying: {
    board: {
      1: "white",
      9: "white",
      6: "white",
      12: "black",
      13: "black",
      19: "black",
      20: "black",
    },
    hintMove: { from: 6, to: 17 },
    legalTargets: [17],
  },
  doubleMill: {
    board: {
      0: "white",
      1: "white",
      2: "white",
      3: "white",
      10: "white",
      18: "white",
      16: "black",
      22: "black",
      14: "black",
      6: "black",
    },
    highlightedMill: [0, 1, 2],
    hintMove: { from: 2, to: 3 },
  },
};

export default function LearnPage() {
  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Hero Header */}
        <div className="animate-enter border-b border-[#e2e2da] pb-6">
          <p className="text-xs font-semibold text-[#9e761e]">
            Rules & strategy guide
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
            Master the art of Morabaraba
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5f5f59] sm:text-base">
            Morabaraba is a traditional Southern African strategy game played on three concentric squares with 24 intersections and 12 pieces per player. Form rows of three — called mills — to capture your opponent&apos;s stones and control the board.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/play"
              className="inline-flex items-center gap-2 rounded-lg bg-[#244634] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3829]"
            >
              Practice vs computer
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/puzzles"
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6d6cd] bg-white px-5 py-2.5 text-sm font-semibold text-[#151515] transition-colors hover:bg-[#fafaf7]"
            >
              Try tactical puzzles
            </Link>
          </div>
        </div>

        {/* Core 3 phases summary */}
        <section className="mt-10 grid gap-8 md:grid-cols-3">
          <div className="border-t border-[#244634] pt-4">
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold text-[#9e761e]">
              Phase 01
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Placement
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5f5f59]">
              Players alternate placing their 12 stones (White/ivory first) on any empty intersection. Claiming corner junctions opens both edge and diagonal threats immediately.
            </p>
          </div>
          <div className="border-t border-[#244634] pt-4">
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold text-[#9e761e]">
              Phase 02
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Movement
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5f5f59]">
              Once all 24 stones have been placed, players slide one stone per turn along a connected line to an adjacent empty intersection, building and reopening mills.
            </p>
          </div>
          <div className="border-t border-[#244634] pt-4">
            <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold text-[#9e761e]">
              Phase 03
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Flying
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5f5f59]">
              When a player is reduced to exactly 3 stones after placement ends, their pieces may &ldquo;fly&rdquo; to any empty intersection on the board — enabling dramatic escapes and sudden counter-mills.
            </p>
          </div>
        </section>

        {/* Responsive in-content advertisement between rules sections */}
        <div className="mt-10 sm:mt-12">
          <AdSlot placement="learn" />
        </div>

        {/* Illustrated Lessons */}
        <section className="mt-10 space-y-14 sm:mt-12">
          {/* Lesson 1 */}
          <div className="grid items-center gap-6 border-t border-[#e2e2da] pt-8 sm:gap-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#244634]">
                <Compass size={16} />
                Authentic board geometry
              </div>
              <h2 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold text-[#151515]">
                The 4 corner diagonal mills
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5f5f59]">
                Unlike Nine Men&apos;s Morris, Morabaraba connects the corners of the outer, middle, and inner squares with four diagonal lines. This creates <strong className="text-[#151515]">20 total mills</strong> instead of 16, making corner control vital from move one.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#5f5f59]">
                <li>Top-left ray: <span className="font-[family-name:var(--font-jetbrains-mono)] text-[#151515]">a7 — b6 — c5</span></li>
                <li>Top-right ray: <span className="font-[family-name:var(--font-jetbrains-mono)] text-[#151515]">g7 — f6 — e5</span></li>
                <li>Bottom-right ray: <span className="font-[family-name:var(--font-jetbrains-mono)] text-[#151515]">g1 — f2 — e3</span></li>
                <li>Bottom-left ray: <span className="font-[family-name:var(--font-jetbrains-mono)] text-[#151515]">a1 — b2 — c3</span></li>
              </ul>
            </div>
            <div className="min-w-0">
              <MorabarabaBoard
                board={DIAGRAMS.diagonal.board}
                highlightedMill={DIAGRAMS.diagonal.highlightedMill}
                interactive={false}
                showCoords={false}
                compact
              />
              <p className="mt-2 text-center text-xs text-[#5f5f59]">
                White completes the a7–b6–c5 diagonal mill.
              </p>
            </div>
          </div>

          {/* Lesson 2 */}
          <div className="grid items-center gap-6 border-t border-[#e2e2da] pt-8 sm:gap-8 sm:pt-10 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
            <div className="order-2 min-w-0 lg:order-1">
              <MorabarabaBoard
                board={DIAGRAMS.protected.board}
                protectedPositions={DIAGRAMS.protected.protectedPositions}
                captureTargets={DIAGRAMS.protected.captureTargets}
                highlightedMill={DIAGRAMS.protected.highlightedMill}
                interactive={false}
                showCoords={false}
                compact
              />
              <p className="mt-2 text-center text-xs text-[#5f5f59]">
                Black&apos;s mill carries a shield; only the loose stone is capturable.
              </p>
            </div>
            <div className="order-1 min-w-0 lg:order-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#244634]">
                <Shield size={16} />
                Capturing rules
              </div>
              <h2 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold text-[#151515]">
                Protected pieces in mills
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5f5f59]">
                Whenever you form a mill, you must immediately remove one opponent stone. However, stones that belong to an active opponent mill are <strong className="text-[#151515]">protected</strong> and cannot be captured as long as the opponent has at least one loose stone outside a mill.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#5f5f59]">
                If <em>all</em> remaining opponent stones sit inside mills, protection lifts and you may capture any one of them.
              </p>
            </div>
          </div>

          {/* Lesson 3 */}
          <div className="grid items-center gap-6 border-t border-[#e2e2da] pt-8 sm:gap-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#244634]">
                <Sparkles size={16} />
                Endgame mastery
              </div>
              <h2 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold text-[#151515]">
                Flying tactics & double mills
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5f5f59]">
                A <strong className="text-[#151515]">double mill</strong> (also called a sliding mill) links two three-in-a-row alignments so that moving a single piece opens one mill and closes the other — winning a stone every turn until victory.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#5f5f59]">
                When reduced to three stones, leverage <strong className="text-[#151515]">flying</strong> to disrupt your opponent&apos;s setups before they close a fork.
              </p>
            </div>
            <div className="min-w-0">
              <MorabarabaBoard
                board={DIAGRAMS.flying.board}
                hintMove={DIAGRAMS.flying.hintMove}
                legalTargets={DIAGRAMS.flying.legalTargets}
                interactive={false}
                showCoords={false}
                compact
              />
              <p className="mt-2 text-center text-xs text-[#5f5f59]">
                With 3 stones left, White flies across the board to form a mill.
              </p>
            </div>
          </div>
        </section>

        {/* Win & Draw Conditions */}
        <section className="mt-10 rounded-2xl border border-[#e2e2da] bg-white p-5 sm:mt-14 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9e761e]">
            <BookOpen size={16} />
            Victory & draws
          </div>
          <h2 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold text-[#151515]">
            How a match ends
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-[#151515]">You win when</h3>
              <ul className="mt-2 space-y-2 text-sm text-[#5f5f59]">
                <li>Your opponent drops to <strong className="text-[#151515]">2 stones</strong> after placement completes.</li>
                <li>Your opponent has <strong className="text-[#151515]">no legal moves</strong> remaining on their turn.</li>
                <li>Your opponent resigns or runs out of time in an online match.</li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#151515]">A draw is declared when</h3>
              <ul className="mt-2 space-y-2 text-sm text-[#5f5f59]">
                <li>The exact same board position occurs <strong className="text-[#151515]">three times</strong> (threefold repetition).</li>
                <li><strong className="text-[#151515]">40 consecutive half-moves</strong> pass without a capture during movement.</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </AlignItShell>
  );
}
