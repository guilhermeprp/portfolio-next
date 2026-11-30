// Fonte unica do script inline do pre-loader.
// A CSP (next.config.js) usa 'unsafe-inline' em script-src porque os scripts inline do Next mudam a cada build.
// NAO acrescentar hash nem nonce ao script-src: o navegador passa a ignorar 'unsafe-inline' e quebra o
// pre-loader e a hidratacao.
// Tambem marca html[data-hero] ('go' sem pre-loader, 'pl' com ele): o titulo do hero so anima com JS e, no caso 'pl', com atraso.
// Conteudo ASCII puro, sem crase, sem dollar-chave, sem fechamento de script e sem comentario HTML.
export const PRELOADER_SCRIPT = `(function(){var d=document,h=d.documentElement,w=window;
h.setAttribute('data-hero','go');
try{if(sessionStorage.getItem('pl'))return;sessionStorage.setItem('pl','1')}catch(e){return}
var rm=w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches,
t0=performance.now(),MIN=rm?300:1000,MAX=3000,FILL=rm?0:250,OUT=rm?300:900,
W={dom:15,font:20,img:10,hyd:35,load:20},p=0,end=0,v=0,lh=t0,ci;
h.setAttribute('data-pl','1');h.setAttribute('data-hero','pl');
function paint(v,ms){var b=d.getElementById('pl-bar'),t=d.getElementById('pl-tip');if(!b||!t)return;
 var tr='transform '+ms+'ms cubic-bezier(.25,.8,.3,1)';b.style.transition=t.style.transition=tr;
 b.style.transform='scaleX('+v+')';t.style.transform='translateX('+v*100+'%)'}
function go(n,ms){if(n>v){v=n;paint(v,ms)}}
function hit(k){if(end||!W[k])return;p+=W[k];W[k]=0;
 if(p>=70)h.setAttribute('data-pl','2');
 if(p>=100)return finish();lh=performance.now();go((p+(100-p)*.35)/100,900)}
function finish(){if(end)return;end=1;clearInterval(ci);
 setTimeout(function(){h.setAttribute('data-pl','2');paint(1,FILL);
  setTimeout(function(){h.setAttribute('data-pl','3');
   setTimeout(function(){h.removeAttribute('data-pl');w.dispatchEvent(new Event('pl:done'))},OUT)},FILL)},
 Math.max(0,MIN-FILL-(performance.now()-t0)))}
function ready(){hit('dom');
 (d.fonts?d.fonts.ready:Promise.resolve()).then(function(){hit('font')});
 var im=[].filter.call(d.images,function(i){var r=i.getBoundingClientRect();
  return r.width&&r.bottom>0&&innerHeight>r.top&&i.loading!=='lazy'});
 Promise.all(im.map(function(i){return i.decode?i.decode().catch(function(){}):0})).then(function(){hit('img')})}
d.readyState==='loading'?d.addEventListener('DOMContentLoaded',ready):ready();
w.__plH?hit('hyd'):w.addEventListener('pl:hydrated',function(){hit('hyd')});
d.readyState==='complete'?hit('load'):w.addEventListener('load',function(){hit('load')});
ci=setInterval(function(){if(!end&&performance.now()-lh>900)go(v+(.9-v)*.12,500)},500);
setTimeout(finish,MAX-FILL)})();`
