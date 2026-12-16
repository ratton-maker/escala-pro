import React from 'react';
import { Employee } from '../types';
import { getEmployeeCategory, getTurningAge, formatBirthDatePT } from '../constants';
import { Cake, X, Sparkles } from 'lucide-react';

interface BirthdayModalProps {
  birthdayEmployees: Employee[];
  onClose: () => void;
}

const BirthdayModal: React.FC<BirthdayModalProps> = ({
  birthdayEmployees,
  onClose,
}) => {
  if (birthdayEmployees.length === 0) return null;

  const todayFormatted = new Date().toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'long',
  });

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-amber-200/80 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 p-5 text-white relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
            title="Fechar aviso"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-3 rounded-xl backdrop-blur-xs shrink-0">
              <Cake size={28} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-100">
                <Sparkles size={12} />
                <span>{todayFormatted}</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold leading-tight mt-0.5">
                Aniversário!
              </h3>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <p className="text-xs sm:text-sm font-medium text-slate-700">
            Hoje é o dia de aniversário de:
          </p>

          <div className="space-y-2.5">
            {birthdayEmployees.map((emp) => {
              const age = getTurningAge(emp.birthDate);
              const category = emp.category?.trim() || getEmployeeCategory(emp);
              return (
                <div
                  key={emp.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center font-bold text-xs shrink-0">
                      {emp.initials || emp.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate">
                        {emp.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {category}
                        {emp.role ? ` • ${emp.role}` : ''}
                      </div>
                      {emp.birthDate && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Nasc.: {formatBirthDatePT(emp.birthDate)}
                        </div>
                      )}
                    </div>
                  </div>

                  {age !== null && age > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-700 font-bold text-xs shrink-0 shadow-2xs">
                      {age} anos
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export default BirthdayModal;
