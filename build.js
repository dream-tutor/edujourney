// ============================================================
// 러닝트래블 해외캠프 사이트 생성기 — 실행: node build.js → docs/
// ============================================================
const fs = require("fs");
const path = require("path");
const { BASE_URL, SEASON_LABEL, FORM_ENDPOINT, PHONE, CAMPS, COMMON, GRADES, AGE_GROUPS, COUNTRIES, STUDY, STPAUL, ELC, ELC_AUDIENCES, SCHEDULES, CAMP_FAQ, CAMP_FAQ_SWAP } = require("./data.js");
const { STPAUL_DETAIL, STUDY_INFO, STUDY_GRADES } = require("./study-data.js");
const { SITE_PHOTOS } = require("./photos.js");
const { PROGRAM_TAGS, REVIEWS, PROGRAMS, STRENGTHS } = require("./extra-data.js"); // 2026-09-05 후기·추천 프로그램·태그
const { ELC_UNIV_DETAIL, ELC_SUNY, ELC_SETTLEMENT, ELC_SCHOLARSHIP, ELC_GLOSSARY, ELC_PARTNERS, ELC_REASONS, ELC_FLOW, ELC_PHOTOS } = require("./elc-data.js");
const CAMP_COUNT = Object.keys(CAMPS).length;
// 이번 시즌 캠프가 모두 모집 마감(closed)일 때 — 2026-12-11 뉴질랜드까지 마감(사장님 "겨울캠프 마쳤으니 반영").
//   빈 목록('모집 중인 캠프는 입니다')·빈 선택지 묶음·'모집' 꼬리표 대신 마감 안내를 쓴다. 다음 시즌 CAMPS 를 넣으면 저절로 원래대로.
const ALL_CLOSED = Object.values(CAMPS).every((c) => c.closed);
// 정규 모집은 끝나고 남은 자리(seats)만 받는 과정만 열려 있을 때 — 2026-12-11 캐나다 3주 초6·중1 한 자리(쏠루트 '최종 마감' 안내).
//   첫 화면 꼬리표는 '추가 모집', 캠프 칸·국가 가이드·RSS 는 EXTRA_LINES 로 남은 자리와 마감 뒤 추가 신청(lateAsk)을 적는다. 자리가 차서 closed 가 되면 ALL_CLOSED 로 넘어간다.
const SEATS_ONLY = !ALL_CLOSED && Object.values(CAMPS).every((c) => c.closed || c.seats);
const eunNeun = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "은" : "는");
const eulReul = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를");
const EXTRA_LINES = [
  ...Object.values(CAMPS).filter((c) => !c.closed && c.seats).map((c) => `${eunNeun(c.name)} 남은 자리(${c.seats.short})를 추가로 받습니다.`),
  ...Object.values(CAMPS).filter((c) => c.closed && c.lateAsk).map((c) => `${eunNeun(c.name)} 현지 학교에 자리가 있는지 확인한 뒤 상담으로 진행 여부를 정합니다.`),
].join(" ");
const GUIDES = [...require("./guides.js"), ...require("./guides2.js"), ...require("./guides3.js")];
const STUDY_GUIDES = require("./guides-study.js");
const ALL_GUIDES = [...GUIDES, ...STUDY_GUIDES];

const OUT = path.join(__dirname, "docs");
fs.mkdirSync(OUT, { recursive: true });
const CSS_VER = Date.now().toString(36);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => esc(s).replace(/"/g, "&quot;");

// 한시 할인 — data.js promo.ends(YYYY-MM-DD, 한국 시각)가 지나면 빌드가 할인 문구를 아예 내보내지 않는다.
// 이미 올라간 페이지는 공용 스크립트(page() 하단)가 data-promo-until 을 보고 지운다.
// data-plain 이 있으면 그 내용(원래 금액)으로 갈아끼우고, 없으면(배지·안내 띠) 요소째 지운다.
const todayKst = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const promoOf = (c) => (c.promo && (!c.promo.ends || c.promo.ends >= todayKst()) ? c.promo : null);
// 유학·세인트폴·기숙학교의 한시 안내(등록 할인·장학금) — **그 과정의 페이지에서만** 강조한다 (2026-10-01 사장님 지시).
//   promoHero: 히어로 안 알약(promo.badge) 1개 / promoBox: 비용·모집 안내 위의 안내 상자 1개. 한 페이지에 이 둘까지만.
//   홈·허브·다른 과정 페이지·푸터에는 넣지 않는다. 금액 숫자는 그대로 두고(취소선·data-plain 안 씀) 위에 안내만 얹는다.
// ends 가 지나면 빌드가 내보내지 않고(livePromo), 이미 올라간 페이지는 공용 스크립트가 data-promo-until 요소를 통째로 지운다.
const livePromo = (p) => (p && (!p.ends || p.ends >= todayKst()) ? p : null);
// 본문에 이미 같은 해가 적혀 있으면 마감일의 연도는 뺀다("2026년 10월에 등록하면 … (10월 31일까지)")
const promoUntil = (p) => (p.text.includes(p.until.slice(0, 5)) ? p.until.replace(/^\d{4}년\s*/, "") : p.until);
const promoHero = (p) => { p = livePromo(p); return p && p.badge ? `<p class="hero-promo" data-promo-until="${p.ends}">${p.badge}</p>` : ""; };
const promoBox = (p) => {
  p = livePromo(p);
  if (!p) return "";
  const cut = p.text.indexOf(". ");
  const head = cut < 0 ? p.text : p.text.slice(0, cut + 1);
  const rest = cut < 0 ? "" : p.text.slice(cut + 1);
  return `<div class="promo-box" data-promo-until="${p.ends}">
    <span class="promo-box-tag">${p.label}</span>
    <p><strong>${head}</strong>${rest} <span class="dim">(${promoUntil(p)}까지)</span></p>
  </div>`;
};
// 모집 마감한 과정(data closed)은 날짜 대신 '모집 마감'
// untilFull: 날짜 대신 "남은 자리가 차면 마감"처럼 적을 때(2026-11-16 캐나다 7주). deadline 은 대조용으로 남겨 둔다.
const deadlineLine = (c) => (c.closed ? (c.lateAsk ? "모집 마감, 추가 신청은 상담" : "모집 마감") : c.seats && c.untilFull ? `남은 자리 ${c.seats.short}, 차면 마감` : c.untilFull || `모집 마감 ${c.deadline}`);
// 학년별 설명문: 모집 중인 과정은 "참가 가능", 마감한 과정은 "모집 마감"으로 나눠 적는다
const campsDesc = (cs) => [cs.filter((c) => !c.closed), cs.filter((c) => c.closed)].map((g, i) => (g.length ? g.map((c) => (i ? c.name : `${c.name}(${c.price}${c.seats ? `, 남은 자리 ${c.seats.short}` : ""})`)).join(", ") + (i ? " 모집 마감." : " 참가 가능.") : "")).filter(Boolean).join(" ");
// 남은 자리가 정해진 학년뿐이면(seats.grades) 그 학년이 아닌 학년·나이 페이지에서는 마감으로 보인다 — 2026-12-11 캐나다 3주(초6·중1 한 자리)
const forGrades = (c, keys) => (!c.closed && c.seats && c.seats.grades && !keys.some((k) => c.seats.grades.includes(k))
  ? { ...c, closed: `${c.name}의 남은 자리는 ${c.seats.short}뿐이라 이 학년은 모집이 마감되었습니다.`, seats: null, untilFull: null }
  : c);
const promoAttr = (p, plain) => (p && p.ends ? ` data-promo-until="${p.ends}"${plain != null ? ` data-plain="${escAttr(plain)}"` : ""}` : "");

// 뉴질랜드·캐나다 유학 연간 참가비(만원)와 그 차이 — STUDY 의 price·priceNote 에서 읽는다.
//   홈 비교 카드·study-compare 의 차액이 손으로 적은 옛 값(캐나다 4,250만원 시절 1,050만원)으로 남았던 문제(2026-11-10).
//   STUDY_FEE.caLow: 캐나다 중3 미만 금액이 priceNote 에 있으면 그 값, 없으면 null. 금액 꼴이 바뀌어 못 읽으면 빌드를 멈춘다.
//   STUDY_GAP.low: 그 기준 차이(없으면 null). study-cost 의 캐나다 문장도 STUDY_FEE 를 쓴다 — 자료에 없는 1년 총액은 적지 않는다.
const manwonOf = (s, re) => {
  const m = String(s || "").match(re);
  return m ? Number(m[1].replace(/,/g, "")) : null;
};
const STUDY_FEE = (() => {
  const nz = manwonOf(STUDY["study-newzealand"].price, /연\s*([\d,]+)만원/);
  const ca = manwonOf(STUDY["study-canada"].price, /연\s*([\d,]+)만원/);
  if (nz == null || ca == null) throw new Error(`유학 연간 비용을 읽지 못했습니다: ${STUDY["study-newzealand"].price} / ${STUDY["study-canada"].price}`);
  const caLow = manwonOf(STUDY["study-canada"].priceNote, /중3 미만은 연\s*([\d,]+)만원/);
  return { nz, ca, caLow };
})();
const STUDY_GAP = { main: Math.abs(STUDY_FEE.ca - STUDY_FEE.nz), low: STUDY_FEE.caLow == null ? null : Math.abs(STUDY_FEE.caLow - STUDY_FEE.nz) };

// ------------------------------------------------------------
// 페이지 날짜 — 파일명 시드 기반, 월 단위로만 변동 (주간 랜덤 회전 없음)
//   dateModified: 이번 달 안의 시드 고정 날짜(1~28일). 아직 오지 않은 날이면 지난달 같은 날.
//   datePublished: 시드로 2026-07-01 ~ 2026-08-21 사이에 분산 고정.
// ------------------------------------------------------------
const SITE_LAUNCH_EPOCH = Date.UTC(2026, 6, 1); // 2026-07-01
const LAUNCH_SPAN_DAYS = 52;                    // ~ 2026-08-21
function seedHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
// 고친 날 적는 칸 — 글의 뜻이 달라진 장만 고친 날(한국 시각)을 적는다(2026-12-22). 낱말 하나만 바뀐 장·숨은 표시만 바뀐 장은 적지 않는다.
//   시드 날짜보다 늦을 때만 쓰인다(빌드는 지난 빌드 시각 FAKE_NOW 로 하므로 여기 적은 장만 날짜가 오른다). 같은 장이 두 번 나오면 늦은 날.
//   ⚠ 배포가 다른 날이 되면 그날 묶음의 날짜(아래 EDIT_TODAY)만 고쳐 다시 빌드한다.
const EDIT_TODAY = "2026-12-22";
const EDITED = [
  // 12-11 겨울캠프 마감·추가 모집 반영으로 글이 100자 넘게 바뀐 장
  ["2026-12-11", ["index", "canada-3week", "newzealand", "calendar", "depart-jan-mid", "info-australia", "info-singapore", "info-uk", "info-usa", "info-philippines"]],
  // 12-22 점검 수정 — 숙소 답(32)·정시 때(34)·갈 수 없는 학년(84)·캠프 먼저 문장(89)·비교표 제목(164)
  [EDIT_TODAY, ["malaysia", "philippines", "elc-go3", "exchange-usa", "guide-study-when", "study-compare",
    "grade-e4-japan", "grade-e5-japan", "grade-e6-japan", "grade-m1-japan",
    "grade-m3-malaysia", "grade-h1-malaysia", "grade-h2-malaysia", "grade-m3-philippines", "grade-h1-philippines", "grade-h2-philippines",
    "grade-e4-2week", "grade-e5-2week", "grade-e6-2week", "grade-m1-2week"]],
];
const editedOf = (file) => EDITED.filter(([, list]) => list.includes(String(file).replace(/\.html$/, ""))).map(([d]) => d).sort().pop() || "";
function pageDates(seed) {
  const h = seedHash(String(seed));
  const h2 = seedHash("m:" + String(seed));
  const published = new Date(SITE_LAUNCH_EPOCH + (h % LAUNCH_SPAN_DAYS) * 86400000);
  const nowKst = new Date(Date.now() + 9 * 3600 * 1000);
  const y = nowKst.getUTCFullYear();
  const m = nowKst.getUTCMonth();
  const dayOff = h2 % 28;
  let modified = new Date(Date.UTC(y, m, 1 + dayOff));
  if (modified.getTime() > nowKst.getTime()) modified = new Date(Date.UTC(y, m - 1, 1 + dayOff));
  if (modified.getTime() < published.getTime()) modified = published;
  return {
    dateModified: [modified.toISOString().split("T")[0], editedOf(seed)].sort().pop(),
    datePublished: published.toISOString().split("T")[0],
  };
}

// ------------------------------------------------------------
// 브레드크럼 — 파일명으로 상위 경로 유도 (호출부에서 crumbs로 직접 넘겨도 됨)
//   캠프·country-·duration-·budget-·depart-·info-·calendar·compare → 홈 › 캠프 안내 › 페이지
//   schedule-{camp}   → 홈 › 캠프 안내 › 캠프 › 일정표
//   grade-XX          → 홈 › (초등/중/고등학생 캠프) › 학년 캠프
//   grade-XX-{국가|기간} → 홈 › 연령대 캠프 › 학년 캠프 › 페이지
//   summer-* / stpaul-* / elc-* / study-* → 각 허브(summer/stpaul/elc/study.html) › 페이지
//   guide-*           → 캠프 가이드(guide.html) 또는 유학 안내 › 유학 가이드(study-guide.html) › 글
// ------------------------------------------------------------
const CRUMB_CAMPS = { label: "캠프 안내", href: "index.html#camps" };
const CRUMB_STUDY = { label: "유학 안내", href: "study.html" };
function crumbsFor(file, title) {
  const cur = String(title).split(" | ")[0].trim();
  const base = file.replace(/\.html$/, "");
  const t = [{ label: "홈", href: "index.html" }];
  const ageOf = (g) => AGE_GROUPS.find((a) => a.keys.includes(g.key));
  const grade = GRADES.find((g) => g.slug === base);
  const gradeParent = GRADES.find((g) => base.startsWith(g.slug + "-"));
  const isCampish = CAMPS[base] || AGE_GROUPS.some((a) => a.slug === base) || /^(country|duration|budget|depart|info)-/.test(base) || base === "calendar" || base === "compare";
  if (isCampish) {
    t.push(CRUMB_CAMPS);
  } else if (base.startsWith("schedule-")) {
    const c = CAMPS[base.slice("schedule-".length)];
    t.push(CRUMB_CAMPS);
    if (c) t.push({ label: c.name, href: `${c.slug}.html` });
  } else if (grade) {
    const a = ageOf(grade);
    t.push(a ? { label: `${a.label} 캠프`, href: `${a.slug}.html` } : CRUMB_CAMPS);
  } else if (gradeParent) {
    const a = ageOf(gradeParent);
    if (a) t.push({ label: `${a.label} 캠프`, href: `${a.slug}.html` });
    t.push({ label: `${gradeParent.label} 캠프`, href: `${gradeParent.slug}.html` });
  } else if (base.startsWith("summer-")) {
    t.push({ label: "여름캠프 사전상담", href: "summer.html" });
  } else if (base.startsWith("stpaul-")) {
    t.push({ label: "세인트폴 대치 아카데미", href: "stpaul.html" });
  } else if (base.startsWith("elc-")) {
    t.push({ label: "토플면제교육원", href: "elc.html" });
  } else if (base.startsWith("study-")) {
    t.push(CRUMB_STUDY);
  } else if (base.startsWith("guide-")) {
    const g = ALL_GUIDES.find((x) => x.slug === base);
    if (g && g.cat === "study") {
      t.push(CRUMB_STUDY);
      t.push({ label: "유학 가이드", href: "study-guide.html" });
    } else {
      t.push({ label: "캠프 가이드", href: "guide.html" });
    }
  }
  t.push({ label: cur });
  return t;
}
const absUrl = (href) => `${BASE_URL}/${href === "index.html" ? "" : href.replace(/^index\.html/, "")}`;
function crumbsHtml(trail) {
  const items = trail
    .map((c, i) => (i === trail.length - 1 ? `<li aria-current="page">${esc(c.label)}</li>` : `<li><a href="${c.href}">${esc(c.label)}</a></li>`))
    .join("");
  return `<nav class="crumbs" aria-label="현재 위치"><div class="wrap"><ol>${items}</ol></div></nav>`;
}
function crumbsJsonld(trail, pageUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: c.href ? absUrl(c.href) : pageUrl,
    })),
  };
}

// ------------------------------------------------------------
// 레이아웃
// ------------------------------------------------------------
function page({ file, title, desc, body, hero = "", jsonld = null, crumbs = null, og = null, noindex = false, baseHref = false }) {
  desc = fitDesc(desc);
  title = fitTitle(title);
  const url = `${BASE_URL}/${file === "index.html" ? "" : file}`;
  const isHome = file === "index.html";

  // 날짜: 기존 JSON-LD에 실제 발행일(가이드 Article 등)이 있으면 그 값을 우선
  const dates = pageDates(file);
  const primaryLd = Array.isArray(jsonld) ? jsonld[0] : jsonld; // 배열이면 첫 항목(Article 등)을 날짜 기준으로
  const published = primaryLd && typeof primaryLd.datePublished === "string" ? primaryLd.datePublished : dates.datePublished;
  const modified = dates.dateModified < published ? published : dates.dateModified;
  const dateLabel = modified.replace(/-/g, ".");

  // JSON-LD: 기존 객체에 날짜 추가(Organization 제외) → 없으면 WebPage 추가, 브레드크럼은 별도 블록
  const datable = !!primaryLd && primaryLd["@type"] !== "Organization";
  const ld = [];
  if (Array.isArray(jsonld)) ld.push({ ...jsonld[0], datePublished: published, dateModified: modified }, ...jsonld.slice(1));
  else if (jsonld) ld.push(datable ? { ...jsonld, datePublished: published, dateModified: modified } : jsonld);
  if (!datable && !noindex) ld.push({ "@context": "https://schema.org", "@type": "WebPage", name: title, description: desc, url, datePublished: published, dateModified: modified, inLanguage: "ko-KR" });
  const trail = isHome ? null : crumbs || crumbsFor(file, title);
  if (trail && trail.length > 1) ld.push(crumbsJsonld(trail, url));
  const ldScripts = ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n");

  const crumbsBlock = trail && trail.length > 1 ? crumbsHtml(trail) : "";

  // 접이식 섹션(.sec-fold)이 든 섹션은 빌드 때부터 .sec-folded — 스크립트가 돌기 전에도 여백이 접힌 크기다. 펼치면 하단 스크립트가 뗀다(2026-09-30, :has() 대체).
  const bodyHtml = body.replace(/<section class="section([^"]*)"([^>]*)>(?=\s*<div class="wrap[^"]*">\s*<details class="sec-fold">)/g, (m, cls, attrs) => `<section class="section${cls} sec-folded"${attrs}>`);

  return {
    file,
    lastmod: modified,
    html: `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${baseHref ? `
<base href="${BASE_URL}/">` : ""}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? `<meta name="robots" content="noindex,follow">` : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og ? absUrl(og) : `${BASE_URL}/og-image.png?v=3`}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta property="article:published_time" content="${published}T00:00:00+09:00">
<meta property="article:modified_time" content="${modified}T00:00:00+09:00">
<meta name="google-site-verification" content="Og-iGasiwVbAcetzn0H82vPY5damjOoCzdJTnbObbFE">
<meta name="naver-site-verification" content="38c50e5aa8a59faf08ed852ccf456adc9a5f00e8">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="style.css?v=${CSS_VER}">
${ldScripts}
</head>
<body>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="index.html"><span class="brand-word">러닝<em>트래블</em></span></a>
    <nav class="nav">
      <a href="index.html#camps">캠프 안내</a>
      <a href="compare.html">캠프 비교</a>
      <a href="study.html">유학</a>
      <a href="stpaul.html">세인트폴 대치</a>
      <a href="elc.html">대학 토플면제</a>
      <a href="about.html">운영·안전</a>
      <a href="guide.html">가이드</a>
      <a href="faq.html">자주 묻는 질문</a>
      <a class="nav-cta" href="#consult">상담 신청</a>
      <details class="mnav">
        <summary aria-label="메뉴 열기">☰</summary>
        <div class="mnav-list">
          <a href="index.html#camps">캠프 안내</a>
          <a href="compare.html">캠프 비교</a>
          <a href="study.html">유학 안내</a>
          <a href="stpaul.html">세인트폴 대치 아카데미</a>
          <a href="elc.html">미국·캐나다 대학 토플면제교육원</a>
          <a href="about.html">운영·안전</a>
          <a href="guide.html">캠프 가이드</a>
          <a href="study-guide.html">유학 가이드</a>
          <a href="faq.html">자주 묻는 질문</a>
          <a href="#consult">상담 신청</a>
        </div>
      </details>
    </nav>
  </div>
</header>
${hero}
<main>
${crumbsBlock}
${bodyHtml}
</main>
${footer(dateLabel)}
<div class="float-bar">
  <a class="float-tel" href="tel:${PHONE.tel}" aria-label="전화 상담 ${PHONE.display}">전화 상담</a>
  <a class="float-cta" href="#consult">상담 신청</a>
</div>
<script defer src="https://xn--vb0by3y5wigqb.com/t.js" data-site="edujourney"></script>
<script>
(function(){
  var fc = document.querySelector('.float-cta');
  var consult = document.getElementById('consult');
  if(!fc || !consult || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function(en){ fc.classList.toggle('hide', en[0].isIntersecting); }).observe(consult);
})();
(function(){
  // 접이식 섹션(홈 .sec-fold): 접혀 있으면 섹션에 .sec-folded 를 붙여 여백을 줄인다.
  // 예전엔 CSS :has() 한 줄이었는데 지원 안 되는 브라우저에선 여백이 안 줄어서 toggle 이벤트로 바꿨다(2026-09-30).
  var folds = document.querySelectorAll('.sec-fold');
  for(var i = 0; i < folds.length; i++){
    (function(d){
      var sec = d.parentNode;
      while(sec && !(sec.classList && sec.classList.contains('section'))) sec = sec.parentNode;
      if(!sec) return;
      function sync(){ sec.classList.toggle('sec-folded', !d.open); }
      sync();
      d.addEventListener('toggle', sync);
    })(folds[i]);
  }
})();
(function(){
  // 한시 할인 — 마감일(data-promo-until, 한국 시각)이 지났는데 아직 다시 빌드하지 않은 페이지면
  // data-plain(원래 금액)으로 갈아끼우고, 없으면(배지·안내 띠) 요소째 지운다.
  var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  var els = document.querySelectorAll('[data-promo-until]');
  for(var i = 0; i < els.length; i++){
    var el = els[i];
    if(el.getAttribute('data-promo-until') >= today) continue;
    var plain = el.getAttribute('data-plain');
    if(plain !== null){ el.innerHTML = plain; el.removeAttribute('data-plain'); el.removeAttribute('data-promo-until'); }
    else if(el.parentNode){ el.parentNode.removeChild(el); }
  }
})();
</script>
</body>
</html>`,
  };
}

// 정보 업데이트 표기는 푸터 맨 아래 줄 (2026-09-17 사용자 지시 — 과외 사이트와 같이 브레드크럼·홈 본문 끝에서 내림)
function footer(dateLabel = "") {
  const campLinks = Object.values(CAMPS).map((c) => `<a href="${c.slug}.html">${c.name}</a>`).join("\n");
  const ageLinks = AGE_GROUPS.map((a) => `<a href="${a.slug}.html">${a.label} 캠프</a>`).join("\n");
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <div class="footer-word">러닝<em>트래블</em></div>
        <p>캐나다·뉴질랜드·일본·말레이시아·필리핀 해외캠프와<br>중·고등 유학을 안내합니다. 지금까지 16,000명 넘는<br>학생들과 다녀온 경험이 저희의 전부이자 자랑입니다.</p>
        <a class="btn btn-coral footer-cta" href="#consult">상담 신청하기</a>
      </div>
      <div class="footer-links">
        <h3>캠프 안내</h3>
        <div class="footer-linkset">${campLinks}\n${ageLinks}\n<a href="summer.html">여름캠프 사전상담</a>\n<a href="compare.html">캠프 비교</a>\n<a href="guide.html">캠프 가이드</a>\n<a href="faq.html">자주 묻는 질문</a>\n<a href="info-usa.html">미국</a>\n<a href="info-uk.html">영국</a>\n<a href="info-australia.html">호주</a>\n<a href="info-philippines.html">필리핀</a>\n<a href="info-singapore.html">싱가포르</a></div>
        <h3 style="margin-top:26px">유학 · 세인트폴 대치 아카데미</h3>
        <div class="footer-linkset"><a href="study.html">유학 전체 안내</a>\n<a href="study-newzealand.html">뉴질랜드 중·고등 유학</a>\n<a href="study-canada.html">캐나다 관리형 유학</a>\n<a href="study-compare.html">유학 비교</a>\n<a href="study-cost.html">유학 비용</a>\n<a href="study-process.html">준비 절차</a>\n<a href="study-visa.html">비자·서류</a>\n<a href="study-guardian.html">현지 관리</a>\n<a href="study-after.html">졸업 후 진로</a>\n<a href="study-faq.html">유학 FAQ</a>\n<a href="study-guide.html">유학 가이드</a>\n${STUDY_GRADES.map((g) => `<a href="${g.slug}.html">${g.label} 유학</a>`).join("\n")}\n<a href="stpaul.html">세인트폴 대치 아카데미</a>\n<a href="stpaul-admission.html">입학 안내</a>\n<a href="stpaul-curriculum.html">수업·커리큘럼</a>\n<a href="stpaul-tuition.html">학비</a>\n<a href="stpaul-college.html">진학 실적</a>\n<a href="stpaul-life.html">학교생활</a>\n<a href="stpaul-vs-abroad.html">유학과 비교</a>\n<a href="stpaul-faq.html">세인트폴 FAQ</a></div>
        <h3 style="margin-top:26px">프로그램 안내</h3>
        <div class="footer-linkset">${PROGRAMS.filter((p) => p.detail).map((p) => `<a href="${p.href}">${p.name}</a>`).join("\n")}\n<a href="index.html#reviews">다녀온 학생들의 이야기</a></div>
        <h3 style="margin-top:26px">미국·캐나다 대학 토플면제</h3>
        <div class="footer-linkset"><a href="elc.html">토플면제교육원 안내</a>\n<a href="elc-partners.html">파트너 대학 9곳</a>\n<a href="elc-suny.html">SUNY 진학 가이드</a>\n<a href="elc-uc-transfer.html">UC 편입 경로</a>\n<a href="elc-texas.html">텍사스 주립대 5곳</a>\n<a href="elc-settlement.html">현지 정착 서비스</a>\n<a href="elc-scholarship.html">장학금·비용 절감</a>\n<a href="elc-glossary.html">용어 풀이</a>\n${ELC_AUDIENCES.map((a) => `<a href="${a.slug}.html">${a.label} 안내</a>`).join("\n")}\n${ELC.universities.map((u) => `<a href="${u.slug}.html">${u.name.split(" (")[0]}</a>`).join("\n")}</div>
      </div>
    </div>
    <p class="footer-fine">러닝트래블 해외캠프 안내 페이지 · 일정과 비용은 항공·현지 사정에 따라 변경될 수 있습니다. 문의는 상담 신청 양식을 이용해 주세요.<br>본 페이지의 캠프·유학 자료와 사진 출처: 쏠루트 유학<br>광고전화는 정중히 사절합니다.${dateLabel ? `<span class="footer-date">정보 업데이트 ${dateLabel}</span>` : ""}</p>
  </div>
</footer>`;
}

// ------------------------------------------------------------
// 공용 조각
// ------------------------------------------------------------
function campCard(c) {
  const p = promoOf(c);
  return `<a class="camp-card" href="${c.slug}.html">
    <span class="camp-flag">${c.flag} ${c.countryName}</span>
    ${p ? `<span class="promo-badge"${promoAttr(p)}>${p.badge}</span>` : ""}${c.closed ? `<span class="promo-badge closed">모집 마감</span>` : ""}
    <h3>${c.name}</h3>
    <p class="camp-tag">${c.tag}</p>
    <dl class="camp-meta">
      <div><dt>기간</dt><dd>${c.periodShort}</dd></div>
      <div><dt>대상</dt><dd>${c.target}${c.seats ? `<br><span class="promo-mini">남은 자리 ${c.seats.short} (${c.seats.asOf} 기준)</span>` : ""}${c.closed && c.lateAsk ? `<br><span class="promo-mini">${c.lateAsk.mini}</span>` : ""}</dd></div>
      <div><dt>참가비</dt>${p ? `<dd${promoAttr(p, c.price)}><s class="was">${c.price}</s> <strong class="now">${p.priceAfter}</strong><br><span class="promo-mini">${p.cond}</span></dd>` : `<dd>${c.price}</dd>`}</div>
    </dl>
    <span class="camp-more">자세히 보기 →</span>
  </a>`;
}

function compareTable() {
  const cs = Object.values(CAMPS);
  const row = (label, fn) => `<tr><th>${label}</th>${cs.map((c) => `<td>${fn(c)}</td>`).join("")}</tr>`;
  // 뉴질랜드처럼 " · "로 이어진 값(3주·4주·7주)은 표에서 줄바꿈으로 표시 (2026-08-26 사용자 요청)
  const br = (s) => String(s).replace(/ · /g, "<br>");
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="${CAMP_COUNT}개 캠프 비교표"><table class="cmp">
    <thead><tr><th></th>${cs.map((c) => `<th><a href="${c.slug}.html">${c.flag}<br>${c.name}</a></th>`).join("")}</tr></thead>
    <tbody>
      ${row("형태", (c) => c.type)}
      ${row("기간", (c) => c.periodShort)}
      ${row("대상", (c) => br(c.target))}
      ${row("정원", (c) => c.capacity + (c.seats ? `<br><span class="promo-mini">남은 자리 ${c.seats.short} (${c.seats.asOf} 기준)</span>` : ""))}
      ${row("참가비", (c) => { const p = promoOf(c); return `<strong>${br(c.price)}</strong>${p ? `<span${promoAttr(p)}><br><span class="promo-mini">${p.cond} ${p.badge} → ${br(p.priceAfter)}</span></span>` : ""}`; })}
      ${row("숙소", (c) => c.stay)}
      ${row("모집 마감", (c) => (c.closed ? `<strong>마감</strong>${c.lateAsk ? `<br><span class="promo-mini">${c.lateAsk.mini}</span>` : ""}` : c.untilFull || c.deadline))}
    </tbody>
  </table></div>`;
}

function safetySection(list = null) {
  return `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">안전 관리는 이렇게 하고 있습니다</h2>
    <p class="sec-sub">16,000명 넘는 학생들과 캠프를 다니며 하나씩 자리잡은 규칙들입니다.</p>
    <ul class="safe-list">
      ${(list || COMMON.safety).map((s) => `<li>${s}</li>`).join("\n")}
    </ul>
  </div>
</section>`;
}

function applySection(steps = null) {
  return `<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title">참가 신청 절차</h2>
    <ol class="step-list">${(steps || COMMON.applySteps).map((s) => `<li>${s}</li>`).join("")}</ol>
    <p class="sec-sub" style="margin-top:14px">환불 규정은 <a href="faq.html#refund">여기</a>에서 확인하세요.</p>
  </div>
</section>`;
}

// 홈 전용: 섹션을 제목 바만 남기고 접는다 (모바일 페이지 길이 줄이기).
// 기본은 접힌 상태 — 홈 하단 스크립트가 데스크톱(≥821px)에서 전부 펼치고, #study 같은 앵커 진입 시 해당 섹션을 펼친다.
function foldSection(html) {
  return html.replace(
    /(<div class="wrap[^"]*">\s*)<h2 class="sec-title">([\s\S]*?)<\/h2>([\s\S]*?)(<\/div>\s*<\/section>)$/,
    (m, pre, t, rest, post) => `${pre}<details class="sec-fold"><summary><h2 class="sec-title">${t}</h2></summary>${rest}</details>${post}`
  );
}

// 브랜드 404 — GitHub Pages 는 공개 폴더 루트의 404.html 을 없는 주소마다 404 상태로 내준다.
// 사이트맵·RSS 에는 넣지 않으므로 pages 배열에 push 하지 말고 따로 쓴다. <base> 를 둬서 /guide/없는글 처럼 깊은 주소에서도 style.css·링크가 루트를 가리킨다.
function buildNotFound() {
  const body = `
<section class="section">
  <div class="wrap narrow nf">
    <p class="nf-code" aria-hidden="true">404</p>
    <h1 class="sec-title">페이지를 찾을 수 없습니다</h1>
    <p class="sec-sub">주소가 바뀌었거나 잘못 입력된 것 같습니다. 아래 메뉴에서 다시 찾아보시거나, 상담 신청을 남겨 주시면 연락드립니다.</p>
    <div class="btn-row">
      <a class="btn btn-navy" href="index.html">홈으로</a>
      <a class="btn btn-line" href="index.html#consult">상담 신청</a>
    </div>
    <p class="nf-links">자주 찾는 페이지 — <a href="compare.html">캠프 비교</a> · <a href="study.html">유학 안내</a> · <a href="stpaul.html">세인트폴 대치 아카데미</a> · <a href="elc.html">대학 토플면제</a> · <a href="guide.html">캠프 가이드</a> · <a href="faq.html">자주 묻는 질문</a></p>
  </div>
</section>
${consultSection()}`;
  // 상담 팝업은 consultSection 안의 클릭 가로채기로만 열린다. 404 는 <base> 때문에 #consult 링크가 홈으로 튀므로
  // 팝업을 이 페이지에도 넣어 '상담 신청'이 이동 없이 바로 열리게 한다(2026-11-10 점검).
  return page({
    file: "404.html",
    title: "페이지를 찾을 수 없습니다 | 러닝트래블",
    desc: "요청하신 페이지가 없습니다. 홈으로 돌아가거나 상담 신청을 남기실 수 있습니다.",
    body,
    crumbs: [],
    noindex: true,
    baseHref: true,
  });
}

// 문의 남기기 /ask — 전화를 받지 못했을 때 사장님이 이 주소를 문자로 보낸다(2026-12-03 사장님 "유학교육도 ASK 페이지 만들어줘~").
//   GitHub Pages 는 /ask 요청에 ask.html 을 200 으로 내준다(/about → about.html 과 같다). 문자에서 링크가 끊기지 않게 영문 주소.
//   폼은 다른 장과 같은 consultSection() 그대로(칸 이름·검사·전송·완료 화면·t.js 집계) — 과정은 홈처럼 아무것도 골라 두지 않는다.
//   다른 장에서는 '상담 신청'을 눌러야 뜨는 창이지만, 이 장에서만 머리의 <style> 로 창을 본문에 펼쳐 두고
//   우하단 [전화 상담][상담 신청] 띠는 통째로 숨긴다(폼이 이미 보이므로). 공용 style.css·page()·consultSection() 은 그대로.
//   noindex·canonical 은 자기 주소(/ask). 404 처럼 pages 에 넣지 않아 사이트맵·RSS(→ IndexNow 중앙 크론)에 없고, 다른 장에서 링크하지 않는다.
const ASK = {
  file: "ask.html",
  url: `${BASE_URL}/ask`,
  title: "문의 남기기 | 러닝트래블",
  h1: "전화를 받지 못해 죄송합니다",
  lead: "여기에 남겨 주시면 확인하는 대로 연락드리겠습니다.",
};
ASK.desc = `${ASK.h1}. ${ASK.lead}`;
function buildAsk() {
  const swap = (s, from, to) => {
    if (!from.test(s)) throw new Error(`ask.html: 상담 폼 틀이 바뀌어 ${from} 자리를 찾지 못했습니다`);
    return s.replace(from, to);
  };
  let consult = consultSection({ title: ASK.h1, copy: ASK.lead, points: [] });
  consult = swap(consult, /<h2>([^<]*)<\/h2>/, "<h1>$1</h1>"); // 이 장의 제목은 h1
  consult = swap(consult, /\s*<ul class="consult-points">\s*<\/ul>/, ""); // 빈 목록 빼기 — 폼 위에는 제목과 한 줄만
  const css = `<style>
/* 문의 남기기(/ask) 전용: 상담 창을 본문에 펼치고, 우하단 전화·상담 띠와 tel: 링크를 숨긴다 */
.consult-ov,.consult-ov[hidden]{display:block!important;position:static;inset:auto;z-index:auto;background:none;padding:0}
.consult-box{max-width:none;max-height:none;overflow:visible;border-radius:0;box-shadow:none}
.consult-x{display:none!important}
.consult-ov .consult{border-radius:0;padding:28px 0 48px}
.consult-ov .consult-grid{max-width:680px}
.consult-copy h1{font-size:clamp(23px,3.4vw,30px);font-weight:800;line-height:1.35;margin-bottom:8px}
.consult-copy>p{margin-bottom:0}
#consult{scroll-margin-top:72px}
.float-bar,a[href^="tel:"]{display:none!important}
body{overflow:visible!important}
</style>`;
  // 머리글·바닥글의 '상담 신청'(#consult)을 누르면 공용 스크립트가 창 열기만 하므로, 이 장에서는 펼쳐 둔 폼으로 옮겨 준다
  const js = `<script>
document.addEventListener('click', function(e){
  var a = e.target.closest && e.target.closest('a[href$="#consult"]');
  if(!a) return;
  var m = document.querySelector('details.mnav[open]'); if(m) m.open = false;
  var c = document.getElementById('consult'); if(c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
</script>`;
  const p = page({ file: ASK.file, title: ASK.title, desc: ASK.desc, body: `\n${consult}\n`, crumbs: [], noindex: true });
  let html = p.html;
  html = swap(html, /<meta name="robots" content="noindex,follow">/, `$&\n<link rel="canonical" href="${ASK.url}">`);
  html = swap(html, new RegExp(`<meta property="og:url" content="${BASE_URL}/${ASK.file}">`), `<meta property="og:url" content="${ASK.url}">`);
  html = swap(html, /<\/head>/, `${css}\n</head>`);
  html = swap(html, /<\/body>/, `${js}\n</body>`);
  // fitTitle()·fitDesc() 가 글을 자르거나 바꾸지 않았는지 — 문자·메신저 미리보기에 그대로 뜨는 글이다
  for (const need of [`<title>${esc(ASK.title)}</title>`, `<meta name="description" content="${esc(ASK.desc)}">`, `<meta property="og:title" content="${esc(ASK.title)}">`, `<meta property="og:description" content="${esc(ASK.desc)}">`]) {
    if (!html.includes(need)) throw new Error(`ask.html: ${need} 가 결과에 없습니다(제목·설명 맞춤 함수가 바꿨는지 볼 것)`);
  }
  return { file: p.file, html };
}

