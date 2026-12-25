/** Operator tasks:  npm run admin -- make-admin you@example.com
 *                   npm run admin -- reset-password someone@example.com   (prints a one-off password) */
import { randomBytes } from "node:crypto";
import { setPassword } from "../lib/account";
import { pool, q } from "../lib/db";

const [command, email = ""] = process.argv.slice(2);
const [user] = await q(`select id from users where email=$1`, [email.trim().toLowerCase()]);
if (!user || !["make-admin", "reset-password"].includes(command)) {
  console.error(user ? "Use make-admin or reset-password" : "No account with that email");
  process.exitCode = 1;
} else if (command === "make-admin") {
  await q(`update users set role='admin' where id=$1`, [user.id]);
  console.log("Done");
} else {
  const password = randomBytes(12).toString("base64url");
  await setPassword(user.id, password);
  console.log(`New password: ${password}\nThe account is signed out everywhere. Ask them to change it.`);
}
await pool.end();
