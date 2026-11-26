import { useEffect, useRef, useState } from 'react';
import {
  ArrowsLeftRight, Check, Copy, DownloadSimple, FileText, Globe, Image as ImageIcon,
  Trash, UploadSimple, Warning, X,
} from '@phosphor-icons/react';
import { dicts, initialLang, t, type Lang } from './i18n';

type Tool = 'case' | 'base64' | 'json' | 'csv' | 'image';
type HistItem = { id: string; tool: string; detail: string; time: string };

const LANG_KEY = '060-convertkit-lang';
const HIST_KEY = '060-convertkit-history-v1';
const SAMPLE_TEXT = 'Hello World, this is a Sample Text for conversion';
const SAMPLE_JSON = '{\n  "name": "Layla",\n  "city": "Cairo",\n  "skills": ["photo", "bake"]\n}';
const SAMPLE_CSV = 'name,city,age\nLayla,Cairo,29\nOmar,Giza,34\nSara,Alexandria,27';

function loadHistory(): HistItem[] {
  try {
    const raw = localStorage.getItem(HIST_KEY);
    return raw ? (JSON.parse(raw) as HistItem[]) : [];
  } catch {
    return [];
  }
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const pushField = () => { row.push(field); field = ''; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') pushField();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      pushRow();
    } else field += ch;
  }
  if (field.length > 0 || row.length > 0) pushRow();
  const clean = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (clean.length < 2) throw new Error('csv');
  const headers = clean[0].map((h) => h.trim());
  return clean.slice(1).map((r) => {
    if (r.length !== headers.length) throw new Error('csv');
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => { obj[h] = r[idx].trim(); });
    return obj;
  });
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => initialLang(LANG_KEY));
  const dict = dicts[lang];
  const tr = (k: string) => t(dict, k);
  const [tool, setTool] = useState<Tool>('case');
  const [input, setInput] = useState(SAMPLE_TEXT);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [history, setHistory] = useState<HistItem[]>(loadHistory);
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);
  const [caseMode, setCaseMode] = useState<'upper' | 'lower' | 'title' | 'sentence' | 'kebab' | 'snake'>('upper');
  const [b64Mode, setB64Mode] = useState<'encode' | 'decode'>('encode');
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [imgOut, setImgOut] = useState('');
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg' | 'webp'>('webp');
  const [quality, setQuality] = useState(0.9);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* storage unavailable */ }
  }, [lang]);
  useEffect(() => {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(history)); } catch { /* storage unavailable */ }
  }, [history]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(id);
  }, [toast]);

  function record(toolName: string, detail: string) {
    const item: HistItem = {
      id: `h${Date.now()}`,
      tool: toolName,
      detail,
      time: new Date().toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB'),
    };
    setHistory((h) => [item, ...h].slice(0, 24));
  }

  function convert() {
    setError('');
    if (!input.trim() && tool !== 'image') { setError(tr('errorEmpty')); return; }
    try {
      let result = '';
      if (tool === 'case') {
        const words = input.trim().split(/\s+/);
        if (caseMode === 'upper') result = input.toUpperCase();
        else if (caseMode === 'lower') result = input.toLowerCase();
        else if (caseMode === 'title') result = words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        else if (caseMode === 'sentence') result = input.toLowerCase().replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
        else if (caseMode === 'kebab') result = words.join('-').toLowerCase().replace(/[^a-z0-9-]/g, '');
        else result = words.join('_').toLowerCase().replace(/[^a-z0-9_]/g, '');
        record(tr('toolCase'), caseMode);
      } else if (tool === 'base64') {
        if (b64Mode === 'encode') {
          result = btoa(unescape(encodeURIComponent(input)));
          record(tr('toolBase64'), tr('encode'));
        } else {
          result = decodeURIComponent(escape(atob(input.trim())));
          record(tr('toolBase64'), tr('decode'));
        }
      } else if (tool === 'json') {
        const parsed: unknown = JSON.parse(input);
        result = JSON.stringify(parsed, null, 2);
        record(tr('toolJson'), tr('format'));
      } else if (tool === 'csv') {
        result = JSON.stringify(parseCsv(input), null, 2);
        record(tr('toolCsv'), '');
      }
      setOutput(result);
    } catch {
      setOutput('');
      setError(tool === 'json' ? tr('jsonError') : tool === 'csv' ? tr('csvError') : tr('errorInvalid'));
    }
  }

  function minifyJson() {
    setError('');
    try {
      const parsed: unknown = JSON.parse(input);
      setOutput(JSON.stringify(parsed));
      record(tr('toolJson'), tr('minify'));
    } catch {
      setOutput('');
      setError(tr('jsonError'));
    }
  }

  function onImageFile(f: File | undefined) {
    if (!f) return;
    setImgFile(f);
    setImgOut('');
    const url = URL.createObjectURL(f);
    setImgUrl(url);
  }

  function convertImage() {
    if (!imgUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (imgFormat === 'jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(img, 0, 0);
      const mime = imgFormat === 'png' ? 'image/png' : imgFormat === 'jpeg' ? 'image/jpeg' : 'image/webp';
      setImgOut(canvas.toDataURL(mime, quality));
      record(tr('toolImage'), `${imgFile?.name ?? ''} to ${imgFormat.toUpperCase()}`);
    };
    img.onerror = () => setError(tr('errorInvalid'));
    img.src = imgUrl;
  }

  function downloadText() {
    if (!output) return;
    const ext = tool === 'csv' ? 'json' : 'txt';
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `convertkit-result.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadImage() {
    if (!imgOut || !imgFile) return;
    const a = document.createElement('a');
    a.href = imgOut;
    a.download = imgFile.name.replace(/\.[^.]+$/, '') + `.${imgFormat}`;
    a.click();
  }

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setToast(tr('copied'));
    } catch {
      setToast(tr('copyFailed'));
    }
  }

  const tools: { id: Tool; label: string }[] = [
    { id: 'case', label: tr('toolCase') },
    { id: 'base64', label: tr('toolBase64') },
    { id: 'json', label: tr('toolJson') },
    { id: 'csv', label: tr('toolCsv') },
    { id: 'image', label: tr('toolImage') },
  ];
  const caseModes = [
    { id: 'upper', label: tr('caseUpper') },
    { id: 'lower', label: tr('caseLower') },
    { id: 'title', label: tr('caseTitle') },
    { id: 'sentence', label: tr('caseSentence') },
    { id: 'kebab', label: tr('caseKebab') },
    { id: 'snake', label: tr('caseSnake') },
  ] as const;
  const unsupported = ['PDF to Word', 'DOCX to PDF', 'MP4 to MP3', 'MP3 to WAV', 'HEIC to JPG'];

  return (
    <div className="min-h-screen bg-white text-[#181818]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-sm">
        {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="sticky top-4 z-40 mx-auto max-w-6xl px-4">
        <nav className="flex items-center justify-between rounded-2xl border border-[#e3e3e3] bg-white/90 px-4 py-2 backdrop-blur" aria-label="Main">
          <span className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#b45309] text-white"><ArrowsLeftRight size={18} weight="bold" /></span>
            <span className="title-1">{tr('brand')}</span>
          </span>
          <button type="button" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className="button-sm flex items-center gap-2 rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">
            <Globe size={16} />{tr('langSwitch')}
          </button>
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-8 text-center">
          <h1 className="heading-1 hero-gradient-light mx-auto max-w-[680px]">{tr('heroTitle')}</h1>
          <p className="body-3 mx-auto mt-4 max-w-[680px] text-[#666666]">{tr('heroSub')}</p>
          <div className="mt-8">
            <button type="button" onClick={() => document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth' })} className="button-md rounded-xl bg-[#b45309] px-3 py-2 text-white motion-hover hover:bg-[#92400e] active:scale-[0.98]">{tr('heroCta')}</button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8" aria-label="Tagline">
          <p className="heading-3 mx-auto max-w-[680px] text-center">{tr('tagline')}</p>
        </section>

        <section id="tools" className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_320px]">
          <div className="rounded-2xl border border-[#e3e3e3] p-4 sm:p-6">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tools">
              {tools.map((tb) => (
                <button key={tb.id} type="button" role="tab" aria-selected={tool === tb.id} onClick={() => { setTool(tb.id); setOutput(''); setError(''); }} className={`button-sm rounded-lg px-3 py-2 motion-hover active:scale-[0.98] ${tool === tb.id ? 'bg-[#181818] text-white' : 'border border-[#e3e3e3] hover:bg-[#f5f5f4]'}`}>{tb.label}</button>
              ))}
            </div>

            {tool !== 'image' ? (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {tool === 'case' && caseModes.map((m) => (
                    <button key={m.id} type="button" onClick={() => setCaseMode(m.id)} aria-pressed={caseMode === m.id} className={`button-sm rounded-lg border px-3 py-2 motion-hover active:scale-[0.98] ${caseMode === m.id ? 'border-[#b45309] bg-[#fdf3e3] text-[#b45309]' : 'border-[#e3e3e3] hover:bg-[#f5f5f4]'}`}>{m.label}</button>
                  ))}
                  {tool === 'base64' && (
                    <>
                      <button type="button" onClick={() => setB64Mode('encode')} aria-pressed={b64Mode === 'encode'} className={`button-sm rounded-lg border px-3 py-2 motion-hover active:scale-[0.98] ${b64Mode === 'encode' ? 'border-[#b45309] bg-[#fdf3e3] text-[#b45309]' : 'border-[#e3e3e3]'}`}>{tr('encode')}</button>
                      <button type="button" onClick={() => setB64Mode('decode')} aria-pressed={b64Mode === 'decode'} className={`button-sm rounded-lg border px-3 py-2 motion-hover active:scale-[0.98] ${b64Mode === 'decode' ? 'border-[#b45309] bg-[#fdf3e3] text-[#b45309]' : 'border-[#e3e3e3]'}`}>{tr('decode')}</button>
                    </>
                  )}
                  {tool === 'json' && (
                    <>
                      <button type="button" onClick={() => setInput(SAMPLE_JSON)} className="button-sm rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">{tr('sampleJson')}</button>
                      <button type="button" onClick={minifyJson} className="button-sm rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">{tr('minify')}</button>
                    </>
                  )}
                  {tool === 'csv' && (
                    <button type="button" onClick={() => setInput(SAMPLE_CSV)} className="button-sm rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">{tr('sampleCsv')}</button>
                  )}
                  {tool === 'case' && (
                    <button type="button" onClick={() => setInput(SAMPLE_TEXT)} className="button-sm rounded-lg border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">{tr('sampleText')}</button>
                  )}
                </div>

                <div>
                  <label htmlFor="input" className="title-4 block">{tr('inputLabel')}</label>
                  <textarea id="input" value={input} onChange={(e) => setInput(e.target.value)} rows={8} dir="ltr" className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2 font-mono text-sm" />
                </div>
                {error && <p className="caption-2 text-[#c2410c]" role="alert">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={convert} className="button-sm flex items-center gap-2 rounded-xl bg-[#b45309] px-3 py-2 text-white motion-hover hover:bg-[#92400e] active:scale-[0.98]"><Check size={16} />{tool === 'json' ? tr('format') : tr('convert')}</button>
                  <button type="button" onClick={() => { setInput(''); setOutput(''); setError(''); }} className="button-sm rounded-xl border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">{tr('clear')}</button>
                </div>
                <div>
                  <label htmlFor="output" className="title-4 block">{tr('outputLabel')}</label>
                  <textarea id="output" value={output} readOnly rows={8} dir="ltr" placeholder="—" className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] bg-[#f5f5f4] px-3 py-2 font-mono text-sm" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={copyOutput} disabled={!output} className="button-sm flex items-center gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98] disabled:opacity-50"><Copy size={16} />{tr('copy')}</button>
                    <button type="button" onClick={downloadText} disabled={!output} className="button-sm flex items-center gap-2 rounded-xl border border-[#e3e3e3] px-3 py-2 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98] disabled:opacity-50"><DownloadSimple size={16} />{tr('download')}</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onImageFile(e.target.files?.[0])} />
                <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#e3e3e3] px-3 py-8 motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]">
                  <UploadSimple size={20} /><span className="button-sm">{tr('chooseFile')}</span>
                </button>
                {imgUrl && (
                  <>
                    <div className="flex items-start gap-4">
                      <img src={imgUrl} alt="Uploaded" className="h-24 w-24 rounded-xl border border-[#e3e3e3] object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="body-5 truncate">{imgFile?.name}</p>
                        <p className="caption-5 text-[#666666]">{imgFile ? `${(imgFile.size / 1024).toFixed(1)} KB` : ''}</p>
                        <button type="button" onClick={() => { setImgFile(null); setImgUrl(''); setImgOut(''); }} className="button-sm mt-2 text-[#c2410c] underline motion-hover">{tr('removeImage')}</button>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="fmt" className="title-4 block">{tr('toolImage')}</label>
                        <select id="fmt" value={imgFormat} onChange={(e) => setImgFormat(e.target.value as 'png' | 'jpeg' | 'webp')} className="body-3 mt-2 w-full rounded-xl border border-[#e3e3e3] px-3 py-2">
                          <option value="png">PNG</option>
                          <option value="jpeg">JPEG</option>
                          <option value="webp">WebP</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="q" className="title-4 block">{tr('imageQuality')} · {Math.round(quality * 100)}%</label>
                        <input id="q" type="range" min={0.1} max={1} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="mt-4 w-full accent-[#b45309]" />
                      </div>
                    </div>
                    <p className="caption-2 text-[#666666]">{tr('imageNote')}</p>
                    <button type="button" onClick={convertImage} className="button-sm flex items-center gap-2 rounded-xl bg-[#b45309] px-3 py-2 text-white motion-hover hover:bg-[#92400e] active:scale-[0.98]"><ImageIcon size={16} />{tr('convert')}</button>
                    {imgOut && (
                      <div>
                        <img src={imgOut} alt="Converted" className="max-h-64 w-full rounded-xl border border-[#e3e3e3] object-contain" />
                        <button type="button" onClick={downloadImage} className="button-sm mt-2 flex items-center gap-2 rounded-xl bg-[#181818] px-3 py-2 text-white motion-hover active:scale-[0.98]"><DownloadSimple size={16} />{tr('downloadImage')}</button>
                      </div>
                    )}
                  </>
                )}
                {error && <p className="caption-2 text-[#c2410c]" role="alert">{error}</p>}
              </div>
            )}
          </div>

          <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-2xl border border-[#e3e3e3] p-4 sm:p-6" aria-labelledby="hist-h">
              <div className="flex items-center justify-between gap-2">
                <h2 id="hist-h" className="heading-6 flex items-center gap-2"><FileText size={24} />{tr('historyTitle')}</h2>
                {history.length > 0 && (
                  <button type="button" onClick={() => setHistory([])} className="button-sm flex items-center gap-1 rounded-lg border border-[#e3e3e3] px-2 py-1 text-[#c2410c] motion-hover hover:bg-[#f5f5f4] active:scale-[0.98]"><Trash size={14} />{tr('clearHistory')}</button>
                )}
              </div>
              {history.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#e3e3e3] p-6 text-center">
                  <FileText size={32} className="mx-auto text-[#9b9b9b]" />
                  <p className="title-2 mt-4">{tr('emptyHistory')}</p>
                  <p className="body-6 mt-2 text-[#666666]">{tr('emptyHistoryBody')}</p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2">
                  {history.map((h) => (
                    <li key={h.id} className="rounded-xl border border-[#e3e3e3] px-3 py-2">
                      <p className="body-5">{h.tool}{h.detail ? ` · ${h.detail}` : ''}</p>
                      <p className="caption-5 text-[#666666]">{h.time}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-[#e3e3e3] p-4 sm:p-6" aria-labelledby="unsup-h">
              <h2 id="unsup-h" className="heading-6 flex items-center gap-2"><Warning size={24} className="text-[#b45309]" />{tr('unsupportedTitle')}</h2>
              <p className="body-6 mt-2 text-[#666666]">{tr('unsupportedNote')}</p>
              <ul className="mt-4 space-y-2">
                {unsupported.map((u) => (
                  <li key={u} className="caption-2 flex items-center justify-between gap-2 rounded-xl bg-[#f5f5f4] px-3 py-2">
                    <span dir="ltr">{u}</span>
                    <span className="caption-4 rounded-full bg-white px-2 py-1 text-[#b45309]">×</span>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </section>
      </main>

      <footer className="border-t border-[#e3e3e3] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <p className="caption-2 text-[#666666]">{tr('footerNote')}</p>
          <span className="flex gap-4">
            <button type="button" onClick={() => setLegal('privacy')} className="caption-2 underline motion-hover hover:text-[#b45309]">{tr('privacy')}</button>
            <button type="button" onClick={() => setLegal('terms')} className="caption-2 underline motion-hover hover:text-[#b45309]">{tr('terms')}</button>
          </span>
        </div>
      </footer>

      {legal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={tr(legal)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <div className="flex items-center justify-between"><h2 className="heading-6">{tr(legal)}</h2><button type="button" onClick={() => setLegal(null)} className="rounded-lg p-2 motion-hover hover:bg-[#f5f5f4]" aria-label={tr('close')}><X size={18} /></button></div>
            <p className="body-3 mt-4 text-[#666666]">{tr(legal === 'privacy' ? 'privacyBody' : 'termsBody')}</p>
            <button type="button" onClick={() => setLegal(null)} className="button-sm mt-6 rounded-xl bg-[#181818] px-3 py-2 text-white motion-hover active:scale-[0.98]">{tr('close')}</button>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#181818] px-4 py-2 text-sm text-white shadow-lg" role="status">{toast}</div>
      )}
    </div>
  );
}
