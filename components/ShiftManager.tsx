import React, { useMemo, useState } from 'react';
import { ShiftType } from '../types';
import {
  X,
  Plus,
  Trash2,
  Save,
  Clock,
  Palette,
  StickyNote,
  Pencil,
  Check,
} from 'lucide-react';

interface ShiftManagerProps {
  shifts: ShiftType[];
  diligencias: string[];
  onSave: (shift: ShiftType) => void;
  onDelete: (id: string) => void;
  onAddDiligencia: (name: string) => void;
  onRenameDiligencia: (oldName: string, newName: string) => void;
  onDeleteDiligencia: (name: string) => void;
  onClose: () => void;
}

const COLOR_PRESETS = [
  { bg: 'bg-white', text: 'text-slate-800', name: 'Branco' },
  { bg: 'bg-slate-100', text: 'text-slate-900', name: 'Cinza Claro' },
  { bg: 'bg-yellow-300', text: 'text-black', name: 'Amarelo (Folga)' },
  { bg: 'bg-blue-50', text: 'text-blue-900', name: 'Azul Claro' },
  { bg: 'bg-blue-500', text: 'text-white', name: 'Azul Forte' },
  { bg: 'bg-red-500', text: 'text-white', name: 'Vermelho' },
  { bg: 'bg-orange-400', text: 'text-black', name: 'Laranja' },
  { bg: 'bg-green-100', text: 'text-green-800', name: 'Verde Claro' },
  { bg: 'bg-emerald-500', text: 'text-white', name: 'Esmeralda' },
  { bg: 'bg-purple-300', text: 'text-black', name: 'Roxo' },
  { bg: 'bg-pink-100', text: 'text-pink-900', name: 'Rosa' },
  { bg: 'bg-indigo-600', text: 'text-white', name: 'Indigo' },
];

