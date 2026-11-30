import { useLocale } from '../i18n/LocaleProvider';
import React from 'react';
import { Modal } from './Modal';
import { AgentDecisionResult } from '../types/marine';
import {
  Cpu,
  X,
  ArrowDown,
  Zap
} from 'lucide-react';

interface AgenticReasoningModalProps {
  isOpen: boolean;
  onClose: () => void;
  decision: AgentDecisionResult;
}

export const AgenticReasoningModal: React.FC<AgenticReasoningModalProps> = ({
  isOpen,
  onClose,
  decision,
}) => {
  const { tr } = useLocale();
  if (!isOpen) return null;

  return (
    <Modal titleId="reasoning-title" onClose={onClose}>
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-4 border-b border-slate-800 flex shrink-0 justify-between items-center gap-2">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-sky-700 text-white">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-sky-800 text-sky-200">{tr("AGENTIC REASONING CHAIN")}</span>
                <span className="text-[11px] text-slate-400 font-mono">{tr("Observe → Reason → Decide")}</span>
              </div>
              <h2 id="reasoning-title" className="text-base font-extrabold text-white mt-0.5">{tr("Multi-Agent Autonomous Decision Trace")}</h2>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={tr("Close dialog")}
            className="touch-target grid shrink-0 place-items-center rounded-lg bg-slate-800 p-1.5 text-slate-400 transition-colors hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body: Reasoning Trace Flow */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3.5 sm:p-5">
          {/* Priority Rule Enforcement Notice */}
          <div className={`p-3.5 rounded-xl border text-xs flex items-start space-x-3 ${
            decision.safetyOverrideOccurred
              ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }`}>
            <Zap className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
            <div>
              <strong className="text-slate-900 dark:text-white text-xs font-bold">
                {decision.safetyOverrideOccurred ? tr("🚨 SAFETY OVERRIDE ACTIVE") : tr("✅ SAFETY & HABITAT SUITABILITY BALANCED")}
              </strong>
              <p className="mt-0.5 leading-relaxed text-[11px] text-slate-600 dark:text-slate-300">
                {decision.decisionRationale}
              </p>
            </div>
          </div>

          {/* Step-by-Step Multi-Agent Trace */}
          <div className="space-y-2.5 pt-1">
            {decision.reasoningTrace.map((step, idx) => (
              <div key={idx} className="relative">
                {idx > 0 && (
                  <div className="flex justify-center -my-1">
                    <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                )}

                <div className={`p-3.5 rounded-xl border transition-all ${
                  step.status === 'alert'
                    ? 'bg-red-50/60 dark:bg-red-950/20 border-red-300 dark:border-red-800'
                    : step.status === 'overridden'
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                }`}>
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center space-x-2">
                      <span className="w-4 h-4 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 font-extrabold text-[9px] flex items-center justify-center border border-sky-300 dark:border-sky-800">
                        {step.stepNumber}
                      </span>
                      <strong className="text-xs font-bold text-slate-900 dark:text-white">{step.agentName}</strong>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">({tr(step.action)})</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{step.timestamp}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-1">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                      <span className="text-slate-500 font-bold block text-[10px]">{tr("OBSERVATION:")}</span>
                      <span className="text-slate-800 dark:text-slate-200 text-[11px]">{step.observation}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                      <span className="text-sky-800 dark:text-sky-300 font-bold block text-[10px]">{tr("REASONING / INFERENCE:")}</span>
                      <span className="text-slate-800 dark:text-slate-200 text-[11px] font-medium">{step.inference}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 dark:bg-slate-950 p-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs">
          <div className="text-slate-600 dark:text-slate-400 text-[11px]">{tr("Final Output:")} <strong className="text-slate-900 dark:text-white">{decision.verdictText}</strong>
          </div>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 bg-sky-700 hover:bg-sky-600 text-white font-bold text-xs rounded-lg transition-all"
          >{tr("Close")}</button>
        </div>
      </div>
    </Modal>
  );
};
