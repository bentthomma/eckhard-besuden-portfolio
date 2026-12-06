import {omittedAt} from './wall-model.mjs';
// Editorial facts reused from the existing exhibition-space study. No unverified partners.
export const ISLANDS=Object.freeze([
 {id:'philosophy',room:0,slot:4,label:'Philosophie',title:'Antideterminismus',lines:['Keine Regeln. Keine Tricks. Keine Geschichte.','Das Wichtige an der Arbeit ist nur noch das Bild.'],links:[]},
 {id:'artist',room:0,slot:7,label:'Künstler',title:'Eckhard Besuden',lines:['Abstrakte und konkrete Malerei.','Allensbach am Bodensee.'],links:[['Website','https://www.eckhard-besuden.de/']]},
 {id:'exhibitions',room:1,slot:3,label:'Ausstellungen',title:'Konstanz 2026',lines:['Letzte gelistete Ausstellung','Bürgersaal Konstanz','27.–28. November 2026'],links:[['Ausstellungen & Termine','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]},
 {id:'instagram',room:2,slot:4,label:'Instagram',title:'@eckhardbesuden',lines:['Malerei und Ausstellungen.'],links:[['Instagram öffnen','https://www.instagram.com/eckhardbesuden/']]},
 {id:'contact',room:2,slot:7,label:'Kontakt',title:'Kontakt',lines:['EckhardBesuden@web.de','+49 7533 98779'],links:[['E-Mail schreiben','mailto:EckhardBesuden@web.de'],['+49 7533 98779','tel:+49753398779']]}
]);
export const islandAt=(room,slot)=>ISLANDS.find(m=>m.room===room&&m.slot===slot)||null;
export const hanging=(rooms)=>rooms.flatMap((r,i)=>r.filter((w,j)=>!islandAt(i,j)&&!omittedAt(i,j)));
export const normalise=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').trim();
export function searchWorks(works,query){const q=normalise(query);return works.filter(w=>normalise([w.title_de,w.title_en,w.year,w.category_de,w.category,w.technique_de].join(' ')).includes(q));}
