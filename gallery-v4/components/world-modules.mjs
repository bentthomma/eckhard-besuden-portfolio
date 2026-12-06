import {previewEnabled,previewWordmark} from './intro-motion.mjs';
const DATA={
intro:{de:['Malerei','Eckhard Besuden',['Abstrakte und konkrete Malerei.','Allensbach am Bodensee.']],en:['Painting','Eckhard Besuden',['Abstract and figurative painting.','Allensbach on Lake Constance.']]},
about:{de:['Antideterminismus','Keine Regeln. Keine Tricks. Keine Geschichte.',['Das Wichtige an der Arbeit ist nur noch das Bild.']],en:['Antideterminism','No rules. No tricks. No story.',['What matters in the work is the painting itself.']]},
exhibitions:{de:['Ausstellungen','Malerei begegnen.',['Letzte gelistete Ausstellung: Konstanz, 27.–28. November 2026.','Weitere Termine im Ausstellungskalender.'],[['Ausstellungen ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]],en:['Exhibitions','Encounter painting.',['Last listed exhibition: Constance, 27–28 November 2026.','See the exhibition calendar for further dates.'],[['Exhibitions ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]]},
partner:{de:['Galerie & Einblicke','Kunst im Austausch.',['Einblicke in die Malerei und Ausstellungen.'],[['@eckhardbesuden ↗','https://www.instagram.com/eckhardbesuden/']]],en:['Gallery & insights','Art in exchange.',['Insights into painting and exhibitions.'],[['@eckhardbesuden ↗','https://www.instagram.com/eckhardbesuden/']]]},
contact:{de:['Kontakt','In Verbindung bleiben.',[],[['E-Mail','mailto:EckhardBesuden@web.de'],['+49 7533 98779','tel:+49753398779'],['Instagram ↗','https://www.instagram.com/eckhardbesuden/']]],en:['Contact','Get in touch.',[],[['Email','mailto:EckhardBesuden@web.de'],['+49 7533 98779','tel:+49753398779'],['Instagram ↗','https://www.instagram.com/eckhardbesuden/']]]}
};
export function moduleNode(id,lang='de'){
 const [eyebrow,heading,lines,links=[]]=DATA[id]?.[lang]||DATA[id].de;
 const el=document.createElement('article');el.className='world-module world-'+id;el.dataset.module=id;el.setAttribute('aria-label',eyebrow);
 const copy=document.createElement('div');copy.className='module-copy';const p=document.createElement('p');p.className='module-eyebrow';p.textContent=eyebrow;const title=document.createElement(id==='intro'?'h1':'h2');title.textContent=heading;
 if(id==='intro'&&previewEnabled()){copy.append(previewWordmark());el.setAttribute('aria-label','Eckhard Besuden');el.append(copy);return el;}
 if(id==='intro')copy.append(title,p);else copy.append(p,title);
 for(const line of lines){const t=document.createElement('p');t.className='module-line';t.textContent=line;copy.append(t);}
 for(const [label,url] of links){const a=document.createElement('a');a.textContent=label;a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}copy.append(a);}
 el.append(copy);return el;
}
