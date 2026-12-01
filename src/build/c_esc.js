/* Shared HTML escape for any value put into innerHTML (security baseline D1). Use: el.innerHTML='<b>'+xEsc(userText)+'</b>'. */
function xEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
