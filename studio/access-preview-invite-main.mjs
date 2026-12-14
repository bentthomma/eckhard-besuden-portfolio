import {mountAccess} from '/studio/access-ui.mjs';
import {createPreviewAccess} from '../access/core.mjs';
const raw=location.hash.slice(1);
const linkKey=raw.startsWith('demo-invite=')?raw.slice('demo-invite='.length):'';
const transport=createPreviewAccess({storage:sessionStorage});
const root=document.querySelector('.access-shell');
mountAccess(root,{role:'artist',linkKey,request:transport.request,preview:true});
