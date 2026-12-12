import Link from "@/components/PageLink";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { journeyPhoto } from "@/components/journeyData";
import "@/components/Editorial.css";
import { stories } from "../stories";

export default async function Guide({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = stories.find(x => x.slug === slug);
  if (!story) notFound();
  const related = stories.filter(s => s.category === story.category && s.slug !== slug).slice(0, 3);
  return <>
    <Header />
    <main className="mt-read journeys">
      <article className="mt-read-inner">
        <div className="mt-read-feature">
          <div>
            <nav className="mt-read-label" aria-label="Breadcrumb">
              <Link href="/blog" className="mt-read-link">All guides</Link> / {story.topic}
            </nav>
            <h1>{story.title}</h1>
            <p className="mt-read-deck">{story.intro}</p>
          </div>
          <img src={journeyPhoto(story.topic)} alt="" width="412" height="412" />
        </div>
        <div className="mt-read-split">
          <div className="mt-read-text">
            {story.sections.map(([title, body]) => <section key={title}>
              <h2>{title}</h2>
              <p className="mt-read-body">{body}</p>
            </section>)}
            <div className="mt-read-links">
              <Link className="mt-read-action" href={"/holidays?destination=" + encodeURIComponent(story.topic)}>Search packages</Link>
              <Link className="mt-read-link" href="/blog">All guides</Link>
            </div>
          </div>
          {related.length > 0 && <aside className="mt-read-side">
            <h2>More to read</h2>
            {related.map(r => <Link key={r.slug} href={"/blog/" + r.slug}>{r.title}</Link>)}
          </aside>}
        </div>
      </article>
    </main>
    <Footer />
  </>;
}
