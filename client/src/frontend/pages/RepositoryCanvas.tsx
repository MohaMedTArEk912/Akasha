import { useEffect, useRef, useState } from "react";
import { useProjectStore } from "../hooks/useProjectStore";
import { isAxiosError } from "axios";
import { strToU8, zipSync } from "fflate";
import { client } from "../hooks/useHttpApi";
import SourceCodePage from "./SourceCodePage";

const names = ["index.html", "styles.css", "main.js"] as const;
type Source = typeof names[number];
type Files = Record<Source, string>;

const textElements = "h1,h2,h3,h4,h5,h6,p,span,label,button,a,li,td,th,small,strong";

function preview(files: Files, edit = false) {
    const doc = new DOMParser().parseFromString(files["index.html"], "text/html");
    doc.querySelector('link[href="./styles.css"]')?.remove();
    doc.querySelector('script[src="./main.js"]')?.remove();
    const policy = doc.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'";
    doc.head.prepend(policy);
    const css = doc.createElement("style");
    css.textContent = files["styles.css"].replace(/<\/style/gi, "<\\/style");
    doc.head.append(css);
    const js = doc.createElement("script");
    js.type = "module";
    if (edit) {
        doc.querySelectorAll("script").forEach(script => script.remove());
        js.textContent = `
            document.addEventListener("click", event => event.preventDefault(), true);
            document.querySelectorAll("${textElements}").forEach((element, index) => {
                if (element.childElementCount) return;
                element.contentEditable = "plaintext-only";
                let original = element.textContent;
                element.addEventListener("blur", () => {
                    const value = element.textContent;
                    if (value !== original) parent.postMessage({ type: "akasha-edit-text", index, original, value }, "*");
                    original = value;
                });
            });
        `;
    } else js.textContent = files["main.js"].replace(/<\/script/gi, "<\\/script");
    doc.body.append(js);
    return "<!doctype html>" + doc.documentElement.outerHTML;
}


interface Page {
    _id: string;
    title: string;
    slug: string;
    files: Files;
}

interface Status {
    signedIn: boolean;
    login: { state: string; code?: string; error?: string };
}

const options = { headers: { "X-Akasha-Canvas": "1" } };
const endpoint = "/github/canvas";

