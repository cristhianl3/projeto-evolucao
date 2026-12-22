/* Sincronização Supabase: dados locais permanecem disponíveis sem conexão. */
(()=>{
const cfgKey='evolucaoCloudConfig', sessKey='evolucaoCloudSession', ownerKey='evolucaoCloudOwner';
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const defaultConfig={url:'https://ktanxscilvnnkptgpwxr.supabase.co',key:'sb_publishable_Cs0Al-ATPFf1-Z-QUH0I7g_yozvLh6S'};
let cfg=defaultConfig, session=read(sessKey), revision=null, baseline=null, busy=false, paused=false, timer;
const originalSave=window.save;
const stable=v=>JSON.stringify(v,function(k,x){return x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(n=>[n,x[n]])):x});
const snapshot=()=>stable(db);
const markKey='evolucaoCloudBaseline';
function mark(){try{write(markKey,{owner:session.user.id,revision,baseline});}catch(e){say('Não foi possível salvar o estado da sincronização.');}}

const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');
const panel=document.createElement('section');panel.id='cloudPanel';
panel.innerHTML='<h2>Sincronização entre dispositivos</h2><p class="muted">Entre na mesma conta para acessar seus dados no computador e no celular.</p><div id="cloudStatus"></div><div id="cloudControls"></div>';
document.querySelector('header').after(panel);
panel.querySelector('#cloudStatus').append(status);
const controls=panel.querySelector('#cloudControls');
const say=s=>status.textContent=s;
const btn=(label,fn)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
const field=(label,type,value='')=>{let l=document.createElement('label');l.textContent=label;let i=document.createElement('input');i.type=type;i.value=value;i.required=true;l.append(i);return [l,i]};
async function request(path,options={},auth=true){
 if(!cfg)throw Error('Configure o Supabase primeiro.');
 if(auth&&session&&session.expires_at*1000<Date.now()+60000){
  let t=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:session.refresh_token})},false);session=t;write(sessKey,t);
 }
 const res=await fetch(cfg.url+path,{...options,headers:{apikey:cfg.key,'Content-Type':'application/json',...(auth&&session?{Authorization:'Bearer '+session.access_token}:{}),...(options.headers||{})}});
 const raw=await res.text();let data;try{data=raw?JSON.parse(raw):null}catch{data=null}
 if(!res.ok)throw Error(data?.msg||data?.message||data?.error_description||'Falha na conexão ('+res.status+').');
 return data;
}
function valid(d){return d&&typeof d==='object'&&d.days&&typeof d.days==='object'&&d.goals&&typeof d.goals==='object'}
async function row(){let a=await request('/rest/v1/evolucao_dados?user_id=eq.'+encodeURIComponent(session.user.id)+'&select=dados,versao');return a[0]||null}
async function put(data,ver){
 const uid=session.user.id;
 if(ver===null){await request('/rest/v1/evolucao_dados',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({user_id:uid,dados:data,versao:1})});return 1;}
 let a=await request('/rest/v1/evolucao_dados?user_id=eq.'+encodeURIComponent(uid)+'&versao=eq.'+ver,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({dados:data,versao:ver+1,atualizado_em:new Date().toISOString()})});
 if(!a?.length)throw Error('Os dados foram alterados em outro dispositivo. Sincronização pausada.');return ver+1;
}
function adopt(r){if(!valid(r.dados))throw Error('Dados da nuvem inválidos.');db=r.dados;originalSave();revision=r.versao;baseline=snapshot();window.render();paused=false;write(ownerKey,session.user.id);mark();}
function choice(r){
 paused=true;controls.replaceChildren();say('Há dados na nuvem e dados locais. Escolha qual conjunto manter; a escolha substitui o outro.');
 controls.append(btn('Usar dados da nuvem',()=>{if(confirm('Substituir os dados locais pelos da nuvem?')){try{adopt(r);show();say('Dados da nuvem carregados.')}catch(e){say(e.message)}}}),btn('Enviar dados deste dispositivo',async()=>{if(!confirm('Substituir os dados da nuvem pelos dados deste dispositivo?'))return;try{revision=await put(JSON.parse(snapshot()),r.versao);baseline=snapshot();write(ownerKey,session.user.id);paused=false;show();say('Dados enviados.')}catch(e){say(e.message);}}));
 controls.append(btn('Sair da conta',logout));
}
async function initialize(){
 if(!session)return;
 try{let r=await row(), owner=read(ownerKey);
 if(r){
 const saved=read(markKey),local=snapshot();
 if(stable(r.dados)===local){revision=r.versao;baseline=local;write(ownerKey,session.user.id);mark();paused=false;show();say('Sincronizado.');}
 else if(saved&&saved.owner===session.user.id&&owner===session.user.id){
 revision=saved.revision;baseline=saved.baseline;paused=false;show();await sync();
 }else choice(r);
 }
 else {if(owner&&owner!==session.user.id){paused=true;show();say('Este navegador contém dados de outra conta. Exporte um backup e confirme antes de enviar.');controls.append(btn('Enviar dados locais para esta conta',async()=>{if(confirm('Enviar os dados locais para esta conta?'))await uploadFirst();}));}else await uploadFirst();}
 }catch(e){paused=true;show();say('Não foi possível conectar: '+e.message);}
}
async function uploadFirst(){try{let snap=snapshot();revision=await put(JSON.parse(snap),null);baseline=snap;write(ownerKey,session.user.id);mark();paused=false;show();say('Dados enviados à nuvem.');if(snapshot()!==baseline)schedule();}catch(e){paused=true;show();say(e.message);}}
async function sync(){
 if(!session||paused||busy||revision===null)return;
 busy=true;
 try{let r=await row();if(!r)throw Error('Registro na nuvem não encontrado.');
 let local=snapshot(),changed=local!==baseline,remote=r.versao!==revision;
 if(remote&&changed){choice(r);return;}
 if(remote){adopt(r);say('Atualizado pela nuvem.');}
 else if(changed){revision=await put(JSON.parse(local),revision);baseline=local;mark();say('Sincronizado.');}
 }catch(e){say('Sincronização pendente: '+e.message);if(e.message.includes('outro dispositivo')){paused=true;show();controls.append(btn('Resolver conflito',initialize));}}
 finally{busy=false;if(!paused&&snapshot()!==baseline)schedule();}
}
function schedule(){clearTimeout(timer);timer=setTimeout(sync,900);}
window.save=function(){originalSave();if(session&&!paused)schedule();};
function logout(){if(!confirm('Sair da conta? Os dados locais continuarão neste navegador.'))return;session=null;write(sessKey,null);revision=null;baseline=null;paused=false;show();say('Sessão encerrada. Dados locais mantidos.');}
function show(){
 controls.replaceChildren();
 if(session){controls.append(btn('Sincronizar agora',()=>paused?initialize():sync()),btn('Sair da conta',logout));return;}
 if(!cfg){let f=document.createElement('form'),[a,url]=field('URL do projeto Supabase','url'),[b,key]=field('Chave pública (publishable ou anon)','text');f.append(a,b);let go=document.createElement('button');go.textContent='Salvar configuração';f.append(go);f.onsubmit=e=>{e.preventDefault();let u=url.value.trim().replace(/\/$/,'');if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(u)){say('Informe a URL HTTPS do projeto Supabase.');return;}if(key.value.trim().startsWith('sb_secret_')){say('Use somente a chave pública, nunca a secreta.');return;}cfg={url:u,key:key.value.trim()};write(cfgKey,cfg);show();say('Configuração salva. Entre ou crie sua conta.');};controls.append(f);return;}
 let f=document.createElement('form'),[a,email]=field('E-mail','email'),[b,pass]=field('Senha','password');pass.minLength=6;pass.autocomplete='current-password';f.append(a,b);let actions=document.createElement('div');actions.className='actions';let login=document.createElement('button');login.textContent='Entrar';actions.append(login);
 async function auth(signup){if(!f.reportValidity())return;try{say('Conectando…');let t=await request(signup?'/auth/v1/signup?redirect_to='+encodeURIComponent('https://cristhianl3.github.io/projeto-evolucao/'):'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:email.value,password:pass.value})},false);if(!t?.access_token){say('Confira seu e-mail para confirmar o cadastro e depois entre.');return;}session=t;write(sessKey,t);revision=null;baseline=null;paused=false;show();await initialize();}catch(e){say(e.message);}}
 f.onsubmit=e=>{e.preventDefault();auth(false)};actions.append(btn('Criar conta',()=>auth(true)));actions.append(btn('Reenviar confirmação',async()=>{if(!email.reportValidity())return;try{await request('/auth/v1/resend?redirect_to='+encodeURIComponent('https://cristhianl3.github.io/projeto-evolucao/'),{method:'POST',body:JSON.stringify({type:'signup',email:email.value.trim()})},false);say('Se o cadastro estiver pendente, um novo e-mail será enviado. Confira também o spam.');}catch(e){say(e.message);}}));f.append(actions);controls.append(f);
}
show();if(session)initialize();else say(cfg?'Entre para sincronizar.':'Configure o banco para ativar a sincronização.');
window.addEventListener('online',()=>{if(session){if(paused)initialize();else sync()}});window.addEventListener('focus',()=>{if(session&&!paused)sync()});setInterval(()=>{if(!document.hidden&&navigator.onLine){if(session&&paused&&revision===null&&!controls.textContent.includes('Usar dados da nuvem'))initialize();else sync()}},15000);
})();
