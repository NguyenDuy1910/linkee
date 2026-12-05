/* Analytics — Views, Clicks and Click rate for your page, a daily chart and your top links.
   Free for everyone. Numbers are seeded and deterministic (no real traffic in the preview). */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;
  const RANGES = [7, 30, 90];

  // 180 days, oldest first: enough for the longest range plus the period before it.
  L.SEEDS.analytics = (persona) => {
    if (persona === "new") return { days: [] };
    let seed = 20261;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const days = [];
    for (let i = 0; i < 180; i++) {
      const weekend = i % 7 === 5 || i % 7 === 6 ? 1.25 : 1;
      const v = Math.round((150 + i * 0.9) * weekend * (0.8 + rnd() * 0.4));
      days.push({ v, c: Math.round(v * (0.2 + rnd() * 0.08)) });
    }
    return { days };
  };

  let range = 30;
  const sum = (arr, k) => arr.reduce((n, d) => n + d[k], 0);
  const pct = (r) => `${(r * 100).toFixed(1)}%`;
  const dayLabel = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };

  function totals(days, n) {
    const cur = days.slice(-n), prev = days.slice(-2 * n, -n);
    const t = (a) => { const v = sum(a, "v"), c = sum(a, "c"); return { v, c, r: v ? c / v : 0 }; };
    return { cur, now: t(cur), before: t(prev) };
  }
  // Change vs the previous period of the same length.
  function change(now, before, { points } = {}) {
    const diff = points ? (now - before) * 100 : before ? ((now - before) / before) * 100 : 0;
    const up = diff >= 0;
    const text = points ? `${up ? "+" : "−"}${Math.abs(diff).toFixed(1)} pts` : `${up ? "+" : "−"}${Math.abs(Math.round(diff))}%`;
    return `<span class="lk-stat__change" data-trend="${up ? "up" : "down"}">${icon(up ? "arrow-up" : "arrow-down")}${text}<span class="lk-muted"> vs previous ${range} days</span></span>`;
  }
  const statCard = (label, value, delta) => `<div class="card lk-card lk-stat"><span class="lk-stat__label">${label}</span><span class="lk-stat__value lk-num">${value}</span>${delta}</div>`;

  function chartHTML(cur) {
    const n = cur.length;
    const max = Math.max(...cur.map((d) => d.v)) || 1;
    const top = Math.ceil(max / 50) * 50;
    const W = 10, H = 120;
    const bars = cur.map((d, i) => {
      const x = i * W + 1, w = W - 2;
      const hv = (d.v / top) * H, hc = (d.c / top) * H;
      return `<g><title>${dayLabel(n - 1 - i)}: ${L.fmt(d.v)} views, ${L.fmt(d.c)} clicks</title><rect class="lk-chart__v" x="${x}" y="${H - hv}" width="${w}" height="${hv}" rx="1.5"/><rect class="lk-chart__c" x="${x}" y="${H - hc}" width="${w}" height="${hc}" rx="1.5"/></g>`;
    }).join("");
    return `<div class="card lk-card lk-chart">
        <div class="lk-row lk-row--between lk-row--wrap"><h2 class="lk-h3">Views and clicks per day</h2><span class="lk-chart__legend"><span><i class="lk-chart__key lk-chart__key--v"></i>Views</span><span><i class="lk-chart__key lk-chart__key--c"></i>Clicks</span></span></div>
        <div class="lk-chart__plot">
          <span class="lk-chart__y" aria-hidden="true"><span>${L.fmt(top)}</span><span>0</span></span>
          <svg viewBox="0 0 ${n * W} ${H}" preserveAspectRatio="none" role="img" aria-label="Views and clicks per day for the last ${n} days. Views ranged from ${L.fmt(Math.min(...cur.map((d) => d.v)))} to ${L.fmt(max)} a day.">${bars}</svg>
        </div>
        <div class="lk-chart__x" aria-hidden="true"><span>${dayLabel(n - 1)}</span><span>${dayLabel(Math.floor((n - 1) / 2))}</span><span>Today</span></div>
        <details class="lk-chart__table"><summary>Show as a table</summary>
          <table class="lk-table"><thead><tr><th scope="col">Day</th><th scope="col">Views</th><th scope="col">Clicks</th></tr></thead>
          <tbody>${cur.map((d, i) => `<tr><th scope="row">${n - 1 - i === 0 ? "Today" : dayLabel(n - 1 - i)}</th><td class="lk-num">${L.fmt(d.v)}</td><td class="lk-num">${L.fmt(d.c)}</td></tr>`).reverse().join("")}</tbody></table>
        </details>
      </div>`;
  }

  // Each link's share of the period's clicks follows its all-time clicks (deterministic).
  function topLinksHTML(s, now) {
    const links = s.saved.links;
    const weight = links.reduce((n, l) => n + (l.visible ? l.clicks : 0), 0);
    const rows = links.map((l) => ({ l, c: l.visible && weight ? Math.round((now.c * l.clicks) / weight) : 0 })).sort((a, b) => b.c - a.c);
    const body = rows.length
      ? rows.map(({ l, c }) => `<tr ${l.visible ? "" : 'data-hidden="true"'}><th scope="row"><span class="lk-toplinks__name"><span class="lk-ellipsis">${esc(l.title || l.url)}</span>${l.visible ? "" : L.chip("Hidden", "default", { icon: "eye-slash" })}</span></th><td class="lk-num">${L.fmt(c)}</td><td class="lk-num">${now.v ? pct(c / now.v) : "—"}</td></tr>`).join("")
      : `<tr><td colspan="3" class="lk-muted" style="text-align:left">No links yet. Add one on <a href="#/app/page">My Page</a>.</td></tr>`;
    return `<div class="card lk-card lk-card--flush lk-toplinks"><h2 class="lk-h3 lk-toplinks__title">Top links</h2>
      <table class="lk-table"><thead><tr><th scope="col">Title</th><th scope="col">Clicks</th><th scope="col">Click rate</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  L.views.analytics = {
    title: "Analytics — Linkee",
    render(s) {
      const days = (s.analytics && s.analytics.days) || [];
      const head = `<h1 class="lk-vh">Analytics</h1>`;
      if (!days.length)
        return `<div class="lk-analytics">${head}<div class="lk-empty"><span class="lk-empty__icon lk-empty__icon--accent">${icon("chart-column", "lk-icon--lg")}</span>
          <h2>No views yet</h2><p>Share linkee.bio/${esc(s.user.slug)} to start.</p>${btn({ label: "Copy link", icon: "copy", variant: "primary", action: "copy" })}</div></div>`;
      const { cur, now, before } = totals(days, range);
      return `<div class="lk-analytics">${head}
        <div class="lk-analytics__bar"><span class="lk-small lk-muted lk-ellipsis">linkee.bio/${esc(s.user.slug)}</span>
          <span class="lk-row"><span class="lk-small lk-muted" aria-hidden="true">Last</span>${L.seg("range", RANGES.map((n) => ({ id: String(n), label: `${n} days` })), String(range), { label: "Range: last", size: "sm" })}</span></div>
        <div class="lk-stats">
          ${statCard("Views", L.fmt(now.v), change(now.v, before.v))}
          ${statCard("Clicks", L.fmt(now.c), change(now.c, before.c))}
          ${statCard("Click rate", pct(now.r), change(now.r, before.r, { points: true }))}
        </div>
        ${chartHTML(cur)}
        ${topLinksHTML(s, now)}
        <p class="lk-auto__note">Views: how many times your page was opened. Clicks: taps on your links. Click rate: Clicks divided by Views.</p>
      </div>`;
    },
    mount(root, s) {
      L.wireSeg(root, (name, v) => { if (name === "range") { range = Number(v); L.render(); L.$('[data-seg="range"][aria-checked="true"]')?.focus(); } });
      root.addEventListener("click", (e) => {
        if (e.target.closest('[data-action="copy"]')) L.copy(`linkee.bio/${s.user.slug}`);
      });
    },
  };
})();
