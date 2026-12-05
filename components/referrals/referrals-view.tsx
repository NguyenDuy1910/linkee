import { Alert, Avatar, Chip } from "@heroui/react";
import { Clock } from "@gravity-ui/icons";
import { BoxField, CopyButton } from "@/components/ui";
import type { Referrals } from "@/lib/data/referrals";

const money = (n: number) => `$${n.toFixed(2)}`;
/** Names are shortened to protect privacy: "Jordan Park" → "Jo•••". */
const mask = (name: string) => `${name.trim().slice(0, 2)}•••`;
const joined = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card lk-card lk-stat">
      <span className="lk-stat__label">{label}</span>
      <span className="lk-stat__value">{value}</span>
    </div>
  );
}

export function ReferralsView({ referrals, share, months }: { referrals: Referrals; share: number; months: number }) {
  const { link, people, totals } = referrals;
  return (
    <div className="lk-settings lk-referrals">
      <div className="lk-pagehead">
        <div>
          <h1 className="lk-h1">Referrals</h1>
          <p className="lk-referrals__sub">
            Earn {share}% of every payment from people you refer, for {months} months.
          </p>
        </div>
      </div>

      <div className="lk-referrals__link">
        <BoxField name="ref-link" label="Your referral link" value={link} readOnly />
        <CopyButton text={link} label="Copy" toastTitle="Referral link copied" variant="primary" />
      </div>

      <div className="lk-stats">
        <Stat label="Sign-ups" value={totals.signUps.toLocaleString("en-US")} />
        <Stat label="Paying customers" value={totals.paying.toLocaleString("en-US")} />
        <Stat label="Earned" value={money(totals.earned)} />
      </div>

      <Alert status="accent">
        <Alert.Indicator>
          <Clock />
        </Alert.Indicator>
        <Alert.Content>
          <Alert.Title>Payouts start when online payments launch.</Alert.Title>
        </Alert.Content>
      </Alert>

      <section className="lk-settings__section" aria-labelledby="ref-people-title">
        <div className="lk-settings__sechead">
          <h2 className="lk-h3" id="ref-people-title">
            People you referred
          </h2>
        </div>
        {people.length ? (
          <div className="card lk-card lk-card--flush">
            <table className="lk-table lk-reftable">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Earned</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <span className="lk-referrals__person">
                        <Avatar size="sm" aria-hidden>
                          <Avatar.Fallback>{p.name.trim().charAt(0).toUpperCase()}</Avatar.Fallback>
                        </Avatar>
                        <span>{mask(p.name)}</span>
                      </span>
                    </th>
                    <td>{joined(p.joinedAt)}</td>
                    <td>
                      <Chip size="sm" color={p.plan === "PRO" ? "accent" : "default"} variant="soft">
                        {p.plan === "PRO" ? "Pro" : "Free"}
                      </Chip>
                    </td>
                    <td>{p.earned ? money(p.earned) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card lk-card lk-auto__empty">
            <p className="lk-small lk-muted" style={{ margin: 0 }}>
              No sign-ups yet. Share your referral link to start.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
