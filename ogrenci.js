/* Çalışıyorum — öğrenci sayfası (telefon).
   Öğretmenin RÇ Öğrenci Durum programındaki "Öğrenci Takip" formunu ya da RÇ Öğrenci Takip programının formunu öğrencinin doldurmasını sağlar.
   Bağlantıdaki b=rt → RÇ Öğrenci Takip (Firebase dalı /rt, hesaplar t{no}v{n}@rctakip.app); yoksa Öğrenci Durum (/rd).
   Ortak form kodu takip.js'tedir; bu dosya giriş, eşitleme ve takip.js'in kullandığı küçük yardımcıları sağlar. */
'use strict';
window.TK_OGR = true;
const RENKLER = [['#4b3fc4', '#8b5cf6'], ['#d0458f', '#f08a5d'], ['#1f8f8a', '#3cc0a0'], ['#2a6fc1', '#4fb0e8'], ['#e0861d', '#f2b84b'], ['#9b4bb5', '#d070c0'], ['#33313b', '#5d5a6e'], ['#c94a3f', '#e8846f']];
let db = { weeks: {}, students: {}, classes: {} };
const ui = {}, ACT = {}, PAGES = {};
let route = { page: 'takip', arg: null };
const now = () => Date.now() + (window.Ogr ? Ogr.off : 0); // sunucu saatine göre
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const trCmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'tr', { numeric: true, sensitivity: 'base' });
const get = (col, id) => { const r = (db[col] || {})[id]; return r && !r.deleted ? r : null; };
const live = col => Object.values(db[col] || {}).filter(r => r && !r.deleted);
function put(col, rec) { rec.updatedAt = now(); db[col][rec.id] = rec; Ogr.cache(); return rec; }
const settings = () => ({ school: (Ogr.info || {}).okul || '', teacher: (Ogr.info || {}).ogretmen || '' });
const classes = () => live('classes');
const studentsOf = () => live('students');
function initials(n) { return String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x.charAt(0).toLocaleUpperCase('tr')).join(''); }
function photoHTML(s) { return `<span class="ini">${esc(initials(s && s.name))}</span>`; }
function fval(id) { const e = document.getElementById(id); return e ? e.value.trim() : ''; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200); }
function ago(ts) { if (!ts) return 'henüz yok'; const d = (now() - ts) / 1000; if (d < 60) return 'az önce'; if (d < 3600) return Math.floor(d / 60) + ' dk önce'; if (d < 86400) return Math.floor(d / 3600) + ' saat önce'; return new Date(ts).toLocaleDateString('tr-TR'); }
function fetchTO(url, opt, ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(url, Object.assign({ signal: c.signal }, opt)).finally(() => clearTimeout(t)); }
function openModal(html) { $('#modalCard').innerHTML = html; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modalCard').innerHTML = ''; }
async function doPrint(html, title) { $('#print').innerHTML = html; const o = document.title; document.title = title; window.print(); setTimeout(() => { document.title = o; }, 1500); }
function render() {
  if (!Ogr.no) return Ogr.loginPage();
  $('#main').innerHTML = PAGES.takip(); if (PAGES.takip.after) PAGES.takip.after();
}
function go() { render(); window.scrollTo(0, 0); }
/* öğretmenden gelen mesajlar (en yeni üstte) */
/* Sayfa sürümü (hazirla.sh yazar). Android uygulamayı arka planda açık tuttuğu için öğrenci günlerce eski sayfayı çalıştırabiliyordu:
   yeni sürüm yayınlanınca (surum.txt) sayfa kendini yeniler; öğrenci o an yazı yazıyorsa bekler. Yazılanlar zaten telefona kaydedilmiş olur. */
const OGR_SURUM = '20261222191645';
let ogrSurumT = 0;
function ogrSurumKontrol(zorla) {
  if (OGR_SURUM.startsWith('__') || (!zorla && Date.now() - ogrSurumT < 600000)) return;
  ogrSurumT = Date.now();
  fetch('surum.txt?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
    t = String(t || '').trim(); if (!/^\d{8,}$/.test(t) || t === OGR_SURUM) return;
    try { if (sessionStorage.getItem('rct_yenilendi') === t) return; sessionStorage.setItem('rct_yenilendi', t); } catch (e) { }
    const yenile = () => { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { setTimeout(yenile, 5000); return; } try { Ogr.cache && Ogr.no && Ogr.cache(); } catch (e) { } location.replace(location.pathname + '?v=' + t + location.hash); };
    yenile();
  }).catch(() => { });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ogrSurumKontrol(); });
