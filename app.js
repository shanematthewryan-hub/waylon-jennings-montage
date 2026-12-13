// Waylon Jennings & The Highwaymen — v2 Editorial Montage & Documentary Tribute
// Features: Dual-tone editorial spreads, Irish documentary voiceovers, 8-stop interactive Highway Map,
// animated career & Four Voices infographics, sliding vinyl discography, Velvet Concert Hall + Playbill,
// Ken Burns slideshow, clock-free parlor trivia, LG webOS D-pad spatial nav + Back key 461.

(function () {
  "use strict";

  const DATA = window.WAYLON_DATA;
  const STORAGE_FAVS = "waylon_v2_favs";
  const STORAGE_LARGE = "waylon_v2_large";

  const state = {
    view: "overview", // overview | story | jessi-johnny | map | concert | archive
    chapterIndex: 0,
    tributeTab: "jessi", // jessi | johnny
    mapStopIndex: 3, // default Nashville (Waylon & Johnny)
    videoCategory: "all", // all | highwaymen | brotherhood | jessi | waylon | favourites
    selectedVideoId: DATA.videos[0].id,
    videoPlaying: false,
    galleryAlbum: "all", // all | waylon | jessi | brotherhood | places
    slideshowIndex: 0,
    slideshowTimer: null,
    activeVinylId: null,
    activeVoiceId: null,
    gemIndex: 0,
    quizIndex: 0,
    quizScore: 0,
    quizSelected: null,
    quizFinished: false,
    currentAudioFile: null,
    currentAudioTitle: "",
    favourites: loadFavs(),
    largeText: loadLarge()
  };

  function loadFavs() {
    try { return JSON.parse(localStorage.getItem(STORAGE_FAVS) || "[]"); } catch (_) { return []; }
  }
  function saveFavs() {
    try { localStorage.setItem(STORAGE_FAVS, JSON.stringify(state.favourites)); } catch (_) {}
  }
  function loadLarge() {
    try { return localStorage.getItem(STORAGE_LARGE) === "1"; } catch (_) { return false; }
  }
  function saveLarge() {
    try { localStorage.setItem(STORAGE_LARGE, state.largeText ? "1" : "0"); } catch (_) {}
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function announce(msg) {
    const el = document.getElementById("live-announcer");
    if (!el) return;
    el.textContent = "";
    window.setTimeout(() => { el.textContent = msg; }, 30);
  }

  function applyTextSize() {
    document.documentElement.classList.toggle("large-text", state.largeText);
    const btn = document.getElementById("btn-text-size");
    if (btn) {
      btn.setAttribute("aria-pressed", state.largeText ? "true" : "false");
      btn.textContent = state.largeText ? "Big Print: On" : "Big Print";
    }
  }

  // ===========================
  // DOCUMENTARY VOICEOVER ENGINE
  // ===========================
  const audioEl = document.getElementById("voiceover-audio");
  const dockEl = document.getElementById("narrator-dock");

  function syncAudioUI() {
    const playing = audioEl && !audioEl.paused && !!state.currentAudioFile;
    if (dockEl) {
      dockEl.hidden = !state.currentAudioFile;
      dockEl.classList.toggle("is-paused", !playing);
      const tEl = document.getElementById("narrator-dock-title");
      const pBtn = document.getElementById("narrator-pause-btn");
      if (tEl) tEl.textContent = state.currentAudioTitle || "Documentary Narration";
      if (pBtn) pBtn.textContent = playing ? "Pause" : "Resume";
    }
    document.querySelectorAll("[data-voice-file]").forEach((btn) => {
      const same = btn.dataset.voiceFile === state.currentAudioFile && playing;
      btn.classList.toggle("is-playing", same);
      const base = btn.dataset.voiceLabel || "Listen to Voiceover";
      btn.textContent = same ? `❚❚ Pause: ${base}` : `▶ ${base}`;
    });
  }

  function playVoiceover(file, title) {
    if (!audioEl || !file) return;
    if (state.currentAudioFile === file && !audioEl.paused) {
      audioEl.pause();
      syncAudioUI();
      return;
    }
    if (state.videoPlaying) {
      state.videoPlaying = false;
      render();
    }
    if (state.currentAudioFile !== file) {
      audioEl.src = file;
      state.currentAudioFile = file;
    }
    state.currentAudioTitle = title || "Documentary Narration";
    const p = audioEl.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
    syncAudioUI();
    announce(`Playing voiceover: ${state.currentAudioTitle}`);
  }

  function stopVoiceover() {
    if (!audioEl) return;
    audioEl.pause();
    audioEl.currentTime = 0;
    state.currentAudioFile = null;
    state.currentAudioTitle = "";
    syncAudioUI();
  }

  if (audioEl) {
    audioEl.addEventListener("timeupdate", () => {
      const fill = document.getElementById("narrator-progress-fill");
      const tm = document.getElementById("narrator-time");
      const pct = audioEl.duration ? (audioEl.currentTime / audioEl.duration) * 100 : 0;
      if (fill) fill.style.width = `${Math.min(100, pct)}%`;
      if (tm) tm.textContent = `${fmtTime(audioEl.currentTime)} / ${fmtTime(audioEl.duration || 0)}`;
    });
    audioEl.addEventListener("ended", () => {
      syncAudioUI();
    });
    audioEl.addEventListener("pause", syncAudioUI);
    audioEl.addEventListener("play", syncAudioUI);
  }

  // ===========================
  // SPATIAL NAVIGATION (Modern Web Guidance)
  // ===========================
  function getOpenDialog() {
    const dlgs = document.querySelectorAll("dialog[open]");
    return dlgs.length ? dlgs[dlgs.length - 1] : null;
  }

  function isVisibleCandidate(el) {
    if (!el || el.disabled || el.closest("[hidden]")) return false;
    if (typeof el.checkVisibility === "function") {
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    } else if (el.offsetParent === null) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function getSpatialCandidates(container) {
    return Array.from(container.querySelectorAll('button, a[href], [tabindex="0"]')).filter(isVisibleCandidate);
  }

  function findNextSpatialTarget(current, dir, container) {
    const candidates = getSpatialCandidates(container).filter((el) => el !== current);
    if (!candidates.length) return null;
    const cur = current.getBoundingClientRect();
    const curCx = cur.left + cur.width / 2;
    const curCy = cur.top + cur.height / 2;
    const tol = 4;
    const aligned = [];
    const fallback = [];

    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let inDir = false, gap = 0, overlap = false, perp = 0;

      if (dir === "ArrowRight") {
        inDir = r.left >= cur.right - tol;
        gap = Math.max(0, r.left - cur.right);
        overlap = r.bottom > cur.top + tol && r.top < cur.bottom - tol;
        perp = Math.abs(cy - curCy);
      } else if (dir === "ArrowLeft") {
        inDir = r.right <= cur.left + tol;
        gap = Math.max(0, cur.left - r.right);
        overlap = r.bottom > cur.top + tol && r.top < cur.bottom - tol;
        perp = Math.abs(cy - curCy);
      } else if (dir === "ArrowDown") {
        inDir = r.top >= cur.bottom - tol;
        gap = Math.max(0, r.top - cur.bottom);
        overlap = r.right > cur.left + tol && r.left < cur.right - tol;
        perp = Math.abs(cx - curCx);
      } else if (dir === "ArrowUp") {
        inDir = r.bottom <= cur.top + tol;
        gap = Math.max(0, cur.top - r.bottom);
        overlap = r.right > cur.left + tol && r.left < cur.right - tol;
        perp = Math.abs(cx - curCx);
      }
      if (!inDir) continue;
      if (overlap) aligned.push({ el, gap, perp });
      else fallback.push({ el, score: gap + 2.5 * perp });
    }
    if (aligned.length) {
      aligned.sort((a, b) => a.gap - b.gap || a.perp - b.perp);
      return aligned[0].el;
    }
    if (fallback.length) {
      fallback.sort((a, b) => a.score - b.score);
      return fallback[0].el;
    }
    return null;
  }

  // ===========================
  // THEME & NAVIGATION SYNC
  // ===========================
  function updateThemeAndNav() {
    const isVelvet = state.view === "overview" || state.view === "concert";
    document.body.classList.toggle("theme-velvet", isVelvet);
    document.body.classList.toggle("theme-paper", !isVelvet);

    document.querySelectorAll(".ed-nav-btn").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.dataset.nav === state.view ? "true" : "false");
    });

    const titles = {
      overview: "Waylon Jennings & The Highwaymen — An Interactive Living-Room Tribute",
      story: "The Story of Waylon Jennings | Living-Room Tribute",
      "jessi-johnny": "Jessi Colter & Johnny Cash | Waylon Jennings Tribute",
      map: "The Highway of Waylon's Life | Interactive Route Map",
      concert: "The Velvet Concert Hall | Waylon Jennings & The Highwaymen",
      archive: "Vinyl Record Shelf, Archival Plates & Parlor Trivia | Waylon Jennings"
    };
    document.title = titles[state.view] || titles.overview;
  }

  function render() {
    updateThemeAndNav();
    const stage = document.getElementById("editorial-stage");
    if (!stage) return;

    if (state.view === "overview") stage.innerHTML = renderOverview();
    else if (state.view === "story") stage.innerHTML = renderStory();
    else if (state.view === "jessi-johnny") stage.innerHTML = renderJessiJohnny();
    else if (state.view === "map") stage.innerHTML = renderMap();
    else if (state.view === "concert") stage.innerHTML = renderConcert();
    else if (state.view === "archive") stage.innerHTML = renderArchive();

    bindStageHandlers();
    syncAudioUI();
  }

  // ===========================
  // VIEW 1: OVERVIEW COVER MONTAGE
  // ===========================
  function renderOverview() {
    const d = DATA.dedication;
    const ribbon = [
      { idx: 0, roman: "I", name: "West Texas" },
      { idx: 1, roman: "II", name: "Clear Lake, 1959" },
      { idx: 3, roman: "IV", name: "Waylon & Jessi Colter" },
      { idx: 4, roman: "V", name: "Outlaw Nashville" },
      { idx: 5, roman: "VI", name: "The Highwaymen & Ireland" }
    ];

    return `
      <section class="cover-hero" aria-labelledby="cover-title">
        <div class="cover-photo-backdrop">
          <img src="assets/photos/waylon-1976.jpg" alt="Waylon Jennings performing with his leather-wrapped Fender Telecaster in 1976">
        </div>
        <div class="cover-amber-glow" aria-hidden="true"></div>

        <div class="cover-inner">
          <div class="cover-kicker">${esc(d.kicker)}</div>
          <h1 id="cover-title" class="cover-title">
            ${esc(d.title)}
            <em>${esc(d.subtitle)}</em>
          </h1>
          <p class="cover-years">${esc(d.years)}</p>
          <p class="cover-lead">${esc(d.lead)}</p>
          <div class="cover-actions">
            <button type="button" class="btn-gold" data-jump="story">Begin the Montage →</button>
            <button type="button" class="voiceover-btn voiceover-btn-dark"
                    data-voice-file="${esc(d.welcomeVoiceover.file)}"
                    data-voice-label="${esc(d.welcomeVoiceover.label)}">
              ▶ ${esc(d.welcomeVoiceover.label)}
            </button>
            <button type="button" class="btn-text-underline" data-jump="concert">Step into the Concert Hall</button>
          </div>
        </div>

        <footer class="cover-ribbon">
          <div class="ribbon-links" aria-label="Jump straight to a life chapter">
            ${ribbon
              .map(
                (r) => `<button type="button" class="ribbon-ch-btn" data-jump-chapter="${r.idx}"><strong>${r.roman}</strong>${esc(r.name)}</button>`
              )
              .join("")}
          </div>
          <span class="cover-dedication-foot">${esc(d.tag)}</span>
        </footer>
      </section>
    `;
  }

  // ===========================
  // VIEW 2: WARM ARCHIVAL STORY SPREAD + CAREER INFOGRAPHIC
  // ===========================
  function renderStory() {
    const ch = DATA.chapters[state.chapterIndex];
    const hasPrev = state.chapterIndex > 0;
    const hasNext = state.chapterIndex < DATA.chapters.length - 1;
    const prevTitle = hasPrev ? `← Chapter ${DATA.chapters[state.chapterIndex - 1].roman}` : "Beginning";
    const nextTitle = hasNext ? `Chapter ${DATA.chapters[state.chapterIndex + 1].roman}: ${DATA.chapters[state.chapterIndex + 1].location.split("&")[0].trim()} →` : "Explore Jessi & Johnny →";

    return `
      <div class="story-shell">
        <div class="story-top-strip">
          <div class="chapter-jump-bar" role="tablist" aria-label="Seven biography chapters">
            ${DATA.chapters
              .map(
                (c, i) => `<button type="button" class="ch-num-btn" data-story-idx="${i}" aria-current="${i === state.chapterIndex ? "true" : "false"}">${c.roman}. ${esc(c.era)}</button>`
              )
              .join("")}
          </div>

          <button type="button" class="voiceover-btn voiceover-btn-paper"
                  data-voice-file="${esc(ch.voiceover)}"
                  data-voice-label="Listen: ${esc(ch.voiceLabel)}">
            ▶ Listen: ${esc(ch.voiceLabel)}
          </button>
        </div>

        <article class="story-spread" aria-labelledby="story-h1">
          <div class="story-article">
            <span class="ed-kicker">Chapter ${ch.roman} of VII · ${esc(ch.era)} · ${esc(ch.location)}</span>
            <h1 id="story-h1">${esc(ch.title)}</h1>
            <p class="story-dropcap">${esc(ch.dropCapText)}</p>
            <p class="story-body-p">${esc(ch.body)}</p>

            <div class="editorial-quote">
              <blockquote>“${esc(ch.quote)}”</blockquote>
              <cite>— ${esc(ch.quoteCite)}</cite>
            </div>

            <div class="story-nav-footer">
              <button type="button" class="story-step-btn" data-story-step="-1" ${hasPrev ? "" : 'aria-disabled="true"'}>${esc(prevTitle)}</button>
              <span class="ed-kicker" style="letter-spacing:1.6px;">${esc(ch.readTime)}</span>
              <button type="button" class="story-step-btn is-next" data-story-step="1">${esc(nextTitle)}</button>
            </div>
          </div>

          <aside class="story-plates-col" aria-label="Archival photographs and margin notes">
            <div class="plates-duo">
              ${ch.plates
                .map(
                  (p) => `
                <figure class="museum-plate fit-${p.fit}">
                  <img src="${esc(p.file)}" alt="${esc(p.caption)}">
                  <figcaption><strong>${esc(p.num)}.</strong> ${esc(p.caption)}</figcaption>
                </figure>`
                )
                .join("")}
            </div>

            <div class="margin-teaser">
              <div>
                <span class="ed-kicker" style="font-size:15px;">Interactive Margin Note · Fact-Checked</span>
                <p>${esc(ch.marginSummary)}</p>
              </div>
              <button type="button" class="btn-ink" id="btn-open-margin">Open Notes (${ch.marginNotes.length})</button>
            </div>
          </aside>
        </article>

        <!-- Animated Career Infographic -->
        <section class="infographic-band" aria-labelledby="career-info-heading">
          <div class="infographic-head">
            <h2 id="career-info-heading">By the Numbers: 45 Years on the Highway</h2>
            <p>Verified Billboard, RIAA, Grammy, CMA &amp; Country Music Hall of Fame milestones</p>
          </div>

          <div class="stats-ribbon">
            ${DATA.careerStats
              .map(
                (s) => `
              <div class="stat-monolith">
                <span class="stat-num">${esc(String(s.value))}${esc(s.suffix)}</span>
                <span class="stat-label">${esc(s.label)}</span>
                <p class="stat-detail">${esc(s.detail)}</p>
              </div>`
              )
              .join("")}
          </div>

          <div class="era-bars-grid" aria-label="Five eras of Waylon Jennings career momentum">
            ${DATA.careerChart
              .map(
                (c) => `
              <div class="era-bar-col">
                <span class="era-bar-decade">${esc(c.decade)}</span>
                <div class="era-bar-track"><div class="era-bar-fill" style="--target-w: ${c.value}%"></div></div>
                <strong class="era-bar-title">${esc(c.label)}</strong>
                <span class="era-bar-note">${esc(c.milestone)}</span>
              </div>`
              )
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  // ===========================
  // VIEW 3: JESSI COLTER & JOHNNY CASH DEDICATED TRIBUTE WING
  // ===========================
  function renderJessiJohnny() {
    const isJessi = state.tributeTab === "jessi";
    const switcher = `
      <div class="tribute-switcher">
        <div class="tribute-tabs" role="tablist" aria-label="Waylon's two greatest life bonds">
          <button type="button" class="tribute-tab-btn" role="tab" data-tribute-tab="jessi" aria-selected="${isJessi}">
            Jessi Colter — His Wife &amp; Anchor
          </button>
          <button type="button" class="tribute-tab-btn" role="tab" data-tribute-tab="johnny" aria-selected="${!isJessi}">
            Johnny Cash — 37 Years of Brotherhood
          </button>
        </div>
        <button type="button" class="voiceover-btn voiceover-btn-paper"
                data-voice-file="${isJessi ? "assets/audio/vo-ch4-jessi.mp3" : "assets/audio/vo-cash-roommates.mp3"}"
                data-voice-label="${isJessi ? "Listen: Waylon & Jessi's Story (0:56)" : "Listen: Waylon & Johnny in Nashville (0:33)"}">
          ▶ ${isJessi ? "Listen: Waylon & Jessi's Story (0:56)" : "Listen: Waylon & Johnny in Nashville (0:33)"}
        </button>
      </div>
    `;

    if (isJessi) {
      return `
        <div class="tribute-shell">
          ${switcher}
          <article class="tribute-spread" aria-labelledby="jessi-h1">
            <div class="tribute-prose">
              <span class="ed-kicker">Married October 1969 – 13 February 2002 · Over 32 Years Together</span>
              <h1 id="jessi-h1">An Outlaw &amp; A Lady: Jessi Colter</h1>
              <p class="tribute-subtitle">“The heart of his home, a #1 star in her own right, and the faith that helped bring him safely through the storm.”</p>
              <p>Born Mirriam Rebecca Joan Johnson on 25 May 1943 in Phoenix, Arizona, Jessi grew up playing piano in her mother's Pentecostal church from age eleven. After an early marriage to guitar pioneer Duane Eddy (1962–1968), she returned to Phoenix — where Waylon Jennings fell head over heels for her voice and spirit.</p>
              <p>They married in Phoenix in late October 1969 with Jessi's own minister mother officiating. Taking the stage name Jessi Colter after a real outlaw ancestor who rode with Jesse James, she wrote and sang 1975's #1 Country / #4 Pop sensation <em>I'm Not Lisa</em>, stood as the sole woman on country music's first Platinum album (<em>Wanted! The Outlaws</em>, 1976), welcomed their son Shooter Jennings in 1979, and recorded 1981's <em>Leather and Lace</em> with Waylon.</p>

              <div class="tribute-facts-list">
                <h2>Why Jessi Was So Vital in Waylon's Life</h2>
                <ul>
                  <li>Through Waylon's most dangerous years of amphetamine and cocaine addiction, Jessi remained his steady spiritual and emotional anchor until he achieved sobriety in the mid-1980s.</li>
                  <li>She wrote their beloved signature duet <em>Storms Never Last</em> — a song about standing beside the person you love when the wind turns harsh.</li>
                  <li>In 2017 she shared their full, honest love story in her acclaimed memoir <em>An Outlaw and a Lady</em>, and returned to recording with <em>Edge of Forever</em> (2023).</li>
                </ul>
              </div>

              <div class="tribute-actions">
                <button type="button" class="btn-ink" data-watch-video="xcdhc3_Kpk4">Watch 'Storms Never Last' →</button>
                <button type="button" class="btn-outline-ink" data-watch-video="ZOgTVJOdFVU">Watch Jessi's 'I'm Not Lisa'</button>
                <button type="button" class="btn-outline-ink" data-open-vinyl="v-leather">Open 'Leather &amp; Lace' LP</button>
              </div>
            </div>

            <aside class="tribute-gallery-col">
              <figure class="tribute-main-plate">
                <img src="assets/photos/waylon-and-jessi.jpg" alt="Jessi Colter and Waylon Jennings smiling together in Littlefield, Texas on 04 July 1994">
                <figcaption><strong>Plate 02.</strong> Jessi Colter &amp; Waylon Jennings together on Waylon Jennings Day in Littlefield, Texas (04/07/1994). Public domain.</figcaption>
              </figure>
              <div class="tribute-second-row">
                <img src="assets/photos/jessi-colter-1976.jpg" alt="Jessi Colter 1976 Capitol Records portrait">
                <div>
                  <span class="ed-kicker" style="font-size:14px;">Capitol Records · 1976</span>
                  <h3>Trailblazer of Outlaw Country</h3>
                  <p>Jessi wasn't merely standing beside the outlaws — she was the only woman featured on <em>Wanted! The Outlaws</em> and a #1 crossover songwriter in her own right.</p>
                </div>
              </div>
            </aside>
          </article>
        </div>
      `;
    }

    return `
      <div class="tribute-shell">
        ${switcher}
        <article class="tribute-spread" aria-labelledby="johnny-h1">
          <div class="tribute-prose">
            <span class="ed-kicker">Nashville 1965 · Montreux 1984 · Dublin &amp; Belfast 1992</span>
            <h1 id="johnny-h1">Johnny Cash: Roommate, Champion &amp; Brother</h1>
            <p class="tribute-subtitle">“Two future legends pooling their rent, kicking down deadbolted doors, and conquering the world side by side.”</p>
            <p>Shortly after Chet Atkins signed Waylon to RCA in 1965, Waylon and Johnny Cash — both enduring divorces and relentless touring — shared a modest apartment in Madison/Nashville. Johnny insisted on cooking in his trademark black suit dusted head-to-toe in white flour while Waylon cleaned, and whenever one slept past the deadbolt, the other kicked the door off its hinges.</p>
            <p>Eleven years later they stepped behind studio mics at Johnny's House of Cash to cut <em>There Ain't No Good Chain Gang</em> (released May 1978, #2 Country), recorded their full 1986 duet album <em>Heroes</em>, and in December 1984 Johnny invited Waylon, Willie and Kris to Montreux, Switzerland — birthing The Highwaymen, who brought all four legends to Dublin's Point Theatre (15/04/1992) and Belfast's King's Hall (16/04/1992).</p>

            <div class="tribute-facts-list">
              <h2>Moments Between Waylon &amp; Johnny</h2>
              <ul>
                <li>Johnny Cash championed Waylon inside Nashville when Waylon was still an unknown newcomer from West Texas.</li>
                <li>At the very first Farm Aid benefit on 22/09/1985, Johnny brought Waylon out in front of 80,000 fans for a blistering live <em>Folsom Prison Blues</em>.</li>
                <li>Their Ireland connection ran deep: Johnny wrote <em>Forty Shades of Green</em> in 1959, and The Highwaymen's back-to-back Dublin &amp; Belfast shows in April 1992 became Irish country folklore.</li>
              </ul>
            </div>

            <div class="tribute-actions">
              <button type="button" class="btn-ink" data-watch-video="FIdKBChma0w">Watch 'Chain Gang' Live (1990) →</button>
              <button type="button" class="btn-outline-ink" data-watch-video="h-ajiuX7crk">Watch Farm Aid '85</button>
              <button type="button" class="voiceover-btn voiceover-btn-paper"
                      data-voice-file="assets/audio/vo-ireland-1992.mp3"
                      data-voice-label="Listen: Ireland Nights (1992)">
                ▶ Listen: Ireland Nights (1992)
              </button>
            </div>
          </div>

          <aside class="tribute-gallery-col">
            <figure class="tribute-main-plate cover-fit">
              <img src="assets/photos/johnny-cash-1969.jpg" alt="Johnny Cash portrait in 1969">
              <figcaption><strong>Plate 05.</strong> Johnny Cash photographed in 1969 — just three years after sharing a Nashville flat with Waylon. Joel Baldwin · Public domain.</figcaption>
            </figure>
            <div class="tribute-second-row">
              <img src="assets/photos/johnny-cash-1971.jpg" alt="Johnny Cash 1971 vintage concert programme" style="object-fit:contain;background:#14110e;padding:4px;">
              <div>
                <span class="ed-kicker" style="font-size:14px;">15–16 April 1992 · Ireland</span>
                <h3>Dublin &amp; Belfast Back-to-Back</h3>
                <p>The Highwaymen brought all four icons to The Point Theatre in Dublin (15/04/1992) and Belfast's King's Hall the very next night (16/04/1992).</p>
              </div>
            </div>
          </aside>
        </article>
      </div>
    `;
  }

  // ===========================
  // VIEW 4: ANIMATED 8-STOP HIGHWAY MAP + FOUR VOICES INFOGRAPHIC
  // ===========================
  function renderMap() {
    const stop = DATA.mapStops[state.mapStopIndex];
    const pinsSvg = DATA.mapStops
      .map((s, idx) => {
        const active = idx === state.mapStopIndex;
        const labelX = s.id === "littlefield" ? s.x - 36 : s.id === "luckenbach" ? s.x + 14 : s.x;
        const labelY = s.id === "clearlake" ? s.y - 22 : s.id === "nassau" ? s.y - 22 : s.id === "ireland" ? s.y - 28 : s.id === "littlefield" ? s.y - 14 : s.y + 34;
        return `
          <g class="map-pin-btn" data-map-idx="${idx}" role="button" tabindex="0" aria-label="Select stop: ${esc(s.place)} (${esc(s.year)})">
            ${active ? `<circle class="pin-pulse" cx="${s.x}" cy="${s.y}" r="22" fill="rgba(217,164,65,0.45)"/>` : ""}
            <circle cx="${s.x}" cy="${s.y}" r="${active ? 11 : 7}" fill="${active ? "#d9a441" : "#f5efe4"}" stroke="${active ? "#fffdf8" : "#d9a441"}" stroke-width="${active ? 3 : 2.2}"/>
            <text x="${labelX}" y="${labelY}" text-anchor="middle"
                  fill="${active ? "#ecc470" : "#cfc4b2"}"
                  font-family="${active ? "Georgia, serif" : "system-ui, sans-serif"}"
                  font-weight="${active ? "700" : "400"}"
                  font-size="${active ? "19" : "15"}">${esc(s.short)}</text>
          </g>`;
      })
      .join("");

    const voicesHtml = DATA.fourVoices
      .map(
        (v) => `
      <button type="button" class="voice-card" data-open-voice="${esc(v.memberId)}">
        <div class="voice-card-img">
          <img src="${esc(v.photo)}" alt="${esc(v.name)} portrait">
        </div>
        <div class="voice-card-body">
          <span class="voice-card-verse">${esc(v.verse)} · ${esc(v.era)}</span>
          <strong class="voice-card-name">${esc(v.name)}</strong>
          <span class="voice-card-persona">${esc(v.persona)}</span>
          <span class="voice-card-line">${esc(v.line)}</span>
        </div>
      </button>`
      )
      .join("");

    return `
      <div class="map-shell">
        <div class="map-grid">
          <div>
            <div class="map-heading">
              <span class="ed-kicker">Interactive Journey · Stop ${state.mapStopIndex + 1} of ${DATA.mapStops.length}</span>
              <h1>The Highway of Waylon's Life</h1>
              <p>Select any glowing stop on the map or ribbon below to hear its story and uncover what happened there.</p>
            </div>

            <div class="map-frame">
              <svg class="route-svg" viewBox="0 0 980 510" role="img" aria-label="Interactive route map of Waylon Jennings life stops from Texas across America to Switzerland and Ireland">
                <defs>
                  <pattern id="mapgrid" width="58" height="58" patternUnits="userSpaceOnUse">
                    <path d="M 58 0 L 0 0 0 58" fill="none" stroke="rgba(217,164,65,0.08)" stroke-width="1"/>
                  </pattern>
                  <radialGradient id="mapbg" cx="50%" cy="50%" r="62%">
                    <stop offset="0%" stop-color="#251f18"/>
                    <stop offset="100%" stop-color="#120f0c"/>
                  </radialGradient>
                </defs>
                <rect width="980" height="510" fill="url(#mapbg)"/>
                <rect width="980" height="510" fill="url(#mapgrid)"/>

                <!-- Stylized North America, Ireland & Europe silhouettes -->
                <path d="M 42 152 Q 160 105 320 122 Q 440 135 535 208 Q 550 285 482 382 Q 368 440 235 442 Q 115 415 62 325 Z"
                      fill="rgba(244,238,227,0.06)" stroke="rgba(217,164,65,0.22)" stroke-width="1.5"/>
                <path d="M 722 152 Q 765 130 794 176 Q 782 234 734 244 Q 704 214 722 152 Z"
                      fill="rgba(217,164,65,0.13)" stroke="rgba(217,164,65,0.48)" stroke-width="1.5"/>
                <path d="M 816 170 Q 892 152 948 218 Q 944 316 862 340 Q 806 280 816 170 Z"
                      fill="rgba(244,238,227,0.06)" stroke="rgba(217,164,65,0.22)" stroke-width="1.5"/>

                <text x="585" y="458" fill="rgba(245,239,228,0.26)" font-family="Georgia, serif" font-style="italic" font-size="18" letter-spacing="4">NORTH ATLANTIC</text>

                <!-- Animated Golden Highway Route -->
                <path class="route-dash-anim"
                      d="M 245 368 C 285 300, 305 225, 332 175 C 250 225, 180 285, 132 332 C 235 320, 335 305, 422 288 C 365 345, 315 385, 274 404 C 460 365, 700 325, 882 272 C 740 235, 635 222, 525 218 C 615 202, 685 198, 752 194"
                      fill="none" stroke="#d9a441" stroke-width="2.8" opacity="0.88"/>

                ${pinsSvg}
              </svg>
            </div>

            <div class="map-stops-strip" role="tablist" aria-label="Choose a stop on Waylon's highway">
              ${DATA.mapStops
                .map(
                  (s, i) => `<button type="button" class="stop-pill-btn" data-map-idx="${i}" aria-current="${i === state.mapStopIndex ? "true" : "false"}">${esc(s.short)}</button>`
                )
                .join("")}
            </div>
          </div>

          <aside class="map-detail-col" aria-labelledby="stop-heading">
            <div class="stop-header-row">
              <img src="${esc(stop.photo)}" alt="${esc(stop.title)}" class="${stop.photoFit === "contain" ? "fit-contain" : ""}">
              <div>
                <span class="ed-kicker" style="font-size:15px;">${esc(stop.place)} · ${esc(stop.year)}</span>
                <h2 id="stop-heading">${esc(stop.title)}</h2>
              </div>
            </div>

            <p class="stop-prose">${esc(stop.prose)}</p>

            <div class="stop-anecdote">
              <h3>Behind Closed Doors</h3>
              <p>“${esc(stop.anecdote)}”</p>
            </div>

            <div class="stop-actions">
              <button type="button" class="voiceover-btn voiceover-btn-paper"
                      data-voice-file="${esc(stop.voiceover)}"
                      data-voice-label="Listen to This Stop">
                ▶ Listen to This Stop
              </button>
              <button type="button" class="btn-ink" data-watch-video="${esc(stop.videoId)}">Watch Performance →</button>
            </div>
          </aside>
        </div>

        <!-- Animated Four Voices of Highwayman Infographic -->
        <section class="voices-band" aria-labelledby="voices-heading">
          <div class="infographic-head">
            <h2 id="voices-heading">Four Voices, Four Lifetimes: Inside “Highwayman”</h2>
            <p>Select any of the four legends to open his spotlight profile, signature guitar, and live performance</p>
          </div>
          <div class="voices-grid">${voicesHtml}</div>
        </section>
      </div>
    `;
  }

  // ===========================
  // VIEW 5: VELVET CONCERT HALL & PRINTED PLAYBILL
  // ===========================
  function getFilteredVideos() {
    if (state.videoCategory === "all") return DATA.videos;
    if (state.videoCategory === "favourites") return DATA.videos.filter((v) => state.favourites.includes(v.id));
    return DATA.videos.filter((v) => v.category === state.videoCategory);
  }

  function getSelectedVideo() {
    return DATA.videos.find((v) => v.id === state.selectedVideoId) || DATA.videos[0];
  }

  function videoThumb(v) {
    return v.thumb || `assets/thumbs/${v.id}.jpg`;
  }

  function renderConcert() {
    const list = getFilteredVideos();
    const cur = getSelectedVideo();
    const isFav = state.favourites.includes(cur.id);
    const cats = [
      { id: "all", label: `All (${DATA.videos.length})` },
      { id: "highwaymen", label: "The Highwaymen" },
      { id: "brotherhood", label: "Waylon & Johnny" },
      { id: "jessi", label: "Waylon & Jessi" },
      { id: "waylon", label: "Waylon Classics" },
      { id: "favourites", label: `Mam's Favourites (${state.favourites.length})` }
    ];

    const screenHtml = state.videoPlaying
      ? `<iframe class="concert-iframe"
                 title="${esc(cur.title)} — YouTube performance"
                 src="https://www.youtube.com/embed/${encodeURIComponent(cur.id)}?autoplay=1&rel=0&playsinline=1&modestbranding=1"
                 allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                 allowfullscreen></iframe>`
      : `<img class="screening-poster" src="${esc(videoThumb(cur))}" alt="${esc(cur.title)} preview">
         <div class="screening-overlay">
           <span class="screening-stamp">Screening Room · ${esc(cur.year)} · ${esc(cur.venue)}</span>
           <button type="button" class="play-medallion" id="btn-play-concert" aria-label="Play ${esc(cur.title)}">▶</button>
           <div class="screening-caption">
             <h1>${esc(cur.title)}</h1>
             <p>${esc(cur.artist)} — ${esc(cur.tagline)}</p>
           </div>
         </div>`;

    const stripHtml = list.length
      ? list
          .map(
            (v) => `
          <button type="button" class="film-card" data-select-video="${esc(v.id)}" aria-current="${v.id === cur.id ? "true" : "false"}">
            <img src="${esc(videoThumb(v))}" alt="${esc(v.title)}">
            <span>
              <span class="film-card-year">${state.favourites.includes(v.id) ? "★ " : ""}${esc(v.year)}</span>
              <strong class="film-card-title">${esc(v.title)}</strong>
            </span>
          </button>`
          )
          .join("")
      : `<p style="color:var(--cream-soft);font-family:var(--serif);font-size:22px;">No saved favourites yet — select any concert and click "Save to Mam's Favourites" on the programme playbill.</p>`;

    return `
      <div class="concert-shell">
        <div class="concert-cats">
          <div class="concert-cat-links" role="group" aria-label="Filter concert hall performances">
            ${cats
              .map(
                (c) => `<button type="button" class="cat-link-btn" data-video-cat="${c.id}" aria-pressed="${state.videoCategory === c.id}">${esc(c.label)}</button>`
              )
              .join("")}
          </div>
          ${
            cur.voiceover
              ? `<button type="button" class="voiceover-btn voiceover-btn-dark"
                         data-voice-file="${esc(cur.voiceover)}"
                         data-voice-label="Listen: Backstage Story">
                   ▶ Listen: Backstage Story
                 </button>`
              : ""
          }
        </div>

        <section class="concert-theatre" aria-label="Concert video screening room and programme liner notes">
          <div>
            <div class="screening-box">${screenHtml}</div>
            ${
              state.videoPlaying
                ? `<div class="screening-stop-bar">
                     <span style="color:var(--cream-soft);font-family:var(--serif);font-size:21px;">Now playing: ${esc(cur.title)}</span>
                     <button type="button" class="btn-velvet-outline" id="btn-stop-concert">Stop Screening</button>
                   </div>`
                : ""
            }
          </div>

          <aside class="playbill-sheet" aria-labelledby="pb-heading">
            <div>
              <div class="playbill-banner">
                <span class="pb-kicker">Programme Liner Notes</span>
                <h2 id="pb-heading">What Happened On That Night</h2>
              </div>

              <div class="pb-item">
                <h3>The Room</h3>
                <p>${esc(cur.onThatNight.scene)}</p>
              </div>
              <div class="pb-item">
                <h3>Behind the Cameras</h3>
                <p>${esc(cur.onThatNight.behind)}</p>
              </div>
              <div class="pb-secret-box">
                <h3>Something You May Never Have Known</h3>
                <p>${esc(cur.onThatNight.secret)}</p>
              </div>
            </div>

            <div class="pb-actions">
              <button type="button" class="pb-link-btn" id="btn-fav-concert" aria-pressed="${isFav}">
                ${isFav ? "★ Saved in Favourites" : "☆ Save to Mam's Favourites"}
              </button>
              <button type="button" class="pb-link-btn" id="btn-open-playbill">Full Big-Print Notes →</button>
            </div>
          </aside>
        </section>

        <section class="filmstrip-wrap" aria-label="Select another concert night">
          <div class="filmstrip-grid">${stripHtml}</div>
        </section>
      </div>
    `;
  }

  // ===========================
  // VIEW 6: VINYL ARCHIVE, 18 PHOTO PLATES & PARLOR TRIVIA
  // ===========================
  function renderArchive() {
    const vinylsHtml = DATA.vinyls
      .map(
        (v) => `
      <button type="button" class="vinyl-btn" data-open-vinyl="${esc(v.id)}">
        <div class="sleeve-stage">
          <div class="vinyl-disc" aria-hidden="true"></div>
          <div class="sleeve-cover ${v.fit === "contain" ? "fit-contain" : ""}">
            <img src="${esc(v.cover)}" alt="${esc(v.title)} (${esc(v.year)})">
            <span class="sleeve-tag">${esc(v.badge)}</span>
          </div>
        </div>
        <h2 class="vinyl-name">${esc(v.title)}</h2>
        <p class="vinyl-blurb">${esc(v.artist)} · ${esc(v.chart.split("·")[0].trim())}</p>
      </button>`
      )
      .join("");

    const albums = [
      { id: "all", label: `All Plates (${DATA.gallery.length})` },
      { id: "waylon", label: "Waylon" },
      { id: "jessi", label: "Jessi Colter" },
      { id: "brotherhood", label: "Johnny & Highwaymen" },
      { id: "places", label: "Historic Venues" }
    ];

    const photos = state.galleryAlbum === "all" ? DATA.gallery : DATA.gallery.filter((g) => g.album === state.galleryAlbum);
    const platesHtml = photos
      .map((g) => {
        const globalIdx = DATA.gallery.findIndex((x) => x.id === g.id);
        return `
          <button type="button" class="plate-btn" data-open-slide="${globalIdx}">
            <div class="plate-img-box ${g.fit === "contain" ? "fit-contain" : ""}">
              <img src="${esc(g.file)}" alt="${esc(g.title)}">
            </div>
            <span class="plate-meta-line">${esc(g.plate)} · ${esc(g.year)}</span>
            <span class="plate-title-line">${esc(g.title)}</span>
          </button>`;
      })
      .join("");

    return `
      <div class="archive-shell">
        <div class="archive-head">
          <div>
            <span class="ed-kicker">The Record Shelf &amp; Photograph Archive</span>
            <h1>Spin a Record · Open the Scrapbook</h1>
          </div>
          <div class="archive-head-actions">
            <button type="button" class="btn-ink" id="btn-launch-slideshow">▶ Start Full-Screen Slideshow</button>
            <button type="button" class="btn-outline-ink" id="btn-launch-quiz">Play Outlaw Trivia (${DATA.quiz.length})</button>
          </div>
        </div>

        <section aria-label="Eight landmark vinyl albums">
          <div class="vinyl-grid">${vinylsHtml}</div>
        </section>

        <section aria-labelledby="plates-heading">
          <div class="photo-archive-bar">
            <h2 id="plates-heading">Archival Photographic Plates</h2>
            <div class="album-filters" role="group" aria-label="Filter archival photo plates">
              ${albums
                .map(
                  (a) => `<button type="button" class="album-btn" data-gallery-album="${a.id}" aria-pressed="${state.galleryAlbum === a.id}">${esc(a.label)}</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="taschen-grid">${platesHtml}</div>
        </section>

        <section class="parlor-banner" aria-labelledby="parlor-heading">
          <div>
            <span class="ed-kicker-gold">Relaxed Living-Room Parlor Game · No Timer</span>
            <h2 id="parlor-heading">How Well Do You Know Waylon, Jessi &amp; The Highwaymen?</h2>
            <p>Twelve warm, unhurried questions — every single choice reveals a true, verified backstage story about Waylon Jennings, Jessi Colter, Johnny Cash, and their Irish nights.</p>
          </div>
          <button type="button" class="btn-gold" id="btn-launch-quiz-bottom">Play Outlaw Trivia →</button>
        </section>
      </div>
    `;
  }

  // ===========================
  // STAGE HANDLERS
  // ===========================
  function bindStageHandlers() {
    const stage = document.getElementById("editorial-stage");
    if (!stage) return;

    stage.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.jump;
        state.videoPlaying = false;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    stage.querySelectorAll("[data-jump-chapter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chapterIndex = Number(btn.dataset.jumpChapter);
        state.view = "story";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    stage.querySelectorAll("[data-voice-file]").forEach((btn) => {
      btn.addEventListener("click", () => {
        playVoiceover(btn.dataset.voiceFile, btn.dataset.voiceLabel);
      });
    });

    stage.querySelectorAll("[data-story-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chapterIndex = Number(btn.dataset.storyIdx);
        render();
      });
    });

    stage.querySelectorAll("[data-story-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.getAttribute("aria-disabled") === "true") return;
        const delta = Number(btn.dataset.storyStep);
        if (delta > 0 && state.chapterIndex === DATA.chapters.length - 1) {
          state.view = "jessi-johnny";
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        state.chapterIndex = Math.max(0, Math.min(DATA.chapters.length - 1, state.chapterIndex + delta));
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const marginBtn = stage.querySelector("#btn-open-margin");
    if (marginBtn) marginBtn.addEventListener("click", () => openMarginModal(DATA.chapters[state.chapterIndex]));

    stage.querySelectorAll("[data-tribute-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tributeTab = btn.dataset.tributeTab;
        render();
      });
    });

    stage.querySelectorAll("[data-map-idx]").forEach((el) => {
      const activate = () => {
        state.mapStopIndex = Number(el.dataset.mapIdx);
        render();
      };
      el.addEventListener("click", activate);
      if (el.tagName.toLowerCase() === "g") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activate();
          }
        });
      }
    });

    stage.querySelectorAll("[data-open-voice]").forEach((btn) => {
      btn.addEventListener("click", () => openVoiceModal(btn.dataset.openVoice));
    });

    stage.querySelectorAll("[data-watch-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedVideoId = btn.dataset.watchVideo;
        state.videoCategory = "all";
        state.videoPlaying = false;
        state.view = "concert";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    stage.querySelectorAll("[data-video-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.videoCategory = btn.dataset.videoCat;
        const list = getFilteredVideos();
        if (list.length && !list.some((v) => v.id === state.selectedVideoId)) {
          state.selectedVideoId = list[0].id;
          state.videoPlaying = false;
        }
        render();
      });
    });

    stage.querySelectorAll("[data-select-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedVideoId = btn.dataset.selectVideo;
        state.videoPlaying = false;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const playConcert = stage.querySelector("#btn-play-concert");
    if (playConcert) {
      playConcert.addEventListener("click", () => {
        stopVoiceover();
        state.videoPlaying = true;
        render();
      });
    }

    const stopConcert = stage.querySelector("#btn-stop-concert");
    if (stopConcert) {
      stopConcert.addEventListener("click", () => {
        state.videoPlaying = false;
        render();
      });
    }

    const favBtn = stage.querySelector("#btn-fav-concert");
    if (favBtn) {
      favBtn.addEventListener("click", () => {
        const id = state.selectedVideoId;
        const i = state.favourites.indexOf(id);
        if (i >= 0) state.favourites.splice(i, 1);
        else state.favourites.push(id);
        saveFavs();
        render();
      });
    }

    const pbBtn = stage.querySelector("#btn-open-playbill");
    if (pbBtn) pbBtn.addEventListener("click", () => openPlaybillModal(getSelectedVideo()));

    stage.querySelectorAll("[data-open-vinyl]").forEach((btn) => {
      btn.addEventListener("click", () => openVinylModal(btn.dataset.openVinyl));
    });

    stage.querySelectorAll("[data-gallery-album]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.galleryAlbum = btn.dataset.galleryAlbum;
        render();
      });
    });

    stage.querySelectorAll("[data-open-slide]").forEach((btn) => {
      btn.addEventListener("click", () => openSlideshow(Number(btn.dataset.openSlide), false));
    });

    const launchSS = stage.querySelector("#btn-launch-slideshow");
    if (launchSS) launchSS.addEventListener("click", () => openSlideshow(0, true));

    const launchQ1 = stage.querySelector("#btn-launch-quiz");
    const launchQ2 = stage.querySelector("#btn-launch-quiz-bottom");
    if (launchQ1) launchQ1.addEventListener("click", () => openQuizModal());
    if (launchQ2) launchQ2.addEventListener("click", () => openQuizModal());
  }

  // ===========================
  // NATIVE <dialog> MODALS
  // ===========================
  function openMarginModal(ch) {
    document.getElementById("margin-kicker").textContent = `Chapter ${ch.roman} · Fact-Checked Margin Notes`;
    document.getElementById("margin-title").textContent = ch.title;
    document.getElementById("margin-list").innerHTML = ch.marginNotes
      .map((n, i) => `<div class="margin-note-card"><span>Note ${i + 1}</span><p>${esc(n)}</p></div>`)
      .join("");
    const vBtn = document.getElementById("margin-voice-btn");
    vBtn.dataset.voiceFile = ch.voiceover;
    vBtn.dataset.voiceLabel = ch.voiceLabel;
    vBtn.onclick = () => playVoiceover(ch.voiceover, ch.voiceLabel);
    const dlg = document.getElementById("dialog-margin");
    if (!dlg.open) dlg.showModal();
  }

  function openVinylModal(id) {
    const v = DATA.vinyls.find((x) => x.id === id) || DATA.vinyls[0];
    state.activeVinylId = v.id;
    document.getElementById("vinyl-meta").textContent = `${v.year} · ${v.label} · Archival Liner Notes`;
    document.getElementById("vinyl-title").textContent = v.title;
    document.getElementById("vinyl-artist").textContent = v.artist;
    document.getElementById("vinyl-story").textContent = v.story;
    document.getElementById("vinyl-chart").textContent = v.chart;
    document.getElementById("vinyl-studio").textContent = v.studio;
    document.getElementById("vinyl-producer").textContent = v.producer;
    const img = document.getElementById("vinyl-cover");
    img.src = v.cover;
    img.alt = `${v.title} album archive artwork`;
    img.style.objectFit = v.fit === "contain" ? "contain" : "cover";
    document.getElementById("vinyl-tracks").innerHTML = v.keyTracks.map((t) => `<li>${esc(t)}</li>`).join("");
    const dlg = document.getElementById("dialog-vinyl");
    if (!dlg.open) dlg.showModal();
  }

  function openPlaybillModal(v) {
    document.getElementById("pb-dialog-kicker").textContent = `Programme Liner Notes · ${v.year} · ${v.venue}`;
    document.getElementById("pb-dialog-title").textContent = v.title;
    document.getElementById("pb-scene").textContent = v.onThatNight.scene;
    document.getElementById("pb-behind").textContent = v.onThatNight.behind;
    document.getElementById("pb-secret").textContent = v.onThatNight.secret;
    document.getElementById("pb-cast").textContent = v.onThatNight.cast;
    const dlg = document.getElementById("dialog-playbill");
    if (!dlg.open) dlg.showModal();
  }

  function stopSlideshowTimer() {
    if (state.slideshowTimer) {
      window.clearInterval(state.slideshowTimer);
      state.slideshowTimer = null;
    }
    const btn = document.getElementById("ss-autoplay");
    if (btn) {
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "▶ Auto Slideshow";
    }
  }

  function renderSlide() {
    const g = DATA.gallery[state.slideshowIndex];
    document.getElementById("ss-meta").textContent = `${g.plate} of ${DATA.gallery.length} · ${g.year}`;
    document.getElementById("ss-title").textContent = g.title;
    const img = document.getElementById("ss-img");
    img.src = g.file;
    img.alt = g.title;
    document.getElementById("ss-caption").textContent = g.caption;
    document.getElementById("ss-credit").textContent = g.credit;
  }

  function openSlideshow(idx, auto) {
    state.slideshowIndex = (idx + DATA.gallery.length) % DATA.gallery.length;
    renderSlide();
    const dlg = document.getElementById("dialog-slideshow");
    if (!dlg.open) dlg.showModal();
    stopSlideshowTimer();
    if (auto) toggleSlideshow();
  }

  function toggleSlideshow() {
    const btn = document.getElementById("ss-autoplay");
    if (state.slideshowTimer) {
      stopSlideshowTimer();
    } else {
      state.slideshowTimer = window.setInterval(() => {
        state.slideshowIndex = (state.slideshowIndex + 1) % DATA.gallery.length;
        renderSlide();
      }, 8000);
      if (btn) {
        btn.setAttribute("aria-pressed", "true");
        btn.textContent = "❚❚ Pause Slideshow";
      }
    }
  }

  function openVoiceModal(memberId) {
    const m = DATA.fourVoices.find((x) => x.memberId === memberId) || DATA.fourVoices[2];
    state.activeVoiceId = m.memberId;
    document.getElementById("voice-kicker").textContent = `${m.verse} · ${m.persona} · ${m.era}`;
    document.getElementById("voice-title").textContent = m.name;
    document.getElementById("voice-years").textContent = m.years;
    document.getElementById("voice-summary").textContent = m.summary;
    document.getElementById("voice-guitar").textContent = m.guitar;
    document.getElementById("voice-secret").textContent = m.secret;
    const img = document.getElementById("voice-photo");
    img.src = m.photo;
    img.alt = `${m.name} portrait`;
    document.getElementById("voice-credit").textContent = m.credit;
    const dlg = document.getElementById("dialog-voice");
    if (!dlg.open) dlg.showModal();
  }

  function renderGem() {
    const g = DATA.hiddenGems[state.gemIndex % DATA.hiddenGems.length];
    document.getElementById("gem-tag").textContent = `Hidden Gem · ${g.tag}`;
    document.getElementById("gem-title").textContent = g.title;
    document.getElementById("gem-fact").textContent = g.fact;
    document.getElementById("gem-counter").textContent = `Fact ${(state.gemIndex % DATA.hiddenGems.length) + 1} of ${DATA.hiddenGems.length} · Verified against archival records`;
  }

  function openGemModal(fixedIdx) {
    state.gemIndex = typeof fixedIdx === "number" ? fixedIdx : (state.gemIndex + 1) % DATA.hiddenGems.length;
    renderGem();
    const dlg = document.getElementById("dialog-gem");
    if (!dlg.open) dlg.showModal();
  }

  function renderQuizModal() {
    const body = document.getElementById("quiz-modal-body");
    if (!body) return;
    if (state.quizFinished) {
      body.innerHTML = `
        <div class="ed-dialog-head">
          <span class="ed-kicker">Outlaw Parlor Trivia Complete</span>
          <button type="button" class="btn-outline-ink" id="quiz-close-btn">Close</button>
        </div>
        <h1 id="quiz-modal-title" class="ed-dialog-title">You scored ${state.quizScore} out of ${DATA.quiz.length}!</h1>
        <p class="story-body-p">Whether you knew every line by heart or uncovered a few hidden gems about Waylon, Jessi Colter, Johnny Cash and Ireland, you've earned a front-row seat.</p>
        <div class="ed-dialog-actions">
          <button type="button" class="btn-ink" id="quiz-restart-btn" autofocus>Play Again</button>
          <button type="button" class="btn-outline-ink" id="quiz-close-bottom">Return to Archive</button>
        </div>`;
    } else {
      const q = DATA.quiz[state.quizIndex];
      const letters = ["A", "B", "C", "D"];
      const answered = state.quizSelected !== null;
      const opts = q.options
        .map((opt, i) => {
          let cls = "quiz-opt-btn";
          if (answered) {
            if (i === q.answer) cls += " is-correct";
            else if (i === state.quizSelected) cls += " is-wrong";
          }
          return `<button type="button" class="${cls}" data-q-opt="${i}" ${answered ? 'aria-disabled="true"' : ""}>
                    <span class="quiz-letter">${letters[i]}</span>
                    <span>${esc(opt)}</span>
                  </button>`;
        })
        .join("");

      const side = answered
        ? `<div class="quiz-reveal-box">
             <span class="ed-kicker" style="font-size:15px;">${state.quizSelected === q.answer ? "Spot On!" : "Great Guess — Here's the Story"}</span>
             <h2>Behind the Answer</h2>
             <p>${esc(q.story)}</p>
             <button type="button" class="btn-ink" id="quiz-next-btn" autofocus>${state.quizIndex === DATA.quiz.length - 1 ? "See Final Score" : "Next Question →"}</button>
           </div>`
        : `<div class="quiz-reveal-box">
             <span class="ed-kicker" style="font-size:15px;">No Timer · Relaxed Pace</span>
             <h2>Score: ${state.quizScore} / ${DATA.quiz.length}</h2>
             <p>Take your time and choose any answer. Every question unlocks a verified behind-the-scenes story.</p>
           </div>`;

      body.innerHTML = `
        <div class="ed-dialog-head">
          <span class="ed-kicker">Parlor Trivia · Question ${state.quizIndex + 1} of ${DATA.quiz.length}</span>
          <button type="button" class="btn-outline-ink" id="quiz-close-btn">Close</button>
        </div>
        <div class="quiz-modal-grid">
          <div>
            <h1 id="quiz-modal-title" class="quiz-q-title">${esc(q.q)}</h1>
            <div class="quiz-opts">${opts}</div>
          </div>
          ${side}
        </div>`;
    }

    const closeBtn = body.querySelector("#quiz-close-btn");
    const closeBot = body.querySelector("#quiz-close-bottom");
    const dlg = document.getElementById("dialog-quiz");
    if (closeBtn) closeBtn.addEventListener("click", () => dlg.close());
    if (closeBot) closeBot.addEventListener("click", () => dlg.close());

    body.querySelectorAll("[data-q-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.quizSelected !== null) return;
        const idx = Number(btn.dataset.qOpt);
        state.quizSelected = idx;
        if (idx === DATA.quiz[state.quizIndex].answer) state.quizScore += 1;
        renderQuizModal();
        const nb = document.getElementById("quiz-next-btn");
        if (nb) nb.focus();
      });
    });

    const nextBtn = body.querySelector("#quiz-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (state.quizIndex < DATA.quiz.length - 1) {
          state.quizIndex += 1;
          state.quizSelected = null;
        } else {
          state.quizFinished = true;
        }
        renderQuizModal();
      });
    }

    const restartBtn = body.querySelector("#quiz-restart-btn");
    if (restartBtn) {
      restartBtn.addEventListener("click", () => {
        state.quizIndex = 0;
        state.quizScore = 0;
        state.quizSelected = null;
        state.quizFinished = false;
        renderQuizModal();
      });
    }
  }

  function openQuizModal() {
    renderQuizModal();
    const dlg = document.getElementById("dialog-quiz");
    if (!dlg.open) dlg.showModal();
  }

  function installClosedByFallback() {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let downOut = false;
      dialog.addEventListener("pointerdown", (e) => { downOut = outside(e, dialog); });
      dialog.addEventListener("pointerup", (e) => { if (downOut && outside(e, dialog)) dialog.close(); });
    });
  }

  // ===========================
  // GLOBAL EVENTS & LG WEBOS REMOTE
  // ===========================
  function initGlobalEvents() {
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.nav;
        state.videoPlaying = false;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.getElementById("btn-text-size").addEventListener("click", () => {
      state.largeText = !state.largeText;
      saveLarge();
      applyTextSize();
    });

    document.getElementById("btn-surprise").addEventListener("click", () => openGemModal());

    // Narrator dock controls
    document.getElementById("narrator-pause-btn").addEventListener("click", () => {
      if (!audioEl || !state.currentAudioFile) return;
      if (audioEl.paused) audioEl.play().catch(() => {});
      else audioEl.pause();
      syncAudioUI();
    });
    document.getElementById("narrator-stop-btn").addEventListener("click", stopVoiceover);

    // Modal close/action bindings
    document.getElementById("margin-close").addEventListener("click", () => document.getElementById("dialog-margin").close());
    document.getElementById("margin-close-bottom").addEventListener("click", () => document.getElementById("dialog-margin").close());

    document.getElementById("vinyl-close").addEventListener("click", () => document.getElementById("dialog-vinyl").close());
    document.getElementById("vinyl-close-bottom").addEventListener("click", () => document.getElementById("dialog-vinyl").close());
    document.getElementById("vinyl-watch").addEventListener("click", () => {
      const v = DATA.vinyls.find((x) => x.id === state.activeVinylId);
      document.getElementById("dialog-vinyl").close();
      if (v) {
        state.selectedVideoId = v.videoId;
        state.videoCategory = "all";
        state.videoPlaying = false;
        state.view = "concert";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    document.getElementById("pb-close").addEventListener("click", () => document.getElementById("dialog-playbill").close());
    document.getElementById("pb-close-bottom").addEventListener("click", () => document.getElementById("dialog-playbill").close());
    document.getElementById("pb-play-video").addEventListener("click", () => {
      document.getElementById("dialog-playbill").close();
      stopVoiceover();
      state.videoPlaying = true;
      render();
    });

    const ssDlg = document.getElementById("dialog-slideshow");
    ssDlg.addEventListener("close", stopSlideshowTimer);
    document.getElementById("ss-prev").addEventListener("click", () => {
      state.slideshowIndex = (state.slideshowIndex - 1 + DATA.gallery.length) % DATA.gallery.length;
      renderSlide();
    });
    document.getElementById("ss-next").addEventListener("click", () => {
      state.slideshowIndex = (state.slideshowIndex + 1) % DATA.gallery.length;
      renderSlide();
    });
    document.getElementById("ss-autoplay").addEventListener("click", toggleSlideshow);
    document.getElementById("ss-close").addEventListener("click", () => ssDlg.close());

    document.getElementById("voice-close").addEventListener("click", () => document.getElementById("dialog-voice").close());
    document.getElementById("voice-close-bottom").addEventListener("click", () => document.getElementById("dialog-voice").close());
    document.getElementById("voice-watch").addEventListener("click", () => {
      const m = DATA.fourVoices.find((x) => x.memberId === state.activeVoiceId);
      document.getElementById("dialog-voice").close();
      if (m) {
        state.selectedVideoId = m.videoId;
        state.videoCategory = "all";
        state.videoPlaying = false;
        state.view = "concert";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    document.getElementById("gem-next").addEventListener("click", () => {
      state.gemIndex = (state.gemIndex + 1) % DATA.hiddenGems.length;
      renderGem();
    });
    document.getElementById("gem-close").addEventListener("click", () => document.getElementById("dialog-gem").close());
    document.getElementById("gem-close-bottom").addEventListener("click", () => document.getElementById("dialog-gem").close());

    document.querySelectorAll("dialog").forEach((d) => {
      d.addEventListener("close", () => { d.returnValue = ""; });
    });

    // Edge-based 2D Spatial Navigation + LG webOS Back key (461)
    document.addEventListener("keydown", (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = (e.composedPath && e.composedPath()[0]) || e.target;
      if (target && target.matches && target.matches(':read-write, select, input[type="range"], [role="slider"]')) return;

      const openDlg = getOpenDialog();

      if (e.keyCode === 461 || e.key === "Backspace" || e.key === "GoBack") {
        e.preventDefault();
        if (openDlg) { openDlg.close(); return; }
        if (state.videoPlaying) { state.videoPlaying = false; render(); return; }
        if (state.view !== "overview") { state.view = "overview"; render(); return; }
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const scope = openDlg || document.getElementById("site-shell");
        const active = document.activeElement;
        if (!active || !scope.contains(active) || !isVisibleCandidate(active)) {
          const first = getSpatialCandidates(scope)[0];
          if (first) { e.preventDefault(); first.focus(); }
          return;
        }
        const next = findNextSpatialTarget(active, e.key, scope);
        if (next) {
          e.preventDefault();
          next.focus();
          next.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
    });
  }

  function applyQueryState() {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view");
    if (["overview", "story", "jessi-johnny", "map", "concert", "archive"].includes(v)) state.view = v;
    if (q.has("chapter")) state.chapterIndex = Math.max(0, Math.min(DATA.chapters.length - 1, Number(q.get("chapter")) || 0));
    if (q.get("tribute") === "johnny") state.tributeTab = "johnny";
    if (q.has("stop")) state.mapStopIndex = Math.max(0, Math.min(DATA.mapStops.length - 1, Number(q.get("stop")) || 0));
    if (q.get("video")) state.selectedVideoId = q.get("video");
    if (q.get("large") === "1") state.largeText = true;
    applyTextSize();
    render();

    const modal = q.get("modal");
    if (modal === "margin") openMarginModal(DATA.chapters[state.chapterIndex]);
    else if (modal === "vinyl") openVinylModal(q.get("vinyl") || "v-leather");
    else if (modal === "playbill") openPlaybillModal(getSelectedVideo());
    else if (modal === "slideshow") openSlideshow(Number(q.get("photo") || 1), false);
    else if (modal === "voice") openVoiceModal(q.get("voice") || "waylon");
    else if (modal === "gem") openGemModal(0);
    else if (modal === "quiz") {
      if (q.has("quizAnswer")) {
        state.quizSelected = Number(q.get("quizAnswer"));
        if (state.quizSelected === DATA.quiz[0].answer) state.quizScore = 1;
      }
      openQuizModal();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    installClosedByFallback();
    initGlobalEvents();
    applyQueryState();
  });
})();
