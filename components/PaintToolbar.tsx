import React, { useMemo } from 'react';
import { ShiftType, PaintBrush, PaintConflictMode } from '../types';
import { Paintbrush, Eraser, MousePointer2, ChevronUp } from 'lucide-react';

interface PaintToolbarProps {
  shifts: ShiftType[];
  isPaintMode: boolean;
  activeBrush: PaintBrush | null;
  conflictMode: PaintConflictMode;
  onTogglePaintMode: () => void;
  onExitPaintMode: () => void;
  onSelectBrush: (brush: PaintBrush) => void;
  onChangeConflictMode: (mode: PaintConflictMode) => void;
  onMinimize: () => void;
}

const PaintToolbar: React.FC<PaintToolbarProps> = ({
  shifts,
  isPaintMode,
  activeBrush,
  conflictMode,
  onTogglePaintMode,
  onExitPaintMode,
  onSelectBrush,
  onChangeConflictMode,
  onMinimize,
}) => {
  const isEraserActive = isPaintMode && activeBrush?.type === 'eraser';

  const sortedShifts = useMemo(() => {
    return [...shifts].sort((a, b) =>
      a.code.localeCompare(b.code, 'pt', { numeric: true, sensitivity: 'base' })
    );
  }, [shifts]);

  return (
    <div
      className={`mb-2 rounded-lg border transition-colors duration-150 ${
        isPaintMode
          ? 'bg-indigo-50/50 border-indigo-300'
          : 'bg-white border-slate-200'
      }`}
    >
      <div className="px-2.5 py-1.5 flex items-center gap-2 overflow-x-auto custom-scrollbar">
        {/* Mode Switcher: Normal Selection vs Paint Mode */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={onExitPaintMode}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              !isPaintMode
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Seleção Normal (clique numa célula para edição detalhada)"
          >
            <MousePointer2 size={13} />
            <span className="hidden sm:inline">Seleção Normal</span>
          </button>
          <button
            type="button"
            onClick={onTogglePaintMode}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isPaintMode
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-indigo-700'
            }`}
            title={
              isPaintMode
                ? 'Desativar Modo Pintar (ESC)'
                : 'Ativar Modo Pintar (clique e arraste na grelha)'
            }
          >
            <Paintbrush size={13} />
            <span>Modo Pintar</span>
          </button>
        </div>

        <div className="h-5 w-px bg-slate-200 shrink-0" />

        {/* Eraser Tool */}
        <button
          type="button"
          onClick={() => onSelectBrush({ type: 'eraser' })}
          className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            isEraserActive
              ? 'bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300 shadow-2xs'
              : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50 hover:border-rose-300'
          }`}
          title="Ferramenta Borracha: clique ou arraste para limpar turnos"
        >
          <Eraser size={13} />
          <span>Borracha</span>
        </button>

        <div className="h-5 w-px bg-slate-200 shrink-0" />

        {/* Sorted Shift Palette */}
        <div
          className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto py-0.5 custom-scrollbar"
          role="toolbar"
          aria-label="Paleta de turnos ordenada para atribuição rápida"
        >
          {sortedShifts.map((shift) => {
            const isSelected =
              isPaintMode &&
              activeBrush?.type === 'shift' &&
              activeBrush.shiftId === shift.id;

            const isWhiteBg = !shift.color || shift.color === 'bg-white';

            return (
              <button
                key={shift.id}
                type="button"
                onClick={() => onSelectBrush({ type: 'shift', shiftId: shift.id })}
                className={`px-2 py-1 rounded-md text-[11px] font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  shift.color || 'bg-white'
                } ${shift.textColor || 'text-slate-800'} ${
                  isSelected
                    ? 'ring-2 ring-indigo-600 ring-offset-1 border-indigo-600 scale-[1.03] shadow-xs'
                    : isWhiteBg
                    ? 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
                    : 'border-black/15 hover:brightness-95'
                }`}
                title={`Selecionar pincel: ${shift.code} — ${shift.label}`}
              >
                <span className="tabular-nums">{shift.code}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Conflict mode (when shift brush active) + Minimize */}
        {isPaintMode && activeBrush?.type === 'shift' && (
          <>
            <div className="h-5 w-px bg-indigo-200 shrink-0 hidden md:block" />
            <div
              className="hidden md:flex items-center bg-white/80 p-0.5 rounded-md border border-indigo-200 shrink-0"
              title="Comportamento ao passar sobre células já preenchidas"
            >
              <button
                type="button"
                onClick={() => onChangeConflictMode('replace')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  conflictMode === 'replace'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Substituir
              </button>
              <button
                type="button"
                onClick={() => onChangeConflictMode('skip')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  conflictMode === 'skip'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Só vazias
              </button>
            </div>
          </>
        )}

        <div className="h-5 w-px bg-slate-200 shrink-0" />

        {/* Minimize Palette Button */}
        <button
          type="button"
          onClick={onMinimize}
          className="px-2 py-1 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          title="Minimizar paleta de turnos (ESC)"
        >
          <ChevronUp size={14} />
          <span className="hidden lg:inline">Minimizar</span>
        </button>
      </div>
    </div>
  );
};

export default PaintToolbar;

