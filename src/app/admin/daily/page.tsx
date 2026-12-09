import { requireRole } from "@/lib/auth";
import { todayIn } from "@/server/daily";
import { DailyTable } from "../DailyTable";
import { dailyRows, schoolGrades } from "../data";

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const a = await requireRole("admin");
  const { date: d } = await searchParams;
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : todayIn();
  const grades = await schoolGrades(a.schoolId);
  return (
    <div>
      <div className="page-head">
        <h1>Daily AI sets</h1>
        <form className="row" style={{ gap: 6 }}>
          <label className="small" htmlFor="d">Date</label>
          <input id="d" className="input" type="date" name="date" defaultValue={date} style={{ width: 170 }} />
          <button className="btn btn-sm">Show</button>
        </form>
      </div>
      <p className="small muted">
        Generated automatically for every class each day. Aptitude follows the Q1–Q5 rules (Foundation from the previous class, Logical, Analytical, Quantitative, Applied) with a short lesson, and every set is validated before students see it. Current Affairs is written from Google-Search-grounded sources.
      </p>
      <DailyTable rows={await dailyRows(grades, date)} date={date} />
    </div>
  );
}
