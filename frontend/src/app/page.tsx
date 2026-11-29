import { Suspense } from "react";
import { LedgerLogo } from "@/components/ledger-logo";
import Image from "next/image";
import { IntentLink } from "@/components/intent-link";
import { BUSINESS_MODE } from "@/lib/app-mode";
import Link from "next/link";

import { ApiStatus } from "@/components/api-status";
import { DailyAyah } from "@/components/daily-ayah";
import { LandingRequestDemo } from "@/components/landing-request-demo";
import { TributeCard } from "@/components/tribute-card";
import { VisionCard } from "@/components/vision-card";
import {
  ConceptStep,
  MiniCompanyCache,
  MiniCookie,
  MiniSync,
  MiniValidate,
} from "@/components/concept-visuals";

// Main full-stack skills learned while building this project.
const majorSkills = [
  "Python async",
  "FastAPI",
  "Pydantic v2",
  "PostgreSQL",
  "SQLAlchemy 2",
  "Alembic",
  "JWT & Argon2",
  "Redis",
  "Multi-tenant RBAC",
  "Pytest",
  "TypeScript",
  "Next.js 16",
  "React 19",
  "TanStack Query",
  "Zod forms",
  "Tailwind CSS",
  "Docker & CI",
];

export default function Home() {
  if (BUSINESS_MODE) return <main className="min-h-screen bg-[#f5faff] text-[#082d63]"><nav className="mx-auto flex max-w-6xl items-center justify-between p-6"><div className="flex items-center gap-3"><LedgerLogo /><strong className="text-xl">LedgerLite</strong></div><Link className="font-bold text-[#1267c9]" href="/login">Sign in</Link></nav><section className="mx-auto max-w-6xl px-6 py-20"><p className="font-bold uppercase tracking-widest text-[#1267c9]">Your accounting workspace</p><h1 className="mt-5 max-w-3xl text-4xl font-black sm:text-6xl">Invoices and payments, made clear.</h1><p className="mt-6 max-w-xl text-lg leading-8 text-[#58718c]">Keep customers, invoices and payments organized in one workspace.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/signup" className="rounded-xl bg-[#1267c9] px-6 py-3 font-bold text-white">Create workspace</Link><Link href="/login" className="rounded-xl border-2 border-[#1267c9] px-6 py-3 font-bold text-[#1267c9]">Sign in</Link></div></section></main>;
  return (
    <main className="min-h-screen overflow-hidden bg-[#f5faff] text-[#0b2e59]">
      <section className="relative isolate border-b-4 border-[#ffd65a] bg-linear-to-br from-[#073979] via-[#0e61b8] to-[#082d63] px-5 pb-16 pt-6 text-white sm:px-8 lg:px-12 lg:pb-20">
        <div className="pointer-events-none absolute -right-36 -top-44 -z-10 size-136 rounded-full bg-[#69ccf5]/30 blur-3xl" />
        <div className="pointer-events-none absolute -left-44 top-72 -z-10 size-96 rounded-full bg-[#ffd65a]/20 blur-3xl" />

        <div className="mx-auto mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-white px-4 py-2 shadow-[0_8px_24px_rgba(4,30,68,0.25)] sm:px-6">
          <Image
            src="/logos/pseb-logo.png"
            alt="Pakistan Software Export Board (PSEB) logo"
            width={173}
            height={102}
            className="h-10 w-auto sm:h-12"
            priority
          />
          {/* Phones: the ayah gets its own row under the logos. Large screens: it sits between them. */}
          <div className="order-last min-w-0 grow basis-full border-t border-[#e5eef4] pt-2 lg:order-none lg:flex-1 lg:border-0 lg:pt-0">
            <DailyAyah />
          </div>
          <Image
            src="/logos/moitt-logo.png"
            alt="Ministry of Information Technology & Telecom, Government of Pakistan logo"
            width={164}
            height={136}
            className="h-12 w-auto sm:h-14"
            priority
          />
        </div>

        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-2 rounded-2xl border border-white/25 bg-white/10 px-3 py-3 shadow-xl backdrop-blur sm:px-5">
          <div className="flex items-center gap-3">
            <LedgerLogo />
            <div className="hidden min-[400px]:block">
              <p className="text-lg font-black leading-5 tracking-[-0.02em]">LedgerLite</p>
              <p className="hidden text-xs text-[#cceaff] sm:block">Accounting workspace</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <IntentLink
              href="/notebook"
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#ffd65a] px-3 py-1.5 text-[11px] font-black sm:py-2 sm:text-xs text-[#082d63] shadow-[0_3px_0_#be850b] transition hover:-translate-y-0.5"
            >
              <span aria-hidden>📓</span> Notebook
            </IntentLink>
            <Suspense fallback={<StatusFallback />}>
              <ApiStatus />
            </Suspense>
          </div>
        </nav>

        <VisionCard />

        <div className="mx-auto grid grid-cols-1 gap-12 pb-4 pt-10 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr] [&>*]:min-w-0 lg:items-end lg:pt-28">
          <div>
            <p className="mb-5 inline-flex rounded-md bg-[#ffd65a] px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#082d63]">
              My LedgerLite Journey
            </p>
            <h1 className="max-w-4xl text-[2.6rem] font-black leading-[0.98] tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl">
              Clear accounts.
              <span className="block text-[#ffd65a]">Calmer decisions.</span>
            </h1>
            <p className="mt-7 hidden max-w-2xl text-base leading-7 text-[#d7edff] sm:block sm:text-xl sm:leading-8">
              A multi-tenant workspace for customers, invoices, payments, and the
              complete story behind every balance.
            </p>


            <div className="mt-8 flex flex-wrap gap-3">
              <IntentLink href="/login" className="rounded-xl bg-[#ffd65a] px-5 py-3 font-black text-[#082d63] shadow-[0_4px_0_#be850b]">
                Sign in
              </IntentLink>
              <IntentLink href="/signup" className="rounded-xl border-2 border-white/60 bg-white/10 px-5 py-3 font-black text-white">
                Create workspace
              </IntentLink>
            </div>
          </div>

          <div className="rounded-4xl border-2 border-white/30 bg-white/10 p-4 text-white shadow-[0_14px_0_rgba(4,30,68,0.2)] backdrop-blur sm:p-8">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#ffd65a]">
              Request journey
            </p>
            <div className="mt-5 grid gap-3">
              <ConceptStep number="1" title="Validate input" caption="Zod schema">
                <MiniValidate />
              </ConceptStep>
              <ConceptStep number="2" title="Protect session" caption="HttpOnly cookies">
                <MiniCookie />
              </ConceptStep>
              <ConceptStep number="3" title="Load tenant data" caption="Per company">
                <MiniCompanyCache />
              </ConceptStep>
              <ConceptStep number="4" title="Synchronize UI" caption="TanStack Query">
                <MiniSync />
              </ConceptStep>
            </div>
          </div>
        </div>
      </section>

      <section className="flex items-center border-b-4 border-[#ffd65a] bg-white px-5 py-16 sm:px-8 lg:min-h-[44rem] lg:px-12 lg:py-20">
        <div className="mx-auto grid w-full gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="inline-flex rounded-md bg-[#e8f8dc] px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#159447]">
              With gratitude
            </p>
            <h2 className="mt-4 text-3xl font-black tracking-[-0.045em] text-[#082d63] sm:text-5xl">
              I am very thankful to you.
            </h2>
            <p className="mt-4 text-base leading-7 text-[#58718c] sm:hidden">
              Heartfelt thanks to MoITT, PSEB and COMSTECH for this internship.
              Now learning AI &amp; ML in{" "}
              <strong className="whitespace-nowrap rounded bg-[#ffd65a] px-1 font-black text-[#082d63]">
                PSEB&apos;s bootcamp
              </strong>
              .
            </p>
            <p className="mt-6 hidden max-w-2xl text-base leading-7 text-[#58718c] sm:block sm:text-lg sm:leading-8">
              My heartfelt thanks to the Ministry of IT &amp; Telecom, the
              Pakistan Software Export Board (PSEB) and COMSTECH for this
              internship. Building
              LedgerLite taught me 50 topics across the full stack, from FastAPI,
              PostgreSQL and secure authentication to Next.js, React and
              deployment. Thank you for the guidance, the opportunity and the
              trust that made this journey possible.
            </p>
            <p className="mt-4 hidden max-w-2xl text-base leading-7 text-[#58718c] sm:block sm:text-lg sm:leading-8">
              The learning continues: I am now building new skills in AI and
              Machine Learning through{" "}
              <strong className="whitespace-nowrap rounded bg-[#ffd65a] px-1 font-black text-[#082d63]">
                PSEB&apos;s three-month bootcamp
              </strong>
              . PSEB has
              proved truly valuable for my growth.
            </p>
          </div>

          <TributeCard />
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="mx-auto">
          <div className="max-w-2xl">
            <p className="inline-flex rounded-md bg-[#ffd65a] px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#082d63]">
              50 topics
            </p>
            <h2 className="mt-4 text-3xl font-black tracking-[-0.04em] text-[#082d63] sm:text-4xl">
              Full-stack skills I learned in this project.
            </h2>
          </div>

          <ul className="mt-6 flex flex-wrap gap-2 sm:mt-10 sm:gap-3">
            {majorSkills.map((skill) => (
              <li
                key={skill}
                className="rounded-full border-2 border-[#83cff4] bg-white px-3 py-1.5 text-xs font-black sm:px-4 sm:py-2 sm:text-sm text-[#082d63] shadow-[0_4px_0_rgba(8,45,99,0.07)] transition hover:-translate-y-0.5 hover:border-[#1267c9]"
              >
                {skill}
              </li>
            ))}
          </ul>

          <div className="mt-14 sm:mt-20">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
              <div>
                <p className="inline-flex rounded-md bg-[#ffe3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#a3234c]">
                  How a request travels
                </p>
                <h2 className="mt-4 text-3xl font-black tracking-[-0.04em] text-[#082d63] sm:text-4xl">
                  From a click in the browser to the database, and back.
                </h2>
                <p className="mt-4 hidden text-lg leading-8 text-[#58718c] sm:block">
                  When I started, the hardest question for me was simple: how
                  does one click actually reach the server? LedgerLite answers it
                  visually. Every request passes through four layers, each with
                  one clear job, and inside the app the request animation shows
                  the real steps and timings of every call.
                </p>
              </div>

              <div className="hidden gap-3 sm:grid sm:grid-cols-2">
                <div className="rounded-2xl border-2 border-[#83cff4] bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-[#1267c9]">
                    For beginners
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[#58718c]">
                    The full path of a request, client to database, and why each
                    step exists.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#83cff4] bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-[#159447]">
                    For seniors
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[#58718c]">
                    BFF auth, refresh rotation, tenant isolation and cache
                    invalidation in one real codebase.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <LandingRequestDemo />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatusFallback() {
  return (
    <span className="rounded-full bg-white/15 px-3 py-2 text-xs font-bold text-white">
      Checking API…
    </span>
  );
}

