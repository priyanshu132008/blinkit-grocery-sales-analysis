import { promises as fs } from "fs";
import path from "path";

import DashboardRoot from "@/components/Dashboard";
import { AuditDoc } from "@/lib/blinkit";

export const dynamic = "force-dynamic";

export default async function Page() {
  const dataDir = path.join(process.cwd(), "src", "data");
  const [csv, auditRaw] = await Promise.all([
    fs.readFile(path.join(dataDir, "blinkit_cleaned.csv"), "utf8"),
    fs.readFile(path.join(dataDir, "data_quality_audit.json"), "utf8"),
  ]);
  const audit: AuditDoc = JSON.parse(auditRaw);
  return <DashboardRoot csv={csv} audit={audit} />;
}
