import {mountAccess} from '/studio/access-ui.mjs';
import {createPreviewAccess} from './core.mjs';
const transport=createPreviewAccess({storage:sessionStorage});
const root=document.querySelector('.access-shell');
mountAccess(root,{role:'owner',linkKey:'',request:transport.request,preview:true,invitationHref:key=>location.origin+'/preview/access/#demo-invite='+encodeURIComponent(key)});
