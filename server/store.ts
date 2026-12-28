import { DatabaseSync } from "node:sqlite";
import { requestSchema, toHash, type Request } from "../src/domain.ts";

// Only the origin, destination and route preferences are stored. A favorite
// always triggers a fresh calculation, so old results never masquerade as live.
export class Favorites {
  readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY, route TEXT NOT NULL UNIQUE, request TEXT NOT NULL
    ) STRICT`);
  }
  list(): Request[] {
    return this.db
      .prepare("SELECT request FROM favorites ORDER BY id DESC LIMIT 20")
      .all()
      .map((row) => requestSchema.parse(JSON.parse(String(row.request))));
  }
  set(query: Request, saved: boolean) {
    const key = toHash(query);
    if (!saved) {
      this.db.prepare("DELETE FROM favorites WHERE route=?").run(key);
      return;
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db
        .prepare("INSERT OR REPLACE INTO favorites(route,request) VALUES (?,?)")
        .run(key, JSON.stringify(query));
      this.db.exec(
        "DELETE FROM favorites WHERE id NOT IN (SELECT id FROM favorites ORDER BY id DESC LIMIT 20)",
      );
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  close() {
    this.db.close();
  }
}