function consultSection(preset = {}) {
  // 모집 마감(closed)한 캠프는 상담 폼 선택지에서 뺀다(2026-12-02 사장님) — 다시 열리면 closed 만 지우면 돌아온다
  // 마감한 캠프 페이지에서 연 상담 창은 여름캠프 사전 상담을 골라 둔다(2026-12-02 사장님 "내년 여름과정 미리 신청").
  //   마감 뒤 추가 신청을 받는 과정(lateAsk — 2026-12-11 뉴질랜드)은 그 선택지를 남겨 그 과정 페이지에서 골라 두고,
  //   학년 페이지에서 그 학년에는 남은 자리가 없는 과정(forGrades)이면 preset.summer 로 여름 사전 상담을 고른다.
  const pc = CAMPS[preset.camp];
  const summerPick = preset.camp === "summer" || !!preset.summer || !!(pc && pc.closed && !pc.lateAsk);
  const campOpts = Object.values(CAMPS)
    .filter((c) => !c.closed || c.lateAsk)
    .map((c) => { const v = c.closed ? c.lateAsk.option : c.name; return `<option value="${v}"${c.country === "japan" ? ' data-lang="일본어"' : ""}${preset.camp === c.slug && !summerPick ? " selected" : ""}>${v}</option>`; })
    .join("");
  const studyOpts = [...Object.values(STUDY), STPAUL, ELC]
    .map((s) => `<option value="${s.name}"${preset.camp === s.slug ? " selected" : ""}>${s.name}</option>`)
    .join("");
  // 언어 수준 칸 이름 — 일본 캠프는 일본어, 다른 과정은 영어, 과정을 아직 안 골랐으면 외국어 (2026-10-07 사장님 지시)
  const presetItem = preset.camp && (CAMPS[preset.camp] || Object.values(STUDY).find((x) => x.slug === preset.camp) || [STPAUL, ELC].find((x) => x.slug === preset.camp));
  const langLabel = preset.lang ? preset.lang : !presetItem ? "외국어" : presetItem.country === "japan" ? "일본어" : "영어";
  // 상담 폼 학년은 학년 페이지용 GRADES(초4~고2)보다 넓다 — 말레이시아·필리핀은 초3부터, 세인트폴은 고3까지,
  // 토플면제는 졸업생·재수생·대학생도 받는다(data.js 대상 표기). GRADES 를 늘리면 학년 페이지가 새로 생기므로 폼에서만 더한다.
  const FORM_GRADES = [{ label: "초등 3학년", key: "초3" }, ...GRADES, { label: "고등학교 3학년", key: "고3" }, { label: "졸업생·재수생", key: "졸업" }, { label: "대학생", key: "대학" }];
  const gradeOpts = FORM_GRADES.map((g) => `<option value="${g.label}"${preset.grade === g.key ? " selected" : ""}>${g.label}</option>`).join("");
  const summerOpt = `<option value="2027 여름캠프 사전 상담"${summerPick ? " selected" : ""}>2027 여름캠프 사전 상담</option>`;
  // 상담 폼은 페이지 하단 고정 섹션이 아니라 팝업(모달)로 뜬다 — 상담 CTA(a[href$="#consult"]) 클릭 시 열림 (2026-08-24)
  return `<div class="consult-ov" id="consultOv" hidden>
  <div class="consult-box">
  <button type="button" class="consult-x" aria-label="닫기">✕</button>
  <section class="consult" id="consult">
  <div class="wrap consult-grid">
    <div class="consult-copy">
      <h2>${preset.title || "캠프 상담 신청"}</h2>
      <p>${preset.copy || "아이 학년과 궁금한 점을 남겨 주세요.<br>확인 후 맞는 캠프와 일정을 안내해 드립니다."}</p>
      <ul class="consult-points">
        ${(preset.points || ["일정·비용부터 출국 준비까지 한 번에 안내", "아이 실력·성향에 맞는 캠프 추천", "유학 연계, 형제 동반 참가 문의 환영"]).map((p) => `<li>${p}</li>`).join("\n        ")}
      </ul>
    </div>
    <form class="consult-form" id="consultForm" autocomplete="off">
      <div class="form-row two">
        <label><span class="lab">학생 이름 <b class="req">*</b></span><input type="text" name="이름" required placeholder="이름"></label>
        <label><span class="lab">연락처 <b class="req">*</b></span><div style="display:flex;gap:6px"><select name="연락처앞" style="flex:0 0 44px;appearance:none;-webkit-appearance:none;text-align:center;text-align-last:center;padding:0"><option value="010" selected>010</option><option value="011">011</option><option value="016">016</option><option value="017">017</option><option value="018">018</option><option value="019">019</option></select><input type="tel" name="연락처" required placeholder="1234-5678" style="flex:1;min-width:0"></div></label>
      </div>
      <div class="form-row two">
        <label>자녀 학년<select name="학년"><option value="">선택해 주세요</option>${gradeOpts}<option value="기타">기타</option></select></label>
        <label>관심 캠프<select name="관심캠프"><option value="">선택해 주세요</option>${campOpts ? `<optgroup label="겨울캠프">${campOpts}</optgroup>` : ""}<optgroup label="여름캠프">${summerOpt}</optgroup><optgroup label="유학·진학 과정">${studyOpts}</optgroup><option value="추천 받고 싶어요">추천 받고 싶어요</option></select></label>
      </div>
      <div class="form-row two">
        <label><span id="langLab">${langLabel} 수준</span><select name="영어수준"><option value="">선택해 주세요</option><option>이제 막 배우는 단계</option><option>짧은 문장으로 대화 가능</option><option>일상 대화 가능</option><option>자유롭게 대화 가능</option></select></label>
        <label>해외 경험<select name="해외경험"><option value="">선택해 주세요</option><option>없음</option><option>가족 여행만</option><option>캠프·어학연수 경험 있음</option><option>해외 거주·유학 경험 있음</option></select></label>
      </div>
      <div class="form-row">
        <span class="lab-plain">캠프에서 가장 기대하는 점 <em class="lab-sub">여러 개 선택 가능</em></span>
        <div class="chip-row">${["외국어 자신감", "의사소통 능력", "해외 학교생활 경험", "현지 친구 사귀기", "진로·유학 탐색", "장기 유학 전 사전 경험"].map((v) => `<label class="chip"><input type="checkbox" name="기대" value="${v}"><span>${v}</span></label>`).join("")}</div>
      </div>
      <div class="form-row">
        <span class="lab-plain">상담 받고 싶은 내용 <em class="lab-sub">여러 개 선택 가능</em></span>
        <div class="chip-row">${["일정·비용", "현지 학교 수업", "홈스테이·숙소", "인솔·현지 관리", "항공·출국 준비", "유학 연계"].map((v) => `<label class="chip"><input type="checkbox" name="궁금한점" value="${v}"><span>${v}</span></label>`).join("")}</div>
      </div>

      <div class="form-row">
        <label>문의 내용<textarea name="문의내용" rows="5" maxlength="1000" placeholder="아이 성격, 현재 복용하는 약, 알레르기(음식·동물), 형제·자매 동반 참가 여부, 걱정되는 점 등을 자유롭게 남겨 주세요"></textarea></label>
      </div>
      <div class="form-row">
        <label class="agree"><input type="checkbox" name="개인정보동의" value="동의" checked required onclick="if(!this.checked){alert('체크를 해제하시면 상담 신청이 어렵습니다.');this.checked=true;}"> <span>개인정보 수집·이용에 동의합니다 <em class="lab-sub">(필수)</em></span></label>
        <details class="agree-more">
          <summary>수집 항목·이용 목적 보기</summary>
          <ul class="agree-note">
            <li><b>수집 항목</b> 학생 이름, 연락처, 자녀 학년, 관심 캠프, 외국어 수준, 해외 경험, 기대하는 점·상담 희망 내용, 문의 내용, 접수 시각과 접수한 페이지 주소</li>
            <li><b>이용 목적</b> 캠프·유학 상담 안내와 연락</li>
            <li><b>저장·전달</b> 접수 내용은 구글 스프레드시트에 저장되고 상담 담당자 메일로 전달됩니다. 전달되는 항목은 위 수집 항목과 같습니다.</li>
            <li><b>동의를 거부하실 수 있습니다</b> 다만 연락처를 받을 수 없어 상담 안내가 어렵습니다.</li>
            <li>만 14세 미만 학생은 학부모(법정대리인)가 작성·동의해 주세요.</li>
          </ul>
        </details>
      </div>
      <button type="submit" class="btn btn-coral form-submit">상담 신청하기</button>
      <p class="form-fine">남겨주신 정보는 상담 목적으로만 사용됩니다.</p>
      <div class="form-done" id="consultDone" hidden>
        <strong>상담 신청이 접수되었습니다.</strong>
        <p>확인 후 순차적으로 연락드리겠습니다. 감사합니다.</p>
      </div>
    </form>
  </div>
  <script>
  (function(){
    var EP = ${JSON.stringify(FORM_ENDPOINT)};
    var form = document.getElementById('consultForm');
    if(!form) return;
    // 관심 캠프를 고르면 언어 수준 칸 이름을 맞춘다 — 일본 캠프는 일본어, 다른 과정은 영어, 미선택·추천은 외국어
    var campSel = form.querySelector('select[name="관심캠프"]'), langLab = document.getElementById('langLab');
    if(campSel && langLab) campSel.addEventListener('change', function(){
      var o = campSel.options[campSel.selectedIndex];
      var lang = o && o.getAttribute('data-lang') ? o.getAttribute('data-lang') : (!campSel.value || campSel.value === '추천 받고 싶어요' ? '외국어' : '영어');
      langLab.textContent = lang + ' 수준';
    });
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var f = new FormData(form);
      var name = (f.get('이름')||'').trim(), tel = (function(p,v){v=String(v||'').replace(/\\D/g,'');return v.length===11?v.slice(0,3)+'-'+v.slice(3,7)+'-'+v.slice(7):v.length===10?v.slice(0,3)+'-'+v.slice(3,6)+'-'+v.slice(6):v.length===8?p+'-'+v.slice(0,4)+'-'+v.slice(4):v.length===7?p+'-'+v.slice(0,3)+'-'+v.slice(3):p+'-'+v;})((f.get('연락처앞')||'010'),(f.get('연락처')||'').trim());
      if(!name || !tel){ alert('성함과 연락처를 입력해 주세요.'); return; }
      if(String(f.get('연락처')||'').replace(/\\D/g,'').length < 7){ alert('연락처를 끝까지 입력해 주세요.'); return; }
      if(!f.get('개인정보동의')){ alert('개인정보 수집·이용에 동의해 주세요.'); return; }
      var btn = form.querySelector('.form-submit');
      var origTxt = btn.textContent; btn.disabled = true; btn.textContent = '접수 중...';
      var data = {
        '이름': name, '연락처': tel,
        '학년': f.get('학년')||'', '관심캠프': f.get('관심캠프')||'',
        '문의내용': (function(){
          var NL = String.fromCharCode(10), rows = [];
          if(f.get('영어수준')) rows.push(((document.getElementById('langLab')||{}).textContent||'외국어 수준') + ': ' + f.get('영어수준'));
          if(f.get('해외경험')) rows.push('해외 경험: ' + f.get('해외경험'));
          if(f.getAll('기대').length) rows.push('기대하는 점: ' + f.getAll('기대').join(', '));
          if(f.getAll('궁금한점').length) rows.push('상담 희망 내용: ' + f.getAll('궁금한점').join(', '));

          var free = (f.get('문의내용')||'').trim();
          if(free) rows.push((rows.length ? NL : '') + free);
          return rows.join(NL);
        })(),
        '신청일': new Date().toLocaleString('ko-KR'),
        '유입페이지': location.href, '유입페이지제목': document.title,
        '유입경로': document.referrer || '직접입력'
      };
      var qs = Object.keys(data).map(function(k){ return encodeURIComponent(k)+'='+encodeURIComponent(data[k]); }).join('&');
      var settled = false;
      function showDone(){ form.querySelectorAll('.form-row, .form-submit, .form-fine').forEach(function(el){ el.style.display='none'; }); document.getElementById('consultDone').hidden = false; }
      function showFail(){ btn.disabled = false; btn.textContent = origTxt; alert("접수가 전달되지 않았습니다. 인터넷 연결을 확인하고 다시 보내 주세요. 급하시면 화면의 전화 상담 버튼으로 연락 주셔도 됩니다."); }
      function finish(ok){ if(settled) return; settled = true; if(ok) showDone(); else showFail(); }
      if(!EP){ console.warn("FORM_ENDPOINT 미설정 — 데모 모드"); setTimeout(function(){ finish(true); }, 500); return; }
      /* GAS 는 CORS 헤더가 없어 응답은 못 읽지만, no-cors fetch 는 서버에 닿으면 resolve·못 닿으면 reject 라 "전달됐는지"는 구분된다.
         이미지 요청은 둘을 구분하지 못해 전송 실패도 접수 완료로 보였다 (카네기2와 같은 방식, 2026-09-30). t.js 는 fetch 도 후킹하므로 문의 집계는 그대로. */
      var timer = setTimeout(function(){ finish(false); }, 10000);
      if(window.fetch){ fetch(EP + "?" + qs, { mode: "no-cors", cache: "no-store" }).then(function(){ clearTimeout(timer); finish(true); }, function(){ clearTimeout(timer); finish(false); }); }
      else { var img = new Image(); img.onload = img.onerror = function(){ clearTimeout(timer); finish(true); }; img.src = EP + "?" + qs; }
    });
  })();
  (function(){
    var ov = document.getElementById('consultOv');
    if(!ov) return;
    function open(){ ov.hidden = false; document.body.style.overflow = 'hidden'; }
    function close(){ ov.hidden = true; document.body.style.overflow = ''; }
    document.addEventListener('click', function(e){
      if(!e.target.closest) return;
      var a = e.target.closest('a[href$="#consult"]');
      if(a){ e.preventDefault(); open(); return; }
      if(e.target === ov || e.target.closest('.consult-x')) close();
    });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && !ov.hidden) close(); });
  })();
  </script>
</section>
</div>
</div>`;
}

// ------------------------------------------------------------
// 홈
// ------------------------------------------------------------
function buildIndex() {
  const hero = `<section class="hero hero-slider" id="heroSlider">
  <div class="hs-track">
    <div class="hs-slide">
      <div class="wrap hero-inner">
        <p class="hero-kicker">${SEASON_LABEL} 해외캠프 ${ALL_CLOSED ? "모집 마감" : SEATS_ONLY ? "추가 모집" : "모집"}</p>
        <h1>겨울방학 3주,<br>캐나다 학교에 다녀보면 어떨까요</h1>
        <p class="hero-sub">현지 학교 수업에 직접 들어가는 스쿨링부터 대학 캠퍼스 영어캠프까지. 캐나다·뉴질랜드·일본·말레이시아·필리핀 ${CAMP_COUNT}개 과정,<br>캠프마다 한국인 인솔자와 현지 관리자가 함께 관리합니다.</p>
        <div class="hero-actions">
          ${ALL_CLOSED ? `<a class="btn btn-coral" href="summer.html">2027 여름캠프 사전 상담</a>
          <a class="btn btn-line" href="#camps">${SEASON_LABEL} 캠프 보기</a>` : SEATS_ONLY ? `<a class="btn btn-coral" href="#camps">${SEASON_LABEL} 캠프 보기</a>
          <a class="btn btn-line" href="summer.html">2027 여름캠프 사전 상담</a>` : `<a class="btn btn-coral" href="#camps">${SEASON_LABEL} 캠프 보기</a>
          <a class="btn btn-line" href="compare.html">한눈에 비교하기</a>`}
        </div>
      </div>
    </div>
    <div class="hs-slide">
      <div class="wrap hero-inner">
        <p class="hero-kicker">중·고등 유학</p>
        <p class="hs-title">캠프를 거치지 않아도<br>바로 시작하는 유학</p>
        <p class="hero-sub">뉴질랜드 공립학교와 캐나다 나이아가라 교육청.<br>10주 한 텀부터 졸업까지, 법적 가디언과 월간 리포트가 붙는 관리형 유학입니다.</p>
        <div class="hero-actions">
          <a class="btn btn-coral" href="study.html">유학 과정 보기</a>
          <a class="btn btn-line" href="#consult">상담 신청</a>
        </div>
      </div>
    </div>
    <div class="hs-slide">
      <div class="wrap hero-inner">
        <p class="hero-kicker">세인트폴 대치 아카데미</p>
        <p class="hs-title">유학 없이 대치동에서<br>전 과목 영어 수업</p>
        <p class="hero-sub">미국 SPASS 글로벌 8개교의 서울 캠퍼스. 전교 95명 소수정예, AP 15과목 이상,<br>존스홉킨스·UC버클리 등 미국 명문대 진학 실적. 8월·1월 학기 모집.</p>
        <div class="hero-actions">
          <a class="btn btn-coral" href="stpaul.html">학교 안내 보기</a>
          <a class="btn btn-line" href="#consult">상담 신청</a>
        </div>
      </div>
    </div>
    <div class="hs-slide">
      <div class="wrap hero-inner">
        <p class="hero-kicker">미국·캐나다 대학 토플면제교육원</p>
        <p class="hs-title">TOEFL·SAT·내신 없이,<br>미국·캐나다 대학으로</p>
        <p class="hero-sub">국내 6개월 공인 ESL 과정을 마치면 텍사스주립대·뉴욕주립대·UC 편입 명문 컬리지까지.<br>고3 졸업생·재수생·검정고시생 대상, 2027 겨울학기 45명 선착순 모집.</p>
        <div class="hero-actions">
          <a class="btn btn-coral" href="elc.html">과정 안내 보기</a>
          <a class="btn btn-line" href="#consult">상담 신청</a>
        </div>
      </div>
    </div>
  </div>
  <button class="hs-arrow hs-prev" type="button" aria-label="이전 화면">‹</button>
  <button class="hs-arrow hs-next" type="button" aria-label="다음 화면">›</button>
  <div class="hs-dots" role="tablist">
    <button type="button" class="on" aria-label="1번 화면"></button>
    <button type="button" aria-label="2번 화면"></button>
    <button type="button" aria-label="3번 화면"></button>
    <button type="button" aria-label="4번 화면"></button>
  </div>
  <script>
  (function(){
    var root = document.getElementById('heroSlider');
    var track = root.querySelector('.hs-track');
    var dots = root.querySelectorAll('.hs-dots button');
    var n = dots.length, i = 0, timer = null;
    function go(to){
      i = (to + n) % n;
      track.style.transform = 'translateX(-' + (i * 100) + '%)';
      for (var d = 0; d < n; d++) dots[d].classList.toggle('on', d === i);
    }
    function auto(){ clearInterval(timer); timer = setInterval(function(){ go(i + 1); }, 6000); }
    root.querySelector('.hs-prev').addEventListener('click', function(){ go(i - 1); auto(); });
    root.querySelector('.hs-next').addEventListener('click', function(){ go(i + 1); auto(); });
    for (var d = 0; d < n; d++) (function(d){ dots[d].addEventListener('click', function(){ go(d); auto(); }); })(d);
    var sx = null;
    root.addEventListener('touchstart', function(e){ sx = e.touches[0].clientX; }, {passive:true});
    root.addEventListener('touchend', function(e){
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); auto(); }
      sx = null;
    }, {passive:true});
    root.addEventListener('mouseenter', function(){ clearInterval(timer); });
    root.addEventListener('mouseleave', auto);
    auto();
  })();
  </script>
</section>
<section class="stats">
  <div class="wrap stats-grid">
    <div><strong>16,000+</strong><span>누적 참가 학생</span></div>
    <div><strong>${CAMP_COUNT}개 캠프</strong><span>${SEASON_LABEL} 시즌 운영</span></div>
    <div><strong>이중 관리</strong><span>인솔자 + 현지 관리자</span></div>
    <div><strong>실시간</strong><span>학부모 밴드 공유</span></div>
  </div>
</section>`;

  const body = `
<section class="section" id="camps">
  <div class="wrap">
    <h2 class="sec-title">${SEASON_LABEL} 캠프 라인업</h2>
    <p class="sec-sub">${ALL_CLOSED || SEATS_ONLY ? `${SEASON_LABEL} ${SEATS_ONLY ? "정규 모집은 마감되었습니다" : "모집은 모두 마감되었습니다"}.${EXTRA_LINES ? ` ${EXTRA_LINES}` : ""} 과정 구성과 비용은 다음 시즌을 준비하실 때${EXTRA_LINES ? "도" : ""} 참고해 주세요.` : "스쿨링·영어캠프·어학연수까지, 아이의 나이와 목적에 맞는 캠프를 고르세요. 인솔자와 현지 관리자가 함께합니다."}</p>
    ${Object.values(CAMPS).filter((c) => promoOf(c)).map((c) => `<p class="promo-bar"${promoAttr(c.promo)}><a href="${c.slug}.html"><span class="promo-bar-tag">${c.promo.badge}</span><span><strong>${c.name}</strong> — ${c.promo.short}</span><span class="promo-bar-go">자세히 보기 →</span></a></p>`).join("")}
    ${Object.values(CAMPS).filter((c) => !c.closed && c.seats).map((c) => `<p class="promo-bar"><a href="${c.slug}.html"><span class="promo-bar-tag">추가 모집</span><span><strong>${c.name}</strong> — 남은 자리 ${c.seats.short} (${c.seats.asOf} 기준)</span><span class="promo-bar-go">자세히 보기 →</span></a></p>`).join("")}
    <div class="camp-grid">${Object.values(CAMPS).map(campCard).join("\n")}</div>
    <div class="btn-row"><a class="btn btn-navy" href="compare.html">${CAMP_COUNT}개 캠프 한눈에 비교하기 →</a>
    <a class="btn btn-coral" href="summer.html">2027 여름캠프 사전 상담 →</a></div>
  </div>
</section>

<section class="section alt" id="reviews">
  <div class="wrap">
    <h2 class="sec-title">다녀온 학생들의 이야기</h2>
    <p class="sec-sub">캠프와 유학을 다녀온 학생들이 남긴 글을 간추렸습니다. 이름은 일부 가렸습니다.</p>
    ${reviewCards(REVIEWS)}
  </div>
</section>

<section class="section" id="programs">
  <div class="wrap">
    <h2 class="sec-title">유학·교환학생·대학 진학</h2>
    <p class="sec-sub">교환학생, 중·고등 유학, 국내에서 영어로 다니는 학교, 해외 대학 진학. 캠프를 다녀오지 않아도 바로 신청할 수 있고, 학년과 목적에 따라 맞는 길이 다릅니다.</p>
    <div class="prog-grid">
      ${PROGRAMS.map((p) => `<a class="prog-card" href="${p.href}"><span class="prog-kicker">${p.kicker}</span><h3>${p.name}</h3><p>${p.blurb}</p><span class="camp-more">자세히 보기 →</span></a>`).join("\n")}
    </div>
  </div>
</section>

${foldSection(safetySection())}

<section class="section">
  <div class="wrap">
    <details class="sec-fold"><summary><h2 class="sec-title">어떤 캠프를 골라야 할지 모르겠다면</h2></summary>
    <div class="fit-grid">
      <div><strong>처음 나가는 초등학생이라면</strong><p>3주짜리가 무난합니다. 학교에서 버디 친구를 붙여주는 <a href="canada-3week.html">캐나다 3주</a>나, 1월이 여름이라 지내기 좋은 <a href="newzealand.html">뉴질랜드</a>로 시작하는 집이 많습니다.</p></div>
      <div><strong>유학을 진지하게 고민 중이라면</strong><p>캠프 없이 <a href="study.html">중·고등 유학</a>으로 바로 시작할 수 있습니다. 먼저 겪어보고 싶다면 사립학교 수업을 그대로 듣는 <a href="canada-7week.html">캐나다 7주</a> 같은 과정도 있습니다.</p></div>
      <div><strong>영어가 아직 자신 없다면</strong><p><a href="newzealand.html">뉴질랜드 캠프</a>가 부담이 덜합니다. 1월엔 캠프생끼리 영어수업으로 몸을 풀고, 2월에 현지 수업에 들어가는 순서라서요.</p></div>
      <div><strong>일본어에 빠진 중고생이라면</strong><p><a href="japan.html">교토 2주</a> 다녀오면 일본어 진로를 계속 갈지 본인 입으로 답이 나옵니다.</p></div>
      <div><strong>말하기 연습량이 절실하다면</strong><p><a href="philippines.html">필리핀 클락</a>이 답입니다. 매일 1:1 수업만 4시간입니다. 다른 어느 캠프보다 입을 여는 시간이 깁니다.</p></div>
      <div><strong>비용 대비 알찬 첫 캠프를 찾는다면</strong><p><a href="malaysia.html">말레이시아 래플즈 캠프</a>는 항공권 포함 599만원에 싱가포르 투어까지 묶여 있어 부담이 가장 적습니다.</p></div>
    </div>
    </details>
  </div>
</section>

${foldSection(applySection()).replace(`class="section"`, `class="section alt"`).replace(`class="wrap narrow"`, `class="wrap"`)}

<section class="section">
  <div class="wrap">
    <details class="sec-fold"><summary><h2 class="sec-title">학부모님들이 가장 많이 묻는 질문</h2></summary>
    <div class="faq-list">
      ${COMMON.faq.slice(0, 4).map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
    </div>
    <div class="btn-row"><a class="btn btn-navy" href="faq.html">전체 질문·환불 규정 보기 →</a></div>
    </details>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <details class="sec-fold"><summary><h2 class="sec-title">캠프 가이드</h2></summary>
    <p class="sec-sub">첫 캠프 나이부터 홈스테이 적응, 준비물까지. 보내기 전에 읽어두면 좋은 글들.</p>
    <div class="guide-grid">${GUIDES.slice(0, 6).map(guideCard).join("\n")}</div>
    <div class="btn-row"><a class="btn btn-navy" href="guide.html">가이드 전체 보기 →</a></div>
    </details>
  </div>
</section>

<section class="section" id="study">
  <div class="wrap">
    <h2 class="sec-title">중·고등 유학</h2>
    <p class="sec-sub">뉴질랜드와 캐나다 현지 학교에 다니는 정규 유학 과정입니다. 캠프를 먼저 다녀올 필요 없이 바로 준비할 수 있습니다.</p>
    <div class="camp-grid">
      <a class="camp-card" href="study-newzealand.html">
        <span class="camp-flag">🇳🇿 뉴질랜드</span>
        <h3>뉴질랜드 중·고등 유학</h3>
        <p class="camp-tag">공립학교 Waiuku College에서 10주 한 텀부터 졸업까지</p>
        <dl class="camp-meta">
          <div><dt>대상</dt><dd>중1~고2</dd></div>
          <div><dt>기간</dt><dd>텀(10주)~학년 단위</dd></div>
          <div><dt>비용</dt><dd>연 3,200만원</dd></div>
        </dl>
        <span class="camp-more">자세히 보기 →</span>
      </a>
      <a class="camp-card" href="study-canada.html">
        <span class="camp-flag">🇨🇦 캐나다</span>
        <h3>캐나다 관리형 중·고등 유학</h3>
        <p class="camp-tag">나이아가라 공립 교육청 8개 고교, 법적 가디언 + 월간 리포트</p>
        <dl class="camp-meta">
          <div><dt>대상</dt><dd>중1~고2</dd></div>
          <div><dt>기간</dt><dd>학기~학년 단위</dd></div>
          <div><dt>비용</dt><dd>연 3,700만원</dd></div>
        </dl>
        <span class="camp-more">자세히 보기 →</span>
      </a>
      <a class="camp-card" href="study-compare.html">
        <span class="camp-flag">📋 어디로 보낼까</span>
        <h3>두 나라 비교하기</h3>
        <p class="camp-tag">학제·시작 단위·졸업장·비용·환경을 표 하나로 놓고 봅니다</p>
        <dl class="camp-meta">
          <div><dt>시작 단위</dt><dd>텀 vs 학기</dd></div>
          <div><dt>졸업장</dt><dd>NCEA vs OSSD</dd></div>
          <div><dt>비용차</dt><dd>연 ${STUDY_GAP.main.toLocaleString()}만원</dd></div>
        </dl>
        <span class="camp-more">비교표 보기 →</span>
      </a>
    </div>
    <div class="fit-grid" style="margin-top:26px">
      <div><strong>얼마나 드나요</strong><p>참가비에 포함된 것과 따로 나가는 것(항공·용돈·비자)을 <a href="study-cost.html">비용 페이지</a>에 항목별로 펼쳐 두었습니다.</p></div>
      <div><strong>언제부터 준비하나요</strong><p>출국 6~8개월 전부터의 <a href="study-process.html">준비 타임라인</a>과 <a href="study-visa.html">비자·서류</a> 안내를 보세요.</p></div>
      <div><strong>현지에서 누가 봐 주나요</strong><p>법적 가디언·홈스테이 관리·월간 리포트까지, <a href="study-guardian.html">관리 체계</a>를 정리했습니다.</p></div>
      <div><strong>우리 아이 학년이면</strong><p>${STUDY_GRADES.map((g) => `<a href="${g.slug}.html">${g.key}</a>`).join(" · ")} — 학년별로 시작 시점의 의미가 다릅니다.</p></div>
    </div>
    <div class="btn-row"><a class="btn btn-navy" href="study.html">유학 전체 안내 →</a>
    <a class="btn btn-line" href="study-faq.html">유학 자주 묻는 질문 →</a></div>
  </div>
</section>

<section class="section alt" id="stpaul">
  <div class="wrap">
    <h2 class="sec-title">해외로 나가기 어렵다면 — 세인트폴 대치 아카데미</h2>
    <p class="sec-sub">집에서 통학하면서 8~12학년 과정을 전 과목 영어로 공부하는 길입니다. AP 15과목 이상. 서울 대치동에 있습니다.</p>
    <div class="two-col">
      <div>
        <dl class="info-list">
          <div><dt>대상</dt><dd>8~12학년 나이(중2~고3) 편입학</dd></div>
          <div><dt>모집</dt><dd>8월·1월 학기 (2학기 2027년 1월 25일 시작) · 학년당 12~22명</dd></div>
          <div><dt>규모</dt><dd>전교 95명 소수정예 · 전 과목 영어 수업</dd></div>
          <div><dt>학비</dt><dd>연 2,920만원</dd></div>
        </dl>
      </div>
      <div>
        <ul class="check-list">
          <li>미국 3대 학력인증(AI · NCPSA · MSA-CESS) 취득 학교</li>
          <li>존스홉킨스·UC버클리·UCLA·NYU 등 미국 명문대 진학 실적</li>
          <li>UCLA 출신 전담 College Counselor 진학 상담 주 3회</li>
          <li>국내 학력이 인정되지 않는 미인가 과정이라는 점은 미리 확인하셔야 합니다</li>
        </ul>
      </div>
    </div>
    <div class="btn-row"><a class="btn btn-navy" href="stpaul.html">세인트폴 대치 아카데미 안내 →</a>
    <a class="btn btn-line" href="stpaul-admission.html">입학 절차 보기 →</a>
    <a class="btn btn-line" href="stpaul-vs-abroad.html">해외 유학과 비교 →</a></div>
  </div>
</section>

<section class="section" id="elc">
  <div class="wrap">
    <h2 class="sec-title">고3·재수생이라면 — 미국·캐나다 대학 토플면제교육원</h2>
    <p class="sec-sub">수능 대신 미국·캐나다 대학으로 방향을 정한 학생을 위한 과정입니다. 국내에서 6개월 공인 ESL 과정과 대학 교양학점을 채우면 TOEFL·SAT·내신 없이 파트너 대학으로 진학합니다. 2011년부터 1,000명 넘게 이 길로 갔습니다.</p>
    <div class="two-col">
      <div>
        <dl class="info-list">
          <div><dt>대상</dt><dd>고3 졸업(예정)생 · 재수생 · 검정고시생 · 대학생</dd></div>
          <div><dt>모집</dt><dd>2027 겨울학기 45명 · 선착순 마감</dd></div>
          <div><dt>과정</dt><dd>2027년 1월 개강 · 6개월 후 8월 출국</dd></div>
          <div><dt>진학처</dt><dd>텍사스·뉴욕·캘리포니아 주립대, UC 편입 컬리지, 캐나다 세네카 등 20개교</dd></div>
        </dl>
      </div>
      <div>
        <ul class="check-list">
          <li>No TOEFL · No SAT · No 내신 — 자체 전형(서류+영어테스트·면접)으로 선발</li>
          <li>산타모니카·디앤자 컬리지 경유 UCLA·UC버클리 편입 트랙 운영</li>
          <li>편입장학금 수혜 시 In-State 학비 적용, 연 $13,000~20,000 절감 가능</li>
          <li>대학 지원·수속 대행부터 공항 픽업·기숙사 등 현지 정착까지 지원</li>
        </ul>
      </div>
    </div>
    <div class="btn-row"><a class="btn btn-navy" href="elc.html">토플면제교육원 안내 →</a>
    <a class="btn btn-line" href="#consult">상담 신청 →</a></div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <details class="sec-fold"><summary><h2 class="sec-title">유학 가이드</h2></summary>
    <p class="sec-sub">조기유학은 언제가 적기인지, 1년에 실제로 얼마가 드는지, 귀국하면 학적은 어떻게 되는지 — 자주 받는 질문부터 하나씩 짚었습니다.</p>
    <div class="guide-grid">${STUDY_GUIDES.slice(0, 6).map(guideCard).join("\n")}</div>
    <div class="btn-row"><a class="btn btn-navy" href="study-guide.html">유학 가이드 전체 보기 →</a></div>
    </details>
  </div>
</section>

${consultSection()}`;

  return page({
    file: "index.html",
    title: `러닝트래블 | ${SEASON_LABEL} 해외캠프·중고등 유학·토플면제`,
    desc: `해외 겨울캠프 ${CAMP_COUNT}종, 뉴질랜드·캐나다 관리형 유학, 세인트폴 대치 아카데미, 미국·캐나다 대학 토플면제교육원, 인솔자 동행, 무료 상담`,
    hero,
    body,
    jsonld: { "@context": "https://schema.org", "@type": "Organization", name: "러닝트래블", url: BASE_URL },
  });
}

// ------------------------------------------------------------
// 캠프 상세
// ------------------------------------------------------------

function scheduleSection(slug) {
  const rows = SCHEDULES[slug];
  if (!rows) return "";
  return `
<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title">전체 일정</h2>
    <p class="sec-sub">안내자료에 실린 일정 그대로입니다. 현지 날씨나 학교 사정에 따라 바뀔 수 있습니다.</p>
    <ol class="sch">${rows.map(([d, w, t]) => `<li><span class="sch-d">${d}${w ? `<i>${w}</i>` : ""}</span><span class="sch-t">${t}</span></li>`).join("")}</ol>
  </div>
</section>`;
}

function campFaqSection(slug) {
  const own = CAMP_FAQ[slug] || [];
  const common = COMMON.faq.slice(0, 4);
  // 홈스테이가 없는 캠프는 홈스테이가 나오는 공통 답을 그 캠프 숙소에 맞는 답으로 갈아 쓴다(data.js CAMP_FAQ_SWAP)
  for (const [from, q, a] of CAMP_FAQ_SWAP[slug] || []) {
    const i = common.findIndex((x) => x[0] === from);
    if (i < 0) throw new Error(`CAMP_FAQ_SWAP ${slug}: 공통 질문에 '${from}' 이 없습니다`);
    common[i] = [q, a];
  }
  const list = own.concat(common);
  return `
<section class="section alt">
  <div class="wrap narrow">
    <h2 class="sec-title">이 캠프에 자주 오는 질문</h2>
    <div class="faq-list">
      ${list.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
    </div>
    <p class="sec-sub" style="margin-top:14px">더 궁금한 점은 <a href="faq.html">자주 묻는 질문</a>에서 확인하실 수 있습니다.</p>
  </div>
</section>`;
}

function refundSection() {
  return `
<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title-sm">환불 규정</h2>
    <dl class="info-list">${COMMON.refund.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <p class="dim" style="margin-top:12px">천재지변, 항공 결항처럼 주최 측이 통제할 수 없는 사유로 진행이 어려운 경우는 별도로 안내드립니다.</p>
  </div>
</section>`;
}

// 검색 로봇용 과정 표시의 출발·귀국 날짜 — data.js 의 기간에서 읽는다. 기간이 여럿인 뉴질랜드는 period('3주 2027.1.9~1.30 / …')에서 하나씩.
//   모집 중인지 적는 칸(offers.availability 등)은 넣지 않는다 — 마감·추가 신청 안내와 어긋날 수 있다(2026-12-22)
function campRuns(c) {
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const one = (y, m1, d1, m2, d2, name) => ({ "@type": "CourseInstance", ...(name ? { name: `${c.name} ${name}` } : {}), courseMode: "onsite", startDate: iso(y, m1, d1), endDate: iso(y, m2, d2), location: c.countryName });
  const many = [...c.period.matchAll(/(\d+주) (\d{4})\.(\d+)\.(\d+)~(\d+)\.(\d+)/g)].map((m) => one(m[2], m[3], m[4], m[5], m[6], m[1]));
  if (many.length) return many;
  const m = c.periodShort.match(/^(\d{4})\.(\d+)\.(\d+) ~ (\d+)\.(\d+) /);
  if (!m) throw new Error(`${c.name}: 출발·귀국 날짜를 읽지 못했습니다(${c.periodShort})`);
  return one(m[1], m[2], m[3], m[4], m[5]);
}
// 나라 이름이 앞에 오는 짧은 설명문 — 말레이시아·필리핀은 기간·대상·참가비가 같아 긴 틀에서는 두 장이 글자까지 같아졌다(2026-12-22)
const campDescShort = (c) => `${c.countryName} 겨울캠프, ${c.periodShort.replace(" ~ ", "~").replace(/ \((.+)\)$/, " $1")}, ${c.target.replace(/(초|중|고)등 (\d)학년/g, "$1$2").replace(" ~ ", "~")}, ${c.descStay}, ${/항공권 포함/.test(c.priceNote) ? "항공 포함 " : ""}${c.price}, ${deadlineLine(c)}`;

