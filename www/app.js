// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();

// 오늘 진료 시간. 표(index.html)와 함께 고친다. 일요일부터 [시작, 끝, 점심시간이 있는지]
(function () {
  var HOURS = [null, [9.5, 18.5, 1], [9.5, 20.5, 1], [9.5, 18.5, 1], [9.5, 20.5, 1], [9.5, 18.5, 1], [9.5, 14, 0]];
  function say(h) { var n = Math.floor(h); return (n < 12 ? '오전 ' : '오후 ') + (n > 12 ? n - 12 : n) + '시' + (h % 1 ? ' ' + Math.round(h % 1 * 60) + '분' : ''); }
  function tell() {
    var t = new Date(Date.now() + 9 * 36e5), day = t.getUTCDay(), h = t.getUTCHours() + t.getUTCMinutes() / 60, today = HOURS[day], text;   // 한국 시각
    if (!today) text = '오늘은 쉽니다';
    else if (h < today[0]) text = '오늘은 ' + say(today[0]) + '에 엽니다';
    else if (h >= today[1]) text = '오늘 진료는 끝났습니다';
    else if (today[2] && h >= 13 && h < 14) text = '점심시간입니다. 2시에 다시 엽니다';
    else text = '오늘은 ' + say(today[1]) + '까지 진료합니다';
    document.getElementById('now').textContent = text;
    document.querySelectorAll('#week li').forEach(function (li) { li.classList.toggle('on', Number(li.dataset.day) === day); });
  }
  tell(); setInterval(tell, 60000);
})();

