import { useState, type FormEvent } from 'react';
import { MessageSquareText, Send, X } from 'lucide-react';
import { Modal } from './Modal';
import type { ForecastReview } from '../services/forecastAgent';

export function ForecastAssistant({ review, sourceStatus }: { review: ForecastReview; sourceStatus: string }) {
  const [input, setInput] = useState('');
  const [question, setQuestion] = useState('');
  let answer = 'Ask about wind, waves, storm bulletins, or where the forecast came from.';
  if (/storm|cyclone|warning|alert|bulletin/i.test(question)) answer = review.storm;
  else if (/source|live|data|fresh|update|refresh/i.test(question)) answer = sourceStatus;
  else if (/wind|wave|condition|sea|weather|sail|safe/i.test(question)) answer = review.conditions;

  function ask(event: FormEvent) {
    event.preventDefault();
    setQuestion(input.trim());
  }

  return (
    <section aria-labelledby="forecast-assistant" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 id="forecast-assistant" className="flex items-center gap-2 text-sm font-bold">
        <MessageSquareText className="h-4 w-4 text-sky-700 dark:text-sky-300" /> Forecast assistant
      </h2>
      <div className="my-3 flex flex-wrap gap-1.5">
        {['Wind & waves', 'Storm bulletins', 'Data sources'].map((prompt) => (
          <button key={prompt} type="button" onClick={() => setQuestion(prompt)}
            className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-950 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100">
            {prompt}
          </button>
        ))}
      </div>
      <form onSubmit={ask} className="flex gap-2">
        <input aria-label="Ask about the forecast" value={input} onChange={(event) => setInput(event.target.value)}
          placeholder="Ask about the forecast" maxLength={160}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" disabled={!input.trim()} aria-label="Ask the assistant"
          className="rounded-xl bg-sky-700 px-3 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
      </form>
      <p role="status" className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{question ? answer : 'Answers use the forecast and official bulletins shown here.'}</p>
    </section>
  );
}

export function ForecastReasoning({ review, onClose }: { review: ForecastReview; onClose: () => void }) {
  return (
    <Modal titleId="forecast-reasoning-title" onClose={onClose}>
      <section className="max-h-[90vh] w-full max-w-xl space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 id="forecast-reasoning-title" className="text-lg font-extrabold">Live forecast reasoning</h2>
          <button type="button" onClick={onClose} aria-label="Close reasoning" className="rounded-md p-1 hover:bg-slate-200 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        <ol className="space-y-2">
          {review.checks.map((check) => (
            <li key={check.title} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <h3 className="text-sm font-bold">{check.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{check.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    </Modal>
  );
}
