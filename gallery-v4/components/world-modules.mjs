import {previewWordmark} from './intro-motion.mjs';
import {BOARD_ASSETS,ROOM_ART} from './editorial-data.mjs';
import {updateWorldCalendar} from './exhibitions-live.mjs';
const DATA={
intro:{de:['Malerei','Eckhard Besuden',['Abstrakte und konkrete Malerei.','Allensbach am Bodensee.']],en:['Painting','Eckhard Besuden',['Abstract and figurative painting.','Allensbach on Lake Constance.']]},
about:{de:['Antideterminismus','Keine Regeln. Keine Tricks. Keine Geschichte.',['Das Wichtige an der Arbeit ist nur noch das Bild.']],en:['Antideterminism','No rules. No tricks. No story.',['What matters in the work is the painting itself.']]},
exhibitions:{de:['Ausstellungen','Malerei begegnen.',['Letzte gelistete Ausstellung: Konstanz, 27.–28. November 2026.','Weitere Termine im Ausstellungskalender.'],[['Ausstellungen ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]],en:['Exhibitions','Encounter painting.',['Last listed exhibition: Constance, 27–28 November 2026.','See the exhibition calendar for further dates.'],[['Exhibitions ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]]},
partner:{de:['','Instagram',[],[['@eckhardbesuden ↗','https://www.instagram.com/eckhardbesuden/']]],en:['','Instagram',[],[['@eckhardbesuden ↗','https://www.instagram.com/eckhardbesuden/']]]},
contact:{de:['','Kontakt',[],[['Nachricht schreiben','#contact'],['Telefon','tel:+49753398779']]],en:['','Contact',[],[['Write a message','#contact'],['Phone','tel:+49753398779']]]}
};
function node(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
function image(id,alt){const figure=node('figure',null,'board-image'),img=node('img');img.src='/'+BOARD_ASSETS[id];img.alt=alt;img.loading='lazy';img.decoding='async';img.draggable=false;img.addEventListener('error',()=>figure.classList.add('board-image-missing'),{once:true});figure.append(img);return figure;}
function galleryRoom(lang){
 const figure=node('figure',null,'board-image board-gallery-room');figure.setAttribute('aria-label',lang==='en'?'Illustrative gallery interior, not the event venue':'Galerieraum-Visualisierung, nicht der Veranstaltungsort');
 const scene=node('div',null,'board-room-scene'),background=node('img',null,'board-room-photo');background.src='/'+BOARD_ASSETS.exhibitions;background.alt='';background.loading='lazy';background.decoding='async';scene.append(background);
 for(const item of ROOM_ART){const art=node('img',null,'board-room-art');art.src='/'+item.path;art.alt='';art.loading='lazy';art.decoding='async';Object.assign(art.style,{left:item.x+'%',top:item.y+'%',width:item.width+'%',aspectRatio:String(item.ratio)});scene.append(art);}
 figure.append(scene);return figure;
}
function instagramMark(){const mark=node('span',null,'board-social-brand'),img=node('img',null,'board-instagram-mark');img.src='/components/instagram.svg';img.alt='';img.width=24;img.height=24;mark.append(img,node('span','Instagram'));return mark;}
function action(label,href){const a=node('a',label,'board-link');a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}return a;}
function editorialBoard(id,lang){
 const en=lang==='en',el=node('article',null,'world-module world-'+id+' editorial-board');el.dataset.module=id;
 const copy=node('div',null,'board-copy');
 if(id==='exhibitions'){
  el.setAttribute('aria-label',en?'Exhibitions':'Ausstellungen');
  const art=galleryRoom(lang);copy.dataset.worldEvents='';updateWorldCalendar(copy,lang);el.append(art,copy);
 }else if(id==='partner'){
  el.setAttribute('aria-label','Instagram · Eckhard Besuden');const art=image(id,en?'Seehas painting by Eckhard Besuden':'Seehas-Gemälde von Eckhard Besuden');
  copy.append(instagramMark(),node('h2','@eckhardbesuden','board-handle'),node('p',en?'Painting and new work.':'Malerei und neue Werke.','board-small'),action(en?'Open Instagram ↗':'Auf Instagram ↗','https://www.instagram.com/eckhardbesuden/'));el.append(art,copy);
 }else if(id==='about'){
  el.setAttribute('aria-label',en?'About Eckhard Besuden':'Über Eckhard Besuden');const art=image(id,'Eckhard Besuden');copy.append(node('p','Eckhard Besuden','board-kicker'),node('h2',en?'The painting itself.':'Nur noch das Bild.','board-quote'),node('p',en?'Antideterminism':'Antideterminismus','board-small'),action(en?'About the artist ↗':'Über den Künstler ↗','#kuenstler'));el.append(art,copy);
 }else{
  el.setAttribute('aria-label',en?'Contact':'Kontakt');copy.append(node('p','Allensbach am Bodensee','board-kicker'),node('h2',en?'Get in touch.':'Kontakt','board-contact-title'),action(en?'Write a message ↗':'Nachricht schreiben ↗','#contact'));el.append(copy);
 }
 return el;
}
export function moduleNode(id,lang='de'){
 if(id!=='intro')return editorialBoard(id,lang);
 const [eyebrow,heading,lines,links=[]]=DATA[id]?.[lang]||DATA[id].de;
 const el=document.createElement('article');el.className='world-module world-'+id;el.dataset.module=id;el.setAttribute('aria-label',eyebrow||heading);
 const copy=document.createElement('div');copy.className='module-copy';const p=document.createElement('p');p.className='module-eyebrow';p.textContent=eyebrow;const title=id==='intro'?previewWordmark():document.createElement('h2');if(id!=='intro')title.textContent=heading;
 if(id==='intro')el.setAttribute('aria-label','Eckhard Besuden');
 if(id==='intro')copy.append(title,p);else{if(eyebrow)copy.append(p);copy.append(title);}
 for(const line of lines){const t=document.createElement('p');t.className='module-line';t.textContent=line;copy.append(t);}
 for(const [label,url] of links){const a=document.createElement('a');a.textContent=label;a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}copy.append(a);}
 el.append(copy);return el;
}

// Update the existing text nodes; the wordmark and world geometry remain
// untouched when the locale changes.
export function updateIntroLanguage(el,lang='de'){
 const [eyebrow,,lines]=DATA.intro[lang]||DATA.intro.de,copy=el?.querySelector('.module-copy');
 if(!copy)return;
 const label=copy.querySelector('.module-eyebrow');if(label)label.textContent=eyebrow;
 copy.querySelectorAll('.module-line').forEach((node,i)=>{node.textContent=lines[i]||'';});
}
