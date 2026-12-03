/* =====================================================
   ZeroCheking · Lógica del verificador
   Todo se ejecuta en el navegador: no se envía ni guarda nada.
   Índice: 1 Datos · 2 Análisis · 3 Interfaz · 4 Inicio
   ===================================================== */
(() => {
  "use strict";

  /* 1. DATOS Y CONFIGURACIÓN ---------------------------- */

  const EXAMPLES = [
    "BBVA: tu cuenta fue bloqueada por seguridad. Ingresa HOY a http://bbva-seguro-mx.xyz y confirma tu NIP y CVV o se cancelará.",
    "DHL: tu paquete está retenido en aduana. Paga $39 de liberación en https://bit.ly/3xYzPq antes de 24 horas.",
    "¡Felicidades! Te ganaste una beca de $12,000. Responde con tu CURP y el código SMS que te llegará para recibirla: http://becas-bienestar.top/cobrar",
    "Hola, mañana la junta de padres es a las 5 pm en el salón 3. Gracias."
  ];

  /* Niveles de riesgo, de mayor a menor. `min` es el puntaje mínimo. */
  const RISK_LEVELS = [
    { id: "critico", min: 70, label: "Crítico",
      summary: "Casi seguro es una estafa. No abras nada ni respondas.",
      advice: ["Qué hacer:", "no abras el enlace, no respondas y no compartas claves ni códigos. Si dice ser tu banco, llama al número que viene en el reverso de tu tarjeta. Borra el mensaje y repórtalo como spam. Avisa a tu familia, sobre todo a los adultos mayores."] },
    { id: "alto", min: 45, label: "Alto",
      summary: "Tiene varias señales de fraude. No des clic ni compartas datos.",
      advice: ["Qué hacer:", "no abras el enlace, no respondas y no compartas claves ni códigos. Si dice ser tu banco, llama al número que viene en el reverso de tu tarjeta. Borra el mensaje y repórtalo como spam. Avisa a tu familia, sobre todo a los adultos mayores."] },
    { id: "medio", min: 20, label: "Medio",
      summary: "Hay señales que debes revisar antes de confiar.",
      advice: ["Qué hacer:", "no des clic desde el mensaje. Entra por tu cuenta a la app o página oficial y revisa ahí si es cierto."] },
    { id: "bajo", min: 0, label: "Bajo",
      summary: "No encontramos señales claras de fraude, pero mantente alerta.",
      advice: ["Recuerda:", "aunque el riesgo sea bajo, nunca compartas NIP, CVV ni códigos SMS con nadie."] }
  ];

  /* Puntos extra cuando se juntan varias señales (de mayor a menor). */
  const COMBO_BONUS = [{ min: 4, points: 10 }, { min: 3, points: 5 }];
  const MAX_SCORE = 100;
  const MAX_SNIPPET = 80; // largo máximo del fragmento mostrado

  /* Reglas sobre el texto del mensaje. */
  const TEXT_RULES = [
    { points: 20, name: "Urgencia falsa",
      why: "Te presionan para actuar rápido y no pensar. Los fraudes usan prisa; las instituciones reales no.",
      pattern: /urgente|inmediat|hoy mismo|[uú]ltim[oa]s? (hora|aviso|oportunidad)|(en|dentro de) (las pr[oó]ximas )?\d+ ?(horas|hrs|min)|24 ?(horas|hrs)|antes de que|de lo contrario|se (bloquear[aá]|cancelar[aá]|suspender[aá])|ser[aá] (bloquead|cancelad|suspendid)|tu cuenta (fue|ser[aá]|ha sido|est[aá]) (bloquead|suspendid|cancelad|limitad)|bloquead[ao]|acci[oó]n requerida/i },
    { points: 30, name: "Pide datos personales o claves",
      why: "Pide contraseña, NIP, CVV, CURP o código SMS. Ningún banco ni empresa te los pide por mensaje.",
      pattern: /contrase[ñn]a|\bnip\b|\bcvv\b|\bcvc\b|c[oó]digo (sms|de (verificaci[oó]n|seguridad|confirmaci[oó]n))|token|clave (de acceso|din[aá]mica)|n[uú]mero de tarjeta|\bcurp\b|\brfc\b|datos bancarios|confirma tus datos|verifica tu (identidad|cuenta)/i },
    { points: 22, name: "Premio, beca o paquete falso",
      why: "Promete algo que no pediste o dice que tu envío está retenido para que pagues o des datos.",
      pattern: /felicidades|ganaste|has ganado|te ganaste|premio|sorteo|beca|apoyo (econ[oó]mico|del gobierno)|bono|reembolso|paquete|env[ií]o (retenido|detenido|pendiente)|retenido|aduana|entrega (fallida|pendiente)|gratis/i },
    { points: 10, name: "Te pide dar clic o contactar",
      why: "Te empuja a abrir un enlace o escribir a un número desconocido.",
      pattern: /da (un )?clic|haz clic|click|ingresa (a|en)|entra (a|en)|presiona|cont[aá]ctanos|escr[ií]benos por whatsapp|responde (con|este)/i }
  ];

  /* Instituciones y sus dominios oficiales. */
  const OFFICIAL_DOMAINS = {
    bbva: ["bbva.mx", "bbva.com"], banorte: ["banorte.com"], santander: ["santander.com.mx"],
    banamex: ["banamex.com", "citibanamex.com"], citibanamex: ["citibanamex.com"],
    hsbc: ["hsbc.com.mx"], scotiabank: ["scotiabank.com.mx"], inbursa: ["inbursa.com"],
    bancoazteca: ["bancoazteca.com.mx"], mercadopago: ["mercadopago.com.mx"], paypal: ["paypal.com"],
    telcel: ["telcel.com"], sat: ["sat.gob.mx"], imss: ["imss.gob.mx"],
    dhl: ["dhl.com"], fedex: ["fedex.com"], estafeta: ["estafeta.com"], nu: ["nu.com.mx"]
  };
  const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|rb\.gy|goo\.gl|ow\.ly|shorturl\.at|t\.ly|tiny\.cc)$/;
  const RISKY_TLDS = /\.(xyz|top|click|icu|live|online|site|shop|buzz|cyou|info|vip|work|support)$/;
  const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
  const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|net|org|xyz|top|click|icu|live|online|site|shop|info|vip|gob\.mx|com\.mx|ly|gl|cc|gd|link)(?:\/[^\s]*)?/gi;

  /* 2. ANÁLISIS (funciones puras, sin tocar la página) -- */

  /** Devuelve las URLs únicas del texto, sin signos de puntuación al final. */
  function extractUrls(text) {
    const found = (text.match(URL_PATTERN) || []).map(u => u.replace(/[.,;:!?)]+$/, ""));
    return [...new Set(found)];
  }

  /** Devuelve el dominio en minúsculas y sin "www.", o "" si no es válido. */
  function getHost(url) {
    try {
      const withScheme = /^https?:/i.test(url) ? url : "http://" + url;
      return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  /** ¿El dominio imita a la marca? Las marcas cortas (sat, nu) deben ser una palabra completa. */
  function mimicsBrand(host, brand) {
    if (brand.length <= 3) return host.split(/[^a-z0-9]+/).includes(brand);
    const swap = digitToLetter => host.replace(/[-.]/g, "")
      .replace(/0/g, "o").replace(/3/g, "e").replace(/4/g, "a").replace(/1/g, digitToLetter);
    return swap("l").includes(brand) || swap("i").includes(brand); // "paypa1" → paypal
  }

  function isOfficial(host, brand) {
    return OFFICIAL_DOMAINS[brand].some(d => host === d || host.endsWith("." + d));
  }

  /** Revisa un enlace y devuelve sus señales. */
  function analyzeUrl(url) {
    const host = getHost(url);
    if (!host) return [];
    const signals = [];
    const add = (points, name, why) => signals.push({ points, name, why, found: url });

    if (SHORTENERS.test(host)) add(18, "Enlace acortado", `El enlace ${host} oculta a dónde te lleva realmente. Evita abrirlo.`);

    const brand = Object.keys(OFFICIAL_DOMAINS).find(b => mimicsBrand(host, b) && !isOfficial(host, b));
    if (brand) add(35, "Dominio que imita a una institución", `“${host}” parece de ${brand.toUpperCase()} pero no es su dirección oficial (${OFFICIAL_DOMAINS[brand][0]}).`);
    else if (RISKY_TLDS.test(host)) add(14, "Terminación de dominio sospechosa", `“${host}” usa una terminación muy usada en sitios de fraude.`);

    if (IPV4.test(host)) add(25, "Enlace con dirección IP", "Los sitios reales usan nombres, no números.");
    if (/^http:\/\//i.test(url)) add(8, "Enlace sin cifrado (http)", "No usa https, así que tus datos viajarían sin protección.");
    if ((host.match(/-/g) || []).length >= 2) add(6, "Dominio con muchos guiones", "Los dominios falsos suelen combinar palabras con guiones.");
    return signals;
  }

  /** Analiza el mensaje completo: { score, signals }. */
  function analyze(text) {
    const signals = [];
    for (const rule of TEXT_RULES) {
      const match = text.match(rule.pattern);
      if (match) signals.push({ points: rule.points, name: rule.name, why: rule.why, found: match[0] });
    }
    extractUrls(text).forEach(url => signals.push(...analyzeUrl(url)));

    let score = signals.reduce((sum, s) => sum + s.points, 0);
    score += (COMBO_BONUS.find(b => signals.length >= b.min) || { points: 0 }).points;
    signals.sort((a, b) => b.points - a.points);
    return { score: Math.min(MAX_SCORE, score), signals };
  }

  const getRiskLevel = score => RISK_LEVELS.find(l => score >= l.min);

  /* 3. INTERFAZ ----------------------------------------- */

  const $ = id => document.getElementById(id);
  const input = $("msg"), result = $("result");

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function truncate(text) {
    return text.length > MAX_SNIPPET ? text.slice(0, MAX_SNIPPET) + "…" : text;
  }

  function renderSignal({ name, why, found }) {
    const item = createEl("li");
    item.append(
      createEl("span", "signal__name", name),
      createEl("span", "signal__why", why),
      createEl("span", "signal__found", `Detectado: “${truncate(found)}”`)
    );
    return item;
  }

  function render({ score, signals }) {
    const level = getRiskLevel(score);
    result.dataset.level = level.id;
    result.style.setProperty("--score", score);
    $("score").textContent = score;
    $("level").textContent = `Riesgo ${level.label.toLowerCase()}`;
    $("summary").textContent = level.summary;

    const list = $("signals");
    list.replaceChildren(...(signals.length
      ? signals.map(renderSignal)
      : [Object.assign(createEl("li"), { innerHTML: "<b>Sin señales sospechosas</b>" })]));

    const [label, text] = level.advice;
    $("advice").replaceChildren(createEl("b", "", label), ` ${text}`);

    result.hidden = false;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    result.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    result.focus({ preventScroll: true });
  }

  function runAnalysis() {
    const text = input.value.trim();
    if (!text) return input.focus();
    render(analyze(text));
  }

  function clearAll() {
    input.value = "";
    result.hidden = true;
    input.focus();
  }

  /* 4. INICIO ------------------------------------------- */

  $("analyze").addEventListener("click", runAnalysis);
  $("clear").addEventListener("click", clearAll);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runAnalysis(); // Ctrl + Enter
  });
  document.querySelectorAll("[data-example]").forEach(btn =>
    btn.addEventListener("click", () => {
      input.value = EXAMPLES[btn.dataset.example];
      runAnalysis();
    }));
})();
