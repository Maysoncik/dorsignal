(() => {
const cfg=window.DORSIGNAL_CONFIG||{};
const configured=cfg.SUPABASE_URL?.includes('.supabase.co')&&!cfg.SUPABASE_URL.includes('YOUR-PROJECT')&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes('YOUR_');
const db=configured&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);let user=null,registerMode=false,items=[],selected=null,picking=false,map,markers=[],tempMarker=null;
const demo=[{id:'d1',type:'Яма / выбоина',address:'Тверская улица · демонстрационная отметка',description:'Пример повреждения. Это не реальная дорожная информация.',severity:'high',status:'open',lat:55.765, lng:37.605, confirmations:4,created_at:new Date().toISOString(),demo:true},{id:'d2',type:'Просадка асфальта',address:'Садовое кольцо · демонстрационная отметка',description:'Пример отметки, добавленной для показа интерфейса.',severity:'medium',status:'open',lat:55.773,lng:37.635,confirmations:2,created_at:new Date().toISOString(),demo:true},{id:'d3',type:'Трещина',address:'Земляной Вал · демонстрационная отметка',description:'Тестовая точка. Не использовать для выбора маршрута.',severity:'low',status:'fixed',lat:55.752,lng:37.655,confirmations:6,created_at:new Date().toISOString(),demo:true}];

function toast(s){
  const t=$('toast');
  t.textContent=s;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>t.classList.remove('show'),2800);
}

function open(id){
  const element=$(id);

  if(!element){
    console.error('Элемент не найден:',id);
    return;
  }

  element.classList.add('open');
}

function close(id){
  $(id).classList.remove('open');
}

document.querySelectorAll('[data-close]').forEach(b=>{
  b.onclick=()=>close(b.dataset.close);
});