function buildCamp(key) {
  const c = CAMPS[key];
  const p = promoOf(c);
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">${c.flag} ${c.countryName} · ${c.type}</p>
    <h1>${c.name}</h1>
    <p class="hero-sub">${c.tag}</p>
    ${p ? `<p class="hero-promo"${promoAttr(p)}>${p.short}</p>` : ""}${c.closed ? `<p class="hero-promo closed">모집 마감</p>` : ""}${!c.closed && c.seats ? `<p class="hero-promo">${c.seats.short} 추가 모집</p>` : ""}
  </div>
</section>`;

  const body = `
<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title">모집 안내</h2>
    ${c.closed ? `<div class="promo-box closed"><span class="promo-box-tag closed">모집 마감</span><p>${c.closed}${c.closedLink ? ` <a href="${c.closedLink.href}">${c.closedLink.label}</a>` : ""}</p></div>` : ""}
    ${p ? `<div class="promo-box"${promoAttr(p)}>
      <span class="promo-box-tag">${p.badge}</span>
      <p>${p.detail}</p>
    </div>` : ""}
    <dl class="info-list">
      <div><dt>기간</dt><dd>${c.period}</dd></div>
      <div><dt>대상</dt><dd>${c.target}</dd></div>
      <div><dt>정원</dt><dd>${c.capacity}${c.seats ? `<br><strong>남은 자리 (${c.seats.asOf} 기준): ${c.seats.text}</strong><br><span class="dim">${c.seats.note}</span>` : ""}</dd></div>
      <div><dt>참가비</dt>${p
        ? `<dd${promoAttr(p, `<strong>${c.price}</strong><br><span class="dim">${c.priceNote}</span>`)}><strong class="now">${p.priceAfter}</strong> <s class="was">${c.price}</s><br><span class="dim">${p.cond} 적용되는 ${p.badge} 금액입니다 · ${c.priceNote}</span></dd>`
        : `<dd><strong>${c.price}</strong><br><span class="dim">${c.priceNote}</span></dd>`}</div>
      <div><dt>숙소</dt><dd>${c.stay}</dd></div>
      <div><dt>모집 마감</dt><dd>${c.closed ? `<strong>마감</strong> <span class="dim">(${SEASON_LABEL} 모집 종료)</span>` : c.untilFull || c.deadline}</dd></div>
      <div><dt>문의·신청</dt><dd><a href="#consult">${c.closed ? (c.lateAsk ? "추가 신청 가능 여부를 상담으로 확인해 드립니다 →" : "다음 시즌 안내를 상담으로 남겨 주세요 →") : "상담 신청 남기기 →"}</a></dd></div>
    </dl>
  </div>
</section>

<section class="section alt">
  <div class="wrap narrow">
    <h2 class="sec-title">이 캠프의 하이라이트</h2>
    <ul class="check-list">${c.highlights.map((h) => `<li>${h}</li>`).join("")}</ul>
    ${PROGRAM_TAGS[c.slug] ? `<h3 class="sec-title-sm" style="margin-top:28px">프로그램 구성</h3>
    <div class="tag-row">${PROGRAM_TAGS[c.slug].map((t) => `<span class="tag">${t}</span>`).join("")}</div>
    <p class="dim" style="margin-top:10px">세부 구성은 기수와 기간에 따라 조금씩 달라집니다.</p>` : ""}
    ${reviewCards(REVIEWS.filter((r) => r.camp === c.slug), "다녀온 학생의 이야기")}
  </div>
</section>

<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title">${c.school}</h2>
    <p class="lead">${c.schoolDesc}</p>
    ${sitePhotos(c.slug)}
  </div>
</section>

<section class="section alt">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">참가비에 포함</h2>
      <p>${c.includes}</p>
    </div>
    <div>
      <h2 class="sec-title-sm">불포함 (별도)</h2>
      <p>${c.excludes}</p>
      <p class="dim" style="margin-top:10px">권장 용돈: ${c.pocket}</p>
    </div>
  </div>
</section>

${scheduleSection(c.slug)}
${SCHEDULES[c.slug] ? `<section class="section alt" style="padding-top:0"><div class="wrap narrow"><p class="sec-sub"><a href="schedule-${c.slug}.html"><strong>${c.name} 일정표만 따로 보기</strong></a></p></div></section>` : ""}
${safetySection(c.safety)}
${c.closed ? "" : applySection(c.applySteps)}
${refundSection()}
${campFaqSection(c.slug)}

<section class="section alt">
  <div class="wrap narrow">
    <h2 class="sec-title-sm">캠프가 끝난 뒤에도</h2>
    <p>${c.extend}. 자세한 내용은 상담 시 안내해 드립니다.</p>
    ${c.country === "canada" ? `<p style="margin-top:10px">유학까지 생각하고 계시다면, 이 캠프와 같은 교육청에서 진행하는 <a href="study-canada.html"><strong>캐나다 관리형 중·고등 유학</strong></a>을 함께 살펴보세요.</p>` : ""}
    ${c.country === "newzealand" ? `<p style="margin-top:10px">유학까지 생각하고 계시다면, 이 캠프와 같은 학교로 이어지는 <a href="study-newzealand.html"><strong>뉴질랜드 중·고등 유학</strong></a>을 함께 살펴보세요.</p>` : ""}
    <p class="sec-sub" style="margin-top:16px">다른 캠프와 비교하기: <a href="compare.html">${CAMP_COUNT}개 캠프 비교표</a> ·
      ${Object.values(CAMPS).filter((x) => x.slug !== c.slug).map((x) => `<a href="${x.slug}.html">${x.name}</a>`).join(" · ")}</p>
  </div>
</section>

${consultSection({ camp: c.slug })}`;

  return page({
    file: `${c.slug}.html`,
    og: siteOg(c.slug),
    // 제목·설명문이 검색 결과에서 잘리지 않게 긴 것부터 시도해 길이 안에 드는 첫 후보를 쓴다 (2026-10-02)
    title: [`${c.name} | ${c.periodShort} · ${c.target} · ${c.price}`, `${c.name} | ${c.periodShort} · ${c.price}`, `${c.name} | ${c.periodShort}`, `${c.name} | 일정·대상·참가비`].find((t) => t.length <= 46) || c.name,
    desc: [
      ...(c.descStay ? [campDescShort(c)] : []),
      `${c.periodShort}, ${c.target}, 참가비 ${c.price}. ${c.tag}. ${deadlineLine(c)}.`,
      `${c.periodShort}, ${c.target}, 참가비 ${c.price}. ${deadlineLine(c)}.`,
      `${c.name} ${c.periodShort}. 참가비 ${c.price}. ${deadlineLine(c)}.`,
      `${c.tag}. 일정·대상·참가비, ${deadlineLine(c)}.`,
    ].find((d) => d.length <= 85) || `${c.tag}.`,
    hero,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "Course",
      name: c.name,
      description: c.tag,
      provider: { "@type": "Organization", name: "러닝트래블", url: BASE_URL },
      hasCourseInstance: campRuns(c),
    },
  });
}

// ------------------------------------------------------------
// 비교 / 소개 / FAQ
// ------------------------------------------------------------

// ------------------------------------------------------------
// 과정 단가표 — 기간·비용 축 페이지의 기준 데이터
// (뉴질랜드처럼 한 캠프에 기간이 여러 개면 행을 나눠 둡니다)
// grades: 기간마다 대상 학년이 다르면 그 기간의 학년(없으면 캠프 targetGrades). ask·askNote: 상담으로 참가 여부를 보는 학년과 안내 문장.
const NZ_LONG = { grades: ["초6","중1","중2","중3","고1","고2"], ask: ["초5"] };
// ------------------------------------------------------------
const PRICE_ROWS = [
  { camp: "japan",        label: "일본 교토 2주",   won: 594,  weeks: 2, air: true },
  { camp: "malaysia",     label: "말레이시아 4주",  won: 599,  weeks: 4, air: true },
  { camp: "philippines",  label: "필리핀 클락 4주", won: 599,  weeks: 4, air: true },
  { camp: "newzealand",   label: "뉴질랜드 3주",    won: 690,  weeks: 3 },
  { camp: "newzealand",   label: "뉴질랜드 4주",    won: 810,  weeks: 4, ...NZ_LONG, askNote: "뉴질랜드 4주는 초등 6학년부터 받지만, 5학년도 상담으로 참가 여부를 확인할 수 있습니다." },
  { camp: "canada-3week", label: "캐나다 3주",      won: 890,  weeks: 3 },
  { camp: "newzealand",   label: "뉴질랜드 7주",    won: 1190, weeks: 7, ...NZ_LONG, askNote: "뉴질랜드 7주는 초등 6학년부터 받지만, 5학년도 상담으로 참가 여부를 확인할 수 있습니다." },
  { camp: "canada-7week", label: "캐나다 7주",      won: 1290, weeks: 7 },
];
const DURATIONS = [
  { slug: "2week", weeks: 2, label: "2주", note: "학기 중 부담이 가장 적은 기간입니다. 처음 보내는 집에서 많이 고릅니다." },
  { slug: "3week", weeks: 3, label: "3주", note: "겨울방학 안에 끝나는 가장 무난한 기간입니다. 문의가 제일 많습니다." },
  { slug: "4week", weeks: 4, label: "4주", note: "적응하고 나서 지내는 시간이 생기는 기간입니다. 영어 사용량이 눈에 띄게 늘어납니다." },
  { slug: "7week", weeks: 7, label: "7주", note: "한 학기의 일부를 현지에서 보냅니다. 유학을 염두에 둔 집에서 고릅니다." },
];
const BUDGETS = [
  { slug: "under-600", label: "600만원 미만", min: 0,    max: 599,  note: "항공료를 더해도 700만원 안쪽에서 정리되는 편입니다." },
  { slug: "600-800",   label: "600만~800만원", min: 600, max: 899,  note: "기간과 나라의 균형이 가장 좋은 구간입니다." },
  { slug: "800-1000",  label: "800만~1,000만원", min: 800, max: 1089, note: "스쿨링과 여행 일정이 함께 붙는 과정이 여기 있습니다." },
  { slug: "over-1000", label: "1,000만원 이상", min: 1090, max: 99999, note: "학기 단위로 다니는 장기 과정입니다." },
];
const DEPARTURES = [
  { slug: "jan-early", label: "1월 초 출발", match: (c) => /1\.3/.test(c.periodShort), note: "방학이 시작하자마자 출발합니다. 귀국 후 개학까지 시간이 남습니다." },
  { slug: "jan-mid",   label: "1월 중순 출발", match: (c) => /1\.9/.test(c.periodShort), note: "설 연휴 전에 출발해 방학 대부분을 현지에서 보냅니다." },
  { slug: "feb",       label: "2월 출발", match: (c) => /^2027\.2/.test(c.periodShort), note: "학년이 바뀌기 직전에 다녀옵니다. 새 학기 준비와 겹치지 않게 일정을 잡습니다." },
];

function campsByWeeks(w) {
  const slugs = [...new Set(PRICE_ROWS.filter((r) => r.weeks === w).map((r) => r.camp))];
  return slugs.map((s) => CAMPS[s]).filter(Boolean);
}
// 학년×기간 — 캠프 전체 학년이 아니라 그 기간 과정의 학년으로 거른다(초4 7주에 뉴질랜드 7주가 끼던 문제, 2026-10-21)
function campsByWeeksGrade(w, gkey) {
  const slugs = [...new Set(PRICE_ROWS.filter((r) => r.weeks === w && (r.grades || CAMPS[r.camp].targetGrades).includes(gkey)).map((r) => r.camp))];
  return slugs.map((s) => CAMPS[s]).filter(Boolean).map((c) => forGrades(c, [gkey]));
}
const askNotes = (w, gkey) => PRICE_ROWS.filter((r) => r.weeks === w && (r.ask || []).includes(gkey)).map((r) => r.askNote);
function campsByBudget(bd) {
  const slugs = [...new Set(PRICE_ROWS.filter((r) => r.won >= bd.min && r.won <= bd.max).map((r) => r.camp))];
  return slugs.map((s) => CAMPS[s]).filter(Boolean);
}
function moreLinks(exclude = "") {
  const d = DURATIONS.filter((x) => x.slug !== exclude).map((x) => `<a href="duration-${x.slug}.html">${x.label} 캠프</a>`).join(" · ");
  const g = BUDGETS.filter((x) => x.slug !== exclude).map((x) => `<a href="budget-${x.slug}.html">${x.label}</a>`).join(" · ");
  const s = DEPARTURES.filter((x) => x.slug !== exclude).map((x) => `<a href="depart-${x.slug}.html">${x.label}</a>`).join(" · ");
  return `
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">조건으로 찾아보기</h2>
  <p class="sec-sub">기간: ${d}</p>
  <p class="sec-sub">비용: ${g}</p>
  <p class="sec-sub">출발 시기: ${s} · <a href="calendar.html">출발·귀국일 한눈에 보기</a></p>
  <p class="sec-sub">일정표: ${Object.keys(SCHEDULES).map((k) => `<a href="schedule-${k}.html">${CAMPS[k].name} 일정</a>`).join(" · ")}</p>
</div></section>`;
}

// ── 1) 캠프별 일정표 페이지 ───────────────────────────────
function buildSchedulePage(slug) {
  const c = CAMPS[slug];
  const rows = SCHEDULES[slug];
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${c.flag} ${c.countryName} · ${c.periodShort}</p>
    <h1>${c.name} 일정표</h1>
    <p class="hero-sub">출국일부터 귀국일까지 날짜별로 무엇을 하는지 정리했습니다.</p>
    ${c.closed ? `<p class="hero-promo closed">모집 마감</p>` : ""}${!c.closed && c.seats ? `<p class="hero-promo">${c.seats.short} 추가 모집</p>` : ""}
  </div></section>`;
  const body = `
${scheduleSection(slug)}
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">일정을 볼 때 같이 보시면 좋은 것</h2>
  <ul class="check-list">
    <li>주중은 학교나 어학원 수업, 주말은 문화·여행 일정으로 나뉩니다.</li>
    <li>방과 후와 주말 자유시간은 홈스테이 가족과 보냅니다. 일정표에 없는 시간이 실제로는 가장 깁니다.</li>
    <li>현지 학교의 휴일(PA Day 등)이나 날씨로 순서가 바뀔 수 있어, 확정 일정은 출국 전 오리엔테이션에서 다시 안내드립니다.</li>
  </ul>
  <p class="sec-sub" style="margin-top:18px">
    <a href="${slug}.html"><strong>${c.name} 상세 안내</strong></a> ·
    <a href="compare.html">${CAMP_COUNT}개 캠프 비교표</a></p>
</div></section>
${moreLinks()}
${consultSection({ camp: slug })}`;
  return page({
    file: `schedule-${slug}.html`,
    title: `${c.name} 일정표 | 날짜별 전체 일정 ${c.periodShort}`,
    desc: `${c.name} 날짜별 일정. ${c.periodShort}, ${c.target}. 출국일·귀국일, 학교 수업, 주말 문화·여행 일정.`,
    hero, body,
  });
}

// ── 2) 기간별 허브 ────────────────────────────────────────
function buildDuration(d) {
  const camps = campsByWeeks(d.weeks);
  const rows = PRICE_ROWS.filter((r) => r.weeks === d.weeks);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">기간으로 고르기</p>
    <h1>${d.label} 해외캠프</h1>
    <p class="hero-sub">${d.note}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">${d.label}짜리 과정 ${rows.length}개</h2>
  <dl class="info-list" style="max-width:760px;margin:0 auto 26px">
    ${rows.map((r) => `<div><dt>${r.label}</dt><dd>${r.won.toLocaleString()}만원 <span class="dim">(${r.air ? "항공권 포함" : "항공료 별도"})</span></dd></div>`).join("")}
  </dl>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">${d.label} 과정을 고르실 때</h2>
  <p class="lead">${d.note} 같은 ${d.label}이라도 현지 학교 수업에 들어가는 스쿨링인지, 어학원 수업 중심인지에 따라 하루가 완전히 다릅니다.
  아이가 지금 필요한 것이 영어 사용량인지 현지 학교 경험인지부터 정하시면 선택이 빨라집니다.</p>
  <p class="sec-sub" style="margin-top:16px">학년별로 보기: ${GRADES.map((g) => `<a href="${g.slug}-${d.slug}.html">${g.label}</a>`).join(" · ")}</p>
</div></section>
${moreLinks(d.slug)}
${consultSection({})}`;
  return page({
    file: `duration-${d.slug}.html`,
    title: `${d.label} 해외캠프 | ${SEASON_LABEL} ${d.label} 겨울캠프 비용·일정`,
    desc: `${d.label} 해외 겨울캠프 ${rows.length}개 (${rows.map((r) => `${r.label} ${r.won.toLocaleString()}만원`).join(", ")}). ${d.note}`,
    hero, body,
  });
}

// ── 3) 학년 × 기간 ────────────────────────────────────────
function buildGradeDuration(g, d) {
  const camps = campsByWeeksGrade(d.weeks, g.key);
  const asks = askNotes(d.weeks, g.key);
  const alt = DURATIONS.filter((x) => x.slug !== d.slug)
    .map((x) => ({ d: x, camps: campsByWeeksGrade(x.weeks, g.key) }))
    .filter((x) => x.camps.length);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${g.label} · ${d.label}</p>
    <h1>${g.label} ${d.label} 캠프</h1>
    <p class="hero-sub">${camps.length ? `${SEASON_LABEL} 시즌, ${g.label} 학생이 갈 수 있는 ${d.label} 과정입니다.` : `${g.label}은 ${SEASON_LABEL} 시즌 ${d.label} 과정 대상이 아닙니다.`}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  ${camps.length ? `<h2 class="sec-title">${g.label}이 갈 수 있는 ${d.label} 과정 ${camps.length}개</h2>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>`
    : `<h2 class="sec-title">${g.label} ${d.label} 과정 안내</h2>
  <p class="lead" style="max-width:760px">${SEASON_LABEL} 시즌에는 ${g.label}이 참가할 수 있는 ${d.label} 과정이 없습니다.
  아래 다른 기간의 과정을 보시거나 상담을 남겨 주시면 다음 시즌 개설 소식과 함께 안내해 드립니다.</p>`}
  ${asks.map((t) => `<p class="sec-sub" style="margin-top:18px">${t} <a href="newzealand.html">뉴질랜드 겨울캠프 보기 →</a></p>`).join("")}
  ${alt.length ? `<h2 class="sec-title-sm" style="margin-top:34px">${g.label}이 갈 수 있는 다른 기간</h2>
  <p class="sec-sub">${alt.map((x) => `<a href="${g.slug}-${x.d.slug}.html">${x.d.label} (${x.camps.length}개)</a>`).join(" · ")}</p>` : ""}
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">더 살펴보기</h2>
  <p class="sec-sub"><a href="${g.slug}.html">${g.label} 전체 캠프</a> ·
    <a href="duration-${d.slug}.html">${d.label} 전체 과정</a> ·
    <a href="compare.html">${CAMP_COUNT}개 캠프 비교표</a></p>
</div></section>
${consultSection({ grade: g.key })}`;
  return page({
    file: `${g.slug}-${d.slug}.html`,
    title: `${g.label} ${d.label} 캠프 | ${g.label} ${d.label} 해외 겨울캠프`,
    desc: `${g.label} 학생의 ${d.label} 해외캠프. ${camps.length ? campsDesc(camps) : "이번 시즌 대상 과정과 대안 기간 안내."}`,
    hero, body,
  });
}

// ── 4) 출발 시기별 ────────────────────────────────────────
function buildDeparture(dp) {
  const camps = Object.values(CAMPS).filter(dp.match);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">출발 시기로 고르기</p>
    <h1>${dp.label} 해외캠프</h1>
    <p class="hero-sub">${dp.note}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">${dp.label} 과정 ${camps.length}개</h2>
  <dl class="info-list" style="max-width:760px;margin:0 auto 26px">
    ${camps.map((c) => `<div><dt>${c.countryName}</dt><dd>${c.period}<br><span class="dim">${c.target} · ${c.price}${c.closed ? " · 모집 마감" : c.seats ? ` · 남은 자리 ${c.seats.short}` : ""}</span></dd></div>`).join("")}
  </dl>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">출발일을 정할 때 확인할 것</h2>
  <ul class="check-list">
    <li>학교 방학식·개학일과 겹치지 않는지 먼저 확인해 주세요. 겹치면 체험학습 처리를 학교와 상의해야 합니다.</li>
    <li>여권 유효기간이 6개월 이상 남아 있어야 합니다. 만료가 가깝다면 출발 두 달 전에는 갱신을 시작하시는 편이 안전합니다.</li>
    <li>전자비자는 캠프에서 진행해 드리지만, 여권 사본 제출이 늦으면 일정이 밀립니다.</li>
    <li>항공권은 단체로 잡습니다. 개별 발권을 원하시면 미리 알려 주세요.</li>
  </ul>
</div></section>
${moreLinks(dp.slug)}
${consultSection({})}`;
  return page({
    file: `depart-${dp.slug}.html`,
    title: `${dp.label} 해외캠프 | ${SEASON_LABEL} 출발 일정`,
    desc: `${dp.label} 해외 겨울캠프 ${camps.length}개. ${camps.map((c) => `${c.countryName} ${c.periodShort}`).join(", ")}. ${dp.note}`,
    hero, body,
  });
}

// 출발·귀국일 한눈에 보기
function buildCalendar() {
  const rows = Object.values(CAMPS);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${SEASON_LABEL}</p>
    <h1>캠프 출발·귀국일 한눈에</h1>
    <p class="hero-sub">방학 일정과 겹쳐 보기 좋게 출국일과 귀국일만 모았습니다.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">${SEASON_LABEL} 전체 일정</h2>
  <dl class="info-list">
    ${rows.map((c) => `<div><dt>${c.flag} ${c.countryName}</dt><dd><strong>${c.period}</strong><br><span class="dim">${c.target} · ${c.price} · ${c.closed ? "모집 마감" : c.untilFull || `마감 ${c.deadline}`}</span></dd></div>`).join("")}
  </dl>
  <p class="sec-sub" style="margin-top:18px">날짜별 상세 일정은 각 캠프 일정표에서 보실 수 있습니다:
    ${Object.keys(SCHEDULES).map((k) => `<a href="schedule-${k}.html">${CAMPS[k].name}</a>`).join(" · ")}</p>
</div></section>
${moreLinks()}
${consultSection({})}`;
  return page({
    file: "calendar.html",
    title: `${SEASON_LABEL} 해외캠프 출발·귀국일 정리 | 방학 일정 맞추기`,
    desc: `${SEASON_LABEL} 해외캠프 ${rows.length}개의 출국일·귀국일·모집 마감일 정리. 학교 방학 일정과 맞춰 보실 수 있습니다.`,
    hero, body,
  });
}

// ── 5) 비용대별 ───────────────────────────────────────────
function buildBudget(bd) {
  const rows = PRICE_ROWS.filter((r) => r.won >= bd.min && r.won <= bd.max);
  const camps = campsByBudget(bd);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">비용으로 고르기</p>
    <h1>${bd.label} 해외캠프</h1>
    <p class="hero-sub">${bd.note}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">${bd.label} 과정 ${rows.length}개</h2>
  <dl class="info-list" style="max-width:760px;margin:0 auto 26px">
    ${rows.map((r) => `<div><dt>${r.label}</dt><dd><strong>${r.won.toLocaleString()}만원</strong> <span class="dim">· ${r.weeks}주 · ${r.air ? "항공권 포함" : "항공료 별도"}</span></dd></div>`).join("")}
  </dl>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">참가비 외에 더 드는 돈</h2>
  <ul class="check-list">
    <li>캐나다·뉴질랜드는 항공료가 가장 큽니다 (캐나다 토론토 직항 기준 250만~300만원). 일본·말레이시아·필리핀은 왕복 항공권이 참가비에 들어 있습니다.</li>
    <li>여권 발급비와 개인 용돈은 따로입니다. 3주 기준 현지화 300~500달러(일본은 70만~80만원)를 권해 드립니다.</li>
    <li>개별 출·귀국을 하시면 항공사 UM 서비스 비용이 붙습니다.</li>
    <li>참가비에는 학비·홈스테이비·현지 관리비·보험료·전자비자 진행비가 들어 있습니다.</li>
  </ul>
  <p class="sec-sub" style="margin-top:16px">과정별 포함·불포함 내역은 각 캠프 페이지에 그대로 적어 두었습니다.</p>
</div></section>
${moreLinks(bd.slug)}
${consultSection({})}`;
  return page({
    file: `budget-${bd.slug}.html`,
    title: `${bd.label} 해외캠프 | ${SEASON_LABEL} 겨울캠프 비용 비교`,
    desc: `참가비 ${bd.label} 해외 겨울캠프 ${rows.length}개 (${rows.map((r) => `${r.label} ${r.won.toLocaleString()}만원`).join(", ")}). 항공료 등 추가 비용까지 함께 안내합니다.`,
    hero, body,
  });
}

function buildCompare() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${SEASON_LABEL} Camp Comparison</p>
    <h1>${CAMP_COUNT}개 캠프, 한눈에 비교</h1>
    <p class="hero-sub">기간·대상·비용·형태를 나란히 놓고 우리 아이에게 맞는 캠프를 찾아보세요.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  ${compareTable()}
  <p class="sec-sub" style="margin-top:18px">캐나다·뉴질랜드 캠프의 항공료는 별도이며 단체 예약으로 진행합니다 (개별 발권 가능). 일본·말레이시아·필리핀 캠프는 왕복 항공권이 참가비에 포함되어 있습니다. 어떤 캠프가 맞을지 고민되시면 아이 학년·외국어 수준을 적어 상담을 남겨 주세요.</p>
</div></section>
<section class="section alt"><div class="wrap">
  <h2 class="sec-title">고르기 어려울 때 참고하세요</h2>
  <div class="fit-grid">
    <div><strong>첫 해외 경험이라면</strong><p>3주면 충분합니다. 첫 주에 적응하고, 둘째 주부터 재미를 붙이고, 셋째 주엔 아쉬워하면서 돌아옵니다.</p></div>
    <div><strong>유학 보내기 전 점검이라면</strong><p>7주를 권합니다. 한 달을 넘겨야 손님 대접이 끝나고 진짜 생활이 시작되거든요.</p></div>
    <div><strong>영어 기초가 걱정이라면</strong><p>뉴질랜드로 보내세요. 영어수업으로 시작해서 현지 수업으로 넘어가는 순서라 덜 힘들어합니다.</p></div>
    <div><strong>일본어 진로를 알아보는 중이라면</strong><p>교토 2주가 맞습니다. 중2~고2만 받는 소수 정예 과정입니다.</p></div>
    <div><strong>말하기 연습량이 우선이라면</strong><p>필리핀 클락입니다. 매일 1:1 수업 4시간입니다. 입을 여는 시간이 압도적으로 깁니다.</p></div>
    <div><strong>비용 부담을 줄이고 싶다면</strong><p>말레이시아 래플즈 캠프가 항공권 포함 599만원으로 가장 가볍습니다. 싱가포르 투어까지 묶여 있습니다.</p></div>
  </div>
</div></section>
${moreLinks()}
${consultSection()}`;
  return page({
    file: "compare.html",
    title: `해외 겨울캠프 비교 | 캐나다·뉴질랜드·일본·말레이시아·필리핀 기간·비용·대상 총정리`,
    desc: `${SEASON_LABEL} 해외캠프 ${CAMP_COUNT}종 비교표. 캐나다 스쿨링 3주(890만원)·7주(1,290만원), 뉴질랜드 3~7주(690만원~), 일본 교토 2주(594만원·항공 포함), 말레이시아·필리핀 4주(각 599만원·항공 포함). 기간·대상·숙소·마감일 한눈에.`,
    hero, body,
  });
}

function buildAbout() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Why Learning Travel</p>
    <h1>16,000명을 데리고<br>다녀온 팀이 만드는 캠프</h1>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <p class="lead">캠프를 고를 때 일정표는 사실 큰 차이가 없습니다. 차이가 나는 건 사고가 났을 때입니다.
  아이가 한밤중에 아프면 누가 몇 분 안에 오는지, 홈스테이와 갈등이 생기면 누가 중간에서 풀어주는지.
  저희는 여기에 답할 수 있느냐를 기준으로 프로그램을 짜 왔습니다. 아래가 그 답입니다.</p>
</div></section>
<section class="section alt"><div class="wrap">
  <h2 class="sec-title">러닝트래블 캠프의 운영 원칙</h2>
  <div class="fit-grid">
    <div><strong>교육기관과 직접 연결</strong><p>학교·교육청과 직접 연계된 프로그램만 운영합니다. 홈스테이도 교육기관이 검증한 가정만 배정됩니다.</p></div>
    <div><strong>인솔자 + 현지 관리자 이중 체계</strong><p>한국인 인솔자와, 현지에 상주하는 관리자가 학교와 홈스테이 양쪽을 살핍니다.</p></div>
    <div><strong>학부모 실시간 공유</strong><p>네이버 밴드에 전체 공지방과 학생별 개인방을 운영합니다. 아이의 하루가 매일 사진과 글로 도착합니다.</p></div>
    <div><strong>명문화된 원칙</strong><p>규정 위반 3단계 원칙, 단계별 환불 규정까지, 모든 원칙이 계약서에 문서로 존재합니다.</p></div>
  </div>
</div></section>
<section class="section"><div class="wrap">
  <h2 class="sec-title">캠프도, 유학도 상담합니다</h2>
  <p class="sec-sub">방학 캠프만 다녀오는 학생도, 캠프 없이 유학이나 교환학생, 대학 진학을 바로 준비하는 학생도 같은 기준으로 안내합니다.</p>
  ${sitePhotos("about")}
  <div class="fit-grid" style="margin-top:18px">
    ${STRENGTHS.map(([t, d]) => `<div><strong>${t}</strong><p>${d}</p></div>`).join("\n")}
  </div>
  <p class="sec-sub" style="margin-top:14px"><a href="index.html#programs">안내하는 프로그램 전체 보기 →</a></p>
</div></section>
${safetySection()}
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">환불 규정</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="환불 규정 표"><table class="cmp kv"><tbody>
    ${COMMON.refund.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="sec-sub" style="margin-top:14px">천재지변·항공 지연 등 주관사가 통제할 수 없는 사유는 별도 기준이 적용됩니다. 말레이시아·필리핀 캠프는 운영 규정이 일부 다를 수 있어 상담 시 함께 안내해 드립니다. 계약 전 상담에서 전문을 안내해 드립니다.</p>
</div></section>
${consultSection()}`;
  return page({
    file: "about.html",
    title: "러닝트래블 운영·안전 시스템 | 해외캠프, 무엇이 달라야 하는가",
    desc: "16,000명 이상과 함께해 온 해외캠프 운영 체계. 교육기관 직접 연계, 인솔자·현지 관리자 이중 체계, 학부모 실시간 공유, 명문화된 환불 규정.",
    hero, body,
  });
}

function buildFaq() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">FAQ</p>
    <h1>자주 묻는 질문</h1>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <div class="faq-list">
    ${COMMON.faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
  </div>
</div></section>
<section class="section alt" id="refund"><div class="wrap narrow">
  <h2 class="sec-title">환불 규정</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="환불 규정 표"><table class="cmp kv"><tbody>
    ${COMMON.refund.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="sec-sub" style="margin-top:14px">말레이시아·필리핀 캠프는 운영 규정이 일부 다를 수 있어 상담 시 함께 안내해 드립니다.</p>
</div></section>
${consultSection()}`;
  return page({
    file: "faq.html",
    title: "해외캠프 자주 묻는 질문 | 안전·홈스테이·용돈·환불 규정",
    desc: "해외캠프 학부모 FAQ — 영어 실력, 안전, 홈스테이 배정, 휴대폰 규칙, 용돈, 유학 연장, 환불 규정까지 한 페이지에.",
    hero, body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: COMMON.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });
}

// ------------------------------------------------------------
// 국가 / 연령 / 학년 페이지
// ------------------------------------------------------------
function buildCountry(ct) {
  const camps = ct.camps.map((k) => CAMPS[k]);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${camps[0].flag} ${ct.name} Camp Guide</p>
    <h1>${ct.name} 겨울캠프 안내</h1>
    <p class="hero-sub">${SEASON_LABEL} 시즌 ${ct.name} 캠프 ${camps.length}종 — 일정·비용·프로그램 총정리</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">${ct.name}에서 운영하는 캠프</h2>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">${ct.name} 캠프, 이런 점이 좋습니다</h2>
  <ul class="check-list">
    ${ct.slug === "canada" ? `
    <li>세계에서 가장 안전한 유학·캠프 국가로 꼽히는 교육 환경</li>
    <li>공립·사립학교 정규수업에 직접 참여하는 진짜 스쿨링</li>
    <li>미국 동부(뉴욕·보스턴)와 아이비리그 투어를 묶을 수 있는 유일한 지역</li>
    <li>토론토 직항으로 이동 부담이 적음</li>` : ""}
    ${ct.slug === "newzealand" ? `
    <li>한국의 겨울이 현지의 여름이라 야외활동하기 좋은 계절</li>
    <li>유학생 비율이 낮은 학교에서 현지 학생들과 깊게 어울리는 환경</li>
    <li>1월 영어캠프 + 2월 정규과정으로 기초부터 실전까지 단계적 구성</li>
    <li>3주·4주·7주 선택 + 주 단위 연장 가능한 유연함</li>` : ""}
    ${ct.slug === "japan" ? `
    <li>비행 2시간, 첫 단독 해외 경험의 부담이 가장 적은 나라</li>
    <li>천년 고도 교토에서 어학과 전통문화를 동시에</li>
    <li>일본어 전공·유학 진로를 실제로 확인해 보는 기회</li>
    <li>중2~고2 또래 소수 정예 + 인솔자 전 일정 동행</li>` : ""}
    ${ct.slug === "malaysia" ? `
    <li>영미권 캠프의 절반 수준 비용으로 캠브리지 커리큘럼 수업, 항공권까지 포함 599만원</li>
    <li>말레이시아와 싱가포르, 두 나라를 한 번의 캠프로 경험</li>
    <li>세계 치안지수 19위(싱가포르 5위), 경제특구의 안전한 환경</li>
    <li>4성급 호텔 숙소 + 한식 위주 식단으로 첫 장기 캠프의 생활 부담 최소화</li>` : ""}
    ${ct.slug === "philippines" ? `
    <li>매일 1:1 수업 4시간, 어느 캠프보다 말하기 연습량이 많은 구성</li>
    <li>대학 캠퍼스 안 기숙사 상주형, 이동 최소화로 안전과 몰입을 동시에</li>
    <li>데일카네기 리더십 아카데미 2일 과정, 영어에 발표력·자신감까지</li>
    <li>비행 4시간대, 시차 1시간, 체력 부담이 적은 첫 캠프</li>` : ""}
  </ul>
  <p class="sec-sub" style="margin-top:16px">다른 나라와 비교하기: <a href="compare.html">전체 캠프 비교표</a></p>
</div></section>
${consultSection({ camp: ct.camps[0] })}`;
  return page({
    file: `country-${ct.slug}.html`,
    title: `${ct.name} 겨울캠프·스쿨링 캠프 안내 | ${SEASON_LABEL} ${camps.every((c) => c.closed) ? "일정·비용" : camps.every((c) => c.closed || c.seats) ? "추가 모집" : "모집"}`,
    desc: ct.desc ? ct.desc.replace("{price}", camps[0].price) : `${ct.name} 해외 겨울캠프 총정리 — ${camps.map((c) => `${c.name}(${c.price})`).join(", ")}. 홈스테이·인솔자 동행·학부모 실시간 공유.`,
    hero, body,
  });
}

function buildAgeGroup(a) {
  const fits = Object.values(CAMPS).filter((c) => c.targetGrades.some((g) => a.keys.includes(g))).map((c) => forGrades(c, a.keys));
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${a.label} · ${SEASON_LABEL}</p>
    <h1>${a.label} 해외 겨울캠프</h1>
    <p class="hero-sub">${a.kw} — ${a.label}이 참가할 수 있는 캠프만 모았습니다.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">${a.label}이 참가 가능한 캠프</h2>
  <div class="camp-grid">${fits.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">${a.label} 캠프 선택 가이드</h2>
  ${a.slug === "elementary" ? `
  <p class="lead">초등학생의 첫 캠프는 기간과 관리 밀도가 핵심입니다. 3주 스쿨링(캐나다·뉴질랜드)이 표준이고,
  버디 친구와 홈스테이 가족이 붙는 구조라 영어가 서툴러도 소외되지 않습니다. 초등 4학년부터 참가할 수 있으며,
  유학을 염두에 둔 가정이라면 초5~6에 7주형으로 한 단계 올리는 흐름을 권합니다.</p>` : ""}
  ${a.slug === "middle" ? `
  <p class="lead">중학생은 캠프 효과가 가장 큰 시기입니다. 언어 흡수가 빠르면서 진로 고민이 시작되는 나이라,
  스쿨링(캐나다 7주·뉴질랜드)으로 유학 적성을 확인하거나, 교토 캠프로 제2외국어 진로를 탐색하는 선택이 모두 열려 있습니다.
  고교 진학 전 마지막 긴 방학을 어떻게 쓸지의 문제이기도 합니다.</p>` : ""}
  ${a.slug === "high" ? `
  <p class="lead">고등학생에게 방학 캠프는 시간 대비 효율이 중요합니다. 뉴질랜드 3주(초4~고2)는 짧고 굵은 영어 몰입을,
  교토 2주(중2~고2)는 일본어 진로 탐색을 제공합니다. 생기부·진로와 연결 지어 계획하면 캠프가 스펙이 아니라 방향이 됩니다.</p>` : ""}
  <p class="sec-sub" style="margin-top:16px">학년별 상세: ${GRADES.map((g) => `<a href="${g.slug}.html">${g.label}</a>`).join(" · ")}</p>
</div></section>
${consultSection()}`;
  return page({
    file: `${a.slug}.html`,
    title: `${a.label} 해외 겨울캠프 추천 | ${a.kw} — ${SEASON_LABEL} ${fits.every((c) => c.closed) ? "일정·비용" : fits.every((c) => c.closed || c.seats) ? "추가 모집" : "모집"}`,
    desc: `${a.label}이 참가할 수 있는 해외 겨울캠프 — ${fits.map((c) => c.name).join(", ")}. 인솔자 동행·홈스테이·실시간 공유.`,
    hero, body,
  });
}

