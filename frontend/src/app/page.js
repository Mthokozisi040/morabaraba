"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Cpu, Puzzle, Users } from "lucide-react";
import AlignItShell from "../components/AlignItShell";

export default function HomePage() {
  return (
    <AlignItShell>
      {/* Hero 2-column split */}
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-7 sm:px-5 sm:pb-12 sm:pt-10 lg:px-8 lg:pb-16 lg:pt-14">
        <div className="grid items-stretch gap-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
          <div className="flex min-w-0 flex-col justify-center">
            <p className="mb-3 text-xs font-semibold text-[#9e761e] sm:text-sm">
              Morabaraba. Connect. Strategize. Conquer.
            </p>
            <h1 className="max-w-xl font-[family-name:var(--font-plus-jakarta)] text-3xl font-bold leading-[1.12] tracking-tight text-[#151515] sm:text-5xl lg:text-[3.5rem] [text-wrap:balance]">
              Play the classic African strategy board online.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-[#5f5f59] sm:mt-5 sm:text-base sm:leading-7">
              Challenge six levels of AI right away with no account required, or
              sign in to compete in real-time rated matches, puzzles, clubs, and
              tournaments.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/play"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#244634] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1b3628]"
              >
                Play computer
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/lobby"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white px-6 py-3 text-sm font-semibold text-[#151515] transition-colors hover:bg-[#fafaf7]"
              >
                Online multiplayer
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5f5f59]">
              <span>24 intersections</span>
              <span aria-hidden="true">·</span>
              <span>20 authentic mills with diagonals</span>
              <span aria-hidden="true">·</span>
              <span>No signup for AI practice</span>
            </div>
          </div>

          <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-[#e2e2da] bg-[#214231] lg:min-h-[420px]">
            <img
              src="/images/alignit_board_editorial.jpg"
              alt="Handcrafted wooden and brass Morabaraba board with ivory and basalt stones"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11241a]/85 via-[#11241a]/15 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
              <p className="text-xs font-medium text-[#e9c878]">
                Instant guest play
              </p>
              <p className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-lg font-semibold">
                Test openings against Beginner through Master AI.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column feature strip below hero */}
        <div className="mt-12 grid gap-4 border-t border-[#e2e2da] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureLink
            href="/play"
            icon={Cpu}
            title="Play Computer"
            meta="No account needed"
            description="Six Minimax alpha-beta AI tiers with hints, undo, and local replays."
          />
          <FeatureLink
            href="/lobby"
            icon={Users}
            title="Online Lobby"
            meta="Account required"
            description="Quick matchmaking, friend challenges, rated games, and live Socket.IO play."
          />
          <FeatureLink
            href="/puzzles"
            icon={Puzzle}
            title="Tactical Puzzles"
            meta="Daily drills"
            description="Spot diagonal mills, protected captures, and endgame flying escapes."
          />
          <FeatureLink
            href="/learn"
            icon={BookOpen}
            title="Learn Rules"
            meta="Interactive guide"
            description="Master placement, movement, capturing, flying, and double-mill forks."
          />
        </div>
      </section>

      {/* Secondary Heritage & Community Section */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-5 sm:py-10 lg:px-8">
        <div className="grid items-center gap-6 rounded-2xl border border-[#e2e2da] bg-white p-5 sm:gap-8 sm:p-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-12 lg:p-10">
          <div className="min-w-0 overflow-hidden rounded-xl bg-[#214231]">
            <img
              src="/images/alignit_pieces_detail.jpg"
              alt="Top-down view of ivory alabaster and basalt obsidian Morabaraba stones on green felt"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              Traditional gameplay, modern platform
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl [text-wrap:balance]">
              Built for both first-time learners and tournament veterans.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5f5f59]">
              Every intersection, diagonal ray, protected mill, and flying rule
              is validated deterministically by the Align It engine. Track your
              climb on the rankings board, join regional clubs, enter Swiss and
              arena tournaments, and replay past matches move by move.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-sm font-semibold">
              <Link
                href="/leaderboards"
                className="text-[#244634] underline decoration-[#c9a24b] underline-offset-4 hover:text-[#151515]"
              >
                Explore rankings & clubs
              </Link>
              <Link
                href="/learn"
                className="text-[#5f5f59] hover:text-[#151515]"
              >
                Read the Morabaraba guide
              </Link>
            </div>
          </div>
        </div>
      </section>
    </AlignItShell>
  );
}

function FeatureLink({ href, icon: Icon, title, meta, description }) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between rounded-xl border border-[#e2e2da] bg-white p-5 transition-colors hover:border-[#c9a24b]"
    >
      <div>
        <div className="mb-4 flex items-center justify-between text-[#244634]">
          <Icon size={20} />
          <ArrowRight
            size={16}
            className="text-[#8a8a82] transition-transform group-hover:translate-x-1 group-hover:text-[#244634]"
          />
        </div>
        <h3 className="font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
          {title}
        </h3>
        <p className="mt-1 text-xs font-medium text-[#9e761e]">{meta}</p>
        <p className="mt-2.5 text-sm leading-5 text-[#5f5f59]">{description}</p>
      </div>
    </Link>
  );
}