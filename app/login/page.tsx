import Image from "next/image";
import Link from "next/link";
import { AlertCircle, ArrowLeft, KeyRound, Lock, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import entrance from "@/components/public/page-entrance.module.css";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const t = useTranslations("login");
  const previewEnabled = process.env.NODE_ENV === "development" && process.env.LMS_DEV_PREVIEW === "true";

  return (
    <main className="grid min-h-svh font-sans selection:bg-brand-purple/20 selection:text-brand-purple lg:grid-cols-2">
      <section
        aria-label="Infinite Learning"
        className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#12082b] via-brand-purple to-[#381a7d] p-12 text-white lg:flex"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 size-80 rounded-full bg-brand-yellow/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 size-80 rounded-full bg-brand-purple/40 blur-3xl" />

        <div className="relative z-10">
          <Link href="/" className="inline-block transition-transform hover:scale-105">
            <Image src="/logo-white.png" alt="Infinite Learning" width={180} height={32} className="h-7 w-auto" priority />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white md:text-4xl">
            {t("brandHeadline")}
          </h2>
          <p className="text-xs leading-relaxed text-white/80 md:text-sm">{t("brandDescription")}</p>
          <div className="space-y-2.5 border-t border-white/15 pt-4 text-xs font-medium text-white/90">
            <Benefit>{t("benefitMaterials")}</Benefit>
            <Benefit>{t("benefitAssessment")}</Benefit>
          </div>
        </div>

        <p className="relative z-10 pt-6 text-xs text-white/50">
          &copy; {new Date().getFullYear()} {t("copyright")}
        </p>
      </section>

      <section className="relative flex items-center justify-center bg-background p-6 sm:p-12">
        <div className="absolute right-6 top-6">
          <ThemeToggle />
        </div>

        <div className={`${entrance.login} w-full max-w-sm`}>
          <Link href="/" className="mb-8 flex items-center gap-2 text-foreground sm:mb-10 lg:hidden">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="text-sm font-medium">{t("back")}</span>
          </Link>

          <div className="mb-5 sm:mb-6">
            <div className="mb-6 flex items-center lg:hidden">
              <Image src="/logo-black.png" alt="Infinite Learning" width={180} height={32} className="h-7 w-auto dark:hidden" priority />
              <Image src="/logo-white.png" alt="Infinite Learning" width={180} height={32} className="hidden h-7 w-auto dark:block" priority />
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("intro")}</p>
          </div>

          <aside
            id="login-integration-note"
            aria-labelledby="login-integration-title"
            className="mb-5 flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <div>
              <h2 id="login-integration-title" className="font-heading text-sm font-semibold">
                {t("integrationTitle")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("integrationBody")}</p>
            </div>
          </aside>

          <form aria-label={t("passwordMethod")} className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-foreground">{t("email")}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
                <Input id="email" name="email" type="email" autoComplete="username" disabled placeholder={t("emailPlaceholder")} className="h-11 pl-9 text-sm" aria-describedby="login-integration-note" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-foreground">{t("password")}</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
                <Input id="password" name="password" type="password" autoComplete="current-password" disabled className="h-11 pl-9 text-sm" aria-describedby="login-integration-note" />
              </div>
            </div>

            <Button
              type="submit"
              disabled
              aria-describedby="login-integration-note"
              className="mt-1 h-11 w-full bg-brand-purple font-heading text-sm font-bold text-white shadow-sm hover:bg-brand-purple-hover"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              {t("continue")}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            {t("or")}
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled
            aria-describedby="login-integration-note"
            className="h-11 w-full gap-2.5 font-heading text-sm font-semibold disabled:text-muted-foreground disabled:opacity-100"
          >
            <Image src="/google-g.png" alt="" width={18} height={18} className="size-[18px] object-contain" unoptimized />
            {t("continueWithGoogle")}
          </Button>

          {previewEnabled ? (
            <div className="mt-3 rounded-xl border border-dashed border-brand-purple/30 p-3 text-center">
              <p className="text-[11px] leading-relaxed text-muted-foreground">{t("previewWarning")}</p>
              <Link href="/app" className="mt-2 inline-flex h-9 items-center justify-center rounded-lg bg-foreground px-4 font-heading text-xs font-bold text-background transition-opacity hover:opacity-85">
                {t("openPreview")}
              </Link>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col items-center gap-2 border-t border-border pt-4 text-center">
            <p className="text-[11px] leading-relaxed text-muted-foreground">{t("registeredHint")}</p>
            <Link href="/status" className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground underline transition-colors hover:text-brand-purple">
              {t("serviceStatus")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function Benefit({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="size-1.5 rounded-full bg-brand-yellow" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
