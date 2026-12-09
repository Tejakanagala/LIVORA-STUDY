import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { generateGrade, regenerateSet } from "./actions";

export interface DailyRow {
  grade: number;
  kind: "aptitude" | "current-affairs";
  id?: string;
  status: string;
  source?: string;
  title?: string;
  version?: number;
  note?: string;
}

/** Status of each grade's automatic daily sets for one date, with regenerate controls. */
export function DailyTable({ rows, date }: { rows: DailyRow[]; date: string }) {
  const grades = [...new Set(rows.map((r) => r.grade))];
  return (
    <div className="table-wrap">
      <table className="table" data-testid="daily-table">
        <thead>
          <tr><th scope="col">Class</th><th scope="col">Set</th><th scope="col">Status</th><th scope="col">Details</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          {grades.map((g) =>
            rows.filter((r) => r.grade === g).map((r, i) => (
              <tr key={`${g}-${r.kind}`} data-testid={`daily-${g}-${r.kind}`} data-status={r.status}>
                {i === 0 && <td rowSpan={2}><strong>Class {g}</strong></td>}
                <td>{r.kind === "aptitude" ? "Aptitude (Q1–Q5 + lesson)" : "Current Affairs (lesson + 5)"}</td>
                <td>
                  <span className={`status status-${r.status}`}>{r.status}</span>
                  {r.source && r.status === "published" && <span className="xs muted" style={{ display: "block" }}>{r.source === "template" ? "rule-based generator" : r.source === "seed" ? "reviewed content" : "AI"} · v{r.version}</span>}
                </td>
                <td className="small" style={{ maxWidth: 360 }}>
                  {r.title && <div>{r.title}</div>}
                  {r.note && <div className="xs muted">{r.note}</div>}
                </td>
                <td>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {r.id && r.status === "published" && <Link className="btn btn-sm" href={`/admin/daily/${r.id}`}>View</Link>}
                    {r.status === "missing" ? (
                      i === 0 && (
                        <ActionForm action={generateGrade} submitLabel="Generate now" small>
                          <input type="hidden" name="grade" value={g} />
                          <input type="hidden" name="date" value={date} />
                        </ActionForm>
                      )
                    ) : (
                      <ActionForm action={regenerateSet} submitLabel="Regenerate" confirmLabel="Confirm regenerate" small>
                        <input type="hidden" name="grade" value={g} />
                        <input type="hidden" name="date" value={date} />
                        <input type="hidden" name="kind" value={r.kind} />
                      </ActionForm>
                    )}
                  </div>
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}