// 충치 단계 그림. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  // 이름, 설명, 치료 이름, 치료 설명, 비용표에서 찾을 이름
  var STAGES = [
    ['건강한 이', '겉은 단단한 법랑질이 감싸고, 신경은 안쪽 깊이 있습니다.'],
    ['겉에 생긴 충치', '법랑질에는 신경이 없어서 아직 아프지 않습니다.', '때우기', '썩은 곳만 걷어내고 그 자리를 메웁니다.', ['레진 때우기']],
    ['안쪽까지 간 충치', '상아질에 닿으면 찬 것이 시릴 수 있습니다.', '때우기', '썩은 곳을 걷어내고 본을 떠서 만든 조각으로 메웁니다.', ['세라믹으로 때우기']],
    ['신경까지 간 충치', '가만히 있어도 아플 수 있습니다.', '신경치료와 씌우기', '속을 채우고 겉을 새로 씌웁니다.', ['신경치료', '지르코니아 씌우기']],
    ['뿌리만 남은 이', '이를 살리기 어려울 수 있습니다.', '임플란트', '이를 뺀 자리에 나사를 심고 새 이를 올립니다.', ['임플란트']]];
  // 그림에 붙는 이름표: 글자, 가리키는 곳 x y z, 왼쪽(-1)이나 오른쪽(1), 이름표 높이
  var TAGS = [
    [['법랑질', -0.84, 0.92, 0, -1, 1.75], ['상아질', 0.62, 0.62, 0, 1, 1.75], ['신경', -0.02, 0.44, 0, 1, 0.2], ['잇몸뼈', 0, -1.5, 0, -1, -1.3]],
    [['충치', 0.08, 1.12, 0, 1, 1.75], ['신경', -0.02, 0.44, 0, -1, 0.2]],
    [['충치', 0.08, 1.05, 0, 1, 1.75], ['신경', -0.02, 0.44, 0, -1, 0.2]],
    [['충치', 0.08, 0.95, 0, 1, 1.75], ['신경', -0.02, 0.4, 0, -1, 0.2]],
    [['남은 뿌리', -0.62, -0.9, 0, -1, -0.9]]];
  var AFTER = [null, [['메운 곳', 0.08, 1.22, 0, 1, 1.75]], [['메운 곳', 0.08, 1.12, 0, 1, 1.75]], [['새로 씌운 겉', -0.8, 0.95, 0, -1, 1.75], ['채운 속', 0, 0.44, 0, 1, 0.2]], [['새 이', -0.4, 0.9, 0, -1, 1.75], ['나사', 0.2, -1, 0.2, 1, -1]]];
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var canvas = $('cv'), box = $('tags'), svg = $('lines'), deep = $('deep'), scene = null, stage = 0, treated = false, marks = [], timer;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tags() {
    box.textContent = svg.textContent = '';
    marks = ((treated ? AFTER : TAGS)[stage] || []).map(function (t) {
      var el = document.createElement('span'), line = document.createElementNS('http://www.w3.org/2000/svg', 'path'), dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      el.textContent = t[0]; dot.setAttribute('r', 4); box.appendChild(el); svg.appendChild(line); svg.appendChild(dot);
      return { t: t, el: el, line: line, dot: dot };
    });
  }
  function place(spot) {
    var mid = spot(0, 0, 0), up = spot(0, 1, 0), unit = mid[1] - up[1];
    marks.forEach(function (m) {
      var at = spot(m.t[1], m.t[2], m.t[3]), half = m.el.offsetWidth / 2, x = mid[0] + m.t[4] * unit * 1.62, y = mid[1] - m.t[5] * unit;
      x = Math.max(half + 8, Math.min(canvas.clientWidth - half - 8, x));
      m.el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
      m.line.setAttribute('d', 'M' + x + ' ' + y + 'L' + at[0] + ' ' + at[1]); m.dot.setAttribute('cx', at[0]); m.dot.setAttribute('cy', at[1]);
    });
  }
  function price(name) {
    var found = ''; document.querySelectorAll('#ct li').forEach(function (li) { if (li.querySelector('b').textContent === name) found = name + ' ' + li.querySelector('.p').textContent; });
    return found;
  }
  function draw() {
    var s = STAGES[stage]; if (!s[2]) treated = false;
    $('sn').textContent = treated ? s[2] : s[0]; $('sd').textContent = treated ? s[3] : s[1];
    $('sp').textContent = treated ? s[4].map(price).filter(Boolean).join(', ') : '';
    $('treat').hidden = !s[2]; $('treat').textContent = treated ? '치료 전으로' : '치료하면 이렇게 됩니다';
    deep.setAttribute('aria-valuetext', s[0]); deep.style.setProperty('--v', stage / 4);
    tags(); if (scene) { scene.stage(stage); if (treated) scene.treat(true); }
  }
  window.refreshPrice = draw;
  deep.addEventListener('input', function () { stage = Number(deep.value); treated = false; clearInterval(timer); draw(); });
  $('treat').addEventListener('click', function () { treated = !treated; clearInterval(timer); draw(); });
  function show(on) { document.querySelector('.three').hidden = !on; }
  function flat() { scene = null; clearInterval(timer); root.classList.remove('d3'); show(false); box.textContent = svg.textContent = ''; }
  if (!root.classList.contains('d3')) return;
  show(true); draw();
  function load() {
    import('./scene.js').then(function (m) { return m.start(canvas, { still: still, onLost: flat, onDraw: place }); }).then(function (s) {
      scene = s; draw(); canvas.classList.add('on');
    }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 진료 비용과 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  function drawMenu(items) {
    var box = document.getElementById('ct'), groups = {}; box.textContent = '';
    items.forEach(function (item) {
      var name = item.group || '진료', g = groups['$' + name];
      if (!g) { var one = add(box, 'article'), head = add(one, 'div'); add(head, 'h3', name); g = groups['$' + name] = { head: head, list: add(one, 'ul') }; }
      if (item.photo && !g.photo) {
        var img = add(g.head, 'img'); g.photo = true;
        img.alt = ''; img.width = 640; img.height = 480; img.loading = 'lazy'; img.onerror = function () { img.remove(); }; img.src = 'tooth-' + item.photo + '.jpg';
      }
      var li = add(g.list, 'li'), price = item.soldout ? '지금은 하지 않습니다' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price;
      add(li, 'b', item.name); add(li, 'span', item.text, 'd'); add(li, 'span', price, 'p');
    });
    window.refreshPrice();
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
