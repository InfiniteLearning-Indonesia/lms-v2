import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Clock3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/public/public-header";

export const metadata: Metadata = {
  title: "Status Layanan",
  description: "Informasi akses Infinite Learning LMS.",
};

export default async function StatusPage() {
  const t = await getTranslations("public");

  return (
    <div className="min-h-svh bg-muted/20">
      <a href="#status-content" className="skip-link">{t("skipToContent")}</a>
      <PublicHeader homeLabel={t("nav.home")} navigationLabel={t("nav.label")} loginLabel={t("nav.login")} />

      <main id="status-content" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("status.back")}
        </Link>

        <h1 className="mt-5 font-heading text-3xl font-bold tracking-tight sm:text-4xl">{t("status.title")}</h1>

        <section aria-labelledby="login-status-title" className="mt-6 flex gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <Clock3 className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="login-status-title" className="font-heading font-semibold">{t("status.loginTitle")}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("status.loginDescription")}</p>
          </div>
        </section>

        <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("status.note")}</p>
      </main>
    </div>
  );
}
