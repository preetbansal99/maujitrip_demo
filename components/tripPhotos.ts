// Original illustrations, never supplier photos. Never imply a pictured hotel is a listed property.
export function tripPhoto(id:string) {
  const key=id.toLowerCase();
  const tile=/dubai|almaty|singapore/.test(key)?"hotel":/manali|rohtang|himachal/.test(key)?"adventure":/southeast|phu-quoc/.test(key)?"beach":key.includes("honeymoon")?"honeymoon":key.includes("family")?"family":
    /snow|kashmir|trek|manali|adv|hill|mountain/.test(key)?"adventure":
    /beach|goa|island|coast|bliss|thailand|malaysia/.test(key)?"beach":
    /pilgrimage|varanasi|yatra|temple|diwali|kedarnath|sacred/.test(key)?"pilgrimage":
    /bus|sleeper|group/.test(key)?"buses":
    /hotel|kerala|romance|stay|resort/.test(key)?"hotel":
    /heritage|rajasthan|pink|flight|jaipur|golden|fort|desert/.test(key)?"heritage":"agra";
  return "/images/trips/"+tile+".webp";
}
