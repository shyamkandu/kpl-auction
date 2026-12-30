// Saves results to the site's own repository in one commit, with the organiser's fine-grained token (Contents: read and write). SPDX-License-Identifier: GPL-3.0-only
export class GitHub {
  constructor({ token, repo, branch = 'main', base = 'https://api.github.com' }) { if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('Repository must look like name/repository'); Object.assign(this, { token, repo, branch, base }); }
  async call(method, path, body) {
    let r; try { r = await fetch(`${this.base}/repos/${this.repo}/${path}`, { method, headers: { Authorization: 'Bearer ' + this.token, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), cache: 'no-store' }); } catch { throw Object.assign(new Error('No connection to GitHub'), { status: 0 }); }
    const j = await r.json().catch(() => ({})); if (r.ok) return j; const why = { 401: 'The GitHub token is wrong or has expired', 403: 'The token is not allowed to write to this repository', 404: 'Repository or branch not found, or the token cannot see it' }[r.status] || j.message || 'GitHub said ' + r.status; throw Object.assign(new Error(why), { status: r.status });
  }
  /** files: [{ path, content }]. Retries once when someone else committed in between. */
  async commit(files, message) { for (let k = 0; ; k++) { try { const head = (await this.call('GET', `git/ref/heads/${encodeURIComponent(this.branch)}`)).object.sha, base = (await this.call('GET', `git/commits/${head}`)).tree.sha; const tree = await this.call('POST', 'git/trees', { base_tree: base, tree: files.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.content })) }); if (tree.sha === base) return head; const c = await this.call('POST', 'git/commits', { message, tree: tree.sha, parents: [head] }); await this.call('PATCH', `git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: c.sha }); return c.sha; } catch (e) { if (k || ![409, 422].includes(e.status)) throw e; } } }
}
/** Guess the repository from the page address: name.github.io/repo/ */
export function guessRepo(l = location) { const m = l.hostname.match(/^([\w-]+)\.github\.io$/i); if (!m) return ''; const p = l.pathname.split('/').filter(Boolean)[0]; return `${m[1]}/${p && !/\.html$/.test(p) ? p : m[1] + '.github.io'}`; }
