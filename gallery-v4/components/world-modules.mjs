import {previewWordmark} from './intro-motion.mjs';
import {updateWorldCalendar} from './exhibitions-live.mjs';
import {gallerySource} from './image-loader.mjs';
let featuredWorkPromise=null;
function featuredWork(){
 if(!featuredWorkPromise)featuredWorkPromise=fetch('/works.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Artwork catalogue unavailable');return r.json()}).then(rows=>{
  if(!Array.isArray(rows))throw Error('Artwork catalogue invalid');
  const work=rows.find(w=>w&&typeof w.path==='string'&&w.path.startsWith('assets/bilder/')&&Number(w.width)>0&&Number(w.height)>0);
  if(!work)throw Error('No approved artwork available');
  return work;
 }).catch(error=>{featuredWorkPromise=null;throw error});
 return featuredWorkPromise;
}
const DATA={
intro:{de:['Malerei','Eckhard Besuden',['Abstrakte und konkrete Malerei.','Allensbach am Bodensee.']],en:['Painting','Eckhard Besuden',['Abstract and figurative painting.','Allensbach on Lake Constance.']]},
about:{de:['Über','Antideterminismus',['Das Wichtige an der Arbeit ist nur noch das Bild.','Maler aus Allensbach am Bodensee.']],en:['About','Antideterminism',['What matters in the work is the painting itself.','Painter from Allensbach on Lake Constance.']]},
exhibitions:{de:['Termine','Ausstellungen',[],[['Alle Termine ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]],en:['Dates','Exhibitions',[],[['All dates ↗','https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch']]]},
partner:{de:['Instagram','@eckhardbesuden',['Ein Werk aus der Galerie.'],[['Auf Instagram ansehen ↗','https://www.instagram.com/eckhardbesuden/']]],en:['Instagram','@eckhardbesuden',['One artwork from the gallery.'],[['View on Instagram ↗','https://www.instagram.com/eckhardbesuden/']]]},
contact:{de:['Kontakt','Schreiben Sie bei Fragen zu den Werken oder Ausstellungen.',['Allensbach am Bodensee'],[['Nachricht schreiben','#contact'],['Telefon','tel:+49753398779']]],en:['Contact','Get in touch with questions about the artworks or exhibitions.',['Allensbach on Lake Constance'],[['Write a message','#contact'],['Phone','tel:+49753398779']]]}
};
export function moduleNode(id,lang='de'){
 const [eyebrow,heading,lines,links=[]]=DATA[id]?.[lang]||DATA[id].de;
 const el=document.createElement('article');el.className='world-module world-'+id;el.dataset.module=id;el.setAttribute('aria-label',eyebrow||heading);
 const copy=document.createElement('div');copy.className='module-copy';const p=document.createElement('p');p.className='module-eyebrow';p.textContent=eyebrow;const title=id==='intro'?previewWordmark():document.createElement('h2');if(id!=='intro')title.textContent=heading;
 if(id==='intro')el.setAttribute('aria-label','Eckhard Besuden');
 if(id==='intro')copy.append(title,p);else{if(eyebrow)copy.append(p);copy.append(title);}
 if(id==='partner'){
  const figure=document.createElement('figure');figure.className='world-instagram-feature';
  const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';
  const caption=document.createElement('figcaption');caption.textContent=lang==='en'?'A work from the gallery':'Ein Werk aus der Galerie';
  figure.append(image,caption);image.addEventListener('error',()=>figure.remove(),{once:true});copy.append(figure);
  featuredWork().then(work=>{
   if(!image.isConnected)return;
   image.src=gallerySource(work,520);image.alt=work.title_de||'Werk von Eckhard Besuden';
   caption.textContent=(lang==='en'?'From the gallery: ':'Aus der Galerie: ')+(work.title_de||work.file||'');
  }).catch(()=>{figure.remove()});
 }else if(id==='exhibitions'){
  const calendar=document.createElement('div');calendar.className='world-events';calendar.dataset.worldEvents='';copy.append(calendar);updateWorldCalendar(calendar,lang);
 }else for(const line of lines){const t=document.createElement('p');t.className='module-line';t.textContent=line;copy.append(t);}
 for(const [label,url] of links){if(id==='exhibitions')continue;const a=document.createElement('a');a.textContent=label;a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}copy.append(a);}
 el.append(copy);return el;
}
