/*!
 * PopupLoom: self-serve popup runtime (v1.8)
 * Drop-in widget engine. No dependencies. Everything rendered by this file.
 * Served at /popuploom.js and, as an immutable release, at /embed/<version>/popuploom.js.
 * Usage: <div data-popuploom="<hosted widget id>"></div><script src="popuploom.js"></script>
 * Inline base64 payloads are supported for self-contained embeds.
 * © You, 2026. MIT-ish. Do what you want.
 */
(function () {
  "use strict";
  // Capture synchronously: by the time DOMContentLoaded fires currentScript is
  // null. This is what makes the script-derived API origin reliable for both
  // filenames, including when the script is relocated by a bundler.
  var executingScript = document.currentScript || null;

  /* 1.7.0: built-in texts. The language comes from cfg.lang, else the host
     page's <html lang>, else English. cfg.text.<key> overrides any one of them.
     Text the owner typed (title, body, labels) is never changed. */
  var TEXT_KEYS = "close openPopup specialOffer popup submit success thanks saved required saveFailed gone unavailable retry spin won spinLogged ageYes ageNo ageDenied copy copied copyCode days hours minutes seconds someone justNow videoPreview videoPlayer credit".split(" ");
  var TEXTS = {
    en: ["Close", "Open popup", "Special offer", "Popup", "Submit", "You're in! Check your inbox.", "Thank you. Your response has been saved.", "We saved your response.", "Please fill the required fields.", "We couldn't save your response. Please try again.", "This popup is no longer available. Please contact the site owner.", "Unavailable", "Retry", "SPIN", "You won!", "We logged your spin. Check the fine print below.", "Yes, I'm 18 or older", "No, I'm under 18", "Sorry, this site is for adults only.", "Copy", "Copied", "Copy code", "Days", "Hrs", "Min", "Sec", "Someone", "just now", "Video preview", "Embedded video player", "Popup by PopupLoom"],
    es: ["Cerrar", "Abrir ventana emergente", "Oferta especial", "Ventana emergente", "Enviar", "¡Listo! Revisa tu correo.", "Gracias. Hemos guardado tu respuesta.", "Hemos guardado tu respuesta.", "Completa los campos obligatorios.", "No hemos podido guardar tu respuesta. Inténtalo de nuevo.", "Esta ventana ya no está disponible. Contacta con el propietario del sitio.", "No disponible", "Reintentar", "GIRAR", "¡Has ganado!", "Hemos registrado tu giro. Consulta las condiciones abajo.", "Sí, tengo 18 años o más", "No, soy menor de 18", "Lo sentimos, este sitio es solo para adultos.", "Copiar", "Copiado", "Copiar código", "Días", "Horas", "Min", "Seg", "Alguien", "ahora mismo", "Vista previa del vídeo", "Reproductor de vídeo", "Ventana creada con PopupLoom"],
    pt: ["Fechar", "Abrir pop-up", "Oferta especial", "Pop-up", "Enviar", "Pronto! Confira seu e-mail.", "Obrigado. Sua resposta foi salva.", "Salvamos sua resposta.", "Preencha os campos obrigatórios.", "Não foi possível salvar sua resposta. Tente novamente.", "Este pop-up não está mais disponível. Fale com o dono do site.", "Indisponível", "Tentar de novo", "GIRAR", "Você ganhou!", "Registramos seu giro. Veja as condições abaixo.", "Sim, tenho 18 anos ou mais", "Não, tenho menos de 18", "Desculpe, este site é apenas para adultos.", "Copiar", "Copiado", "Copiar código", "Dias", "Horas", "Min", "Seg", "Alguém", "agora mesmo", "Prévia do vídeo", "Player de vídeo", "Pop-up feito com PopupLoom"],
    de: ["Schließen", "Popup öffnen", "Sonderangebot", "Popup", "Absenden", "Fast geschafft! Prüfen Sie Ihr Postfach.", "Danke. Ihre Antwort wurde gespeichert.", "Wir haben Ihre Antwort gespeichert.", "Bitte füllen Sie die Pflichtfelder aus.", "Ihre Antwort konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.", "Dieses Popup ist nicht mehr verfügbar. Bitte wenden Sie sich an den Betreiber der Website.", "Nicht verfügbar", "Erneut versuchen", "DREHEN", "Gewonnen!", "Ihre Drehung wurde erfasst. Beachten Sie die Bedingungen unten.", "Ja, ich bin mindestens 18", "Nein, ich bin unter 18", "Diese Website ist leider nur für Erwachsene.", "Kopieren", "Kopiert", "Code kopieren", "Tage", "Std", "Min", "Sek", "Jemand", "gerade eben", "Videovorschau", "Videoplayer", "Popup von PopupLoom"],
    fr: ["Fermer", "Ouvrir la fenêtre", "Offre spéciale", "Fenêtre contextuelle", "Envoyer", "C’est fait ! Consultez votre boîte mail.", "Merci. Votre réponse a été enregistrée.", "Nous avons enregistré votre réponse.", "Veuillez remplir les champs obligatoires.", "Impossible d’enregistrer votre réponse. Veuillez réessayer.", "Cette fenêtre n’est plus disponible. Contactez le propriétaire du site.", "Indisponible", "Réessayer", "TOURNER", "Vous avez gagné !", "Votre tour a été enregistré. Consultez les conditions ci-dessous.", "Oui, j’ai 18 ans ou plus", "Non, j’ai moins de 18 ans", "Désolé, ce site est réservé aux adultes.", "Copier", "Copié", "Copier le code", "Jours", "H", "Min", "S", "Quelqu’un", "à l’instant", "Aperçu de la vidéo", "Lecteur vidéo", "Fenêtre créée avec PopupLoom"],
    id: ["Tutup", "Buka popup", "Penawaran spesial", "Popup", "Kirim", "Berhasil! Periksa kotak masuk Anda.", "Terima kasih. Jawaban Anda telah disimpan.", "Jawaban Anda sudah kami simpan.", "Harap isi kolom yang wajib.", "Jawaban Anda gagal disimpan. Silakan coba lagi.", "Popup ini sudah tidak tersedia. Hubungi pemilik situs.", "Tidak tersedia", "Coba lagi", "PUTAR", "Anda menang!", "Putaran Anda sudah tercatat. Lihat ketentuan di bawah.", "Ya, saya 18 tahun ke atas", "Tidak, saya di bawah 18", "Maaf, situs ini hanya untuk orang dewasa.", "Salin", "Tersalin", "Salin kode", "Hari", "Jam", "Mnt", "Dtk", "Seseorang", "baru saja", "Pratinjau video", "Pemutar video", "Popup oleh PopupLoom"],
    ja: ["閉じる", "ポップアップを開く", "特別オファー", "ポップアップ", "送信", "登録しました。受信トレイをご確認ください。", "ありがとうございます。回答を保存しました。", "回答を保存しました。", "必須項目を入力してください。", "回答を保存できませんでした。もう一度お試しください。", "このポップアップは利用できなくなりました。サイト管理者にお問い合わせください。", "利用不可", "再試行", "回す", "当選しました！", "抽選結果を記録しました。下記の注意事項をご確認ください。", "はい、18歳以上です", "いいえ、18歳未満です", "申し訳ありません。このサイトは成人向けです。", "コピー", "コピーしました", "コードをコピー", "日", "時間", "分", "秒", "匿名の方", "たった今", "動画プレビュー", "動画プレーヤー", "PopupLoom製ポップアップ"],
    he: ["סגירה", "פתיחת החלון", "הצעה מיוחדת", "חלון קופץ", "שליחה", "נרשמתם! בדקו את תיבת הדואר.", "תודה. התשובה שלכם נשמרה.", "שמרנו את התשובה שלכם.", "נא למלא את שדות החובה.", "לא הצלחנו לשמור את התשובה. נסו שוב.", "החלון הזה כבר לא זמין. פנו לבעלי האתר.", "לא זמין", "נסו שוב", "סובבו", "זכיתם!", "הסיבוב נרשם. בדקו את התנאים למטה.", "כן, אני בן/בת 18 ומעלה", "לא, אני מתחת לגיל 18", "מצטערים, האתר מיועד למבוגרים בלבד.", "העתקה", "הועתק", "העתקת הקוד", "ימים", "שעות", "דק׳", "שנ׳", "מישהו", "ממש עכשיו", "תצוגה מקדימה של הסרטון", "נגן וידאו", "חלון קופץ מבית PopupLoom"],
    ar: ["إغلاق", "فتح النافذة المنبثقة", "عرض خاص", "نافذة منبثقة", "إرسال", "تم التسجيل! تحقق من بريدك.", "شكرًا لك. تم حفظ ردك.", "لقد حفظنا ردك.", "يرجى ملء الحقول المطلوبة.", "تعذر حفظ ردك. يرجى المحاولة مرة أخرى.", "لم تعد هذه النافذة متاحة. يرجى التواصل مع مالك الموقع.", "غير متاح", "إعادة المحاولة", "أدر العجلة", "لقد فزت!", "سجلنا دورتك. راجع الشروط أدناه.", "نعم، عمري 18 سنة أو أكثر", "لا، عمري أقل من 18", "عذرًا، هذا الموقع للبالغين فقط.", "نسخ", "تم النسخ", "نسخ الرمز", "أيام", "ساعات", "دقائق", "ثوانٍ", "أحدهم", "الآن", "معاينة الفيديو", "مشغل الفيديو", "نافذة منبثقة من PopupLoom"]
  };
  var RTL_LANGS = /^(ar|he|fa|ur)$/;
  function langCode(value) {
    var code = String(value || "").trim().toLowerCase().split(/[-_]/)[0];
    return code === "iw" ? "he" : code === "in" ? "id" : code;
  }
  // Builder previews keep English unless the popup sets a language itself.
  function requestedLang(self) {
    var root = !self.preview && document.documentElement;
    return langCode((self.cfg && self.cfg.lang) || (root && root.lang));
  }
  function tx(self, key) {
    var own = self.cfg && self.cfg.text;
    if (own && typeof own[key] === "string" && own[key]) return own[key];
    var code = requestedLang(self);
    var row = Object.prototype.hasOwnProperty.call(TEXTS, code) ? TEXTS[code] : TEXTS.en;
    return row[TEXT_KEYS.indexOf(key)];
  }
  // Direction follows the popup's language even when it has no translation
  // (Persian, Urdu). With no language at all the host page's direction stays.
  function applyLocale(self, el) {
    var code = requestedLang(self);
    if (!code) return;
    el.setAttribute("dir", RTL_LANGS.test(code) ? "rtl" : "ltr");
  }

  var HOSTED_ID = /^[A-Za-z0-9_-]{3,64}$/;

  function isHostedRef(raw) {
    var s = String(raw || "").trim();
    if (!s || s.length > 64) return false;
    if (s.charAt(0) === "{" || s.slice(0, 3) === "eyJ") return false;
    if (s.indexOf("/") !== -1 || s.indexOf(":") !== -1) return false;
    return HOSTED_ID.test(s);
  }

  // 1.3.0: tag managers whose sandbox cannot add elements (such as a Google
  // Tag Manager community template) list hosted widget ids in
  // window.POPUPLOOM_WIDGETS before loading this script. Each id gets a mount
  // node at the end of <body> unless the page already has one for it.
  function mountQueued() {
    var queue = window.POPUPLOOM_WIDGETS;
    if (!queue || typeof queue.length !== "number" || !document.body) return;
    var present = {};
    document.querySelectorAll("[data-popuploom]").forEach(function (n) { present[String(n.getAttribute("data-popuploom")).trim()] = true; });
    for (var i = 0; i < queue.length && i < 20; i++) {
      var id = String(queue[i] == null ? "" : queue[i]).trim();
      if (!isHostedRef(id) || present[id]) continue;
      present[id] = true;
      var node = document.createElement("div");
      node.setAttribute("data-popuploom", id);
      document.body.appendChild(node);
    }
  }

  // A second copy of this script on the same page re-scans and returns instead
  // of mounting everything twice. It adds queued ids first: the copy already on
  // the page may be older than 1.3.0 and not know about the queue.
  var existing = (window.PopupLoom && window.PopupLoom.scan && window.PopupLoom) || null;
  if (existing) {
    var rescan = function () { mountQueued(); existing.scan(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rescan);
    else rescan();
    return;
  }

  /* ------------------------------------------------------------------ */
  /* API base detection (for reporting views/submissions to the backend)  */
  /* ------------------------------------------------------------------ */
  function detectApiBase() {
    // Precedence: per-node data-api (see apiFor) > window.POPUPLOOM_API >
    // the origin that served this script.
    if (window.POPUPLOOM_API) return String(window.POPUPLOOM_API).replace(/\/$/, "");
    if (executingScript && executingScript.src) {
      try { return new URL(executingScript.src).origin; } catch (e) {}
    }
    // Fallback for async/injected scripts: the last matching tag is the one
    // most likely to have started this boot.
    var scripts = document.querySelectorAll('script[src*="popuploom.js"]');
    for (var i = scripts.length - 1; i >= 0; i--) {
      try { return new URL(scripts[i].src).origin; } catch (e) {}
    }
    return "";
  }
  var API_BASE = detectApiBase();

  function apiFetch(path, opts, base) {
    base = base === undefined ? API_BASE : base;
    if (!base) return Promise.resolve(null);
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
    return Promise.resolve().then(function () {
      return fetch(base + path, Object.assign({}, opts, controller ? { signal: controller.signal } : {}));
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function decodeCfg(b64) {
    try {
      var s = String(b64).replace(/-/g, "+").replace(/_/g, "/");
      while (s.length % 4) s += "=";
      var bin = atob(s);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder("utf-8").decode(bytes));
    } catch (e) { console.error("[PopupLoom] bad config payload", e); return null; }
  }
  function encodeCfg(obj) {
    var bin = "";
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  var Runtime = window.PopupLoom || {};
  window.PopupLoom = Runtime;
  Runtime.encodeCfg = encodeCfg;

  /* ------------------------------------------------------------------ */
  /* Runtime stylesheet (injected once)                                  */
  /* ------------------------------------------------------------------ */
  var CSS = `
:root { --pf-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Inter, Arial, sans-serif; }
.pf-root, .pf-root * { box-sizing: border-box; font-family: var(--pf-font); margin: 0; }
.pf-overlay {
  position: fixed; inset: 0; background: rgba(9,11,15,.52); backdrop-filter: blur(4px) saturate(.9); -webkit-backdrop-filter: blur(4px) saturate(.9);
  z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 20px;
}
.pf-card {
  position: relative; color: var(--pf-text, #101314); background: var(--pf-bg, #fff); border-radius: var(--pf-radius, 20px);
  width: min(440px, 92vw); padding: 32px 30px 28px; text-align: left;
  border: 1px solid rgba(15,20,26,.08);
  box-shadow: 0 0 0 1px rgba(15,20,26,.02), 0 1px 2px rgba(15,20,26,.06), 0 8px 24px -6px rgba(15,20,26,.14), 0 32px 72px -12px rgba(15,20,26,.32);
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
}
.pf-card.pf-ink { border-color: rgba(255,255,255,.08); box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 1px 0 rgba(255,255,255,.05) inset, 0 32px 72px -12px rgba(0,0,0,.6); }
.pf-card.pf-bgimg { background-size: cover; background-position: center; }
.pf-card.pf-bgimg::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  background: linear-gradient(180deg, rgba(8,10,12,.34), rgba(8,10,12,.74)); z-index: 0;
}
.pf-card > .pf-body { position: relative; z-index: 1; }
/* split modal: text beside a full-bleed image (wide hero layout) */
.pf-card.pf-split {
  width: min(1040px, 94vw); min-height: 430px; padding: 0; display: grid; grid-template-columns: 1fr 1fr;
  align-items: stretch; overflow: hidden; text-align: center;
}
.pf-card.pf-split .pf-badge { align-self: center; }
.pf-card.pf-split > .pf-body { padding: 44px 42px; display: flex; flex-direction: column; justify-content: center; }
.pf-card.pf-split .pf-title { font-size: 30px; line-height: 1.15; }
.pf-card.pf-split .pf-text { max-width: 44ch; margin-left: auto; margin-right: auto; }
.pf-card.pf-split .pf-note { text-align: center; }
.pf-card.pf-split .pf-age-row { flex-direction: row; gap: 12px; margin: 22px 0 0; }
.pf-card.pf-split .pf-age-row .pf-btn,
.pf-card.pf-split .pf-age-row .pf-age-deny { flex: 1 1 0; width: auto; }
.pf-card.pf-split > .pf-media { margin: 0; position: relative; min-height: 100%; }
.pf-card.pf-split > .pf-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 0; margin: 0; }
.pf-card.pf-split .pf-close { background: rgba(255,255,255,.92); color: #101314; box-shadow: 0 1px 4px rgba(0,0,0,.24); }
.pf-card.pf-split .pf-close:hover { background: #fff; }
@media (max-width: 760px) {
  .pf-card.pf-split { grid-template-columns: 1fr; width: min(94vw, 460px); min-height: 0; }
  .pf-card.pf-split > .pf-media { order: -1; height: 208px; min-height: 0; }
  .pf-card.pf-split > .pf-body { padding: 30px 24px; }
  .pf-card.pf-split .pf-title { font-size: 24px; }
  .pf-card.pf-split .pf-age-row { flex-direction: column; gap: 10px; margin-top: 18px; }
}
/* hero layout: image runs edge to edge above the text */
.pf-card.pf-hero { padding: 0; overflow: hidden; }
.pf-card.pf-hero > .pf-hero-media img { width: 100%; display: block; aspect-ratio: 16 / 9; object-fit: cover; margin: 0; border-radius: 0; }
.pf-card.pf-hero > .pf-body { padding: 26px 30px 28px; }
.pf-card.pf-hero .pf-close { background: rgba(255,255,255,.9); color: #101314; opacity: 1; box-shadow: 0 1px 4px rgba(0,0,0,.25); }
.pf-card.pf-hero .pf-close:hover { background: #fff; }
.pf-card.pf-split-left > .pf-media { order: -1; }
.pf-close {
  position: absolute; top: 14px; inset-inline-end: 14px; width: 30px; height: 30px; border: none; border-radius: 999px;
  cursor: pointer; font-size: 12px; line-height: 1; display: grid; place-items: center;
  background: rgba(15,20,26,.06); color: inherit; opacity: .72; z-index: 2;
  transition: background .15s ease, opacity .15s ease;
}
.pf-ink .pf-close { background: rgba(255,255,255,.08); }
.pf-close:hover { background: rgba(15,20,26,.11); opacity: 1; }
.pf-ink .pf-close:hover { background: rgba(255,255,255,.14); }
.pf-card[tabindex="-1"]:focus, .pf-thanks[tabindex="-1"]:focus { outline: none; }
.pf-close:focus-visible, .pf-btn:focus-visible, .pf-choice:focus-visible, .pf-coupon:focus-visible, .pf-age-deny:focus-visible { outline: 2px solid var(--pf-accent, #F99A1F); outline-offset: 2px; }

/* interior blocks */
/* Eyebrow label: an accent dot and quiet uppercase text on a tinted chip.
   Reads against light and dark cards and any accent, unlike a filled pill. */
.pf-badge {
  display: inline-flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 600;
  letter-spacing: .08em; text-transform: uppercase; padding: 5px 10px 5px 9px; border-radius: 999px;
  color: inherit; background: rgba(127,127,127,.1); background: color-mix(in srgb, var(--pf-accent, #F99A1F) 13%, transparent);
  border: 1px solid rgba(127,127,127,.14); border-color: color-mix(in srgb, var(--pf-accent, #F99A1F) 26%, transparent);
  margin-bottom: 16px;
}
.pf-badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--pf-accent, #F99A1F); flex-shrink: 0; }
.pf-title, .pf-text, .pf-note, .pf-badge, .pf-paction, .pf-pname { unicode-bidi: plaintext; }
.pf-title { font-size: 26px; line-height: 1.16; font-weight: 700; letter-spacing: -0.022em; margin-bottom: 10px; white-space: pre-line; text-wrap: balance; }
.pf-text { font-size: 15px; line-height: 1.58; opacity: .74; margin-bottom: 20px; white-space: pre-line; text-wrap: pretty; }
.pf-media img { width: 100%; display: block; aspect-ratio: 16 / 10; object-fit: cover; border-radius: max(6px, calc(var(--pf-radius, 20px) - 10px)); margin-bottom: 20px; }
.pf-vid { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: max(6px, calc(var(--pf-radius, 20px) - 10px)); overflow: hidden; margin-bottom: 20px; }
.pf-vid iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.pf-vid-ph {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 12px;
  background: radial-gradient(120% 90% at 30% 20%, #2A3140, #0D1015 70%); color: #fff;
  font: 600 13px/1 var(--pf-font, ui-sans-serif, system-ui, sans-serif); letter-spacing: .01em;
}
.pf-vid-ph span {
  display: inline-flex; align-items: center; justify-content: center; padding-left: 3px;
  width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,.95); color: #0D1015; font-size: 13px;
  box-shadow: 0 8px 24px rgba(0,0,0,.4);
}
.pf-countdown { display: flex; gap: 8px; margin-bottom: 18px; }
.pf-countdown .u {
  flex: 1; text-align: center; padding: 12px 4px 10px; border-radius: 10px;
  background: rgba(127,127,127,.07); border: 1px solid rgba(127,127,127,.14);
}
.pf-countdown .n { font-size: 24px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1.1; }
.pf-countdown .l { font-size: 10px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; opacity: .55; margin-top: 4px; }
.pf-coupon {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer;
  border: 1px dashed rgba(127,127,127,.45); border-radius: 10px; padding-block: 8px; padding-inline: 16px 8px; margin-bottom: 14px;
  font-weight: 600; background: rgba(127,127,127,.05);
  transition: border-color .15s ease, background .15s ease;
}
.pf-coupon:hover { border-color: var(--pf-accent, #F99A1F); background: rgba(127,127,127,.08); }
.pf-coupon .code { font-family: ui-monospace, "SF Mono", "Cascadia Mono", Menlo, monospace; font-size: 15px; font-weight: 600; letter-spacing: .1em; }
.pf-coupon .hint {
  font-size: 11px; font-weight: 600; letter-spacing: .02em; padding: 7px 11px; border-radius: 7px;
  background: rgba(127,127,127,.12); opacity: .9; white-space: nowrap;
}
.pf-form .field { margin-bottom: 10px; }
.pf-form input, .pf-form .inp {
  width: 100%; padding: 13px 14px; border-radius: 10px; font-size: 16px; outline: none;
  border: 1px solid rgba(127,127,127,.3); background: rgba(127,127,127,.04); color: inherit;
  transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
}
.pf-form input::placeholder { color: inherit; opacity: .5; }
.pf-form input:focus { border-color: var(--pf-accent, #F99A1F); box-shadow: 0 0 0 3px rgba(249,154,31,.18); box-shadow: 0 0 0 3px color-mix(in srgb, var(--pf-accent, #F99A1F) 22%, transparent); }
.pf-form .err { color: #E5484D; font-size: 12.5px; margin-bottom: 8px; display: none; }
.pf-ink .pf-form .err { color: #FF8A80; }
.pf-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%;
  padding: 14px 18px; font-size: 15px; font-weight: 600; letter-spacing: -0.005em; border: 0; border-radius: 10px; cursor: pointer;
  color: var(--pf-on-accent, #261303); background: var(--pf-accent, #F99A1F); text-decoration: none;
  box-shadow: 0 1px 0 rgba(255,255,255,.18) inset, 0 1px 2px rgba(15,20,26,.16), 0 6px 16px -6px rgba(15,20,26,.3);
  transition: box-shadow .15s ease, filter .15s ease, transform .15s ease;
}
.pf-btn.pf-dark { background: var(--pf-text, #14181F); color: var(--pf-bg, #fff); }
.pf-btn:hover { filter: brightness(1.06); box-shadow: 0 1px 0 rgba(255,255,255,.18) inset, 0 2px 4px rgba(15,20,26,.18), 0 10px 22px -8px rgba(15,20,26,.38); }
.pf-btn:active { transform: translateY(1px); }
.pf-btn.pf-dark { background: #14181F; color: #fff; }
.pf-btn-demo { cursor: default; }
.pf-btn-demo:hover { filter: none; }
.pf-btn-demo:active { transform: none; }
.pf-choice-row { display: flex; gap: 8px; margin-bottom: 18px; }
.pf-choice {
  flex: 1; padding: 14px 8px 12px; border-radius: 10px; cursor: pointer; text-align: center; border: 1px solid rgba(127,127,127,.24);
  background: rgba(127,127,127,.04); font-size: 20px; line-height: 1.1; transition: border-color .15s ease, background .15s ease;
}
.pf-choice small { display: block; font-size: 12px; font-weight: 600; opacity: .8; margin-top: 6px; line-height: 1.3; }
.pf-choice.pf-choice-text { padding: 13px 10px; display: flex; align-items: center; justify-content: center; }
.pf-choice.pf-choice-text small { font-size: 13.5px; opacity: 1; margin: 0; }
.pf-choice:hover { border-color: var(--pf-accent, #F99A1F); background: rgba(127,127,127,.08); background: color-mix(in srgb, var(--pf-accent, #F99A1F) 9%, transparent); }
.pf-links { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
.pf-links a, .pf-links .pf-link-demo {
  flex: 1; min-width: 90px; text-align: center; font-size: 13px; font-weight: 600; text-decoration: none;
  color: inherit; padding: 11px 10px; border-radius: 10px; background: rgba(127,127,127,.05);
  border: 1px solid rgba(127,127,127,.2);
  display: inline-flex; align-items: center; justify-content: center;
  transition: border-color .15s ease, background .15s ease;
}
.pf-link-demo { cursor: default; }
.pf-preview-tag { position: absolute; z-index: 2147483646; top: 0; left: 50%; transform: translateX(-50%); padding: 6px 12px; border-radius: 0 0 8px 8px; background: rgba(17,19,24,.92); color: #fff; font: 600 10.5px/1.2 ui-sans-serif, system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; pointer-events: none; white-space: nowrap; box-shadow: 0 6px 18px rgba(0,0,0,.28); }
.pf-links a:hover { border-color: var(--pf-accent, #F99A1F); background: rgba(127,127,127,.09); }
.pf-note { font-size: 12px; line-height: 1.45; opacity: .5; margin-top: 14px; text-align: center; }
.pf-thanks { text-align: center; padding: 16px 0 6px; }
.pf-thanks .big { font-size: 30px; margin-bottom: 12px; }
.pf-thanks .pf-check {
  width: 48px; height: 48px; margin: 0 auto 14px; border-radius: 50%; display: grid; place-items: center;
  background: var(--pf-accent, #F99A1F); color: var(--pf-on-accent, #261303);
}
.pf-thanks .pf-check svg { width: 22px; height: 22px; }

/* placements */
.pf-holder { position: fixed; z-index: 2147483001; }
.pf-modal .pf-overlay { align-items: center; justify-content: center; }
/* 1.8.0: an age question has no close button, so it scrolls when it is taller than the screen. */
.pf-must-answer .pf-overlay { overflow-y: auto; overscroll-behavior: contain; }
.pf-must-answer .pf-card { margin: auto; }
.pf-holder.pf-corner { overflow: visible; }
.pf-holder.pf-corner .pf-card { width: min(400px, 94vw); }
.pf-holder.pf-corner.br { right: 22px; bottom: 22px; }
.pf-holder.pf-corner.bl { left: 22px; bottom: 22px; }
.pf-holder.pf-corner.tr { right: 22px; top: 22px; }
.pf-holder.pf-corner.tl { left: 22px; top: 22px; }
.pf-holder.pf-corner { position: fixed; }
.pf-holder.pf-bar { left: 0; right: 0; }
.pf-holder.pf-bar.top { top: 0; }
.pf-holder.pf-bar.bottom { bottom: 0; }
.pf-holder.pf-bar .pf-card {
  width: 100%; border-radius: 0; padding: 12px 64px 12px 24px; display: flex; align-items: center; justify-content: center; gap: 16px;
  border-width: 0 0 1px; box-shadow: 0 1px 0 rgba(15,20,26,.04), 0 8px 24px -12px rgba(15,20,26,.3);
}
.pf-holder.pf-bar.bottom .pf-card { border-width: 1px 0 0; }
.pf-holder.pf-bar .pf-body { display: flex; align-items: center; justify-content: center; gap: 16px; flex-wrap: wrap; max-width: 1080px; }
.pf-holder.pf-bar .pf-title { font-size: 14.5px; font-weight: 600; letter-spacing: -0.01em; margin: 0; }
.pf-holder.pf-bar .pf-text { margin: 0; font-size: 13.5px; flex: 0 1 auto; }
.pf-holder.pf-bar .pf-badge { display: none; }
.pf-holder.pf-bar .pf-btn { width: auto; padding: 8px 14px; font-size: 13px; flex-shrink: 0; border-radius: 8px; }
@media (max-width: 640px) {
  .pf-holder.pf-bar .pf-card { padding: 12px 52px 12px 16px; }
  .pf-holder.pf-bar .pf-body { justify-content: flex-start; gap: 6px 12px; }
  .pf-holder.pf-bar .pf-text { display: none; }
}
.pf-holder.pf-bar .pf-close { top: 50%; transform: translateY(-50%); }
.pf-holder.pf-bar .pf-close:hover { transform: translateY(-50%) rotate(90deg); }

/* sticky opener button */
.pf-sticky {
  position: fixed; z-index: 2147482999; right: 22px; bottom: 22px; border: none; cursor: pointer;
  padding: 12px 18px; border-radius: 999px; font-weight: 600; font-size: 14px; color: #261303;
  background: #F99A1F; box-shadow: 0 1px 2px rgba(0,0,0,.2), 0 10px 26px -8px rgba(0,0,0,.4); letter-spacing: -0.01em;
  transition: transform .12s ease, box-shadow .12s ease;
}
.pf-sticky:hover { transform: translateY(-2px); box-shadow: 0 16px 36px rgba(0,0,0,.34); }

/* age gate */
.pf-age-row { display: flex; flex-direction: column; gap: 10px; margin-bottom: 4px; }
.pf-age-deny {
  display: inline-flex; align-items: center; justify-content: center; width: 100%;
  padding: 13px 18px; font-size: 15px; font-weight: 600; border-radius: 10px; cursor: pointer;
  border: 1px solid rgba(127,127,127,.32); background: transparent; color: inherit; text-decoration: none;
  transition: border-color .12s ease, background .12s ease;
}
.pf-age-deny:hover { border-color: currentColor; background: rgba(127,127,127,.07); }

/* spin wheel */
.pf-spin { text-align: center; margin-bottom: 14px; }
.pf-spin-stage { position: relative; width: 216px; height: 216px; margin: 0 auto 14px; }
.pf-spin-wheel {
  position: absolute; inset: 0; border-radius: 50%;
  border: 3px solid rgba(255,255,255,.9);
  box-shadow: 0 12px 32px -8px rgba(0,0,0,.4), 0 0 0 1px rgba(0,0,0,.08);
  transition: transform 4.3s cubic-bezier(.12,.72,.08,1);
  will-change: transform;
}
.pf-ink .pf-spin-wheel { border-color: rgba(255,255,255,.14); }
.pf-spin-pointer {
  position: absolute; top: -6px; left: 50%; transform: translateX(-50%); z-index: 3;
  width: 0; height: 0; border-left: 12px solid transparent; border-right: 12px solid transparent;
  border-top: 22px solid #1A1E24; border-radius: 4px;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,.35));
}
.pf-spin-hub {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); z-index: 2;
  width: 64px; height: 64px; border-radius: 50%; border: none; cursor: pointer;
  background: #12161D; color: #fff; font-weight: 600; font-size: 12px; letter-spacing: .02em; line-height: 1.15;
  box-shadow: 0 6px 16px rgba(0,0,0,.4), 0 0 0 3px rgba(255,255,255,.85);
  transition: transform .12s ease;
}
.pf-spin-hub:hover { transform: translate(-50%,-50%) scale(1.07); }
.pf-spin-hub:disabled { cursor: default; opacity: .85; }
.pf-spin-seg {
  position: absolute; left: 50%; top: 50%; width: 76px; margin: -9px 0 0 -38px;
  text-align: center; font-size: 10px; font-weight: 700; letter-spacing: .03em; line-height: 1.2;
}

/* social proof */
.pf-proof-card .pf-card { width: min(340px, 94vw); padding: 16px 16px 16px 18px; }
.pf-proof { display: flex; align-items: center; gap: 12px; transition: opacity .25s ease; }
.pf-proof .pf-ava {
  width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center;
  font-weight: 800; font-size: 17px; flex-shrink: 0;
  background: var(--pf-accent, #F99A1F); color: var(--pf-on-accent, #261303);
}
.pf-proof .pf-pbody { flex: 1; min-width: 0; }
.pf-proof .pf-pname { font-weight: 800; font-size: 14px; letter-spacing: -0.01em; }
.pf-proof .pf-paction { font-size: 13px; opacity: .78; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pf-proof .pf-pago { font-size: 11px; opacity: .5; margin-top: 2px; }
.pf-proof-sample { font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; opacity: .62; margin-bottom: 8px; }
.pf-proof-empty { font-size: 12.5px; opacity: .72; line-height: 1.4; }
.pf-proof-card .pf-close { top: 10px; inset-inline-end: 10px; width: 26px; height: 26px; font-size: 11px; }

/* fullscreen takeover */
.pf-holder.pf-fullscreen { inset: 0; }
.pf-holder.pf-fullscreen .pf-card {
  width: min(1080px, 94vw); max-height: 88vh; overflow: auto; padding: 42px 48px;
}

/* animations */
@keyframes pfPop { from { transform: translateY(8px) scale(.97); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pfFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes pfSlideUp { from { transform: translateY(16px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
@keyframes pfSlideDown { from { transform: translateY(-16px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
@keyframes pfOut { to { transform: translateY(4px) scale(.98); opacity: 0; } }
.pf-anim-pop { animation: pfPop .34s cubic-bezier(.16,1,.3,1); }
.pf-anim-fade { animation: pfFade .28s ease; }
.pf-anim-slideUp { animation: pfSlideUp .34s cubic-bezier(.16,1,.3,1); }
.pf-anim-slideDown { animation: pfSlideDown .34s cubic-bezier(.16,1,.3,1); }
.pf-anim-out { animation: pfOut .16s ease forwards; }
@media (prefers-reduced-motion: reduce) {
  .pf-anim-pop, .pf-anim-fade, .pf-anim-slideUp, .pf-anim-slideDown, .pf-anim-out { animation-duration: .01ms; }
  .pf-spin-wheel { transition-duration: .01ms; }
}

/* preview mode (editor / gallery) */
.pf-stage { position: relative; overflow: hidden; border-radius: 14px; }
.pf-stage .pf-overlay { position: absolute; }
.pf-stage .pf-holder { position: absolute; z-index: 2; }
.pf-stage .pf-sticky { position: absolute; z-index: 1; }
.pf-stage .pf-holder.pf-modal { inset: 0; }
.pf-stage .pf-holder.pf-fullscreen { inset: 0; }
.pf-stage .pf-card { width: min(430px, 92%); }
.pf-stage .pf-card.pf-split { width: min(96%, 1000px); }
.pf-stage .pf-holder.pf-fullscreen .pf-card { width: min(96%, 1080px); max-height: 92%; padding: 24px 28px; }
.pf-stage .pf-holder.pf-corner .pf-card { width: min(400px, 92%); }
.pf-stage .pf-proof-card .pf-card { width: min(300px, 88%); padding: 14px 14px 14px 16px; }
.pf-stage .pf-proof-card .pf-ava { width: 34px; height: 34px; font-size: 14px; }
.pf-credit { display: block; margin: 14px auto 0; font-size: 11px; line-height: 1.4; text-align: center; color: inherit; opacity: .5; text-decoration: none; }
.pf-credit:hover, .pf-credit:focus-visible { opacity: .85; text-decoration: underline; }
`;

  /**
   * One embedded widget instance.
   * @param {object} cfg  widget config (schema v1)
   * @param {HTMLElement} mount  optional container (preview mode)
   */
  function PopupInstance(cfg, mount) {
    this.cfg = cfg;
    this.preview = !!mount;
    this.stage = mount;
    this.visible = false;
    this.holders = null;
    buildStylesOnce();
  }
  PopupInstance.prototype = {
    key: function (suffix) {
      var id = this.cfg.id;
      return "pf." + (id || hash(this.cfg.name || "w")) + "." + suffix;
    },
    /* ---- gating ---- */
    deviceOk: function () {
      var d = this.cfg.devices || (this.cfg.devices = { desktop: true, mobile: true });
      var mobile = isMobile();
      return mobile ? !!d.mobile : !!d.desktop;
    },
    pageOk: function () {
      var p = this.cfg.pages || { mode: "all", include: [], exclude: [] };
      if (p.mode === "all") return true;
      var href = location.href.split("#")[0];
      if (p.mode === "include") return (p.include || []).some(glob);
      if (p.mode === "exclude") return !(p.exclude || []).some(glob);
      function glob(g) {
        var pattern = String(g).toLowerCase();
        var text = (pattern.charAt(0) === "/" ? location.pathname : href).toLowerCase();
        var parts = pattern.split("*");
        if (parts.length === 1) return text === pattern;
        if (!text.startsWith(parts[0])) return false;
        var cursor = parts[0].length;
        for (var i = 1; i < parts.length - 1; i++) {
          var at = text.indexOf(parts[i], cursor);
          if (at === -1) return false;
          cursor = at + parts[i].length;
        }
        var tail = parts[parts.length - 1];
        return text.endsWith(tail) && text.length - tail.length >= cursor;
      }
      return true;
    },
    freqOk: function () {
      if (this.preview) return true;
      var rule = (this.cfg.frequency || "always");
      var last = 0, closedAt = 0;
      try {
        last = +(localStorage.getItem(this.key("shown")) || 0);
        closedAt = +(localStorage.getItem(this.key("closed")) || 0);
      } catch (e) { /* Storage may be blocked on customer sites. */ }
      var day = 864e5;
      switch (rule) {
        case "always": return true;
        case "close24h": return Date.now() >= closedAt + day || !closedAt;
        case "once:ever": return !last;
        case "once:day": return !last || !sameDay(last, Date.now());
        case "once:week": return !last || (Date.now() - last) >= 7 * day;
        default: return true;
      }
      function sameDay(a, b) {
        var x = new Date(a), y = new Date(b);
        return x.toDateString() === y.toDateString();
      }
    },
    /* ---- triggers ---- */
    arm: function () {
      var self = this, t = this.cfg.trigger || { type: "load" };
      var fire = function () { self.fire(); };
      if (!this.preview) {
        if (!this.deviceOk() || !this.pageOk() || !this.freqOk()) return;
      }
      switch (t.type) {
        case "load": this.preview ? fire() : setTimeout(fire, 250); break;
        case "delay": this.timer = setTimeout(fire, Math.max(0, (Number.isFinite(+t.delay) ? +t.delay : 5)) * 1000); break;
        case "scrollPct": {
          var pct = Math.min(99, Math.max(1, +t.pct || 50));
          var onScroll = function () {
            var max = document.documentElement.scrollHeight - innerHeight;
            var p = max > 0 ? (scrollY / max) * 100 : 100;
            if (p >= pct) { removeEventListener("scroll", onScroll); fire(); }
          };
          this.scrollHandler = onScroll;
          addEventListener("scroll", onScroll, { passive: true });
          onScroll(); break;
        }
        case "scrollTo": this.io = observeSelector(t.selector, fire); break;
        case "click": {
          var that = t.selector || "#open-popup";
          try { document.querySelector(that); } catch (e) { console.warn("[PopupLoom] invalid trigger selector"); return; }
          this.clickHandler = function (ev) {
            var target = ev.target.closest && ev.target.closest(that);
            if (target) fire();
          };
          var that = t.selector || "#open-popup";
          try { document.addEventListener("click", this.clickHandler); }
          catch (e) { console.warn("[PopupLoom] invalid trigger selector"); }
          break;
        }
        case "exitIntent": {
          if (isMobile()) return; // no cursor on touch devices, intentional
          this.exitHandler = function (ev) {
            if (!ev.relatedTarget && ev.clientY <= 0) fire();
          };
          document.addEventListener("mouseout", this.exitHandler); break;
        }
      }
      // sticky opener
      if (!this.preview && this.cfg.sticky && this.cfg.sticky.enabled) {
        var btn = document.createElement("button");
        btn.className = "pf-sticky";
        btn.textContent = this.cfg.sticky.label || tx(this, "specialOffer");
        btn.setAttribute("aria-label", tx(this, "openPopup"));
        applyLocale(this, btn);
        btn.onclick = function () { self.show(); };
        document.body.appendChild(btn);
        this.stickyEl = btn;
      }
    },
    fire: function () {
      if (this.dead) return;
      this.unbind();
      if (!this.preview && !this.freqOk()) return;
      this.show();
      // An age question counts from the answer: reloading the page must not skip it.
      if (!this.preview && !mustAnswer(this)) this.remember();
    },
    remember: function () {
      try { localStorage.setItem(this.key("shown"), String(Date.now())); } catch (e) {}
    },
    unbind: function () {
      clearTimeout(this.timer);
      if (this.scrollHandler) { removeEventListener("scroll", this.scrollHandler); this.scrollHandler = null; }
      if (this.io) { this.io.disconnect(); this.io = null; }
      if (this.clickHandler) { document.removeEventListener("click", this.clickHandler); this.clickHandler = null; }
      if (this.exitHandler) { document.removeEventListener("mouseout", this.exitHandler); this.exitHandler = null; }
    },
    /* ---- render ---- */
    show: function () {
      if (this.visible || this.dead) return;
      this.visible = true;
      var c = this.cfg, th = c.theme || {}, mc = c.content || {};
      var isProof = mc.proof && mc.proof.enabled;
      var holder = document.createElement("div");
      var pc = isProof ? "proof" : placementClass(c.placement);
      var rootCls = pc === "modal" ? "pf-modal"
        : pc === "fullscreen" ? "pf-fullscreen"
        : pc === "corner" ? "pf-corner " + cornerClass(c.placement)
        : pc === "proof" ? "pf-corner bl pf-proof-card"
        : "pf-bar " + (c.placement === "topbar" ? "top" : "bottom");
      holder.className = "pf-root pf-holder " + rootCls + (!this.preview && mustAnswer(this) ? " pf-must-answer" : "");
      applyLocale(this, holder);

      holder.innerHTML = (pc === "modal" || pc === "fullscreen")
        ? '<div class="pf-overlay pf-anim' + animCls(th.animation || "pop") + '">' + cardHTML(this) + "</div>"
        : (pc === "proof" ? proofHTML(this) : cardHTML(this));
      if (this.preview) {
        var previewTag = document.createElement("div");
        previewTag.className = "pf-preview-tag";
        previewTag.textContent = "Demo preview — not a live offer";
        holder.appendChild(previewTag);
      }

      var modal = !this.preview && (pc === "modal" || pc === "fullscreen");
      if (modal) this._returnFocus = document.activeElement;

      // where does it mount?
      if (this.preview) { this.stage.appendChild(holder); this.holderEl = holder; }
      else { document.body.appendChild(holder); this.holderEl = holder; }

      // overlay dismiss
      var ov = holder.querySelector(".pf-overlay");
      if (ov && (!this.preview) && th.overlay !== false && !mustAnswer(this)) {
        ov.addEventListener("click", function (ev) {
          if (ev.target === ov) self.close();
        });
        this._esc = keydownEscape(this);
        document.addEventListener("keydown", this._esc);
      }
      var self = this;

      // wire interior
      var closeBtn = holder.querySelector(".pf-close");
      if (closeBtn && this.preview !== "stat") closeBtn.onclick = function () { self.close(); };
      if (this.preview && closeBtn) closeBtn.onclick = function () { /* disabled in preview */ };

      var cpn = holder.querySelector(".pf-coupon");
      if (cpn) {
        cpn.onclick = function () { copyText(this.querySelector(".code").textContent, this.querySelector(".hint"), tx(self, "copied")); };
        cpn.onkeydown = function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); cpn.onclick(); } };
      }

      var spinEl = holder.querySelector(".pf-spin");
      if (spinEl) wireSpin(self, spinEl);

      var allowBtn = holder.querySelector('[data-age="allow"]');
      if (allowBtn) allowBtn.onclick = async function () {
        if (mustAnswer(self) && !self.preview) {
          self._answered = true;
          if (!self.test) self.remember();
          // The visitor has answered, so a failed or slow save must not keep them out.
          var stored = await Promise.race([
            submitLike(self, { ageVerified: true }, null),
            new Promise(function (resolve) { setTimeout(resolve, 3000, false); })
          ]);
          setTimeout(function () { self.close(); }, stored ? 1100 : 0);
          return;
        }
        var saved = await submitLike(self, { ageVerified: true }, null);
        if (saved && !self.preview) setTimeout(function () { self.close(); }, 1100);
      };
      var denyBtn = holder.querySelector('[data-age="deny"]');
      if (denyBtn) denyBtn.onclick = function () {
        var ag = mc.ageGate || {};
        if (!self.preview && ag.denyUrl) { location.href = safeUrl(ag.denyUrl, false); return; }
        var cv = self.holderEl.querySelector(".pf-body");
        if (cv) cv.innerHTML = '<div class="pf-thanks">' + thanksIcon(null, "deny") + '<div class="pf-title" style="font-size:18px">' + esc(ag.denyMessage || tx(self, "ageDenied")) + '</div></div>';
        keepFocus(self);
        // "Test now" in the studio: nobody should have to reload to get back to their design.
        if (self.test && mustAnswer(self)) setTimeout(function () { self.close(); }, 2500);
      };

      var choices = holder.querySelectorAll(".pf-choice");
      choices.forEach(function (el) {
        el.onclick = function () {
          submitLike(self, { choice: el.getAttribute("data-v") });
        };
        el.onkeydown = function (ev) {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.onclick(); }
        };
      });

      var form = holder.querySelector("form");
      if (form) form.onsubmit = function (ev) {
        ev.preventDefault();
        var data = Object.create(null); var ok = true;
        (mc.form.fields || []).forEach(function (f) {
          var input = Array.from(form.querySelectorAll("[data-f]")).find(function (el) { return el.getAttribute("data-f") === f.name; });
          var v = (input || {}).value || "";
          v = v.trim();
          if (f.required && !v) { ok = false; }
          data[f.name] = v;
        });
        var errBox = form.querySelector(".err");
        if (!ok) { if (errBox) errBox.style.display = "block"; return; }
        submitLike(self, data, form);
      };

      if (isProof && (mc.proof.items || []).length > 1) {
        var proofEl = holder.querySelector(".pf-proof");
        var items = mc.proof.items;
        var pi = 0;
        self._proofInt = setInterval(function () {
          if (!self.visible || !proofEl) return;
          pi = (pi + 1) % items.length;
          proofEl.style.opacity = "0";
          setTimeout(function () {
            if (!self.visible || !proofEl) return;
            proofEl.innerHTML = proofItemHTML(items[pi], th, self);
            proofEl.style.opacity = "1";
          }, 240);
        }, Math.max(1000, ((+mc.proof.interval || 5) >= 1000 ? +mc.proof.interval : (+mc.proof.interval || 5) * 1000)));
      }

      if (mc.countdown) startCountdown(holder, mc.countdown, self);
      this.holderEl = holder;
      if (modal) openDialog(this, holder, mc.title || tx(this, "popup"));
      this.notify("view");
      if (!this.preview && !this.test) {
        // local guest counter
        try {
          var vk = "pfview." + (this.cfg.id || hash(this.cfg.name || "w"));
          localStorage.setItem(vk, (+(localStorage.getItem(vk) || 0) + 1).toString());
        } catch (e) {}
        // report to backend (fire-and-forget)
        apiFetch("/api/widgets/" + encodeURIComponent(this.cfg.id) + "/view", { method: "POST" }, this.apiBase).catch(function () {});
        this.notify("open");
      }
    },
    close: function (opts) {
      var self = this, H = this.holderEl;
      if (!H) return;
      clearInterval(this._cdInt);
      clearInterval(this._proofInt);
      var done = function () {
        if (H.parentNode) H.parentNode.removeChild(H);
        self.holderEl = null; self.visible = false;
        self.notify("close");
      };
      if (this.preview) { done(); return; }
      closeDialog(this, H);
      // Programmatic teardown (destroy) must not look like the visitor closed
      // the popup: writing a `closed` stamp would suppress it for close24h.
      if (!(opts && opts.persist === false)) {
        try { localStorage.setItem(this.key("closed"), String(Date.now())); } catch (e) {}
      }
      var card = H.querySelector(".pf-overlay, .pf-card");
      (card || H).classList.add("pf-anim-out");
      setTimeout(done, 170);
      if (this._esc) { document.removeEventListener("keydown", this._esc); this._esc = null; }
    },
    notify: function (evName) {
      if (this.preview || this.test) return;
      try {
        if (window.dataLayer) window.dataLayer.push({ event: "popuploom_" + evName, popupId: this.cfg.id, popupName: this.cfg.name });
        dispatchEvent(new CustomEvent("popuploom:" + evName, { detail: { id: this.cfg.id, name: this.cfg.name } }));
      } catch (e) {}
    },
    destroy: function () { this.dead = true; this.unbind(); if (this.stickyEl) this.stickyEl.remove(); this.close({ persist: false }); }
  };

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */
  function placementClass(p) {
    p = String(p || "modal");
    if (p === "modal") return "modal";
    if (p === "fullscreen") return "fullscreen";
    if (p.indexOf("slide:") === 0) return "corner";
    if (p === "topbar" || p === "bottombar") return p === "topbar" ? "bar top" : "bar bottom";
    return "modal";
  }
  /* 1.8.0: a centred or full-screen popup with an age question closes only when
     it is answered. Bars and slide-ins leave the page usable behind them, so
     they keep their close button. */
  function mustAnswer(self) {
    var mc = (self.cfg && self.cfg.content) || {}, p = placementClass(self.cfg && self.cfg.placement);
    return !!(mc.ageGate && mc.ageGate.enabled) && !(mc.proof && mc.proof.enabled) && (p === "modal" || p === "fullscreen");
  }
  // A thank-you replaces the popup's content, but never an unanswered age
  // question: without it nothing could close the popup.
  function swapBody(self, body, html) {
    var row = mustAnswer(self) && !self._answered ? body.querySelector(".pf-age-row") : null;
    body.innerHTML = html;
    if (row) body.appendChild(row);
  }
  function cornerClass(p) {
    if (p && p.indexOf("slide:") === 0) return ["br", "bl", "tr", "tl"].indexOf(p.split(":")[1]) !== -1 ? p.split(":")[1] : "br";
    return "";
  }
  /* Per-instance theme, written inline on the card itself.
     A global <style> per popup made every popup on the page inherit the last
     one rendered (all templates collapsed to a single look). Inline custom
     properties inherit to children (badge, button, avatar) and stay scoped. */
  function safeColor(value, fallback) {
    var s = String(value || "");
    return /^(#[a-f0-9]{3,8}|[a-z]+|(rgba?|hsla?)\([0-9.,%+\s-]+\))$/i.test(s) ? s : fallback;
  }
  function cardAttrs(th) {
    var A = safeColor(th.accent, "#F99A1F");
    var onA = safeColor(th.accentText, "#261303");
    var text = safeColor(th.text, th.style === "ink" ? "#EDF2F0" : "#101314");
    var bg = safeColor(th.bg, th.style === "ink" ? "#14181F" : "#ffffff");
    var s =
      "--pf-accent:" + A + ";" +
      "--pf-on-accent:" + onA + ";" +
      "--pf-text:" + text + ";" +
      "--pf-bg:" + bg + ";" +
      "color:" + text + ";" +
      "border-radius:" + (+th.radius || 18) + "px;";
    if (th.bgImage) s += "background-color:" + bg + ";background-image:url(" + JSON.stringify(safeUrl(th.bgImage, true)) + ");";
    else s += "background:" + bg + ";";
    return ' style="' + escAttr(s) + '"';
  }
  function cardHTML(self) {
    var c = self.cfg, th = c.theme || {}, mc = c.content || {};
    var p = placementClass(c.placement);
    var left = th.layout === "splitLeft";
    var split = (th.layout === "split" || left) && !!mc.image && p === "modal";
    var hero = th.layout === "hero" && !!mc.image && p === "modal";
    var cls = ["pf-card", animName(th.animation, c.placement), p === "modal" ? "" : "", th.style === "ink" ? "pf-ink" : "", split ? "pf-split" : "", split && left ? "pf-split-left" : "", hero ? "pf-hero" : ""].join(" ");
    var corner = cornerClass(c.placement);
    var h = '<div class="' + cls + (th.bgImage ? " pf-bgimg" : "") + (corner ? ' pf-corner-' + corner : "") + '"' + cardAttrs(th) + (th.bgImage ? ' data-bg="' + escAttr(th.bgImage) + '"' : "") + ">";
    if (!mustAnswer(self)) h += '<button class="pf-close" aria-label="' + escAttr(tx(self, "close")) + '">&#10005;</button>';
    if (hero) h += '<div class="pf-media pf-hero-media"><img loading="lazy" decoding="async" src="' + escAttr(safeUrl(mc.image, true)) + '" alt=""></div>';
    h += '<div class="pf-body">';
    var A = safeColor(th.accent, "#F99A1F");
    if (mc.badge) h += '<div class="pf-badge">' + esc(mc.badge) + "</div>";
    if (mc.image && !split && !hero) h += '<div class="pf-media"><img loading="lazy" decoding="async" src="' + escAttr(safeUrl(mc.image, true)) + '" alt=""></div>';
    if (mc.videoEmbed) h += '<div class="pf-vid">' + videoFrame(mc.videoEmbed, !!(self.preview && self.stage && self.stage.classList && self.stage.classList.contains("tpl-canvas")), self) + "</div>";
    if (mc.title) h += '<div class="pf-title">' + esc(mc.title) + "</div>";
    if (mc.body) h += '<div class="pf-text">' + esc(mc.body) + "</div>";
    if (mc.countdown && mc.countdown.target) h += '<div class="pf-countdown" data-target="' + escAttr(mc.countdown.target) + '"><div class="u"><div class="n d">00</div><div class="l">' + esc(tx(self, "days")) + '</div></div><div class="u"><div class="n h">00</div><div class="l">' + esc(tx(self, "hours")) + '</div></div><div class="u"><div class="n m">00</div><div class="l">' + esc(tx(self, "minutes")) + '</div></div><div class="u"><div class="n s">00</div><div class="l">' + esc(tx(self, "seconds")) + '</div></div></div>';
    if (mc.coupon && mc.coupon.code) h += '<div class="pf-coupon" role="button" tabindex="0" aria-label="' + escAttr(tx(self, "copyCode") + " " + mc.coupon.code) + '"><span class="code">' + esc(mc.coupon.code) + '</span><span class="hint">' + esc(tx(self, "copy")) + '</span></div>';
    if (mc.spin && mc.spin.enabled && (mc.spin.segments || []).length) {
      var segs = mc.spin.segments;
      var segA = 360 / segs.length;
      h += '<div class="pf-spin"><div class="pf-spin-stage"><div class="pf-spin-wheel" style="background:' + escAttr(wheelGradient(segs, A)) + '">';
      segs.forEach(function (sg, i) {
        var ang = i * segA + segA / 2;
        h += '<span class="pf-spin-seg" style="transform:rotate(' + ang.toFixed(2) + 'deg) translateY(-76px) rotate(' + (-ang).toFixed(2) + 'deg);color:' + escAttr(safeColor(th.accentText, "#FFFFFF")) + '">' + esc(sg.label || "") + "</span>";
      });
      h += '</div><div class="pf-spin-pointer" style="border-top-color:' + escAttr(A) + '"></div><button class="pf-spin-hub" type="button">' + esc(mc.spin.buttonText || tx(self, "spin")) + "</button></div></div>";
    }
    if (mc.ageGate && mc.ageGate.enabled) {
      h += '<div class="pf-age-row">' +
        '<button class="pf-btn" type="button" data-age="allow">' + esc(mc.ageGate.allowLabel || tx(self, "ageYes")) + "</button>" +
        '<button class="pf-age-deny" type="button" data-age="deny">' + esc(mc.ageGate.denyLabel || tx(self, "ageNo")) + "</button></div>";
    }
    if (mc.choices && mc.choices.length) {
      h += '<div class="pf-choice-row">';
      mc.choices.forEach(function (ch) { h += '<div class="pf-choice' + (ch.emoji ? "" : " pf-choice-text") + '" role="button" tabindex="0" data-v="' + escAttr(ch.value || ch.label) + '">' + esc(ch.emoji || "") + "<small>" + esc(ch.label || "") + "</small></div>"; });
      h += "</div>";
    }
    if (mc.form && mc.form.enabled) {
      h += '<form class="pf-form"><div class="err">' + esc(tx(self, "required")) + '</div>';
      (mc.form.fields || []).forEach(function (f) {
        h += '<div class="field"><input class="inp" data-f="' + escAttr(f.name) + '" type="' + (f.type === "phone" ? "tel" : (["text", "email", "tel", "number", "date", "url"].indexOf(f.type) !== -1 ? f.type : "text")) + '" placeholder="' + escAttr(f.label || "") + '" ' + (f.required ? "" : "") + (f.required ? "required" : "") + "></div>";
      });
      h += '<button class="pf-btn' + (th.buttonStyle === "dark" ? " pf-dark" : "") + '" type="submit">' + esc(mc.form.buttonLabel || tx(self, "submit")) + "</button></form>";
    } else if (mc.buttonText) {
      if (mc.buttonUrl && mc.buttonUrl !== "#") h += '<a class="pf-btn' + (th.buttonStyle === "dark" ? " pf-dark" : "") + '" href="' + escAttr(safeUrl(mc.buttonUrl, false)) + '" target="_blank" rel="noopener">' + esc(mc.buttonText) + "</a>";
      else h += '<span class="pf-btn pf-btn-demo' + (th.buttonStyle === "dark" ? " pf-dark" : "") + '" role="button" aria-disabled="true" title="Demo button - set a real destination">' + esc(mc.buttonText) + "</span>";
    }
    var thanks = mc.form && (mc.form.success || tx(self, "success"));
    if (mc.form && mc.form.enabled) h += '<input type="hidden" data-thanks="' + escAttr(thanks) + '">';
    if (mc.links && mc.links.length) h += '<div class="pf-links">' + mc.links.map(function (l) {
      if (l.url && l.url !== "#") return '<a href="' + escAttr(safeUrl(l.url, false)) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>";
      return '<span class="pf-link-demo" role="link" aria-disabled="true" title="Demo link - set a real destination">' + esc(l.label) + "</span>";
    }).join("") + "</div>";
    if (mc.note) h += '<div class="pf-note">' + esc(mc.note) + "</div>";
    if (c.credit) h += '<a class="pf-credit" href="https://popuploom.com/?utm_source=popuploom-widget&amp;utm_medium=badge&amp;utm_campaign=embed" target="_blank" rel="noopener">' + esc(tx(self, "credit")) + '</a>';
    h += "</div>";
    if (split) h += '<div class="pf-media"><img loading="lazy" decoding="async" src="' + escAttr(safeUrl(mc.image, true)) + '" alt=""></div>';
    h += "</div>";
    return h;
  }
  function animName(a, placement) {
    var map = { pop: "pf-anim-pop", fade: "pf-anim-fade", slideUp: "pf-anim-slideUp", slideDown: "pf-anim-slideDown" };
    if (placementClass(placement) === "bar") return "pf-anim-slideDown";
    if (placementClass(placement) === "corner") return a === "pop" ? "pf-anim-pop" : (map[a] || "pf-anim-slideUp");
    return map[a] || "pf-anim-pop";
  }
  function animCls(k) { return ""; } // overlay anim handled on card
  function videoFrame(url, placeholder, self) {
    var m;
    if ((m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)))
      url = "https://www.youtube-nocookie.com/embed/" + m[1];
    else if ((m = String(url).match(/vimeo\.com\/(\d+)/))) url = "https://player.vimeo.com/video/" + m[1];
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== "https:" || ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"].indexOf(parsed.hostname) === -1) return "";
    } catch (e) { return ""; }
    // Gallery thumbnails are inert static previews: drawing a poster avoids
    // loading a third-party player (and its cookies) 45 times on the homepage.
    if (placeholder) return '<div class="pf-vid-ph" aria-hidden="true"><span>&#9654;</span><b>' + esc(tx(self, "videoPreview")) + '</b></div>';
    return '<iframe title="' + escAttr(tx(self, "videoPlayer")) + '" sandbox="allow-scripts allow-same-origin allow-presentation" referrerpolicy="strict-origin-when-cross-origin" src="' + escAttr(safeUrl(url, false)) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
  }
  function startCountdown(scope, cd, self) {
    var el = scope.querySelector(".pf-countdown");
    if (!el) return;
    var target = new Date(el.getAttribute("data-target")).getTime();
    if (isNaN(target)) { el.remove(); return; }
    var tick = function () {
      var d = Math.max(0, target - Date.now());
      var parts = [0, 0, 0, 0];
      var s = Math.max(0, Math.floor(d / 1e3));
      parts[0] = s / 86400 | 0; parts[1] = s % 86400 / 3600 | 0; parts[2] = s % 3600 / 60 | 0; parts[3] = s % 60 | 0;
      var qs = [".d", ".h", ".m", ".s"];
      parts.forEach(function (n, i) { var cell = el.querySelector(qs[i]); if (cell) cell.textContent = String(n).padStart(2, "0"); });
      if (d <= 0) clearInterval(self._cdInt);
    };
    tick();
    self._cdInt = setInterval(tick, 1000);
  }
  PopupInstance.prototype._cdInt = null;
  function observeSelector(sel, cb) {
    try {
      var el = document.querySelector(sel || "body");
      if (!el) { console.warn("[PopupLoom] scroll-to selector not found:", sel); return null; }
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); cb(); } });
      }, { threshold: 0.15 });
      io.observe(el);
      return io;
    } catch (e) { console.warn("[PopupLoom] invalid scroll-to selector", e); return null; }
  }
  function shade(hex, f) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "#F99A1F"));
    if (!m) return String(hex || "#F99A1F");
    var n = parseInt(m[1], 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var t = f < 0 ? 0 : 255, p = Math.abs(f);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  function wheelGradient(segs, accent) {
    var n = segs.length, segA = 360 / n, parts = [];
    for (var i = 0; i < n; i++) {
      var f = i % 2 === 0 ? 0.06 : -0.2;
      parts.push(shade(accent, f) + " " + (i * segA).toFixed(2) + "deg " + ((i + 1) * segA).toFixed(2) + "deg");
    }
    return "conic-gradient(" + parts.join(",") + ")";
  }
  function wireSpin(self, spinEl) {
    var cfg = (self.cfg.content && self.cfg.content.spin) || {};
    var segs = cfg.segments || [];
    var wheel = spinEl.querySelector(".pf-spin-wheel");
    var hub = spinEl.querySelector(".pf-spin-hub");
    var segA = 360 / segs.length;
    var prizeView = function (prize) {
      var parent = spinEl.parentNode;
      if (parent) swapBody(self, parent, '<div class="pf-thanks">' + thanksIcon(prize.emoji) + '<div class="pf-title" style="font-size:20px">' + esc(prize.label || tx(self, "won")) + '</div><div class="pf-note">' + ((self.preview || self.test) ? "(preview, nothing was recorded)" : esc(tx(self, "spinLogged"))) + "</div></div>");
    };
    var pendingPrize = null;
    async function savePrize() {
      hub.disabled = true;
      try {
        await recordSubmission(self, { spin: pendingPrize.label });
        if (!self.preview) self.notify("submit");
        prizeView(pendingPrize);
      } catch (e) {
        var terminal = !!(e && e.terminal);
        submissionError(self, terminal ? tx(self, "gone") : null, terminal);
        if (terminal) {
          hub.textContent = tx(self, "unavailable");
          hub.disabled = true;
          return;
        }
        hub.textContent = tx(self, "retry");
        hub.disabled = false;
      }
    }
    hub.onclick = function () {
      if (pendingPrize) { savePrize(); return; }
      if (wheel._spinning) return;
      wheel._spinning = true;
      var idx = Math.floor(Math.random() * segs.length);
      var jitter = segA * (Math.random() * 0.5 - 0.25);
      var target = 360 - (idx * segA + segA / 2) + jitter;
      var cur = wheel._rot || 0;
      wheel._rot = cur + (5 + Math.floor(Math.random() * 2)) * 360 + ((target - (cur % 360) + 360) % 360);
      wheel.style.transform = "rotate(" + wheel._rot + "deg)";
      hub.disabled = true;
      setTimeout(function () {
        pendingPrize = segs[idx];
        savePrize();
      }, 4350);
    };
  }
  function proofItemHTML(it, th, self) {
    var name = String((it && it.name) || tx(self, "someone"));
    return '<div class="pf-ava">' + esc(name.charAt(0).toUpperCase()) + "</div>" +
      '<div class="pf-pbody"><div class="pf-pname">' + esc(name) + "</div>" +
      '<div class="pf-paction">' + esc((it && it.action) || "") + "</div>" +
      '<div class="pf-pago">' + esc((it && it.ago) || tx(self, "justNow")) + "</div></div>";
  }
  function proofHTML(self) {
    var th = self.cfg.theme || {}, mc = self.cfg.content || {};
    var proof = mc.proof || {};
    var items = proof.items || [];
    var sample = proof.demo ? '<div class="pf-proof-sample">Sample activity - replace with real customer actions</div>' : "";
    var body = items.length
      ? '<div class="pf-proof">' + proofItemHTML(items[0], th, self) + "</div>"
      : '<div class="pf-proof"><div class="pf-proof-empty">No activity configured. Add real, owner-verified customer actions in the studio.</div></div>';
    return '<div class="pf-card pf-anim-slideUp' + (th.style === "ink" ? " pf-ink" : "") + '"' + cardAttrs(th) + ">" +
      '<button class="pf-close" aria-label="' + escAttr(tx(self, "close")) + '">&#10005;</button>' +
      '<div class="pf-body">' + sample + body + "</div></div>";
  }
  async function recordSubmission(self, data) {
    if (self.preview || self.test) return;
    var fingerprint = JSON.stringify(data);
    if (!self._pendingLead || self._pendingLead.fingerprint !== fingerprint) {
      self._pendingLead = { fingerprint: fingerprint, id: window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2) };
    }
    var requestId = self._pendingLead.id;
    var response = await apiFetch("/api/widgets/" + encodeURIComponent(self.cfg.id) + "/submit", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: data, requestId: requestId })
    }, self.apiBase);
    if (!response || !response.ok) throw new Error("Submission failed");
    var result = await response.json();
    if (result && result.stored === false && result.reason === "unknown_widget") {
      // The widget was deleted after this page loaded. Retrying can never
      // succeed, so mark the error terminal instead of looping the visitor.
      var gone = new Error("This popup is no longer available.");
      gone.terminal = true;
      throw gone;
    }
    if (!result || result.ok !== true || result.stored === false) throw new Error("Submission was not stored");
    self._pendingLead = null;
  }
  function submissionError(self, message, terminal) {
    var body = self.holderEl && self.holderEl.querySelector(".pf-body");
    if (terminal) self._unavailable = true;
    if (!body) return;
    var error = body.querySelector(".pf-submit-error");
    if (!error) {
      error = document.createElement("div");
      error.className = "pf-submit-error pf-note";
      error.setAttribute("role", "alert");
      body.appendChild(error);
    }
    error.textContent = message || tx(self, "saveFailed");
  }
  async function submitLike(self, data, form) {
    if (self._submitting) return false;
    if (self._unavailable) {
      submissionError(self, tx(self, "gone"), true);
      return false;
    }
    self._submitting = true;
    var controls = Array.from(self.holderEl.querySelectorAll("button, input"));
    var disabled = controls.map(function (el) { return el.disabled; });
    controls.forEach(function (el) { el.disabled = true; });
    try {
      await recordSubmission(self, data);
      var mc = self.cfg.content || {}, formCfg = mc.form || {};
      if (!self.preview && !self.test) {
        // Do not persist submitted lead data on the customer's origin. The
        // server inbox is the source of truth; browser storage could expose
        // PII to every other script running on that page.
        if (formCfg.webhookUrl) {
          apiFetch("", { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" },
            body: JSON.stringify({ popup: self.cfg.name, id: self.cfg.id, at: Date.now(), data: data })
          }, safeUrl(formCfg.webhookUrl, false)).catch(function () {});
        }
      }
      var thanksMsg = formCfg.success || ((mc.ageGate && mc.ageGate.allowMessage) || mc.thanks || tx(self, "thanks"));
      var cv = self.holderEl && self.holderEl.querySelector(".pf-body");
      if (cv) swapBody(self, cv, '<div class="pf-thanks">' + thanksIcon(mc.successEmoji || mc.emoji) + '<div class="pf-title" style="font-size:19px">' + esc(thanksMsg) + '</div><div class="pf-note">' + ((self.preview || self.test) ? "(preview, nothing was recorded)" : esc(tx(self, "saved"))) + "</div></div>");
      self.notify("submit");
      return true;
    } catch (e) {
      var terminal = !!(e && e.terminal);
      submissionError(self, terminal ? tx(self, "gone") : null, terminal);
      return false;
    } finally {
      self._submitting = false;
      controls.forEach(function (el, i) {
        // A terminal failure must not re-enable the submit path, but the close
        // button, or the age answers that replace it, always stay usable.
        if (self._unavailable && !el.classList.contains("pf-close") && !(mustAnswer(self) && el.hasAttribute("data-age"))) el.disabled = true;
        else el.disabled = disabled[i];
      });
      keepFocus(self);
    }
  }
  function safeUrl(value, image) {
    var raw = String(value || "").trim();
    if (image && /^data:image\/(png|gif|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
    try {
      var parsed = new URL(raw, location.href);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return raw;
    } catch (e) {}
    return image ? "" : "#";
  }
  function closeAgainHTMLExcluded() { return ""; }
  /* Confirmation mark: an owner-set emoji wins; otherwise a clean drawn icon. */
  function thanksIcon(emoji, kind) {
    if (emoji) return '<div class="big">' + esc(emoji) + "</div>";
    var path = kind === "deny" ? '<path d="M7 7l10 10M17 7L7 17"/>' : '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
    return '<div class="pf-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + path + "</svg></div>";
  }
  function copyText(txt, hintEl, copiedText) {
    var done = function () { if (hintEl) { var old = hintEl.textContent; hintEl.textContent = copiedText; setTimeout(function () { hintEl.textContent = old; }, 1400); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallback(); done(); });
    else { fallback(); done(); }
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove();
    }
  }
  function isMobile() {
    if (matchMedia("(hover: none) and (pointer: coarse)").matches && innerWidth <= 900) return true;
    return /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function escAttr(s) { return esc(s).replace(/\n/g, " "); }
  function keydownEscape(self) {
    return function (ev) { if (ev.key === "Escape") self.close(); };
  }
  /* 1.6.0: centred and full-screen popups behave as modal dialogs for keyboard
     and screen-reader users. Bars and slide-ins stay non-modal and never move
     focus. Builder previews are left alone. */
  var TABBABLE = "a[href],button,input,select,textarea,iframe,[tabindex]";
  function tabbable(box) {
    return Array.from(box.querySelectorAll(TABBABLE)).filter(function (el) {
      return !el.disabled && el.type !== "hidden" && el.getAttribute("tabindex") !== "-1" &&
        el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    });
  }
  function focusQuietly(el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
  function openDialog(self, holder, title) {
    var card = holder.querySelector(".pf-card");
    if (!card) return;
    holder.setAttribute("data-pf-modal", "");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", String(title || "").replace(/\s+/g, " ").trim() || "Popup");
    card.setAttribute("tabindex", "-1");
    self._dialog = card;
    self._trap = function (ev) {
      if (ev.key !== "Tab") return;
      var open = document.querySelectorAll("[data-pf-modal]");
      if (open[open.length - 1] !== holder) return;
      var active = document.activeElement;
      // Another dialog on the host page (a consent banner, say) keeps its own focus.
      if (!holder.contains(active) && active && active.closest &&
        active.closest('dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"]')) return;
      var items = tabbable(card), at = items.indexOf(active);
      if (at !== -1 && (ev.shiftKey ? at > 0 : at < items.length - 1)) return;
      ev.preventDefault();
      var next = items.length ? items[ev.shiftKey ? items.length - 1 : 0] : card;
      focusQuietly(next);
      if (mustAnswer(self)) next.scrollIntoView({ block: "center" });
    };
    document.addEventListener("keydown", self._trap);
    focusQuietly(card);
  }
  function closeDialog(self, holder) {
    if (!self._trap) return;
    document.removeEventListener("keydown", self._trap);
    holder.removeAttribute("data-pf-modal");
    var back = self._returnFocus, active = document.activeElement;
    self._trap = self._dialog = self._returnFocus = null;
    // Give focus back only if the visitor has not already moved somewhere else.
    if (active && active !== document.body && !holder.contains(active)) return;
    if (back && back !== document.body && back.isConnected && back.focus) focusQuietly(back);
    else if (active && holder.contains(active)) active.blur();
  }
  // A content swap (thank-you, age refusal) or a disabled button drops focus.
  function keepFocus(self) {
    var card = self._dialog, active = document.activeElement;
    if (!card) return;
    if (active && active !== document.body) {
      if (!self.holderEl || !self.holderEl.contains(active)) return;
      if (!active.disabled) return;
    }
    var target = card.querySelector(".pf-thanks") || card;
    target.setAttribute("tabindex", "-1");
    focusQuietly(target);
  }
  function buildStylesOnce() {
    if (!document.getElementById("pf-style")) {
      var st = document.createElement("style");
      st.id = "pf-style"; st.textContent = CSS;
      document.head.appendChild(st);
    }
  }
  /* mount unused arg kept for preview wiring */
  PopupInstance.prototype.mount = function (stage) { this.stage = stage; this.preview = true; };

  window.PopupLoom = Runtime;
  Runtime.version = "1.8.0";
  Runtime.show = function (cfg, options) {
    if (!Runtime.EncodeDemo) Runtime.encodeCfg = encodeCfg;
    var inst = new PopupInstance(cfg, null);
    inst.apiBase = options && options.apiBase;
    inst.test = !!(options && options.test);
    inst.show();
    return inst;
  };
  Runtime.preview = function (stage, cfg) {
    var inst = new PopupInstance(cfg, stage);
    inst.show();
    inst.preview = true;
    return inst;
  };
  // NOTE: preview instances skip storage + events by design.

  // Hosted widgets: the snippet carries only an id ("wan_xxx") and the live
  // config is fetched from the PopupLoom API at page load. Inline base64 configs
  // from older snippets keep working (they always start with "eyJ").
  function apiFor(node) {
    var override = node && node.getAttribute("data-api");
    return override ? String(override).replace(/\/$/, "") : API_BASE;
  }

  var MOUNT_ATTRS = ["data-popuploom"];
  var READY_ATTRS = ["data-popuploom-ready"];

  function refFor(node) {
    for (var i = 0; i < MOUNT_ATTRS.length; i++) {
      if (node.hasAttribute(MOUNT_ATTRS[i])) return node.getAttribute(MOUNT_ATTRS[i]);
    }
    return null;
  }
  function isReady(node) {
    for (var i = 0; i < READY_ATTRS.length; i++) if (node.hasAttribute(READY_ATTRS[i])) return true;
    return false;
  }
  function setReady(node, value) {
    for (var i = 0; i < READY_ATTRS.length; i++) node.setAttribute(READY_ATTRS[i], value);
  }
  function clearReady(node) {
    for (var i = 0; i < READY_ATTRS.length; i++) node.removeAttribute(READY_ATTRS[i]);
  }
  function isTestNode(node) {
    return node.getAttribute("data-popuploom-test") === "1";
  }

  function mountCfg(cfg, node) {
    if (!cfg) return;
    var inst = new PopupInstance(cfg, null);
    inst.apiBase = apiFor(node);
    inst.test = isTestNode(node);
    inst.node = node;
    (Runtime._inst || (Runtime._inst = [])).push(inst);
    inst.arm();
    setReady(node, "1");
  }

  function loadHosted(id, node) {
    var base = apiFor(node);
    if (!base) {
      clearReady(node);
      console.warn("[PopupLoom] no API base found for widget", id);
      return;
    }
    apiFetch("/api/widgets/" + encodeURIComponent(id) + "/config", { headers: { Accept: "application/json" } }, base)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.cfg) {
          clearReady(node);
          console.warn("[PopupLoom] widget " + id + " has no published config");
          return;
        }
        if (node.popuploomRemoved) return;
        var cfg = data.cfg;
        cfg.id = data.id || id;
        if (!cfg.name && data.name) cfg.name = data.name;
        mountCfg(cfg, node);
      })
      .catch(function () {
        clearReady(node);
        console.warn("[PopupLoom] could not load widget " + id);
      });
  }

  function clearLegacyLeadCache() {
    // Older runtime builds cached up to 200 submitted responses under
    // pfsubs.<widget>. Remove them so a visitor's PII does not remain readable
    // by unrelated scripts on the host page after this update.
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var key = localStorage.key(i);
        if (key && key.indexOf("pfsubs.") === 0) localStorage.removeItem(key);
      }
    } catch (e) {}
  }

  function boot() {
    clearLegacyLeadCache();
    mountQueued();
    document.querySelectorAll("[data-popuploom]").forEach(function (node) {
      if (isReady(node)) return;
      setReady(node, "loading");
      var ref = refFor(node);
      if (ref === null) { clearReady(node); return; }
      if (isHostedRef(ref)) {
        loadHosted(String(ref).trim(), node);
        return;
      }
      try {
        var cfg = decodeCfg(ref);
        if (cfg) mountCfg(cfg, node);
        else clearReady(node);
      } catch (e) { clearReady(node); console.warn("[PopupLoom] invalid inline config"); }
    });
  }
  Runtime.scan = boot;
  // 1.5.0: take down the popup that belongs to a mount node, for apps that
  // remove it again (a client-side route change). Covers a popup still waiting
  // for its config or trigger as well as one already on screen.
  Runtime.unmount = function (node) {
    if (!node) return;
    node.popuploomRemoved = true;
    Runtime._inst = (Runtime._inst || []).filter(function (inst) {
      if (inst.node !== node) return true;
      inst.destroy();
      return false;
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