function saveProject(page: Page, files: Files) {
    const root = page.slug + "/";
    const entries: Record<string, Uint8Array> = {};
    for (const name of names) entries[root + name] = strToU8(files[name]);
    entries[root + "package.json"] = strToU8(JSON.stringify({
        name: page.slug, private: true,
        scripts: { dev: "vite --host 127.0.0.1", build: "vite build" },
        devDependencies: { vite: "^6.4.1" },
    }, null, 2));
    entries[root + ".gitignore"] = strToU8("node_modules/\ndist/\n");
    const archive = zipSync(entries);
    const url = URL.createObjectURL(new Blob([new Uint8Array(archive)], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = page.slug + ".zip";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function RepositoryCanvas({ onBack }: { onBack: () => void }) {
    const { project } = useProjectStore();
    const linked = project?.settings?.github_repo;
    const repos = Array.from(new Set([linked?.full_name, ...(project?.settings?.github_repos || []).map(repo => repo.full_name)].filter((name): name is string => !!name)));
    const [selection, setSelection] = useState("");
    const repo = repos.includes(selection) ? selection : repos[0];
    const scope = repo && project ? endpoint + "/" + encodeURIComponent(project.id) + "/" + repo.split("/").map(encodeURIComponent).join("/") : "";
    const [github, setGithub] = useState(false);
    const [status, setStatus] = useState<Status>();
    const [pages, setPages] = useState<Page[]>([]);
    const [page, setPage] = useState<Page>();
    const [files, setFiles] = useState<Files>();
    const [source, setSource] = useState<Source>("index.html");
    const [rendered, setRendered] = useState("");
    const [prompt, setPrompt] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [building, setBuilding] = useState(false);
    const [editingText, setEditingText] = useState(false);
    const frame = useRef<HTMLIFrameElement>(null);
    const generationLock = useRef(false);
    const dirty = !!(files && page && names.some(name => files[name] !== page.files[name]));
    const canLeave = () => !dirty || window.confirm("Discard unsaved file edits?");

    function open(next?: Page) {
        setPage(next);
        setFiles(next?.files);
        setSource("index.html");
        setEditingText(false);
        setRendered(next ? preview(next.files) : "");
    }

    const report = (error: unknown) => setMessage(isAxiosError(error)
        ? error.response?.data?.error || error.message
        : error instanceof Error ? error.message : String(error));

    useEffect(() => {
        if (github) return;
        let cancelled = false;
        async function check() {
            try {
                const response = await client.get<Status>(endpoint + "/status", options);
                if (!cancelled) setStatus(response.data);
            } catch (error) {
                if (!cancelled) report(error);
            }
        }
        void check();
        const timer = window.setInterval(check, 3000);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [github]);

    useEffect(() => {
        if (!scope || github) return;
        const controller = new AbortController();
        open();
        setPages([]);
        void client.get<Page[]>(scope, { ...options, signal: controller.signal })
            .then(({ data }) => { setPages(data); open(data[0]); })
            .catch(error => { if (!controller.signal.aborted) report(error); });
        return () => controller.abort();
    }, [scope, github]);

    useEffect(() => {
        if (!editingText) return;
        const updateText = (event: MessageEvent) => {
            if (event.source !== frame.current?.contentWindow) return;
            const change = event.data;
            if (change?.type !== "akasha-edit-text" || !Number.isInteger(change.index) || typeof change.value !== "string") return;
            setFiles(current => {
                if (!current) return current;
                const doc = new DOMParser().parseFromString(current["index.html"], "text/html");
                const element = doc.querySelectorAll(textElements)[change.index];
                if (!element || element.childElementCount || element.textContent !== change.original) return current;
                element.textContent = change.value;
                return { ...current, "index.html": "<!doctype html>\n" + doc.documentElement.outerHTML };
            });
            setSource("index.html");
        };
        window.addEventListener("message", updateText);
        return () => window.removeEventListener("message", updateText);
    }, [editingText]);

    async function signIn() {
        setMessage("");
        try {
            const { data } = await client.post<Status["login"]>(endpoint + "/sign-in", {}, options);
            setStatus({ signedIn: false, login: data });
        } catch (error) { report(error); }
    }

    async function build() {
        if (!scope || !prompt.trim() || generationLock.current || !canLeave()) return;
        generationLock.current = true;
        setBuilding(true);
        setMessage("");
        try {
            const { data } = await client.post<Page>(scope, { prompt }, options);
            setPages(previous => [data, ...previous.filter(item => item._id !== data._id)]);
            open(data);
            setPrompt("");
            setMessage("Page ready.");
        } catch (error) { report(error); }
        finally { generationLock.current = false; setBuilding(false); }
    }

    async function save() {
        if (!page || !files || busy) return;
        setBusy(true);
        try {
            await client.put(scope + "/" + page._id, { source, content: files[source], previous: page.files[source] }, options);
            const updated = { ...page, files: { ...page.files, [source]: files[source] } };
            setPage(updated);
            setPages(previous => previous.map(item => item._id === page._id ? updated : item));
            setMessage("Saved " + source + ".");
        } catch (error) { report(error); }
        finally { setBusy(false); }
    }

    const blocked = busy || building;
    const button = "rounded border border-current/20 px-3 py-1.5 text-sm hover:bg-neutral-500/10 disabled:opacity-40";
    return <section className="flex h-full min-h-0 flex-col gap-3 p-4 text-[var(--ide-text)]">
        <header className="flex flex-wrap items-center gap-2">
            <button className={button} disabled={blocked} onClick={() => canLeave() && onBack()}>Back to UI Design</button>
            <h2 className="mr-auto font-semibold">Repository canvas</h2>
            <button className={button} disabled={blocked} onClick={() => canLeave() && setGithub(!github)}>
                {github ? "Return to canvas" : "Connect or browse GitHub"}
            </button>
        </header>
        {github ? <div className="min-h-0 flex-1 overflow-auto"><SourceCodePage /></div> : <>
            <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm">GitHub repository{" "}
                    <select className={button + " bg-[var(--ide-bg)]"} disabled={blocked || !repos.length} value={repo ?? ""} onChange={e => canLeave() && setSelection(e.target.value)}>
                        {!repos.length && <option value="">Connect a repository</option>}
                        {repos.map(name => <option key={name}>{name}</option>)}
                    </select>
                </label>
                {status?.signedIn ? <span className="text-sm">Codex connected</span> : status && <>
                    <button className={button} disabled={status.login.state === "pending"} onClick={() => void signIn()}>Sign in to Codex</button>
                    {status.login.state === "pending" && (status.login.code
                        ? <span className="text-sm"><a className="underline" target="_blank" rel="noreferrer" href="https://auth.openai.com/codex/device">Authorize Codex in ChatGPT</a> with code <code>{status.login.code}</code></span>
                        : <span className="text-sm">Getting sign-in code…</span>)}
                    {status.login.error && <span role="alert" className="text-sm">{status.login.error}</span>}
                </>}
            </div>
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void build(); }}>
                <textarea aria-label="What should Codex build?" placeholder="Describe the page you want Codex to build…" rows={2} maxLength={6000} disabled={blocked} className="min-w-0 flex-1 rounded border bg-[var(--ide-bg)] p-2" value={prompt} onChange={e => setPrompt(e.target.value)} />
                <button className={button + " self-end"} disabled={!scope || !status?.signedIn || !prompt.trim() || blocked}>{building ? "Building…" : "Build with Codex"}</button>
            </form>
            {(building || message) && <p role="status" className="text-sm">{building ? "Codex is reading the repository and building your page…" : message}</p>}
            {page && files && <>
                <div className="flex flex-wrap gap-2">
                    <select aria-label="Page" className={button + " bg-[var(--ide-bg)]"} disabled={blocked} value={page._id} onChange={e => canLeave() && open(pages.find(item => item._id === e.target.value))}>
                        {pages.map(item => <option key={item._id} value={item._id}>{item.title}</option>)}
                    </select>
                    {names.map(name => <button key={name} className={button} disabled={blocked} aria-pressed={source === name} onClick={() => setSource(name)}>{name}{files[name] !== page.files[name] ? " *" : ""}</button>)}
                    <button disabled={blocked || files[source] === page.files[source]} className={button} onClick={() => void save()}>Save file</button>
                    <button disabled={blocked} className={button} onClick={() => { setEditingText(true); setSource("index.html"); setRendered(preview(files, true)); }}>Edit canvas text</button>
                    <button disabled={blocked} className={button} onClick={() => { setEditingText(false); setRendered(preview(files)); }}>Run preview</button>
                    <button disabled={blocked} className={button} onClick={() => saveProject(page, files)}>Download project</button>
                </div>
                <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-2 gap-3 lg:grid-cols-2 lg:grid-rows-1">
                    <textarea aria-label={"Edit " + source} disabled={blocked} spellCheck={false} className="min-h-0 resize-none rounded border bg-[var(--ide-bg)] p-3 font-mono text-sm" value={files[source]} onChange={e => setFiles({ ...files, [source]: e.target.value })} />
                    <iframe ref={frame} title="Running page" sandbox="allow-scripts" referrerPolicy="no-referrer" className="h-full w-full rounded border bg-white" srcDoc={rendered} />
                </div>
            </>}
        </>}
    </section>;
}
