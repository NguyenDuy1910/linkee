import { ChartColumn } from "@gravity-ui/icons";
import { CopyButton } from "@/components/ui";

export function AnalyticsEmpty({ username }: { username: string }) {
  const link = `linkee.bio/${username}`;
  return (
    <div className="lk-analytics">
      <h1 className="lk-vh">Analytics</h1>
      <div className="lk-empty">
        <span className="lk-empty__icon lk-empty__icon--accent">
          <ChartColumn />
        </span>
        <h2>No views yet</h2>
        <p>Share {link} to start.</p>
        <CopyButton text={link} label="Copy link" variant="primary" />
      </div>
    </div>
  );
}