document.querySelectorAll('.overlay').forEach(o=>{
  o.addEventListener('click',e=>{
    if(e.target===o)close(o.id);
  });
});
function statusText(s){return s==='fixed'?'Устранено':s==='review'?'На проверке':'Активно'}function sevText(s){return s==='high'?'Высокая':s==='low'?'Низкая':'Средняя'}
function markerIcon(s){let c=s==='fixed'?'#57c69a':s==='review'?'#e6ad4d':'#f05b50';return L.divIcon({className:'',html:`<div style="width:28px;height:28px;border:3px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${c};box-shadow:0 2px 9px #0009"><b style="display:block;transform:rotate(45deg);text-align:center;color:#17212a;font-size:15px;line-height:22px">!</b></div>`,iconSize:[28,28],iconAnchor:[14,28]})}
  function initMap(){
  map=L.map('map',{
    zoomControl:true
  }).setView([55.7558,37.6173],11);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,
    attribution:'© OpenStreetMap'
  }).addTo(map);

  setTimeout(()=>{
    map.invalidateSize();
  },300);

  window.addEventListener('resize',()=>{
    map.invalidateSize();
  });

  map.on('click',e=>{
    if(!picking)return;

    setCoords(e.latlng.lat,e.latlng.lng);
    picking=false;

    toast('Местоположение выбрано');
    open('reportModal');
  });
}
function setCoords(lat,lng){$('lat').value=lat;$('lng').value=lng;$('coordsText').textContent=`Координаты: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;if(tempMarker)map.removeLayer(tempMarker);tempMarker=L.marker([lat,lng]).addTo(map)}
function draw(){markers.forEach(m=>map.removeLayer(m));markers=[];items.forEach(it=>{if(!Number.isFinite(Number(it.lat))||!Number.isFinite(Number(it.lng)))return;const m=L.marker([it.lat,it.lng],{icon:markerIcon(it.status)}).addTo(map);m.on('click',()=>showDetail(it));m.bindTooltip(it.type);markers.push(m)});$('countAll').textContent=items.length;$('countOpen').textContent=items.filter(x=>x.status!=='fixed').length;$('countVerified').textContent=items.filter(x=>(x.confirmations||0)>=3).length;const list=$('issueList');list.innerHTML='';if(!items.length){list.innerHTML='<div class="empty">Пока нет отметок. Можно добавить первую.</div>';return}items.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).forEach(it=>{const el=document.createElement('article');el.className='issue';const title=document.createElement('div');title.className='issue-title';const name=document.createElement('span');name.textContent=it.type;const pill=document.createElement('span');pill.className='pill '+(it.status==='fixed'?'fixed':it.status==='review'?'review':'');pill.textContent=statusText(it.status);title.append(name,pill);const meta=document.createElement('div');meta.className='issue-meta';meta.textContent=`${it.address||'Москва'} · Опасность: ${sevText(it.severity)} · Подтверждений: ${it.confirmations||0}`;const desc=document.createElement('div');desc.className='issue-desc';desc.textContent=it.description||'';el.append(title,meta,desc);el.onclick=()=>showDetail(it);list.append(el)})}
function showDetail(it){selected=it; $('detailTitle').textContent=it.type;$('detailBody').innerHTML='';[['Местоположение',it.address||'Москва'],['Опасность',sevText(it.severity)],['Статус',statusText(it.status)],['Подтверждения',String(it.confirmations||0)],['Описание',it.description||'Нет описания']].forEach(([k,v])=>{const d=document.createElement('div');d.className='detail-line';const b=document.createElement('b');b.textContent=k+': ';d.append(b,document.createTextNode(v));$('detailBody').append(d)});$('confirmBtn').disabled=!db||!user||it.demo;$('fixedBtn').disabled=!db||!user||it.demo;open('detailModal')}
async function load(){if(!db){items=demo;draw();$('connection').textContent='● демо-режим';return}$('connection').textContent='● подключаемся';const {data,error}=await db.from('road_reports').select('*').order('created_at',{ascending:false}).limit(300);if(error){toast('Не удалось загрузить базу: '+error.message);items=demo;$('connection').textContent='● ошибка подключения';draw();return}const {data:votes}=await db.from('road_confirmations').select('report_id');const counts={};(votes||[]).forEach(v=>counts[v.report_id]=(counts[v.report_id]||0)+1);items=(data||[]).map(r=>({...r,confirmations:counts[r.id]||0}));$('connection').textContent='● общая база подключена';draw()}
$('authOpen').onclick=async()=>{if(user&&db){await db.auth.signOut();user=null;$('authOpen').textContent='Войти';toast('Вы вышли из аккаунта');return}registerMode=false;updateAuth();open('authModal')};function updateAuth(){$('authTitle').textContent=registerMode?'Регистрация':'Войти';$('authSubmit').textContent=registerMode?'Создать аккаунт':'Войти';$('switchText').textContent=registerMode?'Уже есть аккаунт?':'Нет аккаунта?';$('switchAuth').textContent=registerMode?'Войти':'Зарегистрироваться'}$('switchAuth').onclick=()=>{registerMode=!registerMode;updateAuth()};
$('authForm').onsubmit=async e=>{e.preventDefault();if(!db){toast('Сначала подключите Supabase — инструкция в README');return}const email=$('email').value.trim(),password=$('password').value;if(registerMode){const {data,error}=await db.auth.signUp({email,password});if(error){toast(error.message);return}toast(data.session?'Аккаунт создан':'Проверьте почту и подтвердите регистрацию')}else{const {data,error}=await db.auth.signInWithPassword({email,password});if(error){toast(error.message);return}user=data.user;toast('Вход выполнен')}close('authModal');$('authOpen').textContent='Выйти';};

if(db){db.auth.getUser().then(({data})=>{user=data.user;if(user)$('authOpen').textContent='Выйти'});db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;$('authOpen').textContent=user?'Выйти':'Войти'})}
function requireAuth(){if(!user){toast('Для этого действия нужно войти или зарегистрироваться');open('authModal');return false}if(!db){toast('Общая база ещё не подключена. Следуйте README.');return false}return true}
$('addOpen').onclick=()=>{
  if(!requireAuth())return;

  if(!$('reportModal').classList.contains('open')){
    $('reportForm').reset();
    $('lat').value='';
    $('lng').value='';
    $('coordsText').textContent='Точка на карте не выбрана';
  }

  open('reportModal');
};

$('pickLocation').onclick=()=>{
  close('reportModal');
  picking=true;
  toast('Нажмите нужную точку на карте');

  document.getElementById('map').scrollIntoView({
    behavior:'smooth',
    block:'center'
  });
};

$('useGPS').onclick=()=>{if(!navigator.geolocation){toast('Геолокация не поддерживается');return}navigator.geolocation.getCurrentPosition(p=>{setCoords(p.coords.latitude,p.coords.longitude);map.setView([p.coords.latitude,p.coords.longitude],16);toast('Геопозиция получена')},()=>toast('Не удалось получить геопозицию. Разрешите доступ в браузере.'),{enableHighAccuracy:true,timeout:10000})};$('locate').onclick=()=>$('useGPS').click();
$('reportForm').onsubmit=async e=>{e.preventDefault();if(!requireAuth())return;const lat=Number($('lat').value),lng=Number($('lng').value);if(!lat||!lng){toast('Выберите точку на карте или геопозицию');return}const row={user_id:user.id,type:$('type').value,address:$('address').value.trim(),description:$('description').value.trim(),severity:$('severity').value,status:'open',lat,lng};const {error}=await db.from('road_reports').insert(row);if(error){toast('Не удалось опубликовать: '+error.message);return}close('reportModal');toast('Отметка опубликована для всех пользователей');await load()};
$('confirmBtn').onclick=async()=>{if(!selected||!requireAuth())return;const {error}=await db.from('road_confirmations').insert({report_id:selected.id,user_id:user.id});if(error){toast(error.code==='23505'?'Вы уже подтверждали эту отметку':error.message);return}close('detailModal');toast('Спасибо за подтверждение');await load()};$('fixedBtn').onclick=async()=>{if(!selected||!requireAuth())return;const {error}=await db.from('road_reports').update({status:'fixed'}).eq('id',selected.id);if(error){toast(error.message);return}close('detailModal');toast('Статус обновлён');await load()};$('refresh').onclick=load;
if(db){db.channel('road-reports-live').on('postgres_changes',{event:'*',schema:'public',table:'road_reports'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'road_confirmations'},()=>load()).subscribe()}
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
if(!window.L){$('map').innerHTML='<div class="empty">Не удалось загрузить карту. Проверьте подключение к интернету.</div>'}else{initMap();load()}
})();
