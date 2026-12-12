import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "@/components/Editorial.css";
import GuideList from "./GuideList";
import { stories } from "./stories";

export default function Blog() {
  return <>
    <Header />
    <main className="mt-read journeys">
      <div className="mt-read-inner">
        <h1>Stories for your next trip</h1>
        <p className="mt-read-deck">Where to stay, what to ask and how much time to leave between stops.</p>
        <GuideList cards={stories.map(({ slug, title, intro, topic, category, image, tags }) =>
          ({ slug, title, intro, topic, category, image, tags }))} />
      </div>
    </main>
    <Footer />
  </>;
}
