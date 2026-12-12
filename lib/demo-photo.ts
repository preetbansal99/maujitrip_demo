export function demoPhoto(original:string, kind:"route"|"offer"="route") {
  return original.startsWith("/images/") ? original : `/images/${kind}-placeholder.png`;
}
