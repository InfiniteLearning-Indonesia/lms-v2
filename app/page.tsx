import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LearningPrograms } from "@/components/public/learning-programs";
import entrance from "@/components/public/page-entrance.module.css";
import { PublicHeader } from "@/components/public/public-header";

export const metadata: Metadata = {
  title: { absolute: "Infinite Learning LMS" },
  description: "Materi, tugas, dan progres kelas di ruang belajar Infinite Learning.",
};

export default async function LandingPage() {
  const t = await getTranslations("public");

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <a href="#landing-content" className="skip-link">{t("skipToContent")}</a>
      <PublicHeader homeLabel={t("nav.home")} />

      <main id="landing-content" tabIndex={-1} className="flex-1">
        <section className="bg-[#24123f] bg-[radial-gradient(ellipse_at_50%_32%,#4d2480_0%,#32185c_48%,#201035_90%)] px-6 py-16 text-center text-white sm:py-24">
          <div className={`${entrance.landing} mx-auto w-full max-w-3xl`}>
            <h1 className="text-balance font-heading text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl lg:text-7xl">
              {t("hero.title")}
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-pretty text-base leading-7 text-white/85 sm:text-lg">
              {t("hero.description")}
            </p>
            <Link
              href="/login"
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 font-heading text-sm font-semibold text-[#35136f] transition-colors hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {t("hero.loginCta")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
        <LearningPrograms />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 text-sm text-muted-foreground sm:px-6">
          <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
          <Link href="/status" className="inline-flex min-h-11 items-center rounded-lg underline-offset-4 hover:underline">
            {t("nav.status")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