function buildGrade(g) {
  const fits = Object.values(CAMPS).filter((c) => c.targetGrades.includes(g.key)).map((c) => forGrades(c, [g.key]));
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${g.label} · ${SEASON_LABEL}</p>
    <h1>${g.label} 참가 가능한<br>해외 겨울캠프</h1>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <p class="lead" style="max-width:760px">${g.label} 자녀를 둔 학부모님께 — ${SEASON_LABEL} 시즌에 ${g.label} 학생이 참가할 수 있는 캠프는 ${fits.length}개입니다.
  캠프마다 학년 기준이 달라 아래 목록에서 바로 확인하세요.</p>
  <div class="camp-grid" style="margin-top:26px">${fits.map(campCard).join("\n")}</div>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">비슷한 또래 페이지</h2>
  <p class="sec-sub">${GRADES.filter((x) => x.slug !== g.slug).map((x) => `<a href="${x.slug}.html">${x.label}</a>`).join(" · ")}</p>
  <p class="sec-sub">${g.label} 나라별로 보기: ${COUNTRIES.map((ct) => `<a href="${g.slug}-${ct.slug}.html">${g.label} ${ct.name} 캠프</a>`).join(" · ")}</p>
  <p class="sec-sub">${g.label} 기간별로 보기: ${DURATIONS.map((d) => `<a href="${g.slug}-${d.slug}.html">${g.label} ${d.label}</a>`).join(" · ")}</p>
  <p class="sec-sub">읽어보면 좋은 글: <a href="guide-first-camp-age.html">첫 해외캠프, 몇 살이 적당할까</a> · <a href="guide-duration.html">기간은 어떻게 고를까</a></p>
</div></section>
${consultSection({ grade: g.key })}`;
  return page({
    file: `${g.slug}.html`,
    title: `${g.label} 해외캠프 | ${g.label} 겨울 어학연수·스쿨링 캠프 ${fits.length}종`,
    desc: `${g.label} 학생이 참가할 수 있는 ${SEASON_LABEL} 해외캠프 — ${fits.map((c) => c.name).join(", ")}. 대상 학년·비용·기간 안내와 상담 신청.`,
    hero, body,
  });
}

// ------------------------------------------------------------
// 학년 × 국가 조합 페이지
// ------------------------------------------------------------
function buildGradeCountry(g, ct) {
  const camps = ct.camps.map((k) => CAMPS[k]).filter((c) => c.targetGrades.includes(g.key)).map((c) => forGrades(c, [g.key]));
  const otherCountries = COUNTRIES.filter((x) => x.slug !== ct.slug)
    .map((x) => ({ ct: x, camps: x.camps.map((k) => CAMPS[k]).filter((c) => c.targetGrades.includes(g.key)).map((c) => forGrades(c, [g.key])) }))
    .filter((x) => x.camps.length);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${g.label} · ${ct.name}</p>
    <h1>${g.label} ${ct.name} 캠프</h1>
    <p class="hero-sub">${camps.length ? `${SEASON_LABEL} 시즌, ${g.label} 학생이 갈 수 있는 ${ct.name} 캠프를 정리했습니다.` : `${g.label}은 ${SEASON_LABEL} 시즌 ${ct.name} 캠프 대상이 아닙니다.`}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  ${camps.length ? `
  <h2 class="sec-title">${g.label}이 참가 가능한 ${ct.name} 캠프 ${camps.length}종</h2>
  <div class="camp-grid">${camps.map(campCard).join("\n")}</div>` : `
  <h2 class="sec-title">${g.label} ${ct.name} 캠프 안내</h2>
  <p class="lead" style="max-width:760px">${SEASON_LABEL} 시즌 ${ct.name} 캠프는 ${ct.camps.map((k) => CAMPS[k].target).join(", ")}이 대상이라 ${g.label} 학생은 참가할 수 없습니다.
  ${otherCountries.length ? "같은 학년이 대상인 다른 나라 캠프는 아래에 있습니다. " : ""}상담을 남겨 주시면 다음 시즌 소식이 나오는 대로 알려 드립니다.</p>
  ${otherCountries.length ? `<h2 class="sec-title-sm" style="margin-top:30px">${g.label}이 갈 수 있는 다른 나라 캠프</h2>
  <div class="camp-grid">${otherCountries.flatMap((x) => x.camps).map(campCard).join("\n")}</div>` : ""}`}
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">더 살펴보기</h2>
  <p class="sec-sub">
    ${g.label} 전체 캠프: <a href="${g.slug}.html">${g.label} 캠프 모아보기</a> ·
    ${ct.name} 전체: <a href="country-${ct.slug}.html">${ct.name} 캠프 안내</a> ·
    <a href="compare.html">${CAMP_COUNT}개 캠프 비교표</a></p>
  <p class="sec-sub">다른 학년 × ${ct.name}: ${GRADES.filter((x) => x.slug !== g.slug).map((x) => `<a href="${x.slug}-${ct.slug}.html">${x.label}</a>`).join(" · ")}</p>
</div></section>
${consultSection({ grade: g.key, camp: camps.length ? camps[0].slug : undefined, summer: !!(camps.length && camps[0].closed && !camps[0].lateAsk) })}`;
  return page({
    file: `${g.slug}-${ct.slug}.html`,
    title: `${g.label} ${ct.name} 캠프 | ${g.label} ${ct.name} 겨울 어학연수·스쿨링`,
    desc: `${g.label} 학생의 ${ct.name} 해외캠프 — ${camps.length ? campsDesc(camps) : "이번 시즌 대상 과정과 대안 캠프 안내."} 상담 신청 가능.`,
    hero, body,
  });
}

// ------------------------------------------------------------
// 여름캠프 페이지 (2027 여름 사전 상담)
// ------------------------------------------------------------
function summerConsult(lang) {
  return consultSection({
    camp: "summer",
    lang,
    title: "여름캠프 사전 상담",
    copy: "아이 학년과 희망 국가를 남겨 주세요.<br>일정·비용이 확정되는 대로 가장 먼저 안내드립니다.",
    points: [
      "모집 시작 전 우선 안내 — 여름 시즌은 자리가 빨리 찹니다",
      "학년·외국어 수준에 맞는 국가와 기간 추천",
      "겨울캠프와 여름캠프 중 어느 시즌이 맞는지도 함께 상담",
    ],
  });
}

const SUMMER_COUNTRIES = [
  { slug: "canada", name: "캐나다", note: "여름의 캐나다는 날씨가 가장 좋은 계절입니다. 스쿨링은 현지 방학과 겹쳐 서머스쿨·액티비티 중심 프로그램으로 구성됩니다." },
  { slug: "newzealand", name: "뉴질랜드", note: "우리 여름은 뉴질랜드의 겨울 학기 중이라, 현지 학교 정규수업 참여(스쿨링)에 가장 좋은 시즌입니다." },
  { slug: "japan", name: "일본", note: "여름방학 단기 일본어 연수 수요가 가장 몰리는 시즌입니다. 교토 과정의 여름 기수를 준비하고 있습니다." },
];

function buildSummerHub() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Summer 2027 · 사전 상담</p>
    <h1>2027 여름 해외캠프,<br>미리 준비하는 분들께</h1>
    <p class="hero-sub">여름 시즌은 자리가 빨리 찹니다. 일정 확정 전에 사전 상담을 남겨두시면 모집 시작과 동시에 먼저 안내드립니다.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <p class="lead">여름 해외캠프는 방학이 짧아 2~4주 과정 중심으로 운영됩니다. 2027 여름 시즌의 국가·학교·일정은 확정 단계에 있으며,
  겨울캠프와 같은 운영 원칙(인솔자 동행, 신원조회를 거친 홈스테이, 학부모 실시간 공유)이 그대로 적용됩니다.</p>
  <h2 class="sec-title-sm" style="margin-top:26px">국가별 여름 캠프 방향</h2>
  <div class="fit-grid">
    ${SUMMER_COUNTRIES.map((s) => `<div><strong><a href="summer-${s.slug}.html">${s.name} 여름캠프</a></strong><p>${s.note}</p></div>`).join("\n")}
    <div><strong>겨울이 더 맞다면</strong><p>기간이 긴 겨울 시즌이 스쿨링에는 더 유리합니다. ${ALL_CLOSED ? `<a href="index.html#camps">${SEASON_LABEL} 캠프</a>는 모집이 마감되었고, 다음 겨울 일정은 상담 때 안내합니다.` : SEATS_ONLY ? `<a href="index.html#camps">${SEASON_LABEL} 캠프</a>는 정규 모집이 마감되었고 남은 자리만 상담으로 받습니다. 다음 겨울 일정도 상담 때 안내합니다.` : `<a href="index.html#camps">${SEASON_LABEL} 캠프</a>를 먼저 보세요.`}</p></div>
  </div>
  <h2 class="sec-title-sm" style="margin-top:34px">사전 상담을 남겨두면</h2>
  <ul class="check-list">
    <li>일정·비용 확정 즉시 가장 먼저 안내받습니다</li>
    <li>아이 학년·영어 수준에 맞는 국가와 기간을 미리 좁혀둘 수 있습니다</li>
    <li>겨울캠프와 여름캠프 중 어느 시즌이 맞는지도 함께 판단해 드립니다</li>
  </ul>
</div></section>
${summerConsult()}`;
  return page({
    file: "summer.html",
    title: "여름 해외캠프 2027 | 초등·중등 여름방학 어학연수 사전 상담",
    desc: "2027 여름방학 해외캠프 사전 상담 — 캐나다·뉴질랜드·일본 2~4주 과정 준비 중. 인솔자 동행, 홈스테이. 일정 확정 시 우선 안내.",
    hero, body,
  });
}

function buildSummerCountry(s) {
  const winterCamps = (COUNTRIES.find((c) => c.slug === s.slug)?.camps || []).map((k) => CAMPS[k]);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Summer 2027 · ${s.name}</p>
    <h1>${s.name} 여름캠프</h1>
    <p class="hero-sub">2027 여름 시즌 사전 상담 접수 중</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <p class="lead">${s.note}</p>
  <p>2027 여름 ${s.name} 과정은 일정 확정 단계입니다. 사전 상담을 남겨두시면 모집 시작과 동시에 일정·비용을 가장 먼저 안내드리고,
  아이 학년과 목적에 맞는지 함께 판단해 드립니다. 운영 방식은 겨울 시즌과 동일합니다 — 인솔자 동행, 교육기관 검증 숙소, 학부모 실시간 공유.</p>
  ${winterCamps.length ? `<h2 class="sec-title-sm" style="margin-top:30px">${winterCamps.every((c) => c.closed || c.seats) ? `${SEASON_LABEL} ${s.name} 캠프 구성도 참고해 보세요` : `겨울 시즌 ${s.name} 캠프를 먼저 볼 수도 있습니다`}</h2>
  <div class="camp-grid">${winterCamps.map(campCard).join("\n")}</div>` : ""}
  <p class="sec-sub" style="margin-top:20px">다른 나라 여름캠프: ${SUMMER_COUNTRIES.filter((x) => x.slug !== s.slug).map((x) => `<a href="summer-${x.slug}.html">${x.name}</a>`).join(" · ")} · <a href="summer.html">여름캠프 전체 안내</a></p>
</div></section>
${summerConsult(s.slug === "japan" ? "일본어" : "영어")}`;
  return page({
    file: `summer-${s.slug}.html`,
    title: `${s.name} 여름캠프 2027 | 여름방학 ${s.name} 어학연수·스쿨링 사전 상담`,
    desc: `2027 여름방학 ${s.name} 캠프 사전 상담 — ${s.note} 일정 확정 시 우선 안내.`,
    hero, body,
  });
}

// ------------------------------------------------------------
// 확장 국가 정보 가이드 (정규 모집 외 국가 — 맞춤 상담 안내)
//   '현재 정규 모집 중인 캠프' 목록은 COUNTRIES 전체에서 마감(closed) 안 된 캠프가 있는 나라로 고른다
//   (고정 목록이 말레이시아·필리핀을 빼고 있었다, 2026-11-10). 필리핀처럼 모집 중인 캠프가 있는 나라의 가이드는 그 캠프로 잇는다.
// ------------------------------------------------------------
const INFO_COUNTRIES = [
  { slug: "usa", name: "미국", flag: "🇺🇸", intro: "미국은 서머캠프의 본고장입니다. 대학 기숙사 캠프, 스포츠·STEM 특화 캠프까지 폭이 가장 넓지만, 그만큼 비용대도 높고 프로그램 편차가 큽니다.",
    points: ["보스턴·뉴욕 등 동부는 명문대 캠퍼스 투어와 묶기 좋음", "비용대는 주요국 중 최상위 (2~3주 1,000만원 이상이 보통)", "ESTA 전자여행허가 필요 — 수속은 어렵지 않음", "저희 캐나다 캠프는 뉴욕·보스턴·아이비리그 투어가 포함되어 미국 경험을 함께 얻는 구성입니다"] },
  { slug: "uk", name: "영국", flag: "🇬🇧", intro: "영국은 전통적인 보딩스쿨 서머코스가 강점입니다. 영국식 영어와 기숙사 문화를 경험할 수 있지만 비용이 높고 비행이 깁니다.",
    points: ["보딩스쿨 캠퍼스에서 숙식하는 기숙형이 표준", "예절·토론 중심의 클래식한 교육 문화", "비용은 미국과 비슷한 최상위권", "첫 캠프보다는 두 번째 이후, 또는 영국 유학을 겨냥한 가정에 적합"] },
  { slug: "australia", name: "호주", flag: "🇦🇺", intro: "호주는 뉴질랜드와 같은 남반구라 우리 겨울에 현지 학기가 시작됩니다. 스쿨링 환경이 좋고 도시 인프라가 발달해 있습니다.",
    points: ["우리 겨울 = 현지 여름~새 학년, 스쿨링에 유리한 학사일정", "시차 1~2시간으로 부모와 소통이 편함", "대도시 중심이라 뉴질랜드보다 도시적인 환경", "같은 남반구 스쿨링이라면 저희는 유학생 비율이 낮은 뉴질랜드 소도시 학교를 우선 추천합니다"] },
  { slug: "philippines", name: "필리핀", flag: "🇵🇭", intro: "필리핀은 1:1 수업 중심의 스파르타식 어학연수로 유명합니다. 비용 대비 수업량이 가장 많은 나라입니다.",
    points: ["1:1 맞춤 수업 4~6시간 — 말하기 훈련량은 최고 수준", "비용이 주요국의 절반 이하", "생활·문화 체험보다는 학습 집중형", "영어 몰입 '생활'을 원하면 영미권 홈스테이형, '훈련량'을 원하면 필리핀형 — 목적이 다릅니다"] },
  { slug: "singapore", name: "싱가포르", flag: "🇸🇬", intro: "싱가포르는 아시아에서 가장 안전한 영어권 도시국가입니다. 비행 6시간대에 치안·위생 걱정이 적어 저학년 첫 해외로 거론됩니다.",
    points: ["영어+중국어 이중언어 환경", "치안·위생 최상위, 도시 전체가 깨끗하고 안전", "국토가 작아 프로그램이 도시 탐방 중심 — 자연·스포츠형과는 결이 다름", "짧은 비행의 안전한 첫 경험이 목적이라면 일본 교토 과정도 함께 비교해 보세요"] },
];

function buildInfoCountry(ic) {
  // 정규 모집 중인 나라 — 남은 자리만 받는 과정(seats)은 EXTRA_LINES 로 따로 적는다(2026-12-11)
  const openCountries = COUNTRIES.filter((ct) => ct.camps.some((k) => !CAMPS[k].closed && !CAMPS[k].seats));
  const ownCountry = COUNTRIES.find((ct) => ct.slug === ic.slug);
  const ownOpen = ownCountry ? ownCountry.camps.filter((k) => !CAMPS[k].closed) : [];
  const ownLine = ownOpen.length
    ? `${ic.name}에서 진행하는 저희 캠프는 ${ownOpen.map((k) => `<a href="${k}.html">${CAMPS[k].name}</a>`).join(" · ")}입니다.
  그 밖의 ${ic.name} 프로그램은 시즌·학년에 따라 맞춤 상담으로 안내해 드립니다.`
    : `${ic.name} 프로그램은 시즌·학년에 따라 맞춤 상담으로 안내해 드립니다.`;
  const hero =`<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${ic.flag} Country Guide</p>
    <h1>${ic.name} 캠프·어학연수 가이드</h1>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <p class="lead">${ic.intro}</p>
  <h2 class="sec-title-sm" style="margin-top:26px">${ic.name}, 이것만은 알고 결정하세요</h2>
  <ul class="check-list">${ic.points.map((p) => `<li>${p}</li>`).join("")}</ul>
  <div class="guide-cta" style="margin-top:30px">
    <span>${eulReul(ic.name)} 포함해 아이에게 맞는 나라를 찾고 있다면</span>
    <a class="btn btn-navy" href="#consult">맞춤 상담 남기기 →</a>
  </div>
  <p class="sec-sub" style="margin-top:24px">${openCountries.length ? `현재 정규 모집 중인 캠프는 ${openCountries.map((ct) => `<a href="country-${ct.slug}.html">${ct.name}</a>`).join(" · ")}입니다.${EXTRA_LINES ? ` ${EXTRA_LINES}` : ""}` : EXTRA_LINES ? `${SEASON_LABEL} 정규 모집은 마감되었습니다. ${EXTRA_LINES}` : `${SEASON_LABEL} 정규 캠프는 모두 모집이 마감되었고, 다음 시즌 일정은 상담 때 안내합니다.`}
  ${ownLine}
  다른 나라 가이드: ${INFO_COUNTRIES.filter((x) => x.slug !== ic.slug).map((x) => `<a href="info-${x.slug}.html">${x.name}</a>`).join(" · ")}</p>
</div></section>
${consultSection()}`;
  return page({
    file: `info-${ic.slug}.html`,
    title: `${ic.name} 어학연수·캠프 가이드 | ${ic.name} 주니어 캠프 알아보기`,
    desc: `${ic.intro} 장단점, 비용감, 우리 아이에게 맞는지 판단 기준.`,
    hero, body,
  });
}

// ------------------------------------------------------------
// 가이드(칼럼)
// ------------------------------------------------------------
// ------------------------------------------------------------
// 유학 · 세인트폴 대치 아카데미
// ------------------------------------------------------------
function studyConsult(slug, preset = {}) {
  return consultSection({
    camp: slug,
    title: preset.title || "유학 상담 신청",
    copy: preset.copy || "아이 학년과 지금 상황을 남겨 주세요.<br>과정·시기·비용을 함께 정리해 안내해 드립니다.",
    points: preset.points || [
      "학년·영어 수준에 맞는 과정과 시작 시점 안내",
      "1년 총비용 견적 (항공·용돈·비자 포함 기준)",
      "캠프 먼저 다녀오는 순서도 함께 상담해 드립니다",
    ],
  });
}

function studyNav(current = "") {
  const items = [
    ["study.html", "유학 전체"],
    ["study-newzealand.html", "뉴질랜드 유학"],
    ["study-canada.html", "캐나다 관리형"],
    ["study-compare.html", "두 나라 비교"],
    ["study-cost.html", "비용"],
    ["study-process.html", "준비 절차"],
    ["study-visa.html", "비자·서류"],
    ["study-guardian.html", "현지 관리"],
    ["study-after.html", "졸업 후 진로"],
    ["study-faq.html", "자주 묻는 질문"],
    ["study-guide.html", "유학 가이드"],
    ["elc.html", "대학 토플면제"],
  ].filter(([href]) => href !== current);
  return `<p class="sec-sub" style="margin-top:18px">유학 안내 더 보기: ${items.map(([h, t]) => `<a href="${h}">${t}</a>`).join(" · ")}</p>`;
}

function stpaulNav(current = "") {
  const items = [
    ["stpaul.html", "세인트폴 대치 아카데미"],
    ["stpaul-admission.html", "입학 안내"],
    ["stpaul-curriculum.html", "수업·커리큘럼"],
    ["stpaul-tuition.html", "학비"],
    ["stpaul-college.html", "진학 실적"],
    ["stpaul-life.html", "학교생활"],
    ["stpaul-vs-abroad.html", "해외 유학과 비교"],
    ["stpaul-faq.html", "자주 묻는 질문"],
  ].filter(([href]) => href !== current);
  return `<p class="sec-sub" style="margin-top:18px">세인트폴 안내 더 보기: ${items.map(([h, t]) => `<a href="${h}">${t}</a>`).join(" · ")}</p>`;
}

function studyCard(s) {
  return `<a class="camp-card" href="${s.slug}.html">
    <span class="camp-flag">${s.flag || "🏫"} ${s.type}</span>
    <h3>${s.name}</h3>
    <p class="camp-tag">${s.tag}</p>
    <dl class="camp-meta">
      <div><dt>대상</dt><dd>${s.target.split("(")[0].trim()}</dd></div>
      <div><dt>비용</dt><dd>${s.price}</dd></div>
    </dl>
    <span class="camp-more">자세히 보기 →</span>
  </a>`;
}

