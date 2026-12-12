/** Map the catalogue's published destinations to locally hosted editorial scenes. */
export function journeyPhoto(name: string) {
  const key = name.toLowerCase();
  const choices: [RegExp, string][] = [
    [/kedarnath|uttarakhand|chardham/, "kedarnath"],
    [/ayodhya|varanasi|pilgrimage/, "varanasi"],
    [/new zealand/, "newzealand"], [/kashmir|ooty/, "kashmir"],
    [/winter|snow|rohtang/, "snow"],
    [/manali|himachal|solang|adventure|mountain|hill station/, "manali"],
    [/southeast|vietnam|phu.quoc|group.departure/, "vietnam"],
    [/malaysia|kuala.lumpur|genting/, "malaysia"],
    [/singapore/, "singapore"], [/bali|indonesia/, "bali"],
    [/dubai-delights|abu.dhabi/, "dubai2"], [/dubai|dxb/, "dubai"],
    [/munnar|misty-hills|thekkady/, "munnar"],
    [/kerala|alleppey|cochin|honeymoon/, "kerala"],
    [/goa|goi|panjim|anjuna|baga|beach|island|family|varkala|kovalam|colva|calangute|vagator|miramar|maldives|thailand/, "goa"],
    [/ranthambore|sawai.madhopur/, "tiger"], [/jaisalmer|golden-sands|sam-sand/, "jaisalmer"],
    [/udaipur|lakes/, "udaipur"], [/forts|chittorgarh/, "fort"],
    [/heritage|bikaner|jodhpur|pushkar|5-nights-6-days/, "sandstone"],
    [/rajasthan|jaipur|ajmer/, "rajasthan"],
    [/mumbai|bom|maharashtra/, "mumbai"], [/delhi|^del$/, "delhi"], [/agra|taj.mahal/, "agra"],
    [/hotel|room|resort|villa/, "hotel"], [/bus|ladakh/, "road"], [/flight/, "flight"]
  ];
  const tile = choices.find(([test]) => test.test(key))?.[1];
  return tile ? "/images/journeys/" + tile + ".webp" : "/images/shell/valley.webp";
}

export function journeyGallery(slug: string) {
  const scenes =
    /manali/.test(slug) ? ["manali", "snow", "road"] :
    /rajasthan|jaisalmer|ranthambore/.test(slug) ? ["rajasthan", "jaisalmer", "fort", "udaipur", "sandstone", "tiger"] :
    /dubai/.test(slug) ? ["dubai", "dubai2", "desert"] :
    /kerala/.test(slug) ? ["munnar", "kerala"] :
    /southeast/.test(slug) ? ["malaysia", "vietnam"] :
    /goa/.test(slug) ? ["goa", "hotel"] : [];
  return [...new Set([journeyPhoto(slug), ...scenes.map(scene => "/images/journeys/" + scene + ".webp")])];
}

type Params = Record<string,string|string[]|undefined>;
/** Filter incoming URL values; never forward arbitrary query parameters to other routes. */
export function journeyParams(params: Params) {
  const clean: Record<string,string> = {};
  for (const key of ["departure", "return"]) {
    const d = params[key];
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const value = new Date(d);
    if (Number.isFinite(value.getTime()) && value.toISOString().slice(0,10) === d) clean[key] = d;
  }
  if (clean.return && clean.departure && clean.return < clean.departure) delete clean.return;
  for (const key of ["adults","children"]) {
    const value = params[key];
    if (typeof value === "string" && /^\d{1,2}$/.test(value) &&
      (key === "adults" ? +value >= 1 && +value <= 12 : +value <= 8)) clean[key] = value;
  }
  if (typeof params.flex === "string" && /^[137]$/.test(params.flex) && clean.departure) clean.flex=params.flex;
  return clean;
}
export function withPreferences(path: string, params: Params) {
  const query = new URLSearchParams(journeyParams(params)).toString();
  return query ? path + (path.includes("?") ? "&" : "?") + query : path;
}