const ShiftManager: React.FC<ShiftManagerProps> = ({
  shifts,
  diligencias,
  onSave,
  onDelete,
  onAddDiligencia,
  onRenameDiligencia,
  onDeleteDiligencia,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'shifts' | 'diligencias'>('shifts');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<ShiftType>>({});

  // Diligências tab state
  const [newDiligencia, setNewDiligencia] = useState('');
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const sortedShifts = useMemo(
    () =>
      [...shifts].sort((a, b) =>
        a.code.localeCompare(b.code, 'pt', { numeric: true, sensitivity: 'base' })
      ),
    [shifts]
  );

  const sortedDiligencias = useMemo(
    () =>
      [...diligencias].sort((a, b) =>
        a.localeCompare(b, 'pt', { sensitivity: 'base' })
      ),
    [diligencias]
  );

  const handleEdit = (shift: ShiftType) => {
    setEditingId(shift.id);
    setFormData(shift);
  };

  const handleNew = () => {
    setEditingId('NEW');
    setFormData({
      id: crypto.randomUUID(),
      code: '',
      label: '',
      color: 'bg-white',
      textColor: 'text-slate-800',
      isOffDay: false,
    });
  };

  const handleSave = () => {
    if (formData.code && formData.label && formData.id) {
      onSave(formData as ShiftType);
      setEditingId(null);
      setFormData({});
    }
  };

  const selectColor = (bg: string, text: string) => {
    setFormData({ ...formData, color: bg, textColor: text });
  };

  const handleCreateDiligencia = () => {
    const clean = newDiligencia.trim();
    if (!clean) return;
    onAddDiligencia(clean);
    setNewDiligencia('');
  };

  const handleConfirmRename = () => {
    if (!renamingTag) return;
    const clean = renameValue.trim();
    if (clean && clean !== renamingTag) {
      onRenameDiligencia(renamingTag, clean);
    }
    setRenamingTag(null);
    setRenameValue('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex flex-col border-b border-slate-100 bg-slate-50">
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              {activeTab === 'shifts' ? (
                <Clock className="text-indigo-600" />
              ) : (
                <StickyNote className="text-indigo-600" />
              )}
              {activeTab === 'shifts'
                ? 'Gestão de Tipos de Turno'
                : 'Gestão de Tipos de Diligência'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-slate-200 rounded-full transition text-slate-500 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Section Tabs */}
          <div className="px-6 pb-3 flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('shifts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'shifts'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Clock size={14} />
              Tipos de Turno ({shifts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('diligencias')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'diligencias'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <StickyNote size={14} />
              Tipos de Diligências ({diligencias.length})
            </button>
          </div>
        </div>

        {activeTab === 'shifts' ? (
          <>
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              {/* List Header */}
              <div className="grid grid-cols-12 gap-4 mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider px-2">
                <div className="col-span-2">Cor</div>
                <div className="col-span-2">Código</div>
                <div className="col-span-5">Descrição</div>
                <div className="col-span-3 text-right">Ações</div>
              </div>

              <div className="space-y-2">
                {sortedShifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="group grid grid-cols-12 gap-4 items-center p-3 rounded-lg border border-slate-100 bg-white hover:border-slate-300 transition-colors"
                  >
                    {editingId === shift.id ? (
                      /* EDIT MODE */
                      <div className="col-span-12 grid grid-cols-12 gap-4 items-center bg-slate-50 p-2 -m-2 rounded-lg border border-indigo-200">
                        <div className="col-span-12 mb-2">
                          <label className="text-xs font-bold text-slate-500 flex items-center gap-1 mb-1">
                            <Palette size={12} /> Cor do Turno
                          </label>
                          <div className="flex gap-2 flex-wrap">
                            {COLOR_PRESETS.map((c) => (
                              <button
                                key={c.bg}
                                type="button"
                                onClick={() => selectColor(c.bg, c.text)}
                                className={`w-6 h-6 rounded-full border shadow-sm ${c.bg} ${
                                  formData.color === c.bg
                                    ? 'ring-2 ring-offset-1 ring-indigo-500 scale-110'
                                    : 'hover:scale-110'
                                }`}
                                title={c.name}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="col-span-3">
                          <input
                            className="w-full border rounded px-2 py-1 text-sm font-bold"
                            value={formData.code}
                            onChange={(e) =>
                              setFormData({ ...formData, code: e.target.value })
                            }
                            placeholder="Cód (ex: 08-16)"
                          />
                        </div>
                        <div className="col-span-7">
                          <input
                            className="w-full border rounded px-2 py-1 text-sm"
                            value={formData.label}
                            onChange={(e) =>
                              setFormData({ ...formData, label: e.target.value })
                            }
                            placeholder="Descrição (ex: Turno da Manhã)"
                          />
                        </div>
                        <div className="col-span-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={handleSave}
                            className="text-green-600 hover:bg-green-50 p-1 rounded"
                          >
                            <Save size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="text-slate-400 hover:bg-slate-100 p-1 rounded"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* VIEW MODE */
                      <>
                        <div className="col-span-2">
                          <div
                            className={`px-2 py-1 rounded text-xs font-bold text-center border ${shift.color} ${shift.textColor}`}
                          >
                            Aa
                          </div>
                        </div>
                        <div className="col-span-2 font-bold text-slate-700">
                          {shift.code}
                        </div>
                        <div className="col-span-5 text-sm text-slate-500 truncate">
                          {shift.label}
                        </div>
                        <div className="col-span-3 flex justify-end gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => handleEdit(shift)}
                            className="text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded text-xs font-semibold cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(shift.id)}
                            className="text-red-500 hover:bg-red-50 p-1 rounded cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}

                {/* NEW SHIFT FORM */}
                {editingId === 'NEW' && (
                  <div className="grid grid-cols-12 gap-4 items-center p-4 rounded-lg border-2 border-indigo-100 bg-indigo-50/30">
                    <div className="col-span-12 mb-2">
                      <label className="text-xs font-bold text-indigo-800 flex items-center gap-1 mb-1">
                        Selecione a Cor
                      </label>
                      <div className="flex gap-2 flex-wrap">
                        {COLOR_PRESETS.map((c) => (
                          <button
                            key={c.bg}
                            type="button"
                            onClick={() => selectColor(c.bg, c.text)}
                            className={`w-6 h-6 rounded-full border shadow-sm ${c.bg} ${
                              formData.color === c.bg
                                ? 'ring-2 ring-offset-1 ring-indigo-500'
                                : ''
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="col-span-3">
                      <input
                        autoFocus
                        className="w-full border border-indigo-200 rounded px-2 py-1 text-sm font-bold"
                        value={formData.code}
                        onChange={(e) =>
                          setFormData({ ...formData, code: e.target.value })
                        }
                        placeholder="Cód."
                      />
                    </div>
                    <div className="col-span-7">
                      <input
                        className="w-full border border-indigo-200 rounded px-2 py-1 text-sm"
                        value={formData.label}
                        onChange={(e) =>
                          setFormData({ ...formData, label: e.target.value })
                        }
                        placeholder="Descrição do Turno"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleSave}
                        className="bg-indigo-600 text-white p-1.5 rounded hover:bg-indigo-700 shadow-sm"
                      >
                        <Save size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-slate-500 hover:bg-slate-200 p-1.5 rounded"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200">
              {!editingId && (
                <button
                  type="button"
                  onClick={handleNew}
                  className="w-full py-3 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition flex items-center justify-center gap-2 font-medium cursor-pointer"
                >
                  <Plus size={20} />
                  Criar Novo Turno
                </button>
              )}
            </div>
          </>
        ) : (
          /* DILIGÊNCIAS MANAGEMENT TAB */
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={newDiligencia}
                onChange={(e) => setNewDiligencia(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateDiligencia();
                  }
                }}
                placeholder="Novo tipo de diligência (ex: Tribunal, Piquete, Escolta...)"
                className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleCreateDiligencia}
                disabled={!newDiligencia.trim()}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus size={16} />
                Adicionar
              </button>
            </div>

            {sortedDiligencias.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg">
                Ainda não existem tipos de diligência definidos.
              </div>
            ) : (
              <div className="space-y-2">
                {sortedDiligencias.map((tag) => (
                  <div
                    key={tag}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-colors"
                  >
                    {renamingTag === tag ? (
                      <>
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmRename();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setRenamingTag(null);
                            }
                          }}
                          className="flex-1 border border-indigo-300 rounded-md px-2.5 py-1 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleConfirmRename}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md cursor-pointer"
                            title="Guardar"
                          >
                            <Check size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingTag(null)}
                            className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-md cursor-pointer"
                            title="Cancelar"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StickyNote size={15} className="text-indigo-500 shrink-0" />
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {tag}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingTag(tag);
                              setRenameValue(tag);
                            }}
                            className="px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-md flex items-center gap-1 cursor-pointer"
                            title="Renomear"
                          >
                            <Pencil size={13} />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteDiligencia(tag)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-md cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ShiftManager;