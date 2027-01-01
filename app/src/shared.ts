import type { SupabaseClient } from "@supabase/supabase-js";
import type { Data } from "./model";
import { seed } from "./seed.ts";
import {
  applyTicks,
  clearSaved,
  readSaved,
  same,
  withoutSent,
  writeSaved,
  type Snapshot,
  type Ticks,
} from "./sync.ts";

export type SharedState = {
  data: Data | null;
  offline: boolean;
  waiting: number;
};

// The household menu with a device copy that stays readable without a
// connection. Shopping ticks are queued; every other edit needs the database.
export class SharedMenu {
  private snap: Snapshot | null = null;
  private ticks: Ticks = {};
  private view: Data | null = null;
  private offline = false;
  private active = true;
  private verified = false;
  private flushQueued = false;
  private queue: Promise<unknown> = Promise.resolve();
  private db: SupabaseClient;
  private user: string;
  private notify: (state: SharedState) => void;
  private warn: (message: string) => void;

  constructor(
    db: SupabaseClient,
    user: string,
    notify: (state: SharedState) => void,
    warn: (message: string) => void,
  ) {
    this.db = db;
    this.user = user;
    this.notify = notify;
    this.warn = warn;
    const saved = readSaved();
    if (saved?.user === user) {
      this.snap = saved.snap;
      this.ticks = saved.ticks;
    }
    this.emit();
  }

  stop() {
    this.active = false;
  }

  async refresh() {
    if (await this.load()) await this.flush();
  }

  tick(key: string, on: boolean) {
    this.ticks = { ...this.ticks, [key]: on };
    this.emit();
    void this.flush();
  }

  save(body: Data, basedOn: Data) {
    return this.enqueue(async () => {
      if (!this.active) return false;
      if (this.view !== basedOn) {
        this.warn("Меню изменилось. Повторите правку.");
        return false;
      }
      const sent = this.ticks;
      const result = await this.write(body);
      if (result === "saved") {
        this.ticks = withoutSent(this.ticks, sent);
        this.emit();
        return true;
      }
      if (result === "conflict") await this.load();
      this.warn(
        result === "conflict"
          ? "Меню изменилось. Повторите правку."
          : "Не удалось сохранить. Проверьте подключение и повторите.",
      );
      return false;
    });
  }

  private emit() {
    if (!this.active) return;
    const next = this.snap && applyTicks(this.snap.body, this.ticks);
    // Keep the identity of unchanged data so that open forms stay valid.
    if (!same(this.view, next)) this.view = next;
    if (this.snap)
      writeSaved({ user: this.user, snap: this.snap, ticks: this.ticks });
    this.notify({
      data: this.view,
      offline: this.offline,
      waiting: Object.keys(this.ticks).length,
    });
  }

  private enqueue<T>(task: () => Promise<T>) {
    const run = this.queue.then(task);
    this.queue = run.catch(() => {});
    return run;
  }

  // Sign-in renewal retries for a long time, so report a slow answer early.
  private async answer<T>(request: PromiseLike<T>) {
    const timer = setTimeout(() => {
      this.offline = true;
      this.emit();
    }, 4000);
    try {
      return await request;
    } finally {
      clearTimeout(timer);
    }
  }

  private async load(): Promise<boolean> {
    const { data, error } = await this.answer(
      this.db
        .from("household_menu")
        .select("body,revision")
        .eq("id", 1)
        .maybeSingle(),
    );
    if (!this.active) return false;
    this.offline = !!error;
    if (error) {
      this.emit();
      return false;
    }
    if (!data) {
      this.snap = null;
      this.ticks = {};
      clearSaved();
      this.emit();
      this.warn("Нет доступа к семейному меню.");
      return false;
    }
    if (!data.body) {
      const { error } = await this.db
        .from("household_menu")
        .update({ body: seed(), revision: 1 })
        .eq("revision", 0)
        .eq("id", 1);
      if (error) {
        this.warn("Не удалось создать меню.");
        return false;
      }
      return this.load();
    }
    // The first answer replaces the device copy; later ones may arrive late.
    if (!this.snap || !this.verified || this.snap.revision < data.revision)
      this.snap = data as Snapshot;
    this.verified = true;
    this.emit();
    return true;
  }

  private async write(body: Data): Promise<"saved" | "conflict" | "failed"> {
    if (!this.snap) return "failed";
    const { revision } = this.snap;
    const next = { body, revision: revision + 1 };
    const { data, error } = await this.answer(
      this.db
        .from("household_menu")
        .update(next)
        .eq("id", 1)
        .eq("revision", revision)
        .select("revision")
        .maybeSingle(),
    );
    if (error) {
      this.offline = true;
      this.emit();
      return "failed";
    }
    this.offline = false;
    if (!data) return "conflict";
    this.verified = true;
    if (this.snap.revision < next.revision) this.snap = next;
    return "saved";
  }

  private flush() {
    if (this.flushQueued) return this.queue;
    this.flushQueued = true;
    return this.enqueue(async () => {
      this.flushQueued = false;
      // A conflict means the other person saved first: reload and reapply.
      for (let attempt = 0; attempt < 5; attempt++) {
        const sent = this.ticks;
        if (!this.active || !this.snap || !Object.keys(sent).length) return;
        const body = applyTicks(this.snap.body, sent);
        const result = same(body, this.snap.body)
          ? "saved"
          : await this.write(body);
        if (result === "failed") return;
        if (result === "saved") {
          this.ticks = withoutSent(this.ticks, sent);
          this.emit();
        } else if (!(await this.load())) return;
      }
    });
  }
}
