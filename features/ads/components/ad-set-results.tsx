import { Badge } from "@/components/ui/badge";
import { TABLE_CLASSES } from "@/components/ui/table";
import type { AdCampaign } from "@/lib/db-schema-platform";

interface AdSetResultsProps {
  campaign: AdCampaign;
  money: (value: number) => string;
}

export function AdSetResults({ campaign, money }: AdSetResultsProps) {
  const remoteIds = campaign.remoteIds?.adSetIds ?? [];
  const results = campaign.stats?.adSets ?? [];
  if (remoteIds.length < 2 || results.length === 0) return null;

  return (
    <div className={TABLE_CLASSES.wrapper}>
      <table className={TABLE_CLASSES.table}>
        <thead className={TABLE_CLASSES.head}>
          <tr>
            <th className={TABLE_CLASSES.headCell}>Ad set</th>
            <th className={TABLE_CLASSES.headCell}>Budget share</th>
            <th className={TABLE_CLASSES.headCell}>Spend</th>
            <th className={TABLE_CLASSES.headCell}>Clicks</th>
            <th className={TABLE_CLASSES.headCell}>CTR</th>
            <th className={TABLE_CLASSES.headCell}>Results</th>
            <th className={TABLE_CLASSES.headCell}>Cost per result</th>
          </tr>
        </thead>
        <tbody className={TABLE_CLASSES.body}>
          {remoteIds.map((adSetId, index) => {
            const row = results.find((result) => result.adSetId === adSetId);
            const share = campaign.plan?.adSets[index]?.budgetShare ?? null;
            const costPerResult = row && row.conversions ? row.spend / row.conversions : null;
            return (
              <tr key={adSetId}>
                <td className={TABLE_CLASSES.cell}>{campaign.plan?.adSets[index]?.name ?? row?.name ?? adSetId}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{share === 0 ? <Badge status="paused" /> : share !== null ? `${Math.round(share * 100)}%` : "-"}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{row ? money(row.spend) : "-"}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{row ? row.clicks.toLocaleString() : "-"}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{row?.ctr !== null && row?.ctr !== undefined ? `${row.ctr.toFixed(2)}%` : "-"}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{row?.conversions ?? "-"}</td>
                <td className={`${TABLE_CLASSES.cell} tabular-nums`}>{costPerResult !== null ? money(costPerResult) : "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
