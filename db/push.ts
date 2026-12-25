import { pool } from "../lib/db";
import { migrate } from "./migrate";
const applied = await migrate(pool);
console.log(applied.length ? `Schema up to date. Applied: ${applied.join(", ")}` : "Schema up to date");
await pool.end();
