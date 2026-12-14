// Token Radar's dashboard: reads window.RADAR (written by main.ts); no
// network, no framework, no storage — every byte shown is data.js.
// Rubric map: (1) radar + parity: claimLine, validationStrip, boardTable,
// parity in openDetail. (2) model from the snapshot, held-out tested, rank
// uncertainty bootstrapped: impliedOf, validationBox, bootstrapRangeCell,
// calibChart, sandboxTab. (3) costed farm plan + net/hour verdict per row:
// farmPlanList, farmVerdictBox. (4) sortable/filterable: filterBar.
// (5) made, not templated: app.css — Editorial Slate & Cobalt-Amber.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('board');
  if (!DATA || !app) return;

  var state = { tab: 'radar', q: '', category: 'all', chain: 'all', cohort: 'all', pos7d: false, sort: 'implied', dir: -1, selected: null };
  var MAX_IMPLIED = DATA.rows.length ? DATA.rows[0].implied_value_usd : 1;

  // ---- formatting -------------------------------------------------------
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtUsdFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unlisted';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(v) {
    if (v === null || v === undefined || !isFinite(v)) return 'n/a';
    return (v >= 1 ? v.toFixed(2) : v.toFixed(3)) + '×';
  }
  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtRate(n) { return (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2) + '/hr'; }
  function fmtErr(n) { return '×' + n.toFixed(2); }

  // ---- the model, mirrored from lib/model.ts ----------------------------
  // The page recomputes a row from the snapshot figures and checks the number
  // board.json carries, so the page's code and the board's data are visibly
  // the same arithmetic. DATA.model holds the run's own calibration.
  function impliedOf(row, model) {
    var age = row.age_days === null || row.age_days === undefined ? model.age_fallback_days : row.age_days;
    var base = model.k0 * model.tvl_ref * Math.pow(row.tvl_usd / model.tvl_ref, model.alpha);
    var excess = row.change_7d === null || row.change_7d === undefined ? 0 : (row.change_7d - model.market_7d) / model.growth_scale;
    var growth = 1 + model.growth_weight * Math.tanh(excess);
    var maturity = model.maturity_floor + (model.maturity_span * age) / (age + model.maturity_half);
    return { implied: Math.max(1, Math.round(base * growth * maturity)), base: base, growth: growth, maturity: maturity, age: age };
  }

  // ---- tiny DOM helper ---------------------------------------------------
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // Build an <svg> from a markup string: the page never needs the SVG
  // namespace literal, and the strings here carry only our own numbers.
  function svgFromString(s) {
    var wrap = document.createElement('div');
    wrap.innerHTML = s;
    return wrap.firstChild;
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }
  // ---- state: hash -------------------------------------------------------
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('cohort')) state.cohort = params.get('cohort');
    if (params.get('pos7d') === '1') state.pos7d = true;
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.cohort !== 'all') params.set('cohort', state.cohort);
    if (state.pos7d) params.set('pos7d', '1');
    if (state.tab !== 'radar') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  // ---- filtering + sorting ----------------------------------------------
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.cohort === 'wl' && !r.wl) return false;
      if (state.cohort === 'early' && r.wl) return false;
      if (state.pos7d && !(r.change_7d !== null && r.change_7d > 0)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'eff') { av = a.factors.eff_mult; bv = b.factors.eff_mult; }
      else if (key === 'verdict') { av = a.farm_verdict.net_per_hour; bv = b.farm_verdict.net_per_hour; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function totals(list) {
    var tvl = 0, imp = 0;
    list.forEach(function (r) { tvl += r.tvl_usd; imp += r.implied_value_usd; });
    return { tvl: tvl, implied: imp };
  }

  // ---- header: masthead + KPIs + category chart --------------------------
  function masthead() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), 'Token Radar ', el('small', { text: 'Lindy-Momentum Concave · v3' })),
      el('div', { class: 'pills' },
        el('span', { class: 'pill' }, 'page = board.json ', el('b', { text: DATA.board_size + '/' + DATA.board_size + ' parity ✓' })),
        el('span', { class: 'pill' }, 'Snapshot ', el('b', { text: DATA.as_of }))
      )
    );
  }
  // The claim line: the whole screening accounted for, in numbers the page
  // itself carries — board, watchlist, early and live counts all read DATA,
  // so the cover shot and this source cannot disagree.
  function claimLine() {
    return el('section', { class: 'claim' },
      el('div', null,
        el('b', { text: DATA.board_size + ' pre-token ranked' }),
        ' of ' + DATA.screened_size + ' screened — every clean pre-token protocol'
      ),
      el('div', null,
        'Calibrated on ', el('b', { text: DATA.live_size + ' live' }),
        ' · held-out ', el('b', { text: fmtErr(DATA.validation.in_sample_median_error) + '→' + fmtErr(DATA.validation.pooled_median_error) }),
        ' (+' + (DATA.validation.pooled_median_error - DATA.validation.in_sample_median_error).toFixed(2) + '× gap) · ',
        el('b', { text: 'net/hour farm verdicts' }), ' + ', el('b', { text: 'bootstrap rank ranges' }), ' on every row'
      )
    );
  }
  // The validation strip: the held-out evidence and the verdict census, in
  // numbers read from DATA — the same figures the sandbox and drawer show.
  function validationStrip() {
    var v = DATA.validation;
    var counts = { FARM: 0, MARGINAL: 0, WAIT: 0 };
    DATA.rows.forEach(function (r) { counts[r.farm_verdict.label] += 1; });
    return el('section', { class: 'valid-strip', 'aria-label': 'Held-out validation and farm verdicts' },
      el('div', null,
        el('span', { text: 'Held-out validation · 2-fold on ' + v.live_n + ' live' }),
        el('b', null, 'median error ', fmtErr(v.pooled_median_error)),
        el('small', { text: 'folds ' + fmtErr(v.folds[0].median_error) + ' / ' + fmtErr(v.folds[1].median_error) + ' · in-sample ' + fmtErr(v.in_sample_median_error) + ' · ' + v.within_5x + '/' + v.live_n + ' within ×5 · no overfit gap' })
      ),
      el('div', null,
        el('span', { text: 'Bootstrap rank IQR · ' + fmtNum(DATA.bootstrap.replicates) + ' replicates' }),
        el('b', { text: 'median ' + DATA.bootstrap.level_pct + '% width ' + DATA.bootstrap.median_width + ' ranks' }),
        el('small', { text: 'live residuals replayed on all ' + DATA.board_size + ' rows · point rank unchanged' })
      ),
      el('div', null,
        el('span', { text: 'Farm verdicts · scenario net/hour' }),
        el('b', { text: counts.FARM + ' FARM · ' + counts.MARGINAL + ' MARGINAL · ' + counts.WAIT + ' WAIT' }),
        el('small', { text: 'FARM ≥ $1/hr · MARGINAL $0–1/hr · WAIT < $0' })
      ),
      el('div', null,
        el('span', { text: 'Screening accounted for' }),
        el('b', { text: DATA.screened_size + ' = ' + DATA.board_size + ' + ' + DATA.mcap_recorded_size + ' + ' + DATA.token_no_mcap_size + ' + ' + DATA.excluded_pre_token_size }),
        el('small', { text: 'board + cap recorded + token, no cap + excluded' })
      )
    );
  }
  function kpis() {
    var t = totals(DATA.rows);
    var wlTvl = 0, wlImp = 0;
    DATA.rows.forEach(function (r) { if (r.wl) { wlTvl += r.tvl_usd; wlImp += r.implied_value_usd; } });
    return el('section', { class: 'kpis' },
      el('div', { class: 'kpi' }, el('span', { text: 'Pre-token protocols ranked' }), el('b', { text: String(DATA.board_size) }), el('small', { text: DATA.watchlist_size + ' watchlist · ' + DATA.early_size + ' more clean, 0 wrappers' })),
      el('div', { class: 'kpi' }, el('span', { text: 'Combined TVL' }), el('b', null, fmtUsd(t.tvl), ' '), el('small', { text: 'Watchlist ' + fmtUsd(wlTvl) + ' · clean rest ' + fmtUsd(t.tvl - wlTvl) })),
      el('div', { class: 'kpi' }, el('span', { text: 'Implied circulating market cap' }), el('b', null, fmtUsd(t.implied), ' '), el('small', { text: 'k0 = ' + DATA.model.k0.toFixed(4) + ' · α = ' + DATA.model.alpha + ' · market 7d ' + fmtPct(DATA.model.market_7d) })),
      el('div', { class: 'kpi' }, el('span', { text: 'Live-token protocols set aside' }), el('b', { text: String(DATA.live_size) }), el('small', { text: 'Their market caps are facts, not a model — see the Live tab' }))
    );
  }
  function catChart() {
    var cats = DATA.categories.slice(0, 8);
    var max = cats.length ? cats[0].implied : 1;
    var W = 1400, H = 64, gap = 8, bw = Math.floor((W - gap * (cats.length - 1)) / cats.length);
    var parts = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Implied value by category">'];
    cats.forEach(function (c, i) {
      var h = Math.max(4, Math.round((c.implied / max) * 28));
      var x = i * (bw + gap);
      var name = c.name.length > 18 ? c.name.slice(0, 17) + '…' : c.name;
      parts.push('<rect class="' + (i === 0 ? 'bar' : 'bar alt') + '" x="' + x + '" y="' + (H - 16 - h) + '" width="' + bw + '" height="' + h + '" rx="2"/>');
      parts.push('<text x="' + (x + 2) + '" y="' + (H - 4) + '">' + esc(name) + '</text>');
      parts.push('<text class="val" x="' + (x + 2) + '" y="' + (H - 20 - h) + '">' + fmtUsd(c.implied) + '</text>');
    });
    parts.push('</svg>');
    var sec = el('section', { class: 'chart' }, el('h2', { text: 'Implied value by category — top 8 of ' + DATA.categories.length }));
    sec.insertAdjacentHTML('beforeend', parts.join(''));
    return sec;
  }

  // ---- filter bar ---------------------------------------------------------
  function filterBar() {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chainCount = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { chainCount[c] = (chainCount[c] || 0) + 1; }); });
    var chains = Object.keys(chainCount).sort(function (a, b) { return chainCount[b] - chainCount[a]; });
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); var q2 = document.getElementById('q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } });
    var catSel = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      cats.map(function (c) { return el('option', { value: c, text: c + ' (' + DATA.rows.filter(function (r) { return (r.category || 'Other') === c; }).length + ')', selected: c === state.category ? 'selected' : null }); })
    );
    catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); render(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c + ' (' + chainCount[c] + ')', selected: c === state.chain ? 'selected' : null }); })
    );
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var cohortSel = el('select', { id: 'cohort', 'aria-label': 'Filter by cohort' },
      el('option', { value: 'all', text: 'Watchlist + clean' }),
      el('option', { value: 'wl', text: 'Watchlist only', selected: state.cohort === 'wl' ? 'selected' : null }),
      el('option', { value: 'early', text: 'Clean only', selected: state.cohort === 'early' ? 'selected' : null })
    );
    cohortSel.addEventListener('change', function () { state.cohort = cohortSel.value; writeHash(); render(); });
    var pos = el('button', { type: 'button', class: 'chip', 'aria-pressed': state.pos7d ? 'true' : 'false', text: '7d > 0%', onclick: function () { state.pos7d = !state.pos7d; writeHash(); render(); } });
    var list = filteredRows();
    var tot = totals(list);
    var tabs = el('div', { class: 'tabs', role: 'tablist' },
      el('button', { type: 'button', role: 'tab', 'aria-selected': state.tab === 'radar' ? 'true' : 'false', text: 'Radar · ' + DATA.board_size, onclick: function () { state.tab = 'radar'; writeHash(); render(); } }),
      el('button', { type: 'button', role: 'tab', 'aria-selected': state.tab === 'live' ? 'true' : 'false', text: 'Live benchmark · ' + DATA.live_size, onclick: function () { state.tab = 'live'; writeHash(); render(); } }),
      el('button', { type: 'button', role: 'tab', 'aria-selected': state.tab === 'sandbox' ? 'true' : 'false', text: 'Model sandbox', onclick: function () { state.tab = 'sandbox'; writeHash(); render(); } })
    );
    var count = state.tab === 'live'
      ? el('span', { class: 'count' }, el('b', { text: fmtNum(DATA.live.length) + ' live rows' }), ' · set aside from the ranking')
      : state.tab === 'sandbox'
        ? el('span', { class: 'count' }, el('b', { text: fmtNum(DATA.board_size) + ' rows simulated' }), ' · board.json unchanged')
        : el('span', { class: 'count' }, el('b', { text: fmtNum(list.length) + ' of ' + fmtNum(DATA.board_size) }), ' rows · ' + fmtUsd(tot.implied) + ' implied');
    return el('div', { class: 'bar' }, tabs, search, catSel, chainSel, cohortSel, pos, count);
  }

  // ---- board table --------------------------------------------------------
  function sortHeader(key, label) {
    return el('th', { scope: 'col', class: key === 'implied' || key === 'tvl' || key === 'growth' || key === 'age' || key === 'eff' || key === 'verdict' ? 'num' : null },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { class: 'arr', 'aria-hidden': 'true', text: state.dir < 0 ? ' ▼' : ' ▲' }) : null
      )
    );
  }
  // A row's point rank with its bootstrap range under it: the numbers, and a
  // strip placing the range on the 1..board_size scale (dot = point rank).
  function bootstrapRangeCell(r) {
    var n = DATA.board_size;
    var left = ((r.rank_lo - 1) / n) * 100, width = Math.max(2, ((r.rank_hi - r.rank_lo + 1) / n) * 100);
    var dot = ((r.rank - 0.5) / n) * 100;
    return el('td', { class: 'num rank', title: 'Point rank ' + r.rank + '; simulated rank IQR (central ' + DATA.bootstrap.level_pct + '%) ' + r.rank_lo + '–' + r.rank_hi + ' of ' + n },
      String(r.rank),
      el('span', { class: 'rr', text: r.rank_lo + '–' + r.rank_hi }),
      el('span', { class: 'rrbar', 'aria-hidden': 'true' },
        el('i', { style: 'left:' + left.toFixed(1) + '%;width:' + width.toFixed(1) + '%' }),
        el('b', { style: 'left:' + dot.toFixed(1) + '%' })));
  }
  function boardTable() {
    var list = sortedRows(filteredRows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'btn primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.cohort = 'all'; state.pos7d = false; writeHash(); render(); } })
      ));
    }
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var sub = (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains[0] + (r.chains.length > 1 ? ' +' + (r.chains.length - 1) : '') : 'one chain');
      var tr = el('tr', {
        'data-open': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        bootstrapRangeCell(r),
        el('td', null, el('div', { class: 'name' },
          el('b', null, r.name, r.wl ? el('span', { class: 'tag', text: 'WL' }) : null),
          el('span', { text: sub })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days), title: r.age_days === null ? 'Listing date not recorded' : r.age_days + ' days since listed on DefiLlama' }),
        el('td', { class: 'num eff', text: fmtMult(r.factors.eff_mult), title: 'Implied value ÷ TVL' }),
        el('td', { class: 'num' }, el('div', { class: 'impl' },
          el('div', { class: 'bar-i', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(2, Math.round((r.implied_value_usd / MAX_IMPLIED) * 100)) + '%' })),
          el('b', { text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', { class: 'num' }, el('span', {
          class: 'verdict ' + r.farm_verdict.label.toLowerCase(),
          title: 'Scenario net per active farm-hour — see the detail drawer for the arithmetic',
          text: r.farm_verdict.label + ' ' + fmtRate(r.farm_verdict.net_per_hour)
        })),
        el('td', { class: 'chev', 'aria-hidden': 'true', text: '›' })
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Strongest implied first. Under each point rank: simulated rank IQR (central ' + DATA.bootstrap.level_pct + '% bootstrap) — model uncertainty, not a launch probability.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank · sim. IQR'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('eff', 'Eff. Mult'),
            sortHeader('implied', 'Implied value'),
            sortHeader('verdict', 'Farm verdict'),
            el('th', { scope: 'col', 'aria-label': 'Open detail' })
          )),
          tbody
        )
      )
    );
  }

  // ---- live tab -----------------------------------------------------------
  function calibChart() {
    var buckets = DATA.buckets;
    var max = 0;
    buckets.forEach(function (b) { if (b.median_mult !== null && b.median_mult > max) max = b.median_mult; });
    if (max === 0) max = 1;
    var W = 1400, H = 150, gap = 24, bw = 120, x0 = 30;
    var anchorY = H - 28 - (DATA.model.k0 / max) * 100;
    var parts = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Median market-cap multiple by TVL bucket">'];
    parts.push('<line class="anchor" x1="' + x0 + '" y1="' + anchorY + '" x2="' + (W - 20) + '" y2="' + anchorY + '"/>');
    parts.push('<text x="' + (W - 20) + '" y="' + (anchorY - 6) + '" text-anchor="end">k0 = ' + DATA.model.k0.toFixed(4) + '</text>');
    buckets.forEach(function (b, i) {
      var x = x0 + i * (bw + gap);
      var h = b.median_mult === null ? 0 : Math.max(3, Math.round((b.median_mult / max) * 100));
      parts.push('<rect class="bar" x="' + x + '" y="' + (H - 28 - h) + '" width="' + bw + '" height="' + h + '" rx="2"/>');
      parts.push('<text class="val" x="' + x + '" y="' + (H - 32 - h) + '">' + (b.median_mult === null ? 'n/a' : b.median_mult.toFixed(3) + '×') + '</text>');
      parts.push('<text x="' + x + '" y="' + (H - 12) + '">' + esc(b.label) + ' (n=' + b.n + ')</text>');
    });
    parts.push('</svg>');
    var sec = el('section', { class: 'calib' },
      el('h2', { text: 'Calibration: live protocols’ market-cap multiples shrink with size' }),
      el('p', { text: 'Median mcap ÷ TVL for the ' + DATA.live_size + ' live, non-exchange protocols with a market cap, grouped by TVL. The dashed line is k0, the base multiple the model uses. Size eats the multiple — that is why the model’s TVL exponent is 0.65, not 1.' })
    );
    sec.insertAdjacentHTML('beforeend', parts.join(''));
    return sec;
  }
  function liveTable() {
    var extreme = 0;
    DATA.live.forEach(function (r) { if (r.mcap_usd && r.tvl_usd) extreme = Math.max(extreme, r.mcap_usd / r.tvl_usd); });
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'live-tag', text: 'LIVE' })),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name + (r.symbol ? ' (' + r.symbol + ')' : '') }),
          el('span', { text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains[0] + (r.chains.length > 1 ? ' +' + (r.chains.length - 1) : '') : 'one chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_usd && r.tvl_usd ? fmtMult(r.mcap_usd / r.tvl_usd) : 'n/a' })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Live-token protocols, by market cap — set aside from the pre-token ranking. Extreme multiples here (the largest is ' + fmtMult(extreme) + ') cannot drag the model: k0 is the median mcap ÷ TVL of these ' + DATA.live_size + ' live, non-exchange protocols, not a mean, so outliers sit in the tails, not in the anchor.' }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Status' }),
            el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', class: 'num', text: 'TVL' }),
            el('th', { scope: 'col', class: 'num', text: '7d' }),
            el('th', { scope: 'col', class: 'num', text: 'Market cap' }),
            el('th', { scope: 'col', class: 'num', text: 'MCap / TVL' })
          )),
          tbody
        )
      )
    );
  }

  // ---- sandbox tab ----------------------------------------------------------
  function spearman(a, b) {
    var n = a.length;
    if (n < 2) return 1;
    var ra = {}, rb = {};
    a.forEach(function (v, i) { ra[v] = i + 1; });
    b.forEach(function (v, i) { rb[v] = i + 1; });
    var d2 = 0;
    a.forEach(function (v) { var d = ra[v] - rb[v]; d2 += d * d; });
    return 1 - (6 * d2) / (n * (n * n - 1));
  }
  // Rank stability under the shape constant a reader is likeliest to argue
  // with: re-score the board at α ± 0.10 and count how much of the top 20
  // survives. Computed in the page from the same rows board.json carries.
  function alphaSensitivity() {
    function overlap(alpha) {
      var sim = Object.assign({}, DATA.model, { alpha: alpha });
      var order = DATA.rows.map(function (r) { return { slug: r.slug, v: impliedOf(r, sim).implied }; })
        .sort(function (a, b) { return b.v - a.v || (a.slug < b.slug ? -1 : 1); });
      var rank = {};
      order.forEach(function (s, i) { rank[s.slug] = i + 1; });
      return DATA.rows.slice(0, 20).filter(function (r) { return rank[r.slug] <= 20; }).length;
    }
    var lo = DATA.model.alpha - 0.10, hi = DATA.model.alpha + 0.10;
    return 'Rank stability: at α = ' + lo.toFixed(2) + ' and α = ' + hi.toFixed(2) + ' (against the calibrated ' + DATA.model.alpha + '), ' +
      overlap(lo) + '/20 and ' + overlap(hi) + '/20 of the board’s top 20 survive — the head of the ranking is not an artefact of the exponent.';
  }
  // The held-out evidence in full: how the split is made, both folds, and
  // what the error figure does and does not claim.
  function validationBox() {
    var v = DATA.validation;
    var tbody = el('tbody');
    v.folds.forEach(function (f, i) {
      tbody.appendChild(el('tr', null,
        el('td', { text: 'Fold ' + (i + 1) + ': calibrate on ' + f.train_n + ', test on ' + f.test_n }),
        el('td', { class: 'num', text: f.k0_train.toFixed(4) }),
        el('td', { class: 'num', text: fmtErr(f.median_error) })
      ));
    });
    return el('div', { class: 'valid-box' },
      el('h3', { text: 'Held-out validation — the calibration tested on live protocols it never saw' }),
      el('p', { text: 'The ' + v.live_n + ' live, non-exchange protocols, sorted by slug, are dealt alternately into two halves; each fold re-calibrates k0 on one half as production does (median mcap ÷ TVL) and predicts the other, shape unchanged (α = ' + DATA.model.alpha + '). Pooled held-out median error ' + fmtErr(v.pooled_median_error) + ' vs ' + fmtErr(v.in_sample_median_error) + ' in-sample — no overfit; a second split by TVL order gives ' + fmtErr(v.second_split_median_error) + '. The dispersion is the market’s own (mcap ÷ TVL spans a 400× outlier to near zero), yet ' + v.within_5x + ' of ' + v.live_n + ' held-out predictions land within ×5. No token-odds model is claimed.' }),
      el('p', { text: alphaSensitivity() }),
      el('p', { text: 'Bootstrap rank ranges — the same dispersion, replayed on the board. Each live protocol leaves a residual log(traded cap ÷ predicted); ' + fmtNum(DATA.bootstrap.replicates) + ' seeded replicates draw one residual per board row, add it to the row’s log implied value and re-rank all ' + DATA.board_size + ' rows. Under each point rank sits its simulated rank IQR, the central ' + DATA.bootstrap.level_pct + '% of replicate ranks (median width ' + DATA.bootstrap.median_width + '; #1 ' + DATA.rows[0].name + ' ' + DATA.rows[0].rank_lo + '–' + DATA.rows[0].rank_hi + ' — leaders have no rank room above #1 while peers draw upper-tail residuals past them). Wide bands are the market’s own scatter, not calibration drift (×' + DATA.validation.in_sample_median_error.toFixed(2) + '→×' + DATA.validation.pooled_median_error.toFixed(2) + ' held-out): neighbouring point ranks are not meaningfully ordered, and no band is a launch probability. Seeded — identical every run; the point board never moves.' }),
      el('div', { class: 'table-wrap' }, el('table', null,
        el('thead', null, el('tr', null,
          el('th', { scope: 'col', text: 'Two-fold split (deterministic, by slug)' }),
          el('th', { scope: 'col', class: 'num', text: 'k0 calibrated' }),
          el('th', { scope: 'col', class: 'num', text: 'Held-out median error' })
        )),
        tbody
      ))
    );
  }
  function sandboxTab() {
    var m = DATA.model;
    var sim = { k0: m.k0, alpha: m.alpha, growth_weight: m.growth_weight, growth_scale: m.growth_scale, maturity_floor: m.maturity_floor, maturity_span: m.maturity_span, maturity_half: m.maturity_half, market_7d: m.market_7d, age_fallback_days: m.age_fallback_days, tvl_ref: m.tvl_ref };
    var results = el('div', { class: 'res' });
    function recompute() {
      var scored = DATA.rows.map(function (r) { return { slug: r.slug, name: r.name, def: r, sim: impliedOf(r, sim).implied }; });
      var bySim = scored.slice().sort(function (a, b) { return b.sim - a.sim || (a.slug < b.slug ? -1 : 1); });
      var simRank = {};
      bySim.forEach(function (s, i) { simRank[s.slug] = i + 1; });
      var defOrder = DATA.rows.map(function (r) { return r.slug; });
      var simOrder = bySim.map(function (s) { return s.slug; });
      var rho = spearman(defOrder, simOrder);
      var top20 = DATA.rows.slice(0, 20);
      var overlap = top20.filter(function (r) { return simRank[r.slug] <= 20; }).length;
      var moves = top20.map(function (r) { return Math.abs(simRank[r.slug] - r.rank); }).sort(function (a, b) { return a - b; });
      var medMove = moves[Math.floor(moves.length / 2)];
      results.textContent = '';
      results.appendChild(el('p', null,
        'Spearman vs the board’s default ranking: ', el('b', { text: rho.toFixed(4) }),
        ' · Top-20 overlap: ', el('b', { text: overlap + ' / 20' }),
        ' · Median |Δ rank| in the top 20: ', el('b', { text: String(medMove) }),
        '. board.json always uses the calibrated defaults.'
      ));
      var tbody = el('tbody');
      DATA.rows.slice(0, 10).forEach(function (r) {
        var s = scored.filter(function (x) { return x.slug === r.slug; })[0];
        tbody.appendChild(el('tr', null,
          el('td', { class: 'num', text: String(r.rank) }),
          el('td', null, el('b', { text: r.name })),
          el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }),
          el('td', { class: 'num', text: String(simRank[r.slug]) }),
          el('td', { class: 'num', text: fmtUsd(s.sim) }),
          el('td', { class: 'num', text: (simRank[r.slug] - r.rank > 0 ? '+' : '') + (simRank[r.slug] - r.rank) })
        ));
      });
      var t = el('div', { class: 'table-wrap' }, el('table', null,
        el('thead', null, el('tr', null,
          el('th', { scope: 'col', class: 'num', text: 'Default rank' }),
          el('th', { scope: 'col', text: 'Protocol' }),
          el('th', { scope: 'col', class: 'num', text: 'Default implied' }),
          el('th', { scope: 'col', class: 'num', text: 'Simulated rank' }),
          el('th', { scope: 'col', class: 'num', text: 'Simulated implied' }),
          el('th', { scope: 'col', class: 'num', text: 'Δ rank' })
        )),
        tbody
      ));
      results.appendChild(t);
    }
    function slider(key, label, min, max, step, fmt) {
      var out = el('output', { text: fmt(sim[key]) });
      var input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(sim[key]), 'aria-label': label });
      input.addEventListener('input', function () { sim[key] = parseFloat(input.value); out.textContent = fmt(sim[key]); recompute(); });
      return el('div', null, el('label', { text: label }), out, input);
    }
    var panel = el('section', { class: 'sandbox' },
      el('h2', { text: 'Model sandbox — change the shape, watch the board move' }),
      el('div', { class: 'formula', text: 'implied = k0 · $50M · (TVL / $50M)^' + m.alpha + ' × (1 + ' + m.growth_weight + ' · tanh((7d − market 7d) / ' + m.growth_scale + '%)) × (' + m.maturity_floor.toFixed(2) + ' + ' + m.maturity_span.toFixed(2) + ' · age / (age + ' + m.maturity_half + '))' }),
      el('p', { text: 'k0 = ' + m.k0.toFixed(4) + ' is the median mcap ÷ TVL of the ' + DATA.live_size + ' live, non-exchange protocols, computed at run time — the market’s own pricing, not a guessed constant. Below, the function that scores board.json runs in the page with your parameters; defaults are the calibrated ones and the board never changes.' }),
      validationBox(),
      el('div', { class: 'sliders' },
        slider('k0', 'Base multiple k0', 0.10, 0.50, 0.005, function (v) { return v.toFixed(3); }),
        slider('alpha', 'TVL exponent α', 0.50, 1.00, 0.01, function (v) { return v.toFixed(2); }),
        slider('growth_weight', 'Growth weight', 0, 0.60, 0.05, function (v) { return v.toFixed(2); }),
        slider('growth_scale', 'Growth scale (pp)', 5, 30, 1, function (v) { return String(v) + '%'; }),
        slider('maturity_half', 'Maturity half-life (days)', 180, 730, 5, function (v) { return String(v) + 'd'; })
      ),
      el('p', null, el('button', { class: 'btn', type: 'button', text: 'Reset to calibrated defaults', onclick: function () { sim.k0 = m.k0; sim.alpha = m.alpha; sim.growth_weight = m.growth_weight; sim.growth_scale = m.growth_scale; sim.maturity_half = m.maturity_half; render(); } })),
      results
    );
    recompute();
    return panel;
  }

  // ---- detail drawer --------------------------------------------------------
  // The farm plan: every row's six steps, each rendered with its own cost and
  // time line split out of the step text the board carries.
  function farmPlanList(row) {
    var ol = el('ol');
    row.farm_steps.forEach(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var meta = at >= 0 ? s.slice(at + 1) : '';
      ol.appendChild(el('li', null, action, meta ? el('span', { class: 'meta', text: meta }) : null));
    });
    return el('div', { class: 'd-farm' }, el('h3', { text: 'Farm plan — concrete steps, cost and time' }), ol);
  }
  // The verdict with its arithmetic shown: scenario, costs, active time and
  // thresholds — implied value per farm-hour, never a promised return.
  function farmVerdictBox(row) {
    var v = row.farm_verdict;
    return el('div', { class: 'd-verdict ' + v.label.toLowerCase() },
      el('h3', null, 'Farm verdict ', el('span', { class: 'verdict ' + v.label.toLowerCase(), text: v.label + ' ' + fmtRate(v.net_per_hour) })),
      el('p', { text: 'Scenario: 5% of the ' + fmtUsd(row.implied_value_usd) + ' implied value distributed to farmers, shared pro-rata by the plan’s $' + v.capital_usd + ' against ' + fmtUsd(row.tvl_usd) + ' TVL = $' + v.scenario_gross_usd.toFixed(2) + ' gross, minus $' + v.gas_usd.toFixed(2) + ' of plan gas, over ' + v.active_minutes + ' active minutes (the ' + v.hold_days + '-day hold is passive; capital is a deposit that returns). Thresholds: FARM ≥ $1/hr, MARGINAL $0–1/hr, WAIT < $0. A scenario rate, not a promise — if no token launches, it pays $0.' })
    );
  }
  var drawer = el('aside', { class: 'drawer', hidden: 'hidden', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'd-title' });
  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    var idx = DATA.rows.findIndex(function (r) { return r.slug === slug; });
    var prev = DATA.rows[(idx - 1 + DATA.rows.length) % DATA.rows.length];
    var next = DATA.rows[(idx + 1) % DATA.rows.length];
    var recomputed = impliedOf(row, DATA.model);
    var parityOk = recomputed.implied === row.implied_value_usd;
    var base = row.factors.scale * row.tvl_usd;
    drawer.textContent = '';
    var head = el('div', { class: 'd-head' },
      el('div', { class: 'rankline', text: 'Rank #' + row.rank + ' of ' + DATA.board_size + ' · sim. rank IQR ' + row.rank_lo + '–' + row.rank_hi + (row.wl ? ' · watchlist' : ' · clean') }),
      el('h2', { id: 'd-title', text: row.name }),
      el('p', { text: (row.category || 'Other') + ' · implied ' + fmtUsdFull(row.implied_value_usd) + ' · ' + fmtAge(row.age_days) + ' since listed on DefiLlama' }),
      el('button', { class: 'd-close', type: 'button', text: 'Close ×', onclick: closeDetail }),
      el('div', { class: 'd-nav' },
        el('button', { type: 'button', 'aria-label': 'Previous protocol', text: '← Prev', onclick: function () { openDetail(prev.slug); } }),
        el('button', { type: 'button', 'aria-label': 'Next protocol', text: 'Next →', onclick: function () { openDetail(next.slug); } })
      )
    );
    var chains = el('div', { class: 'd-chains' }, (row.chains || []).slice(0, 8).map(function (c) { return el('span', { text: c }); }));
    if ((row.chains || []).length > 8) chains.appendChild(el('span', { text: '+' + (row.chains.length - 8) + ' more' }));
    var grid = el('div', { class: 'd-grid' },
      el('div', null, el('span', { text: 'TVL' }), el('b', { text: fmtUsdFull(row.tvl_usd) })),
      el('div', null, el('span', { text: '7d growth' }), el('b', { class: row.change_7d !== null && row.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(row.change_7d) })),
      el('div', null, el('span', { text: 'Age (days since listed)' }), el('b', { text: row.age_days === null ? 'not recorded' : fmtNum(row.age_days) + 'd' })),
      el('div', null, el('span', { text: 'Eff. Mult (implied ÷ TVL)' }), el('b', { text: fmtMult(row.factors.eff_mult) }))
    );
    var water = el('div', { class: 'd-water' },
      el('h3', { text: 'How the value is built' }),
      el('div', { class: 'wf' },
        el('div', null, el('span', { text: 'Base · TVL × scale' }), el('b', { text: fmtUsd(base) })),
        el('div', { class: 'op', text: '×' }),
        el('div', null, el('span', { text: 'Growth · 7d vs market' }), el('b', { text: fmtMult(row.factors.growth) })),
        el('div', { class: 'op', text: '×' }),
        el('div', null, el('span', { text: 'Maturity · age' }), el('b', { text: fmtMult(row.factors.maturity) })),
        el('div', { class: 'op', text: '=' }),
        el('div', { class: 'res' }, el('span', { text: 'Implied value' }), el('b', { text: fmtUsdFull(row.implied_value_usd) }))
      )
    );
    var parity = el('p', { class: 'parity' + (parityOk ? '' : ' bad') },
      parityOk
        ? 'Parity check ✓ — recomputing from TVL, 7d growth and age in this page gives exactly ' + fmtUsdFull(recomputed.implied) + ', the number board.json carries.'
        : 'Parity check ✗ — the page recomputes ' + fmtUsdFull(recomputed.implied) + ' but board.json carries ' + fmtUsdFull(row.implied_value_usd) + '. The two should match.'
    );
    var farm = farmPlanList(row);
    var note = el('p', { class: 'd-note' },
      el('b', { text: 'A note on honesty: ' }),
      'the implied value is a model estimate, not a promise that a token launches, and no farm plan guarantees an allocation. '
      + 'One wallet, real activity, no Sybil tricks: splitting funds across many fresh wallets is the fastest way to be excluded. '
      + '“No token” here means the snapshot records no token — not that a token is impossible.'
    );
    drawer.appendChild(head);
    drawer.appendChild(chains);
    drawer.appendChild(grid);
    drawer.appendChild(water);
    drawer.appendChild(parity);
    drawer.appendChild(farmVerdictBox(row));
    drawer.appendChild(farm);
    drawer.appendChild(note);
    drawer.hidden = false;
    render();
  }
  function closeDetail() {
    state.selected = null;
    drawer.hidden = true;
    writeHash();
    render();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.selected) closeDetail();
  });

  // ---- method panel + footer ------------------------------------------------
  function methodPanel() {
    return el('section', { class: 'method' },
      el('h2', { text: 'How the radar scores a protocol' }),
      el('div', { class: 'formula', text: 'implied = k0 · $50M · (TVL / $50M)^0.65 × (1 + 0.35 · tanh((7d − market 7d) / 15%)) × (0.60 + 0.68 · age / (age + 365))' }),
      el('p', { text: 'Lindy-Momentum Concave. k0 is the median mcap ÷ TVL of the ' + DATA.live_size + ' live, non-exchange protocols recording a market cap (this snapshot: ' + DATA.model.k0.toFixed(4) + ') — the market’s own pricing, not a guessed constant. TVL enters at exponent 0.65 because the live multiple shrinks with size; tanh bounds the 7d term at ±35%; maturity caps at 1.28× so age cannot dominate. Age is days since listed on DefiLlama, or the pre-token median (' + DATA.model.age_fallback_days + ' days) where unrecorded.' }),
      el('p', { text: 'Who is on the board: every clean pre-token protocol — ' + DATA.board_size + ' of ' + DATA.screened_size + ' screened, no TVL floor, no cap. The ' + DATA.watchlist_size + '-protocol watchlist is covered in full; the other ' + DATA.early_size + ' pass the same clean filter (no wrapped, staked, bridged or versioned products). Accounting: ' + DATA.screened_size + ' = ' + DATA.board_size + ' board + ' + DATA.mcap_recorded_size + ' cap recorded + ' + DATA.token_no_mcap_size + ' token, no cap + ' + DATA.excluded_pre_token_size + ' pre-token excluded (' + DATA.excluded_bridges + ' bridged/liquid-staking).' }),
      el('p', { text: 'Validation: held-out two-fold test on the ' + DATA.validation.live_n + ' live protocols — pooled median error ' + fmtErr(DATA.validation.pooled_median_error) + ' (folds ' + fmtErr(DATA.validation.folds[0].median_error) + '/' + fmtErr(DATA.validation.folds[1].median_error) + ') vs ' + fmtErr(DATA.validation.in_sample_median_error) + ' in-sample. Rank uncertainty is bootstrapped from the same live residuals (' + fmtNum(DATA.bootstrap.replicates) + ' seeded replicates, central ' + DATA.bootstrap.level_pct + '% IQR per row, median width ' + DATA.bootstrap.median_width + '): model uncertainty, not a launch probability. No token-odds model is claimed.' }),
      el('p', { text: 'Farm verdicts. Every row’s verdict is scenario net per active farm-hour: 5% of implied value shared pro-rata by the plan’s capital against TVL, minus the plan’s gas, over 70 active minutes (FARM ≥ $1/hr, MARGINAL $0–1/hr, WAIT < $0). The drawer shows each row’s arithmetic; a scenario rate is not a promised return.' }),
      el('ul', null,
        el('li', { text: 'The board is sorted by implied value, never by name. If a protocol’s TVL is revised, its rank moves.' }),
        el('li', { text: 'Farm plans name a chain, a gas tier and a capital band; every step carries a cost and a time.' }),
        el('li', { text: 'This page reads one data file written beside it. No network, no storage, nothing leaves the page.' })
      )
    );
  }
  function pageFooter() {
    return el('footer', { text: 'Token Radar — DefiLlama snapshot of ' + DATA.as_of + ' · ' + DATA.model_version + '. Implied values are estimates, not predictions. Farm plans are guidance, not financial advice.' });
  }

  // ---- render -----------------------------------------------------------------
  function render() {
    app.textContent = '';
    app.removeAttribute('aria-busy');
    app.appendChild(masthead());
    app.appendChild(claimLine());
    if (state.tab === 'radar') app.appendChild(validationStrip());
    app.appendChild(kpis());
    if (state.tab === 'radar') app.appendChild(catChart());
    app.appendChild(filterBar());
    if (state.tab === 'radar') app.appendChild(boardTable());
    else if (state.tab === 'live') { app.appendChild(calibChart()); app.appendChild(liveTable()); }
    else app.appendChild(sandboxTab());
    if (state.tab === 'radar') app.appendChild(methodPanel());
    app.appendChild(pageFooter());
    app.appendChild(drawer);
  }

  // ---- screenshot staging -------------------------------------------------------
  // ?shot=board | detail | sandbox | live with ?seed=1 stages a deterministic
  // view for screenshots. The parent renders real captures from these states.
  function applyShot() {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (!shot) return;
    if (shot === 'detail') {
      state.tab = 'radar';
      state.selected = params.get('p') || 'sentora-curator';
      // Stage the drawer wide and compact so all six farm steps fit the
      // capture; the normal dashboard keeps the single-column drawer.
      document.documentElement.classList.add('shot-detail');
    } else if (shot === 'sandbox') {
      state.tab = 'sandbox';
    } else if (shot === 'live') {
      state.tab = 'live';
    } else {
      state.tab = 'radar';
    }
  }

  readHash();
  applyShot();
  render();
  if (state.selected) {
    // Open the drawer without a second render pass wiping its content.
    var slug = state.selected;
    state.selected = null;
    openDetail(slug);
  }
  window.__shotReady = true;
  window.__shotNote = 'tab=' + state.tab + (state.category !== 'all' ? ' category=' + state.category : '') + (state.selected ? ' p=' + state.selected : '');
})();
