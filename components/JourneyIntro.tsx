import Link from "@/components/PageLink";
import { ChevronRight } from "lucide-react";
import { journeyPhoto } from "./journeyData";
import type { ReactNode } from "react";

type Props = {
  section: string;
  scene: string;
  primary: string;
  secondary?: string;
  deck: string;
  compact?: boolean;
  children?: ReactNode;
};

export default function JourneyIntro({section,scene,primary,secondary,deck,compact=false,children}:Props) {
  return <div className={compact ? "j-intro j-compact" : "j-intro"}>
    <img className="j-backdrop" fetchPriority="high" alt="" src={journeyPhoto(scene)}/>
    <nav className="j-crumb" aria-label="Breadcrumb">
      <Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true"/><span aria-current="page">{section}</span>
    </nav>
    <h1>{primary}{secondary && <em> {secondary}</em>}</h1>
    <p>{deck}</p>
    {children}
  </div>;
}
