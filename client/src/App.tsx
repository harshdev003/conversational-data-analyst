import { useEffect, useRef, useState, type FormEvent } from "react";
import { ask, fetchExamples } from "./api";
import { AnswerCard } from "./components/AnswerCard";
import type { AnswerPayload } from "./types";

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; data: AnswerPayload }
  | { id: number; role: "error"; text: string; suggestions?: string[] };

let nextId = 1;

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [examples, setExamples] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { void fetchExamples().then(setExamples); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  async function submit(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    if (q.length > 500) {
      setMessages((m) => [...m, { id: nextId++, role: "error", text: "Please keep questions under 500 characters." }]);
      return;
    }
    setInput("");
    setMessages((m) => [...m, { id: nextId++, role: "user", text: q }]);
    setLoading(true);
    const res = await ask(q);
    setLoading(false);
    setMessages((m) => [
      ...m,
      res.ok
        ? { id: nextId++, role: "assistant", data: res.data }
        : { id: nextId++, role: "error", text: res.error.message, suggestions: res.error.suggestions },
    ]);
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void submit(input); };

  return (
    <div className="app">
      <header>
        <h1>Conversational Data Analyst</h1>
        <span>Ask questions about synthetic banking data: branches, customers, onboarding and transactions</span>
      </header>

      <main className="chat">
        {messages.length === 0 && (
          <div className="empty">
            <p>Try one of these:</p>
            <div className="chips">
              {examples.map((q) => <button key={q} onClick={() => void submit(q)}>{q}</button>)}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.role === "user" && <div className="bubble">{m.text}</div>}
            {m.role === "assistant" && <AnswerCard data={m.data} />}
            {m.role === "error" && (
              <div className="bubble error">
                <strong>Sorry - </strong>{m.text}
                {m.suggestions && (
                  <div className="chips">
                    {m.suggestions.map((s) => <button key={s} onClick={() => void submit(s)}>{s}</button>)}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="msg assistant"><div className="bubble typing">Analysing…</div></div>}
        <div ref={endRef} />
      </main>

      <form className="composer" onSubmit={onSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. Which branches have the highest rejection rate?"
          maxLength={500}
          aria-label="Your question"
          autoFocus
        />
        <button type="submit" disabled={loading || !input.trim()}>Ask</button>
      </form>
    </div>
  );
}
