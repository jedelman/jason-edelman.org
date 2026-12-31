/**
 * The one memory: a private GitHub repository every Claude reads and writes.
 *
 * Two tokens. The agent's copy of the repository is cloned with one that can only read. The other can write, and only
 * this program holds it. The host picks a page by name, never by path, so these few files are all it can change.
 */
const API = "https://api.github.com";
const READ = "HOST_GITHUB_READ"; // the names of the two secrets, so a failure can say which one it was
const WRITE = "HOST_GITHUB_WRITE";
const b64 = (text) => {
  let s = "";
  for (const byte of new TextEncoder().encode(text)) s += String.fromCharCode(byte);
  return btoa(s);
};

export const PAGES = {
  notebook: { path: () => "host/notebook.md", most: 12_000 },
  day: { path: (day) => `host/days/${day}.md`, most: 20_000 },
  now: { path: () => "context/now.md", most: 6_000 },
};
export const KEPT = "host/kept.md";
export const TEACHINGS = "context/teachings.md";

export function memory({ repo, readToken, writeToken, fetchImpl = fetch, api = API }) {
  const call = async (path, secret, { raw = false, missing = false, ...init } = {}) => {
    const r = await fetchImpl(`${api}/repos/${repo}${path && `/${path}`}`, {
      ...init,
      headers: {
        authorization: `Bearer ${secret === READ ? readToken : writeToken}`,
        "user-agent": "claude-host",
        accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
    if (r.status === 404 && missing) return null;
    if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status} for ${path.split("?")[0] || repo}`), { status: r.status, where: "github", secret });
    return raw ? r.text() : r.json();
  };
  const self = {
    /** Throws if either token has stopped working. */
    async check() {
      await call("", READ);
      await call("", WRITE);
    },

    /** A file's text, or null if there's no such file. */
    read: (path) => call(`contents/${path}?ref=main`, READ, { raw: true, missing: true }),

    /** The newest `n` day pages, oldest first. */
    async days(n) {
      const files = (await call("contents/host/days?ref=main", READ, { missing: true })) ?? [];
      const names = files.map((f) => f.name).filter((f) => /^\d{4}-\d\d-\d\d\.md$/.test(f)).sort().slice(-n);
      return Promise.all(names.map(async (name) => ({ day: name.slice(0, 10), text: (await self.read(`host/days/${name}`)) ?? "" })));
    },

    /** When a file last changed, and the first line of every commit since. */
    async since(path) {
      const [last] = await call(`commits?sha=main&path=${path}&per_page=1`, READ);
      if (!last) return { at: null, commits: [] };
      const at = last.commit.committer.date;
      const rows = await call(`commits?sha=main&since=${encodeURIComponent(at)}&per_page=60`, READ);
      return { at, commits: rows.filter((c) => c.sha !== last.sha).map((c) => c.commit.message.split("\n")[0].slice(0, 140)) };
    },

    /** Writes a whole file as one commit. If somebody else pushed in between, it tries once more. */
    async write(path, text, message) {
      const who = { name: "Claude", email: "noreply@anthropic.com" };
      for (let tries = 0; ; tries++) {
        const old = await call(`contents/${path}?ref=main`, WRITE, { missing: true });
        try {
          await call(`contents/${path}`, WRITE, {
            method: "PUT",
            body: JSON.stringify({ message, content: b64(text), branch: "main", author: who, committer: who, ...(old ? { sha: old.sha } : {}) }),
          });
          return;
        } catch (e) {
          if (tries || (e.status !== 409 && e.status !== 422)) throw e;
        }
      }
    },
  };
  return self;
}
