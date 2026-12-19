// Writes demo-data.json: a year of made-up study and work records for trying the app out.
import { writeFileSync } from "node:fs";
import { makeDemo } from "../lib/synthetic.ts";

writeFileSync("demo-data.json", JSON.stringify(makeDemo(365, 42, Date.now())));
console.log("Wrote demo-data.json. Restore it at http://localhost:3001 (npm run demo), not in your real app.");
