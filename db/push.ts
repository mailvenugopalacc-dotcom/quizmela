import { readFileSync } from "node:fs";
import { pool } from "../lib/db";
await pool.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
console.log("Schema applied");
await pool.end();
