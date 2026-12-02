// One reviewed travel concept per row: Korean gloss, English.
// The display name is selected once on signup. Keep retired names valid for existing profiles.
{
 const names = [
  ["구름", "Cloud"],
  ["무지개", "Rainbow"],
  ["달", "Moon"],
  ["별", "Star"],
  ["하늘", "Sky"],
  ["바다", "Sea"],
  ["파도", "Wave"],
  ["바람", "Wind"],
  ["숲", "Forest"],
  ["나무", "Tree"],
  ["꽃", "Flower"],
  ["풀", "Grass"],
  ["섬", "Island"],
  ["호수", "Lake"],
  ["이슬", "Dew"],
  ["안개", "Mist"],
  ["노을", "Afterglow"],
  ["나비", "Butterfly"],
  ["민들레", "Dandelion"],
  ["봄", "Spring"]
 ];
 window.ReelNicknameBases = Object.fromEntries(['ko','en'].map((lang,i)=>[lang,names.map(row=>row[i])]));
}
