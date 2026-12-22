/* Busca nutricional: base local + Open Food Facts. */
(()=>{
'use strict';
const form=document.getElementById('foodForm');
if(!form)return;
const panel=document.createElement('section');
panel.innerHTML='<h2>Buscar nutrientes online</h2><p class="muted">Pesquise produtos no Open Food Facts pelo nome ou código de barras. Confira os dados do rótulo antes de salvar. Para alimentos comuns, use também a base local do diário.</p><form id="offSearch"><label for="offTerm">Nome ou código de barras</label><input id="offTerm" required maxlength="100" placeholder="Ex.: requeijão ou 789..."><div class="actions"><button type="submit">Pesquisar online</button><button type="button" class="alt" id="offScan">Ler código de barras</button></div></form><p id="offStatus" role="status" aria-live="polite"></p><video id="offVideo" playsinline muted hidden style="width:100%;max-width:360px"></video><button type="button" class="alt" id="offStop" hidden>Parar câmera</button><div id="offResults"></div>';
form.closest('section').before(panel);
const $=id=>document.getElementById(id), status=$('offStatus'), results=$('offResults');
let stream=null, scanning=false, request=0;
const stop=()=>{scanning=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}$('offVideo').srcObject=null;$('offVideo').hidden=true;$('offStop').hidden=true;};
$('offStop').onclick=stop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
const fields='code,product_name,product_name_pt,brands,nutriments,quantity';
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function values(p){
 const n=p.nutriments||{};
 const keys=['energy-kcal_100g','proteins_100g','carbohydrates_100g','fat_100g'];
 if(keys.some(k=>n[k]==null||n[k]===''||!Number.isFinite(Number(n[k]))||Number(n[k])<0))return null;
 return keys.map(k=>Number(n[k]));
}
function selectLocal(name){
 $('foodSearch').value=name;$('foodSearch').dispatchEvent(new Event('input'));
 $('foodPick').value=name;$('foodPick').dispatchEvent(new Event('change'));
 form.scrollIntoView({behavior:'smooth',block:'center'});
}
function show(p){
 const v=values(p), name=(p.product_name_pt||p.product_name||'Produto sem nome').trim(), brand=(p.brands||'').split(',')[0].trim();
 const title=[name,brand].filter(Boolean).join(' — ').slice(0,90);
 const row=document.createElement('div');row.className='item';row.style.display='block';
 const heading=document.createElement('strong');heading.textContent=title;row.append(heading);
 const desc=document.createElement('p');desc.className='muted';desc.textContent=v? v[0]+' kcal · P '+v[1]+' g · C '+v[2]+' g · G '+v[3]+' g (por 100 g ou 100 ml; confira a unidade no rótulo).':'Dados nutricionais incompletos; use o cadastro manual.';row.append(desc);
 if(v){
 const b=document.createElement('button');b.type='button';b.textContent='Revisar e salvar';b.onclick=()=>{
 const existing=Object.keys(foods).find(k=>norm(k)===norm(title));
 if(existing){status.textContent='Já existe na base: '+existing+'. Selecione no diário ou edite em Meus alimentos.';selectLocal(existing);return;}
 const manual=[...document.querySelectorAll('section')].find(s=>s.querySelector('h2')?.textContent==='Meus alimentos');
 const f=manual?.querySelector('form');if(!f){status.textContent='Cadastro manual indisponível.';return;}
 f.elements.name.value=title;['cal','pro','carb','fat'].forEach((k,i)=>f.elements[k].value=v[i]);
 f.elements.unit.value='g';status.textContent='Confira os valores e a unidade (g ou ml) antes de salvar em Meus alimentos.';manual.scrollIntoView({behavior:'smooth'});
 };row.append(b);
 }
 results.append(row);
}
async function search(term){
 const id=++request;results.replaceChildren();status.textContent='Buscando no Open Food Facts…';
 if(!navigator.onLine){status.textContent='Sem internet. Use a base local ou o cadastro manual.';return;}
 try{
 const barcode=/^\d{8,14}$/.test(term);
 const q=encodeURIComponent(term), f=encodeURIComponent(fields);
 const urls=barcode
 ? ['https://world.openfoodfacts.org/api/v2/product/'+q+'.json?fields='+f]
 : ['https://world.openfoodfacts.org/api/v2/search?search_terms='+q+'&page_size=20&fields='+f,
    'https://world.openfoodfacts.org/cgi/search.pl?search_terms='+q+'&search_simple=1&action=process&json=1&page_size=20&fields='+f];
 let data=null;
 for(const url of urls){
  try{
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),12000);
   try{
    const res=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'}});
    if(!res.ok)throw Error('HTTP '+res.status);
    const json=await res.json();
    if(!json.product&&!Array.isArray(json.products))throw Error('Resposta inválida');
    data=json;break;
   }finally{clearTimeout(timer);}
  }catch(e){/* tenta o endpoint alternativo */}
 }
 if(id!==request)return;
 if(!data)throw Error('Consulta indisponível');
 const products=data.product?[data.product]:(data.products||[]);
 status.textContent=products.length?'Selecione um produto e confira o rótulo.':'Nenhum produto encontrado. Tente outro nome ou cadastre manualmente.';
 products.forEach(show);
 }catch(e){if(id===request)status.textContent='Não foi possível consultar a base online. Tente novamente ou use o cadastro manual.';}
}
$('offSearch').onsubmit=e=>{e.preventDefault();stop();const t=$('offTerm').value.trim();if(t)search(t);};
$('offScan').onclick=async()=>{
 if(!('BarcodeDetector' in window)||!navigator.mediaDevices?.getUserMedia){status.textContent='Leitura pela câmera não disponível neste navegador. Digite o código de barras acima.';return;}
 stop();scanning=true;
 try{
 const detector=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});
 const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
 if(!scanning){s.getTracks().forEach(t=>t.stop());return;}stream=s;
 const video=$('offVideo');video.srcObject=s;video.hidden=false;$('offStop').hidden=false;await video.play();status.textContent='Aponte a câmera para o código de barras.';
 const scan=async()=>{if(!scanning)return;try{const codes=await detector.detect(video);if(codes.length){const code=codes[0].rawValue;stop();$('offTerm').value=code;search(code);return;}}catch(e){stop();status.textContent='Não foi possível ler. Digite o código.';return;}if(scanning)setTimeout(scan,250);};scan();
 }catch(e){stop();status.textContent='Não foi possível acessar a câmera. Digite o código de barras.';}
};
})();