function buildStudyHub() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Study Abroad</p>
    <h1>중·고등 유학,<br>세 가지 길이 있습니다</h1>
    <p class="hero-sub">뉴질랜드로, 캐나다로, 또는 나가지 않고 대치동에서.<br>같은 목표를 두고도 아이 성향과 남은 기간에 따라 답이 달라집니다.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">러닝트래블이 안내하는 3가지 길</h2>
  <p class="sec-sub">두 곳은 뉴질랜드와 캐나다, 한 곳은 서울 대치동에 있습니다. 캠프를 다녀오지 않아도 바로 시작할 수 있습니다.</p>
  <div class="camp-grid">
    ${Object.values(STUDY).map(studyCard).join("\n")}
    ${studyCard({ ...STPAUL, flag: "🏫", type: "대치동 · 전 과목 영어 수업" })}
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">먼저 정해야 할 세 가지</h2>
  <div class="fit-grid">
    <div><strong>기간 — 한 텀인가, 졸업까지인가</strong><p>뉴질랜드는 10주 한 텀부터, 캐나다는 학기 단위로 시작합니다. 처음부터 졸업을 목표로 잡을 필요는 없습니다. <a href="study-compare.html">두 나라 비교</a></p></div>
    <div><strong>예산 — 1년치가 아니라 총액으로</strong><p>참가비 외에 항공·용돈·비자가 붙습니다. 2년 또는 졸업까지의 총액을 계산해 보고 결정하세요. <a href="study-cost.html">비용 항목별 정리</a></p></div>
    <div><strong>귀국 가능성 — 열어 둘 것인가</strong><p>돌아올 수 있다고 보시면 학년 단위로 끊는 편이 깔끔합니다. <a href="study-after.html">졸업 후 진로와 귀국</a></p></div>
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">유학은 이렇게 시작합니다</h2>
  <ol class="step-list">
    <li>상담에서 학년·영어 수준·예산을 듣고 나라와 기간을 정합니다</li>
    <li>뉴질랜드는 10주 한 텀, 캐나다는 학기 단위로 바로 시작할 수 있습니다</li>
    <li>잘 맞으면 연장, 뉴질랜드는 NCEA, 캐나다는 온타리오 졸업장까지 이어집니다</li>
    <li>해외 출국이 부담스럽다면 대치동에서 전 과목 영어로 공부하는 길도 있습니다</li>
  </ol>
  <p class="sec-sub" style="margin-top:16px">캠프는 필수가 아닙니다. 미리 겪어보고 싶은 학생이라면, 뉴질랜드 유학은 <a href="newzealand.html">뉴질랜드 겨울캠프</a>와 같은 학교, 캐나다 관리형은 <a href="canada-3week.html">캐나다 3주 캠프</a>와 같은 교육청에서 진행됩니다. 준비 일정은 <a href="study-process.html">유학 준비 절차</a>에 월 단위로 정리해 두었습니다.</p>
  <p class="sec-sub" style="margin-top:10px">고3 졸업(예정)생·재수생이라면 중·고등 유학 대신 <a href="elc.html">미국·캐나다 대학 토플면제교육원</a> — 국내 6개월 과정으로 TOEFL 없이 대학에 진학하는 길을 보세요.</p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">학년별로 시작 시점의 의미가 다릅니다</h2>
  <div class="fit-grid">
    ${STUDY_GRADES.map((g) => `<div><strong><a href="${g.slug}.html">${g.label} 유학</a></strong><p>${g.lead}</p></div>`).join("\n    ")}
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">보내기 전에 점검할 것들</h2>
  <ul class="check-list">${STUDY_INFO.checklist.map((c) => `<li>${c}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:16px">현지에서 누가 어떻게 관리하는지는 <a href="study-guardian.html">관리 체계 안내</a>에, 비자와 서류는 <a href="study-visa.html">비자·서류 안내</a>에 정리해 두었습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">이런 질문을 많이 받습니다</h2>
  <div class="faq-list">
    ${STUDY_INFO.faq.slice(0, 4).map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
  <p style="margin-top:20px"><a class="btn btn-navy" href="study-faq.html">유학 질문 전체 보기 →</a>
  <a class="btn btn-line" style="margin-left:8px" href="study-guide.html">유학 가이드 읽기 →</a></p>
  ${studyNav("study.html")}
</div></section>
${studyConsult("")}`;
  return page({
    file: "study.html",
    title: "중·고등 유학 안내 | 뉴질랜드 유학·캐나다 관리형 유학·세인트폴 대치 아카데미",
    desc: "중·고등 조기유학 세 가지 길 — 뉴질랜드 Waiuku College 유학(연 3,200만원), 캐나다 나이아가라 관리형 유학(연 3,700만원), 세인트폴 대치 아카데미(대치동·전 과목 영어 수업). 비용·절차·비자·관리 체계와 학년별 안내.",
    hero, body,
  });
}

function buildStudy(key) {
  const s = STUDY[key];
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${s.flag} ${s.type}</p>
    <h1>${s.name}</h1>
    <p class="hero-sub">${s.tag}</p>
    ${promoHero(s.promo)}
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">모집 안내</h2>
  ${promoBox(s.promo)}
  <dl class="info-list">
    <div><dt>대상</dt><dd>${s.target}</dd></div>
    <div><dt>기간</dt><dd>${s.period}</dd></div>
    <div><dt>학사 일정</dt><dd>${s.terms}</dd></div>
    <div><dt>비용</dt><dd><strong>${s.price}</strong><br><span class="dim">${s.priceNote}</span></dd></div>
    <div><dt>비용에 포함</dt><dd>${s.includes}</dd></div>
    <div><dt>문의·신청</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
  </dl>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">이 과정의 하이라이트</h2>
  <ul class="check-list">${s.highlights.map((h) => `<li>${h}</li>`).join("")}</ul>
</div></section>
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">${s.school}</h2>
  <p class="lead">${s.schoolDesc}</p>
  ${sitePhotos(s.slug)}
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">유학 중 관리는 이렇게 합니다</h2>
  <ul class="safe-list">${s.manage.map((m) => `<li>${m}</li>`).join("")}</ul>
</div></section>
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">진행 절차</h2>
  <ol class="step-list">${s.procedure.map((p) => `<li>${p}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">${s.faqNote}</p>
  <p class="sec-sub" style="margin-top:10px">월 단위 준비 일정은 <a href="study-process.html">유학 준비 절차</a>에, ${key === "study-newzealand" ? "뉴질랜드 학생비자" : "캐나다 학습허가"} 요건은 <a href="study-visa.html">비자·서류 안내</a>에 정리해 두었습니다.</p>
</div></section>
<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">참가비 외에 따로 드는 비용</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="참가비 외에 따로 드는 비용 표"><table class="cmp kv"><tbody>
    ${STUDY_INFO.extraCosts.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="sec-sub" style="margin-top:14px">1년 총액 계산은 <a href="study-cost.html">유학 비용 정리</a>에서 보실 수 있습니다. 확정 견적은 상담 후 등록 시점 환율로 다시 잡아 드립니다.</p>
</div></section>
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title-sm">유학이 아직 망설여진다면</h2>
  <p>${key === "study-newzealand"
    ? `같은 학교에서 진행하는 <a href="newzealand.html"><strong>뉴질랜드 겨울캠프</strong></a>(3~7주)로 먼저 겪어보는 방법도 있습니다. 유학에 꼭 필요한 과정은 아닙니다. 캠프 후 현지에서 바로 텀 단위 연장도 가능합니다.`
    : `같은 교육청에서 진행하는 <a href="canada-3week.html"><strong>캐나다 3주 겨울캠프</strong></a>로 먼저 겪어보는 방법도 있습니다. 유학에 꼭 필요한 과정은 아니며, 바로 시작하는 것도 가능합니다.`}</p>
  <p style="margin-top:14px">해외로 나가는 것 자체가 부담이라면 <a href="stpaul.html">세인트폴 대치 아카데미</a>처럼 국내에서 전 과목 영어로 공부하는 길도 있습니다. <a href="stpaul-vs-abroad.html">항목별 비교</a></p>
  <p class="sec-sub" style="margin-top:16px">학년별 안내: ${STUDY_GRADES.map((g) => `<a href="${g.slug}.html">${g.key}</a>`).join(" · ")}</p>
  <p class="sec-sub" style="margin-top:10px">다른 과정: ${Object.values(STUDY).filter((x) => x.slug !== s.slug).map((x) => `<a href="${x.slug}.html">${x.name}</a>`).join(" · ")} · <a href="study-compare.html">두 나라 비교표</a> · <a href="study.html">유학 전체 안내</a></p>
</div></section>
${studyConsult(s.slug, { title: `${s.name} 상담 신청` })}`;
  return page({
    file: `${s.slug}.html`,
    og: siteOg(s.slug),
    title: `${s.name} | ${s.school} — ${s.price} · ${s.target.split("(")[0].trim()}`,
    desc: `${s.tag}. ${s.period}. ${s.price}, ${s.school}. 관리 체계·비용·절차 안내와 상담 신청.`,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "Service", name: s.name, provider: { "@type": "Organization", name: "러닝트래블" } },
  });
}

function buildStPaul() {
  const s = STPAUL;
  const d = STPAUL_DETAIL;
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">🏫 서울 대치동 · 전 과목 영어 수업</p>
    <h1>${s.name}</h1>
    <p class="hero-sub">${s.tag}</p>
    ${promoHero(s.promo)}
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">한눈에 보기</h2>
  ${promoBox(s.promo)}
  <dl class="info-list">
    ${s.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
    <div><dt>모집</dt><dd>${s.target}</dd></div>
    <div><dt>학기 시작</dt><dd>${s.intake}</dd></div>
    <div><dt>학비</dt><dd><strong>${s.price}</strong><br><span class="dim">${s.priceNote}</span></dd></div>
    <div><dt>문의·신청</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
  </dl>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">어떤 학교인가요</h2>
  <p class="lead">${s.name}는 미국 Saint Paul American School System(SPASS)이 운영하는 서울 캠퍼스입니다.
  미네소타 본교를 비롯해 베이징·파리 등 8개 캠퍼스가 같은 학사 기준으로 운영되고, 서울 캠퍼스도 같은 기준으로
  전 과목을 영어로 수업합니다. 학교 안내에 따르면 Common Core(영어·수학)·NGSS(과학) 표준을 따릅니다.</p>
  <p style="margin-top:14px">해외로 나가지 않고 전 과목을 영어로 공부한다는 점이 핵심입니다. 아이는 집에서 통학하고, 부모는 매일 얼굴을 보면서
  진로만 미국 쪽으로 돌리는 구조입니다. 대신 <strong>국내 학력이 인정되지 않는 미인가 과정</strong>이라는 점은 입학 전에 반드시 짚고 가야 합니다.</p>
  <div class="two-col" style="margin-top:24px">
    <div>
      <h3 class="sec-title-sm">이런 학생에게 맞습니다</h3>
      <ul class="check-list">
        <li>해외 대학 진학을 목표로 두고 있는 학생</li>
        <li>유학은 아직 이르지만 영어로 수업을 듣고 싶은 학생</li>
        <li>질문과 토론이 많은, 한국 교실이 답답한 학생</li>
        <li>부모가 곁에서 사춘기를 지켜보고 싶은 가정</li>
      </ul>
    </div>
    <div>
      <h3 class="sec-title-sm">이런 경우는 다시 생각해 보세요</h3>
      <ul class="check-list">
        <li>국내 대학 진학이 1순위인 경우 (검정고시 경로를 거쳐야 합니다)</li>
        <li>영어로 수업을 따라갈 준비가 아직 안 된 경우</li>
        <li>영어를 생활 언어로 만드는 것이 목표인 경우 — 그건 <a href="study.html">해외 유학</a> 쪽입니다</li>
      </ul>
    </div>
  </div>
</div></section>

<section class="section"><div class="wrap">
  <h2 class="sec-title">자세히 보기</h2>
  <div class="camp-grid">
    <a class="camp-card" href="stpaul-admission.html"><span class="camp-flag">📝 입학</span><h3>입학 안내</h3><p class="camp-tag">모집 일정, 입학 테스트, 제출 서류, 학년 배정까지</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="stpaul-curriculum.html"><span class="camp-flag">📚 수업</span><h3>커리큘럼 · AP</h3><p class="camp-tag">8~12학년 과목 구성, AP, 제2외국어, MAP 진단</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="stpaul-tuition.html"><span class="camp-flag">💳 비용</span><h3>학비 안내</h3><p class="camp-tag">연간 학비와 해외 유학과의 비용 비교</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="stpaul-college.html"><span class="camp-flag">🎓 진학</span><h3>진학 실적 · 상담</h3><p class="camp-tag">합격 실적과 College Counselor 상담 체계</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="stpaul-life.html"><span class="camp-flag">🏫 생활</span><h3>학교생활</h3><p class="camp-tag">하루 일과, 클럽, 통학과 학사, 학교 분위기</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="stpaul-vs-abroad.html"><span class="camp-flag">⚖️ 비교</span><h3>해외 유학과 비교</h3><p class="camp-tag">비용·생활·학력·되돌릴 여지를 표로</p><span class="camp-more">자세히 보기 →</span></a>
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">하루는 이렇게 흘러갑니다</h2>
  <p>${s.daily}</p>
  <p style="margin-top:10px"><strong>클럽 활동</strong> · ${s.clubs}</p>
  <p style="margin-top:8px"><strong>진학 지원</strong> · ${s.counseling}</p>
  <p style="margin-top:8px"><strong>학습 진단</strong> · ${d.curriculum.map}</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">진학 실적</h2>
  <ul class="check-list">${s.results.map((r) => `<li>${r}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">학교 발표 기준이며 연도별로 달라집니다. 최근 실적은 <a href="stpaul-college.html">진학 안내</a>에서 함께 보실 수 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">입학 전 꼭 확인하세요</h2>
  <p>${s.notice}</p>
  ${stpaulNav("stpaul.html")}
  <p class="sec-sub" style="margin-top:10px">해외 유학과 비교해 보기: <a href="study-canada.html">캐나다 관리형 유학</a> · <a href="study-newzealand.html">뉴질랜드 중·고등 유학</a> · <a href="study.html">유학 전체 안내</a></p>
</div></section>
${studyConsult(s.slug, { title: "세인트폴 대치 아카데미 상담", copy: "학년과 현재 영어 수준, 희망 진학 방향을 남겨 주세요.<br>입학 시기와 준비할 것을 정리해 안내해 드립니다.", points: ["학년 배정과 입학 테스트 안내", "학비 외 실제로 드는 비용 정리", "해외 유학과 비교해 함께 상담 가능"] })}`;
  return page({
    file: "stpaul.html",
    title: `세인트폴 대치 아카데미 | 대치동 전 과목 영어 수업 — 학비·모집·진학 실적`,
    desc: `유학 없이 대치동에서 전 과목 영어 수업, SPASS 서울 캠퍼스, 8~12학년 과정, 전교 95명 소수정예, AP 15과목 이상, 존스홉킨스·UC버클리 등 진학 실적. 학비 연 2,920만원, 8월·1월 학기 모집. 입학 절차와 상담 안내.`,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "School", name: s.name, address: { "@type": "PostalAddress", addressLocality: "서울 강남구 대치동" } },
  });
}

// ------------------------------------------------------------
// 미국·캐나다 대학 토플면제교육원 (ELC)
// ------------------------------------------------------------
function buildElc() {
  const s = ELC;
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">🎓 국내 6개월 과정 · 미국·캐나다 대학 진학</p>
    <h1>${s.name}</h1>
    <p class="hero-sub">${s.tag}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">한눈에 보기</h2>
  <dl class="info-list">
    <div><dt>기관</dt><dd>${s.engName} — 2011년 서울 설립 공인 ESL 교육기관</dd></div>
    <div><dt>과정</dt><dd>국내 6개월 공인 ESL + 국내대학 교양과목 이수 → 미국·캐나다 파트너 대학 진학</dd></div>
    <div><dt>지원 자격</dt><dd>${s.target}</dd></div>
    <div><dt>모집</dt><dd>2027학년도 신·편입생 수시모집(겨울학기) · 45명 선착순</dd></div>
    <div><dt>위치</dt><dd>${s.location}</dd></div>
    <div><dt>비용</dt><dd>${s.price} · 대학별 연간 유학 비용은 아래 표 참고</dd></div>
    <div><dt>문의·신청</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
  </dl>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">어떤 과정인가요</h2>
  <p class="lead">${s.intro}</p>
  <p style="margin-top:14px">보통은 TOEFL 점수부터 만들고 유학을 떠나는데, 이 과정은 순서가 반대입니다. <strong>한국에서 6개월 동안 대학 수업을 따라갈 영어를 먼저 만들고</strong>,
  미국 대학이 학점으로 인정하는 국내대학 교양과목까지 채운 뒤에 나갑니다. 시험 점수 없이 지원이 되는 이유가 여기에 있고, 현지에서 어학연수로 쓰는 시간과 돈도 그만큼 줄어듭니다.</p>
  <p style="margin-top:12px">미국 대학에 바로 지원하려면 보통 iBT TOEFL 79점 이상, SAT 1,100점 이상, 고교 내신 4등급 이상을 요구합니다(설명회 자료 기준). 이 과정은 그 세 가지를 국내 6개월 ESL 과정 이수와 국내대학 교양 15~24학점으로 대신합니다. 수업은 주 30시간, 원어민 교수진의 소규모 수업입니다.</p>
  <ul class="check-list" style="margin-top:20px">${s.points.map((p) => `<li>${p}</li>`).join("")}</ul>
  ${elcPhotos("elc")}
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">처음이라면 이 순서로 보세요</h2>
  <p class="sec-sub">과정은 네 단계로 끝납니다. 국내에서 세 단계, 그다음이 출국입니다.</p>
  <ol class="step-list">${ELC_SUNY.program.map((x) => `<li>${x}</li>`).join("")}</ol>
  <h3 class="sec-title-sm" style="margin-top:28px">출국 뒤에도 이어집니다</h3>
  <ol class="step-list">${ELC_SUNY.oneStop.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">DET·교양학점·입학보장·In-State 같은 말이 낯설면 <a href="elc-glossary.html">용어 풀이</a>를 먼저 읽고 오시면 아래 표가 훨씬 쉽게 읽힙니다.</p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">주제별로 자세히 보기</h2>
  <div class="camp-grid">
    <a class="camp-card" href="elc-partners.html"><span class="camp-flag">🏫 파트너 대학</span><h3>토플면제 파트너 대학 9곳</h3><p class="camp-tag">미국 8곳·캐나다 1곳 — 설립·규모·전공·비용을 한 장에, 그리고 이 과정을 고르는 다섯 가지 이유</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-suny.html"><span class="camp-flag">🗽 뉴욕주립대</span><h3>SUNY 진학 가이드</h3><p class="camp-tag">오스위고 입학보장, 스토니브룩·빙엄턴·버팔로·올버니 조건 비교와 편입 경로</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-uc-transfer.html"><span class="camp-flag">🌉 UC 편입</span><h3>UCLA·UC버클리 편입 경로</h3><p class="camp-tag">산타모니카·디앤자·디아블로밸리 컬리지 2년 → UC·CSU 편입</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-texas.html"><span class="camp-flag">🤠 텍사스</span><h3>텍사스 주립대 5곳</h3><p class="camp-tag">ETAMU·UNT·UTSA·휴스턴·텍사스주립대, In-State 학비와 DFW 픽업</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-settlement.html"><span class="camp-flag">✈️ 정착</span><h3>현지 도착·정착 서비스</h3><p class="camp-tag">공항 픽업부터 기숙사·은행·장보기까지, 학교별 진행 순서</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-scholarship.html"><span class="camp-flag">💰 비용</span><h3>장학금·비용 절감</h3><p class="camp-tag">UCO $64,000 사례, In-State 학비, CLEP·온라인 학기, 20개 대학 비용 순위</p><span class="camp-more">자세히 보기 →</span></a>
    <a class="camp-card" href="elc-glossary.html"><span class="camp-flag">📖 용어</span><h3>용어 풀이</h3><p class="camp-tag">DET·교양학점·입학보장·TAG·PGWP — 처음 보는 분 기준으로</p><span class="camp-more">자세히 보기 →</span></a>
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">2027 겨울학기 모집 개요</h2>
  <dl class="info-list">
    ${s.schedule.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
  </dl>
  <h3 class="sec-title-sm" style="margin-top:28px">전형은 연 4회 있습니다</h3>
  <p class="sec-sub">겨울학기를 놓쳐도 3월·7월·9월에 다시 시작할 수 있습니다. 어느 전형이든 6개월 과정 후 바로 다음 학기에 출발합니다.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="전형별 개강·출발 시기 표"><table class="cmp" style="min-width:560px">
    <thead><tr><th>전형</th><th>입학식·개강</th><th>수강 기간</th><th>미국·캐나다 출발</th></tr></thead>
    <tbody>${s.intakes.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join("")}</tbody>
  </table></div>
  <h3 class="sec-title-sm" style="margin-top:28px">지원 서류</h3>
  <ul class="check-list">${s.applyDocs.map((d) => `<li>${d}</li>`).join("")}</ul>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">입학 전형은 이렇게 진행됩니다</h2>
  <ol class="step-list">${s.admission.map((a) => `<li>${a}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">공인 영어 성적이 없어도 지원할 수 있습니다. 심층면접은 원어민 면접관과 한국 교수님이 함께 진행하며, 한국어로 면접을 볼 수 있습니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">6개월 교육과정</h2>
  <dl class="info-list">
    <div><dt>하루 일과</dt><dd>${s.curriculum.daily}</dd></div>
    <div><dt>수업 구조</dt><dd>${s.curriculum.structure}</dd></div>
    <div><dt>반 편성</dt><dd>${s.curriculum.levels}</dd></div>
    <div><dt>TOEFL 면제 요건</dt><dd>${s.curriculum.waiver}</dd></div>
    <div><dt>교양 이수 요건</dt><dd>${s.curriculum.gpa}</dd></div>
  </dl>
  <p class="sec-sub" style="margin-top:14px">TESOL 석사 등 원어민 교수진이 듣기·말하기(L/S)와 읽기·쓰기(R/W)를 나눠 맡아, 미국 대학 부설 어학원과 같은 방식으로 수업합니다.</p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">진학 로드맵 — 세 가지 트랙</h2>
  <p class="sec-sub">6개월 과정을 마친 뒤 학생의 성적·전공·예산에 따라 트랙을 정합니다.</p>
  <div class="fit-grid">
    ${s.tracks.map(([k, v]) => `<div><strong>${k}</strong><p>${v}</p></div>`).join("\n    ")}
  </div>
  <p class="sec-sub" style="margin-top:16px">${s.clep}</p>
  <p class="sec-sub" style="margin-top:10px">트랙별 자세한 안내: <a href="elc-suny.html">SUNY 진학 가이드(명문대 패스웨이)</a> · <a href="elc-uc-transfer.html">UC 편입 경로</a> · <a href="elc-scholarship.html">장학금 트랙·비용 절감</a></p>
</div></section>

<section class="section" id="univs"><div class="wrap">
  <h2 class="sec-title">대학별 입학 요건 · 연간 예상 유학 비용</h2>
  <p class="sec-sub">대학명을 누르면 학교별 안내 페이지로 이동합니다.</p>
  <p class="table-hint">← 옆으로 밀어서 보세요 →</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="대학별 입학 요건·연간 예상 비용 표"><table class="cmp">
    <thead><tr><th>대학명</th><th>공인영어</th><th>대학교양</th><th>내신</th><th>학비</th><th>기숙사·식비</th><th>연간 합계</th></tr></thead>
    <tbody>${s.universities.map((u) => `<tr><th><a href="${u.slug}.html">${u.name}</a></th><td>${u.english}</td><td>${u.credits}</td><td>${hsCell(u)}</td><td>${u.tuition}</td><td>${u.room}</td><td><strong>${u.total}</strong></td></tr>`).join("\n    ")}</tbody>
  </table></div>
  <ul class="check-list" style="margin-top:20px">${s.universityNotes.map((n) => `<li>${n}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">묶어서 보기: <a href="elc-texas.html">텍사스 주립대 5곳</a> · <a href="elc-suny.html">뉴욕주립대 SUNY</a> · <a href="elc-uc-transfer.html">UC 편입 컬리지 3곳</a> · 비용 순위는 <a href="elc-scholarship.html">장학금·비용 절감</a></p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">내 상황에서 보면 어떤 과정인가요</h2>
  <p class="sec-sub">같은 과정이라도 지금 어디에 서 있느냐에 따라 따져볼 것이 다릅니다. 상황별로 나눠 정리했습니다.</p>
  <div class="camp-grid">
    ${ELC_AUDIENCES.map((a) => `<a class="camp-card" href="${a.slug}.html"><span class="camp-flag">🎓 ${a.label}</span><h3>${a.kicker}</h3><p class="camp-tag">${a.tag}</p><span class="camp-more">자세히 보기 →</span></a>`).join("\n    ")}
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">현지 도착 첫날부터 정착까지</h2>
  <p class="lead">${s.settlement.intro}</p>
  <ol class="step-list" style="margin-top:18px">${s.settlement.steps.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:16px">${s.settlement.result}</p>
  <p class="sec-sub" style="margin-top:10px">학교별 진행 순서(${ELC_SETTLEMENT.map((x) => `<a href="${x.slug}.html">${x.name.split(" (")[0]}</a>`).join(" · ")})는 <a href="elc-settlement.html">현지 도착·정착 서비스</a>에 정리했습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">${s.warmup.title}</h2>
  <dl class="info-list">
    <div><dt>기간</dt><dd>${s.warmup.period}</dd></div>
    <div><dt>대상</dt><dd>${s.warmup.target}</dd></div>
  </dl>
  <ul class="check-list" style="margin-top:18px">${s.warmup.points.map((p) => `<li>${p}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">일찍 합격해 두면 정식 개강 전 토요일 과정으로 영어 워밍업과 교양학점 선이수를 시작할 수 있습니다. 아직 등록 전이라면 상담 때 무료 체험 수업 날짜를 잡아 드립니다.</p>
</div></section>
${elcWebinars()}

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title-sm">자주 묻는 질문</h2>
  <div class="faq-list">
    ${s.faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">신청 전 확인하세요</h2>
  <p>${s.notice}</p>
  ${elcNav("elc.html")}
  <p class="sec-sub" style="margin-top:10px">아직 중·고등학생이라면 이 과정보다 앞 단계가 맞습니다. <a href="study.html">중·고등 유학 안내</a>와 <a href="stpaul.html">세인트폴 대치 아카데미</a>를 먼저 보세요.</p>
</div></section>
${studyConsult(s.slug, {
    title: "미국·캐나다 대학 토플면제교육원 상담",
    copy: "학생의 현재 상황(졸업 연도·검정고시·대학 재학 여부)과 희망 전공을 남겨 주세요.<br>지원 자격과 전형 일정, 비용을 정리해 안내해 드립니다.",
    points: ["모집 45명 선착순 — 마감 전 상담을 권합니다", "영어 성적이 없어도 지원 가능 여부 확인", "대학별 비용·장학금 절감 방법까지 함께 안내"],
  })}`;
  return page({
    file: "elc.html",
    og: elcOg("elc"),
    title: `토플 없이 미국 대학 진학 | 미국·캐나다 대학 토플면제교육원 2027 모집`,
    desc: `국내 6개월 공인 ESL 과정으로 TOEFL·SAT·내신 없이 미국·캐나다 대학 진학. 텍사스·뉴욕·캘리포니아 주립대, UCLA·UC버클리 편입 트랙, 캐나다 세네카까지 20개 대학. 고3 졸업생·재수생·검정고시생 대상, 2027년 1월 개강 45명 선착순.`,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "Service", name: s.name, provider: { "@type": "Organization", name: "러닝트래블" } },
  });
}

// ------------------------------------------------------------
// 토플면제교육원 — 대학별·대상별 페이지
// ------------------------------------------------------------
function elcNav(current = "") {
  const items = [
    ["elc.html", "과정 전체 안내"],
    ...ELC_AUDIENCES.map((a) => [`${a.slug}.html`, `${a.label} 안내`]),
    ["elc.html#univs", "대학 20곳 비교표"],
    ["elc-partners.html", "파트너 대학 9곳"],
    ["elc-suny.html", "SUNY 진학 가이드"],
    ["elc-uc-transfer.html", "UC 편입 경로"],
    ["elc-texas.html", "텍사스 주립대"],
    ["elc-settlement.html", "현지 정착 서비스"],
    ["elc-scholarship.html", "장학금·비용 절감"],
    ["elc-glossary.html", "용어 풀이"],
  ].filter(([href]) => href !== current);
  return `<p class="sec-sub" style="margin-top:18px">토플면제교육원 더 보기: ${items.map(([h, t]) => `<a href="${h}">${t}</a>`).join(" · ")}</p>`;
}

function elcConsult(preset = {}) {
  return studyConsult("elc", {
    title: preset.title || "미국·캐나다 대학 토플면제교육원 상담",
    copy: preset.copy || "학생의 현재 상황과 희망 전공을 남겨 주세요.<br>지원 자격과 전형 일정, 비용을 정리해 안내해 드립니다.",
    points: preset.points || ["모집 45명 선착순 — 마감 전 상담을 권합니다", "영어 성적이 없어도 지원 가능 여부 확인", "대학별 비용·장학금 절감 방법까지 함께 안내"],
  });
}

// 대학 개별 페이지 — 표의 한 줄을 검색 키워드가 붙는 한 장으로
// 내신 칸 — hsWaive 학교(UTSA)는 '5.9등급 이상 · 교양 충족 시 면제'
const hsCell = (u) => (u.hsWaive ? `${u.hs} 이상 · 교양 충족 시 면제` : u.hs);

// 텍사스 대학 웨비나 — 날짜(ends)가 지나면 빌드가 빼고, 올라간 페이지는 data-promo-until 로 지운다
function elcWebinars(slug) {
  const list = (ELC.webinars || []).filter((w) => w.ends >= todayKst() && (!slug || w.slug === slug));
  if (!list.length) return "";
  return `<section class="section" data-promo-until="${list[list.length - 1].ends}"><div class="wrap narrow">
  <h2 class="sec-title">한국어로 듣는 미국 텍사스 대학 웨비나</h2>
  <p class="sec-sub">대학 교수가 직접 학교와 전공, 입학과 현지 취업을 설명하는 온라인 설명회입니다. 참가 신청은 아래 상담 양식에 '웨비나 참가'라고 남겨 주시면 신청 방법을 안내해 드립니다.</p>
  ${list.map((w) => `<div class="promo-box" data-promo-until="${w.ends}" style="margin-top:16px">
    <p><strong>${w.title}</strong> — <a href="${w.slug}.html">${w.univ}</a></p>
    <dl class="info-list"><div><dt>일시</dt><dd>${w.date}</dd></div><div><dt>초청 연사</dt><dd>${w.speaker}</dd></div></dl>
    <ul class="check-list" style="margin-top:12px">${w.topics.map((t) => `<li>${t}</li>`).join("")}</ul>
  </div>`).join("\n  ")}
</div></section>`;
}

function buildElcUniv(u) {
  const groupText = {
    waiver4: `이 학교는 별도 영어 시험이 필요 없는 <strong>공인영어 면제 대학</strong>입니다. ELC 6개월 과정에서 각 단계 평균 B(80점) 이상을 만들면 그 자체로 영어 요건이 끝나고, 국내대학 교양 ${u.credits}을 채우면 지원 준비가 완성됩니다. ${u.hs === "면제" ? "고교 내신은 보지 않습니다." : `고교 내신은 ${u.hs} 이상인지 확인합니다.`}`,
    cc: `커뮤니티컬리지는 4년제의 1·2학년 과정을 대신하는 학교입니다. ELC 수료로 공인영어가 면제된 상태로 입학한 뒤, 2년간 GPA와 이수 과목을 만들어 UC·CSU 계열 4년제로 편입하는 것이 기본 그림입니다. ELC의 UC/CSU 편입준비반이 GPA 관리·에세이·비교과 활동·TAG(편입보장) 전략까지 함께 잡습니다. ${u.hs === "면제" ? "고교 내신은 보지 않습니다." : `고교 내신은 ${u.hs} 이상을 확인합니다.`}`,
    det: `이 학교는 ELC 수료에 더해 <strong>DET(듀오링고 영어 시험) ${u.english.replace("DET ", "")}점</strong>이 필요합니다. 명문대 패스웨이반에서 6개월 ESL 과정과 DET 준비를 병행하고, 점수를 만들면 ${u.hs === "면제" ? "고교 내신 없이" : u.hsWaive ? `고교 내신 ${u.hs} 이상이거나 교양 기준을 채운 상태로` : `내신 ${u.hs} 확인을 거쳐`} 지원합니다. 국내대학 교양은 ${u.credits}이 기준입니다.`,
  }[u.group];
  const groupLabel = { waiver4: "공인영어 면제 대학", cc: "UC 편입 커뮤니티컬리지", det: "DET 명문대 패스웨이" }[u.group];
  const siblings = ELC.universities.filter((x) => x.group === u.group && x.slug !== u.slug);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">🎓 ${u.city} · ${u.kind}</p>
    <h1>${u.name}</h1>
    <p class="hero-sub">${u.tag} — 미국·캐나다 대학 토플면제교육원 진학처</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">입학 요건 · 연간 예상 비용</h2>
  <dl class="info-list">
    <div><dt>학교 형태</dt><dd>${u.kind} (${u.city})</dd></div>
    <div><dt>공인영어</dt><dd>${u.english === "면제" ? "면제 — ELC 6개월 공인 ESL 과정 이수로 대체" : `${u.english} (듀오링고 영어 시험 기준 점수)`}</dd></div>
    <div><dt>국내대학 교양</dt><dd>${u.credits} (미국 대학 인정 교양학점 기준)</dd></div>
    <div><dt>고교 내신</dt><dd>${u.hs === "면제" ? "면제 — 내신 제출 없이 지원" : u.hsWaive ? `${u.hs} 이상 — 국내 교양 ${u.credits}을 채우면 내신 면제` : `${u.hs} 이상 확인`}</dd></div>
    <div><dt>연간 학비</dt><dd>${u.tuition}</dd></div>
    <div><dt>기숙사·식비</dt><dd>${u.room}</dd></div>
    <div><dt>연간 합계</dt><dd><strong>${u.total}</strong> <span class="dim">(생활비·보험·항공·비자 별도, 2026~2027학년도 기준)</span></dd></div>
    <div><dt>문의·신청</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
  </dl>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">어떤 학교인가요</h2>
  <p class="lead">${u.blurb}</p>
  <p style="margin-top:14px">${groupText}</p>
  ${elcPhotos(u.slug)}
</div></section>
${elcUnivDetail(u)}
${elcWebinars(u.slug)}
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">이 학교까지 가는 순서</h2>
  <ol class="step-list">
    <li>토플면제교육원 지원 — 서류(생기부·자기소개서) + 자체 영어테스트·면접 (공인 영어 성적 불필요)</li>
    <li>국내 6개월 공인 ESL 과정 + 국내대학 교양과목 이수 (${u.credits})</li>
    ${u.group === "det" ? `<li>명문대 패스웨이반에서 DET ${u.english.replace("DET ", "")}점 취득</li>` : `<li>각 단계 평균 B(80점) 이상으로 공인영어 면제 확정</li>`}
    <li>대학 지원·입학 수속 대행 → 합격 후 출국</li>
    <li>현지 도착 후 공항 픽업·기숙사 입실·계좌 개설 등 정착 지원</li>
  </ol>
  <p class="sec-sub" style="margin-top:14px">전형은 연 4회(1·3·7·9월 개강)이며, 어느 전형이든 6개월 뒤 바로 다음 학기에 출발합니다. 일정은 <a href="elc.html">과정 전체 안내</a>에 정리되어 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">같은 유형의 다른 학교</h2>
  <p class="sec-sub">${groupLabel}: ${siblings.map((x) => `<a href="${x.slug}.html">${x.name.split(" (")[0]}</a>`).join(" · ")}</p>
  ${elcNav(`${u.slug}.html`)}
</div></section>
${elcConsult({ title: `${u.name.split(" (")[0]} 진학 상담`, copy: "학생의 현재 상황(졸업 연도·재학 여부)과 희망 전공을 남겨 주세요.<br>이 학교 기준의 요건 충족 방법과 비용을 안내해 드립니다." })}`;
  return page({
    file: `${u.slug}.html`,
    og: elcOg(u.slug),
    title: `${u.name.replace(" (", "(")} 입학 조건·연간 ${u.total} | ${u.english === "면제" ? (u.city.startsWith("캐나다") ? "토플 없이 캐나다 대학" : "토플 없이 미국 대학") : `${u.english} 토플면제 진학`}`,
    desc: `${u.city} ${u.kind} ${u.name.split(" (")[0]} — 공인영어 ${u.english}, 국내 교양 ${u.credits}, 내신 ${hsCell(u)}. 연간 예상 비용 ${u.total}(학비+기숙사·식비). 국내 6개월 ESL 과정으로 준비하는 진학 경로와 상담 안내.`,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "Service", name: `${u.name} 진학 안내`, provider: { "@type": "Organization", name: "러닝트래블" } },
  });
}

// 대상별 페이지 — 고3·재수생·검정고시·대학생
function buildElcAudience(a) {
  const others = ELC_AUDIENCES.filter((x) => x.slug !== a.slug);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">🎓 ${a.kicker}</p>
    <h1>${a.h1}</h1>
    <p class="hero-sub">${a.tag}</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow">
  ${a.lead.map((p, i) => `<p class="${i === 0 ? "lead" : ""}" ${i > 0 ? 'style="margin-top:14px"' : ""}>${p}</p>`).join("\n  ")}
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">${a.label} 기준으로 정리하면</h2>
  <ul class="check-list">${a.points.map((p) => `<li>${p}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:16px"><strong>미리 확인할 것</strong> — ${a.caution}</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">과정 개요</h2>
  <dl class="info-list">
    <div><dt>과정</dt><dd>국내 6개월 공인 ESL + 국내대학 교양과목 → 미국·캐나다 파트너 대학 진학</dd></div>
    <div><dt>전형</dt><dd>연 4회 (1·3·7·9월 개강) · 서류 50% + 영어테스트·면접 50%</dd></div>
    <div><dt>진학처</dt><dd>텍사스·뉴욕·캘리포니아 주립대, UC 편입 컬리지, 캐나다 세네카 등 <a href="elc.html#univs">20개교 비교표</a></dd></div>
    <div><dt>비용</dt><dd>교육원 학비는 상담 안내 · 대학 연간 비용은 학비+기숙사 기준 $27,000~60,000</dd></div>
  </dl>
  <p class="sec-sub" style="margin-top:14px">전형 절차·교육과정·트랙은 <a href="elc.html">과정 전체 안내</a>에 정리되어 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">다른 상황이라면</h2>
  <p class="sec-sub">${others.map((x) => `<a href="${x.slug}.html">${x.label} 안내</a>`).join(" · ")}</p>
  ${elcNav(`${a.slug}.html`)}
</div></section>
${elcConsult({ title: a.consultTitle, copy: a.consultCopy })}`;
  return page({
    file: `${a.slug}.html`,
    og: elcOg(a.slug),
    title: a.seoTitle || `${a.label} 미국·캐나다 대학 진학 | ${a.kicker} — 토플면제교육원`,
    desc: `${a.tag}. TOEFL·SAT 없이 자체 전형으로 선발, 국내 6개월 과정 후 미국·캐나다 20개 대학 진학. ${a.label} 기준의 지원 자격·일정·확인할 점 안내.`,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "Service", name: `${a.label} 미국·캐나다 대학 진학 안내`, provider: { "@type": "Organization", name: "러닝트래블" } },
  });
}

// ------------------------------------------------------------
// 토플면제교육원 — 대학별 상세 섹션(elc-data.js) + 주제별 페이지(SUNY·정착·장학금·UC편입·텍사스·용어)
// ------------------------------------------------------------
function elcOg(key) {
  const ph = ELC_PHOTOS[key];
  return ph && ph[0] ? `img/elc/og/${ph[0].src}` : "img/elc/og/elc-building.jpg";
}

// 사진 출처는 사진마다 달지 않고 푸터의 자료 출처 한 줄로만 표기한다 (2026-09-14 사용자 지시)
function photoGrid(ph, dir) {
  if (!ph || !ph.length) return "";
  const cls = ph.length === 1 ? " one" : ph.length === 2 || ph.length === 4 ? " two" : "";
  return `<div class="photo-grid${cls}">${ph.map((p) => `<figure><img src="${dir}/${p.src}" alt="${esc(p.alt)}" loading="lazy" draggable="false"><figcaption>${p.cap}</figcaption></figure>`).join("")}</div>`;
}
function elcPhotos(key) {
  return photoGrid(ELC_PHOTOS[key], "img/elc");
}
function sitePhotos(key) {
  return photoGrid(SITE_PHOTOS[key], "img/camp");
}
function siteOg(key) {
  const ph = SITE_PHOTOS[key];
  if (!ph || !ph[0]) return null;
  const rel = `img/camp/og/${ph[0].src}`;
  return fs.existsSync(path.join(OUT, rel)) ? rel : null;
}

function elcRenderSection(sec) {
  let html = `<h2 class="sec-title">${sec.title}</h2>`;
  if (sec.intro) html += `<p class="lead">${sec.intro}</p>`;
  if (sec.steps) html += `<ol class="step-list" style="margin-top:18px">${sec.steps.map((x) => `<li>${x}</li>`).join("")}</ol>`;
  if (sec.list) html += `<ul class="check-list" style="margin-top:18px">${sec.list.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  if (sec.grid) html += `<div class="fit-grid" style="margin-top:18px">${sec.grid.map(([k, v]) => `<div><strong>${k}</strong><p>${v}</p></div>`).join("")}</div>`;
  if (sec.table) html += `<div class="table-wrap" tabindex="0" role="region" aria-label="${escAttr(String(sec.title).replace(/<[^>]*>/g, ""))} 표" style="margin-top:18px"><table class="cmp" style="min-width:520px"><thead><tr>${sec.table.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${sec.table.rows.map((r) => `<tr><th>${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  if (sec.note) html += `<p class="sec-sub" style="margin-top:14px">${sec.note}</p>`;
  return html;
}

// 대학 페이지에 붙는 상세 블록 — 앞뒤 섹션 교대(alt)를 깨지 않도록 항상 짝수 개 섹션으로 만든다
function elcUnivDetail(u) {
  const d = ELC_UNIV_DETAIL[u.slug];
  if (!d) return "";
  const facts = d.facts && d.facts.length
    ? `<h2 class="sec-title">학교 정보 더 보기</h2><dl class="info-list">${d.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`
    : "";
  const secs = (d.sections || []).map(elcRenderSection);
  let blocks = [];
  if (facts) {
    if ((secs.length + 1) % 2 === 0) blocks = [facts, ...secs];
    else if (secs.length === 0) blocks = [facts + `<p class="sec-sub" style="margin-top:14px">정착 서비스·장학금 등 공통 안내는 <a href="elc-settlement.html">현지 정착 서비스</a>, <a href="elc-scholarship.html">장학금·비용 절감</a> 페이지를 보세요.</p>`, ""];
    else blocks = [facts + `<div style="margin-top:34px">${secs[0]}</div>`, ...secs.slice(1)];
  } else {
    blocks = secs.length % 2 === 0 ? secs : [...secs.slice(0, -2), secs[secs.length - 2] + `<div style="margin-top:34px">${secs[secs.length - 1]}</div>`];
  }
  return blocks.filter((b) => b !== "").map((b, i) => `\n<section class="section${i % 2 ? " alt" : ""}"><div class="wrap narrow">\n  ${b}\n</div></section>`).join("");
}

function elcPage({ file, kicker, h1, sub, body, title, desc, consult = {}, jsonld = null }) {
  const og = elcOg(file.replace(/\.html$/, ""));
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${kicker}</p>
    <h1>${h1}</h1>
    <p class="hero-sub">${sub}</p>
  </div></section>`;
  return page({
    file, title, desc, hero, og,
    jsonld: jsonld || { "@context": "https://schema.org", "@type": "Service", name: String(title).split(" | ")[0], provider: { "@type": "Organization", name: "러닝트래블" } },
    body: `${body}
<section class="${altAfter(body)}"><div class="wrap narrow">
  ${elcNav(file)}
  <p class="sec-sub" style="margin-top:10px">아직 중·고등학생이라면 <a href="study.html">중·고등 유학 안내</a>와 <a href="stpaul.html">세인트폴 대치 아카데미</a>가 앞 단계입니다.</p>
</div></section>
${elcConsult(consult)}`,
  });
}

// 토플면제 파트너 대학 9곳 (설명회 기준)
function buildElcPartners() {
  const bySlug = Object.fromEntries(ELC.universities.map((u) => [u.slug, u]));
  const regions = [...new Set(ELC_PARTNERS.map((p) => p.region))];
  const det = ELC.universities.filter((u) => u.group === "det");
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">이 과정을 고르는 다섯 가지 이유</h2>
  <p class="lead">2027학년도 입학설명회에서 교육원이 정리한 다섯 가지입니다. 파트너 대학은 미국 8곳·캐나다 1곳으로, 모두 이 과정 수료를 공인영어 대신 인정하는 학교입니다.</p>
  <ol class="step-list" style="margin-top:18px">${ELC_REASONS.map(([k, v]) => `<li><strong>${k}</strong><br><span style="font-size:14.5px">${v}</span></li>`).join("")}</ol>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">파트너 대학 9곳 — 지역별로</h2>
  <p class="sec-sub">학교명을 누르면 요건·비용·정착 서비스까지 정리된 학교별 안내로 이동합니다. 아래 한 줄 요약은 설명회 자료 기준이라 요강 표의 금액과 산정 기준이 다를 수 있습니다.</p>
  ${regions.map((r) => `<h3 class="sec-title-sm" style="margin-top:26px">${r}</h3>
  <div class="fit-grid">
    ${ELC_PARTNERS.filter((p) => p.region === r).map((p) => { const u = bySlug[p.slug]; return `<div><strong><a href="${u.slug}.html">${u.name}</a></strong><p>${u.city} · ${u.kind}<br>${p.line}<br><span class="dim">요강 기준 연간 ${u.total} (학비 ${u.tuition} + 기숙사·식비 ${u.room})</span></p></div>`; }).join("\n    ")}
  </div>`).join("\n  ")}
  ${elcPhotos("elc-partners")}
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">그 밖의 진학처 11곳 — DET 명문대 패스웨이</h2>
  <p class="lead">위 9곳 외에 ELC 수료에 DET(듀오링고 영어 시험) 점수를 더해 지원하는 학교가 11곳 있습니다. 뉴욕주립대 스토니브룩·버팔로·올버니, 애리조나주립대, 텍사스 주립대 4곳 등이 여기에 속합니다.</p>
  <p class="sec-sub" style="margin-top:14px">${det.map((u) => `<a href="${u.slug}.html">${u.name.split(" (")[0]}</a>`).join(" · ")}</p>
  <p class="sec-sub" style="margin-top:10px">뉴욕주립대 5개 캠퍼스는 <a href="elc-suny.html">SUNY 진학 가이드</a>, 텍사스 5개 학교는 <a href="elc-texas.html">텍사스 주립대 5곳</a>에서 묶어 볼 수 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">출국부터 첫 수업까지</h2>
  <ol class="step-list">${ELC_FLOW.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p style="margin-top:18px">설명회에서 교육원이 쓰는 말이 있습니다. "못 가는 유학이 아니라 다른 방식의 유학", 그리고 "혼자가 아닌 친구랑 같이 가는 유학". 한 기수가 서울에서 같이 6개월을 보내고 같은 학교로 함께 출발하는 구조라 나온 말입니다. 교육원은 2011년 설립 이후 1,000명 넘는 학생을 이 방식으로 보냈습니다.</p>
</div></section>`;
  return elcPage({
    body,
    file: "elc-partners.html",
    kicker: "🏫 미국 8곳 · 캐나다 1곳",
    h1: "토플면제 파트너 대학 9곳",
    sub: "ETAMU·프레즈노·오스위고·UCO·버클리컬리지·세네카·산타모니카·디아블로밸리·디앤자 — 설립·규모·비용·장학금 한 장 정리",
    title: "토플면제 파트너 대학 9곳 | 미국 8·캐나다 1 입학 조건·비용",
    desc: "토플면제교육원 수료를 공인영어로 인정하는 파트너 대학 9곳(미국 8·캐나다 1) — 이스트 텍사스 A&M, CSU 프레즈노, SUNY 오스위고, UCO, 버클리컬리지, 세네카, 산타모니카·디아블로밸리·디앤자 컬리지. 설립·재학생·전공·설명회 기준 비용과 이 과정을 고르는 다섯 가지 이유.",
    consult: { title: "파트너 대학 진학 상담", copy: "희망 지역(텍사스·캘리포니아·뉴욕·캐나다)과 전공, 예산을 남겨 주세요.<br>9곳 중 맞는 학교를 골라 요건과 비용을 안내해 드립니다." },
  });
}

// 뉴욕주립대(SUNY) 진학 가이드
function buildElcSuny() {
  const g = ELC_SUNY;
  const link = (c) => (c.slug ? `<a href="${c.slug}.html">${c.ko}</a>` : c.ko);
  const row = (label, key) => `<tr><th>${label}</th>${g.campuses.map((c) => `<td>${c[key]}</td>`).join("")}</tr>`;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">SUNY로 가는 구조</h2>
  <p class="lead">${g.intro}</p>
  <ul class="check-list" style="margin-top:18px">${g.highlights.map((h) => `<li>${h}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">오스위고 입학보장 + 상위 SUNY 진학 + 미국 대학 졸업까지 한 곳에서 이어집니다.</p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">한눈에 보는 SUNY 5개 캠퍼스</h2>
  <p class="sec-sub">2027학년도 겨울학기 수시전형 기준입니다. 캠퍼스명을 누르면 학교별 안내로 이동합니다.</p>
  <p class="table-hint">← 옆으로 밀어서 보세요 →</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="SUNY 5개 캠퍼스 비교표"><table class="cmp" style="min-width:820px">
    <thead><tr><th>구분</th>${g.campuses.map((c) => `<th>${link(c)}<br><span style="font-weight:500;font-size:12px">${c.name}</span></th>`).join("")}</tr></thead>
    <tbody>
      ${row("2026 U.S. News", "rank")}
      ${row("장학금", "scholarship")}
      ${row("입학 사정", "admission")}
      ${row("국내대학 교양", "credits")}
      ${row("영어 조건", "english")}
      ${row("추천서", "rec")}
      ${row("에세이", "essay")}
    </tbody>
  </table></div>
  <dl class="info-list" style="margin-top:20px">${g.common.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
  <p class="sec-sub" style="margin-top:14px">${g.note}</p>
</div></section>

<section class="section"><div class="wrap">
  <h2 class="sec-title">캠퍼스별로 보면</h2>
  <div class="fit-grid">
    ${g.campuses.map((c) => `<div><strong>${link(c)} <span class="dim" style="font-weight:500">${c.name}</span></strong><p>설립 ${c.founded} · ${c.city} · 재학생 ${c.students}<br>${c.feature}<br>가까운 공항: ${c.airport}</p></div>`).join("\n    ")}
  </div>
  ${elcPhotos("elc-suny")}
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">진학 옵션 — 조건을 통과했을 때, 못 했을 때</h2>
  <h3 class="sec-title-sm">2027 봄학기 입학사정 조건 통과 시</h3>
  <p>${g.pass}</p>
  <h3 class="sec-title-sm" style="margin-top:26px">조건 미통과 시 — 오스위고 패스웨이</h3>
  <p>${g.fail}</p>
  <ol class="step-list" style="margin-top:18px">${g.fallbackFlow.map((x) => `<li>${x}</li>`).join("")}</ol>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">국내 6개월 프로그램 구성</h2>
  <ol class="step-list">${g.program.map((x) => `<li>${x}</li>`).join("")}</ol>
  <h3 class="sec-title-sm" style="margin-top:28px">출국 후 One-Stop 서비스</h3>
  <ol class="step-list">${g.oneStop.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">학교별 정착 서비스 진행 순서는 <a href="elc-settlement.html">현지 도착·정착 서비스</a>에 정리했습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">주요 전공 분야 (일부)</h2>
  <ul class="check-list">${g.majors.map((m) => `<li>${m}</li>`).join("")}</ul>
</div></section>`;
  return elcPage({
    body,
    file: "elc-suny.html",
    kicker: "🗽 2027학년도 겨울학기 수시전형",
    h1: "뉴욕주립대(SUNY) 진학 가이드",
    sub: "오스위고 입학보장에서 스토니브룩·빙엄턴·버팔로·올버니 편입까지 — 5개 캠퍼스 조건 비교",
    title: "뉴욕주립대 SUNY 입학 조건 | 오스위고 입학보장·편입 가이드",
    desc: "SUNY 5개 캠퍼스(오스위고·스토니브룩·빙엄턴·버팔로·올버니) 입학 조건 비교표. 오스위고 입학보장(ELC Level 3 + 교양 24학점/2.3), DET 95~110 종합평가 캠퍼스, 조건 미달 시 오스위고 진학 후 편입 경로까지.",
    consult: { title: "뉴욕주립대(SUNY) 진학 상담", copy: "희망 캠퍼스와 현재 상황(졸업 연도·재학 여부)을 남겨 주세요.<br>오스위고 입학보장 조건과 상위 캠퍼스 편입 경로를 안내해 드립니다." },
  });
}

// 현지 도착·정착 서비스
function buildElcSettlement() {
  const s = ELC.settlement;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">도착 첫날, 누가 옆에 있는지가 다릅니다</h2>
  <p class="lead">${s.intro}</p>
  <p style="margin-top:14px">유학의 첫 일주일이 가장 어렵습니다. 공항에서 학교까지 가는 법, 기숙사 체크인, 학생증과 은행 계좌, 이불과 세제를 어디서 사는지 — 하나하나는 사소해도 영어로 처음 겪으면 하루가 다 갑니다. 이 과정에서는 그 하루를 학교 쪽 인력과 함께 보냅니다.</p>
  <ol class="step-list" style="margin-top:18px">${s.steps.map((x) => `<li>${x}</li>`).join("")}</ol>
  ${elcPhotos("elc-settlement")}
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">학교별 진행 순서</h2>
  <p class="sec-sub">2026년 가을학기에 실제 진행된 정착 서비스입니다. 학교마다 순서와 항목이 조금씩 다릅니다.</p>
  <div class="fit-grid">
    ${ELC_SETTLEMENT.map((x) => `<div><strong><a href="${x.slug}.html">${x.name}</a></strong><p class="dim" style="margin-bottom:10px">${x.since}</p><ol class="step-list" style="gap:6px">${x.steps.map((st) => `<li style="padding:10px 14px 10px 54px">${st}</li>`).join("")}</ol></div>`).join("\n    ")}
  </div>
  <p class="sec-sub" style="margin-top:16px">${s.result}</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">출국 전부터 이어지는 One-Stop 지원</h2>
  <ol class="step-list">${ELC_SUNY.oneStop.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">비자 서류 준비와 대학 지원·입학 수속은 교육원이 대행하고, 도착 이후에는 위 순서로 정착까지 이어집니다. 학교생활이 시작된 뒤에도 학업·커리어 상담과 졸업 후 OPT 취업 안내가 계속됩니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">출국부터 첫 수업까지, 실제 순서</h2>
  <p class="sec-sub">설명회 자료에 사진으로 정리된 순서 그대로입니다. 한 기수가 같이 6개월을 보내고 같은 학교로 함께 출발하기 때문에, 공항에서 첫 수업까지 혼자 겪는 구간이 거의 없습니다.</p>
  <ol class="step-list">${ELC_FLOW.map((x) => `<li>${x}</li>`).join("")}</ol>
</div></section>`;
  return elcPage({
    body,
    file: "elc-settlement.html",
    kicker: "✈️ 공항 픽업부터 기숙사·은행·장보기까지",
    h1: "미국 현지 도착·정착 서비스",
    sub: "ETAMU·프레즈노·UCO·UNT·UTSA — 도착 첫날부터 학교 쪽 사람이 붙어 정착까지 함께합니다",
    title: "미국 대학 공항 픽업·정착 서비스 | 기숙사·은행 계좌까지 학교별 순서",
    desc: "토플면제교육원 진학생의 미국 현지 정착 서비스. ETAMU(2011년부터 현지 교수진 주관)·CSU 프레즈노·UCO·UNT·UTSA에서 공항 픽업, 국제처 OT, 기숙사 입실, 학생증·은행 계좌, 월마트 장보기까지 진행한 순서.",
    consult: { title: "현지 정착 서비스 상담", copy: "희망 학교와 출국 예정 시기를 남겨 주세요.<br>그 학교의 도착 프로그램과 준비물을 안내해 드립니다." },
  });
}

// 장학금·비용 절감
function buildElcScholarship() {
  const sc = ELC_SCHOLARSHIP;
  const sorted = [...ELC.universities].sort((a, b) => parseInt(a.total.replace(/\D/g, ""), 10) - parseInt(b.total.replace(/\D/g, ""), 10));
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">실제로 받은 장학금</h2>
  <p class="lead">미국 대학 학비는 큰 숫자지만, 장학금과 학비 제도를 어떻게 쓰느냐에 따라 실제 부담은 꽤 달라집니다. 이 과정 진학생들이 받은 장학금과 제도를 사례별로 정리했습니다.</p>
  <div class="fit-grid" style="margin-top:20px">
    ${sc.cases.map((c) => `<div><strong>${c.title}</strong><p>${c.body}</p><p style="margin-top:8px"><a href="${c.href}">자세히 보기 →</a></p></div>`).join("\n    ")}
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">비용을 줄이는 다섯 가지 방법</h2>
  <div class="faq-list">
    ${sc.methods.map(([q, a]) => `<details class="faq-item" open><summary>${q}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
  <p class="sec-sub" style="margin-top:14px">${sc.note}</p>
</div></section>

<section class="section"><div class="wrap">
  <h2 class="sec-title">연간 비용이 낮은 순서로 본 20개 대학</h2>
  <p class="sec-sub">학비 + 기숙사·식비 기준(2026~2027학년도). 생활비·보험·항공·비자는 별도입니다.</p>
  <p class="table-hint">← 옆으로 밀어서 보세요 →</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="연간 비용이 낮은 순서로 본 20개 대학 표"><table class="cmp">
    <thead><tr><th>순위</th><th>대학명</th><th>공인영어</th><th>학비</th><th>기숙사·식비</th><th>연간 합계</th></tr></thead>
    <tbody>${sorted.map((u, i) => `<tr><th>${i + 1}</th><td><a href="${u.slug}.html">${u.name}</a></td><td>${u.english}</td><td>${u.tuition}</td><td>${u.room}</td><td><strong>${u.total}</strong></td></tr>`).join("\n    ")}</tbody>
  </table></div>
  <p class="sec-sub" style="margin-top:14px">가장 낮은 축은 ${sorted[0].name.split(" (")[0]}(${sorted[0].total})과 ${sorted[1].name.split(" (")[0]}(${sorted[1].total}), 가장 높은 곳은 ${sorted[sorted.length - 1].name.split(" (")[0]}(${sorted[sorted.length - 1].total})입니다. 같은 주립대라도 In-State 학비가 적용되면 순서가 바뀔 수 있습니다.</p>
</div></section>`;
  return elcPage({
    body,
    file: "elc-scholarship.html",
    kicker: "💰 장학금 사례 · In-State 학비 · 학점 선이수",
    h1: "미국 대학 장학금과<br>유학 비용 줄이는 방법",
    sub: "UCO $64,000 · 오스위고 3년 $12,000 보장 · 세네카 C$5,000 · 텍사스 In-State 학비 — 그리고 20개 대학 비용 순위",
    title: "미국 대학 장학금·유학 비용 절감 | 20개 대학 연간 비용 순위",
    desc: "토플면제교육원 진학생 장학금 사례(UCO 합계 $64,000, SUNY 오스위고 3년 $12,000 보장, 세네카 최대 C$5,000)와 비용 절감 제도(텍사스 In-State 학비, 장학금 트랙, CLEP 12학점, 온라인 학기). 20개 대학 연간 비용 순위표.",
    consult: { title: "장학금·비용 상담", copy: "예산 범위와 희망 지역·전공을 남겨 주세요.<br>그 범위에서 갈 수 있는 학교와 장학금 가능성을 계산해 드립니다.", points: ["대학별 연간 비용과 장학금 가능성 정리", "장학금 트랙·CLEP·온라인 학기 활용 여부", "교육원 학비·예치금은 상담 시 안내"] },
  });
}

// UC 편입 — 커뮤니티컬리지 경로
function buildElcUcTransfer() {
  const ccs = ELC.universities.filter((u) => u.group === "cc");
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">UCLA·UC버클리로 가는 현실적인 경로</h2>
  <p class="lead">UC 계열 대학은 고교 졸업 직후 신입생으로 들어가기가 매우 어렵습니다. 그래서 캘리포니아 학생들도 커뮤니티컬리지에서 2년을 보내고 편입하는 길을 많이 씁니다. 이 과정의 UC/CSU 편입준비반은 그 경로를 한국 학생 기준으로 다시 짠 것입니다.</p>
  <p style="margin-top:14px">순서는 이렇습니다. 국내 6개월 과정으로 공인영어를 면제받고 파트너 컬리지에 입학한 뒤, GPA와 이수 과목을 만들어 UCLA·UC버클리 같은 UC 캠퍼스나 CSU로 편입합니다. 교육원에서는 이를 <strong>0.5 + 1.5 + 2 편입 제도</strong>라고 부릅니다. 국내 6개월(0.5), 컬리지 1년 반(1.5), UC·CSU 2년(2) — 국내에서 딴 교양학점이 졸업학점으로 인정되어 컬리지 기간이 한 학기 줄고, 컬리지 학비가 4년제의 절반 수준이라 앞쪽 비용도 줄어듭니다.</p>
  <ol class="step-list" style="margin-top:18px">
    <li>토플면제교육원 지원 — 서류 + 자체 영어테스트·면접 (공인 영어 성적 불필요)</li>
    <li>국내 6개월 공인 ESL 과정 + 국내대학 교양 15학점(GPA 2.0 이상)</li>
    <li>파트너 커뮤니티컬리지 입학 (공인영어 면제, 내신 면제)</li>
    <li>컬리지 1년 반~2년간 GPA 관리·필수 과목 이수·에세이·비교과 활동 — 편입준비반이 함께</li>
    <li>UC·CSU 편입 지원 (TAG 편입보장 제도 활용 가능한 캠퍼스는 전략에 포함)</li>
  </ol>
  ${elcPhotos("elc-uc-transfer")}
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">파트너 컬리지 세 곳</h2>
  <div class="fit-grid">
    ${ccs.map((u) => `<div><strong><a href="${u.slug}.html">${u.name}</a></strong><p>${u.tag}<br>${u.city} · 학비 ${u.tuition} · 기숙사·식비 ${u.room} · 연간 ${u.total}</p></div>`).join("\n    ")}
  </div>
  <p class="table-hint" style="margin-top:20px">← 옆으로 밀어서 보세요 →</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="파트너 컬리지 세 곳 비교표"><table class="cmp" style="min-width:600px">
    <thead><tr><th>컬리지</th><th>공인영어</th><th>대학교양</th><th>내신</th><th>학비</th><th>기숙사·식비</th><th>연간 합계</th></tr></thead>
    <tbody>${ccs.map((u) => `<tr><th><a href="${u.slug}.html">${u.name.split(" (")[0]}</a></th><td>${u.english}</td><td>${u.credits}</td><td>${hsCell(u)}</td><td>${u.tuition}</td><td>${u.room}</td><td><strong>${u.total}</strong></td></tr>`).join("")}</tbody>
  </table></div>
  <p class="sec-sub" style="margin-top:14px">세 곳 모두 학비는 연 $10,000~13,000 수준이지만 LA·실리콘밸리·샌프란시스코권 물가 때문에 기숙사·식비가 학비보다 큽니다. 예산은 합계 기준으로 잡아야 합니다.</p>
  ${elcPhotos("elc-uc-transfer-2")}
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">편입준비반이 하는 일</h2>
  <ul class="check-list">
    <li>수강신청 안내와 GPA 관리 전략 — 편입 심사의 핵심이라 과목별 성적 분포(Grade Distribution)까지 보고 과목을 고릅니다</li>
    <li>UC·CSU 편입 필수 과목 이수 계획 (전공별로 요구 과목이 다릅니다)</li>
    <li>편입 에세이(Personal Insight Questions)와 비교과 활동 설계</li>
    <li>TAG(Transfer Admission Guarantee) 전략 — UC어바인·UC데이비스 등 조건을 채우면 편입이 보장되는 UC 6개 캠퍼스 활용</li>
    <li>4년제 진학 후 NYU·컬럼비아·미시간 등 최상위권 편입을 노리는 별도 반도 있습니다</li>
  </ul>
  <p class="sec-sub" style="margin-top:14px">편입은 '2년 뒤의 시험'이 아니라 2년 내내 쌓는 기록입니다. 첫 학기부터 편입준비반과 같이 움직이는 이유입니다. 용어가 낯설면 <a href="elc-glossary.html">용어 풀이</a>를 먼저 보세요.</p>
</div></section>`;
  return elcPage({
    body,
    file: "elc-uc-transfer.html",
    kicker: "🌉 커뮤니티컬리지 2년 → UC·CSU 편입",
    h1: "UCLA·UC버클리 편입 경로 —<br>커뮤니티컬리지에서 시작하기",
    sub: "산타모니카·디앤자·디아블로밸리 컬리지를 거쳐 UC 계열로 편입하는 UC/CSU 편입준비반 안내",
    title: "UCLA·UC버클리 편입 경로 | 커뮤니티컬리지에 토플 없이 입학",
    desc: "토플 없이 커뮤니티컬리지(산타모니카·디앤자·디아블로밸리)에 입학해 2년 뒤 UCLA·UC버클리 등 UC·CSU로 편입하는 경로. 컬리지별 비용 비교, 편입준비반의 GPA 관리·TAG 전략, 준비 순서 안내.",
    consult: { title: "UC 편입 경로 상담", copy: "목표 UC 캠퍼스와 희망 전공, 현재 상황을 남겨 주세요.<br>맞는 컬리지와 2년 편입 계획을 정리해 드립니다." },
  });
}

// 텍사스 주립대 모음
function buildElcTexas() {
  const tx = ELC.universities.filter((u) => u.city.startsWith("미국 텍사스"));
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">왜 텍사스 학교가 다섯 곳이나 되나요</h2>
  <p class="lead">이 과정의 진학처 20곳 중 5곳이 텍사스 주립대입니다. 가장 오래된 진학처인 이스트 텍사스 A&M이 2011년부터 현지 교수진이 도착 프로그램을 직접 진행해 온 곳이고, 댈러스(DFW)·샌안토니오·휴스턴 등 텍사스 주요 도시마다 파트너 학교가 있습니다.</p>
  <p style="margin-top:14px">비용 면에서도 이유가 있습니다. 텍사스 주요 주립대는 연간 $1,000 이상 경쟁 장학금을 받으면 주 내 거주자(In-State) 학비가 적용되어 연 US$13,000~20,000이 줄어듭니다. 이 과정의 장학금 트랙이 텍사스 학교와 잘 맞는 이유입니다.</p>
  ${elcPhotos("elc-texas")}
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">텍사스 5개 대학 비교</h2>
  <p class="table-hint">← 옆으로 밀어서 보세요 →</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="텍사스 5개 대학 비교표"><table class="cmp">
    <thead><tr><th>대학명</th><th>도시</th><th>공인영어</th><th>대학교양</th><th>내신</th><th>학비</th><th>기숙사·식비</th><th>연간 합계</th></tr></thead>
    <tbody>${tx.map((u) => `<tr><th><a href="${u.slug}.html">${u.name}</a></th><td>${u.city.replace("미국 텍사스 ", "")}</td><td>${u.english}</td><td>${u.credits}</td><td>${hsCell(u)}</td><td>${u.tuition}</td><td>${u.room}</td><td><strong>${u.total}</strong></td></tr>`).join("\n    ")}</tbody>
  </table></div>
  <div class="fit-grid" style="margin-top:20px">
    ${tx.map((u) => `<div><strong><a href="${u.slug}.html">${u.name.split(" (")[0]}</a></strong><p>${u.tag}</p></div>`).join("\n    ")}
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">DFW 공항에 내리면</h2>
  <p class="lead">ETAMU와 UNT는 댈러스 포트워스(DFW) 국제공항에서 픽업이 시작됩니다. 공항에서 학교 버스로 캠퍼스까지 이동하고, 국제처 오리엔테이션·기숙사 입실·학생증·월마트 장보기까지 첫날에 정리합니다. UTSA(샌안토니오)도 같은 방식으로 정착 서비스가 진행됩니다.</p>
  <ol class="step-list" style="margin-top:18px">${ELC_SETTLEMENT[0].steps.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">학교별 진행 순서는 <a href="elc-settlement.html">현지 도착·정착 서비스</a>, 장학금·In-State 학비는 <a href="elc-scholarship.html">장학금·비용 절감</a>에 정리했습니다.</p>
</div></section>`;
  return elcPage({
    body,
    file: "elc-texas.html",
    kicker: "🤠 ETAMU · UNT · UTSA · UH · TXST",
    h1: "텍사스 주립대 5곳 —<br>토플 없이 가는 미국 대학",
    sub: "In-State 학비 적용과 DFW 공항 픽업부터 시작하는 정착 서비스, 텍사스 학교끼리 비교",
    title: "텍사스 주립대 유학 5곳 비교 | In-State 학비·토플 없이 입학",
    desc: "토플면제교육원 진학처 중 텍사스 주립대 5곳(이스트 텍사스 A&M·노스텍사스·UT 샌안토니오·휴스턴·텍사스주립대) 요건·비용 비교. In-State 학비 적용 조건, DFW 공항 픽업 정착 서비스 안내.",
    consult: { title: "텍사스 주립대 진학 상담", copy: "희망 도시(댈러스·샌안토니오·휴스턴 등)와 전공을 남겨 주세요.<br>텍사스 학교 중 요건과 비용이 맞는 곳을 골라 안내해 드립니다." },
  });
}

// 용어 풀이
function buildElcGlossary() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">처음 보면 낯선 말들</h2>
  <p class="lead">토플면제교육원 안내를 읽다 보면 DET, 교양학점, 입학보장, In-State 같은 말이 계속 나옵니다. 하나씩 풀어 두었으니 표를 읽다가 막히면 여기로 돌아오세요.</p>
  <div class="faq-list" style="margin-top:20px">
    ${ELC_GLOSSARY.map(([t, d]) => `<details class="faq-item" open><summary>${t}</summary><p>${d}</p></details>`).join("\n    ")}
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">과정을 한 줄로 요약하면</h2>
  <ol class="step-list">${ELC_SUNY.program.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">전형·교육과정·20개 대학 비교표는 <a href="elc.html">과정 전체 안내</a>에 있습니다.</p>
</div></section>`;
  return elcPage({
    body,
    file: "elc-glossary.html",
    kicker: "📖 DET · 교양학점 · 입학보장 · In-State · PGWP",
    h1: "토플면제 유학 용어 풀이",
    sub: "안내문과 비교표에 나오는 말을 처음 보는 분 기준으로 풀었습니다",
    title: "토플면제 유학 용어 풀이 | DET·교양학점·입학보장·PGWP",
    desc: "토플면제교육원 안내에 나오는 용어 20개 풀이 — 공인 ESL, TOEFL 면제, DET(듀오링고), 국내대학 교양학점, GPA, 내신 면제, 입학보장, 패스웨이, 커뮤니티컬리지, UC/CSU, SUNY, TAG, In-State 학비, CLEP, OPT, PGWP, Co-op, Rolling Base, 정착 서비스.",
    consult: { title: "토플면제 과정 상담", copy: "용어를 다 몰라도 됩니다. 학생의 현재 상황과 희망 방향만 남겨 주세요.<br>과정과 비용을 처음부터 설명해 드립니다." },
    jsonld: { "@context": "https://schema.org", "@type": "DefinedTermSet", name: "토플면제 미국 대학 진학 용어", hasDefinedTerm: ELC_GLOSSARY.map(([t, d]) => ({ "@type": "DefinedTerm", name: t, description: d })) },
  });
}

// ------------------------------------------------------------
// 세인트폴 상세 페이지
// ------------------------------------------------------------
function stpaulPage({ file, kicker, h1, sub, body, title, desc, jsonld = null }) {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${kicker}</p>
    <h1>${h1}</h1>
    <p class="hero-sub">${sub}</p>
  </div></section>`;
  return page({
    file, title, desc, hero, jsonld,
    body: `${body}
<section class="${altAfter(body)}"><div class="wrap narrow">
  ${stpaulNav(file)}
  <p class="sec-sub" style="margin-top:10px">해외 유학도 함께 보고 계시다면: <a href="study.html">유학 전체 안내</a> · <a href="study-compare.html">뉴질랜드·캐나다 비교</a> · <a href="stpaul-vs-abroad.html">세인트폴과 유학 비교</a></p>
</div></section>
${studyConsult(STPAUL.slug, { title: "세인트폴 대치 아카데미 상담", copy: "학년과 현재 영어 수준, 희망 진학 방향을 남겨 주세요.<br>입학 시기와 준비할 것을 정리해 안내해 드립니다.", points: ["학년 배정과 입학 테스트 안내", "학비 외 실제로 드는 비용 정리", "해외 유학과 비교해 함께 상담 가능"] })}`,
  });
}

function buildStPaulAdmission() {
  const a = STPAUL_DETAIL.admission;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">모집 일정</h2>
  ${promoBox(STPAUL.promo)}
  <p class="lead">${a.schedule}</p>
  <dl class="info-list" style="margin-top:20px">
    <div><dt>대상</dt><dd>${STPAUL.target}</dd></div>
    <div><dt>학기 시작</dt><dd>${STPAUL.intake}</dd></div>
    <div><dt>정원</dt><dd>전교 95명 · 학년당 12~22명</dd></div>
  </dl>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">입학까지의 순서</h2>
  <ol class="step-list">${a.steps.map((x) => `<li>${x}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">상담부터 입학까지 보통 1~2개월이 걸립니다. 학년별 자리가 남아 있는지에 따라 달라지니, 희망 학기 3~4개월 전에는 문의해 주세요.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">입학 테스트</h2>
  <p class="lead">${a.testNote}</p>
  <h3 class="sec-title-sm" style="margin-top:26px">준비 서류</h3>
  <ul class="check-list">${a.docs.map((x) => `<li>${x}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">서류 양식과 제출 방법은 상담 후 안내해 드립니다. 학교 방문 참관을 함께 잡아 드릴 수 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">학년 배정은 어떻게 되나요</h2>
  <p>한국 학년이 그대로 옮겨지지 않습니다. 이 과정은 9~12학년이 고등학교 단계이고, 시험 결과와 이수 이력을 함께 보고 배정합니다.
  한 학년 아래로 배정되는 경우도 있는데, 이건 실력이 부족해서라기보다 <strong>졸업 요건을 여유 있게 채우기 위한 판단</strong>인 경우가 많습니다.</p>
  <p style="margin-top:14px">고2에 편입학하면 남은 기간이 짧아 학점·시험·원서 일정이 한꺼번에 몰립니다. 고3은 상담 후 결정하는데,
  12학년만 다니고 졸업하는 형태는 대학 지원 일정과 겹쳐 권해 드리지 않는 경우가 많습니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title-sm">입학 전 반드시 확인할 것</h2>
  <p>${STPAUL.notice}</p>
  <p style="margin-top:14px">다니던 학교의 학적 처리(자퇴 또는 유예)를 어떻게 할지가 실제로는 가장 큰 결정입니다.
  담임 선생님과 먼저 이야기해 보시고, 국내 대학 가능성을 열어 두실 거라면 <a href="stpaul-faq.html">검정고시 경로</a>도 함께 확인하세요.</p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-admission.html",
    kicker: "📝 입학 안내",
    h1: "세인트폴 대치 아카데미<br>입학 안내",
    sub: "8월·1월 학기 모집 · 8~12학년 나이 편입학 · 영어·수학 시험과 영어 인터뷰, 학년 배정까지",
    body,
    title: "세인트폴 대치 아카데미 입학 안내 | 모집 일정·입학 시험·제출 서류",
    desc: "세인트폴 대치 아카데미 입학 절차 — 8월·1월 학기 모집, 8~12학년 나이(중2~고3) 편입학, 영어·수학 시험과 영어 인터뷰, 학년 배정 기준, 제출 서류. 상담부터 입학까지의 순서.",
  });
}

function buildStPaulCurriculum() {
  const c = STPAUL_DETAIL.curriculum;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">수업은 이렇게 구성됩니다</h2>
  <p class="lead">${c.intro}</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="과목별 수업 구성 표" style="margin-top:22px"><table class="cmp kv"><tbody>
    ${c.subjects.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">AP를 어떻게 활용하나요</h2>
  <p>AP는 고등학교에서 듣는 대학 수준 과목입니다. 점수가 좋으면 대학 학점으로 인정되기도 하지만, 실제로 더 큰 역할은
  지원서에서 <strong>"어려운 과목을 골라 들었다"는 신호</strong>가 된다는 점입니다. 15과목 이상 개설되어 있어도 다 들을 필요는 없습니다.
  진학하려는 전공 방향에 맞춰 3~5과목을 제대로 하는 편이 낫고, 그 선택을 진학 상담에서 함께 잡아 줍니다.</p>
  <p style="margin-top:14px">개설 과목은 학기와 수요에 따라 달라집니다. 관심 있는 과목이 있으시면 상담 때 개설 여부를 확인해 드립니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">지금 어디쯤 있는지 확인하는 방법</h2>
  <p class="lead">${c.map}</p>
  <p style="margin-top:14px">한국 학교의 중간·기말 등수와 달리, MAP은 미국 전역 학생과의 상대 위치를 보여줍니다.
  성적표 한 장으로 "우리 아이가 미국 대학에 지원할 만한 위치인가"를 학기 중에 가늠할 수 있다는 점이 실질적인 차이입니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">한국 학교와 무엇이 다른가</h2>
  <div class="fit-grid">
    <div><strong>평가 방식</strong><p>시험 한 번이 아니라 과제·발표·에세이·참여도가 학기 내내 누적됩니다. 벼락치기가 통하지 않는 구조입니다.</p></div>
    <div><strong>수업 형태</strong><p>50분 6교시, 교사가 설명하고 학생이 받아 적는 방식보다 질문과 토론의 비중이 큽니다.</p></div>
    <div><strong>과목 선택</strong><p>학년이 올라가면 계열과 AP를 스스로 고릅니다. 선택이 곧 진학 전략이라 상담이 함께 갑니다.</p></div>
    <div><strong>영어 부담</strong><p>ESL 완충 수업이 따로 없습니다. 그래서 입학 테스트에서 수업을 따라갈 수준인지 먼저 확인합니다.</p></div>
  </div>
  <p class="sec-sub" style="margin-top:18px">입학 테스트와 학년 배정 기준은 <a href="stpaul-admission.html">입학 안내</a>에서 보실 수 있습니다.</p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-curriculum.html",
    kicker: "📚 커리큘럼",
    h1: "8~12학년 과목은<br>이렇게 짜입니다",
    sub: "Common Core·NGSS 기준 · AP 15과목 이상 · 제2외국어 · 연 3회 MAP 진단",
    body,
    title: "세인트폴 대치 아카데미 커리큘럼 | 과목 구성·AP·MAP 진단",
    desc: "세인트폴 대치 아카데미 수업 구성 — Common Core·NGSS 기준의 영어·수학·과학·사회, 중국어·스페인어 제2외국어, AP 15과목 이상, TOEFL·SAT 방과후, 연 3회 MAP 진단.",
  });
}

function buildStPaulTuition() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">학비 안내</h2>
  ${promoBox(STPAUL.promo)}
  <div class="table-wrap" tabindex="0" role="region" aria-label="세인트폴 대치 아카데미 학비 표"><table class="cmp kv"><tbody>
    ${STPAUL.tuition.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="sec-sub" style="margin-top:14px">${STPAUL.priceNote}</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">해외 유학과 비교하면</h2>
  <p>같은 1년을 두고 보면 <a href="study-newzealand.html">뉴질랜드 유학</a>은 연 3,200만원, <a href="study-canada.html">캐나다 관리형</a>은 연 3,700만원입니다.
  여기에 항공료·용돈·비자 진행비가 별도로 붙습니다. 세인트폴은 학비는 낮지만 집에서 통학하니 숙식비가 들지 않는다는 점이 가장 큰 차이입니다.</p>
  <p style="margin-top:14px">대신 대치동까지의 통학이나, 지방에서 오는 경우 학교 근처 학사 비용을 따로 보셔야 합니다.
  항목별 비교는 <a href="stpaul-vs-abroad.html">세인트폴과 해외 유학 비교</a>, 유학 쪽 비용은 <a href="study-cost.html">유학 비용 정리</a>에 있습니다.</p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-tuition.html",
    kicker: "💳 학비",
    h1: "세인트폴 대치 아카데미<br>학비 안내",
    sub: "연간 학비 2,920만원 · 해외 유학과의 비용 비교까지",
    body,
    title: "세인트폴 대치 아카데미 학비 | 연간 학비·해외 유학 비용 비교",
    desc: "세인트폴 대치 아카데미 학비 — 2026-2027학년도 연간 학비 2,920만원. 집에서 통학하는 국내 과정과 해외 유학의 연간 비용 비교.",
  });
}

function buildStPaulCollege() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">진학 실적</h2>
  <ul class="check-list">${STPAUL.results.map((r) => `<li>${r}</li>`).join("")}</ul>
  <p class="sec-sub" style="margin-top:14px">학교 발표 기준이며 연도에 따라 달라집니다. 최신 합격자 명단은 상담 때 확인해 드립니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">진학 상담은 이렇게 이뤄집니다</h2>
  <p class="lead">${STPAUL.counseling}</p>
  <p style="margin-top:14px">한국 고등학교의 진학 상담과 다른 점은 <strong>학년마다 할 일이 정해져 있다</strong>는 것입니다.
  9학년부터 내신과 활동을 쌓고, 11학년에 시험과 과목 선택을 정리하고, 12학년에 원서를 씁니다.
  전담 카운슬러가 이 일정을 개별로 관리하기 때문에 마지막 1년에 몰아서 준비하는 상황이 잘 생기지 않습니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">학년별로 무엇을 하나</h2>
  <ul class="check-list">
    <li><strong>9~10학년</strong> — 내신(GPA) 관리와 영어 실력 끌어올리기, 클럽·봉사 활동 시작</li>
    <li><strong>11학년</strong> — SAT·ACT 준비, AP 과목 선택, 관심 전공 좁히기, 진학 상담 본격화</li>
    <li><strong>12학년 상반기</strong> — 원서·에세이·추천서, 얼리 지원 여부 결정</li>
    <li><strong>12학년 하반기</strong> — 합격 결과 정리, 장학금 협의, 비자·출국 준비</li>
  </ul>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">국내 대학으로 방향을 돌린다면</h2>
  <p>국내 학력이 인정되지 않으므로 검정고시로 고졸 학력을 취득해 일반 전형에 지원하거나,
  대학별 재외국민·외국인 특별전형 요건을 확인해 지원하게 됩니다. 특별전형은 대학마다 요건이 달라
  <strong>목표 대학의 모집요강을 직접 확인</strong>하셔야 합니다.</p>
  <p style="margin-top:14px">국내 진학을 진지하게 놓고 계신다면 11학년이 되기 전에 이 갈래를 정하시는 편이 좋습니다.
  더 자세한 내용은 <a href="guide-stpaul-college-path.html">미인가 과정에서 대학까지, 실제 경로</a>에 정리해 두었습니다.</p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-college.html",
    kicker: "🎓 진학",
    h1: "졸업 후 어디로 가나",
    sub: "미국 명문대 진학 실적과 전담 College Counselor의 학년별 상담 체계",
    body,
    title: "세인트폴 대치 아카데미 진학 실적 | 미국 대학 합격·College Counseling",
    desc: "세인트폴 대치 아카데미 진학 — 존스홉킨스·UC버클리·UCLA·NYU 등 합격 실적, UCLA 출신 전담 College Counselor 주 3회 상담, 학년별 준비 일정, 국내 대학으로 방향을 돌릴 때의 경로까지.",
  });
}

function buildStPaulLife() {
  const l = STPAUL_DETAIL.life;
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">하루 일과</h2>
  <p class="lead">${STPAUL.daily}</p>
  <p style="margin-top:14px">50분 수업 6교시가 끝나면 방과후 시간입니다. Study Hall에서 과제를 정리하는 학생도 있고,
  클럽 활동이나 TOEFL·SAT 반으로 이어지는 학생도 있습니다. 방과후는 선택이라 아이의 일정에 맞춰 조정할 수 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">클럽과 활동</h2>
  <p class="lead">${STPAUL.clubs}</p>
  <p style="margin-top:14px">미국 대학 지원에서 활동 기록은 성적만큼 봅니다. 다만 개수를 늘리는 것보다
  <strong>한두 개를 3~4년 끌고 가면서 역할이 커지는 쪽</strong>이 훨씬 좋게 읽힙니다. 클럽 선택도 진학 상담에서 함께 이야기합니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">통학과 생활</h2>
  <dl class="info-list">
    <div><dt>통학</dt><dd>${l.commute}</dd></div>
    <div><dt>급식·현장학습</dt><dd>${l.meal}</dd></div>
    <div><dt>학교 분위기</dt><dd>${l.culture}</dd></div>
  </dl>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">첫 학기에 흔히 겪는 일</h2>
  <ul class="check-list">
    <li>수업은 알아듣는데 발표에서 막힙니다. 대부분 한 학기면 풀립니다</li>
    <li>과제가 매주 나옵니다. 몰아서 하는 습관이 있으면 첫 성적표에서 드러납니다</li>
    <li>영어로 농담을 못 알아들어 서운해합니다. 이게 지나가면 학교가 편해집니다</li>
    <li>한국 친구들과 멀어질까 걱정합니다. 통학제라 주말 관계는 유지되는 편입니다</li>
  </ul>
</div></section>`;
  return stpaulPage({
    file: "stpaul-life.html",
    kicker: "🏫 학교생활",
    h1: "학교에서 하루를<br>어떻게 보내나",
    sub: "6교시 수업과 방과후, 20개 이상 클럽, 통학과 학사, 그리고 첫 학기의 현실",
    body,
    title: "세인트폴 대치 아카데미 학교생활 | 하루 일과·클럽·통학 안내",
    desc: "세인트폴 대치 아카데미 학교생활 — 9시부터 50분 수업, 방과후 Activities·Study Hall과 클럽 20개 이상, 통학제 학교의 등하교와 학사 이용, 급식·현장학습 실비, 첫 학기 적응까지.",
  });
}

function buildStPaulVsAbroad() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">한 표로 보기</h2>
  <p class="sec-sub">왼쪽은 국내에서 전 과목 영어로 공부하는 길, 오른쪽은 해외로 나가는 길입니다.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="세인트폴 대치 아카데미와 해외 유학 비교표" style="margin-top:18px"><table class="cmp">
    <thead><tr><th>비교 항목</th><th>세인트폴 대치 아카데미</th><th>뉴질랜드·캐나다 유학</th></tr></thead>
    <tbody>${STPAUL_DETAIL.vsAbroad.map(([k, a, b]) => `<tr><th>${k}</th><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody>
  </table></div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">같은 점부터 짚고 갑니다</h2>
  <p class="lead">두 경로 모두 <strong>국내 학력이 그대로 이어지지 않습니다.</strong></p>
  <p style="margin-top:14px">세인트폴은 미인가 과정이라 검정고시가 필요하고, 해외 유학은 귀국 시 편입학 학력 심의를 거칩니다.
  "안 되면 한국 학교로 돌아가면 되지"라는 계획은 생각만큼 매끄럽지 않습니다. 두 길 모두 <strong>돌아올 경로를 알고 나가는 것</strong>이 먼저입니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">이렇게 갈리는 편입니다</h2>
  <div class="fit-grid">
    <div><strong>독립심이 있고 새 환경을 즐기는 아이</strong><p>해외 유학 쪽이 얻는 게 많습니다. 영어보다 생활력이 먼저 늘어서 옵니다.</p></div>
    <div><strong>학업 의지는 있는데 혼자 살기는 이른 아이</strong><p>세인트폴처럼 집에서 다니는 영어 수업 과정이 안전합니다.</p></div>
    <div><strong>사춘기를 곁에서 보고 싶은 가정</strong><p>통학제의 장점이 큽니다. 매일 얼굴을 보면서 진로만 바꾸는 구조입니다.</p></div>
    <div><strong>영어를 생활 언어로 만들고 싶다면</strong><p>해외 유학입니다. 국내 과정은 학교 밖이 한국어 환경이라 한계가 있습니다.</p></div>
  </div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">결정 전에 해볼 만한 것</h2>
  <p>겨울캠프 3주를 다녀오면 아이가 해외 생활을 감당할 수 있는 성향인지 대체로 드러납니다.
  캠프 후에도 "더 있고 싶다"고 하면 유학, "집이 낫다"고 하면 국내 과정 — 이렇게 정한 가정이 실제로 많습니다.
  <a href="compare.html">캠프 비교하기</a></p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-vs-abroad.html",
    kicker: "⚖️ 비교",
    h1: "국내 영어 수업 과정 vs 해외 유학",
    sub: "비용·생활·학력·되돌릴 여지까지, 두 길을 같은 기준으로 놓고 봅니다",
    body,
    title: "세인트폴 대치 아카데미 vs 조기유학 | 비용·생활·학력 비교",
    desc: "국내 영어 수업 과정과 해외 조기유학을 같은 기준으로 비교 — 보호자, 연간 비용, 국내 학력 인정, 영어 환경, 되돌릴 여지, 아이 성향별로 맞는 쪽.",
  });
}

function buildStPaulFaq() {
  const faq = STPAUL_DETAIL.faq;
  const body = `
<section class="section"><div class="wrap narrow">
  <div class="faq-list">
    ${faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
  <p class="sec-sub" style="margin-top:20px">여기 없는 질문은 상담 양식에 남겨 주시면 확인 후 답변드립니다.
  입학 절차는 <a href="stpaul-admission.html">입학 안내</a>, 비용은 <a href="stpaul-tuition.html">학비 안내</a>를 함께 보세요.</p>
</div></section>`;
  return stpaulPage({
    file: "stpaul-faq.html",
    kicker: "❓ 자주 묻는 질문",
    h1: "세인트폴 대치 아카데미<br>자주 묻는 질문",
    sub: "학적 처리, 국내 대학, 영어 수준, 학비까지 — 상담에서 가장 많이 받는 질문들",
    body,
    title: "세인트폴 대치 아카데미 FAQ | 학적·검정고시·영어 수준·학비 질문",
    desc: "세인트폴 대치 아카데미에 대해 가장 많이 받는 질문 — 한국 학교 학적 처리, 국내 대학 진학과 검정고시, 영어 수준, 해외 유학으로 전환, 학비, 고3 편입학 가능 여부까지.",
    jsonld: {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });
}

// ------------------------------------------------------------
// 유학 상세 페이지
// ------------------------------------------------------------
function altAfter(body){
  const m=String(body).match(/<section class="section( alt)?"/g)||[];
  const last=m[m.length-1]||"";
  return last.includes("alt") ? "section" : "section alt";
}

function studyPage({ file, kicker, h1, sub, body, title, desc, jsonld = null }) {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${kicker}</p>
    <h1>${h1}</h1>
    <p class="hero-sub">${sub}</p>
  </div></section>`;
  return page({
    file, title, desc, hero, jsonld,
    body: `${body}
<section class="${altAfter(body)}"><div class="wrap narrow">
  ${studyNav(file)}
  <p class="sec-sub" style="margin-top:10px">해외로 나가기가 부담스럽다면: <a href="stpaul.html">세인트폴 대치 아카데미</a> · <a href="stpaul-vs-abroad.html">유학과 비교해 보기</a></p>
</div></section>
${studyConsult("")}`,
  });
}

function buildStudyCompare() {
  const nz = STUDY["study-newzealand"], ca = STUDY["study-canada"];
  const rows = [
    ["대상", nz.target.split("(")[0].trim(), ca.target.split("(")[0].trim()],
    ["학교", "Waiuku College (Year 9~13 남녀공학)", "나이아가라 가톨릭 교육청 소속 고교 8곳 중 배정"],
    ["시작 단위", "10주 한 텀부터 (연 4텀)", "학기 단위 (9월·2월 시작)"],
    ["연간 비용", nz.price, ca.price],
    ["포함 항목", nz.includes, ca.includes],
    ["졸업 자격", "NCEA Level 1~3", "온타리오 고교 졸업장(OSSD)"],
    ["영어 지원", "ESOL 수업", "ESL 무료 제공"],
    ["현지 관리", "학교 국제학생 담당 교사 + 홈스테이 관리자", "법적 가디언 역할의 현지 관리 선생님 + 월 1회 리포트"],
    ["환경", "오클랜드에서 차로 1시간, 유학생 비율 5% 미만 소도시", "나이아가라 지역, 학교 8곳이라 배정 폭이 넓음"],
    ["학사 일정", "1월 말 새 학년 시작 (남반구)", "9월 새 학년 시작 (북반구)"],
    ["연계 캠프", "뉴질랜드 겨울캠프와 같은 학교", "캐나다 3주 겨울캠프와 같은 교육청"],
  ];
  const body = `
<section class="section"><div class="wrap">
  <h2 class="sec-title">뉴질랜드 · 캐나다 한눈에 비교</h2>
  <p class="table-hint">표를 옆으로 밀어서 보실 수 있습니다.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="뉴질랜드·캐나다 유학 비교표"><table class="cmp">
    <thead><tr><th>비교 항목</th><th>뉴질랜드 중·고등 유학</th><th>캐나다 관리형 유학</th></tr></thead>
    <tbody>${rows.map(([k, a, b]) => `<tr><th>${k}</th><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody>
  </table></div>
  <p style="margin-top:22px"><a class="btn btn-navy" href="study-newzealand.html">뉴질랜드 유학 자세히 →</a>
  <a class="btn btn-navy" style="margin-left:8px" href="study-canada.html">캐나다 관리형 자세히 →</a></p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">실제로는 여기서 갈립니다</h2>
  <div class="fit-grid">
    <div><strong>아직 반신반의한다면</strong><p>뉴질랜드입니다. 10주 한 텀만 다녀보고 결정할 수 있어 진입 문턱이 낮습니다.</p></div>
    <div><strong>졸업까지 갈 생각이라면</strong><p>캐나다 쪽 계산이 깔끔합니다. 필수 19학점·봉사 40시간·문해력 시험으로 요건이 명확합니다.</p></div>
    <div><strong>한국말 쓸 일을 줄이고 싶다면</strong><p>와이우쿠는 유학생 비율을 5% 미만으로 유지합니다. 소도시라 자극은 적지만 영어 환경은 확실합니다.</p></div>
    <div><strong>학업 심화 과목이 필요하다면</strong><p>나이아가라 교육청은 AP·SHSM 프로그램을 갖춘 고교가 있어 선택지가 넓습니다.</p></div>
    <div><strong>1월 출국을 원한다면</strong><p>남반구인 뉴질랜드는 1월 말이 새 학년 시작이라 일정이 맞아떨어집니다.</p></div>
    <div><strong>예산 차이</strong><p>연 ${STUDY_GAP.main.toLocaleString()}만원${STUDY_GAP.low != null ? `(캐나다 중3 미만은 ${STUDY_GAP.low.toLocaleString()}만원)` : ""} 차이입니다. 다만 항공료는 캐나다가 더 들 수 있어 총액으로 보셔야 합니다.</p></div>
  </div>
  <p class="sec-sub" style="margin-top:18px">항목별 총비용은 <a href="study-cost.html">유학 비용 정리</a>에서 확인하세요.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title-sm">고르기 어렵다면</h2>
  <p>두 나라 모두 저희 겨울캠프가 같은 학교·같은 교육청에서 진행됩니다.
  <a href="newzealand.html">뉴질랜드 캠프</a>나 <a href="canada-3week.html">캐나다 3주 캠프</a>로 미리 가 보는 방법도 있습니다.
  캠프 없이 바로 유학을 시작해도 됩니다. 어느 나라가 맞을지는 상담에서 같이 정합니다.</p>
</div></section>`;
  return studyPage({
    file: "study-compare.html",
    kicker: "📋 비교",
    h1: "뉴질랜드·캐나다 유학 비교표",
    sub: "학제·시작 단위·졸업장·비용·환경을 같은 기준으로 놓고 비교합니다",
    body,
    title: "뉴질랜드 유학 vs 캐나다 유학 비교 | 비용·학제·졸업장 한눈에",
    desc: "뉴질랜드 캐나다 유학 비교표, 비용·학제·졸업장·홈스테이",
  });
}

function buildStudyCost() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">참가비에 들어 있는 것</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="유학 참가비에 들어 있는 것 표"><table class="cmp">
    <thead><tr><th>구분</th><th>뉴질랜드 유학</th><th>캐나다 관리형</th></tr></thead>
    <tbody>
      <tr><th>연간 참가비</th><td><strong>${STUDY["study-newzealand"].price}</strong></td><td><strong>${STUDY["study-canada"].price}</strong></td></tr>
      <tr><th>포함 항목</th><td>${STUDY["study-newzealand"].includes}</td><td>${STUDY["study-canada"].includes}</td></tr>
    </tbody>
  </table></div>
  <p class="sec-sub" style="margin-top:14px">즉 학교와 숙식은 해결된 금액입니다. 여기에 따로 나가는 돈이 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">따로 나가는 비용</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="유학 중 따로 나가는 비용 표"><table class="cmp kv"><tbody>
    ${STUDY_INFO.extraCosts.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="sec-sub" style="margin-top:14px">다 더하면 뉴질랜드는 3,800만원 안팎이 1년 현실적인 총액입니다. 캐나다는 참가비 연 ${STUDY_FEE.ca.toLocaleString()}만원${STUDY_FEE.caLow != null ? `(중3 미만은 ${STUDY_FEE.caLow.toLocaleString()}만원)` : ""}에 수속대행비를 뺀 나머지 항목이 붙습니다. 환율이 움직이면 여기서 또 달라집니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">국내 영어 수업 과정과 비교하면</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="국내 영어 수업 과정과 해외 유학 비교표"><table class="cmp">
    <thead><tr><th>구분</th><th>세인트폴 대치 아카데미</th><th>해외 유학</th></tr></thead>
    <tbody>
      <tr><th>연간 학비·참가비</th><td>2,920만원</td><td>3,200만~3,700만원</td></tr>
      <tr><th>숙식</th><td>집에서 통학 (숙식비 없음)</td><td>홈스테이비가 참가비에 포함</td></tr>
      <tr><th>항공·비자</th><td>없음</td><td>왕복 항공 + 비자 진행비</td></tr>
      <tr><th>그 외</th><td>통학·학사 비용 (해당 시)</td><td>용돈, UM 서비스, 방학 귀국 항공</td></tr>
    </tbody>
  </table></div>
  <p class="sec-sub" style="margin-top:14px">자세한 학비는 <a href="stpaul-tuition.html">세인트폴 학비 안내</a>에 있습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">비용을 계산할 때 놓치기 쉬운 것</h2>
  <ul class="check-list">
    <li><strong>2년차·3년차를 함께 계산하세요.</strong> 1년치를 겨우 맞춰 시작하면 대부분 2년차에 무리가 옵니다</li>
    <li><strong>환율.</strong> 등록 시점 환율로 견적이 확정됩니다. 몇 달 사이에 수백만원이 움직이기도 합니다</li>
    <li><strong>방학 귀국.</strong> 뉴질랜드는 12~1월, 캐나다는 여름 약 2개월이 방학입니다. 귀국하면 항공이 한 번 더 붙습니다</li>
    <li><strong>중간에 부모가 방문하는 비용.</strong> 첫 해에 한 번은 다녀오시는 가정이 많습니다</li>
    <li><strong>현지 활동비.</strong> 교내 활동은 포함이지만, 친구들과의 개인 활동은 용돈에서 나갑니다</li>
  </ul>
  <p class="sec-sub" style="margin-top:16px">확정 견적은 상담 후 등록 시점 기준으로 다시 잡아 드립니다. 지금 예산 안에서 가능한 선택지를 함께 정리해 드릴 수 있습니다.</p>
</div></section>`;
  return studyPage({
    file: "study-cost.html",
    kicker: "💰 비용",
    h1: "유학 1년,<br>실제로 드는 돈",
    sub: "참가비에 포함된 것과 따로 나가는 것 — 항공·용돈·비자까지 펼쳐서 봅니다",
    body,
    title: "조기유학 비용 | 뉴질랜드·캐나다 1년 총비용과 별도 항목 정리",
    desc: "중·고등 조기유학 비용 정리 — 뉴질랜드 연 3,200만원, 캐나다 연 3,700만원에 포함된 항목과 항공료·수속비·비자·용돈 등 별도 비용, 1년 현실 총액, 국내 영어 수업 과정과의 비교까지.",
  });
}

function buildStudyProcess() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">준비 타임라인</h2>
  <p class="sec-sub">출국까지 보통 6~8개월을 봅니다. 학교 자리와 비자 심사 때문에 앞당기기 어려운 구간이 있습니다.</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="유학 준비 타임라인 표" style="margin-top:18px"><table class="cmp">
    <thead><tr><th>시점</th><th>할 일</th><th>내용</th></tr></thead>
    <tbody>${STUDY_INFO.timeline.map(([t, w, d]) => `<tr><th>${t}</th><td><strong>${w}</strong></td><td>${d}</td></tr>`).join("")}</tbody>
  </table></div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">진행 절차</h2>
  <ol class="step-list">${STUDY["study-newzealand"].procedure.map((p) => `<li>${p}</li>`).join("")}</ol>
  <p class="sec-sub" style="margin-top:14px">두 나라 모두 큰 흐름은 같습니다. 다만 뉴질랜드는 텀 시작일, 캐나다는 학기 시작일에 맞춰 역산하기 때문에
  출발 시점에 따라 준비를 시작해야 하는 달이 달라집니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">출국 전 학교 정리</h2>
  <p class="lead">재학 중인 학교와 상의해 유학 처리를 해두셔야 합니다.</p>
  <p style="margin-top:14px">학교와 교육청에 따라 절차가 조금씩 달라서, 담임 선생님과 먼저 이야기해 보시는 것이 순서입니다.
  여기서 어떻게 정리했느냐가 나중에 귀국해 복귀할 때 그대로 영향을 줍니다.
  귀국 시 절차는 <a href="study-after.html">졸업 후 진로와 귀국</a>에 정리해 두었습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">출국 전 체크리스트</h2>
  <ul class="check-list">
    <li>여권 유효기간 (체류 기간 + 6개월 이상 남아 있는지)</li>
    <li>비자 승인 서류와 입학허가서 사본 (원본은 기내 수하물로)</li>
    <li>영문 예방접종 기록과 복용 중인 약, 알레르기 정보</li>
    <li>현지 계좌 또는 해외 사용 가능한 체크카드</li>
    <li>홈스테이 주소·연락처, 현지 관리 담당자 연락처</li>
    <li>한국 휴대폰 정지·유심 처리와 연락 수단 (가족 대화방 준비)</li>
    <li>학교 제출용 여권 사진과 서류 사본 일체</li>
  </ul>
  <p class="sec-sub" style="margin-top:16px">비자와 서류는 <a href="study-visa.html">비자·서류 안내</a>에서 국가별로 정리해 두었습니다.</p>
</div></section>`;
  return studyPage({
    file: "study-process.html",
    kicker: "🗓 준비 절차",
    h1: "언제부터<br>무엇을 준비하나",
    sub: "출국 6~8개월 전부터의 준비 일정과 출국 전 체크리스트",
    body,
    title: "조기유학 준비 절차 | 출국까지 6~8개월 타임라인과 체크리스트",
    desc: "중·고등 유학 준비 일정, 월 단위 — 출국 6~8개월 전 방향 정하기, 학교 선정, 지원서·성적표, 입학허가, 비자 신청, 항공·보험, 출국 오리엔테이션.",
  });
}

function buildStudyVisa() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">국가별 비자</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="국가별 학생 비자 표"><table class="cmp">
    <thead><tr><th>국가</th><th>비자 종류</th><th>기본 요건</th></tr></thead>
    <tbody>${STUDY_INFO.visa.map(([c, v, r]) => `<tr><th>${c}</th><td>${v}</td><td>${r}</td></tr>`).join("")}</tbody>
  </table></div>
  <p class="sec-sub" style="margin-top:14px">${STUDY_INFO.visaNote}</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">공통으로 필요한 서류</h2>
  <ul class="check-list">
    <li>여권 (체류 예정 기간 + 여유를 두고 유효기간 확인)</li>
    <li>학교 입학허가서 — 이게 나와야 비자 진행이 시작됩니다</li>
    <li>최근 2년 성적표·재학증명서 (영문 발급, 2~3주 소요되기도 합니다)</li>
    <li>재정 능력 증명 (잔고증명·재직증명 등, 국가별 기준 상이)</li>
    <li>숙소 확정 서류 (홈스테이 배정 확인서)</li>
    <li>미성년자 후견인·보호자 관련 서류</li>
    <li>건강검진 결과 (요구되는 경우)</li>
  </ul>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">진행할 때 자주 막히는 지점</h2>
  <div class="fit-grid">
    <div><strong>영문 서류 발급 기간</strong><p>학교 성적표 영문본은 바로 나오지 않는 경우가 많습니다. 미리 신청해 두세요.</p></div>
    <div><strong>입학허가 지연</strong><p>학교 자리가 확정돼야 허가서가 나옵니다. 인기 학년은 대기가 생기기도 합니다.</p></div>
    <div><strong>심사 기간</strong><p>시기에 따라 달라집니다. 출국일을 빠듯하게 잡으면 항공권을 다시 끊는 일이 생깁니다.</p></div>
    <div><strong>미성년자 후견인 서류</strong><p>캐나다는 공증이 필요한 서류가 있습니다. 절차를 미리 확인해야 일정이 밀리지 않습니다.</p></div>
  </div>
  <p class="sec-sub" style="margin-top:18px">비자 진행은 저희가 서류 준비부터 함께 챙깁니다. 다만 승인 여부는 각국 이민당국이 결정합니다.</p>
</div></section>`;
  return studyPage({
    file: "study-visa.html",
    kicker: "🛂 비자·서류",
    h1: "비자와 서류,<br>무엇을 준비하나",
    sub: "뉴질랜드 학생비자 · 캐나다 학습허가의 요건과 공통 준비 서류",
    body,
    title: "유학 비자·서류 안내 | 뉴질랜드 학생비자·캐나다 학습허가 준비",
    desc: "중·고등 유학 비자 안내 — 뉴질랜드 학생비자와 캐나다 학습허가(Study Permit)의 기본 요건, 입학허가서·재정 증명·숙소 확정·미성년자 후견인 서류 등 공통 준비물과 자주 막히는 지점.",
  });
}

function buildStudyGuardian() {
  const nz = STUDY["study-newzealand"], ca = STUDY["study-canada"];
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">현지에서 누가 아이를 봅니까</h2>
  <p class="lead">부모가 옆에 없는 1년 동안 이 자리가 비어 있으면, 아이는 모든 걸 혼자 감당해야 합니다.
  '관리형'이라는 말이 실제로 무엇을 하는지 나라별로 정리했습니다.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">🇳🇿 뉴질랜드 — 학교 중심 이중 관리</h2>
  <ul class="safe-list">${nz.manage.map((m) => `<li>${m}</li>`).join("")}</ul>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">🇨🇦 캐나다 — 법적 가디언 + 월간 리포트</h2>
  <ul class="safe-list">${ca.manage.map((m) => `<li>${m}</li>`).join("")}</ul>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">홈스테이는 배정보다 사후 관리</h2>
  <p>처음 배정보다 그다음이 중요합니다. 캐나다는 18세 이상 가족 전원 경찰 신원조회, 가정방문 실사, 성향 맞춤 매칭의
  3중 검증을 거치고, 그래도 맞지 않으면 가정을 바꾸고 이사까지 지원합니다. 뉴질랜드는 학교 국제학생 담당 교사와
  홈스테이 관리자가 이중으로 봅니다.</p>
  <p style="margin-top:14px">어느 유학원을 알아보시든 <strong>"안 맞으면 바꿔 줄 수 있느냐"</strong>를 꼭 물어보세요. 대답이 흐릿하면 그 부분이 약한 곳입니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">부모가 확인할 네 가지</h2>
  <ul class="check-list">
    <li>현지에 상주하는 한국인 담당자가 있는가, 몇 명이 몇 명을 보는가</li>
    <li>긴급 상황 연락 순서가 정해져 있는가 (호스트 → 현지 담당 → 한국)</li>
    <li>성적·출석이 정기적으로 오는가, 요청해야 오는가</li>
    <li>홈스테이 변경이 실제로 가능한가, 비용은 누가 부담하는가</li>
  </ul>
  <p class="sec-sub" style="margin-top:16px">캐나다 관리형은 네이버 밴드로 시간표와 활동 사진을 실시간 공유합니다.
  캠프에서 쓰던 방식 그대로라, 캠프를 다녀오신 학부모님들은 익숙하실 겁니다.</p>
</div></section>`;
  return studyPage({
    file: "study-guardian.html",
    kicker: "🤝 현지 관리",
    h1: "현지에서<br>누가 아이를 봅니까",
    sub: "법적 가디언, 홈스테이 검증과 변경, 월간 리포트 — 관리형이 실제로 하는 일",
    body,
    title: "관리형 유학 관리 체계 | 법적 가디언·홈스테이 관리·월간 리포트",
    desc: "조기유학 현지 관리 체계 — 캐나다 법적 가디언과 월 1회 정기 리포트, 뉴질랜드 학교 국제학생 담당 교사와 홈스테이 관리자의 이중 관리, 홈스테이 3중 검증과 변경 절차.",
  });
}

function buildStudyAfter() {
  const body = `
<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">졸업하면 어디로 가나</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="졸업 후 진로 표"><table class="cmp kv"><tbody>
    ${STUDY_INFO.paths.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}
  </tbody></table></div>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title">1년 뒤에 정하게 되는 것</h2>
  <p class="lead">대부분의 가정이 첫 1년을 마치고 세 갈래 중 하나를 고릅니다.</p>
  <ol class="step-list" style="margin-top:16px">
    <li><strong>연장해서 졸업까지</strong> — 아이가 자리를 잡았고 진학 목표가 해외로 굳어진 경우</li>
    <li><strong>다른 나라·과정으로 이동</strong> — 예를 들어 캐나다에서 미국 고교로 옮기는 경로</li>
    <li><strong>한국 복귀</strong> — 국내 입시로 방향을 돌리거나, 경험만 얻고 돌아오는 경우</li>
  </ol>
  <p class="sec-sub" style="margin-top:16px">어느 쪽이든 <strong>학년 단위로 끊는 편</strong>이 깔끔합니다. 학기 중간 귀국은 양쪽 모두 애매해집니다.</p>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">한국으로 돌아올 때</h2>
  <p>해외에서 이수한 과정을 국내 학년으로 환산하는 편입학 학력 심의를 거칩니다.
  성적표·재학증명서·출입국 기록 같은 서류를 미리 갖춰 두셔야 하고, 현지 학교에서 발급받아야 하는 것들이 있어
  <strong>귀국을 결정하면 현지에서부터 챙기기 시작</strong>해야 합니다.</p>
  <p style="margin-top:14px">출국 전 학적 처리를 어떻게 해두었는지가 여기서 그대로 영향을 줍니다.
  준비 단계는 <a href="study-process.html">유학 준비 절차</a>를 참고하세요.</p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">진학 준비는 11학년부터</h2>
  <p>어느 경로든 SAT·에세이·활동 기록은 따로 준비해야 합니다. 마지막 1년에 몰아서 되는 일이 아니라,
  11학년이 되면 목표 대학군을 정하고 역산해 준비하시길 권합니다.
  국내에서 영어로 수업을 듣는 경우의 진학 경로는 <a href="stpaul-college.html">세인트폴 진학 안내</a>에 정리해 두었습니다.</p>
</div></section>`;
  return studyPage({
    file: "study-after.html",
    kicker: "🎓 졸업 후",
    h1: "유학 다음은<br>어떻게 되나",
    sub: "NCEA·온타리오 졸업장으로 갈 수 있는 길, 그리고 한국으로 돌아올 때의 절차",
    body,
    title: "유학 후 진로 | NCEA·온타리오 졸업장 대학 진학과 귀국 절차",
    desc: "조기유학 이후 경로 — 뉴질랜드 NCEA와 캐나다 온타리오 졸업장(OSSD)으로 지원 가능한 대학, 미국 대학 준비, 1년 뒤 연장·이동·귀국의 세 갈래, 한국 복귀 시 편입학 학력 심의까지.",
  });
}

function buildStudyFaq() {
  const faq = STUDY_INFO.faq;
  const body = `
<section class="section"><div class="wrap narrow">
  <div class="faq-list">
    ${faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
  <p class="sec-sub" style="margin-top:20px">세인트폴 대치 아카데미 관련 질문은 <a href="stpaul-faq.html">세인트폴 자주 묻는 질문</a>에,
  캠프 관련 질문은 <a href="faq.html">캠프 FAQ</a>에 따로 정리해 두었습니다.</p>
</div></section>`;
  return studyPage({
    file: "study-faq.html",
    kicker: "❓ 자주 묻는 질문",
    h1: "유학, 이런 질문을<br>많이 받습니다",
    sub: "시작 단위, 관리, 비용, 적응 문제까지 — 상담에서 실제로 나오는 질문들",
    body,
    title: "조기유학 자주 묻는 질문 | 기간·비용·관리·적응 문제",
    desc: "중·고등 유학 FAQ — 캠프 없이 상담 가능한지, 현지 관리는 누가 하는지, 한 텀만 다녀와도 되는지, 영어가 부족해도 되는지, 적응하지 못하면 어떻게 되는지, 학비 납부 방식까지 답변했습니다.",
    jsonld: {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });
}

function buildStudyGrade(g) {
  const picks = g.picks.map((k) => STUDY[k]);
  const others = STUDY_GRADES.filter((x) => x.slug !== g.slug);
  const body = `
<section class="section"><div class="wrap narrow">
  <p class="lead">${g.lead}</p>
  <h2 class="sec-title-sm" style="margin-top:26px">이 학년이라면 이렇게 시작합니다</h2>
  <p>${g.fit}</p>
  <h2 class="sec-title-sm" style="margin-top:26px">놓치기 쉬운 부분</h2>
  <p>${g.caution}</p>
</div></section>

<section class="section alt"><div class="wrap">
  <h2 class="sec-title">${g.label}에게 권하는 과정</h2>
  <div class="camp-grid">
    ${picks.map(studyCard).join("\n")}
    ${studyCard({ ...STPAUL, flag: "🏫", type: "대치동 · 전 과목 영어 수업" })}
  </div>
</div></section>

<section class="section"><div class="wrap narrow">
  <h2 class="sec-title">먼저 캠프로 확인해 보는 방법</h2>
  <p>${g.key} 학생이 참가할 수 있는 겨울캠프가 있습니다. 3~7주 동안 현지 학교와 홈스테이를 겪어보면
  유학을 감당할 수 있는 성향인지 대체로 드러납니다. 캠프와 같은 학교·교육청으로 이어지기 때문에
  사전답사 성격이 강합니다.</p>
  <p style="margin-top:14px"><a class="btn btn-navy" href="grade-${g.slug.replace("study-grade-", "")}.html">${g.label} 캠프 보기 →</a>
  <a class="btn btn-line" style="margin-left:8px" href="study-compare.html">두 나라 비교 →</a></p>
</div></section>

<section class="section alt"><div class="wrap narrow">
  <h2 class="sec-title-sm">준비 순서와 비용</h2>
  <p>출국까지 6~8개월을 봅니다. 월 단위 일정은 <a href="study-process.html">준비 절차</a>에,
  1년 총비용은 <a href="study-cost.html">비용 정리</a>에 있습니다. 현지 관리 체계가 궁금하시면
  <a href="study-guardian.html">관리 체계 안내</a>를 보세요.</p>
  <p class="sec-sub" style="margin-top:16px">다른 학년: ${others.map((x) => `<a href="${x.slug}.html">${x.label}</a>`).join(" · ")}</p>
</div></section>`;
  return studyPage({
    file: `${g.slug}.html`,
    kicker: `${g.key} 유학`,
    h1: `${g.label},<br>지금 유학을 시작한다면`,
    sub: g.lead,
    body,
    title: `${g.label} 유학 | ${g.key} 조기유학 시작 시점과 과정 선택`,
    desc: `${g.label} 조기유학 안내 — ${g.lead} ${g.fit}`,
  });
}

function buildStudyGuideIndex() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Study Guide</p>
    <h1>유학 가이드</h1>
    <p class="hero-sub">조기유학 시기, 1년 실제 비용, 관리형의 의미, 귀국 시 학적까지.<br>결정하기 전에 정리해 두면 좋은 글들입니다.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <div class="guide-grid">${STUDY_GUIDES.map(guideCard).join("\n")}</div>
  <p class="sec-sub" style="margin-top:24px">캠프 쪽 글은 <a href="guide.html">캠프 가이드</a>에 따로 모아 두었습니다.</p>
</div></section>
${studyConsult("")}`;
  return page({
    file: "study-guide.html",
    title: "유학 가이드 | 조기유학 시기·비용·관리형·귀국 학적 정리",
    desc: "중·고등 조기유학을 준비하는 학부모를 위한 글 모음 — 유학 적기, 1년 실제 총비용, 관리형 유학의 의미, 뉴질랜드와 캐나다 비교, 출국 전 영어 준비, 귀국 시 학적 처리, 국내 영어 수업 과정과의 비교까지.",
    hero, body,
  });
}


function guideCard(g) {
  return `<a class="guide-card" href="${g.slug}.html"><h3>${g.title}</h3><p>${g.desc}</p><span class="guide-more">읽어보기 →</span></a>`;
}

function buildGuideIndex() {
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">Camp Guide</p>
    <h1>캠프 가이드</h1>
    <p class="hero-sub">보내기 전에 읽어두면 좋은 글들 — 나이, 준비물, 홈스테이, 안전, 그리고 그 후까지.</p>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap">
  <div class="guide-grid">${GUIDES.map(guideCard).join("\n")}</div>
  <p class="sec-sub" style="margin-top:24px">유학을 고민 중이시라면 <a href="study-guide.html">유학 가이드</a>에 조기유학 시기·비용·관리 체계에 관한 글을 따로 모아 두었습니다.</p>
</div></section>
${consultSection()}`;
  return page({
    file: "guide.html",
    title: "해외캠프 가이드 | 첫 캠프 나이·준비물·홈스테이·안전 체크리스트",
    desc: "해외캠프를 준비하는 학부모를 위한 가이드 모음 — 적정 나이, 스쿨링과 어학연수 차이, 준비물, 용돈, 안전 체크리스트, 유학 연계까지.",
    hero, body,
  });
}

function buildGuideArticle(g) {
  const isStudy = g.cat === "study";
  const pool = isStudy ? STUDY_GUIDES : GUIDES;
  const others = pool.filter((x) => x.slug !== g.slug).slice(0, 3);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${isStudy ? "유학 가이드" : "캠프 가이드"}</p>
    <h1>${g.title}</h1>
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow guide-body">
  ${g.body}
  <div class="guide-cta">
    <span>${isStudy ? "우리 아이에게 맞는 유학 과정이 궁금하다면" : "우리 아이에게 맞는 캠프가 궁금하다면"}</span>
    <a class="btn btn-navy" href="${isStudy ? "study-compare.html" : "compare.html"}">${isStudy ? "유학 과정 비교해 보기 →" : "캠프 비교해 보기 →"}</a>
  </div>
  <p class="sec-sub" style="margin-top:26px">함께 읽으면 좋은 글: ${others.map((o) => `<a href="${o.slug}.html">${o.title}</a>`).join(" · ")} · <a href="${isStudy ? "study-guide.html" : "guide.html"}">전체 보기</a></p>
</div></section>
${isStudy ? studyConsult("") : consultSection()}`;
  return page({
    file: `${g.slug}.html`,
    title: g.metaTitle,
    desc: g.desc,
    hero, body,
    jsonld: { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.desc, datePublished: g.date, author: { "@type": "Organization", name: "러닝트래블" } },
  });
}

// ------------------------------------------------------------
// CSS
// ------------------------------------------------------------
const CSS = `/* 러닝트래블 — 생성 파일 (build.js 재생성) */
:root{
  --navy:#16324f; --navy-2:#1d4067; --navy-dark:#0e2338;
  --sky:#2f7bd0; --sky-soft:#bcd7f2; --ice:#eef4fb;
  --coral:#e8734a; --coral-soft:#f9d9cc;
  --ink:#1c2530; --muted:#5d6b7a; --paper:#f8f9fb; --line:#e3e8ee; --white:#fff;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:"Pretendard Variable",Pretendard,-apple-system,"Malgun Gothic",sans-serif;color:var(--ink);background:var(--white);line-height:1.65;word-break:keep-all}
img{max-width:100%;display:block}
.photo-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:22px}
.photo-grid.two{grid-template-columns:repeat(2,1fr)}
.photo-grid.one{grid-template-columns:1fr;max-width:640px}
@media(max-width:700px){.photo-grid,.photo-grid.two{grid-template-columns:1fr 1fr}.photo-grid.one{grid-template-columns:1fr}}
.photo-grid figure{margin:0;border-radius:12px;overflow:hidden;background:#e9eef3;border:1px solid var(--line)}
.photo-grid img{width:100%;aspect-ratio:3/2;object-fit:cover;display:block}
.photo-grid figcaption{font-size:12.5px;color:var(--muted);padding:7px 10px;background:#fff}
a{color:inherit;text-decoration:none}
.wrap{max-width:1080px;margin:0 auto;padding:0 22px}
.narrow{max-width:860px}
.dim{color:var(--muted);font-size:13.5px}

/* header */
.site-header{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.header-inner{display:flex;align-items:center;justify-content:space-between;height:64px;gap:16px}
.brand-word{font-size:21px;font-weight:900;letter-spacing:-.02em;color:var(--navy)}
.brand-word em{font-style:normal;color:var(--coral)}
.nav{display:flex;align-items:center;gap:20px;font-size:15px;font-weight:600}
@media(max-width:1080px){.nav{gap:13px;font-size:14px}}
.nav a:hover{color:var(--sky)}
.nav-cta{background:var(--navy);color:#fff!important;padding:9px 16px;border-radius:999px;font-size:14px}
.nav-cta:hover{background:var(--navy-2)}
.mnav{display:none;position:relative}
.mnav summary{list-style:none;cursor:pointer;font-size:22px;line-height:1;padding:6px 4px;color:var(--navy);user-select:none}
.mnav summary::-webkit-details-marker{display:none}
.mnav-list{position:absolute;right:0;top:calc(100% + 10px);background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 40px rgba(22,50,79,.16);min-width:190px;padding:8px;display:grid;z-index:70}
.mnav-list a{padding:11px 16px;border-radius:9px;font-size:15px;font-weight:700}
.mnav-list a:hover{background:var(--paper);color:var(--sky)}
.mnav-list a:last-child{background:var(--navy);color:#fff;text-align:center;margin-top:4px}
@media(max-width:820px){
  .nav{gap:10px}
  .nav>a:not(.nav-cta){display:none}
  .nav-cta{font-size:13.5px;padding:8px 14px}
  .mnav{display:block}
}

/* hero */
.hero{background:linear-gradient(140deg,var(--navy-dark) 0%,var(--navy) 50%,var(--navy-2) 100%);color:#fff;position:relative;overflow:hidden}
.hero::after{content:"";position:absolute;right:-140px;top:-140px;width:460px;height:460px;border-radius:50%;background:radial-gradient(circle,rgba(47,123,208,.35),transparent 65%)}
.hero::before{content:"";position:absolute;left:-80px;bottom:-180px;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,rgba(232,115,74,.22),transparent 65%)}
.hero-inner{padding:88px 22px 84px;position:relative;z-index:1}
.hero-sm .hero-inner{padding:64px 22px 58px}
.hero-kicker{color:var(--sky-soft);font-weight:700;letter-spacing:.14em;text-transform:uppercase;font-size:13px;margin-bottom:16px}
.hero h1,.hero .hs-title{font-size:clamp(30px,5vw,52px);line-height:1.22;font-weight:800;letter-spacing:-.02em}
.hero-sub{margin-top:18px;font-size:clamp(15px,2vw,19px);color:#d9e5f2}
.hero-actions{margin-top:32px;display:flex;gap:12px;flex-wrap:wrap}

/* hero slider */
.hero-slider .hs-track{display:flex;transition:transform .55s ease}
.hero-slider .hs-slide{flex:0 0 100%;min-width:100%}
.hs-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(255,255,255,.4);background:rgba(10,26,46,.35);color:#fff;font-size:26px;line-height:1;cursor:pointer;transition:.15s;display:flex;align-items:center;justify-content:center;padding:0 0 4px}
.hs-arrow:hover{border-color:#fff;background:rgba(255,255,255,.12)}
.hs-prev{left:14px}
.hs-next{right:14px}
.hs-dots{position:absolute;left:50%;transform:translateX(-50%);bottom:22px;z-index:2;display:flex;gap:9px}
.hs-dots button{width:9px;height:9px;border-radius:50%;border:none;padding:0;background:rgba(255,255,255,.35);cursor:pointer;transition:.15s}
.hs-dots button.on{background:var(--coral);width:24px;border-radius:999px}
@media(max-width:640px){.hs-arrow{display:none}.hero-slider .hero-inner{padding-bottom:96px}}

/* buttons */
.btn{display:inline-block;padding:13px 26px;border-radius:999px;font-weight:700;font-size:15px;transition:.15s}
.btn-coral{background:var(--coral);color:#fff}
.btn-coral:hover{background:#d5623b}
.btn-line{border:1.5px solid rgba(255,255,255,.55);color:#fff}
.btn-line:hover{border-color:#fff;background:rgba(255,255,255,.08)}
/* 밝은 섹션 안의 .btn-line은 흰 바탕에 흰 글씨라 안 보였다(홈 유학·세인트폴·토플면제, 유학 허브·학년별) → 남색 테두리 (2026-09-17) */
.section .btn-line{border-color:var(--navy);color:var(--navy)}
.section .btn-line:hover{border-color:var(--navy);background:var(--ice)}
.btn-navy{background:var(--navy);color:#fff}
.btn-navy:hover{background:var(--navy-2)}

/* stats */
.stats{background:var(--navy-dark);color:#fff;border-top:1px solid rgba(255,255,255,.08)}
.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;padding:28px 22px}
.stats-grid div{text-align:center}
.stats-grid strong{display:block;font-size:clamp(19px,3vw,28px);color:var(--coral);font-weight:800}
.stats-grid span{font-size:13px;color:#b9c9d9}
@media(max-width:700px){.stats-grid{grid-template-columns:repeat(2,1fr)}}

/* sections */
.section{padding:72px 0}
.section.alt{background:var(--paper)}
.sec-title{font-size:clamp(23px,3.4vw,32px);font-weight:800;letter-spacing:-.01em;margin-bottom:14px}
.sec-title-sm{font-size:20px;font-weight:800;margin-bottom:16px}
.sec-sub{color:var(--muted);margin-bottom:28px;max-width:760px}
/* 접이식 섹션 (홈): 데스크톱·모바일 모두 기본 접힘, 앵커 진입 시에만 스크립트가 펼침 */
.sec-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:14px}
.sec-fold>summary::-webkit-details-marker{display:none}
.sec-fold>summary .sec-title{margin-bottom:0;font-size:clamp(15px,1.8vw,17px);font-weight:700}
.sec-fold>summary::after{content:"";flex:0 0 auto;width:9px;height:9px;margin-right:4px;border-right:2px solid #8a97a5;border-bottom:2px solid #8a97a5;transform:rotate(45deg) translate(-2px,-2px);transition:transform .15s}
.sec-fold[open]>summary::after{transform:rotate(225deg) translate(-2px,-2px)}
.sec-fold[open]>summary{margin-bottom:14px}
.sec-fold>summary:hover::after{border-color:var(--coral)}
/* 접힌 섹션 여백 — 빌드가 .sec-folded 를 붙이고, 펼치면 하단 스크립트가 뗀다(:has() 미지원 브라우저 대비, 2026-09-30) */
.section.sec-folded{padding:24px 0}
/* 버튼 행: 모바일에선 전체 폭으로 정렬 (margin-left 들여쓰기 어긋남 방지) */
.btn-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
@media(max-width:560px){.btn-row .btn{flex:1 1 100%;text-align:center}}
/* 404 */
.nf{text-align:center}
.nf-code{font-size:clamp(52px,9vw,84px);font-weight:800;line-height:1;letter-spacing:-.02em;color:var(--coral);margin-bottom:14px}
.nf .sec-sub{margin-left:auto;margin-right:auto}
.nf .btn-row{justify-content:center}
.nf-links{margin-top:30px;font-size:14px;color:var(--muted);line-height:1.9}
.nf-links a{color:var(--sky);font-weight:700}
.sec-sub a{color:var(--sky);font-weight:700;text-decoration:underline;text-underline-offset:3px}
.lead{font-size:17px;color:#33404d;margin-bottom:24px}
.lead a,.fit-grid a{color:var(--sky);font-weight:700;text-decoration:underline;text-underline-offset:3px}

/* breadcrumbs · 업데이트 표기 */
.crumbs{font-size:13px;color:var(--muted);padding:14px 0 0}
.crumbs .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 16px}
.crumbs ol{list-style:none;display:flex;flex-wrap:wrap;align-items:center;margin:0;padding:0}
.crumbs li+li::before{content:"›";margin:0 7px;color:#a3aeb9}
.crumbs a{color:var(--muted)}
.crumbs a:hover{color:var(--sky);text-decoration:underline;text-underline-offset:3px}
.crumbs [aria-current]{color:var(--ink);font-weight:600}

/* camp cards */
.camp-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}
@media(max-width:760px){.camp-grid{grid-template-columns:1fr}}
.camp-card{display:flex;flex-direction:column;gap:10px;border:1px solid var(--line);border-radius:18px;padding:26px;background:#fff;transition:.15s}
.section.alt .camp-card{background:#fff}
.camp-card:hover{border-color:var(--sky);box-shadow:0 12px 32px rgba(22,50,79,.1);transform:translateY(-2px)}
.camp-flag{font-size:13px;font-weight:800;color:var(--sky);letter-spacing:.04em}
.camp-card h3{font-size:20px;font-weight:800}
.camp-tag{font-size:14px;color:var(--muted);flex:1}
.camp-meta{display:grid;gap:6px;border-top:1px solid var(--line);padding-top:14px}
.camp-meta div{display:grid;grid-template-columns:64px 1fr;font-size:14px}
.camp-meta dt{color:var(--muted);font-weight:700}
.camp-meta dd{font-weight:600}
.camp-more{font-size:14px;font-weight:700;color:var(--coral)}

/* 한시 할인 표기 */
.promo-badge{align-self:flex-start;background:var(--coral);color:#fff;font-size:12.5px;font-weight:800;border-radius:999px;padding:5px 12px}
.was{color:var(--muted);font-weight:600;text-decoration:line-through;margin-right:4px}
.now{color:var(--coral)}
.promo-mini{display:inline-block;margin-top:4px;font-size:12.5px;color:var(--coral);font-weight:700;line-height:1.4}
.promo-box{border:1px solid var(--coral-soft);background:#fff6f2;border-radius:14px;padding:18px 20px;margin-bottom:20px}
.promo-box-tag{display:inline-block;background:var(--coral);color:#fff;font-size:12.5px;font-weight:800;border-radius:999px;padding:4px 11px;margin-bottom:9px}
.promo-box p{font-size:15px}
.promo-box p:last-child{margin-bottom:0}
.hero-promo{display:inline-block;margin-top:18px;background:var(--coral);color:#fff;font-size:14.5px;font-weight:800;border-radius:999px;padding:8px 17px}
/* 모집 마감 (data closed) — 할인과 같은 자리, 회색 */
.promo-badge.closed,.promo-box-tag.closed,.hero-promo.closed{background:#6b7280}
.promo-box.closed{border-color:#d6d9df;background:#f4f5f7}
.promo-bar{margin:0 0 18px}
.promo-bar a{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid var(--coral-soft);background:#fff6f2;border-radius:14px;padding:13px 17px;font-size:15px}
.promo-bar-tag{background:var(--coral);color:#fff;font-size:12.5px;font-weight:800;border-radius:999px;padding:4px 11px;white-space:nowrap}
.promo-bar strong{color:var(--navy)}
.promo-bar-go{margin-left:auto;font-weight:800;color:var(--coral);white-space:nowrap}
@media(max-width:700px){.promo-bar-go{margin-left:0}}

/* compare table */
.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:#fff;-webkit-overflow-scrolling:touch}
/* 옆으로 넘치는 표 — 가장자리 신호 (2026-09-23)
   덮개 두 장은 내용과 함께 움직이고(local), 그림자 두 장은 상자에 붙어 있다(scroll).
   왼쪽 끝이면 덮개가 그림자를 덮어 안 보이고, 밀면 드러난다. JS 없음, 미디어쿼리 없음.
   넘칠 게 없는 표는 두 겹이 겹친 채라 아무 표시도 안 한다 — 그래서 표마다 손볼 필요가 없다.
   ⚠ 그림자를 radial-gradient(farthest-side …) 로 쓰지 말 것 — 표가 세로로 길면
     세로 가장자리 쪽 알파가 0 에 가까워져 표 위쪽에서 안 보인다(실측). */
.table-wrap{
  overscroll-behavior-x:contain;
  background:
    linear-gradient(to right,#fff 55%,rgba(255,255,255,0)) left center/34px 100% no-repeat local,
    linear-gradient(to left, #fff 55%,rgba(255,255,255,0)) right center/34px 100% no-repeat local,
    linear-gradient(to right,rgba(17,24,20,.17),rgba(17,24,20,0)) left center/20px 100% no-repeat scroll,
    linear-gradient(to left, rgba(17,24,20,.17),rgba(17,24,20,0)) right center/20px 100% no-repeat scroll,
    #fff;
}
.table-wrap:focus-visible{outline:2px solid currentColor;outline-offset:2px}
table{width:100%;border-collapse:collapse;font-size:14.5px}
.cmp{min-width:680px}
/* 항목·값 두 칸 표(.cmp.kv) — 옆으로 밀지 않는다 (2026-10-01)
   위 min-width:680px 는 세 칸 이상 비교표를 위한 값이다. thead 없이 th+td 한 쌍뿐인 표에도
   똑같이 걸려, 375px 에서 "연간 학비 | 2,920만원" 의 금액 칸이 화면 밖으로 밀려 있었다.
   두 칸 표에는 빌드가 kv 를 붙이고, 여기서 최소 폭을 풀어 화면 안에 넣는다.
   좁은 화면의 항목 칸 줄바꿈은 맨 아래 모바일 블록(max-width:760px)에 있다.
   세 칸 이상 표는 kv 를 붙이지 말 것 — 그쪽은 가로 스크롤 + 가장자리 신호가 맞다. */
.cmp.kv{min-width:0}
.cmp thead th{background:var(--navy);color:#fff;padding:14px;text-align:center;font-weight:700}
.cmp thead th a{text-decoration:underline;text-underline-offset:3px}
/* 탭 영역 — 대학 비교표 머리 칸의 학교 이름 링크(껍데기 72~73px / 눌리는 곳 17px) (2026-09-23)
   껍데기 안에 inline <a> 하나만 있으면 눌리는 곳이 글자줄뿐이라 손가락으로 놓치기 쉽다.
   ::after 를 껍데기 전체에 깔아 어디를 눌러도 링크가 열리게 한다. 보이는 건 그대로다.
   ⚠ :has() 를 쓰지 말 것 — 지원 안 되는 브라우저에서 껍데기에 position 이 안 걸려
     ::after 가 훨씬 큰 조상 기준으로 퍼지고, 엉뚱한 자리의 클릭을 먹는다. */
.cmp thead th,.cmp tbody th{position:relative}
.cmp thead th>a::after,.cmp tbody th>a::after{content:"";position:absolute;inset:0}
.cmp thead th>a:focus-visible{outline:2px solid #fff;outline-offset:2px}
.cmp tbody th>a:focus-visible{outline:2px solid var(--navy);outline-offset:2px}
.cmp tbody th{background:var(--ice);padding:12px 14px;text-align:left;white-space:nowrap;font-weight:800;color:var(--navy);border-top:1px solid var(--line)}
.cmp tbody td{padding:12px 14px;border-top:1px solid var(--line);vertical-align:top}
.table-hint{display:none;font-size:12px;color:var(--muted);margin:0 0 8px;text-align:right}
@media(max-width:680px){.table-hint{display:block}}

/* lists */
.check-list{list-style:none;display:grid;gap:10px}
.check-list li{padding-left:30px;position:relative;font-size:15px}
.check-list li::before{content:"✓";position:absolute;left:0;top:0;font-weight:800;color:var(--sky)}
.step-list{list-style:none;counter-reset:step;display:grid;gap:10px;max-width:760px}
.step-list li{counter-increment:step;background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:16px 20px 16px 62px;position:relative}
.section.alt .step-list li{background:#fff}
.step-list li::before{content:counter(step);position:absolute;left:18px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;background:var(--navy);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:14px}
.safe-list{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:720px){.safe-list{grid-template-columns:1fr}}
.safe-list li{background:#fff;border:1px solid var(--line);border-left:4px solid var(--sky);border-radius:12px;padding:16px 20px;font-size:14.5px}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:44px}
@media(max-width:760px){.two-col{grid-template-columns:1fr}}

/* fit grid */
.fit-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
/* 후기·프로그램 카드·태그 (2026-09-05) */
.review-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:18px}
@media(max-width:860px){.review-grid{grid-template-columns:1fr}}
.review{margin:0;background:#fff;border:1px solid var(--line);border-left:4px solid var(--coral,#e8674a);border-radius:14px;padding:22px;display:flex;flex-direction:column;gap:10px}
.section:not(.alt) .review{background:var(--paper,#f7f6f2)}
.review-prog{font-weight:800;font-size:14px;color:var(--navy,#1d3557)}
.review p{font-size:15px;line-height:1.7;margin:0}
.review cite{font-style:normal;font-size:13px;color:var(--muted,#6b6f72);margin-top:auto}
.prog-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
@media(max-width:860px){.prog-grid{grid-template-columns:1fr}}
.prog-card{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:16px;padding:22px;background:#fff;transition:.15s}
.prog-card:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.06)}
.prog-kicker{font-size:12.5px;font-weight:700;color:var(--muted,#6b6f72);letter-spacing:.02em}
.prog-card h3{font-size:17px;margin:0}
.prog-card p{font-size:14px;color:var(--muted,#6b6f72);margin:0}
.tag-row{display:flex;flex-wrap:wrap;gap:8px}
.tag{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 13px;font-size:13.5px;font-weight:600}
@media(max-width:700px){.fit-grid{grid-template-columns:1fr}}
.fit-grid>div{background:var(--ice);border:1px solid var(--sky-soft);border-radius:14px;padding:22px}
.section.alt .fit-grid>div{background:#fff;border-color:var(--line)}
.fit-grid strong{display:block;font-size:16px;margin-bottom:8px;color:var(--navy)}
.fit-grid p{font-size:14.5px;color:#33404d}

/* info list */
.info-list{display:grid;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff}
.info-list>div{display:grid;grid-template-columns:120px 1fr;border-top:1px solid var(--line)}
.info-list>div:first-child{border-top:none}
.info-list dt{background:var(--ice);padding:15px 18px;font-weight:800;color:var(--navy);font-size:14.5px}
.info-list dd{padding:15px 18px;font-size:15px}
.info-list dd a{color:var(--sky);font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media(max-width:560px){.info-list>div{grid-template-columns:1fr}.info-list dt{padding-bottom:4px}.info-list dd{padding-top:4px}}

/* faq */
.sch{list-style:none;display:grid;gap:0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff}
.sch li{display:grid;grid-template-columns:132px 1fr;border-top:1px solid var(--line);align-items:start}
.sch li:first-child{border-top:none}
.sch li:nth-child(odd){background:var(--ice)}
.sch-d{padding:13px 16px;font-weight:800;color:var(--navy);font-size:14px;white-space:nowrap}
.sch-d i{font-style:normal;font-weight:600;color:var(--sky);margin-left:5px;font-size:13px}
.sch-t{padding:13px 16px;font-size:14.5px;line-height:1.65}
@media(max-width:600px){.sch li{grid-template-columns:1fr}.sch-d{padding-bottom:0}.sch-t{padding-top:6px}}
.faq-list{display:grid;gap:10px;max-width:860px}
.faq-item{background:#fff;border:1px solid var(--line);border-radius:12px;padding:0 20px}
.section:not(.alt) .faq-item{background:var(--paper)}
.faq-item summary{cursor:pointer;font-weight:800;padding:16px 0;list-style:none;position:relative;padding-right:28px}
.faq-item summary::-webkit-details-marker{display:none}
.faq-item summary::after{content:"+";position:absolute;right:2px;top:50%;transform:translateY(-50%);font-size:20px;color:var(--sky);font-weight:700}
.faq-item[open] summary::after{content:"−"}
.faq-item p{padding:0 0 18px;color:#33404d;font-size:14.5px}

/* guide */
.guide-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
@media(max-width:720px){.guide-grid{grid-template-columns:1fr}}
.guide-card{display:flex;flex-direction:column;gap:8px;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:24px;transition:.15s}
.section.alt .guide-card{background:#fff}
.guide-card:hover{border-color:var(--sky);box-shadow:0 10px 26px rgba(22,50,79,.08);transform:translateY(-2px)}
.guide-card h3{font-size:17px;font-weight:800;color:var(--navy)}
.guide-card p{font-size:14px;color:var(--muted);flex:1}
.guide-more{font-size:13.5px;font-weight:700;color:var(--coral)}
.guide-body p{margin-bottom:16px;font-size:15.5px;color:#2b3642}
.guide-body .lead{font-size:17px}
.guide-body h2{margin-top:34px}
.guide-body .step-list,.guide-body .check-list{margin-bottom:18px}
.guide-body a{color:var(--sky);font-weight:700;text-decoration:underline;text-underline-offset:3px}
.guide-cta{margin-top:30px;background:var(--ice);border:1px solid var(--sky-soft);border-radius:14px;padding:22px 26px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.guide-cta span{font-weight:800;font-size:16px}
/* 가이드 본문 링크 스타일(.guide-body a: 파랑·밑줄)이 CTA 남색 버튼 글씨를 덮던 것 (2026-09-17) */
.guide-cta .btn{text-decoration:none}
.guide-cta .btn-navy{color:#fff}

/* consult */
.consult{background:linear-gradient(140deg,var(--navy-dark),var(--navy));color:#fff;padding:72px 0}
.consult-grid{display:grid;grid-template-columns:1fr 1.15fr;gap:48px;align-items:start}
@media(max-width:820px){.consult-grid{grid-template-columns:1fr;gap:32px}}
.consult-ov{position:fixed;inset:0;z-index:200;background:rgba(10,16,26,.62);display:flex;align-items:center;justify-content:center;padding:16px}
.consult-ov[hidden]{display:none}
.consult-box{position:relative;width:100%;max-width:640px;max-height:92vh;overflow-y:auto;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.4)}
.consult-x{position:absolute;top:10px;right:10px;z-index:2;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:16px;cursor:pointer;line-height:1}
.consult-x:hover{background:rgba(255,255,255,.32)}
.consult-ov .consult{padding:36px 0 30px;border-radius:20px}
.consult-ov .consult-grid{grid-template-columns:1fr;gap:24px}
.consult-copy h2{font-size:clamp(24px,3.4vw,32px);font-weight:800;margin-bottom:14px}
.consult-copy>p{color:#d9e5f2;margin-bottom:22px}
.consult-points{list-style:none;display:grid;gap:10px}
.consult-points li{padding-left:26px;position:relative;font-size:14.5px;color:#b9c9d9}
.consult-points li::before{content:"—";position:absolute;left:0;color:var(--coral)}
.consult-form{background:#fff;border-radius:18px;padding:28px;color:var(--ink);box-shadow:0 18px 50px rgba(0,0,0,.25)}
.form-row{display:grid;gap:14px;margin-bottom:14px}
.form-row.two{grid-template-columns:1fr 1fr}
@media(max-width:560px){.form-row.two{grid-template-columns:1fr}}
.consult-form label{display:grid;gap:6px;font-size:13.5px;font-weight:700;color:#3b4754}
.consult-form .req{color:#c0392b;font-weight:700}
.consult-form input,.consult-form select,.consult-form textarea{width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 13px;font-size:15px;font-family:inherit;background:#fafbfc;color:var(--ink)}
.consult-form input:focus,.consult-form select:focus,.consult-form textarea:focus{outline:none;border-color:var(--sky);background:#fff}
.consult-form textarea{resize:vertical}
.consult-form .lab-plain{font-size:13.5px;font-weight:700;color:#3b4754;margin-bottom:-6px}
.consult-form .lab-sub{font-style:normal;font-weight:500;color:#8a95a1;font-size:12px;margin-left:4px}
.consult-form .chip-row{display:flex;flex-wrap:wrap;gap:8px}
.consult-form label.chip{display:inline-flex;position:relative;cursor:pointer;font-weight:600}
.consult-form label.chip input{position:absolute;opacity:0;width:1px;height:1px;padding:0;margin:0;pointer-events:none}
.consult-form label.chip span{border:1.5px solid var(--line);background:#fafbfc;border-radius:999px;padding:7px 13px;font-size:13.5px;color:#3b4754;transition:.12s}
.consult-form label.chip input:checked+span{border-color:var(--coral);background:#fff3ee;color:var(--coral)}
.consult-form label.chip input:focus-visible+span{outline:2px solid var(--sky);outline-offset:2px}
.consult-form label.agree{display:flex;align-items:center;gap:8px;font-size:14.5px;font-weight:600;color:var(--ink);cursor:pointer}
.consult-form label.agree input{width:18px;height:18px;padding:0;margin:0;flex:0 0 auto;accent-color:var(--coral)}
/* 동의 안내: 체크는 한 줄, 자세한 내용은 접었다 편다 (기본 접힘) */
.consult-form .agree-more{margin-top:-4px}
.consult-form .agree-more>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#6b7684;padding:2px 0}
.consult-form .agree-more>summary::-webkit-details-marker{display:none}
.consult-form .agree-more>summary::after{content:"";flex:0 0 auto;width:6px;height:6px;border-right:2px solid #a3aeb9;border-bottom:2px solid #a3aeb9;transform:rotate(45deg) translateY(-2px);transition:transform .15s}
.consult-form .agree-more[open]>summary::after{transform:rotate(225deg) translateY(1px)}
.consult-form .agree-more>summary:hover{color:var(--ink)}
.consult-form .agree-note{list-style:none;display:grid;gap:6px;font-size:12px;color:#8a95a1;line-height:1.55;margin-top:8px;padding:12px 13px;background:#fafbfc;border:1px solid var(--line);border-radius:10px}
.consult-form .agree-note b{color:#6b7684;font-weight:700}
.form-submit{width:100%;border:none;cursor:pointer;font-size:16px;padding:15px}
.form-submit:disabled{opacity:.6;cursor:default}
.form-fine{margin-top:12px;font-size:12.5px;color:#8a95a1;text-align:center}
.form-done{text-align:center;padding:34px 10px}
.form-done strong{display:block;font-size:19px;color:var(--navy);margin-bottom:8px}
.form-done p{color:var(--muted);font-size:14.5px}

/* floating cta */
/* 우하단 [전화 상담][상담 신청] — 전화 버튼은 이 플로팅 하나만 (2026-09-17, 11-30 뺐다가 12-03 되살림 — PC 는 t.js 번호 창이 뜨니 PC 에서 숨기지 말 것). 상담 신청만 #consult가 보이면 숨고(opacity) 자리는 유지 */
.float-bar{position:fixed;right:16px;bottom:18px;z-index:60;display:flex;align-items:center;gap:8px}
.float-cta,.float-tel{color:#fff;font-weight:800;font-size:15px;padding:13px 22px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.28);transition:.2s;white-space:nowrap}
.float-cta{background:var(--coral)}
.float-tel{background:var(--navy)}
.float-tel:hover{background:var(--navy-2)}
@media(max-width:400px){.float-bar{right:12px;bottom:14px}.float-cta,.float-tel{font-size:14.5px;padding:12px 18px}}
.float-cta:hover{background:#d5623b}
.float-cta.hide{opacity:0;pointer-events:none;transform:translateY(8px)}

/* footer */
.site-footer{background:#0b1c2e;color:#aebccb;padding:56px 0 36px;font-size:14px}
.footer-grid{display:grid;grid-template-columns:1fr 1.3fr;gap:44px}
@media(max-width:820px){.footer-grid{grid-template-columns:1fr}}
.footer-word{font-size:20px;font-weight:900;letter-spacing:-.02em;color:#fff;margin-bottom:16px}
.footer-word em{font-style:normal;color:var(--coral)}
.footer-links h3{color:#fff;font-size:15px;margin-bottom:14px}
.footer-linkset{display:flex;flex-wrap:wrap;gap:8px 6px}
.footer-linkset a{border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:5px 13px;font-size:12.5px;color:#aebccb;transition:.15s}
.footer-linkset a:hover{border-color:var(--coral);color:var(--coral)}
.footer-cta{margin-top:6px;font-size:14px;padding:11px 22px}
.footer-fine{margin-top:34px;padding-top:18px;border-top:1px solid rgba(255,255,255,.1);color:#6b7d8f;font-size:12.5px}
.footer-date{display:block;margin-top:6px}
/* ============================================================
   모바일 여백 리듬 (2026-09-23)
   ⚠ 이 블록은 CSS 문자열 맨 끝에 둔다 — 앞에 있는 더 좁은 미디어쿼리를
     소스 순서로 이겨야 한다. 데스크톱(≥761px)은 이 블록 밖이라 그대로다.
   ============================================================ */
:root{--sec-y:72px;--head-y:28px;--grid-g:18px;--card-p:24px}

@media(max-width:760px){
  :root{
    --sec-y:48px;    /* 섹션 상하 — 하한 40px */
    --head-y:18px;   /* 섹션 머리 → 본문 */
    --grid-g:12px;
    --card-p:20px;
  }

  /* 히어로 — 헤더가 sticky 라 위 여백을 줄여도 가려지지 않는다 */
  .hero-inner{padding:56px 22px 52px}
  .hero-sub{margin-top:14px}

  /* 섹션 껍데기 */
  .section{padding:var(--sec-y) 0}
  .consult{padding:var(--sec-y) 0}
  .sec-title{margin-bottom:10px}
  .sec-sub{margin-bottom:var(--head-y)}

  /* 격자 사이 */
  .camp-grid,.card-grid,.grid-2,.grid-3,.step-grid,.guide-grid,.teaser-grid{gap:var(--grid-g)}
  .consult-grid{gap:26px}
  .check-list{gap:8px}
  .prose p{margin-bottom:12px}
  .table-wrap{margin-top:14px}
  .sec-title-sm{margin-bottom:10px}
  .cmp th,.cmp td{padding:9px 11px}   /* 표 칸 — 가로도 같이 좁아져 넘침이 준다 */
  .cmp.kv tbody th{white-space:normal}   /* 두 칸 표 — 긴 항목 이름이 값 칸을 밀어내지 않게 줄바꿈 허용(낱말 단위, body keep-all) */
  .cmp.kv tbody td{overflow-wrap:anywhere}   /* 값 칸 — 띄어쓰기 없는 긴 영문·시간 표기 하나가 표를 화면 밖으로 밀지 않게(320px 실측 10px 넘침) */

  /* 접이식 질문 — summary 는 눌러야 하므로 44px 밑으로 내리지 않는다 */
  .faq-list{gap:8px}
  .faq-item summary{padding:13px 28px 13px 0}
  .faq-item p{padding-bottom:14px}

  /* 푸터 — 227장 전부에 똑같이 들어가는 가장 큰 덩어리다(elc.html 기준 2,070px).
     링크 80개는 그대로 두고 알약 사이와 높이만 좁힌다.
     ⚠ 아래 여백은 플로팅 [전화 상담] 버튼을 피하는 값이라 76px 밑으로 내리지 말 것. */
  .site-footer{padding:40px 0 76px}
  .footer-grid{gap:24px}
  .footer-word{margin-bottom:12px}
  .footer-links h3{margin-bottom:10px;font-size:14.5px}
  .footer-linkset{gap:6px 5px}
  /* ⚠ 알약 자체는 줄이지 않는다 — 지금도 29px 이라 더 줄이면 손가락으로 누르기 힘들다.
     좁히는 건 알약 사이 간격까지다. */
  .footer-fine{margin-top:20px;padding-top:14px}
}

@media(max-width:560px){
  :root{--sec-y:42px;--head-y:16px;--grid-g:10px;--card-p:18px}
}
`;

// ------------------------------------------------------------
// 생성
// ------------------------------------------------------------
// ------------------------------------------------------------
// 후기 카드 + 추천 프로그램 상세 페이지 (2026-09-05, extra-data.js)
// ------------------------------------------------------------
function reviewCards(list, title = null) {
  if (!list || !list.length) return "";
  return `${title ? `<h3 class="sec-title-sm" style="margin-top:28px">${title}</h3>` : ""}
    <div class="review-grid">${list.map((r) => `<blockquote class="review"><span class="review-prog">${r.program}</span><p>${r.text}</p><cite>${r.who}</cite></blockquote>`).join("\n")}</div>`;
}

function buildProgram(p) {
  const d = p.detail;
  const related = (d.related || []).map((href) => {
    const found = pages.find((pg) => pg.file === href);
    const m = found && found.html.match(/<title>([^<|]*)/);
    return m ? `<a href="${href}">${m[1].trim()}</a>` : null;
  }).filter(Boolean);
  const others = PROGRAMS.filter((x) => x.slug !== p.slug);
  const hero = `<section class="hero hero-sm"><div class="wrap hero-inner">
    <p class="hero-kicker">${p.kicker}</p>
    <h1>${p.name}</h1>
    <p class="hero-sub">${p.blurb}</p>
    ${promoHero(p.promo)}
  </div></section>`;
  const body = `
<section class="section"><div class="wrap narrow guide-body">
  <p class="lead">${d.lead}</p>
  ${promoBox(p.promo)}
  ${sitePhotos(p.slug)}
  ${d.sections.map((s) => `<h2 class="sec-title-sm">${s.h}</h2>${s.p}`).join("\n")}
  ${d.faq && d.faq.length ? `<h2 class="sec-title-sm">자주 묻는 질문</h2><div class="faq-list">${d.faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join("")}</div>` : ""}
  ${reviewCards(REVIEWS.filter((r) => r.camp === p.slug), "다녀온 학생의 이야기")}
  ${related.length ? `<p class="sec-sub" style="margin-top:26px">같이 보시면 좋은 안내: ${related.join(" · ")}</p>` : ""}
</div></section>
<section class="section alt"><div class="wrap">
  <h2 class="sec-title-sm">다른 프로그램</h2>
  <div class="prog-grid">${others.map((x) => `<a class="prog-card" href="${x.href}"><span class="prog-kicker">${x.kicker}</span><h3>${x.name}</h3><p>${x.blurb}</p><span class="camp-more">자세히 보기 →</span></a>`).join("\n")}</div>
</div></section>
${consultSection({ title: `${p.name} 상담 신청` })}`;
  const jsonld = [{ "@context": "https://schema.org", "@type": "Article", headline: p.name, description: d.desc, datePublished: "2026-09-05", author: { "@type": "Organization", name: "러닝트래블" } }];
  if (d.faq && d.faq.length) jsonld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: d.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) });
  return page({ file: `${p.slug}.html`, title: d.title, desc: d.desc, hero, body, jsonld });
}

const pages = [];
pages.push(buildIndex());
pages.push(buildCompare());
pages.push(buildAbout());
pages.push(buildFaq());
for (const k of Object.keys(CAMPS)) pages.push(buildCamp(k));
for (const ct of COUNTRIES) pages.push(buildCountry(ct));
for (const a of AGE_GROUPS) pages.push(buildAgeGroup(a));
for (const g of GRADES) pages.push(buildGrade(g));
for (const g of GRADES) for (const ct of COUNTRIES) pages.push(buildGradeCountry(g, ct));
pages.push(buildStudyHub());
for (const k of Object.keys(STUDY)) pages.push(buildStudy(k));
pages.push(buildStudyCompare());
pages.push(buildStudyCost());
pages.push(buildStudyProcess());
pages.push(buildStudyVisa());
pages.push(buildStudyGuardian());
pages.push(buildStudyAfter());
pages.push(buildStudyFaq());
for (const g of STUDY_GRADES) pages.push(buildStudyGrade(g));
pages.push(buildStudyGuideIndex());
pages.push(buildStPaul());
pages.push(buildStPaulAdmission());
pages.push(buildStPaulCurriculum());
pages.push(buildStPaulTuition());
pages.push(buildStPaulCollege());
pages.push(buildStPaulLife());
pages.push(buildStPaulVsAbroad());
pages.push(buildStPaulFaq());
pages.push(buildElc());
for (const u of ELC.universities) pages.push(buildElcUniv(u));
for (const a of ELC_AUDIENCES) pages.push(buildElcAudience(a));
pages.push(buildElcPartners());
pages.push(buildElcSuny());
pages.push(buildElcUcTransfer());
pages.push(buildElcTexas());
pages.push(buildElcSettlement());
pages.push(buildElcScholarship());
pages.push(buildElcGlossary());
pages.push(buildSummerHub());
for (const s of SUMMER_COUNTRIES) pages.push(buildSummerCountry(s));
for (const ic of INFO_COUNTRIES) pages.push(buildInfoCountry(ic));
for (const k of Object.keys(SCHEDULES)) pages.push(buildSchedulePage(k));
for (const d of DURATIONS) pages.push(buildDuration(d));
for (const g of GRADES) for (const d of DURATIONS) pages.push(buildGradeDuration(g, d));
for (const dp of DEPARTURES) pages.push(buildDeparture(dp));
pages.push(buildCalendar());
for (const bd of BUDGETS) pages.push(buildBudget(bd));
pages.push(buildGuideIndex());
for (const g of ALL_GUIDES) pages.push(buildGuideArticle(g));
for (const p of PROGRAMS) if (p.detail) pages.push(buildProgram(p)); // 추천 프로그램 상세 4p (관련 링크 제목 조회를 위해 마지막에 생성)

for (const p of pages) fs.writeFileSync(path.join(OUT, p.file), p.html);
const notFound = buildNotFound(); // 사이트맵·RSS 제외 — pages 에 넣지 않는다
fs.writeFileSync(path.join(OUT, notFound.file), notFound.html);
const askPage = buildAsk(); // 문의 남기기 /ask — noindex, 사이트맵·RSS 제외라 pages 에 넣지 않는다
fs.writeFileSync(path.join(OUT, askPage.file), askPage.html);
// 넓은 표 감싸개는 키보드·스크린리더로 닿을 수 있어야 한다(tabindex="0" role="region" aria-label="표 이름").
// 새 표를 만들고 속성을 빠뜨리면 여기서 알려 준다.
for (const p of pages) {
  const miss = (p.html.match(/<div class="table-wrap"(?![^>]*tabindex)[^>]*>/g) || []).length;
  if (miss) console.warn(`⚠ ${p.file}: table-wrap ${miss}개에 tabindex·role·aria-label 이 없습니다`);
}
fs.writeFileSync(path.join(OUT, "style.css"), CSS);
fs.writeFileSync(path.join(OUT, "CNAME"), BASE_URL.replace(/^https?:\/\//, ""));
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

// IndexNow 키 (제출은 sangsang-workers 중앙 크론)
const INDEXNOW_KEY = "5e5ad86af25533efae3948773b676a6c";
fs.writeFileSync(path.join(OUT, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);

// sitemap + robots + rss
const urls = pages.map((p) => `<url><loc>${BASE_URL}/${p.file === "index.html" ? "" : p.file}</loc><lastmod>${p.lastmod}</lastmod></url>`).join("\n");
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
// 파비콘 파일 — 네이버·구글은 data: 주소로 넣은 아이콘을 수집하지 못해 검색·광고에 지구본으로 나온다(2026-10-01). 실제 파일을 루트에 둔다
for (const f of fs.readdirSync(path.join(__dirname, "favicon"))) fs.copyFileSync(path.join(__dirname, "favicon", f), path.join(OUT, f));
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}/sitemap.xml\nSitemap: ${BASE_URL}/rss.xml`);

// RSS 홈 항목 — 캠프 수·모집 중인 나라는 data.js 에서 만든다(고정 문구로 두면 캠프가 늘거나 마감돼도 옛 안내가 나간다)
const rssOpen = Object.values(CAMPS).filter((c) => !c.closed);
const rssClosed = Object.values(CAMPS).filter((c) => c.closed);
const rssOpenCountries = [...new Set(rssOpen.map((c) => c.countryName))].join("·");
const rssAllCountries = [...new Set(Object.values(CAMPS).map((c) => c.countryName))].join("·");
const rssItems = [
  SEATS_ONLY
    ? { title: `${SEASON_LABEL} 해외캠프 ${CAMP_COUNT}종 — 남은 자리 추가 모집`, link: `${BASE_URL}/`, date: "Tue, 21 Jul 2026 09:00:00 +0900", desc: `${EXTRA_LINES} 그 밖의 과정은 모집 마감.` }
    : rssOpen.length
    ? { title: `${SEASON_LABEL} 해외캠프 ${CAMP_COUNT}종 — ${rssOpenCountries} 모집`, link: `${BASE_URL}/`, date: "Tue, 21 Jul 2026 09:00:00 +0900", desc: `${rssOpen.map((c) => c.name).join(", ")} 모집.${rssClosed.length ? ` ${rssClosed.map((c) => c.name).join(", ")} 모집 마감.` : ""}` }
    : { title: `${SEASON_LABEL} 해외캠프 ${CAMP_COUNT}종 — 모집 마감`, link: `${BASE_URL}/`, date: "Tue, 21 Jul 2026 09:00:00 +0900", desc: `${rssClosed.map((c) => c.name).join(", ")} 모집 마감. 2027 여름캠프 사전 상담을 받습니다.` },
  ...ALL_GUIDES.map((g) => ({ title: `[${g.cat === "study" ? "유학 가이드" : "캠프 가이드"}] ${g.title}`, link: `${BASE_URL}/${g.slug}.html`, date: new Date(g.date + "T09:00:00+09:00").toUTCString(), desc: g.desc })),
].map((it) => `  <item>\n    <title>${esc(it.title)}</title>\n    <link>${it.link}</link>\n    <guid isPermaLink="false">${it.link}#${esc(it.title)}</guid>\n    <pubDate>${it.date}</pubDate>\n    <description>${esc(it.desc)}</description>\n  </item>`).join("\n");
fs.writeFileSync(path.join(OUT, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n  <title>러닝트래블 — 해외캠프 안내</title>\n  <link>${BASE_URL}</link>\n  <description>${rssAllCountries} 해외캠프 모집 소식과 캠프·유학 가이드</description>\n  <language>ko</language>\n${rssItems}\n</channel>\n</rss>`);

console.log(`생성 완료: ${pages.length}개 페이지 + 404.html + ask.html + style.css + sitemap/robots/rss/CNAME → docs/`);
if (!FORM_ENDPOINT) console.warn("⚠ FORM_ENDPOINT 미설정 — 상담 양식 데모 모드 (gas-form.gs 배포 후 data.js에 입력)");

// 검색 결과 설명문 길이 맞춤 (2026-10-02 사장님 지시 "너무 긴 설명이라 잘리는 것 수정").
// 네이버는 80자 안팎에서 자른다. 글 중간에서 끊기지 않게 문장 단위로 줄이고,
// 첫 문장부터 길면 쉼표·가운뎃점·줄표 자리에서 끊는다. 80자 이하는 그대로 둔다(2026-10-08 네이버 사이트 진단 권고 — 전엔 85).
function fitDesc(raw, max = 80) {
  const s = String(raw || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const sents = s.split(/(?<=[.?!])\s+/);
  let out = "", k = 0;
  for (; k < sents.length; k++) {
    const next = out ? out + " " + sents[k] : sents[k];
    if (next.length > max) break;
    out = next;
  }
  if (out.length >= 45) return out;
  // 남은 첫 문장을 구절 단위로 덧붙인다
  const room = max - (out ? out.length + 1 : 0);
  const parts = sents[k].split(/(?<=[,·—])\s+|\s+(?=[—(])/);
  let cl = "";
  for (const p of parts) {
    const next = cl ? cl + " " + p : p;
    if (next.length > room) break;
    cl = next;
  }
  cl = cl.replace(/[\s,·—(]+$/, "");
  // 괄호가 열린 채 끊겼으면 그 괄호 앞까지 물린다
  while ((cl.match(/\(/g) || []).length > (cl.match(/\)/g) || []).length) cl = cl.slice(0, cl.lastIndexOf("(")).replace(/[\s,·—]+$/, "");
  // 조사로 끝나 말이 끊기거나 너무 짧은 구절은 붙이지 않는다
  if (out.length >= 30 && (cl.length < 15 || /(과|와|의|을|를|이|가|에|는|은|도|로|고|며)$/.test(cl))) return out;
  if (cl.length < 15) return out || s.slice(0, max).replace(/\s+\S*$/, "");
  if (!/[.?!]$/.test(cl)) cl += ".";
  return out ? out + " " + cl : cl;
}

// 제목이 검색 결과에서 잘리지 않게(2026-10-08 네이버 사이트 진단 권고 40자 — 전엔 48). 앞쪽 검색어는 그대로 두고 뒤에서부터 덜어 낸다:
// ' · ' 조각 → ' — ' 뒤 → 끝 괄호 → ' | ' 뒤 부제의 '·' 항목(남는 마지막 항목이 6자 미만이면 부제 통째) → 앞부분의 '·' 항목.
function fitTitle(raw, max = 40) {
  let t = String(raw || "").trim();
  const len = (s) => [...s.replace(/&amp;/g, "&")].length;
  while (len(t) > max && t.includes(" · ")) t = t.slice(0, t.lastIndexOf(" · "));
  if (len(t) > max && t.includes(" — ")) t = t.slice(0, t.lastIndexOf(" — "));
  if (len(t) > max) t = t.replace(/\s*\([^()]*\)$/, "");
  if (len(t) > max && t.includes(" | ")) {
    const head = t.slice(0, t.indexOf(" | "));
    const items = t.slice(t.indexOf(" | ") + 3).split("·");
    while (items.length > 1 && len(`${head} | ${items.join("·")}`) > max) items.pop();
    const sub = items.join("·");
    t = len(`${head} | ${sub}`) <= max && len(items[items.length - 1]) >= 6 ? `${head} | ${sub}` : head;
  }
  while (len(t) > max && t.includes("·")) t = t.slice(0, t.lastIndexOf("·"));
  return t;
}
