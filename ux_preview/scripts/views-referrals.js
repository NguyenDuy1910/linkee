/* Referrals — reached from the avatar menu. 20% of every payment from people you refer, for up to
   24 months. Free sign-ups earn nothing. Payouts wait for online payments; earnings are kept until then. */
(function () {
  const L = window.L;
  const { esc, btn } = L;
  const SHARE = 0.2;
  const MONTHS = 24;

  L.SEEDS.referrals = (persona) => ({
    people: persona === "new" ? [] : [
      { name: "Jordan Park", joined: "Nov 28", plan: "PRO", earned: 2.4 },
      { name: "Sophie Chen", joined: "Nov 21", plan: "PRO", earned: 2.4 },
      { name: "Lena Ortiz", joined: "Nov 14", plan: "FREE", earned: 0 },
      { name: "Amara Diallo", joined: "Nov 6", plan: "PRO", earned: 4.8 },
      { name: "Theo Grant", joined: "Nov 3", plan: "FREE", earned: 0 },
    ],
  });

  const money = (n) => `$${n.toFixed(2)}`;
  const mask = (name) => `${name.trim().slice(0, 2)}•••`;
  const link = (s) => `linkee.bio/join/${s.user.slug}`;
  const stat = (label, value) => `<div class="card lk-card lk-stat"><span class="lk-stat__label">${label}</span><span class="lk-stat__value lk-num">${value}</span></div>`;

  function peopleHTML(people) {
    if (!people.length) return `<div class="card lk-card"><p class="lk-small lk-muted" style="margin:0">No sign-ups yet. Share your referral link to start.</p></div>`;
    return `<div class="card lk-card lk-card--flush"><table class="lk-table lk-reftable">
        <thead><tr><th scope="col">Person</th><th scope="col">Joined</th><th scope="col">Plan</th><th scope="col">Earned</th></tr></thead>
        <tbody>${people.map((p) => `<tr><th scope="row"><span class="lk-row">${L.avatar(mask(p.name), { size: 28 })}<span>${esc(mask(p.name))}</span></span></th><td>${esc(p.joined)}</td><td>${L.chip(L.PLANS[p.plan].label, p.plan === "PRO" ? "accent" : "default")}</td><td class="lk-num">${p.earned ? money(p.earned) : "—"}</td></tr>`).join("")}</tbody>
      </table></div>`;
  }

  L.views.referrals = {
    title: "Referrals — Linkee",
    render(s) {
      const people = (s.referrals && s.referrals.people) || [];
      const paying = people.filter((p) => p.plan === "PRO").length;
      const earned = people.reduce((n, p) => n + p.earned, 0);
      const name = s.saved.displayName || s.user.name || "you";
      return `<div class="lk-settings lk-referrals">
        <div class="lk-pagehead"><div><h1 class="lk-h1">Referrals</h1>
          <p class="lk-referrals__headline">Share Linkee. Earn ${SHARE * 100}% for ${MONTHS} months.</p>
          <p class="lk-sub" style="margin:0">You get ${SHARE * 100}% of every payment from people you refer, for up to ${MONTHS} months. Free sign-ups don't earn.</p></div></div>
        ${L.alert({ tone: "accent", icon: "clock", title: "Payouts start when online payments launch.", description: "What you earn is kept here until then." })}
        <section class="lk-settings__section" aria-labelledby="ref-link-title"><div class="lk-settings__sechead"><h2 class="lk-h3" id="ref-link-title">Your referral link</h2></div>
          <div class="lk-referrals__link">${L.boxField({ id: "ref-link", label: "Referral link", value: link(s), attrs: { readonly: true } })}${btn({ label: "Copy", icon: "copy", variant: "primary", action: "copy" })}</div>
          <p class="lk-auto__note">The “Get yours like ${esc(name)}” badge on your page counts too.</p>
        </section>
        <div class="lk-stats">${stat("Sign-ups", L.fmt(people.length))}${stat("Paying customers", L.fmt(paying))}${stat("Earned", money(earned))}</div>
        <section class="lk-settings__section" aria-labelledby="ref-people-title"><div class="lk-settings__sechead"><h2 class="lk-h3" id="ref-people-title">People you referred</h2></div>
          ${peopleHTML(people)}
          ${people.length ? `<p class="lk-auto__note">Names are shortened to protect their privacy.</p>` : ""}
        </section>
      </div>`;
    },
    mount(root, s) {
      root.addEventListener("click", (e) => {
        if (e.target.closest('[data-action="copy"]')) L.copy(link(s), "Referral link copied");
      });
      root.addEventListener("focusin", (e) => { if (e.target.id === "ref-link") e.target.select(); });
    },
  };
})();
