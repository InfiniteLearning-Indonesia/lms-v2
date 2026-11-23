/// <reference types="react/canary" />

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Beaker, CalendarCheck, ChartNoAxesCombined, ClipboardCheck, DatabaseZap, FileBadge, GraduationCap, Home, Menu, NotebookPen, School, ScrollText, Search, Settings, UserRoundCog, Users, X } from "lucide-react";
import { Suspense, useState, ViewTransition } from "react";
import { LoadingState } from "@/components/ui-v3/states";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useClassContext } from "@/features/workspace/context";
import { allowedClassNavigation, type ClassNavKey } from "@/features/workspace/navigation";
import { useActorSession } from "@/lib/auth/provider";

const icons: Record<ClassNavKey, typeof Home> = {
  overview: Home,
  people: Users,
  submissions: ClipboardCheck,
  gradebook: GraduationCap,
  attendance: CalendarCheck,
  logbook: NotebookPen,
  credentials: FileBadge,
  settings: Settings,
};

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { actor } = useActorSession();
  const { activeClass, classId } = useClassContext();
  const classItems = activeClass
    ? allowedClassNavigation(activeClass.capabilities).map((item) => ({ href: `/app/classes/${activeClass.id}${item.suffix}`, label: t(item.key), icon: icons[item.key], exact: item.suffix === "" }))
    : [];
  const siteAdmin = Boolean(actor.site_capabilities?.includes("site.admin"));
  const items = classId
    ? classItems
    : [
        { href: "/app", label: t("workspace"), icon: Home, exact: true },
        ...(siteAdmin ? [
          { href: "/app/admin/classes", label: t("adminClasses"), icon: School, exact: true },
          { href: "/app/admin/users", label: t("adminUsers"), icon: UserRoundCog, exact: true },
          { href: "/app/admin/reports", label: t("adminReports"), icon: ChartNoAxesCombined, exact: true },
          { href: "/app/admin/audit", label: t("adminAudit"), icon: ScrollText, exact: true },
          { href: "/app/admin/migrations", label: t("adminMigrations"), icon: DatabaseZap, exact: true },
        ] : []),
      ];

  return (
    <nav aria-label="Navigasi workspace" className="grid gap-1">
      {items.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
            <Icon className="size-4" aria-hidden="true" />{label}
          </Link>
        );
      })}
    </nav>
  );
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("workspace");
  const { actor, previewMode } = useActorSession();
  const { activeClass, classId } = useClassContext();
  const displayName = actor.display_name ?? t("actorFallback");
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const focusedLearning = isFocusedLearningPath(pathname, classId);
  const learningEditor = isLearningEditorPath(pathname, classId);

  return (
    <div className="min-h-screen bg-muted/20">
      {!focusedLearning ? <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-background p-5 lg:block"><Brand /><WorkspaceContextControl id="class-search-desktop" /><Navigation /></aside> : null}
      <div className={focusedLearning ? undefined : "lg:pl-64"}>
        {focusedLearning && classId ? (
          <FocusedLearningHeader classId={classId} className={activeClass?.name} editor={learningEditor} />
        ) : (
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger render={<Button variant="outline" size="icon" className="size-11 lg:hidden" aria-label={t("openNavigation")} />}><Menu className="size-4" /></SheetTrigger>
                <SheetContent side="left" className="w-72 p-5"><div className="mb-6"><Brand /></div><WorkspaceContextControl id="class-search-mobile" onNavigate={() => setOpen(false)} /><Navigation onNavigate={() => setOpen(false)} /></SheetContent>
              </Sheet>
              <div className="hidden text-sm text-muted-foreground sm:block">{t("contextual")}</div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle />
              <Link href="/app/profile" className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-muted" aria-label={t("openProfile", { name: displayName })}>
                <span className="hidden max-w-44 truncate text-sm text-muted-foreground sm:block">{displayName}</span>
                <span className="grid size-9 place-items-center rounded-full bg-primary font-heading text-sm font-semibold text-primary-foreground">{initials || "IL"}</span>
              </Link>
            </div>
          </header>
        )}
        {previewMode ? (
          <aside aria-label={t("previewTitle")} className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-amber-950 dark:text-amber-100 sm:px-6">
            <div className="mx-auto flex max-w-7xl items-start gap-2 text-xs leading-relaxed">
              <Beaker className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p><span className="font-semibold">{t("previewTitle")}</span> — {t("previewBody")}</p>
            </div>
          </aside>
        ) : null}
        <main id="main-content" data-workspace-content className={`mx-auto p-4 sm:p-6 lg:p-8 ${focusedLearning ? "max-w-[90rem]" : "max-w-7xl"}`}>
          <Suspense fallback={<LoadingState />}>
            {ViewTransition ? (
              <ViewTransition key={pathname} default="none" enter="workspace-page" exit="workspace-page">
                <div>{children}</div>
              </ViewTransition>
            ) : children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function FocusedLearningHeader({ classId, className, editor }: { classId: string; className?: string; editor: boolean }) {
  const t = useTranslations("workspace");
  const backHref = editor ? `/app/classes/${classId}/learning` : `/app/classes/${classId}`;

  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 py-2 backdrop-blur sm:px-6">
      <nav aria-label={t("focusedLearningNavigation")} className="min-w-0">
        <Link href={backHref} className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
          <span className="shrink-0">{editor ? t("backToLearningPreview") : t("backToClassOverview")}</span>
          {className ? <span aria-hidden="true" className="hidden truncate border-l pl-3 font-normal text-muted-foreground sm:block">{className}</span> : null}
        </Link>
      </nav>
      <ThemeToggle />
    </header>
  );
}

export function isFocusedLearningPath(pathname: string, classId: string | undefined): boolean {
  if (!classId) return false;
  const learningPath = `/app/classes/${classId}/learning`;
  return pathname === learningPath || pathname.startsWith(`${learningPath}/`);
}

export function isLearningEditorPath(pathname: string, classId: string | undefined): boolean {
  if (!classId) return false;
  const prefix = `/app/classes/${classId}/learning/activities/`;
  if (pathname === `${prefix}new`) return true;
  if (!pathname.startsWith(prefix) || !pathname.endsWith("/edit")) return false;
  const activityId = pathname.slice(prefix.length, -"/edit".length);
  return activityId.length > 0 && !activityId.includes("/");
}

function Brand() {
  return <Link href="/app" className="flex items-center gap-2" aria-label="Infinite Learning LMS"><span className="grid size-9 place-items-center rounded-xl bg-primary font-heading font-bold text-primary-foreground">IL</span><span className="font-heading text-sm font-semibold">Infinite Learning<span className="block text-xs font-normal text-muted-foreground">LMS v3</span></span></Link>;
}

function WorkspaceContextControl({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const t = useTranslations("workspace");
  const adminT = useTranslations("adminClasses");
  const pathname = usePathname();
  const { availableClasses, classId, classSearch, directoryAvailable, filteredClasses, setClassSearch } = useClassContext();

  if (classId) {
    return (
      <Link href="/app" onClick={onNavigate} className="my-8 flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("backToWorkspace")}
      </Link>
    );
  }

  if (pathname.startsWith("/app/admin")) {
    return (
      <section className="my-8 rounded-xl border border-primary/20 bg-primary/5 p-4" aria-labelledby={`${id}-label`}>
        <p id={`${id}-label`} className="text-[11px] font-semibold uppercase tracking-wider text-primary">{adminT("adminContextTitle")}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{adminT("adminContextBody")}</p>
      </section>
    );
  }

  return (
    <section className="my-8 rounded-xl border bg-muted/30 p-3" aria-labelledby={`${id}-label`}>
      <label id={`${id}-label`} htmlFor={id} className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("searchMyClasses")}</label>
      {directoryAvailable && availableClasses.length > 0 ? (
        <>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id={id}
              type="search"
              value={classSearch}
              onChange={(event) => setClassSearch(event.target.value)}
              placeholder={t("searchClassPlaceholder")}
              autoComplete="off"
              className="h-11 bg-background pl-9 pr-10"
              aria-describedby={`${id}-results`}
            />
            {classSearch ? (
              <button type="button" onClick={() => setClassSearch("")} aria-label={t("clearClassSearch")} className="absolute right-0 top-0 grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <p id={`${id}-results`} aria-live="polite" className="mt-2 px-1 text-xs text-muted-foreground">
            {t("classSearchResults", { visible: filteredClasses.length, total: availableClasses.length })}
          </p>
        </>
      ) : (
        <p id={`${id}-results`} className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">
          {directoryAvailable ? t("noClass") : t("classDirectoryPending")}
        </p>
      )}
    </section>
  );
}
