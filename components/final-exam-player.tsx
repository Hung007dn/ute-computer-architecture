"use client";

import { useRef, useState } from "react";
import type { ExamQuestion, FinalExam } from "@/data/final-exams";

const labels = {
  single: "Chọn một đáp án",
  multiple: "Chọn tất cả đáp án đúng",
  match: "Chọn đáp án cho từng ô",
  fill: "Điền khuyết",
  unit: "Nhập kết quả và chọn đơn vị",
  essay: "Tự luận",
};

function complete(q: ExamQuestion, values: string[]) {
  if (q.kind === "multiple") return values.length > 0;
  return Array.from({ length: q.fields ?? (q.answers.length || 1) }, (_, i) => values[i]?.trim()).every(Boolean);
}

function equivalent(input: string, expected: string, kind: ExamQuestion["kind"]) {
  const normalize = (s: string) => s.toUpperCase().replace(/\s/g, "");
  const a = normalize(input), b = normalize(expected);
  if (a === b) return true;
  if (kind === "single" || kind === "multiple") return false;
  if (b.includes(".") && !b.includes("=")) {
    const value = Number(a.replace(",", ".").replace(/[X×*]10\^/, "E"));
    const tolerance = b.includes("E") || b === "25.80645" || b === "18.53" ? 0.0002 : 1e-10;
    return Math.abs(value - Number(b)) <= Math.abs(Number(b)) * tolerance;
  }
  if (/^[A-F0-9]+H?$/.test(b) && /[A-FH]/.test(b)) {
    return a.replace(/^0X|H$/g, "") === b.replace(/H$/, "");
  }
  return false;
}

function grade(q: ExamQuestion, values: string[]) {
  if (q.manual || !q.answers.length) return null;
  return values.length === q.answers.length &&
    q.answers.every((v, i) => equivalent(values[i] ?? "", v, q.kind));
}

type Props = {
  exam: FinalExam;
  finished: boolean;
  onFinish: () => void;
  onRetry: () => void;
};

// Each region is a slice of the original page. Keeping inputs in normal flow
// lets long labels wrap above their controls on smaller screens.
function QuestionRegion({ image, q, row, alt }: {
  image: string; q: ExamQuestion; row: number; alt: string;
}) {
  const [top, bottom, width] = q.regions[row];
  const scale = q.width === 1000 ? 1.14 : q.width < 600 ? 1.18 : 0.85;
  return <span className="relative block min-w-0 max-w-full overflow-hidden mix-blend-multiply"
    style={{ width: width * scale, aspectRatio: `${width}/${bottom-top}` }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image} alt={alt} draggable={false} className="pointer-events-none absolute left-0 h-auto max-w-none"
      style={{ width: `${100*q.width/width}%`, top: `${-100*top/(bottom-top)}%` }} />
  </span>;
}


