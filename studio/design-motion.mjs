// Shared visual timing; no dependencies or DOM side effects.
export const timing=Object.freeze({press:150,pending:180,tab:200,dialogOpen:250,dialogClose:170,sheetOpen:250,sheetClose:170,sheetContent:240,sheetHeight:280,art:340,reveal:320,disclosure:250,confirm:220,stagger:24,maxStagger:72,ease:'cubic-bezier(.22,.78,.25,1)'});
export function changedOrder(a,b,key=x=>x){return a.length!==b.length||a.some((x,i)=>key(x)!==key(b[i]))}