setTimeout(() => ogrSurumKontrol(true), 3000);
/* Telefon bildirim durumu (Çalışıyorum 1.3+): {izin, pil, v} */
function ogrCihaz() {
  const o = { cihaz: window.RCApp ? 'app' : Ogr.ios ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'web' };
  if (window.RCApp) {
    try { o.av = RCApp.setCred ? (RCApp.version ? String(RCApp.version()) : '1.1') : '1.0'; } catch (e) { }
    try { if (RCApp.durum) Object.assign(o, JSON.parse(RCApp.durum())); } catch (e) { }
  }
  return o;
}
/* bildirimler kapalıysa / pil tasarrufu engelliyorsa öğrenciye uyarı */
function ogrBildUyari() {
  if (!window.RCApp || !RCApp.durum) return '';
  const d = ogrCihaz(); if (d.izin !== false && d.pil !== false) return '';
  let ert = 0; try { ert = +localStorage.getItem('rct_bu_ertele') || 0; } catch (e) { }
  if (d.izin !== false && Date.now() < ert) return ''; // pil uyarısı ertelenebilir; kapalı bildirim uyarısı her zaman çıkar
  return `<div class="card buyari">${d.izin === false
    ? `<b>🔕 Bildirimlerin kapalı</b><p>Öğretmeninin mesajları telefonuna bildirim olarak gelmiyor. Açmak için dokun, açılan ekranda <b>Bildirimlere izin ver</b>'i aç.</p><button class="btn grad sm" data-act="bAc">🔔 Bildirimleri aç</button>`
    : `<b>🔋 Mesajlar geç gelebilir</b><p>Telefonun pil tasarrufu yüzünden öğretmeninin mesajları geç gelebilir. Dokun ve <b>İzin ver</b> de.</p><button class="btn grad sm" data-act="pAc">İzin ver</button> <button class="btn ghost sm" data-act="bSonra">Sonra</button>`}</div>`;
}
ACT.bAc = () => { try { RCApp.bildirimAyar(); } catch (e) { } };
ACT.pAc = () => { try { RCApp.pilAyar(); } catch (e) { } };
ACT.bSonra = () => { try { localStorage.setItem('rct_bu_ertele', String(Date.now() + 3 * 86400000)); } catch (e) { } render(); };
/* gönderilmeyi bekleyen bilgi 10 dakikadan uzun süredir gidemediyse öğrenciye açıkça söyle */
function ogrGonderUyari() {
  const n = Object.keys(Ogr.pend || {}).length;
  if (!Ogr.no || !n || !(((Ogr.info || {}).kv || 0) >= 1) || (!Ogr.err && navigator.onLine !== false)) return '<div id="oGonder"></div>';
  return `<div id="oGonder" class="card buyari"><b>⚠ Son yazdıkların öğretmenine henüz gitmedi</b><p>${navigator.onLine === false ? 'İnternet bağlantın yok. Bağlanınca kendiliğinden gönderilir.' : 'İnternetini kontrol edip aşağıdaki düğmeye dokun.' + (Ogr.err ? ` <span class="muted" style="font-size:12.5px">(${esc(Ogr.err)})</span>` : '')}</p><button class="btn grad sm" data-act="gonderSimdi">⟳ Şimdi gönder</button></div>`;
}
ACT.gonderSimdi = () => { Ogr.setSync('gönderiliyor…'); Ogr.pull().then(() => toast('Gönderildi ✓')).catch(e => { Ogr.err = e.message || 'bağlantı hatası'; Ogr.setSync('gönderilemedi, tekrar denenecek'); toast('Gönderilemedi: ' + Ogr.err); }); };
/* öğretmene: hangi mesajları gördü (ekranda gösterilen en yeni mesajın zamanı) */
function ogrGor() {
  const m = Object.values((Ogr.info || {}).m || {}).filter(x => x && x.t);
  if (!m.length || !Ogr.no) return;
  const en = Math.max(...m.map(x => +x.at || 0));
  if (en > (Ogr.gorGitti || 0)) { Ogr.gorGitti = en; Ogr.rapor({ gor: en }, true); }
}
function ogrMsgs() {
  const uy = ogrGonderUyari() + ogrBildUyari();
  const m = Object.entries((Ogr.info || {}).m || {}).filter(([, x]) => x && x.t && !x.e).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (!m.length) return uy;
  let seen = 0; try { seen = +localStorage.getItem('rct_msg_seen_' + Ogr.no) || 0; } catch (e) { }
  const tarih = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const card = x => `<div class="msg${(x.at || 0) > seen ? ' yeni' : ''}"><div class="mh"><b>✉ ${esc(x.k || 'Öğretmenin')}</b>${(x.at || 0) > seen ? '<span class="chip">YENİ</span>' : ''}<small>${tarih(x.at)}</small></div><div class="mt">${esc(x.t)}</div>${ogrReplies(x)}</div>`;
  const yeni = m.filter(x => (x.at || 0) > seen);
  return uy + `<div class="card msgs">${(yeni.length ? yeni : m.slice(0, 1)).map(card).join('')}
    ${yeni.length ? `<button class="btn sm" data-act="msgSeen">Okudum ✓</button>` : ''}
    ${m.length > (yeni.length || 1) ? `<details><summary>Önceki mesajlar (${m.length - (yeni.length || 1)})</summary>${m.slice(yeni.length || 1).map(card).join('')}</details>` : ''}</div>`;
}
/* Bireysel mesaja (b: 1) cevap: y/{no}/{mesaj}/{cevap} — yalnız öğretmen görür */
function ogrReplies(x) {
  if (!x || x.b !== 1) return '';
  const rs = Object.entries((Ogr.y || {})[x.id] || {}).filter(([, r]) => r && r.t).map(([rid, r]) => Object.assign({ rid }, r)).sort((a, b) => (a.at || 0) - (b.at || 0));
  const tep = {}; Object.values((Ogr.info || {}).m || {}).forEach(t => { if (t && t.e && t.r) tep[t.r] = t.e; }); // öğretmenin cevaba emoji karşılığı
  const tarih = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return `${rs.map(r => `<div class="cvp"><small>Senin cevabın · ${tarih(r.at)}</small><div>${esc(r.t)}</div>${tep[r.rid] ? `<div class="tep" title="Öğretmeninin karşılığı"><span>${esc(tep[r.rid])}</span> <small>Öğretmenin</small></div>` : ''}</div>`).join('')}<button class="btn ghost sm" data-act="msgReply" data-id="${esc(x.id)}" style="margin-top:6px">↩ Cevap yaz</button>`;
}
ACT.msgReply = el => {
  const mid = el.dataset.id; const m = ((Ogr.info || {}).m || {})[mid] || {};
  openModal(`<h2>↩ Öğretmenine cevap yaz</h2><div class="card msgs" style="margin:0 0 10px"><div class="msg"><div class="mt">${esc(m.t || '')}</div></div></div>
    <textarea id="cvpT" maxlength="1000" style="min-height:110px" placeholder="Cevabını yaz… (yalnızca öğretmenin görür)"></textarea>
    <div class="actions"><button class="btn ghost" data-act="close">Vazgeç</button><button class="btn grad" id="cvpGo">Gönder</button></div>`);
  setTimeout(() => { const t = $('#cvpT'); if (t) t.focus(); }, 50);
  $('#cvpGo').onclick = async () => {
    const t = $('#cvpT').value.trim(); if (!t) return toast('Cevap boş');
    $('#cvpGo').disabled = true;
    const r = { t, at: now(), w: Ogr.sess.uid, s: { '.sv': 'timestamp' } };
    try {
      const j = await Ogr.req('y/' + Ogr.no + '/' + mid, 'POST', r);
      Ogr.y = Ogr.y || {}; Ogr.y[mid] = Object.assign({}, Ogr.y[mid], { [(j && j.name) || ('x' + now())]: { t, at: r.at } });
      ACT.msgSeen(); toast('Cevabın gönderildi ✓');
    } catch (e) { $('#cvpGo').disabled = false; toast(e.status === 401 || e.status === 403 ? 'Cevap gönderilemedi: öğretmenin cevap yazmayı henüz açmamış.' : 'Gönderilemedi: ' + e.message); }
  };
};
ACT.close = closeModal;
ACT.msgSeen = () => { const t = now(); try { localStorage.setItem('rct_msg_seen_' + Ogr.no, String(t)); localStorage.setItem('rct_msg_alert_' + Ogr.no, String(t)); } catch (e) { } if (window.RCApp && RCApp.seen) try { RCApp.seen(String(t)); } catch (e) { } closeModal(); render(); };
/* Yeni mesaj gelince ekranda uyarı (uygulama açıkken). Uygulama kapalıyken bildirimi telefondaki Çalışıyorum uygulaması gösterir (RCApp). */
function ogrMsgAlert() {
  if (!Ogr.no) return;
  ogrGor();
  const m = Object.entries((Ogr.info || {}).m || {}).filter(([, x]) => x && x.t).map(([id, x]) => Object.assign({ id }, x));
  let seen = 0, alerted = 0; try { seen = +localStorage.getItem('rct_msg_seen_' + Ogr.no) || 0; alerted = +localStorage.getItem('rct_msg_alert_' + Ogr.no) || 0; } catch (e) { }
  const yeni = m.filter(x => (x.at || 0) > Math.max(seen, alerted)).sort((a, b) => (a.at || 0) - (b.at || 0));
  if (!yeni.length) return;
  const son = Math.max(...yeni.map(x => x.at || 0));
  try { localStorage.setItem('rct_msg_alert_' + Ogr.no, String(son)); } catch (e) { }
  if (window.RCApp && RCApp.seen) try { RCApp.seen(String(son)); } catch (e) { } // ekranda gördü: telefon ayrıca bildirim göstermesin
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { }
  if (!$('#modal').hidden) { toast('✉ Öğretmeninden yeni mesaj var'); render(); return; }
  const tarih = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  openModal(`<h2>✉ ${yeni.length > 1 ? yeni.length + ' yeni mesaj' : 'Yeni mesaj'}</h2>${yeni.map(x => `<div class="card msgs" style="margin:0 0 10px"><div class="msg yeni"><div class="mh"><b>${esc(x.k || 'Öğretmenin')}</b><small>${tarih(x.at)}</small></div><div class="mt">${x.e ? `<span style="font-size:30px;vertical-align:middle">${esc(x.e)}</span> Öğretmenin cevabına karşılık verdi${x.t.includes('“') ? '<br><small style="color:#6b7280">' + esc(x.t.slice(x.t.indexOf('“'))) + '</small>' : ''}` : esc(x.t)}</div>${x.b === 1 ? `<button class="btn ghost sm" data-act="msgReply" data-id="${esc(x.id)}" style="margin-top:6px">↩ Cevap yaz</button>` : ''}</div></div>`).join('')}
    <div class="actions"><button class="btn ghost" data-act="close">Sonra</button><button class="btn grad" data-act="msgSeen">Okudum ✓</button></div>`);
  render();
}
/* Eski Çalışıyorum uygulaması (1.0, bildirim yok) → günde bir kez güncelleme önerisi; öğrenci tek dokunuşla indirip kurar.
   (Eski kabuk .apk bağlantısını tarayıcıda açar, indirilen dosya eskisinin üstüne kurulur, giriş ve bilgiler kalır.) */
function ogrUpdateAsk() {
  if (!window.RCApp || !Ogr.no) return;
  let ver = '1.0'; try { ver = RCApp.setCred ? (RCApp.version ? String(RCApp.version()) : '1.1') : '1.0'; } catch (e) { }
  if (parseFloat(ver) >= 1.3) return; // 1.2: beyaz ekran düzeltmesi; 1.3: bildirim durumu öğretmene gider, bildirimleri aç düğmesi
  let last = 0; try { last = +localStorage.getItem('rct_upd_ask') || 0; } catch (e) { }
  if (now() - last < 20 * 3600 * 1000 || !$('#modal').hidden) return;
  try { localStorage.setItem('rct_upd_ask', String(now())); } catch (e) { }
  openModal(`<h2>🔔 Çalışıyorum'u güncelle</h2>
    <p>${ver === '1.0' ? 'Yeni sürümde öğretmeninin mesajları, uygulama kapalıyken de telefonuna <b>bildirim</b> olarak gelir.' : 'Yeni sürümde öğretmeninin mesajları <b>bildirim</b> olarak daha düzenli gelir' + (ver === '1.1' ? ' ve uygulamanın bazen <b>beyaz ekranda kalması</b> sorunu düzeltildi' : '') + '.'}</p>
    <p class="muted" style="font-size:14px">“Güncelle”ye dokun → inen dosyayı aç → <b>Güncelle / Yükle</b>. Girişin ve bilgilerin silinmez.</p>
    <div class="actions"><button class="btn ghost" data-act="close">Sonra</button><a class="btn grad" href="https://rifatcay.github.io/calisiyor-muyum/indir/calisiyorum.apk" style="text-decoration:none">⇩ Güncelle</a></div>`);
}
/* telefondaki uygulamaya (Çalışıyorum APK 1.1+) arka plan bildirimi için giriş bilgisini ver */
function ogrNative() {
  if (!window.RCApp || !RCApp.setCred || !Ogr.no || !Ogr.sess || !Ogr.sess.rt) return;
  let seen = 0; try { seen = +localStorage.getItem('rct_msg_seen_' + Ogr.no) || 0; } catch (e) { }
  try { RCApp.setCred(JSON.stringify({ k: Ogr.cfg.k, d: Ogr.cfg.d, b: Ogr.cfg.b === 'rt' ? 'rt' : 'rd', no: Ogr.no, rt: Ogr.sess.rt, seen, tok: Ogr.TOKEN })); } catch (e) { }
}
function softRender() { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('#main').contains(a)) return; if (!$('#modal').hidden) return; render(); }

var Ogr; Ogr = {
  AUTH: 'https://identitytoolkit.googleapis.com/v1/', TOKEN: 'https://securetoken.googleapis.com/v1/token',
  off: 0, cfg: null, sess: null, no: '', info: null, token: null, tokenExp: 0, known: {}, pend: {}, sent: 0, err: '', es: [], pushT: null, busy: false, again: false, st: '', tab: 'giris',
  boot() {
    try { const t = JSON.parse(localStorage.getItem('rct_test') || 'null'); if (t) { this.AUTH = t.auth; this.TOKEN = t.token; } } catch (e) { }
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('k') && h.get('d')) { this.setCfg(h);  if (!this.ios) history.replaceState(null, '', location.pathname + location.search); }
    else { try { this.cfg = JSON.parse(localStorage.getItem('rct_cfg') || 'null'); } catch (e) { } }
    this.iosPrep();
    try { this.sess = JSON.parse(localStorage.getItem('rct_sess') || 'null'); } catch (e) { }
    $('#oMenu').onclick = () => this.menu();
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a && !a.disabled) { e.preventDefault(); const fn = ACT[a.dataset.act]; if (fn) fn(a); }
    });
    $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
    // öğrenci bir şey değiştirdi: o hafta “gönderilecekler”e girer ve hemen telefona kaydedilir (saat karşılaştırmasına güvenilmez)
    window.tkSaved = w => { if (w && w.wk) this.pend[w.wk] = 1; this.cache(); this.schedule(); };
    window.addEventListener('online', () => { if (this.no) { this.flush(); this.listen(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.no) { this.pull().catch(() => { }); this.ping(); this.rapor(); softRender(); } });
    this.off = +localStorage.getItem('rct_off') || 0;
    window.rcResume = () => { if (this.no) { this.rapor(); softRender(); } }; // telefon uygulaması ayarlardan dönünce çağırır
    window.rcBack = () => { if (!$('#modal').hidden) { closeModal(); return true; } if ($('#cam')) { this.stopCam(); this.setupPage(); return true; } return false; };
    if (!this.cfg) { this.setupPage(); return; }
    if (this.sess && this.sess.rt) this.start(); else this.loginPage();
  },
  /* ---------- iPhone / iPad ---------- */
  // iPhone'da “Ana Ekrana Ekle” ile eklenen sayfa Safari'den ayrı hafıza kullanır ve açılış adresini o anki adresten alır.
  // Bu yüzden bağlantı bilgisini adreste (#k=…&d=…) tutarız ve manifest bağlantısını kaldırırız; ana ekran simgesi bilgiyi kendisi taşır.
  ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone: !!(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)),
  iosPrep() {
    if (!this.ios) return;
    const m = document.querySelector('link[rel=manifest]'); if (m) m.remove();
    if (this.cfg && !/k=/.test(location.hash)) history.replaceState(null, '', location.pathname + this.linkHash());
  },
  iosTip() {
    if (!this.ios || this.standalone) return '';
    return `<div class="note" style="margin-bottom:14px">📲 <b>Telefonuna uygulama gibi ekle:</b> Safari'de alttaki <b>Paylaş</b> düğmesine (<span style="font-size:17px">⬆︎</span> kutudan çıkan ok) bas → <b>Ana Ekrana Ekle</b> → <b>Ekle</b>. Sonra ana ekrandaki <b>Çalışıyorum</b> simgesinden aç ve orada giriş yap.</div>`;
  },
  /* ---------- ilk kurulum: öğretmenin QR'ı / bağlantısı ---------- */
  setupPage(msg) {
    $('#oMenu').hidden = true;
    $('#main').innerHTML = `<div class="card login"><h1>Hoş geldin 👋</h1><p class="muted" style="margin-top:0">Başlamak için öğretmeninin verdiği <b>QR kodu</b> okut.</p>
      ${msg ? `<p class="note">${esc(msg)}</p>` : ''}
      <button class="btn grad" id="sQR">📷 QR kodu okut</button>
      <p class="hint" style="margin-top:16px">QR okutamıyorsan öğretmeninin verdiği bağlantıyı buraya yapıştır:</p>
      <textarea id="sLnk" placeholder="https://rifatcay.github.io/calisiyor-muyum/#k=…" style="min-height:70px"></textarea>
      <button class="btn ghost" id="sOk" style="margin-top:8px">Bağlantıyla devam et</button></div>`;
    $('#sQR').onclick = () => this.scan();
    $('#sOk').onclick = () => { if (!this.useLink($('#sLnk').value)) this.setupPage('Bu bağlantı geçerli değil. Öğretmeninin verdiği bağlantının tamamını yapıştır.'); };
  },
  /* bağlantı bilgisi; başka bir programa (dala) geçilirse eski oturum kapanır */
  setCfg(h) {
    let old = null; try { old = JSON.parse(localStorage.getItem('rct_cfg') || 'null'); } catch (e) { }
    this.cfg = { k: h.get('k'), d: h.get('d').replace(/\/+$/, '') }; if (h.get('b') === 'rt') this.cfg.b = 'rt';
    if (old && (old.d !== this.cfg.d || (old.b || '') !== (this.cfg.b || ''))) { this.sess = null; localStorage.removeItem('rct_sess'); }
    localStorage.setItem('rct_cfg', JSON.stringify(this.cfg));
  },
  linkHash() { return '#k=' + encodeURIComponent(this.cfg.k) + '&d=' + encodeURIComponent(this.cfg.d) + (this.cfg.b ? '&b=' + this.cfg.b : ''); },
  useLink(txt) {
    const m = String(txt || '').match(/#(.*)$/); if (!m) return false;
    const h = new URLSearchParams(m[1]); if (!h.get('k') || !h.get('d')) return false;
    this.setCfg(h); this.iosPrep();
    toast('Bağlandı ✓'); this.tab = 'ilk'; this.loginPage(); return true;
  },
  stopCam() { if (this.cam) { this.cam.getTracks().forEach(t => t.stop()); this.cam = null; } cancelAnimationFrame(this.raf); },
  async scan() {
    $('#main').innerHTML = `<div class="card login"><h1>QR kodu okut</h1><p class="muted" style="margin-top:0">Öğretmeninin verdiği kâğıttaki ya da tahtadaki QR kodu kameraya göster.</p>
      <video id="cam" playsinline muted style="width:100%;border-radius:12px;background:#000"></video><canvas id="camC" hidden></canvas>
      <button class="btn ghost" id="sBack" style="margin-top:10px">Vazgeç</button></div>`;
    $('#sBack').onclick = () => { this.stopCam(); this.setupPage(); };
    try { this.cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
    catch (e) { this.setupPage('Kamera açılamadı. Kamera iznini ver ya da bağlantıyı yapıştır.'); return; }
    const v = $('#cam'), c = $('#camC'), ctx = c.getContext('2d', { willReadFrequently: true }); v.srcObject = this.cam; await v.play();
    const tick = () => {
      if (!this.cam) return;
      if (v.readyState >= 2) {
        const w = v.videoWidth, hh = v.videoHeight, sc = Math.min(1, 640 / Math.max(w, hh)); c.width = w * sc; c.height = hh * sc;
        ctx.drawImage(v, 0, 0, c.width, c.height); const img = ctx.getImageData(0, 0, c.width, c.height);
        const code = window.jsQR && jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) { if (this.useLinkQuiet(code.data)) { this.stopCam(); return; } }
      }
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  },
  useLinkQuiet(txt) { if (!/#.*k=.*d=|#.*d=.*k=/.test(txt)) return false; return this.useLink(txt); },
  /* ---------- Firebase ---------- */
  errText(j, fb) {
    const m = (j && j.error && (j.error.message || j.error)) || fb || 'bilinmeyen hata';
    const T = { EMAIL_EXISTS: 'EXISTS', INVALID_PASSWORD: 'Okul numarası ya da şifre yanlış.', INVALID_LOGIN_CREDENTIALS: 'Okul numarası ya da şifre yanlış.', EMAIL_NOT_FOUND: 'Okul numarası ya da şifre yanlış.',
      WEAK_PASSWORD: 'Şifre en az 6 karakter olmalı.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Çok fazla deneme yapıldı; biraz sonra tekrar deneyin.', 'Permission denied': 'İzin yok' };
    const key = String(m).split(' ')[0].replace(/:$/, '');
    return T[m] || T[key] || String(m);
  },
  async post(url, body, form) {
    let r; try { r = await fetchTO(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? body : JSON.stringify(body) }, 15000); }
    catch (e) { throw new Error('İnternete bağlanılamadı.'); }
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) throw new Error(this.errText(j, 'Sunucu yanıtı ' + r.status));
    return j;
  },
  email(no, v) { return this.cfg.b === 'rt' ? 't' + String(no).replace(/\D/g, '') + 'v' + v + '@rctakip.app' : 'o' + String(no).replace(/\D/g, '') + 'v' + v + '@rcdurum.app'; },
  db(p) { return this.cfg.d + '/' + (this.cfg.b === 'rt' ? 'rt' : 'rd') + '/' + p + '.json'; },
  async getV(no) {
    let r; try { r = await fetchTO(this.db('v/' + no), {}, 15000); } catch (e) { throw new Error('İnternete bağlanılamadı.'); }
    const v = r.ok ? await r.json() : null;
    if (!v) throw new Error('Bu okul numarası için öğrenci girişi açık değil. Numaranızı kontrol edin ya da öğretmeninize danışın.');
    return v;
  },
  setTok(j) { this.token = j.idToken || j.id_token; this.tokenExp = now() + (+(j.expiresIn || j.expires_in) || 3600) * 1000; },
  async auth(force) {
    if (!force && this.token && now() < this.tokenExp - 120000) return this.token;
    const j = await this.post(this.TOKEN + '?key=' + encodeURIComponent(this.cfg.k), 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(this.sess.rt), true);
    this.setTok(j); this.sess.rt = j.refresh_token || this.sess.rt; this.saveSess(); return this.token;
  },
  saveSess() { if (this.sess) localStorage.setItem('rct_sess', JSON.stringify(this.sess)); else localStorage.removeItem('rct_sess'); if (this.sess && this.sess.rt && this.no) ogrNative(); },
  async req(p, method, body) {
    const t = await this.auth();
    let r; try { r = await fetchTO(this.db(p) + '?auth=' + encodeURIComponent(t), method ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}, 20000); }
    catch (e) { throw new Error('İnternete bağlanılamadı.'); }
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) { const er = new Error(this.errText(j, 'Hata ' + r.status)); er.status = r.status; throw er; }
    return j;
  },
  /* ---------- giriş ---------- */
  loginPage(msg) {
    $('#oMenu').hidden = true; $('#oSub').textContent = ''; $('#oSync').textContent = '';
    const ilk = this.tab === 'ilk';
    $('#main').innerHTML = `<div class="card login"><h1>${ilk ? 'İlk giriş' : 'Giriş'}</h1><p class="muted" style="margin:0">Haftalık çalışma planını ve soru takibini buradan doldur; öğretmenin anında görür.</p>
      <div class="tabs"><button class="${ilk ? '' : 'on'}" data-act="oTab" data-id="giris">Giriş</button><button class="${ilk ? 'on' : ''}" data-act="oTab" data-id="ilk">İlk kez giriyorum</button></div>
      ${this.iosTip()}${msg ? `<p class="note">${esc(msg)}</p>` : ''}
      <label class="f"><span>Okul numaran</span><input type="text" id="lNo" inputmode="numeric" autocomplete="username" value="${esc((this.sess || {}).no || '')}"></label>
      ${ilk ? `<label class="f"><span>Sınıf kodu (öğretmeninden)</span><input type="text" id="lKod" inputmode="numeric" autocomplete="off"></label>
        <label class="f"><span>Kendine bir şifre belirle (en az 6 karakter)</span><input type="password" id="lP1" autocomplete="new-password"></label>
        <label class="f"><span>Şifre tekrar</span><input type="password" id="lP2" autocomplete="new-password"></label>
        <button class="btn grad" id="lGo">Hesabımı oluştur</button><p class="hint">Şifreni unutursan öğretmenin sıfırlar; sınıf koduyla yeniden ilk girişi yaparsın, girdiğin bilgiler kaybolmaz.</p>`
      : `<label class="f"><span>Şifren</span><input type="password" id="lP1" autocomplete="current-password"></label><button class="btn grad" id="lGo">Giriş yap</button>
        <p class="hint">İlk kez mi giriyorsun? Üstten <b>“İlk kez giriyorum”</b>u seç.</p>`}</div>`;
    const go_ = async () => {
      const b = $('#lGo'); b.disabled = true; b.textContent = 'Bekleyin…';
      try { if (ilk) await this.register(fval('lNo'), fval('lKod'), $('#lP1').value, $('#lP2').value); else await this.login(fval('lNo'), $('#lP1').value); }
      catch (e) { this.loginPage(e.message); return; }
    };
    $('#lGo').onclick = go_; $$('.login input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') go_(); });
  },
  async signIn(no, v, pass) { return this.post(this.AUTH + 'accounts:signInWithPassword?key=' + encodeURIComponent(this.cfg.k), { email: this.email(no, v), password: pass, returnSecureToken: true }); },
  async claimed(no, uid) { try { const c = await this.req('c/' + no); return c && c.uid === uid; } catch (e) { if (e.status === 401 || e.status === 403) return false; throw e; } },
  async login(no, pass) {
    no = no.replace(/\D/g, ''); if (!no || !pass) throw new Error('Okul numaranı ve şifreni yaz.');
    const v = await this.getV(no); const j = await this.signIn(no, v, pass);
    this.sess = { no, rt: j.refreshToken, uid: j.localId }; this.setTok(j);
    if (!(await this.claimed(no, j.localId))) { this.sess = null; this.tab = 'ilk'; throw new Error('Hesabın henüz onaylanmamış. “İlk kez giriyorum” ile sınıf kodunu gir.'); }
    this.saveSess(); await this.start();
  },
  async register(no, kod, p1, p2) {
    no = no.replace(/\D/g, ''); kod = kod.replace(/\s/g, '');
    if (!no || !kod) throw new Error('Okul numaranı ve sınıf kodunu yaz.');
    if (p1.length < 6) throw new Error('Şifre en az 6 karakter olmalı.');
    if (p1 !== p2) throw new Error('İki şifre aynı değil.');
    const v = await this.getV(no); let j;
    try { j = await this.post(this.AUTH + 'accounts:signUp?key=' + encodeURIComponent(this.cfg.k), { email: this.email(no, v), password: p1, returnSecureToken: true }); }
    catch (e) {
      if (e.message !== 'EXISTS') throw e;
      try { j = await this.signIn(no, v, p1); } catch (e2) { throw new Error('Bu numarayla daha önce farklı bir şifreyle kaydolmaya çalışılmış. İlk denediğin şifreyi yaz ya da öğretmenine söyle: “Öğrenci girişi” penceresinde senin numarana “Kaydı sıfırla” desin, sonra yeniden dene.'); }
    }
    this.sess = { no, rt: j.refreshToken, uid: j.localId }; this.setTok(j);
    if (!(await this.claimed(no, j.localId))) {
      try { await this.req('c/' + no, 'PUT', { uid: j.localId, kod, at: { '.sv': 'timestamp' } }); }
      catch (e) { this.sess = null; if (e.status === 401 || e.status === 403) throw new Error('Sınıf kodu yanlış ya da bu numara başka biri tarafından alınmış. Öğretmenine danış.'); throw e; }
    }
    this.saveSess(); toast('Hesabın hazır ✓'); await this.start();
  },
  /* ---------- veri ---------- */
  cacheKey() { return 'rct_db_' + (this.cfg && this.cfg.b === 'rt' ? 'rt_' : '') + this.no; },
  cache() { try { localStorage.setItem(this.cacheKey(), JSON.stringify({ weeks: db.weeks, info: this.info, known: this.known, pend: this.pend, sent: this.sent, kurtar: this.kurtar || 0 })); } catch (e) { } },
  setMe() {
    const i = this.info || {};
    db.students = { me: { id: 'me', no: this.no, name: i.ad || ('No ' + this.no), cid: 'c' } };
    db.classes = { c: { id: 'c', name: i.sinif || '' } };
    $('#oSub').textContent = (i.ad || '') + (i.sinif ? ' · ' + i.sinif : '') + ' · No ' + this.no;
  },
  async start() {
    this.no = this.sess.no; ui.tk.sid = 'me'; ui.tk.cid = 'c'; if (!ui.tk.wk) ui.tk.wk = tkMonday(new Date());
    try { const c = JSON.parse(localStorage.getItem(this.cacheKey()) || 'null'); if (c) { db.weeks = c.weeks || {}; this.info = c.info; this.known = c.known || {}; this.pend = c.pend || {}; this.sent = +c.sent || 0; this.kurtar = +c.kurtar || 0; } } catch (e) { }
    this.setMe(); $('#oMenu').hidden = false; render();
    try { await this.auth(); await this.pull(); this.listen(); ogrNative(); this.rapor(null, true); ogrMsgAlert(); ogrUpdateAsk(); this.ping(); }
    catch (e) {
      if (/INVALID_REFRESH_TOKEN|TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED/.test(e.message)) { this.logout('Oturumun sona erdi; yeniden giriş yap.'); return; }
      this.setSync('çevrimdışı'); setTimeout(() => this.no && this.start(), 20000);
    }
  },
  /* öğretmen bildirim durumunu görsün: n/{no} = {cihaz, av, izin, pil, gor, at} (telefon uygulaması da son/v/izin/pil yazar) */
  rapor(extra, zorla) {
    if (!this.no || !this.sess) return;
    const d = ogrCihaz(), o = { cihaz: d.cihaz, av: d.av || null }, k = JSON.stringify([d.cihaz, d.av, d.izin, d.pil]);
    if (d.izin != null) o.izin = d.izin; if (d.pil != null) o.pil = d.pil;
    if (!zorla && k === this.raporK && now() - (this.raporT || 0) < 600000) return;
    this.raporK = k; this.raporT = now();
    this.req('n/' + this.no, 'PATCH', Object.assign(o, extra || {}, { at: { '.sv': 'timestamp' } })).catch(() => { this.raporT = 0; });
  },
  /* öğretmen “son giriş”i görsün: g/{no} = sunucu saati (en çok 5 dk'da bir) */
  ping() { if (!this.no || now() - (this.pinged || 0) < 300000) return; this.pinged = now(); this.req('g/' + this.no, 'PUT', { '.sv': 'timestamp' }).then(v => { if (+v > 1e12) { this.off = +v - Date.now(); try { localStorage.setItem('rct_off', this.off); } catch (e) { } } }).catch(() => { this.pinged = 0; }); },
  async pull() {
    const c = await this.req('c/' + this.no).catch(e => e);
    if (c instanceof Error && !(c.status === 401 || c.status === 403)) throw c;
    if (c instanceof Error || !c || c.uid !== this.sess.uid) { this.logout('Öğretmenin şifreni sıfırlamış ya da girişi kapatmış. “İlk kez giriyorum” ile yeniden kayıt ol.', 'ilk'); return; }
    const [i, t, o, y] = await Promise.all([this.req('i/' + this.no).catch(e => e), this.req('t/' + this.no), this.req('o/' + this.no).catch(() => null), this.req('y/' + this.no).catch(() => null)]);
    if (i && !(i instanceof Error)) { this.info = i; this.setMe(); }
    if (y && typeof y === 'object') this.y = y;
    let inc = false;
    Object.entries(t || {}).forEach(([wk, x]) => { inc = this.inT(wk, x) || inc; });
    Object.entries(o || {}).forEach(([wk, x]) => { inc = this.inO(wk, x) || inc; });
    this.cache(); if (inc) softRender(); await this.flush(); this.setSync('✓ kaydedildi');
  },
  inT(wk, x) {
    if (!x || typeof x.j !== 'string') return false;
    // güncellenmemiş bir öğretmen cihazının yazdığı: yok say (eski sürümler zamanında yazılmış günleri silebiliyordu); kendi kopyamızı yeniden gönder
    if (x.w && this.sess && x.w !== this.sess.uid && !(+x.x >= 3)) { /* 3: silmeyen öğretmen sürümü (1.33+) */ if (db.weeks['me|' + wk]) { this.pend[wk] = this.pend[wk] || 1; this.cache(); setTimeout(() => this.schedule(), 0); } return false; }
    const u = +x.u || 0; this.known['t' + wk] = Math.max(this.known['t' + wk] || 0, u);
    const id = 'me|' + wk, loc = db.weeks[id];
    let p; try { p = JSON.parse(x.j); } catch (e) { return false; }
    const st = +x.s || 0; if (st) { p.ts = Object.fromEntries(Object.entries(p.ts || {}).map(([k, v]) => [k, Math.min(+v || 0, st)])); }
    if (loc && loc.ts && st) { loc.ts = Object.fromEntries(Object.entries(loc.ts).map(([k, v]) => [k, Math.min(+v || 0, Math.max(st, now()))])); }
    if (!loc) { db.weeks[id] = Object.assign({}, p, { id, sid: 'me', wk, ua: u, ogr: {}, updatedAt: u }); return true; }
    const m = tkMerge(loc, p); if (!m.changed && !m.localNewer) return false;
    db.weeks[id] = Object.assign(m.rec, { id, sid: 'me', wk, ogr: loc.ogr || {}, ua: m.localNewer ? now() : Math.max(loc.ua || 0, u), updatedAt: now() });
    if (m.localNewer) setTimeout(() => this.schedule(), 0);
    return m.changed;
  },
  inO(wk, x) {
    if (!x || typeof x.j !== 'string') return false;
    const id = 'me|' + wk, loc = db.weeks[id]; let p; try { p = JSON.parse(x.j); } catch (e) { return false; }
    if (loc && JSON.stringify(loc.ogr || {}) === JSON.stringify(p)) return false;
    db.weeks[id] = Object.assign({}, loc || { id, sid: 'me', wk, goals: [{}, {}, {}], plan: {}, soru: {}, hd: {}, den: [], eks: [], oz: {}, odak: [] }, { ogr: p }); return true;
  },
  /* öğretmenin mesajları (i/{no}/m) değişince bilgiyi yeniden al */
  async refreshInfo() { const i = await this.req('i/' + this.no).catch(() => null); if (i && JSON.stringify(i) !== JSON.stringify(this.info)) { this.info = i; this.setMe(); this.cache(); softRender(); ogrMsgAlert(); } },
  listen() {
    this.es.forEach(e => { try { e.close(); } catch (x) { } }); this.es = [];
    try {
      const ei = new EventSource(this.db('i/' + this.no) + '?auth=' + encodeURIComponent(this.token)); this.es.push(ei);
      let first = true; const h = () => { if (first) { first = false; } this.refreshInfo(); };
      ei.addEventListener('put', h); ei.addEventListener('patch', h);
    } catch (e) { }
    ['t', 'o'].forEach(k => {
      const es = new EventSource(this.db(k + '/' + this.no) + '?auth=' + encodeURIComponent(this.token)); this.es.push(es);
      const handle = ev => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m) return;
        const parts = String(m.path || '/').split('/').filter(Boolean); let inc = false;
        const f = (wk, x) => k === 't' ? this.inT(wk, x) : this.inO(wk, x);
        if (!parts.length) Object.entries(m.data || {}).forEach(([wk, x]) => { inc = f(wk, x) || inc; });
        else if (parts.length === 1) { if (ev.type === 'patch') { const cur = {}; Object.assign(cur, m.data); inc = f(parts[0], Object.assign({}, cur)); } else inc = f(parts[0], m.data); }
        if (inc) { this.cache(); softRender(); }
      };
      es.addEventListener('put', handle); es.addEventListener('patch', handle);
      es.addEventListener('auth_revoked', () => this.auth(true).then(() => this.listen()).catch(() => { }));
      es.addEventListener('cancel', () => { this.pull().catch(() => { }); });
      es.onerror = () => { if (es.readyState === 2) setTimeout(() => this.no && this.auth(true).then(() => this.listen()).catch(() => { }), 5000); };
    });
  },
  schedule() { this.setSync('kaydediliyor…'); clearTimeout(this.pushT); this.pushT = setTimeout(() => this.flush().catch(() => { this.setSync(navigator.onLine === false ? 'çevrimdışı — internet gelince gönderilecek' : 'gönderilemedi, tekrar denenecek'); this.pushT = setTimeout(() => this.schedule(), 10000); }), 600); },
  strip(w) { const o = Object.assign({}, w); ['id', 'sid', 'ogr', 'ua', 'ub', 'updatedAt', 'deleted'].forEach(k => delete o[k]); return o; },
  async flush() {
    if (!this.no) return; if (this.busy) { this.again = true; return; }
    const up = {};
    // yeni gönderim yöntemi ve kurtarma, öğretmenin programı güncellenince (i/{no}/kv) başlar; öncesinde eski davranış (bilgi telefonda bekler, kaybolmaz)
    const yeni = ((this.info || {}).kv || 0) >= 1;
    if (yeni) this.kurtarHazirla();
    const snap = {};
    live('weeks').forEach(w => {
      const ua = w.ua || 0, kn = this.known['t' + w.wk] || 0;
      if (yeni ? !this.pend[w.wk] && !(ua > kn) : !(ua > kn)) return;
      snap[w.wk] = JSON.stringify(this.strip(w));
      // u her zaman bilinen son değerden büyük olsun (telefon saati geride kalsa da gönderim “eski” sayılmasın)
      up[w.wk] = { u: yeni ? Math.max(ua, kn + 1) : ua, j: snap[w.wk], w: this.sess.uid, s: { '.sv': 'timestamp' }, x: 2 };
      if (this.pend[w.wk] === 'gk') up[w.wk].gk = 1; // tek seferlik kurtarma: takılı kalmış eski bilgiler (öğretmen 2 gün kuralını yazılma zamanına göre uygular)
    });
    if (!Object.keys(up).length) { this.err = ''; this.setSync('✓ kaydedildi'); return; }
    this.busy = true;
    try {
      const res = await this.req('t/' + this.no, 'PATCH', up);
      const sv = Object.values(res || {}).map(x => +x.s).filter(Boolean)[0]; if (sv) { this.off = sv - Date.now(); try { localStorage.setItem('rct_off', this.off); } catch (e) { } }
      Object.entries(up).forEach(([wk, x]) => {
        this.known['t' + wk] = Math.max(this.known['t' + wk] || 0, x.u);
        const w = db.weeks['me|' + wk]; if (!w || JSON.stringify(this.strip(w)) === snap[wk]) delete this.pend[wk]; // gönderim sırasında değiştiyse listede kalsın
      });
      this.sent = Date.now(); this.err = ''; this.cache(); this.setSync('✓ öğretmenine gönderildi');
    } catch (e) { this.err = (e && e.message) || 'bağlantı hatası'; this.cache(); throw e; }
    finally { this.busy = false; if (this.again) { this.again = false; this.schedule(); } }
  },
  setSync(t) { this.st = t; $('#oSync').textContent = t; const u = $('#oGonder'); if (u) u.outerHTML = ogrGonderUyari(); },
  /* Tek seferlik kurtarma (sayfa güncellenince): eski sürümde telefon saati yüzünden gönderilmeden kalmış olabilecek son 5 haftayı yeniden gönder */
  kurtarHazirla() {
    if (this.kurtar >= 1) return; this.kurtar = 1;
    const sinir = tkMonday(new Date(now() - 35 * 86400000));
    live('weeks').forEach(w => { if (w.wk >= sinir && Object.keys(w.ts || {}).length) this.pend[w.wk] = 'gk'; }); // bekleyen düzenleme olsa da gk ile (geç gelen eski günler reddedilmesin)
    this.cache();
  },
  /* ---------- menü ---------- */
  menu() {
    openModal(`<h2>${esc((this.info || {}).ad || '')}</h2><p class="muted" style="margin-top:0">${esc((this.info || {}).sinif || '')} · No ${esc(this.no)}${(this.info || {}).ogretmen ? ' · Öğretmen: ' + esc(this.info.ogretmen) : ''}</p>
      <div class="omenu"><button class="btn ghost" id="mPass">🔑 Şifremi değiştir</button><button class="btn ghost" id="mSync">⟳ Şimdi eşitle</button><button class="btn danger" id="mOut">Çıkış yap</button></div>
      ${window.RCApp ? '' : (/Android/i.test(navigator.userAgent) ? `<p class="hint" style="margin-top:14px">📲 <a href="indir/calisiyorum.apk">Android uygulamasını indir</a></p>` : '')}
      <div class="actions"><button class="btn" id="mClose">Kapat</button></div>`);
    $('#mClose').onclick = closeModal;
    $('#mSync').onclick = () => { closeModal(); this.pull().then(() => toast('Eşitlendi ✓')).catch(e => toast(e.message)); };
    $('#mOut').onclick = () => { closeModal(); this.logout(); };
    $('#mPass').onclick = () => {
      openModal(`<h2>Şifremi değiştir</h2><label class="f"><span>Yeni şifre (en az 6 karakter)</span><input type="password" id="np1"></label><label class="f"><span>Tekrar</span><input type="password" id="np2"></label>
        <div class="actions"><button class="btn ghost" id="npC">Vazgeç</button><button class="btn" id="npS">Kaydet</button></div>`);
      $('#npC').onclick = closeModal;
      $('#npS').onclick = async () => {
        const a = $('#np1').value, b = $('#np2').value; if (a.length < 6) return toast('En az 6 karakter'); if (a !== b) return toast('Şifreler aynı değil');
        try { const j = await this.post(this.AUTH + 'accounts:update?key=' + encodeURIComponent(this.cfg.k), { idToken: await this.auth(true), password: a, returnSecureToken: true }); this.setTok(j); this.sess.rt = j.refreshToken || this.sess.rt; this.saveSess(); closeModal(); toast('Şifren değişti ✓'); }
        catch (e) { toast(/CREDENTIAL_TOO_OLD|TOO_OLD/.test(e.message) ? 'Güvenlik için çıkış yapıp yeniden gir, sonra tekrar dene.' : e.message); }
      };
    };
  },
  logout(msg, tab) {
    this.tab = tab || 'giris';
    this.es.forEach(e => { try { e.close(); } catch (x) { } }); this.es = [];
    if (window.RCApp && RCApp.clearCred) try { RCApp.clearCred(); } catch (e) { }
    const no = this.no, ck = this.cacheKey(); this.no = ''; try { if (no) localStorage.removeItem(ck); } catch (e) { } this.token = null; this.sess = no ? { no } : null; if (this.sess) this.sess.rt = ''; this.saveSess();
    db.weeks = {}; this.info = null; this.known = {}; this.pend = {}; this.sent = 0; this.kurtar = 0; this.loginPage(msg);
  },
};
ACT.oTab = el => { Ogr.tab = el.dataset.id; Ogr.loginPage(); };
