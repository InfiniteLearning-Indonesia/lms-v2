import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./learning-programs.module.css";

const catalogUrl = "https://www.infinitelearning.id/program";

// First eight entries from the Infinite Learning program catalog, in source order.
const programSlugs = [
  "program-mandiri",
  "belajar-mandiri",
  "edutourism",
  "webinar-workshop",
  "company-training",
  "vocational-training",
  "educator-certification",
  "mini-bootcamp",
] as const;

export async function LearningPrograms() {
  const t = await getTranslations("public.programs");

  return (
    <section aria-labelledby="learning-programs-title" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:mb-7">
        <h2 id="learning-programs-title" className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h2>
        <a href={catalogUrl} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary underline-offset-4 hover:underline">
          {t("catalog")}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>

      <ul role="list" className="grid gap-4 sm:grid-cols-2 sm:gap-6">
        {programSlugs.map((slug) => (
          <li key={slug} className="min-w-0">
            <article className={`${styles.card} relative isolate flex aspect-video min-h-44 w-full items-end overflow-hidden rounded-2xl bg-[#24123f] p-5 text-white sm:min-h-52 sm:p-6`}>
              <Image
                src={`/learning-programs/${slug}.webp`}
                alt=""
                fill
                sizes="(min-width: 1152px) 540px, (min-width: 640px) 46vw, calc(100vw - 32px)"
                className={`${styles.image} -z-20 object-cover`}
              />
              <div aria-hidden="true" className={`${styles.shine} pointer-events-none absolute inset-0 -z-10`} />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(18,10,36,0.96)_0%,rgba(18,10,36,0.68)_45%,rgba(18,10,36,0.08)_85%)]" />
              <div className={`${styles.copy} relative w-full`}>
                <h3 className="absolute inset-x-0 bottom-full max-w-[28ch] text-balance font-heading text-lg font-semibold leading-snug sm:text-xl lg:text-2xl">
                  {t(`names.${slug}`)}
                </h3>
                <p className={`${styles.subtitle} max-w-[44ch] pt-1.5 text-sm/5 font-normal text-white/90`}>
                  {t(`captions.${slug}`)}
                </p>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
