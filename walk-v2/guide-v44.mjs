// Shared integration owns open/close, navigation, trackpad and camera state.
// This module owns only the guide's presentation lifecycle.
export function mountGuide(root){return{setOpen(open){root.dataset.open=String(open)}}}
