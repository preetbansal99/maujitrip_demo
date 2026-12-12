import { withPreferences } from "@/components/journeyData";
import type { Listing, Params } from "@/lib/server/catalog";

// Editorial labels and photos are local. Only explicit inclusions in real
// trips qualify: an optional excursion in the day plan is not an inclusion.
type Feature = {
  destination: string;
  title: string;
  area: string;
  scene: string;
  inclusion: RegExp;
  story?: RegExp;
};

const features: Feature[] = [
  { destination: "Kerala", title: "A houseboat on the backwaters", area: "Alleppey", scene: "kerala", inclusion: /houseboat/i, story: /houseboat/i },
  { destination: "Rajasthan", title: "Camel ride at Sam Sand Dunes", area: "Jaisalmer", scene: "jaisalmer", inclusion: /camel ride/i, story: /camel ride/i },
  { destination: "Goa", title: "Mandovi river cruise", area: "Panjim", scene: "goa", inclusion: /mandovi river cruise/i, story: /mandovi/i },
  { destination: "Dubai", title: "Dinner on a dhow", area: "Dubai", scene: "dubai", inclusion: /dhow/i },
  { destination: "Manali", title: "A candlelit dinner in the hills", area: "Manali", scene: "manali", inclusion: /candlelit dinner/i },
  { destination: "Rajasthan", title: "Open jeep to Ranthambore Fort", area: "Ranthambore", scene: "fort", inclusion: /open jeep to the fort/i },
  { destination: "Southeast Asia", title: "Genting Highlands by cable car", area: "Malaysia", scene: "malaysia", inclusion: /genting cable car/i },
  { destination: "Kerala", title: "A visit to Jatayu Earth’s Center", area: "Kerala", scene: "munnar", inclusion: /jatayu visit/i },
  { destination: "Dubai", title: "Desert safari and barbecue", area: "Dubai", scene: "desert", inclusion: /safari with bbq/i },
  { destination: "Rajasthan", title: "Sightseeing by private cab", area: "Jaipur", scene: "rajasthan", inclusion: /private .+sightseeing cab/i },
  { destination: "Southeast Asia", title: "Sunset Town show", area: "Phu Quoc, Vietnam", scene: "vietnam", inclusion: /sunset town show/i },
  { destination: "Dubai", title: "Views from the Burj Khalifa", area: "Dubai", scene: "dubai2", inclusion: /burj khalifa/i },
];

export function featuredExperiences(packages: Listing[], query: string, preferences: Params) {
  const terms = query.toLowerCase().replaceAll("’", "'").split(/\s+/).filter(Boolean);
  return features.flatMap(({ destination, title, area, scene, inclusion, story }) => {
    const trips = packages.flatMap(item => {
      if (item.destination !== destination) return [];
      const listed = item.inclusions.find(value => inclusion.test(value));
      if (!listed) return [];
      const keywords = [destination, area, title, listed].join(" ").toLowerCase().replaceAll("’", "'");
      if (!terms.every(term => keywords.includes(term))) return [];
      const chapter = story && item.itinerary.find(day => day.description && story.test(day.description));
      return [{
        slug: item.slug,
        name: item.title,
        days: item.days,
        href: withPreferences("/holidays/packages/" + item.slug, preferences),
        chapter,
      }];
    }).sort((a,b) => (a.days ?? Infinity) - (b.days ?? Infinity));
    if (!trips.length) return [];
    return [{ title, destination, area, photo: "/images/journeys/" + scene + ".webp", trips }];
  });
}
