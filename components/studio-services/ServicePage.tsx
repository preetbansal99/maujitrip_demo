import type { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StudioScrollReveal from "@/components/StudioScrollReveal";
import "./service-page.css";

type ServicePageProps = {
  service: "hotels" | "flights" | "bus" | "activities";
  /** One full-width JourneyIntro, or a ticket scene containing that intro. */
  intro: ReactNode;
  children: ReactNode;
};

/** Keep the search form and all results in the server-rendered travel shell. */
export default function ServicePage({ service, intro, children }: ServicePageProps) {
  return (
    <>
      <Header />
      <main className={`journeys studio-service ss-${service}`}>
        <StudioScrollReveal />
        <div className="ss-intro">{intro}</div>
        <div className="ss-content" id="ss-content">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
