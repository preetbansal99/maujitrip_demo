import Link from "@/components/PageLink";

/** Temporary mountain monogram. Swap the mark in one place when the logo arrives. */
export default function Wordmark({ plain = false }: { plain?: boolean }) {
  return (
    <Link href="/" aria-label="MaujiTrip home" className={plain ? "v-wordmark v-wordmark-flat" : "v-wordmark"}>
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
        <circle cx="18" cy="18" r="18" fill="currentColor" />
        <path d="m7.5 24 6-13 4.5 9 4.5-9 6 13" stroke="white" strokeWidth="2.15"
          fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span>MaujiTrip</span>
    </Link>
  );
}
