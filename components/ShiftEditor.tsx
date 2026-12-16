import React, { useMemo, useState } from 'react';
import { ShiftType, ScheduleEntry } from '../types';
import {
  X,
  Trash2,
  Plus,
  StickyNote,
  Briefcase,
  Pencil,
  Check,
  Settings2,
} from 'lucide-react';

interface ShiftEditorProps {
  shifts: ShiftType[];
  currentEntries: ScheduleEntry[];
  diligencias: string[];
  onAddShift: (shiftId: string, note?: string) => void;
  onUpdateEntry: (entryId: string, shiftTypeId: string, note?: string) => void;
  onRemoveEntry: (entryId: string) => void;
  onAddDiligencia: (name: string) => void;
  onRenameDiligencia: (oldName: string, newName: string) => void;
  onDeleteDiligencia: (name: string) => void;
  onClose: () => void;
}

const ShiftEditor: React.FC<ShiftEditorProps> = ({
  shifts,
  currentEntries,
  diligencias,
  onAddShift,
  onUpdateEntry,
  onRemoveEntry,
  onAddDiligencia,
  onRenameDiligencia,
  onDeleteDiligencia,
  onClose,
}) => {
  const [note, setNote] = useState('');
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);

  // Inline edit state for an already-assigned shift entry
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editShiftId, setEditShiftId] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');

  // Inline manager state for user-managed diligência types
  const [showDiligenciaManager, setShowDiligenciaManager] = useState(false);
  const [newDiligencia, setNewDiligencia] = useState('');
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const sortedShifts = useMemo(() => {
    return [...shifts].sort((a, b) =>
      a.code.localeCompare(b.code, 'pt', { numeric: true, sensitivity: 'base' })
    );
  }, [shifts]);

  const sortedDiligencias = useMemo(() => {
    return [...diligencias].sort((a, b) =>
      a.localeCompare(b, 'pt', { sensitivity: 'base' })
    );
  }, [diligencias]);

  const handleAdd = () => {
    if (selectedShiftId) {
      const cleanNote = note.trim();
      onAddShift(selectedShiftId, cleanNote || undefined);
      setNote('');
      setSelectedShiftId(null);
    }
  };

  const startEditingEntry = (entry: ScheduleEntry) => {
    setEditingEntryId(entry.id);
    setEditShiftId(entry.shiftTypeId);
    setEditNote(entry.note || '');
  };

  const cancelEditingEntry = () => {
    setEditingEntryId(null);
    setEditShiftId('');
    setEditNote('');
  };

  const saveEditingEntry = () => {
    if (!editingEntryId || !editShiftId) return;
    const cleanNote = editNote.trim();
    onUpdateEntry(editingEntryId, editShiftId, cleanNote || undefined);
    cancelEditingEntry();
  };

  const handleCreateDiligencia = () => {
    const clean = newDiligencia.trim();
    if (!clean) return;
    onAddDiligencia(clean);
    setNewDiligencia('');
  };

  const handleStartRename = (tag: string) => {
    setRenamingTag(tag);
    setRenameValue(tag);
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
    <div
      className="fixed inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 z-50 
      bg-white md:rounded-xl shadow-2xl border border-slate-200 w-full md:w-[660px] max-h-[85vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 fade-in"
    >
      <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50">
        <h3 className="font-semibold text-slate-800 flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-indigo-600" />
          Gerir Serviços do Dia
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1 hover:bg-slate-200 rounded-full transition"
        >
          <X size={20} className="text-slate-500" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
        {/* Current Assignments */}
        {currentEntries.length > 0 && (
          <div className="mb-5 space-y-2">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2">
              Serviços Atribuídos
            </label>
            {currentEntries.map((entry) => {
              const shift = shifts.find((s) => s.id === entry.shiftTypeId);
              const isEditing = editingEntryId === entry.id;

              if (isEditing) {
                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-lg border-2 border-indigo-300 bg-indigo-50/40 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-indigo-700">
                        Editar Serviço Atribuído
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={cancelEditingEntry}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-200/80 transition"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={saveEditingEntry}
                          disabled={!editShiftId}
                          className="px-3 py-1 rounded-md text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition flex items-center gap-1"
                        >
                          <Check size={14} />
                          Guardar
                        </button>
                      </div>
                    </div>

                    {/* Shift Selector */}
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                        Turno
                      </label>
                      <select
                        value={editShiftId}
                        onChange={(e) => setEditShiftId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      >
                        {sortedShifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Note / Diligência Input */}
                    <div className="space-y-2">
                      <label className="text-[11px] font-semibold text-slate-600 block">
                        Nota / Diligência
                      </label>
                      <div className="flex gap-2 items-center bg-white px-2.5 py-2 rounded-lg border border-slate-300 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                        <StickyNote size={16} className="text-slate-400 shrink-0" />
                        <input
                          type="text"
                          autoFocus
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEditingEntry();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              cancelEditingEntry();
                            }
                          }}
                          placeholder="Escreva ou selecione uma diligência abaixo..."
                          className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                        />
                        {editNote && (
                          <button
                            type="button"
                            onClick={() => setEditNote('')}
                            className="p-0.5 text-slate-400 hover:text-slate-600 rounded"
                            title="Limpar nota"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {/* Quick Diligência Chips for Editing */}
                      {sortedDiligencias.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {sortedDiligencias.map((tag) => {
                            const isActive =
                              editNote.trim().toLowerCase() === tag.toLowerCase();
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => setEditNote(isActive ? '' : tag)}
                                className={`text-[11px] px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-slate-200 hover:border-indigo-300'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`px-2 py-1 rounded text-xs font-bold border border-black/10 shrink-0 ${shift?.color || 'bg-white'} ${shift?.textColor || 'text-slate-800'}`}
                    >
                      {shift?.code}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium text-slate-700 truncate">
                        {shift?.label}
                      </span>
                      {entry.note ? (
                        <span className="text-xs text-indigo-700 font-medium flex items-center gap-1 truncate">
                          <StickyNote size={11} className="shrink-0" /> {entry.note}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Sem nota / diligência
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button
                      type="button"
                      onClick={() => startEditingEntry(entry)}
                      className="text-indigo-600 hover:bg-indigo-100/70 px-2 py-1.5 rounded-md transition flex items-center gap-1 text-xs font-semibold cursor-pointer"
                      title="Editar turno ou adicionar nota / diligência"
                    >
                      <Pencil size={14} />
                      <span className="hidden xs:inline">Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingEntryId === entry.id) cancelEditingEntry();
                        onRemoveEntry(entry.id);
                      }}
                      className="text-red-500 hover:bg-red-50 p-1.5 rounded-md transition cursor-pointer"
                      title="Remover"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* User-Managed Diligências Panel (Collapsible) */}
        <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
          <div className="px-3 py-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <StickyNote size={13} className="text-indigo-600" />
              Tipos de Diligências ({sortedDiligencias.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setShowDiligenciaManager((prev) => !prev);
                setRenamingTag(null);
              }}
              className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                showDiligenciaManager
                  ? 'bg-indigo-600 text-white'
                  : 'text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              <Settings2 size={13} />
              <span>{showDiligenciaManager ? 'Concluir' : 'Gerir Tipos'}</span>
            </button>
          </div>

          {showDiligenciaManager && (
            <div className="px-3 pb-3 pt-2 border-t border-slate-200 bg-white space-y-3">
              {/* Add New Diligência */}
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
                  placeholder="Novo tipo de diligência (ex: Escolta, Trânsito)"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleCreateDiligencia}
                  disabled={!newDiligencia.trim()}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus size={14} />
                  Adicionar
                </button>
              </div>

              {/* Editable List */}
              {sortedDiligencias.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-2">
                  Sem tipos de diligência definidos. Adicione acima.
                </p>
              ) : (
                <div className="max-h-[150px] overflow-y-auto custom-scrollbar divide-y divide-slate-100 border border-slate-100 rounded-lg">
                  {sortedDiligencias.map((tag) => (
                    <div
                      key={tag}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-slate-50"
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
                            className="flex-1 bg-white border border-indigo-300 rounded px-2 py-0.5 text-xs font-medium outline-none"
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handleConfirmRename}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                              title="Guardar nome"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingTag(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                              title="Cancelar"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="text-xs font-medium text-slate-700 truncate">
                            {tag}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartRename(tag)}
                              className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer"
                              title="Renomear diligência"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDiligencia(tag)}
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                              title="Eliminar diligência"
                            >
                              <Trash2 size={13} />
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

        <div className="border-t border-slate-100 my-4"></div>

        {/* Add New */}
        <div className="space-y-4">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Adicionar Novo Serviço / Diligência
          </label>

          {/* Note Input */}
          <div className="space-y-2">
            <div className="flex gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
              <StickyNote size={18} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nota / Diligência (ex: Tribunal, Piquete)"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
              {note && (
                <button
                  type="button"
                  onClick={() => setNote('')}
                  className="p-0.5 text-slate-400 hover:text-slate-600 rounded"
                  title="Limpar nota"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick Chips from User-Managed Diligências */}
            {sortedDiligencias.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sortedDiligencias.map((tag) => {
                  const isActive =
                    note.trim().toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setNote(isActive ? '' : tag)}
                      className={`text-[11px] px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 border-slate-200 hover:border-indigo-200'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shift Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[200px] overflow-y-auto custom-scrollbar p-1">
            {sortedShifts.map((shift) => (
              <button
                key={shift.id}
                type="button"
                onClick={() => setSelectedShiftId(shift.id)}
                className={`
                  flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-all cursor-pointer
                  ${
                    selectedShiftId === shift.id
                      ? `ring-2 ring-indigo-500 ring-offset-1 ${shift.color}`
                      : 'bg-white border-slate-200 hover:border-indigo-300'
                  }
                `}
              >
                <span
                  className={`text-xs font-bold ${
                    selectedShiftId === shift.id
                      ? shift.textColor
                      : 'text-slate-700'
                  }`}
                >
                  {shift.code}
                </span>
                <span className="text-[9px] text-slate-500 truncate w-full">
                  {shift.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200 transition cursor-pointer"
        >
          Fechar
        </button>
        <button
          type="button"
          onClick={handleAdd}
          disabled={!selectedShiftId}
          className="bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition shadow-sm flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} />
          Adicionar
        </button>
      </div>
    </div>
  );
};

export default ShiftEditor;