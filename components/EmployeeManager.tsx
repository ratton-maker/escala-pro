import React, { useState, useMemo } from 'react';
import { Employee } from '../types';
import {
  CATEGORY_OPTIONS,
  getEmployeeCategory,
  isEmployeeBirthdayToday,
  getCompanyTenure,
} from '../constants';
import { 
  X, Plus, Trash2, Save, User, ArrowUp, ArrowDown, Search, ShieldCheck, 
  UserX, UserCheck, Cake 
} from 'lucide-react';

interface EmployeeManagerProps {
  employees: Employee[];
  onSave: (employee: Employee) => void;
  onDelete: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onClose: () => void;
}

const EmployeeManager: React.FC<EmployeeManagerProps> = ({ 
  employees, 
  onSave, 
  onDelete, 
  onReorder, 
  onClose 
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Employee>>({});
  const [searchFilter, setSearchFilter] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'inactive'>('all');

  const activeCount = useMemo(() => employees.filter(e => e.isActive !== false).length, [employees]);
  const inactiveCount = useMemo(() => employees.filter(e => e.isActive === false).length, [employees]);

  const handleEdit = (emp: Employee) => {
    setEditingId(emp.id);
    setFormData({
      ...emp,
      category: emp.category?.trim() || getEmployeeCategory(emp),
      birthDate: emp.birthDate || '',
      activeSince: emp.activeSince || '',
      effectiveSince: emp.effectiveSince || '',
      orgEntryDate: emp.orgEntryDate || '',
      isActive: emp.isActive !== false,
      inactiveDate: emp.inactiveDate || new Date().toISOString().split('T')[0],
      inactiveReason: emp.inactiveReason || 'Saiu da empresa'
    });
  };

  const handleNew = () => {
    setEditingId('NEW');
    setFormData({ 
      id: crypto.randomUUID(), 
      name: '', 
      category: 'Agente Principal', 
      role: '', 
      initials: '',
      birthDate: '',
      activeSince: '',
      effectiveSince: '',
      orgEntryDate: '',
      isActive: true,
      inactiveDate: '',
      inactiveReason: ''
    });
  };

  const handleSave = () => {
    if (formData.name && formData.id) {
      const finalCategory = (formData.category && formData.category.trim()) 
        ? formData.category.trim() 
        : getEmployeeCategory(formData);

      const isActive = formData.isActive !== false;
      const cleanBirthDate = formData.birthDate?.trim() || undefined;
      const cleanActiveSince = formData.activeSince?.trim() || undefined;
      const cleanEffectiveSince = formData.effectiveSince?.trim() || undefined;
      const cleanOrgEntryDate = formData.orgEntryDate?.trim() || undefined;

      onSave({
        id: formData.id,
        name: formData.name.trim(),
        role: formData.role?.trim() || '',
        initials: formData.initials?.trim() || '',
        category: finalCategory,
        birthDate: cleanBirthDate,
        activeSince: cleanActiveSince,
        effectiveSince: cleanEffectiveSince,
        orgEntryDate: cleanOrgEntryDate,
        isActive: isActive,
        inactiveDate: !isActive ? (formData.inactiveDate || new Date().toISOString().split('T')[0]) : undefined,
        inactiveReason: !isActive ? (formData.inactiveReason?.trim() || 'Saiu da empresa') : undefined
      });
      setEditingId(null);
      setFormData({});
    }
  };

  // Quick 1-click toggle to deactivate or reactivate an employee
  const handleToggleStatus = (emp: Employee) => {
    const isCurrentlyActive = emp.isActive !== false;
    if (isCurrentlyActive) {
      if (confirm(`Deseja desativar "${emp.name}" (marcar que já saiu da empresa)?\n\nO funcionário deixará de aparecer na escala ativa, mantendo o histórico de escalas anteriores intacto.`)) {
        onSave({
          ...emp,
          isActive: false,
          inactiveDate: emp.inactiveDate || new Date().toISOString().split('T')[0],
          inactiveReason: emp.inactiveReason || 'Saiu da empresa'
        });
      }
    } else {
      if (confirm(`Deseja reativar "${emp.name}"?\n\nO funcionário voltará a ficar disponível e visível na escala ativa.`)) {
        onSave({
          ...emp,
          isActive: true,
          inactiveDate: undefined,
          inactiveReason: undefined
        });
      }
    }
  };

  // Filter employees by tab and search query
  const filteredEmployeesWithIndex = useMemo(() => {
    return employees
      .map((emp, originalIndex) => ({ emp, originalIndex }))
      .filter(({ emp }) => {
        // Tab filter
        if (statusTab === 'active' && emp.isActive === false) return false;
        if (statusTab === 'inactive' && emp.isActive !== false) return false;

        // Search filter
        if (!searchFilter.trim()) return true;
        const term = searchFilter.toLowerCase();
        const cat = (emp.category || getEmployeeCategory(emp)).toLowerCase();
        return (
          emp.name.toLowerCase().includes(term) ||
          cat.includes(term) ||
          emp.role.toLowerCase().includes(term) ||
          emp.initials.toLowerCase().includes(term) ||
          (emp.inactiveReason && emp.inactiveReason.toLowerCase().includes(term))
        );
      });
  }, [employees, searchFilter, statusTab]);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 flex items-center gap-2">
              <User className="text-indigo-600" size={22} />
              Gestão de Funcionários / Equipa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gestão de operacionais, categorias, funções e desativação de quem saiu da empresa
            </p>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-slate-200 rounded-full transition text-slate-500 cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search bar and Status Tabs */}
        <div className="px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text"
              value={searchFilter}
              onChange={e => setSearchFilter(e.target.value)}
              placeholder="Pesquisar por nome, categoria, matrícula..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {searchFilter && (
              <button 
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Status filter tabs */}
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setStatusTab('all')}
              className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                statusTab === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({employees.length})
            </button>
            <button
              onClick={() => setStatusTab('active')}
              className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                statusTab === 'active'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Ativos ({activeCount})
            </button>
            <button
              onClick={() => setStatusTab('inactive')}
              className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                statusTab === 'inactive'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Saíram / Inativos ({inactiveCount})
            </button>
          </div>
        </div>

        {/* Data List for Categories */}
        <datalist id="category-options-list">
          {CATEGORY_OPTIONS.map(cat => (
            <option key={cat} value={cat} />
          ))}
        </datalist>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
          
          {/* List Header */}
          <div className="grid grid-cols-12 gap-2 sm:gap-3 mb-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider px-2">
            <div className="col-span-1 text-center">Ord.</div>
            <div className="col-span-4 sm:col-span-3">Nome / Estado</div>
            <div className="hidden sm:block sm:col-span-3">Categoria</div>
            <div className="col-span-3 sm:col-span-2">Função</div>
            <div className="col-span-2 sm:col-span-1 text-center">Matrícula</div>
            <div className="col-span-2 text-right">Ações</div>
          </div>

          <div className="space-y-2">
            {filteredEmployeesWithIndex.map(({ emp, originalIndex }) => {
              const isEmpActive = emp.isActive !== false;

              return (
                <div 
                  key={emp.id} 
                  className={`rounded-lg border transition-all ${
                    editingId === emp.id
                      ? 'border-indigo-300 bg-indigo-50/30 p-3 sm:p-4 shadow-sm'
                      : !isEmpActive
                      ? 'border-slate-200 bg-slate-50/75 p-2.5 sm:p-3 hover:border-slate-300 opacity-85'
                      : 'border-slate-100 bg-white p-2.5 sm:p-3 hover:border-slate-300 shadow-2xs'
                  }`}
                >
                  {editingId === emp.id ? (
                    /* Inline Expanded Edit Card */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-indigo-100 text-xs font-bold text-indigo-950">
                        <span className="flex items-center gap-1.5">
                          <User size={15} className="text-indigo-600" />
                          A editar funcionário: {emp.name}
                        </span>
                        <span className="font-mono text-indigo-500">#{originalIndex + 1}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {/* Nome */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Nome *
                          </label>
                          <input 
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.name || ''} 
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Nome do operacional"
                          />
                        </div>

                        {/* Categoria */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Categoria
                          </label>
                          <input 
                            list="category-options-list"
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white text-indigo-950 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.category || ''} 
                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                            placeholder="Ex: Agente Principal"
                          />
                        </div>

                        {/* Função */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Função / Grupo
                          </label>
                          <input 
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.role || ''} 
                            onChange={e => setFormData({ ...formData, role: e.target.value })}
                            placeholder="Ex: MOTOCICLOS, FISCALIZAÇÃO..."
                          />
                        </div>

                        {/* Matrícula */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Matrícula
                          </label>
                          <input 
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-mono text-center uppercase bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.initials || ''} 
                            onChange={e => setFormData({ ...formData, initials: e.target.value })}
                            placeholder="Matrícula"
                          />
                        </div>

                        {/* Data de Nascimento */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Data de Nascimento
                          </label>
                          <input 
                            type="date"
                            max={new Date().toISOString().split('T')[0]}
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.birthDate || ''} 
                            onChange={e => setFormData({ ...formData, birthDate: e.target.value })}
                          />
                        </div>

                        {/* Na ET desde */}
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Na ET desde:
                            </label>
                            {(() => {
                              const liveTenure = getCompanyTenure(
                                formData.activeSince,
                                formData.inactiveDate,
                                formData.isActive !== false
                              );
                              return liveTenure ? (
                                <span className="text-[10px] font-semibold text-indigo-600">
                                  {liveTenure}
                                </span>
                              ) : null;
                            })()}
                          </div>
                          <input 
                            type="date"
                            max={new Date().toISOString().split('T')[0]}
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.activeSince || ''} 
                            onChange={e => setFormData({ ...formData, activeSince: e.target.value })}
                          />
                        </div>

                        {/* Efetivo desde */}
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Efetivo desde:
                            </label>
                            {(() => {
                              const liveEffectiveTenure = getCompanyTenure(
                                formData.effectiveSince,
                                formData.inactiveDate,
                                formData.isActive !== false
                              );
                              return liveEffectiveTenure ? (
                                <span className="text-[10px] font-semibold text-emerald-700">
                                  {liveEffectiveTenure}
                                </span>
                              ) : null;
                            })()}
                          </div>
                          <input 
                            type="date"
                            max={new Date().toISOString().split('T')[0]}
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.effectiveSince || ''} 
                            onChange={e => setFormData({ ...formData, effectiveSince: e.target.value })}
                          />
                        </div>

                        {/* Entrada Organismo */}
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Entrada Organismo:
                            </label>
                            {(() => {
                              const liveOrgTenure = getCompanyTenure(
                                formData.orgEntryDate,
                                formData.inactiveDate,
                                formData.isActive !== false
                              );
                              return liveOrgTenure ? (
                                <span className="text-[10px] font-semibold text-sky-700">
                                  {liveOrgTenure}
                                </span>
                              ) : null;
                            })()}
                          </div>
                          <input 
                            type="date"
                            max={new Date().toISOString().split('T')[0]}
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                            value={formData.orgEntryDate || ''} 
                            onChange={e => setFormData({ ...formData, orgEntryDate: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Estado na Empresa (Ativo vs Inativo/Saiu da empresa) */}
                      <div className="pt-2.5 border-t border-indigo-100/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="font-semibold text-slate-700">Estado na Empresa:</span>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input 
                              type="radio"
                              name={`status-${emp.id}`}
                              checked={formData.isActive !== false}
                              onChange={() => setFormData({ ...formData, isActive: true })}
                              className="text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="font-bold text-emerald-800">Ativo</span>
                            <span className="text-slate-400 text-[10px]">(visível na escala)</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input 
                              type="radio"
                              name={`status-${emp.id}`}
                              checked={formData.isActive === false}
                              onChange={() => setFormData({ 
                                ...formData, 
                                isActive: false,
                                inactiveDate: formData.inactiveDate || new Date().toISOString().split('T')[0],
                                inactiveReason: formData.inactiveReason || 'Saiu da empresa'
                              })}
                              className="text-rose-600 focus:ring-rose-500"
                            />
                            <span className="font-bold text-rose-700">Inativo / Saiu da empresa</span>
                            <span className="text-slate-400 text-[10px]">(oculto da escala)</span>
                          </label>
                        </div>

                        {/* If Inactive: optional departure date & reason */}
                        {formData.isActive === false && (
                          <div className="flex items-center gap-2 flex-wrap bg-white/90 p-2 rounded-lg border border-rose-200">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600">Data de Saída:</label>
                              <input 
                                type="date"
                                value={formData.inactiveDate || ''}
                                onChange={e => setFormData({ ...formData, inactiveDate: e.target.value })}
                                className="border border-slate-200 rounded px-2 py-0.5 text-xs bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-600">Motivo de Saída:</label>
                              <input 
                                type="text"
                                value={formData.inactiveReason || ''}
                                onChange={e => setFormData({ ...formData, inactiveReason: e.target.value })}
                                placeholder="Ex: Saiu da empresa, Reforma..."
                                className="border border-slate-200 rounded px-2 py-0.5 text-xs bg-white w-44"
                              />
                            </div>
                          </div>
                        )}

                        {/* Save & Cancel buttons */}
                        <div className="flex items-center gap-2 ml-auto">
                          <button 
                            onClick={handleSave} 
                            disabled={!formData.name?.trim()}
                            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                            title="Guardar alterações"
                          >
                            <Save size={14} />
                            <span>Guardar</span>
                          </button>
                          <button 
                            onClick={() => { setEditingId(null); setFormData({}); }} 
                            className="flex items-center gap-1 px-3 py-1.5 text-slate-500 hover:bg-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                            title="Cancelar edição"
                          >
                            <X size={14} />
                            <span>Cancelar</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Normal Grid View Row */
                    <div className="grid grid-cols-12 gap-2 sm:gap-3 items-center">
                      {/* Reorder Arrows */}
                      <div className="col-span-1 flex flex-col items-center gap-0.5">
                        <button 
                          disabled={originalIndex === 0 || !!searchFilter || statusTab !== 'all'}
                          onClick={() => onReorder(originalIndex, originalIndex - 1)}
                          className="text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer"
                          title="Mover para cima"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button 
                          disabled={originalIndex === employees.length - 1 || !!searchFilter || statusTab !== 'all'}
                          onClick={() => onReorder(originalIndex, originalIndex + 1)}
                          className="text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer"
                          title="Mover para baixo"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>

                      {/* Nome + Status Badges */}
                      <div className="col-span-4 sm:col-span-3 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span 
                            className={`font-semibold text-xs sm:text-sm truncate ${
                              isEmpActive ? 'text-slate-800' : 'text-slate-500 line-through'
                            }`} 
                            title={emp.name}
                          >
                            {emp.name}
                          </span>
                          {!isEmpActive ? (
                            <span 
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded"
                              title={emp.inactiveReason || 'Saiu da empresa'}
                            >
                              <UserX size={10} className="shrink-0" />
                              <span>Saiu</span>
                            </span>
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Ativo na escala"></span>
                          )}
                          {isEmpActive && isEmployeeBirthdayToday(emp.birthDate) && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded"
                              title="Faz anos hoje!"
                            >
                              <Cake size={10} className="shrink-0" />
                              <span>Aniversário</span>
                            </span>
                          )}
                        </div>
                        {!isEmpActive && (emp.inactiveDate || emp.inactiveReason) && (
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {emp.inactiveReason || 'Saiu'} {emp.inactiveDate ? `(${emp.inactiveDate})` : ''}
                          </div>
                        )}
                      </div>

                      {/* Categoria */}
                      <div className="hidden sm:block sm:col-span-3">
                        <span className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-md truncate max-w-full ${
                          isEmpActive 
                            ? 'text-indigo-800 bg-indigo-50 border border-indigo-100/80' 
                            : 'text-slate-600 bg-slate-100 border border-slate-200'
                        }`}>
                          <ShieldCheck size={12} className={isEmpActive ? 'text-indigo-600 shrink-0' : 'text-slate-400 shrink-0'} />
                          <span className="truncate">{emp.category?.trim() || getEmployeeCategory(emp)}</span>
                        </span>
                      </div>

                      {/* Função */}
                      <div className="col-span-3 sm:col-span-2 text-xs text-slate-600 truncate" title={emp.role || '-'}>
                        {emp.role || '-'}
                      </div>

                      {/* Matrícula */}
                      <div className="col-span-2 sm:col-span-1 text-center">
                        <span className="inline-block text-xs font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          {emp.initials || emp.id}
                        </span>
                      </div>

                      {/* Ações */}
                      <div className="col-span-2 flex justify-end items-center gap-1">
                        {/* Quick Toggle Status */}
                        <button
                          onClick={() => handleToggleStatus(emp)}
                          className={`p-1.5 rounded-md transition cursor-pointer ${
                            isEmpActive
                              ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                              : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                          }`}
                          title={
                            isEmpActive
                              ? 'Desativar funcionário (marcar que saiu da empresa)'
                              : 'Reativar funcionário (voltar a mostrar na escala)'
                          }
                        >
                          {isEmpActive ? <UserX size={15} /> : <UserCheck size={15} />}
                        </button>

                        <button 
                          onClick={() => handleEdit(emp)} 
                          className="text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded text-xs font-medium transition cursor-pointer"
                          title="Editar dados"
                        >
                          Editar
                        </button>
                        
                        <button 
                          onClick={() => onDelete(emp.id)} 
                          className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded transition cursor-pointer"
                          title="Remover definitivamente"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredEmployeesWithIndex.length === 0 && (
              <div className="py-8 text-center text-slate-400 text-xs sm:text-sm italic">
                {statusTab === 'inactive'
                  ? 'Não existem funcionários desativados / que tenham saído.'
                  : statusTab === 'active'
                  ? 'Nenhum funcionário ativo encontrado.'
                  : 'Nenhum funcionário encontrado para a pesquisa informada.'}
              </div>
            )}
            
            {/* New Employee Form Card */}
            {editingId === 'NEW' && (
              <div className="p-4 rounded-xl border-2 border-indigo-300 bg-indigo-50/50 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-indigo-200 text-xs font-bold text-indigo-900">
                  <span className="flex items-center gap-1.5">
                    <Plus size={15} className="text-indigo-600" />
                    Adicionar Novo Funcionário
                  </span>
                  <span className="font-mono text-indigo-500 text-[11px]">NOVO</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {/* Nome */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nome Completo *
                    </label>
                    <input 
                      autoFocus
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.name || ''} 
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Nome do operacional"
                    />
                  </div>

                  {/* Categoria */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Categoria
                    </label>
                    <input 
                      list="category-options-list"
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white text-indigo-950 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.category || ''} 
                      onChange={e => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Ex: Agente Principal"
                    />
                  </div>

                  {/* Função */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Função / Grupo
                    </label>
                    <input 
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.role || ''} 
                      onChange={e => setFormData({ ...formData, role: e.target.value })}
                      placeholder="Ex: MOTOCICLOS, FISCALIZAÇÃO..."
                    />
                  </div>

                  {/* Matrícula */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Matrícula
                    </label>
                    <input 
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-mono text-center uppercase bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.initials || ''} 
                      onChange={e => setFormData({ ...formData, initials: e.target.value })}
                      placeholder="Matrícula"
                    />
                  </div>

                  {/* Data de Nascimento */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Data de Nascimento
                    </label>
                    <input 
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.birthDate || ''} 
                      onChange={e => setFormData({ ...formData, birthDate: e.target.value })}
                    />
                  </div>

                  {/* Na ET desde */}
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Na ET desde:
                      </label>
                      {(() => {
                        const liveTenure = getCompanyTenure(formData.activeSince, undefined, true);
                        return liveTenure ? (
                          <span className="text-[10px] font-semibold text-indigo-600">
                            {liveTenure}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    <input 
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.activeSince || ''} 
                      onChange={e => setFormData({ ...formData, activeSince: e.target.value })}
                    />
                  </div>

                  {/* Efetivo desde */}
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Efetivo desde:
                      </label>
                      {(() => {
                        const liveEffectiveTenure = getCompanyTenure(formData.effectiveSince, undefined, true);
                        return liveEffectiveTenure ? (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            {liveEffectiveTenure}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    <input 
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.effectiveSince || ''} 
                      onChange={e => setFormData({ ...formData, effectiveSince: e.target.value })}
                    />
                  </div>

                  {/* Entrada Organismo */}
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Entrada Organismo:
                      </label>
                      {(() => {
                        const liveOrgTenure = getCompanyTenure(formData.orgEntryDate, undefined, true);
                        return liveOrgTenure ? (
                          <span className="text-[10px] font-semibold text-sky-700">
                            {liveOrgTenure}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    <input 
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      value={formData.orgEntryDate || ''} 
                      onChange={e => setFormData({ ...formData, orgEntryDate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-indigo-200/80 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    O funcionário será criado como <span className="font-bold text-emerald-700">Ativo</span> e visível na escala.
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={handleSave} 
                      disabled={!formData.name?.trim()}
                      className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                      title="Guardar novo funcionário"
                    >
                      <Save size={14} />
                      <span>Criar Funcionário</span>
                    </button>
                    <button 
                      onClick={() => setEditingId(null)} 
                      className="flex items-center gap-1 px-3 py-1.5 text-slate-500 hover:bg-slate-200 rounded-lg text-xs font-medium transition cursor-pointer"
                      title="Cancelar"
                    >
                      <X size={14} />
                      <span>Cancelar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">{activeCount}</span> ativos na escala &bull;{' '}
            <span className="font-semibold text-slate-700">{inactiveCount}</span> desativados (histórico mantido)
          </div>
          {!editingId && (
            <button 
              onClick={handleNew}
              className="py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center gap-2 font-semibold text-xs sm:text-sm shadow-xs cursor-pointer"
            >
              <Plus size={16} />
              Adicionar Novo Funcionário
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeManager;