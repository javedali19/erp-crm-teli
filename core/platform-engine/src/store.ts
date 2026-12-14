import fs from "fs";
import path from "path";
import { getDataDir } from "./config";

export class DatabaseUnavailableError extends Error {
  public readonly statusCode = 503;
  constructor(service: string, reason = "Database temporarily unavailable") {
    super(`[${service}] ${reason}`);
    this.name = "DatabaseUnavailableError";
  }
}

export class PersistentJsonStore<T extends object> {
  private readonly filePath: string;
  private readonly serviceName: string;
  private readonly seedFactory: () => T;

  constructor(relativeFile: string, serviceName: string, seedFactory: () => T) {
    this.filePath = path.join(getDataDir(), relativeFile);
    this.serviceName = serviceName;
    this.seedFactory = seedFactory;
  }

  public isDbSimulatedDown(): boolean {
    if (process.env.NEXUS_SIMULATE_DB_DOWN === "true") return true;
    const svcFlag = `NEXUS_SIMULATE_${this.serviceName.toUpperCase()}_DB_DOWN`;
    if (process.env[svcFlag] === "true") return true;
    const markerFile = path.join(
      getDataDir(),
      `.db_down_${this.serviceName.toLowerCase()}`
    );
    return fs.existsSync(markerFile);
  }

  public setDbSimulatedDown(down: boolean): void {
    fs.mkdirSync(getDataDir(), { recursive: true });
    const markerFile = path.join(
      getDataDir(),
      `.db_down_${this.serviceName.toLowerCase()}`
    );
    if (down) {
      fs.writeFileSync(markerFile, new Date().toISOString(), "utf8");
    } else if (fs.existsSync(markerFile)) {
      fs.unlinkSync(markerFile);
    }
  }

  private ensureFile(): void {
    if (this.isDbSimulatedDown()) {
      throw new DatabaseUnavailableError(this.serviceName);
    }
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      const initial = this.seedFactory();
      this.writeAtomic(initial);
    }
  }

  private writeAtomic(data: T): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  public read(): T {
    this.ensureFile();
    const raw = fs.readFileSync(this.filePath, "utf8");
    return JSON.parse(raw) as T;
  }

  public update(mutator: (current: T) => T | void): T {
    this.ensureFile();
    const current = this.read();
    const result = mutator(current);
    const next = result === undefined ? current : result;
    this.writeAtomic(next);
    return next;
  }
}
