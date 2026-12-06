// Fit measured glyphs, not character count. No changes to the catalogue text.
export function titleFontSize({width,measured,preferred,floor}){
 if(!(width>0&&measured>0&&preferred>0&&floor>0))return {size:preferred,single:false};
 const limit=Math.max(1,width-2),minimum=Math.min(preferred,floor);
 const natural=preferred*limit/measured;
 if(measured<=limit)return {size:preferred,single:true};
 if(natural>=minimum)return {size:Math.max(minimum,Math.floor(natural*4)/4),single:true};
 // When a single line would be illegibly small, allow real wrapping. Use
 // only a modest reduction for very long text rather than tiny type.
 return {size:measured>2.1*limit?Math.max(minimum,Math.floor(preferred*.9*4)/4):preferred,single:false};
}
export function fitArtworkTitle(el){
 if(!el?.isConnected||!el.clientWidth||!el.textContent.trim())return null;
 el.style.removeProperty('--detail-title-fit');delete el.dataset.fitLine;
 const style=getComputedStyle(el),rootSize=parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize)||16,preferred=parseFloat(style.fontSize),width=el.clientWidth;
 const floor=Math.max(1.375*rootSize,preferred*.78);
 // Actual font metrics and spacing, including the user's current text size.
 // The temporary nowrap state is only used in this synchronous layout pass.
 const old=el.style.whiteSpace;el.style.whiteSpace='nowrap';
 const range=el.ownerDocument.createRange();range.selectNodeContents(el);
 const measured=range.getBoundingClientRect().width;
 el.style.whiteSpace=old;
 const result=titleFontSize({width,measured,preferred,floor});
 el.style.setProperty('--detail-title-fit',result.size/rootSize+'rem');el.dataset.fitLine=result.single?'single':'wrap';
 return result;
}
