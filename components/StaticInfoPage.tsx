import Link from "@/components/PageLink";
import Header from "./Header";
import Footer from "./Footer";

export default function StaticInfoPage({
  title,
  subtitle,
  paragraphs,
}: {
  title: string;
  subtitle: string;
  paragraphs: string[];
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#efeeeb] text-[#1f2937]">
      <Header />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="rounded-3xl bg-white border-2 border-[#023341]/15 p-6 sm:p-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#023341]">
            {title}
          </h1>
          <p className="mt-2 text-base font-semibold text-[#a83200]">{subtitle}</p>
          <div className="mt-5 space-y-4 text-base text-[#1f2937] leading-relaxed">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/planner"
              className="rounded-xl bg-[#d63f00] px-5 py-2.5 text-base font-bold text-white hover:bg-[#023341]"
            >
              Open AI Trip Planner
            </Link>
            <Link
              href="/holidays"
              className="rounded-xl border-2 border-[#023341] px-5 py-2.5 text-base font-bold text-[#023341] hover:bg-[#023341] hover:text-white"
            >
              Browse Holiday Packages
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