export function FinalExamPlayer({ exam, finished, onFinish, onRetry }: Props) {
  const [custom, setCustom] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState<Record<number, string[]>>({});
  const top = useRef<HTMLDivElement>(null);
  const questions = exam.questions;
  const q = questions[index];
  const values = responses[index] ?? [];
  const done = questions.map((item, i) => complete(item, responses[i] ?? []));
  const remaining = questions.length - done.filter(Boolean).length;
  const results = questions.map((item, i) => grade(item, responses[i] ?? []));
  const correct = results.filter(Boolean).length;
  const graded = results.filter(r => r !== null).length;
  const choice = q.kind === "single" || q.kind === "multiple";
  const image = `/exams/${exam.id}/${index + 1}.webp?v=2`;
  const fieldLabel = (i: number) => q.kind === "unit" ? (i ? "Đơn vị" : "Giá trị") : `Ô ${i+1}`;
  const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-500 disabled:opacity-100";
  function save(next: string[]) {
    if (!finished) setResponses(prev => ({ ...prev, [index]: next }));
  }
  function update(i: number, value: string) {
    const next = [...values];
    next[i] = value;
    save(next);
  }
  function go(i: number) {
    setIndex(i);
    top.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function submit() {
    if (window.confirm(remaining ? `Còn ${remaining} câu chưa điền đủ. Bạn muốn nộp bài ngay?` : "Nộp bài và xem kết quả?")) {
      onFinish();
      go(0);
    }
  }
  return <div ref={top} className="grid scroll-mt-44 items-start gap-5 lg:grid-cols-[1fr_300px]">
    <section className="panel min-w-0 p-4 sm:p-6">
      {finished && <div role="status" className="mb-5 rounded-xl bg-soft p-4">
        <h2 className="text-lg font-bold">Đúng {correct}/{graded} câu chấm tự động</h2>
        <p className="text-sm text-muted">{questions.length - graded} câu tự đối chiếu · {remaining} câu chưa điền đủ</p>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Câu {index + 1}/{questions.length} · {labels[q.kind]}</h2>
        <a href={image} className="text-sm font-semibold text-blue-500" target="_blank" rel="noreferrer">Trang {q.page} · Phóng to ↗</a>
      </div>
      {q.note && <p className="mt-3 text-sm text-muted">{q.note}</p>}
      <fieldset key={index} disabled={finished} aria-label={labels[q.kind]}
        className="mt-4 min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-slate-900 [color-scheme:light] sm:p-5">
        <QuestionRegion image={image} q={q} row={0} alt={`Đề bài câu ${index + 1}, trang ${q.page} của ${exam.title}`} />
        {choice ? <div className="mt-3 space-y-1">
          {q.options?.map((letter,i) => <label key={letter}
            className={`flex min-h-11 items-start gap-2 rounded-lg border p-2 transition-colors ${finished ? "" : "cursor-pointer hover:border-blue-300"} ${values.includes(letter) ? "border-blue-500 bg-blue-50" : "border-transparent"}`}>
            <input type={q.kind === "single" ? "radio" : "checkbox"} name="exam-choice" aria-label={letter}
              className="mt-0.5 size-5 shrink-0 accent-blue-600"
              checked={values.includes(letter)} onChange={e => save(q.kind === "single" ? [letter] :
                e.target.checked ? [...values, letter].sort() : values.filter(v => v !== letter))} />
            <QuestionRegion image={image} q={q} row={i+1} alt={`Phương án ${letter}`} />
          </label>)}
        </div> : q.kind === "essay" ?
          <textarea className={field+" mt-4"} rows={7} value={values[0] ?? ""} aria-label="Bài tự luận" placeholder="Nhập lời giải hoặc mã lệnh…" onChange={e => update(0,e.target.value)} /> :
          q.kind === "match" ? <div className="mt-4 space-y-3">
            {q.regions.slice(1).map((region,i) => {
              const key = index + "-" + i;
              const name = fieldLabel(i);
              return <div key={key} className="flex flex-wrap items-center gap-2">
                <QuestionRegion image={image} q={q} row={i+1} alt={name} />
                <div className="flex min-w-0 flex-1 basis-40 items-center gap-2" style={{maxWidth: Math.max(...(q.options ?? []).map(v => v.length)) > 20 ? 620 : 270}}>
                  {custom[key] ? <>
                    <input className={field} aria-label={name} autoComplete="off" spellCheck={false} value={values[i] ?? ""}
                      onChange={e => update(i,e.target.value)} placeholder="Nhập đáp án" />
                    {!finished && <button className="shrink-0 text-sm text-blue-600" onClick={() => { setCustom(prev => ({ ...prev, [key]: false })); update(i, ""); }}>Chọn lại</button>}
                  </> : <select aria-label={name} className={field} value={values[i] ?? ""} onChange={e => {
                    if (e.target.value === "custom") {
                      setCustom(prev => ({ ...prev, [key]: true }));
                      update(i, "");
                    } else update(i, e.target.value);
                  }}>
                    <option value="">Chọn…</option>
                    {q.options?.map(v => <option key={v}>{v}</option>)}
                    <option value="custom">Nhập giá trị khác…</option>
                  </select>}
                </div>
              </div>;
            })}
          </div> : <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="text-sm font-medium" htmlFor="exam-answer">Trả lời</label>
            <input id="exam-answer" className={field+" flex-1 basis-32"} autoComplete="off" spellCheck={false}
              value={values[0] ?? ""} onChange={e => update(0,e.target.value)} placeholder="Nhập đáp án" />
            {q.kind === "unit" && <select className={field+" max-w-36"} aria-label="Đơn vị" value={values[1] ?? ""} onChange={e => update(1,e.target.value)}>
              <option value="">Chọn đơn vị</option>
              {q.options?.map(v => <option key={v}>{v}</option>)}
            </select>}
          </div>}
      </fieldset>
      {q.kind === "match" && <p className="mt-3 text-xs leading-5 text-muted">Danh sách lựa chọn được dựng lại từ PDF. Bạn có thể nhập đáp án khác.</p>}
      {results[index] === null && !finished && <p className="mt-2 text-xs text-muted">Câu tự đối chiếu, không tính điểm.</p>}

      {finished ? <div className="mt-4 rounded-xl bg-soft p-4 text-sm">
        <strong>{results[index] === null ? "Tự đối chiếu" : results[index] ? "Chính xác" : done[index] ? "Chưa chính xác" : "Chưa trả lời đủ"}</strong>
        {q.answers.length > 0 ? <div className="mt-2">Đáp án tham khảo
          {choice || q.kind === "fill" ? <b> {q.answers.join(", ")}</b> : q.answers.map((v,i) => <p key={i} className="mt-1 break-words">{fieldLabel(i)} · {v}</p>)}
        </div> : <p>Câu này chưa có đáp án xác nhận và không tính điểm.</p>}
        {q.reviewNote && <p className="mt-2">{q.reviewNote}</p>}
      </div> : <button onClick={() => save([])} className="mt-3 text-sm text-muted">Xóa câu trả lời</button>}
      <div className="mt-5 flex justify-between gap-2">
        <button disabled={!index} className="secondary-button disabled:opacity-40" onClick={() => go(index-1)}>← Câu trước</button>
        {index < questions.length - 1 ? <button className="primary-button" onClick={() => go(index+1)}>Câu tiếp →</button> :
          !finished && <button className="primary-button" onClick={submit}>Nộp bài</button>}
      </div>
    </section>
    <aside className="panel p-5 lg:sticky lg:top-24">
      <h3 className="font-bold">{finished ? "Xem lại từng câu" : `Đã trả lời ${questions.length-remaining}/${questions.length}`}</h3>
      <div className="my-4 grid grid-cols-6 gap-2">
        {questions.map((_, i) => {
          const status = finished ? results[i] === null ? "Tự đối chiếu" : results[i] ? "Đúng" : "Sai hoặc bỏ trống" : done[i] ? "Đã trả lời" : "Chưa hoàn tất";
          const color = finished ? results[i] === null ? "bg-soft" : results[i] ? "bg-emerald-600 text-white" : "bg-rose-600 text-white" : done[i] ? "bg-blue-600 text-white" : "bg-soft";
          return <button key={i} aria-label={`Câu ${i+1} · ${status}`} aria-current={i===index ? "step" : undefined} title={status}
            className={`h-9 rounded-lg text-sm font-bold ${color} ${i===index ? "ring-2 ring-cyan-500" : ""}`} onClick={() => go(i)}>{i+1}</button>;
        })}
      </div>
      {finished ? <button className="primary-button w-full" onClick={() => { setResponses({}); setCustom({}); go(0); onRetry(); }}>Làm lại đề</button> :
        <button className="primary-button w-full" onClick={submit}>Nộp bài</button>}
    </aside>
  </div>;
}
