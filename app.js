
(() => {
  const cfg = window.DORSIGNAL_CONFIG || {};

  const configured =
    cfg.SUPABASE_URL?.includes('.supabase.co') &&
    !cfg.SUPABASE_URL.includes('YOUR-PROJECT') &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_ANON_KEY.includes('YOUR_');

  const db = configured && window.supabase
    ? window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      )
    : null;

  const $ = id => document.getElementById(id);

  let user = null;
  let registerMode = false;
  let items = [];
  let selected = null;
  let picking = false;
  let map;
  let markers = [];
  let tempMarker = null;

  const demo = [
    {
      id: 'd1',
      type: 'Яма / выбоина',
      address: 'Тверская улица · демонстрационная отметка',
      description: 'Пример повреждения. Это не реальная дорожная информация.',
      severity: 'high',
      status: 'open',
      lat: 55.765,
      lng: 37.605,
      confirmations: 4,
      created_at: new Date().toISOString(),
      demo: true
    },
    {
      id: 'd2',
      type: 'Просадка асфальта',
      address: 'Садовое кольцо · демонстрационная отметка',
      description: 'Пример отметки, добавленной для показа интерфейса.',
      severity: 'medium',
      status: 'open',
      lat: 55.773,
      lng: 37.635,
      confirmations: 2,
      created_at: new Date().toISOString(),
      demo: true
    },
    {
      id: 'd3',
      type: 'Трещина',
      address: 'Земляной Вал · демонстрационная отметка',
      description: 'Тестовая точка. Не использовать для выбора маршрута.',
      severity: 'low',
      status: 'fixed',
      lat: 55.752,
      lng: 37.655,
      confirmations: 6,
      created_at: new Date().toISOString(),
      demo: true
    }
  ];

  // УВЕДОМЛЕНИЯ

  function toast(message) {
    const element = $('toast');

    element.textContent = message;
    element.classList.add('show');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      element.classList.remove('show');
    }, 2800);
  }

  // ОТКРЫТИЕ И ЗАКРЫТИЕ ОКОН

  function open(id) {
    const element = $(id);

    if (!element) {
      console.error('Элемент не найден:', id);
      return;
    }

    element.classList.add('open');
  }

  function close(id) {
    const element = $(id);

    if (element) {
      element.classList.remove('open');
    }
  }

  document.querySelectorAll('[data-close]').forEach(button => {
    button.onclick = () => close(button.dataset.close);
  });

  document.querySelectorAll('.overlay').forEach(overlay => {
    overlay.addEventListener('click', event => {
      if (event.target === overlay) {
        close(overlay.id);
      }
    });
  });

  // ТЕКСТОВЫЕ ОБОЗНАЧЕНИЯ

  function statusText(status) {
    if (status === 'fixed') return 'Устранено';
    if (status === 'review') return 'На проверке';
    return 'Активно';
  }

  function sevText(severity) {
    if (severity === 'high') return 'Высокая';
    if (severity === 'low') return 'Низкая';
    return 'Средняя';
  }

  // ИКОНКИ ОТМЕТОК

  function markerIcon(status) {
    const color =
      status === 'fixed' ? '#57c69a' :
      status === 'review' ? '#e6ad4d' :
      '#f05b50';

    return L.divIcon({
      className: '',
      html: `
        <div style="
          width:28px;
          height:28px;
          border:3px solid #fff;
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          background:${color};
          box-shadow:0 2px 9px #0009
        ">
          <b style="
            display:block;
            transform:rotate(45deg);
            text-align:center;
            color:#17212a;
            font-size:15px;
            line-height:22px
          ">!</b>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 28]
    });
  }

  // КАРТА

  function initMap() {
    map = L.map('map', {
      zoomControl: true
    }).setView([55.7558, 37.6173], 11);

    L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '© OpenStreetMap'
      }
    ).addTo(map);

    setTimeout(() => {
      map.invalidateSize();
    }, 300);

    window.addEventListener('resize', () => {
      map.invalidateSize();
    });

    map.on('click', event => {
      if (!picking) return;

      setCoords(
        event.latlng.lat,
        event.latlng.lng
      );

      picking = false;

      toast('Местоположение выбрано');
      open('reportModal');
    });
  }

  // УСТАНОВКА КООРДИНАТ

  function setCoords(lat, lng) {
    $('lat').value = lat;
    $('lng').value = lng;

    $('coordsText').textContent =
      `Координаты: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    if (tempMarker) {
      map.removeLayer(tempMarker);
    }

    tempMarker = L.marker([lat, lng]).addTo(map);
  }

  // ОТОБРАЖЕНИЕ ОТМЕТОК

  function draw() {
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    items.forEach(item => {
      if (
        !Number.isFinite(Number(item.lat)) ||
        !Number.isFinite(Number(item.lng))
      ) {
        return;
      }

      const marker = L.marker(
        [item.lat, item.lng],
        { icon: markerIcon(item.status) }
      ).addTo(map);

      marker.on('click', () => showDetail(item));
      marker.bindTooltip(item.type);

      markers.push(marker);
    });

    $('countAll').textContent = items.length;

    $('countOpen').textContent =
      items.filter(item => item.status !== 'fixed').length;

    $('countVerified').textContent =
      items.filter(item => (item.confirmations || 0) >= 3).length;

    const list = $('issueList');
    list.innerHTML = '';

    if (!items.length) {
      list.innerHTML = `
        <div class="empty">
          Пока нет отметок. Можно добавить первую.
        </div>
      `;
      return;
    }

    items
      .slice()
      .sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
      )
      .forEach(item => {
        const element = document.createElement('article');
        element.className = 'issue';

        const title = document.createElement('div');
        title.className = 'issue-title';

        const name = document.createElement('span');
        name.textContent = item.type;

        const pill = document.createElement('span');
        pill.className =
          'pill ' +
          (item.status === 'fixed'
            ? 'fixed'
            : item.status === 'review'
              ? 'review'
              : '');

        pill.textContent = statusText(item.status);

        title.append(name, pill);

        const meta = document.createElement('div');
        meta.className = 'issue-meta';
        meta.textContent =
          `${item.address || 'Москва'} · ` +
          `Опасность: ${sevText(item.severity)} · ` +
          `Подтверждений: ${item.confirmations || 0}`;

        const description = document.createElement('div');
        description.className = 'issue-desc';
        description.textContent = item.description || '';

        element.append(title, meta, description);

        element.onclick = () => showDetail(item);

        list.append(element);
      });
  }

  // ПОДРОБНОСТИ О ПОВРЕЖДЕНИИ

  function showDetail(item) {
    selected = item;

    $('detailTitle').textContent = item.type;
    $('detailBody').innerHTML = '';

    [
      ['Местоположение', item.address || 'Москва'],
      ['Опасность', sevText(item.severity)],
      ['Статус', statusText(item.status)],
      ['Подтверждения', String(item.confirmations || 0)],
      ['Описание', item.description || 'Нет описания']
    ].forEach(([key, value]) => {
      const element = document.createElement('div');
      element.className = 'detail-line';

      const label = document.createElement('b');
      label.textContent = key + ': ';

      element.append(label, document.createTextNode(value));

      $('detailBody').append(element);
    });

    $('confirmBtn').disabled = !db || !user || item.demo;
    $('fixedBtn').disabled = !db || !user || item.demo;

    open('detailModal');
  }

  // ЗАГРУЗКА ДАННЫХ ИЗ SUPABASE

  async function load() {
    if (!db) {
      items = demo;
      draw();

      $('connection').textContent = '● демо-режим';
      return;
    }

    $('connection').textContent = '● подключаемся';

    const { data, error } = await db
      .from('road_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300);

    if (error) {
      toast('Не удалось загрузить базу: ' + error.message);

      items = demo;
      $('connection').textContent = '● ошибка подключения';

      draw();
      return;
    }

    const { data: votes } = await db
      .from('road_confirmations')
      .select('report_id');

    const counts = {};

    (votes || []).forEach(vote => {
      counts[vote.report_id] =
        (counts[vote.report_id] || 0) + 1;
    });

    items = (data || []).map(report => ({
      ...report,
      confirmations: counts[report.id] || 0
    }));

    $('connection').textContent = '● общая база подключена';

    draw();
  }

  // АВТОРИЗАЦИЯ

  $('authOpen').onclick = async () => {
    if (user && db) {
      await db.auth.signOut();

      user = null;
      $('authOpen').textContent = 'Войти';

      toast('Вы вышли из аккаунта');
      return;
    }

    registerMode = false;
    updateAuth();
    open('authModal');
  };

  function updateAuth() {
    $('authTitle').textContent =
      registerMode ? 'Регистрация' : 'Войти';

    $('authSubmit').textContent =
      registerMode ? 'Создать аккаунт' : 'Войти';

    $('switchText').textContent =
      registerMode ? 'Уже есть аккаунт?' : 'Нет аккаунта?';

    $('switchAuth').textContent =
      registerMode ? 'Войти' : 'Зарегистрироваться';
  }

  $('switchAuth').onclick = () => {
    registerMode = !registerMode;
    updateAuth();
  };

  $('authForm').onsubmit = async event => {
    event.preventDefault();

    if (!db) {
      toast('Сначала подключите Supabase — инструкция в README');
      return;
    }

    const email = $('email').value.trim();
    const password = $('password').value;

    if (registerMode) {
      const { data, error } = await db.auth.signUp({
        email,
        password
      });

      if (error) {
        toast(error.message);
        return;
      }

      toast(
        data.session
          ? 'Аккаунт создан'
          : 'Проверьте почту и подтвердите регистрацию'
      );
    } else {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        toast(error.message);
        return;
      }

      user = data.user;
      toast('Вход выполнен');
    }

    close('authModal');
    $('authOpen').textContent = 'Выйти';
  };

  if (db) {
    db.auth.getUser().then(({ data }) => {
      user = data.user;

      if (user) {
        $('authOpen').textContent = 'Выйти';
      }
    });

    db.auth.onAuthStateChange((_event, session) => {
      user = session?.user || null;

      $('authOpen').textContent = user ? 'Выйти' : 'Войти';
    });
  }

  // ПРОВЕРКА АВТОРИЗАЦИИ

  function requireAuth() {
    if (!user) {
      toast('Для этого действия нужно войти или зарегистрироваться');
      open('authModal');
      return false;
    }

    if (!db) {
      toast('Общая база ещё не подключена. Следуйте README.');
      return false;
    }

    return true;
  }

  // ОТКРЫТИЕ ФОРМЫ ДОБАВЛЕНИЯ

  $('addOpen').onclick = () => {
    if (!requireAuth()) return;

    if (!$('reportModal').classList.contains('open')) {
      $('reportForm').reset();

      $('lat').value = '';
      $('lng').value = '';

      $('coordsText').textContent = 'Точка на карте не выбрана';

      if ($('addressSearchStatus')) {
        $('addressSearchStatus').textContent = '';
      }

      picking = false;

      if (tempMarker) {
        map.removeLayer(tempMarker);
        tempMarker = null;
      }
    }

    open('reportModal');
  };

  // ПОИСК АДРЕСА В МОСКВЕ

  $('searchAddress').onclick = async () => {
    const address = $('address').value.trim();
    const status = $('addressSearchStatus');
    const button = $('searchAddress');

    if (!address) {
      status.textContent = 'Сначала введи адрес';
      return;
    }

    button.disabled = true;
    status.textContent = 'Ищем адрес в Москве...';

    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: address + ', Москва, Россия',
        limit: '1',
        countrycodes: 'ru',
        viewbox: '36.8,56.0,37.97,55.1',
        bounded: '1'
      });

      const response = await fetch(
        'https://nominatim.openstreetmap.org/search?' + params,
        {
          headers: {
            'Accept-Language': 'ru'
          }
        }
      );

      if (!response.ok) {
        throw new Error('Ошибка поиска: ' + response.status);
      }

      const results = await response.json();

      if (!results.length) {
        status.textContent = 'Адрес в Москве не найден. Уточни его.';
        return;
      }

      const lat = Number(results[0].lat);
      const lng = Number(results[0].lon);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < 55 ||
        lat > 56 ||
        lng < 36 ||
        lng > 38
      ) {
        status.textContent = 'Найденное место находится за пределами Москвы.';
        return;
      }

      map.setView([lat, lng], 17);

      if (tempMarker) {
        map.removeLayer(tempMarker);
      }

      tempMarker = L.marker([lat, lng])
        .addTo(map)
        .bindPopup('Примерное место. Уточни точку нажатием на карту')
        .openPopup();

      picking = true;

      status.textContent =
        'Адрес найден. Нажми на точное место на карте.';

      close('reportModal');

      $('map').scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

      toast('Адрес найден. Укажи точное место на карте');

    } catch (error) {
      console.error('Ошибка поиска адреса:', error);

      status.textContent =
        'Не удалось найти адрес. Попробуй ещё раз.';
    } finally {
      button.disabled = false;
    }
  };

  // ВЫБОР ТОЧКИ ВРУЧНУЮ

  $('pickLocation').onclick = () => {
    close('reportModal');

    picking = true;

    toast('Нажмите нужную точку на карте');

    $('map').scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  };

  // ГЕОЛОКАЦИЯ

  $('useGPS').onclick = () => {
    if (!navigator.geolocation) {
      toast('Геолокация не поддерживается');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        setCoords(lat, lng);

        map.setView([lat, lng], 16);

        toast('Геопозиция получена');
      },
      () => {
        toast('Не удалось получить геопозицию. Разрешите доступ в браузере.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000
      }
    );
  };

  $('locate').onclick = () => {
    $('useGPS').click();
  };

  // ПУБЛИКАЦИЯ ПОВРЕЖДЕНИЯ

  $('reportForm').onsubmit = async event => {
    event.preventDefault();

    if (!requireAuth()) return;

    const latValue = $('lat').value;
    const lngValue = $('lng').value;

    if (!latValue || !lngValue) {
      toast('Сначала выберите точку на карте или геопозицию');
      return;
    }

    const lat = Number(latValue);
    const lng = Number(lngValue);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 55 ||
      lat > 56 ||
      lng < 36 ||
      lng > 38
    ) {
      toast('Выберите корректную точку в пределах Москвы');
      return;
    }

    const row = {
      user_id: user.id,
      type: $('type').value,
      address: $('address').value.trim(),
      description: $('description').value.trim(),
      severity: $('severity').value,
      status: 'open',
      lat,
      lng
    };

    const { error } = await db
      .from('road_reports')
      .insert(row);

    if (error) {
      toast('Не удалось опубликовать: ' + error.message);
      return;
    }

    close('reportModal');

    
toast('Отметка опубликована');

    $('reportForm').reset();
    $('lat').value = '';
    $('lng').value = '';
    $('coordsText').textContent = 'Точка на карте не выбрана';

    if (tempMarker) {
      map.removeLayer(tempMarker);
      tempMarker = null;
    }

    await load();
  };

  // ЗАПУСК ПРИЛОЖЕНИЯ

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.error('Ошибка Service Worker:', error);
    });
  }

  if (!window.L) {
    $('map').innerHTML =
      '<div class="empty">Не удалось загрузить карту. Проверьте подключение к интернету.</div>';
  } else {
    initMap();
    load();
  }

})();
