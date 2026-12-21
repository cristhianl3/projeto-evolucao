// Assistente Evolução: regras locais, sem API ou IA generativa.
(()=>{
const panel=document.createElement('section');
panel.id='assistantPanel';
panel.innerHTML='<h2>Assistente Evolução</h2><p class="muted">Estimativa por regras locais, sem IA. Informe alimentos e porções; confirme antes de registrar.</p><div id="assistantChat" role="log" aria-live="polite" style="max-height:340px;overflow:auto"></div><form id="assistantForm"><label for="assistantInput">Sua refeição</label><textarea id="assistantInput" rows="3" required placeholder="Ex.: 3 colheres de arroz e 1 concha de feijão"></textarea><div class="actions"><button>Analisar refeição</button><button type="button" class="alt" id="assistantClear">Limpar conversa</button></div></form><div id="assistantReview"></div>';
const foodForm=document.getElementById('foodForm');
if(foodForm && foodForm.parentElement){
 foodForm.parentElement.insertBefore(panel,foodForm);
 panel.style.marginBottom='20px';
 panel.style.border='1px solid var(--border, #8885)';
 panel.style.padding='14px';
 panel.style.borderRadius='12px';
}else document.getElementById('day').prepend(panel);
const el=id=>document.getElementById(id);
const norm2=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
Object.assign(foods,{
 'Pão de leite (estimativa)':[300,8,52,7],
 'Requeijão cremoso (estimativa)':[257,9,3,23],
 'Café com leite sem açúcar (estimativa)':[32,1.7,2.5,1.7],
 'Suco de frutas sem açúcar (estimativa)':[45,.5,10,.1],
 'Cuscuz com calabresa (estimativa)':[190,6,24,8],
 'Mingau de tapioca (estimativa)':[115,3,19,3],
 'Frango frito (estimativa)':[260,24,8,15],
 'Molho de frango (caldo)':[65,3,5,4],
 'Pepino cru':[15,.7,3.6,.1],
 'Repolho cru':[25,1.3,5.8,.1],
 'Tomate cru':[18,.9,3.9,.2],
 'Alface crua':[15,1.4,2.9,.2]
});
const units={ 'colher de sopa':15,'colheres de sopa':15,'colher de servir':30,'colheres de servir':30,'colher':15,'colheres':15,'concha':100,'conchas':100,'copo':200,'copos':200,'xicara':200,'xicaras':200,'fatia':25,'fatias':25,'unidade':50,'unidades':50,'file':100,'files':100,'prato':250,'pratos':250,'g':1,'grama':1,'gramas':1,'ml':1};
const specific={'ovo cozido':50,'ovo frito (sem oleo adicionado)':50,'banana':90,'mamao':150,'maca':130,'pao frances':50,'peito de frango grelhado':100,'carne moida magra cozida':100};
const alias={'pao de leite':'Pão de leite (estimativa)','paes de leite':'Pão de leite (estimativa)','requeijao':'Requeijão cremoso (estimativa)','cafe com leite sem acucar':'Café com leite sem açúcar (estimativa)','suco de frutas sem acucar':'Suco de frutas sem açúcar (estimativa)','suco de fruta sem acucar':'Suco de frutas sem açúcar (estimativa)','cuscuz com calabresa':'Cuscuz com calabresa (estimativa)','mingau de tapioca':'Mingau de tapioca (estimativa)','frango frito com caldo':'Frango frito (estimativa)','frango frito':'Frango frito (estimativa)','caldo':'Molho de frango (caldo)','caldo de frango':'Molho de frango (caldo)','salada de pepino':'Pepino cru','pepino':'Pepino cru','repolho':'Repolho cru','tomate':'Tomate cru','alface':'Alface crua','arroz':'Arroz cozido','feijao':'Feijão cozido','frango':'Peito de frango grelhado','peito de frango':'Peito de frango grelhado','carne moida':'Carne moída magra cozida','ovo':'Ovo cozido','ovos':'Ovo cozido','pao':'Pão francês','leite':'Leite integral','cuscuz':'Cuscuz de milho cozido','batata doce':'Batata-doce cozida','macarrao':'Macarrão cozido','aipim':'Aipim cozido','inhame':'Inhame cozido','oleo':'Óleo de soja','lentilha':'Lentilha cozida','legumes':'Legumes cozidos','salada':'Salada de folhas e tomate','cafe':'Café sem açúcar','ovo frito':'Ovo frito (sem óleo adicionado)','ovos fritos':'Ovo frito (sem óleo adicionado)'};
const numberWords={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,meia:0.5,meio:0.5};
let pending=[],kind='Almoço';
function msg(who,t){let p=document.createElement('p');p.style.cssText='padding:10px;border-radius:12px;background:var(--soft);white-space:pre-wrap;overflow-wrap:anywhere';p.textContent=who+': '+t;el('assistantChat').append(p);el('assistantChat').scrollTop=el('assistantChat').scrollHeight;}
function findFood(s){let n=norm2(s).replace(/^(de|do|da|dos|das) /,'');return Object.keys(foods).find(k=>norm2(k)===n)||alias[n]||null}
function parse(raw){
 let s=norm2(raw).replace(/^(hoje\s+)?(eu\s+)?(no cafe da manha|no almoco|no lanche|no jantar)\s*[:,]?\s*/,'').replace(/[.!?]+$/,'').replace(/^(eu )?(comi|consumi|almocei|jantei|tomei)\s+/,'').replace(/^(no|na) (cafe da manha|almoco|lanche|jantar)[:, ]+/,'');
 // Preserve food names containing "e"; split before quantities or common foods.
 let parts=s.split(/;|\n|,(?!\d)|\s+e\s+(?=(?:\d|um\b|uma\b|dois\b|duas\b|tres\b|quatro\b|cinco\b|seis\b|sete\b|oito\b|nove\b|dez\b|meia\b|meio\b))|\s+e\s+(?=(?:cafe|suco|mingau|cuscuz|requeijao|arroz|feijao|frango|salada|leite)\b)/).map(x=>x.trim()).filter(Boolean);
 return parts.map(part=>{
 let m=part.match(/^(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|meia|meio)\s+(.+)$/);
 if(!m){let key=findFood(part.replace(/^(um|uma) /,''));return {key,qty:0,raw:part,reason:key?'Informe a quantidade em gramas ou ml':'Selecione o alimento e informe a quantidade',approx:true};}
 let count=numberWords[m[1]]??Number(m[1].replace(',','.')),rest=m[2],unit=Object.keys(units).sort((a,b)=>b.length-a.length).find(u=>rest.startsWith(u+' ')||rest===u);
 let name=unit?rest.slice(unit.length).trim():rest;
 let key=findFood(name);
 if(!key)key=findFood(name.replace(/^(de|do|da) /,''));
 if(!key&&unit&&['unidade','unidades','fatia','fatias','file','files'].includes(unit)){key=findFood(name.replace(/s$/,''))}
 if(!key&&!unit){key=findFood(rest.replace(/s$/,''))}
 let liquid=key&&['Leite integral','Café sem açúcar','Café com leite sem açúcar (estimativa)','Suco de frutas sem açúcar (estimativa)','Mingau de tapioca (estimativa)'].includes(key);
 let factor=unit?units[unit]:key?(specific[norm2(key)]||50):0;
 if(key==='Pão de leite (estimativa)'&&!unit)factor=50;
 if(unit&&['unidade','unidades'].includes(unit)&&key)factor=specific[norm2(key)]||50;
 if(unit&&['file','files'].includes(unit)&&key)factor=specific[norm2(key)]||100;
 if(liquid&&unit&&!['ml','copo','copos','xicara','xicaras'].includes(unit))factor=0;
 if(!liquid&&unit==='ml')factor=0;
 let qty=count*factor;
 return {key,qty:qty>0&&qty<=5000?qty:0,raw:part,reason:!key?'Alimento não reconhecido':!qty?'Informe a porção':'',unit:liquid?'ml':'g',approx:!!unit&&!['g','grama','gramas','ml'].includes(unit)||!unit};
 });
}
function draw(){
 let out=el('assistantReview');out.replaceChildren();
 if(!pending.length)return;
 let title=document.createElement('h3');title.textContent='Confira as porções';out.append(title);let hint=document.createElement('p');hint.textContent='Revise cada alimento e ajuste a quantidade em g ou ml. Itens não reconhecidos precisam ser selecionados. As medidas caseiras são estimativas.';out.append(hint);
 let totals=[0,0,0,0],valid=true;
 pending.forEach((x,i)=>{
 let row=document.createElement('div');row.className='stat';row.style.marginBottom='8px';
 let sel=document.createElement('select');sel.setAttribute('aria-label','Alimento '+(i+1));sel.add(new Option('Selecione o alimento',''));Object.keys(foods).forEach(k=>sel.add(new Option(k,k)));sel.value=x.key||'';
 let inp=document.createElement('input');inp.type='number';inp.min='0.1';inp.max='5000';inp.step='any';inp.value=x.qty||'';inp.setAttribute('aria-label','Quantidade em g ou ml');
 let note=document.createElement('p');note.className='muted';
 function label(){note.textContent='Unidade: '+(x.key&&['Leite integral','Café sem açúcar','Café com leite sem açúcar (estimativa)','Suco de frutas sem açúcar (estimativa)','Mingau de tapioca (estimativa)'].includes(x.key)?'ml':'g')+(x.approx?' · Medida caseira aproximada':'');}
 label();sel.onchange=()=>{x.key=sel.value;label();update()};inp.oninput=()=>{x.qty=Number(inp.value);update()};
 let labelEl=document.createElement('p');labelEl.textContent=x.raw+(x.reason?' · '+x.reason:'');
 row.append(labelEl,sel,inp,note);out.append(row);
 });
 let summary=document.createElement('p');let select=document.createElement('select');select.setAttribute('aria-label','Refeição');['Café da manhã','Almoço','Lanche','Jantar','Outros'].forEach(k=>select.add(new Option(k,k)));select.value=kind;select.onchange=()=>kind=select.value;
 let saveBtn=document.createElement('button');saveBtn.type='button';saveBtn.textContent='Salvar no diário';
 function update(){totals=[0,0,0,0];valid=pending.every(x=>foods[x.key]&&Number.isFinite(x.qty)&&x.qty>0&&x.qty<=5000);if(valid)pending.forEach(x=>foods[x.key].forEach((v,i)=>totals[i]+=v*x.qty/100));saveBtn.disabled=!valid;summary.textContent=valid?'Estimativa: '+totals.map(v=>Math.round(v*10)/10).map((v,i)=>v+[' kcal',' g proteína',' g carboidratos',' g gorduras'][i]).join(' · '):'Selecione os alimentos e informe as quantidades.';}
 saveBtn.onclick=()=>{update();if(!valid)return;let food=pending.map(x=>x.key+' '+x.qty+' '+(['Leite integral','Café sem açúcar','Café com leite sem açúcar (estimativa)','Suco de frutas sem açúcar (estimativa)','Mingau de tapioca (estimativa)'].includes(x.key)?'ml':'g')).join('; ');let t=totals.map(v=>Math.round(v*10)/10);day().meals.push({kind,food,cal:t[0],pro:t[1],carb:t[2],fat:t[3]});save();render();msg('Assistente','Refeição registrada no diário da data selecionada.');pending=[];out.replaceChildren();};
 out.append(summary,select,saveBtn);update();
}
el('assistantForm').onsubmit=e=>{e.preventDefault();let raw=el('assistantInput').value.trim();if(!raw)return;msg('Você',raw);pending=parse(raw);let missing=pending.filter(x=>!x.key||!x.qty).length;msg('Assistente',missing?'Identifiquei '+pending.length+' item(ns). Há '+missing+' item(ns) que precisam de alimento ou quantidade. Complete os campos abaixo antes de salvar.':'Identifiquei '+pending.length+' item(ns). Confira as porções e a estimativa abaixo antes de salvar.');draw();el('assistantInput').value='';};
el('assistantClear').onclick=()=>{pending=[];el('assistantChat').replaceChildren();el('assistantReview').replaceChildren();el('assistantInput').value='';msg('Assistente','Olá! Descreva sua refeição. Ex.: 3 colheres de sopa de arroz; 1 concha de feijão; 1 filé de frango.');};
el('assistantClear').click();
el('estimateBtn').onclick=()=>{let raw=el('estimateText').value.trim();if(!raw){el('estimateResult').textContent='Descreva a refeição primeiro.';return;}el('assistantInput').value=raw;el('assistantForm').requestSubmit();el('assistantPanel').scrollIntoView({behavior:'smooth',block:'start'});el('estimateResult').textContent='Descrição enviada à Assistente Evolução. Confira as porções acima.';};
el('estimateText').placeholder='Ex.: Comi 2 colheres de servir de arroz, uma concha de feijão e frango frito';
})();
