// A genuine mail-client handoff. No claim of server delivery and no storage of personal data.
export const CONTACT_ADDRESS='EckhardBesuden@web.de';
export function contactDraft({name,email,message},lang='de'){
 const clean=value=>String(value??'').trim();
 const subject=lang==='en'?'Message via the gallery':'Nachricht über die Galerie';
 const body=[(lang==='en'?'Name: ':'Name: ')+clean(name),(lang==='en'?'Email: ':'E-Mail: ')+clean(email),'',clean(message)].join('\r\n');
 return 'mailto:'+CONTACT_ADDRESS+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
