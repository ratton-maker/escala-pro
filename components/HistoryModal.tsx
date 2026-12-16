import React, { useEffect, useState } from 'react';
import { HistoryLog } from '../types';
import { APP_CHANGELOG, APP_VERSION } from '../constants';
import { getHistoryLogs, subscribeToHistoryLogs } from '../services/firebaseService';
import { X, History, Loader2, User, Sparkles, Tag, CheckCircle2, Wrench, PlusCircle } from 'lucide-react';

interface HistoryModalProps {
  onClose: () => void;
  initialTab?: 'history' | 'versions';
}

const HistoryModal: React.FC<HistoryModalProps> = ({
  onClose,
  initialTab = 'history',
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'versions'>(initialTab);
  const [logs, setLogs] = useState<HistoryLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsubscribe = subscribeToHistoryLogs(
      100,
      (data) => {
        setLogs(data);
        setLoading(false);
      },
      async () => {
        const data = await getHistoryLogs(100);
        setLogs(data);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE': return 'text-emerald-600 bg-emerald-50 border-emerald-200';
      case 'DELETE': return 'text-red-600 bg-red-50 border-red-200';
      case 'UPDATE': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'SWAP': return 'text-purple-600 bg-purple-50 border-purple-200';
      case 'GENERATE': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'CLEAR': return 'text-red-700 bg-red-100 border-red-300';
      default: return 'text-slate-600 bg-slate-50 border-slate-200';
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'CREATE': return 'Criação';
      case 'DELETE': return 'Remoção';
      case 'UPDATE': return 'Edição';
      case 'SWAP': return 'Troca';
      case 'GENERATE': return 'Geração';
      case 'CLEAR': return 'Limpeza';
      default: return action;
    }
  };

  const getChangeBadge = (type: 'feature' | 'improvement' | 'fix') => {
    switch (type) {
      case 'feature':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            <PlusCircle size={10} />
            Novidade
          </span>
        );
      case 'improvement':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
            <CheckCircle2 size={10} />
            Melhoria
          </span>
        );
      case 'fix':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
            <Wrench size={10} />
            Correção
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden">
        
        <div className="px-4 pt-4 pb-3 border-b border-slate-100 bg-slate-50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-800">
              <div className="bg-indigo-100 p-2 rounded-lg text-indigo-600">
                {activeTab === 'history' ? <History size={20} /> : <Sparkles size={20} />}
              </div>
              <div>
                <h3 className="font-bold text-lg leading-none">
                  {activeTab === 'history' ? 'Histórico de Alterações' : 'Versões e Atualizações'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {activeTab === 'history'
                    ? 'Registo de atividades na escala'
                    : `Versão atual instalada: v${APP_VERSION}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-500 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Separadores / Tabs */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <History size={14} />
              <span>Histórico de Alterações</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('versions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'versions'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Tag size={14} />
              <span>Versões e Atualizações (v{APP_VERSION})</span>
            </button>
          </div>
        </div>

        {activeTab === 'history' ? (
          <>
            <div className="flex-1 overflow-y-auto p-0 custom-scrollbar bg-slate-50/50">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
                  <Loader2 size={32} className="animate-spin text-indigo-500" />
                  <p className="text-sm font-medium">A carregar histórico...</p>
                </div>
              ) : logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
                  <History size={48} className="opacity-20" />
                  <p>Não existem registos de histórico.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <div key={log.id} className="p-4 hover:bg-white transition-colors flex gap-4 items-start group">
                      <div className="flex flex-col items-center gap-1 min-w-[60px]">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          {new Date(log.timestamp).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {new Date(log.timestamp).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getActionColor(log.action)}`}>
                            {getActionLabel(log.action)}
                          </span>
                          <span className="text-xs text-slate-400 flex items-center gap-1" title={log.userEmail}>
                            <User size={10} />
                            {log.userEmail.split('@')[0]}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 leading-snug">{log.details}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 border-t border-slate-100 bg-white text-center">
              <p className="text-[10px] text-slate-400">Apenas as últimas 100 alterações são mostradas.</p>
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar bg-slate-50/50 space-y-4">
              {APP_CHANGELOG.map((release) => (
                <div
                  key={release.version}
                  className={`rounded-xl border p-4 bg-white shadow-2xs ${
                    release.isCurrent ? 'border-indigo-200' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-indigo-600 text-white">
                        v{release.version}
                      </span>
                      {release.isCurrent && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Versão Atual
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-slate-400">{release.date}</span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-800 mt-3 mb-2.5">
                    {release.title}
                  </h4>

                  <ul className="space-y-2">
                    {release.changes.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 leading-snug">
                        <div className="mt-0.5">{getChangeBadge(item.type)}</div>
                        <span>{item.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="p-3 border-t border-slate-100 bg-white text-center">
              <p className="text-[10px] text-slate-400">
                Escala de Serviço v{APP_VERSION} &bull; Histórico de atualizações da plataforma
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default HistoryModal;
